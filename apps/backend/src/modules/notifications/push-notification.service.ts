import { Injectable, Logger, Optional } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { isIP } from 'node:net';
import * as webpush from 'web-push';
import { getNotificationText, resolveLocale, type Locale } from '@circle/shared';
import { PrismaService } from '../../database/prisma.service';
import { RedisService } from '../../database/redis.service';

export interface WebPushSubscriptionPayload {
  endpoint: string;
  keys: {
    p256dh: string;
    auth: string;
  };
}

function isPrivateOrLoopbackHost(hostname: string): boolean {
  const lower = hostname.toLowerCase().replace(/^\[|\]$/g, '');
  if (lower === 'localhost' || lower.endsWith('.localhost') || lower === '::1' || lower === '0.0.0.0') {
    return true;
  }
  const ipVersion = isIP(lower);
  if (ipVersion === 4) {
    const [a = 0, b = 0] = lower.split('.').map(Number);
    if (a === 10 || a === 127 || a === 0) return true;
    if (a === 169 && b === 254) return true;
    if (a === 172 && b >= 16 && b <= 31) return true;
    if (a === 192 && b === 168) return true;
    return false;
  }
  if (ipVersion === 6) {
    return lower.startsWith('fc') || lower.startsWith('fd') || lower.startsWith('fe80');
  }
  return !lower.includes('.');
}

export interface PushMessagePayload {
  to: string;
  title: string;
  body: string;
  data?: Record<string, any>;
  sound?: 'default' | null;
  badge?: number;
  channelId?: string;
}

@Injectable()
export class PushNotificationService {
  private readonly logger = new Logger(PushNotificationService.name);
  private readonly expoPushUrl = 'https://exp.host/--/api/v2/push/send';
  private vapidConfiguredSignature: string | null = null;

  constructor(
    private readonly prisma: PrismaService,
    @Optional() private readonly redis?: RedisService,
    @Optional() private readonly config?: ConfigService,
  ) {}

  static parseWebPushSubscription(raw: string): WebPushSubscriptionPayload | null {
    try {
      const parsed = JSON.parse(raw) as Partial<WebPushSubscriptionPayload> | null;
      if (!parsed || typeof parsed !== 'object') return null;
      const endpoint = typeof parsed.endpoint === 'string' ? parsed.endpoint.trim() : '';
      const p256dh = typeof parsed.keys?.p256dh === 'string' ? parsed.keys.p256dh.trim() : '';
      const auth = typeof parsed.keys?.auth === 'string' ? parsed.keys.auth.trim() : '';
      if (!endpoint || !p256dh || !auth) return null;
      const url = new URL(endpoint);
      if (url.protocol !== 'https:' || url.username || url.password) return null;
      if (isPrivateOrLoopbackHost(url.hostname)) return null;
      return { endpoint, keys: { p256dh, auth } };
    } catch {
      return null;
    }
  }

  private getVapidConfig(): { publicKey: string; privateKey: string; subject: string } | null {
    const publicKey = (this.config?.get<string>('VAPID_PUBLIC_KEY') ?? process.env.VAPID_PUBLIC_KEY ?? '').trim();
    const privateKey = (this.config?.get<string>('VAPID_PRIVATE_KEY') ?? process.env.VAPID_PRIVATE_KEY ?? '').trim();
    if (!publicKey || !privateKey) return null;
    const subject = (this.config?.get<string>('VAPID_SUBJECT') ?? process.env.VAPID_SUBJECT ?? 'mailto:support@joincircle.live').trim();
    return { publicKey, privateKey, subject };
  }

  getWebPushPublicKey(): { enabled: boolean; publicKey: string | null } {
    const cfg = this.getVapidConfig();
    return {
      enabled: Boolean(cfg),
      publicKey: cfg?.publicKey ?? null,
    };
  }

  private deviceLocaleKey(deviceId: string): string {
    return `push:device-locale:${deviceId}`;
  }

  async setDeviceLocale(deviceId: string, locale: Locale): Promise<void> {
    await this.redis?.set(this.deviceLocaleKey(deviceId), locale);
  }

