import {
  BadRequestException,
  HttpException,
  HttpStatus,
  Injectable,
  ServiceUnavailableException,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Prisma } from '@prisma/client';
import { createHash, randomBytes } from 'node:crypto';
import { isIP } from 'node:net';
import { OAuth2Client } from 'google-auth-library';
import { Locale, locales } from '@circle/shared';
import { GlobalRole, GoogleLoginPlatform, GoogleLoginResult, GoogleLoginStart } from '@circle/types';
import { PrismaService } from '../../database/prisma.service';
import { RedisService } from '../../database/redis.service';
import { AuthService } from './auth.service';

type Attempt = {
  platform: GoogleLoginPlatform;
  redirectUri: string;
  proofHash: string;
  verifier: string;
  nonce: string;
};

type GoogleIdentity = {
  subject: string;
  email: string;
  displayName: string;
  avatarUrl?: string;
  authoritativeEmail: boolean;
};

function googleAvatarUrl(picture?: string): string | undefined {
  if (!picture || picture.length > 2048) return undefined;
  try {
    const url = new URL(picture);
    if (url.protocol === 'https:' && !url.port && !url.username && !url.password &&
        url.hostname === 'lh3.googleusercontent.com') {
      return url.href;
    }
  } catch {
    return undefined;
  }
  return undefined;
}

const TOKEN_PATTERN = /^[A-Za-z0-9_-]{43}$/;
const ATTEMPT_TTL_SECONDS = 600;
const MOBILE_RETURN = 'circle://login';

function digest(value: string) {
  return createHash('sha256').update(value).digest('base64url');
}

function randomToken() {
  return randomBytes(32).toString('base64url');
}

@Injectable()
export class GoogleAuthService {
  private readonly google = new OAuth2Client({ transporterOptions: { timeout: 10_000 } });

  constructor(
    private readonly config: ConfigService,
    private readonly redis: RedisService,
    private readonly prisma: PrismaService,
    private readonly auth: AuthService,
  ) {}

  private settings() {
    const clientId = this.config.get<string>('GOOGLE_OAUTH_CLIENT_ID')?.trim();
    const clientSecret = this.config.get<string>('GOOGLE_OAUTH_CLIENT_SECRET')?.trim();
    const redirectUri = this.config.get<string>('GOOGLE_OAUTH_REDIRECT_URI')?.trim();
    const webOrigin = this.config.get<string>('GOOGLE_OAUTH_WEB_ORIGIN')?.trim();
    if (!clientId || !clientSecret || !redirectUri || !webOrigin) return null;

    try {
      const callback = new URL(redirectUri);
      const web = new URL(webOrigin);
      for (const url of [callback, web]) {
        const local = ['localhost', '127.0.0.1', '[::1]'].includes(url.hostname);
        if (url.protocol !== 'https:' && !(local && url.protocol === 'http:')) return null;
        if (url.username || url.password || url.search || url.hash) return null;
      }
      if (web.pathname !== '/' || !callback.pathname.endsWith('/auth/google/callback')) return null;
      const mobileUri = this.config.get<string>('GOOGLE_OAUTH_MOBILE_REDIRECT_URI')?.trim() || redirectUri;
      const mobileRedirectUri = this.isMobileCallback(mobileUri) ? mobileUri : undefined;
      return { clientId, clientSecret, redirectUri, mobileRedirectUri, webOrigin: web.origin };
    } catch {
      return null;
    }
  }

  private isMobileCallback(uri: string) {
    try {
      const url = new URL(uri);
      const hostname = url.hostname.replace(/\.$/, '');
      return url.protocol === 'https:' && hostname.includes('.') && !isIP(hostname) &&
        !hostname.endsWith('.localhost') && !url.username && !url.password && !url.search && !url.hash &&
        url.pathname.endsWith('/auth/google/callback');
    } catch {
      return false;
    }
  }

  isEnabled(platform: GoogleLoginPlatform = 'web') {
    const settings = this.settings();
    return Boolean(platform === 'mobile' ? settings?.mobileRedirectUri : settings);
  }

  private async limit(key: string, max: number, locale: Locale) {
    const ttl = 600;
    const bucket = Math.floor(Date.now() / (ttl * 1000));
    const redisKey = `oauth:google:limit:${key}:${bucket}`;
    const result = await this.redis.getClient().multi().incr(redisKey).expire(redisKey, ttl).exec();
    if (!result?.[0] || result.some(([error]) => error)) {
      throw new ServiceUnavailableException(locales[locale].auth.googleUnavailable);
    }
    if (Number(result[0][1]) > max) {
      throw new HttpException(locales[locale].auth.googleLoginFailed, HttpStatus.TOO_MANY_REQUESTS);
    }
  }

