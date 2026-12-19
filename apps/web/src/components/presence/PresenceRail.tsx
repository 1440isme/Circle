'use client';

import React from 'react';
import { useRouter } from 'next/navigation';
import {
  Calendar,
  Clock,
  CalendarDays,
  MapPin,
  Navigation,
  Plus,
  ChevronRight,
  ChevronDown,
  ChevronUp,
  Radio,
  Video,
  Phone,
  PhoneCall,
  ShieldCheck,
  UserCheck,
  UserPlus,
  Users,
  Settings,
  Crown,
  Sparkles,
  Bell,
  Vote,
  CheckCircle2,
} from 'lucide-react';
import { CalendarEventType, EventRsvpStatus } from '@circle/types';
import { formatDateKey, getUiExt } from '@circle/shared';
import { useAuth } from '../../context/AuthContext';
import { useLanguageStore } from '../../stores/language.store';
import { useCircleStore } from '../../stores/circle.store';
import { useCircleMembersQuery, useCircleJoinRequestsQuery } from '../../hooks/use-circle-queries';
import {
  useUpcomingCalendarEventsQuery,
  useLiveLocationsQuery,
  usePollsQuery,
  TOOLS_KEYS,
} from '../../hooks/use-circle-tools';
import { useCirclePresence } from '../../hooks/use-circle-presence';
import {
  useActiveCallQuery,
  useInitiateCallMutation,
  useJoinCallMutation,
} from '../../hooks/use-call-queries';
import { MemberRole, CallType, CallStatus } from '@circle/types';
import { useQueryClient } from '@tanstack/react-query';
import { getSocket } from '../../lib/socket';
import { Avatar } from '../ui/Avatar';