  /**
   * Send push notification to all active devices of a user
   */
  async sendToUser(
    userId: string,
    payload: {
      title: string;
      body: string;
      type: string;
      targetType?: string | null;
      targetId?: string | null;
      deepLink?: string | null;
      metadata?: Record<string, any> | null;
      badge?: number;
      notificationId?: string;
    },
  ): Promise<void> {
    try {
      // 1. Fetch all active device tokens for user
      const devices = await this.prisma.deviceToken.findMany({
        where: {
          userId,
          status: 'ACTIVE',
        },
      });

      if (!devices.length) {
        return;
      }

      if (!await this.reserveDelivery(userId)) {
        this.logger.debug(`Push skipped for ${userId}, notification ${payload.notificationId ?? 'unknown'}: rate limit or Redis unavailable`);
        return;
      }

      // 2. Prepare payload with NOT-08 Privacy Safeguard
      // For chat messages or confidential content, lock screen content should remain generalized
      let safeTitle = payload.title;
      let safeBody = payload.body;

      if (payload.type === 'CHAT_MESSAGE') {
        safeTitle = 'CIRCLE';
        const isEn = payload.metadata?.locale === 'en';
        const circleName = payload.metadata?.circleName || (isEn ? 'Circle' : 'Vòng tròn');
        safeBody = isEn
          ? `You have a new message in ${circleName}`
          : `Bạn có tin nhắn mới trong ${circleName}`;
      }

      const expoDevices = devices.filter((device) => device.platform !== 'WEB');
      const webDevices = devices.filter((device) => device.platform === 'WEB');

      const buildLocalizedContent = async (deviceId: string) => {
        const invitationText = payload.type === 'CIRCLE_INVITE'
          ? getNotificationText(
              payload.type,
              payload.metadata ?? {},
              resolveLocale(await this.redis?.get(this.deviceLocaleKey(deviceId))),
            )
          : null;
        return {
          title: invitationText?.title ?? safeTitle,
          body: invitationText?.content ?? safeBody,
        };
      };

      const dispatchTasks: Promise<void>[] = [];

      if (expoDevices.length > 0) {
        const messages: PushMessagePayload[] = await Promise.all(expoDevices.map(async (device) => {
          const localized = await buildLocalizedContent(device.id);
          return {
            to: device.token,
            title: localized.title,
            body: localized.body,
            sound: 'default',
            badge: payload.badge,
            data: {
              metadata: payload.metadata,
              notificationId: payload.notificationId,
              type: payload.type,
              targetType: payload.targetType,
              targetId: payload.targetId,
              deepLink: payload.deepLink,
            },
          };
        }));
        dispatchTasks.push(this.sendExpoBatch(messages, expoDevices));
      }

      if (webDevices.length > 0) {
        dispatchTasks.push(this.sendWebPushBatch(webDevices, payload, buildLocalizedContent));
      }

      await Promise.all(dispatchTasks);
    } catch (err: any) {
      this.logger.error(`Error dispatching push to user ${userId}: ${err.message}`, err.stack);
    }
  }

  private async reserveDelivery(userId: string): Promise<boolean> {
    if (!this.redis) return true;
    const client = this.redis.getClient();
    if (client?.status !== 'ready') return false;
    const window = Math.floor(Date.now() / 3_600_000);
    try {
      const count = await client.eval(
        'local n = redis.call("INCR", KEYS[1]); if n == 1 then redis.call("EXPIRE", KEYS[1], 3600) end; return n',
        1,
        `notifications:push:${userId}:${window}`,
      );
      return Number(count) <= 20;
    } catch {
      return false;
    }
  }

