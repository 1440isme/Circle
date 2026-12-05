import { Locale, locales } from '../locales';

type NotificationMetadata = {
  circleId?: string;
  circleName?: string;
  memberName?: string;
  channelId?: string;
  eventStart?: string;
  mention?: boolean;
  accountStatus?: 'suspended' | 'restored';
  accountWarning?: boolean;
  roleChanged?: 'USER' | 'ADMIN';
  reason?: string;
  supportEvent?: 'reopened' | 'responseNotice' | 'RESOLVED';
  moderationEvent?: 'result' | 'reason';
};

export function getNotificationText(type: string, data: NotificationMetadata, locale: Locale) {
  if (type === 'SYSTEM' && data.accountStatus && typeof data.reason === 'string') {
    const t = locales[locale].admin;
    return {
      title: data.accountStatus === 'suspended' ? t.accountSuspended : t.accountRestored,
      content: t.accountStatusReason.replace('{reason}', () => data.reason ?? ''),
    };
  }
  if (type === 'SYSTEM' && data.accountWarning && typeof data.reason === 'string') {
    const t = locales[locale].admin;
    return {
      title: t.accountWarned,
      content: t.accountStatusReason.replace('{reason}', () => data.reason ?? ''),
    };
  }
  if (type === 'SYSTEM' && data.roleChanged && typeof data.reason === 'string') {
    const t = locales[locale].admin;
    return {
      title: data.roleChanged === 'ADMIN' ? t.rolePromotedNotice : t.roleDemotedNotice,
      content: t.accountStatusReason.replace('{reason}', () => data.reason ?? ''),
    };
  }

  if (type === 'SYSTEM' && data.supportEvent) {
    const t = locales[locale].support;
    return { title: t.title, content: t[data.supportEvent] };
  }
  if (type === 'SYSTEM' && data.moderationEvent) {
    const t = locales[locale].moderation;
    return { title: t.title, content: data.moderationEvent === 'result' ? t.resultNotice : data.reason ?? '' };
  }

  const templates = locales[locale].notificationsCenter.events;
  const key = type === 'CHAT_MESSAGE' && data.mention ? 'CHAT_MENTION' : type;
  const template = templates[key as keyof typeof templates];
  if (!template || typeof template.body !== 'string') return null;

  const fallbackMember = locale === 'vi' ? 'Một thành viên' : 'A member';
  return {
    title: template.title,
    content: template.body
      .replace('{circle}', data.circleName ?? '')
      .replace('{member}', data.memberName?.trim() || fallbackMember),
  };
}

export function getCircleNotificationDestination(item: {
  type?: string;
  targetType?: string | null;
  targetId?: string | null;
  metadata?: NotificationMetadata | null;
}) {
  if (item.type === 'CIRCLE_MEMBER_REMOVED') return null;
  const circleId = item.metadata?.circleId ?? (item.targetType === 'circle' ? item.targetId : null);
  if (!circleId) return null;

  const screen = item.type?.startsWith('CALENDAR_') ? 'calendar' :
    item.type?.startsWith('POLL_') ? 'polls' :
    item.type === 'MOMENT_NEW' ? 'moments' : 'chat';

  return {
    circleId,
    screen,
    targetId: item.targetId ?? undefined,
    channelId: item.metadata?.channelId,
    eventStart: item.metadata?.eventStart,
    joinRequests: item.type === 'CIRCLE_JOIN_REQUEST',
  };
}

export function getActiveCircleMute(mutedUntil: string | null) {
  const minutes = mutedUntil ? (Date.parse(mutedUntil) - Date.now()) / 60_000 : 0;
  if (minutes <= 0) return null;
  if (minutes <= 15) return '15m';
  if (minutes <= 60) return '1h';
  if (minutes <= 480) return '8h';
  if (minutes <= 1440) return '24h';
  return 'forever';
}