export const PresenceRail: React.FC = () => {
  const router = useRouter();
  const { user } = useAuth();
  const t = useLanguageStore((s) => s.t);
  const locale = useLanguageStore((s) => s.locale);
  const activeCircle = useCircleStore((s) => s.activeCircle);
  const setManageModalOpen = useCircleStore((s) => s.setManageModalOpen);
  const setActiveCallStageSession = useCircleStore((s) => s.setActiveCallStageSession);
  const setActiveCircleView = useCircleStore((s) => s.setActiveCircleView);
  const activeCircleView = useCircleStore((s) => s.activeCircleView);
  const setTargetCalendarEvent = useCircleStore((s) => s.setTargetCalendarEvent);
  const resetCalendarView = useCircleStore((s) => s.resetCalendarView);
  const setTargetLocationCoords = useCircleStore((s) => s.setTargetLocationCoords);
  const setNotificationPollId = useCircleStore((s) => s.setNotificationPollId);
  const [isRailVisible, setIsRailVisible] = React.useState(false);

  React.useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const mql = window.matchMedia('(min-width: 1024px)');
    const sync = () => setIsRailVisible(mql.matches);
    sync();
    mql.addEventListener('change', sync);
    return () => mql.removeEventListener('change', sync);
  }, []);

  const gatedCircleId = isRailVisible ? activeCircle?.id || null : null;

  const { data: activeCall } = useActiveCallQuery(gatedCircleId, { enabled: isRailVisible });
  const initiateCallMutation = useInitiateCallMutation();
  const joinCallMutation = useJoinCallMutation();
  const { data: calendarEvents = [] } = useUpcomingCalendarEventsQuery(
    gatedCircleId,
    { enabled: isRailVisible },
  );
  const { data: activeLocations = [] } = useLiveLocationsQuery(gatedCircleId, {
    enabled: isRailVisible,
  });
  const { data: polls = [] } = usePollsQuery(gatedCircleId, { enabled: isRailVisible });
  const queryClient = useQueryClient();

  const activePolls = React.useMemo(() => {
    const now = Date.now();
    return polls.filter((p) => {
      if (p.isClosed) return false;
      if (p.deadline && new Date(p.deadline).getTime() <= now) return false;
      return true;
    });
  }, [polls]);

  React.useEffect(() => {
    if (!activeCircle?.id) return;
    const socket = getSocket();
    if (!socket) return;

    const handlePollUpdate = () => {
      void queryClient.invalidateQueries({ queryKey: TOOLS_KEYS.polls(activeCircle.id) });
    };

    const handleCalendarUpdate = () => {
      void queryClient.invalidateQueries({ queryKey: TOOLS_KEYS.upcomingCalendar(activeCircle.id) });
    };

    socket.on('circle:poll-created', handlePollUpdate);
    socket.on('circle:poll-updated', handlePollUpdate);
    socket.on('circle:poll-voted', handlePollUpdate);
    socket.on('circle:poll-closed', handlePollUpdate);
    socket.on('circle:poll-deleted', handlePollUpdate);
    socket.on('circle:calendar-event-updated', handleCalendarUpdate);
    socket.on('circle:calendar-event-rsvp-updated', handleCalendarUpdate);

    return () => {
      socket.off('circle:poll-created', handlePollUpdate);
      socket.off('circle:poll-updated', handlePollUpdate);
      socket.off('circle:poll-voted', handlePollUpdate);
      socket.off('circle:poll-closed', handlePollUpdate);
      socket.off('circle:poll-deleted', handlePollUpdate);
      socket.off('circle:calendar-event-updated', handleCalendarUpdate);
      socket.off('circle:calendar-event-rsvp-updated', handleCalendarUpdate);
    };
  }, [activeCircle?.id, queryClient]);

  const upcomingEvents = React.useMemo(() => {
    const now = Date.now();
    return calendarEvents
      .filter((ev) => {
        if (ev.isCancelled) return false;
        const startMs = new Date(ev.startTime).getTime();
        const endMs = ev.endTime ? new Date(ev.endTime).getTime() : startMs + 1000 * 60 * 30;
        return endMs >= now;
      })
      .sort((a, b) => new Date(a.startTime).getTime() - new Date(b.startTime).getTime())
      .slice(0, 4);
  }, [calendarEvents]);

  const handleStartCall = async (type: CallType) => {
    if (!activeCircle) return;
    try {
      const res = await initiateCallMutation.mutateAsync({
        circleId: activeCircle.id,
        callType: type,
      });
      const session = (res as any)?.callSession || res;
      if (session) {
        setActiveCallStageSession(session);
      }
    } catch (err) {
      console.warn('Failed to initiate call from PresenceRail:', err);
    }
  };

  const handleJoinActiveCall = () => {
    if (!activeCall) return;
    joinCallMutation.mutate({ callSessionId: activeCall.id, circleId: activeCircle?.id });
    setActiveCallStageSession(activeCall);
  };

  const handleJumpToPoll = (pollId: string) => {
    setActiveCircleView('polls');
    setNotificationPollId(pollId);
    router.push('/polls');
  };

  const activeParticipants = (activeCall?.participants || []).filter((p: any) => !p.leftAt);

  const [isMembersExpanded, setIsMembersExpanded] = React.useState(false);
  const { data: members = [] } = useCircleMembersQuery(gatedCircleId, { enabled: isRailVisible });
  const { isUserOnline, onlineCount } = useCirclePresence(gatedCircleId);

  const effectiveOnlineCount = React.useMemo(() => {
    const activeMembersOnline = members.filter(
      (m) => isUserOnline(m.userId) || m.userId === user?.id
    ).length;
    return Math.max(onlineCount, activeMembersOnline);
  }, [members, isUserOnline, user?.id, onlineCount]);

  // Smart member sorting: Current user -> Owner -> Online members -> Alphabetical
  const sortedMembers = React.useMemo(() => {
    return [...members].sort((a, b) => {
      if (a.userId === user?.id) return -1;
      if (b.userId === user?.id) return 1;
      if (a.role === MemberRole.OWNER) return -1;
      if (b.role === MemberRole.OWNER) return 1;
      const aOnline = isUserOnline(a.userId);
      const bOnline = isUserOnline(b.userId);
      if (aOnline && !bOnline) return -1;
      if (!aOnline && bOnline) return 1;
      const aName = a.user?.profile?.displayName || a.user?.email || '';
      const bName = b.user?.profile?.displayName || b.user?.email || '';
      return aName.localeCompare(bName);
    });
  }, [members, user?.id, isUserOnline]);

  const MAX_COMPACT_MEMBERS = 5;
  const hasMemberOverflow = sortedMembers.length > MAX_COMPACT_MEMBERS;
  const displayMembers =
    isMembersExpanded || !hasMemberOverflow
      ? sortedMembers
      : sortedMembers.slice(0, MAX_COMPACT_MEMBERS);

  // Check caller role in active circle (2-role hierarchy: OWNER and MEMBER)
  const currentMember = members.find((m) => m.userId === user?.id);
  const isOwner = currentMember?.role === MemberRole.OWNER;

  const { data: joinRequests = [] } = useCircleJoinRequestsQuery(
    gatedCircleId,
    isRailVisible && isOwner,
  );

  const displayName = user?.profile?.displayName || user?.email?.split('@')[0] || t.auth.guest;
  const roleLabel = user?.globalRole === 'ADMIN' ? t.auth.admin : t.auth.member;

  if (!activeCircle) {
    return null;
  }

  return (
    <aside className="hidden lg:flex w-72 2xl:w-76 shrink-0 flex-col gap-4 bg-white dark:bg-circle-dark-surface p-3 pt-16 min-[1680px]:pt-3 h-full overflow-y-auto transition-colors border-l border-circle-hairline/60 dark:border-circle-dark-hairline/60">

      {/* Active Circle Members Rail (Flat container without visible border barrier) */}
      {activeCircle && (
        <div className="p-1 transition-colors">
          <div className="flex items-center justify-between mb-2.5">
            <div className="flex items-center gap-2 px-1">
              <Users className="h-4 w-4 text-circle-sage dark:text-circle-primary shrink-0" />
              <span className="text-[11px] font-bold uppercase tracking-wider text-circle-charcoal dark:text-circle-dark-text">
                {t.circle.membersTitle} ({members.length})
              </span>
            </div>
            <div className="flex items-center gap-1.5">
              <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-circle-success dark:text-circle-dark-success bg-circle-success/10 dark:bg-circle-dark-success/15 border border-circle-success/20 dark:border-circle-dark-success/25 px-2 py-0.5 rounded-full shrink-0 whitespace-nowrap">
                <span className="h-1.5 w-1.5 rounded-full bg-circle-primary dark:bg-circle-dark-primary animate-pulse shrink-0" />
                <span>{effectiveOnlineCount} {t.presence.online}</span>
              </span>
              <button
                onClick={() => setManageModalOpen(true, 'members')}
                className="relative p-1.5 rounded-lg hover:bg-circle-wash dark:hover:bg-circle-dark-wash text-circle-sage dark:text-circle-primary transition-colors"
                title={t.circle.manageMembers}
              >
                <Settings className="h-3.5 w-3.5 text-circle-sage dark:text-circle-primary" />
                {joinRequests.length > 0 && (
                  <span className="absolute -top-1 -right-1 h-2.5 w-2.5 rounded-full bg-circle-primary ring-2 ring-white dark:ring-circle-dark-surface animate-pulse" />
                )}
              </button>
            </div>
          </div>

          <div className={`space-y-0.5 ${isMembersExpanded ? 'max-h-56 overflow-y-auto pr-1' : ''}`}>
            {displayMembers.map((m) => {
              const rawName =
                m.user?.profile?.displayName || m.user?.email?.split('@')[0] || t.auth.member;
              const trimmedName = rawName.trimEnd();
              const openParenIdx = trimmedName.endsWith(')') ? trimmedName.lastIndexOf('(') : -1;
              const cleanName = (openParenIdx > 0 ? trimmedName.slice(0, openParenIdx).trim() : trimmedName) || rawName;
              const isOnline = isUserOnline(m.userId) || m.userId === user?.id;
              const isMe = m.userId === user?.id;

              return (
                <div
                  key={m.id}
                  className="flex items-center justify-between py-1.5 px-2 rounded-lg hover:bg-circle-canvas dark:hover:bg-circle-dark-canvas transition-colors"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div className="relative shrink-0">
                      <Avatar
                        name={cleanName}
                        src={m.user?.profile?.avatarUrl}
                        size={28}
                        variant="user"
                      />
                      <span
                        className={`absolute -bottom-0.5 -right-0.5 h-2 w-2 rounded-full ring-1 ring-white dark:ring-circle-dark-surface ${
                          isOnline ? 'bg-circle-primary' : 'bg-circle-slate/40 dark:bg-circle-dark-muted/40'
                        }`}
                      />
                    </div>
                    <span className="text-xs font-semibold text-circle-charcoal dark:text-circle-dark-text truncate">
                      {cleanName} {isMe && <span className="text-[10px] text-circle-slate dark:text-circle-dark-muted font-normal">({t.collab.meLabel || 'Bạn'})</span>}
                    </span>
                  </div>

                  {m.role === MemberRole.OWNER && (
                    <span title={t.circle.memberRoleOwner} className="shrink-0 flex items-center">
                      <Crown className="h-3.5 w-3.5 text-circle-warning" />
                    </span>
                  )}
                </div>
              );
            })}
          </div>

          {/* Smart Member Overflow Toggle */}
          {hasMemberOverflow && (
            <div className="pt-1">
              {isMembersExpanded ? (
                <button
                  type="button"
                  onClick={() => setIsMembersExpanded(false)}
                  className="w-full flex items-center justify-center gap-1.5 py-1.5 px-2 rounded-lg bg-circle-canvas/60 dark:bg-circle-dark-canvas/60 hover:bg-circle-wash dark:hover:bg-circle-dark-wash text-[11px] font-semibold text-circle-slate dark:text-circle-dark-muted transition-all active:scale-98"
                >
                  <ChevronUp className="h-3 w-3 text-circle-sage dark:text-circle-primary" />
                  <span>Thu gọn danh sách</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => setIsMembersExpanded(true)}
                  className="w-full flex items-center justify-between py-1.5 px-2 rounded-lg bg-circle-canvas/60 dark:bg-circle-dark-canvas/60 hover:bg-circle-wash dark:hover:bg-circle-dark-wash text-[11px] font-semibold text-circle-slate dark:text-circle-dark-muted transition-all active:scale-98"
                >
                  <div className="flex items-center gap-1.5">
                    <span className="flex h-5 items-center justify-center rounded-full bg-circle-primary/20 text-circle-sage dark:text-circle-primary font-bold px-1.5 text-[10px]">
                      +{sortedMembers.length - MAX_COMPACT_MEMBERS}
                    </span>
                    <span>thành viên khác</span>
                  </div>
                  <span className="text-[10px] text-circle-sage dark:text-circle-primary font-bold flex items-center gap-0.5">
                    <span>Xem thêm</span>
                    <ChevronDown className="h-3 w-3" />
                  </span>
                </button>
              )}
            </div>
          )}

          {/* Quick Invite / Manage Button (Distinct card border & elevation on both light & dark mode) */}
          <button
            onClick={() => setManageModalOpen(true, isOwner && joinRequests.length > 0 ? 'requests' : 'chatInfo')}
            className="mt-2.5 w-full py-2 px-3 rounded-lg border border-circle-hairline dark:border-circle-dark-hairline bg-circle-canvas/80 dark:bg-circle-dark-canvas/80 hover:bg-circle-wash dark:hover:bg-circle-dark-wash text-xs font-semibold text-circle-charcoal dark:text-circle-dark-text transition-all flex items-center justify-center gap-2 shadow-xs active:scale-98"
          >
            <UserPlus className="h-3.5 w-3.5 text-circle-primary shrink-0" />
            <span>{t.circle.invitesAndRequests}</span>
            {joinRequests.length > 0 && (
              <span className="rounded-full px-1.5 py-0.2 text-[10px] bg-circle-primary text-circle-charcoal dark:text-circle-dark-canvas font-bold ml-auto">
                {joinRequests.length}
              </span>
            )}
          </button>
        </div>
      )}

      {/* Divider line between members list and voice stage */}
      <div className="border-t border-circle-hairline/80 dark:border-circle-dark-hairline/80 my-1 mx-1" />

      {/* Voice & Video Stage Status (Flat container without visible border barrier) */}
      <div className="p-1 transition-all">
        <div className="flex items-center justify-between mb-2 px-1">
          <div className="flex items-center gap-2">
            <Radio className="h-4 w-4 text-circle-primary shrink-0" />
            <span className="text-[11px] font-bold text-circle-slate dark:text-circle-dark-muted uppercase tracking-wider">
              {t.home.realtimeVoiceStage}
            </span>
          </div>
          {activeCall && (
            <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[10px] font-bold bg-circle-success/10 text-circle-success dark:text-circle-dark-success border border-circle-success/20">
              <span className="h-1.5 w-1.5 rounded-full bg-circle-primary animate-pulse" />
              <span>LIVE</span>
            </span>
          )}
        </div>

        {activeCall ? (
          /* Active Call State */
          <div>
            <div className="flex items-center gap-2.5 mb-2.5">
              {activeCall.callType === CallType.VIDEO ? (
                <Video className="h-5 w-5 text-circle-primary shrink-0" />
              ) : (
                <PhoneCall className="h-5 w-5 text-circle-primary shrink-0" />
              )}
              <div className="min-w-0">
                <h4 className="text-xs font-bold text-circle-charcoal dark:text-circle-dark-text truncate">
                  {activeCall.callType === CallType.VIDEO
                    ? t.calls.groupVideoCall
                    : t.calls.groupVoiceRoom}
                </h4>
                <p className="text-[11px] text-circle-slate dark:text-circle-dark-muted">
                  {t.calls.participantsCountShort.replace('{count}', String(activeParticipants.length))}
                </p>
              </div>
            </div>

            {/* Participant Avatars */}
            {activeParticipants.length > 0 && (
              <div className="flex items-center gap-1.5 mb-3.5 pl-1">
                {activeParticipants.slice(0, 4).map((p: any) => {
                  const matchedMember = members.find(
                    (m) =>
                      m.id === p.memberId ||
                      m.userId === p.member?.userId ||
                      m.userId === p.userId,
                  );
                  const pName =
                    matchedMember?.user?.profile?.displayName ||
                    p.member?.user?.profile?.displayName ||
                    matchedMember?.nickname ||
                    matchedMember?.user?.email?.split('@')[0] ||
                    p.member?.user?.email?.split('@')[0] ||
                    t.calls.memberDefault;
                  const pAvatar =
                    matchedMember?.user?.profile?.avatarUrl ||
                    p.member?.user?.profile?.avatarUrl;
                  return (
                    <Avatar
                      key={p.id}
                      name={pName}
                      src={pAvatar}
                      size={24}
                      variant="user"
                      title={pName}
                      className="ring-2 ring-white dark:ring-circle-dark-surface shadow-xs"
                    />
                  );
                })}
                {activeParticipants.length > 4 && (
                  <span className="text-[10px] text-circle-slate dark:text-circle-dark-muted font-bold ml-1">
                    +{activeParticipants.length - 4}
                  </span>
                )}
              </div>
            )}

            <button
              type="button"
              onClick={handleJoinActiveCall}
              className="flex w-full items-center justify-center gap-2 rounded-lg bg-circle-primary hover:bg-circle-primary/90 active:scale-98 text-circle-charcoal dark:text-circle-dark-canvas py-2 px-3 text-xs font-bold transition-all shadow-md shadow-circle-primary/20"
            >
              <PhoneCall className="h-3.5 w-3.5 animate-pulse" />
              <span>{t.calls.joinCall}</span>
            </button>
          </div>
        ) : (
          /* Empty Call State with Quick Start Options (No redundant negative notice) */
          <div>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => handleStartCall(CallType.AUDIO)}
                disabled={initiateCallMutation.isPending}
                className="flex items-center justify-center gap-1.5 rounded-lg border border-circle-hairline dark:border-circle-dark-hairline bg-white dark:bg-circle-dark-surface hover:bg-circle-canvas dark:hover:bg-circle-dark-canvas py-1.5 px-2 text-xs font-semibold text-circle-charcoal dark:text-circle-dark-text transition-all active:scale-98 disabled:opacity-50"
              >
                <Phone className="h-3.5 w-3.5 text-circle-primary" />
                <span>{t.calls.startAudioCall}</span>
              </button>
              <button
                type="button"
                onClick={() => handleStartCall(CallType.VIDEO)}
                disabled={initiateCallMutation.isPending}
                className="flex items-center justify-center gap-1.5 rounded-lg border border-circle-hairline dark:border-circle-dark-hairline bg-white dark:bg-circle-dark-surface hover:bg-circle-canvas dark:hover:bg-circle-dark-canvas py-1.5 px-2 text-xs font-semibold text-circle-charcoal dark:text-circle-dark-text transition-all active:scale-98 disabled:opacity-50"
              >
                <Video className="h-3.5 w-3.5 text-circle-primary" />
                <span>{t.calls.startVideoCall}</span>
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Upcoming Circle Events (Only shown when there are active/upcoming events) */}
      {upcomingEvents.length > 0 && (
        <div className="flex flex-col gap-2 pt-2 border-t border-circle-hairline dark:border-circle-dark-hairline">
          <div className="flex items-center justify-between mb-2 px-1">
            <div className="flex items-center gap-2">
              <CalendarDays className="h-4 w-4 text-circle-sage dark:text-circle-primary shrink-0" />
              <span className="text-[11px] font-bold text-circle-charcoal dark:text-circle-dark-text uppercase tracking-wider">
                {t.collab.railUpcomingEvents}
              </span>
              <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded-full bg-circle-primary/15 text-circle-sage dark:text-circle-primary">
                {upcomingEvents.length}
              </span>
            </div>
            <button
              type="button"
              onClick={() => {
                resetCalendarView();
                setActiveCircleView('calendar');
                router.push('/calendar');
              }}
              className="text-[11px] font-semibold text-circle-sage dark:text-circle-primary hover:underline flex items-center gap-0.5"
            >
              <span>{t.collab.railOpenCalendar}</span>
              <ChevronRight className="h-3 w-3" />
            </button>
          </div>

          <div className="space-y-2">
            {upcomingEvents.map((ev: any) => {
              const evType = (ev.eventType || CalendarEventType.EVENT) as CalendarEventType;
              const start = new Date(ev.startTime);
              const occKey = formatDateKey(start);
              const rawRsvps = (ev.rsvps || []).filter(
                (r: any) => !r.occurrenceDate || r.occurrenceDate === occKey,
              );
              const dedupedMap = new Map<string, any>();
              for (const r of rawRsvps) {
                if (!r?.userId) continue;
                const existing = dedupedMap.get(r.userId);
                if (!existing || (r.occurrenceDate === occKey && existing.occurrenceDate !== occKey)) {
                  dedupedMap.set(r.userId, r);
                }
              }
              const rsvps = Array.from(dedupedMap.values());
              const yesList = rsvps.filter((r) => r.status === EventRsvpStatus.YES);
              const myRsvp = rsvps.find((r) => r.userId === user?.id)?.status as EventRsvpStatus | undefined;
              const endDate = ev.endTime ? new Date(ev.endTime) : null;
              const pad = (n: number) => (n < 10 ? `0${n}` : `${n}`);
              const startTimeStr = `${pad(start.getHours())}:${pad(start.getMinutes())}`;
              const endTimeStr = endDate ? `${pad(endDate.getHours())}:${pad(endDate.getMinutes())}` : null;
              const startDateStr = `${pad(start.getDate())}/${pad(start.getMonth() + 1)}/${start.getFullYear()}`;
              const endDateStr = endDate
                ? `${pad(endDate.getDate())}/${pad(endDate.getMonth() + 1)}/${endDate.getFullYear()}`
                : null;
              const isSameDay = !endDate || startDateStr === endDateStr;
              const timeStr = isSameDay
                ? `${startTimeStr}${endTimeStr ? ` – ${endTimeStr}` : ''} · ${startDateStr}`
                : `${startTimeStr}, ${startDateStr} → ${endTimeStr || ''}, ${endDateStr}`;
              const uiExt = getUiExt(locale);

              return (
                <div role="button" tabIndex={0} onKeyDown={(e) => { if (e.target === e.currentTarget && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); e.currentTarget.click(); } }}
                  key={ev.id}
                  onClick={() => {
                    setActiveCircleView('calendar');
                    setTargetCalendarEvent(start.toISOString(), ev.id);
                    router.push('/calendar');
                  }}
                  className="rounded-xl border border-circle-hairline/80 dark:border-circle-dark-hairline/80 bg-circle-canvas/60 dark:bg-circle-dark-canvas/60 p-2.5 hover:border-circle-primary/50 transition-all cursor-pointer group space-y-1.5"
                >
                  {/* Header */}
                  <div className="flex items-center gap-1.5 min-w-0">
                    {evType === CalendarEventType.REMINDER ? (
                      <Bell className="h-3.5 w-3.5 text-circle-sage dark:text-circle-primary shrink-0" />
                    ) : evType === CalendarEventType.ANNIVERSARY ? (
                      <Sparkles className="h-3.5 w-3.5 text-circle-sage dark:text-circle-primary shrink-0" />
                    ) : (
                      <CalendarDays className="h-3.5 w-3.5 text-circle-sage dark:text-circle-primary shrink-0" />
                    )}
                    <span className="text-xs font-bold text-circle-charcoal dark:text-circle-dark-text group-hover:text-circle-sage dark:group-hover:text-circle-primary truncate">
                      {ev.eventTitle}
                    </span>
                  </div>

                  {/* Time & Location */}
                  <div className="space-y-0.5 text-[10px] text-circle-slate dark:text-circle-dark-muted">
                    <div className="flex items-center gap-1">
                      <Clock className="h-2.5 w-2.5 shrink-0 text-circle-sage dark:text-circle-primary" />
                      <span>{timeStr}</span>
                    </div>
                    {ev.location && (
                      <div className="flex items-center gap-1">
                        <MapPin className="h-2.5 w-2.5 shrink-0 text-circle-sage dark:text-circle-primary" />
                        <span className="truncate">{ev.location}</span>
                      </div>
                    )}
                  </div>

                  {/* Footer matching Poll card style (count + responded tag) */}
                  {evType === CalendarEventType.EVENT && (
                    <div className="flex items-center justify-between text-[10px] text-circle-slate dark:text-circle-dark-muted pt-0.5">
                      <span className="font-medium">
                        {t.collab.railMembersGoing.replace('{count}', String(yesList.length))}
                      </span>
                      {myRsvp && (
                        <span className="text-circle-sage dark:text-circle-primary font-semibold flex items-center gap-1">
                          <CheckCircle2 className="h-3 w-3" />
                          <span>
                            {myRsvp === EventRsvpStatus.YES
                              ? uiExt.going
                              : myRsvp === EventRsvpStatus.MAYBE
                                ? uiExt.maybe
                                : uiExt.decline}
                          </span>
                        </span>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Live Locations Broadcasting Status (Only shown when members are actively sharing) */}
      {activeLocations.length > 0 && (
        <div className="flex flex-col gap-2 pt-2 border-t border-circle-hairline dark:border-circle-dark-hairline">
          <div className="flex items-center justify-between mb-2 px-1">
            <div className="flex items-center gap-2">
              <Navigation className="h-4 w-4 text-circle-sage dark:text-circle-primary shrink-0" />
              <span className="text-[11px] font-bold text-circle-charcoal dark:text-circle-dark-text uppercase tracking-wider">
                {t.collab.railLiveLocations}
              </span>
              <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded-full bg-circle-primary/15 text-circle-sage dark:text-circle-primary">
                {activeLocations.length}
              </span>
            </div>
            <button
              type="button"
              onClick={() => {
                setActiveCircleView('location');
                router.push('/location');
              }}
              className="text-[11px] font-semibold text-circle-sage dark:text-circle-primary hover:underline flex items-center gap-0.5"
            >
              <span>{t.collab.railOpenMap}</span>
              <ChevronRight className="h-3 w-3" />
            </button>
          </div>

          <div className="space-y-1.5">
            {activeLocations.map((loc) => {
              const isMe = loc.member?.userId === user?.id;
              const name = loc.member?.user?.profile?.displayName || t.collab.memberDefault;
              const avatar = loc.member?.user?.profile?.avatarUrl;

              return (
                <div role="button" tabIndex={0} onKeyDown={(e) => { if (e.target === e.currentTarget && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); e.currentTarget.click(); } }}
                  key={loc.id}
                  onClick={() => {
                    setActiveCircleView('location');
                    setTargetLocationCoords({ lat: loc.latitude, lng: loc.longitude });
                    router.push('/location');
                  }}
                  className="rounded-xl border border-circle-hairline/80 dark:border-circle-dark-hairline/80 bg-circle-canvas/60 dark:bg-circle-dark-canvas/60 p-2 hover:border-circle-primary/50 transition-all cursor-pointer group flex items-center justify-between gap-2"
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <div className="relative shrink-0">
                      <Avatar name={name} src={avatar} size={28} variant="user" />
                      <span className="absolute bottom-0 right-0 w-1.5 h-1.5 rounded-full bg-circle-primary ring-1 ring-white dark:ring-circle-dark-surface" />
                    </div>
                    <span className="text-xs font-semibold text-circle-charcoal dark:text-circle-dark-text group-hover:text-circle-sage dark:group-hover:text-circle-primary truncate">
                      {name} {isMe && ` ${t.collab.meLabel}`}
                    </span>
                  </div>

                  <span className="text-[10px] font-medium text-circle-sage dark:text-circle-primary shrink-0 flex items-center gap-1">
                    <span className="w-1.5 h-1.5 rounded-full bg-circle-primary animate-pulse" />
                    {t.collab.railSharingActive}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Active Group Polls (Only shown when there are active/unexpired polls) */}
      {activePolls.length > 0 && (
        <div className="flex flex-col gap-2 pt-2 border-t border-circle-hairline dark:border-circle-dark-hairline">
          <div className="flex items-center justify-between mb-2 px-1">
            <div className="flex items-center gap-2">
              <Vote className="h-4 w-4 text-circle-sage dark:text-circle-primary shrink-0" />
              <span className="text-[11px] font-bold text-circle-charcoal dark:text-circle-dark-text uppercase tracking-wider">
                {t.collab.railActivePolls}
              </span>
              <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded-full bg-circle-primary/15 text-circle-sage dark:text-circle-primary">
                {activePolls.length}
              </span>
            </div>
            <button
              type="button"
              onClick={() => {
                setActiveCircleView('polls');
                router.push('/polls');
              }}
              className="text-[11px] font-semibold text-circle-sage dark:text-circle-primary hover:underline flex items-center gap-0.5"
            >
              <span>{t.collab.railOpenPolls}</span>
              <ChevronRight className="h-3 w-3" />
            </button>
          </div>

          <div className="space-y-1.5">
            {activePolls.map((poll) => {
              const hasVoted = Boolean(poll.userVotedOptionId);
              return (
                <div role="button" tabIndex={0} onKeyDown={(e) => { if (e.target === e.currentTarget && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); e.currentTarget.click(); } }}
                  key={poll.id}
                  onClick={() => handleJumpToPoll(poll.id)}
                  className="rounded-xl border border-circle-hairline/80 dark:border-circle-dark-hairline/80 bg-circle-canvas/60 dark:bg-circle-dark-canvas/60 p-2.5 hover:border-circle-primary/50 transition-all cursor-pointer group flex items-start gap-2.5"
                >
                  <Vote className="h-4 w-4 text-circle-sage dark:text-circle-primary shrink-0 mt-0.5" />
                  <div className="min-w-0 flex-1 space-y-1">
                    <span className="text-xs font-bold text-circle-charcoal dark:text-circle-dark-text group-hover:text-circle-sage dark:group-hover:text-circle-primary line-clamp-2 block leading-snug">
                      {poll.question}
                    </span>
                    <div className="flex items-center justify-between text-[10px] text-circle-slate dark:text-circle-dark-muted pt-0.5">
                      <span className="font-medium">
                        {t.collab.railTotalVotes.replace('{count}', String(poll.totalVotes || 0))}
                      </span>
                      {hasVoted && (
                        <span className="text-circle-sage dark:text-circle-primary font-semibold flex items-center gap-1">
                          <CheckCircle2 className="h-3 w-3" />
                          <span>{t.collab.railVoted}</span>
                        </span>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </aside>
  );
};