  async start(platform: GoogleLoginPlatform, ip: string, locale: Locale): Promise<GoogleLoginStart> {
    const settings = this.settings();
    const redirectUri = platform === 'mobile' ? settings?.mobileRedirectUri : settings?.redirectUri;
    if (!settings || !redirectUri) throw new ServiceUnavailableException(locales[locale].auth.googleUnavailable);
    await this.limit(`start:${digest(ip)}`, 30, locale);
    const state = randomToken();
    const proof = randomToken();
    const attempt: Attempt = {
      platform,
      redirectUri,
      proofHash: digest(proof),
      verifier: randomToken(),
      nonce: randomToken(),
    };
    await this.redis.getClient().set(`oauth:google:state:${state}`, JSON.stringify(attempt), 'EX', ATTEMPT_TTL_SECONDS);
    const url = new URL('https://accounts.google.com/o/oauth2/v2/auth');
    url.search = new URLSearchParams({
      client_id: settings.clientId,
      redirect_uri: redirectUri,
      response_type: 'code',
      scope: 'openid email profile',
      state,
      nonce: attempt.nonce,
      code_challenge: digest(attempt.verifier),
      code_challenge_method: 'S256',
      prompt: 'select_account',
    }).toString();
    return { url: url.toString(), proof };
  }

  async callback(state: unknown, code: unknown): Promise<string> {
    const settings = this.settings();
    if (!settings || typeof state !== 'string' || !TOKEN_PATTERN.test(state)) {
      throw new BadRequestException();
    }
    const raw = await this.redis.getClient().getdel(`oauth:google:state:${state}`);
    if (!raw) throw new BadRequestException();
    const attempt: Attempt = JSON.parse(raw);
    // The web client can retrieve its proof only from the origin where sign-in began.
    const returnUrl = new URL(attempt.platform === 'mobile' ? MOBILE_RETURN : `${settings.webOrigin}/login`);

    try {
      if (typeof code !== 'string' || !code || code.length > 2048) throw new Error();
      const response = await fetch('https://oauth2.googleapis.com/token', {
        method: 'POST',
        redirect: 'error',
        signal: AbortSignal.timeout(10_000),
        body: new URLSearchParams({
          code,
          client_id: settings.clientId,
          client_secret: settings.clientSecret,
          redirect_uri: attempt.redirectUri ?? settings.redirectUri,
          grant_type: 'authorization_code',
          code_verifier: attempt.verifier,
        }),
      });
      if (!response.ok) throw new Error();
      const { id_token: idToken } = await response.json() as { id_token?: string };
      if (!idToken) throw new Error();
      const ticket = await this.google.verifyIdToken({ idToken, audience: settings.clientId });
      const claims = ticket.getPayload();
      if (!claims?.sub || claims.sub.length > 255 || !claims.email || claims.email.length > 254 ||
          claims.email_verified !== true || claims.nonce !== attempt.nonce) throw new Error();

      const email = claims.email.trim().toLowerCase();
      if (!/^[^@\s]+@[^@\s]+$/.test(email)) throw new Error();
      const name = claims.name?.replace(/[\u0000-\u001f\u007f]/g, '').trim();
      const identity: GoogleIdentity = {
        subject: claims.sub,
        email,
        displayName: name && name.length >= 2 ? name.slice(0, 50) : email.slice(0, email.indexOf('@')).slice(0, 50).padEnd(2, '_'),
        avatarUrl: googleAvatarUrl(claims.picture),
        authoritativeEmail: email.endsWith('@gmail.com') || Boolean(claims.hd),
      };
      await this.redis.getClient().set(
        `oauth:google:result:${attempt.proofHash}`, JSON.stringify(identity), 'EX', ATTEMPT_TTL_SECONDS,
      );
      returnUrl.searchParams.set('google', 'ready');
    } catch {
      returnUrl.searchParams.set('google', 'failed');
    }
    return returnUrl.toString();
  }

