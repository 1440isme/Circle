import { getUiExt } from '../locales';

export const DEFAULT_POLL_DURATION_DAYS = 7;
export const MAX_POLL_OPTIONS = 10;

export interface PollQuickTemplate {
  label: string;
  question: string;
  options: string[];
}

export function getPollQuickTemplates(
  locale: string,
  collab?: {
    pollTemplateFood?: string;
    pollTemplateOuting?: string;
    pollTemplateTime?: string;
  },
): PollQuickTemplate[] {
  const ext = getUiExt(locale);
  const isEn = locale === 'en';
  return [
    {
      label: collab?.pollTemplateFood || ext.whatForLunch,
      question: ext.whatShouldWeEatFor,
      options: isEn
        ? ['Broken rice', 'Hue beef noodle soup', 'Beef pho', 'Milk tea']
        : ['Cơm tấm', 'Bún bò Huế', 'Phở bò', 'Trà sữa'],
    },
    {
      label: collab?.pollTemplateOuting || ext.weekendHangout,
      question: ext.whereShouldWeGoThis,
      options: isEn
        ? ['Chill cafe', 'Camping picnic', 'Watch a movie', 'Stay home and rest']
        : ['Cà phê chill', 'Dã ngoại cắm trại', 'Đi xem phim', 'Ở nhà ngủ'],
    },
    {
      label: collab?.pollTemplateTime || ext.meetingTime,
      question: ext.whatTimeShouldWeMeet,
      options: isEn
        ? ['08:00 AM', '10:30 AM', '02:00 PM', '06:30 PM']
        : ['08:00 sáng', '10:30 sáng', '14:00 chiều', '18:30 tối'],
    },
  ];
}

export function getDefaultPollDeadlineIso(now = Date.now()): string {
  return new Date(now + DEFAULT_POLL_DURATION_DAYS * 24 * 60 * 60 * 1000).toISOString();
}

export function getDefaultPollDeadlineInput(now = Date.now()): string {
  return formatPollDeadlineInput(getDefaultPollDeadlineIso(now));
}

export function formatPollDeadlineInput(value?: string | null): string {
  if (!value) return '';
  const date = new Date(value);
  const pad = (number: number) => String(number).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

export function parsePollDeadlineInput(value: string): Date | null {
  const input = value.trim().replace(' ', 'T');
  if (!input) return null;
  const date = new Date(input);
  if (!Number.isFinite(date.getTime()) || formatPollDeadlineInput(date.toISOString()) !== input) {
    return null;
  }
  return date;
}

export function hasPollEnded(poll: { isClosed: boolean; deadline?: string | null }, now = Date.now()): boolean {
  return poll.isClosed || (poll.deadline != null && Date.parse(poll.deadline) <= now);
}

export function nextPollDeadlineDelay(
  polls: readonly { isClosed: boolean; deadline?: string | null }[],
  now: number,
): number | null {
  let next = Infinity;
  for (const poll of polls) {
    const deadline = poll.deadline ? Date.parse(poll.deadline) : Number.NaN;
    if (!poll.isClosed && deadline > now) next = Math.min(next, deadline);
  }
  return Number.isFinite(next) ? Math.max(0, Math.min(next - now, 2_147_483_647)) : null;
}

export function schedulePollDeadlineTick(
  poll: { isClosed?: boolean; deadline?: string | null } | null | undefined,
  onExpire: () => void,
): (() => void) | undefined {
  if (!poll || poll.isClosed || !poll.deadline) return undefined;
  const delay = nextPollDeadlineDelay([{ isClosed: Boolean(poll.isClosed), deadline: poll.deadline }], Date.now());
  if (delay === null) return undefined;
  const timer = setTimeout(onExpire, delay + 50);
  return () => clearTimeout(timer);
}