  /**
   * Dispatch batch of push messages to Expo with retry & token cleanup (NOT-09)
   */
  private async sendExpoBatch(
    messages: PushMessagePayload[],
    devices: { id: string; token: string }[],
  ): Promise<void> {
    const maxRetries = 2;
    let attempt = 0;
    let success = false;

    while (attempt <= maxRetries && !success) {
      attempt++;
      try {
        const response = await fetch(this.expoPushUrl, {
          method: 'POST',
          signal: AbortSignal.timeout(8_000),
          headers: {
            'Content-Type': 'application/json',
            Accept: 'application/json',
            'Accept-Encoding': 'gzip, deflate',
          },
          body: JSON.stringify(messages),
        });

        if (!response.ok) {
          throw new Error(`Expo Push API HTTP status: ${response.status}`);
        }

        const result = (await response.json()) as {
          data?: Array<{
            status: 'ok' | 'error';
            message?: string;
            details?: { error?: string };
          }>;
        };

        if (Array.isArray(result.data)) {
          // Process receipt tickets & clean up dead tokens
          for (let i = 0; i < result.data.length; i++) {
            const ticket = result.data[i];
            const device = devices[i];

            if (!ticket || !device) continue;
            if (ticket.status === 'ok') {
              this.logger.debug(`Expo accepted push for device ${device.id}`);
              continue;
            }

            this.logger.warn(`Expo rejected push for device ${device.id}: ${ticket.details?.error ?? 'unknown'}`);
            if (ticket.details?.error === 'DeviceNotRegistered') {
              await this.prisma.deviceToken.updateMany({
                where: { token: device.token },
                data: { status: 'INVALID' },
              });
            }
          }
        }

        success = true;
      } catch (err: any) {
        this.logger.warn(`Expo push attempt ${attempt} failed: ${err.message}`);
        if (attempt <= maxRetries) {
          // Exponential backoff wait
          await new Promise((res) => setTimeout(res, attempt * 500));
        } else {
          this.logger.error(`All ${maxRetries + 1} push dispatch attempts exhausted.`);
        }
      }
    }
  }

  /**
   * Dispatch Web Push notifications (VAPID) to subscribed browsers with 404/410 cleanup (NOT-09)
   */
  private async sendWebPushBatch(
    devices: { id: string; token: string }[],
    payload: {
      type: string;
      targetType?: string | null;
      targetId?: string | null;
      deepLink?: string | null;
      metadata?: Record<string, any> | null;
      notificationId?: string;
    },
    buildLocalizedContent: (deviceId: string) => Promise<{ title: string; body: string }>,
  ): Promise<void> {
    const vapid = this.getVapidConfig();
    if (!vapid) {
      this.logger.debug('Web Push skipped: VAPID_PUBLIC_KEY / VAPID_PRIVATE_KEY not configured.');
      return;
    }

    const signature = `${vapid.subject}|${vapid.publicKey}|${vapid.privateKey}`;
    if (this.vapidConfiguredSignature !== signature) {
      webpush.setVapidDetails(vapid.subject, vapid.publicKey, vapid.privateKey);
      this.vapidConfiguredSignature = signature;
    }

    await Promise.allSettled(
      devices.map(async (device) => {
        const subscription = PushNotificationService.parseWebPushSubscription(device.token);
        if (!subscription) {
          await this.prisma.deviceToken.updateMany({
            where: { id: device.id },
            data: { status: 'INVALID' },
          });
          return;
        }

        const localized = await buildLocalizedContent(device.id);
        const body = JSON.stringify({
          title: localized.title,
          body: localized.body,
          icon: '/circle-logo.png',
          badge: '/circle-logo.png',
          tag: payload.notificationId || payload.type,
          data: {
            notificationId: payload.notificationId,
            type: payload.type,
            targetType: payload.targetType,
            targetId: payload.targetId,
            deepLink: payload.deepLink || '/',
            metadata: payload.metadata,
          },
        });

        try {
          await webpush.sendNotification(subscription, body, { TTL: 3600 });
          this.logger.debug(`Web Push delivered to device ${device.id}`);
        } catch (err: any) {
          const statusCode = Number(err?.statusCode);
          this.logger.warn(`Web Push failed for device ${device.id} (status=${statusCode || 'unknown'}): ${err?.message ?? 'unknown'}`);
          if (statusCode === 404 || statusCode === 410) {
            await this.prisma.deviceToken.updateMany({
              where: { id: device.id },
              data: { status: 'INVALID' },
            });
          }
        }
      }),
    );
  }
}