  async finish(
    proof: string,
    password: string | undefined,
    userAgent: string | undefined,
    ip: string,
    locale: Locale,
  ): Promise<GoogleLoginResult> {
    const t = locales[locale].auth;
    await this.limit(`finish:${digest(ip)}`, 60, locale);
    const key = `oauth:google:result:${digest(proof)}`;
    const client = this.redis.getClient();
    const raw = await client.get(key);
    if (!raw) throw new UnauthorizedException(t.googleLoginFailed);
    const identity: GoogleIdentity = JSON.parse(raw);

    const user = await this.resolveUser(identity, password, locale);
    if (!user) return { requiresPassword: true };
    if (!await client.getdel(key)) throw new UnauthorizedException(t.googleLoginFailed);

    return this.auth.issueUserSession(user, userAgent, ip);
  }

  private async resolveUser(
    identity: GoogleIdentity,
    password: string | undefined,
    locale: Locale,
  ): Promise<Prisma.UserGetPayload<{ include: { profile: true } }> | null> {
    const t = locales[locale].auth;
    const include = { profile: true } as const;
    const linked = await this.prisma.user.findUnique({ where: { googleSubject: identity.subject }, include });
    if (linked) {
      if (linked.deletedAt || linked.globalRole !== GlobalRole.USER || !linked.isActivated) {
        throw new UnauthorizedException(t.googleLoginFailed);
      }
      if (linked.suspendedAt) throw new UnauthorizedException(t.accountSuspended);
      return this.fillAvatar(linked, identity);
    }

    const existing = await this.prisma.user.findUnique({ where: { email: identity.email }, include });
    if (existing) {
      if (existing.deletedAt || existing.globalRole !== GlobalRole.USER || existing.googleSubject || !existing.passwordHash) {
        throw new UnauthorizedException(t.googleLoginFailed);
      }
      if (!password) return null;
      await this.limit(`password:${digest(existing.id)}`, 10, locale);
      if (!await this.auth.comparePassword(password, existing.passwordHash)) {
        throw new UnauthorizedException(t.invalidCredentials);
      }
      if (existing.suspendedAt) throw new UnauthorizedException(t.accountSuspended);
      if (!existing.isActivated) throw new UnauthorizedException(t.googleVerifyEmailFirst);
      try {
        const updated = await this.prisma.user.update({
          where: {
            id: existing.id,
            AND: {
              googleSubject: null,
              email: identity.email,
              passwordHash: existing.passwordHash,
              globalRole: GlobalRole.USER,
              isActivated: true,
              deletedAt: null,
              suspendedAt: null,
            },
          },
          data: { googleSubject: identity.subject },
          include,
        });
        return this.fillAvatar(updated, identity);
      } catch (error) {
        if (!(error instanceof Prisma.PrismaClientKnownRequestError) ||
            !['P2002', 'P2025'].includes(error.code)) throw error;
        throw new UnauthorizedException(t.googleLoginFailed);
      }
    }

    if (!identity.authoritativeEmail) throw new UnauthorizedException(t.googleUseEmailFirst);
    const handle = await this.auth.generateDefaultHandle(identity.displayName);
    try {
      return await this.prisma.user.create({
        data: {
          email: identity.email,
          googleSubject: identity.subject,
          isActivated: true,
          profile: { create: { displayName: identity.displayName, handle, avatarUrl: identity.avatarUrl } },
        },
        include,
      });
    } catch (error) {
      if (!(error instanceof Prisma.PrismaClientKnownRequestError) || error.code !== 'P2002') throw error;
      throw new UnauthorizedException(t.googleLoginFailed);
    }
  }

  private async fillAvatar(
    user: Prisma.UserGetPayload<{ include: { profile: true } }>,
    identity: GoogleIdentity,
  ) {
    const avatarUrl = identity.avatarUrl;
    if (!avatarUrl || user.profile?.avatarUrl) return user;

    if (!user.profile) {
      const profile = await this.prisma.userProfile.upsert({
        where: { userId: user.id },
        create: {
          userId: user.id,
          displayName: identity.displayName,
          handle: await this.auth.generateDefaultHandle(identity.displayName),
          avatarUrl,
        },
        update: {},
      });
      return { ...user, profile };
    }

    const result = await this.prisma.userProfile.updateMany({
      where: { userId: user.id, OR: [{ avatarUrl: null }, { avatarUrl: '' }] },
      data: { avatarUrl },
    });
    if (result.count) return { ...user, profile: { ...user.profile, avatarUrl } };
    return { ...user, profile: await this.prisma.userProfile.findUnique({ where: { userId: user.id } }) };
  }
}
