'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useRouter, usePathname } from 'next/navigation';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  MessageSquare,
  Image as ImageIcon,
  Calendar,
  FileSpreadsheet,
  HelpCircle,
  Settings,
  Plus,
  HeartHandshake,
  Check,
  ChevronDown,
  Link2,
  KeyRound,
  Camera,
  MapPin,
  Vote,
  X,
} from 'lucide-react';
import { useLanguageStore } from '../../stores/language.store';
import { useCircleStore } from '../../stores/circle.store';
import { useMyCirclesQuery, CIRCLE_KEYS, type CircleListItem } from '../../hooks/use-circle-queries';
import { TOOLS_KEYS } from '../../hooks/use-circle-tools';
import { CHAT_KEYS } from '../../hooks/use-chat-queries';
import { MOMENT_KEYS } from '../../hooks/use-moment-queries';
import { createMomentApi, buildCircleInviteLink } from '@circle/shared';
import type { HomeSummaryResponse } from '@circle/types';
import { apiRequest } from '../../lib/api';
import { Avatar } from '../ui/Avatar';

interface NavItemProps {
  icon: React.ReactNode;
  label: string;
  count?: number;
  active?: boolean;
  onClick?: () => void;
  onPrefetch?: () => void;
}

const NavItem: React.FC<NavItemProps> = ({ icon, label, count, active, onClick, onPrefetch }) => (
  <button
    type="button"
    onClick={onClick}
    onMouseEnter={onPrefetch}
    onFocus={onPrefetch}
    className={`flex w-full items-center justify-between rounded-lg px-3 py-2 text-xs sm:text-sm font-medium transition-all text-left ${
      active
        ? 'bg-circle-wash dark:bg-circle-dark-wash text-circle-sage dark:text-circle-primary font-bold shadow-xs'
        : 'text-circle-charcoal dark:text-circle-dark-text hover:bg-circle-canvas dark:hover:bg-circle-dark-canvas hover:text-circle-sage dark:hover:text-circle-primary'
    }`}
  >
    <div className="flex items-center gap-2.5 text-left min-w-0">
      <span className={`shrink-0 ${active ? 'text-circle-sage dark:text-circle-primary' : 'text-circle-slate dark:text-circle-dark-muted'}`}>{icon}</span>
      <span className="text-left leading-snug">{label}</span>
    </div>
    {count !== undefined && (
      <span
        className={`rounded-md px-1.5 py-0.5 text-[10px] font-bold shrink-0 ${
          active ? 'bg-circle-primary text-circle-charcoal' : 'bg-circle-canvas dark:bg-circle-dark-elevated text-circle-slate dark:text-circle-dark-muted'
        }`}
      >
        {count > 99 ? '99+' : count}
      </span>
    )}
  </button>
);

export const Sidebar: React.FC = () => {
  const router = useRouter();
  const pathname = usePathname();
  const queryClient = useQueryClient();
  const t = useLanguageStore((s) => s.t);
  const activeCircle = useCircleStore((s) => s.activeCircle);
  const setActiveCircle = useCircleStore((s) => s.setActiveCircle);
  const setCreateModalOpen = useCircleStore((s) => s.setCreateModalOpen);
  const setJoinModalOpen = useCircleStore((s) => s.setJoinModalOpen);
  const setAddCircleModalOpen = useCircleStore((s) => s.setAddCircleModalOpen);
  const setManageModalOpen = useCircleStore((s) => s.setManageModalOpen);
  const activeCircleView = useCircleStore((s) => s.activeCircleView);
  const setActiveCircleView = useCircleStore((s) => s.setActiveCircleView);
  const setActiveChannelId = useCircleStore((s) => s.setActiveChannelId);
  const resetCalendarView = useCircleStore((s) => s.resetCalendarView);
  const isMobileDrawerOpen = useCircleStore((s) => s.isMobileDrawerOpen);
  const setMobileDrawerOpen = useCircleStore((s) => s.setMobileDrawerOpen);

  const { data: circles = [], isLoading } = useMyCirclesQuery();
  const { data: homeSummary } = useQuery({
    queryKey: ['home-summary'],
    queryFn: async () => (await apiRequest<HomeSummaryResponse>('/circles/home-summary')).data,
    staleTime: 20_000,
    refetchInterval: 30_000,
    refetchIntervalInBackground: false,
  });
  const activeCircleSummary = homeSummary?.circles?.find((c) => c.circleId === activeCircle?.id);
  const rawChatUnread = activeCircleSummary?.unreadChatCount ?? 0;
  const rawMomentUnread = activeCircleSummary?.unreadMomentCount ?? 0;
  const unreadChatCount = pathname === '/chat' ? 0 : rawChatUnread;
  const unreadMomentCount = pathname === '/moments' ? 0 : rawMomentUnread;

  useEffect(() => {
    const circleId = activeCircle?.id;
    if (!circleId) return;
    const scope = pathname === '/chat' ? 'chat' : pathname === '/moments' ? 'moments' : null;
    if (!scope) return;
    const currentCount = scope === 'chat' ? rawChatUnread : rawMomentUnread;
    if (currentCount <= 0) return;

    queryClient.setQueryData<HomeSummaryResponse>(['home-summary'], (prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        circles: prev.circles.map((c) =>
          c.circleId === circleId
            ? scope === 'chat'
              ? { ...c, unreadChatCount: 0 }
              : { ...c, unreadMomentCount: 0 }
            : c,
        ),
      };
    });
    void apiRequest(`/circles/${circleId}/mark-seen`, {
      method: 'POST',
      body: JSON.stringify({ scope }),
    }).catch(() => {});
  }, [activeCircle?.id, pathname, queryClient, rawChatUnread, rawMomentUnread]);
  const [isDropdownOpen, setIsDropdownOpen] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  const navigateTo = (view: string) => {
    setMobileDrawerOpen(false);
    setActiveCircleView(view);
    router.push(`/${view}`);
  };

  const prefetchCircle = useCallback(
    (circle: CircleListItem) => {
      if (!circle?.id) return;
      void queryClient.prefetchQuery({
        queryKey: CIRCLE_KEYS.detail(circle.id),
        queryFn: async () => (await apiRequest(`/circles/${circle.id}`)).data,
        staleTime: 60 * 1000,
      });
      const firstChannelId = circle.channels?.[0]?.id;
      if (firstChannelId) {
        void queryClient.prefetchInfiniteQuery({
          queryKey: CHAT_KEYS.messages(firstChannelId),
          queryFn: async () => (await apiRequest(`/channels/${firstChannelId}/messages?limit=50`)).data,
          getNextPageParam: () => undefined,
          initialPageParam: null as string | null,
          staleTime: 30 * 1000,
        });
      }
    },
    [queryClient],
  );

  const prefetchToolView = useCallback(
    (view: string) => {
      router.prefetch(`/${view}`);
      const circleId = activeCircle?.id;
      if (!circleId) return;

      switch (view) {
        case 'chat': {
          const firstChannelId = (activeCircle as any)?.channels?.[0]?.id;
          if (firstChannelId) {
            void queryClient.prefetchInfiniteQuery({
              queryKey: CHAT_KEYS.messages(firstChannelId),
              queryFn: async () => (await apiRequest(`/channels/${firstChannelId}/messages?limit=50`)).data,
              getNextPageParam: () => undefined,
              initialPageParam: null as string | null,
              staleTime: 5 * 60 * 1000,
            });
            void queryClient.prefetchQuery({
              queryKey: CHAT_KEYS.pins(firstChannelId),
              queryFn: async () => (await apiRequest(`/channels/${firstChannelId}/pins`)).data,
              staleTime: 5 * 60 * 1000,
            });
          }
          break;
        }
        case 'moments':
          void queryClient.prefetchInfiniteQuery({
            queryKey: MOMENT_KEYS.circle(circleId),
            queryFn: async () => createMomentApi(apiRequest).circle(circleId),
            getNextPageParam: () => undefined,
            initialPageParam: undefined as string | undefined,
            staleTime: 5 * 60 * 1000,
          });
          break;
        case 'albums':
          void queryClient.prefetchQuery({
            queryKey: TOOLS_KEYS.albums(circleId),
            queryFn: async () => (await apiRequest(`/circles/${circleId}/albums`)).data,
            staleTime: 5 * 60 * 1000,
          });
          break;
        case 'calendar': {
          const now = new Date();
          const month = now.getMonth() + 1;
          const year = now.getFullYear();
          void queryClient.prefetchQuery({
            queryKey: TOOLS_KEYS.calendar(circleId, month, year),
            queryFn: async () =>
              (await apiRequest(`/circles/${circleId}/calendar-events?month=${month}&year=${year}`)).data,
            staleTime: 5 * 60 * 1000,
          });
          void queryClient.prefetchQuery({
            queryKey: TOOLS_KEYS.upcomingCalendar(circleId),
            queryFn: async () => (await apiRequest(`/circles/${circleId}/calendar-events/upcoming`)).data,
            staleTime: 5 * 60 * 1000,
          });
          break;
        }
        case 'planning':
          void queryClient.prefetchQuery({
            queryKey: TOOLS_KEYS.planningSheets(circleId),
            queryFn: async () => (await apiRequest(`/circles/${circleId}/planning-sheets`)).data,
            staleTime: 5 * 60 * 1000,
          });
          break;
        case 'location':
          void queryClient.prefetchQuery({
            queryKey: TOOLS_KEYS.liveLocations(circleId),
            queryFn: async () => (await apiRequest(`/circles/${circleId}/live-locations`)).data,
            staleTime: 60 * 1000,
          });
          break;
        case 'polls':
          void queryClient.prefetchQuery({
            queryKey: TOOLS_KEYS.polls(circleId),
            queryFn: async () => (await apiRequest(`/circles/${circleId}/polls`)).data,
            staleTime: 5 * 60 * 1000,
          });
          break;
        case 'anonymous':
          void queryClient.prefetchInfiniteQuery({
            queryKey: TOOLS_KEYS.anonymous(circleId),
            queryFn: async () => (await apiRequest(`/circles/${circleId}/anonymous-posts/page`)).data,
            getNextPageParam: () => undefined,
            initialPageParam: '',
            staleTime: 5 * 60 * 1000,
          });
          break;
        default:
          break;
      }
    },
    [activeCircle, queryClient, router],
  );

  // Idle-time route prefetching for instant tab switching on first click
  useEffect(() => {
    if (!activeCircle?.id) return;
    const routes = ['/chat', '/moments', '/albums', '/calendar', '/planning', '/location', '/polls', '/anonymous'];
    const prefetchRoutes = () => {
      for (const route of routes) {
        if (route !== pathname) {
          router.prefetch(route);
        }
      }
    };
    const w = window as unknown as {
      requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number;
      cancelIdleCallback?: (id: number) => void;
    };
    if (typeof w.requestIdleCallback === 'function') {
      const id = w.requestIdleCallback(prefetchRoutes, { timeout: 2000 });
      return () => w.cancelIdleCallback?.(id);
    }
    const timer = window.setTimeout(prefetchRoutes, 400);
    return () => window.clearTimeout(timer);
  }, [activeCircle?.id, pathname, router]);

  useEffect(() => {
    if (!isMobileDrawerOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMobileDrawerOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isMobileDrawerOpen, setMobileDrawerOpen]);

  useEffect(() => {
    if (!activeCircle?.id) return;
    const routes = ['/chat', '/moments', '/albums', '/calendar', '/planning', '/location', '/polls', '/anonymous'];
    const timer = setTimeout(() => {
      routes.forEach((route) => router.prefetch(route));
    }, 300);
    return () => clearTimeout(timer);
  }, [activeCircle?.id, router]);

  useEffect(() => {
    if (!isDropdownOpen) return;
    const onMouseDown = (e: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setIsDropdownOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setIsDropdownOpen(false);
    };
    document.addEventListener('mousedown', onMouseDown);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onMouseDown);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [isDropdownOpen]);

  const handleCopyLink = async () => {
    if (activeCircle?.inviteCode) {
      const url = buildCircleInviteLink(activeCircle.inviteCode, window.location.origin);
      try {
        await navigator.clipboard.writeText(url);
        setCopiedLink(true);
        setTimeout(() => setCopiedLink(false), 2000);
      } catch {
        // Ignore clipboard errors in non-secure contexts
      }
    }
  };

  const renderSidebarBody = () => (
    <>
      {/* Circle Switcher Section */}
      <div className="p-1 transition-colors">
        <div className="flex items-center justify-between mb-2">
          <span className="text-[11px] font-bold tracking-wider text-circle-slate dark:text-circle-dark-muted uppercase px-1">
            {t.nav.yourCircles}
          </span>
          <div className="flex items-center gap-1">
            {activeCircle?.inviteCode && (
              <button
                type="button"
                onClick={handleCopyLink}
                className="flex h-7 w-7 items-center justify-center rounded-lg bg-circle-canvas dark:bg-circle-dark-canvas text-circle-slate dark:text-circle-dark-muted hover:bg-circle-wash dark:hover:bg-circle-dark-wash hover:text-circle-sage dark:hover:text-circle-primary transition-colors"
                title={copiedLink ? t.home.linkCopiedNotice : t.home.copyLinkBtn}
                aria-label={t.home.copyLinkBtn}
              >
                {copiedLink ? (
                  <Check className="h-3.5 w-3.5 text-circle-sage dark:text-circle-primary" />
                ) : (
                  <Link2 className="h-3.5 w-3.5" />
                )}
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                setMobileDrawerOpen(false);
                setAddCircleModalOpen(true);
              }}
              className="flex h-7 w-7 items-center justify-center rounded-lg bg-circle-canvas dark:bg-circle-dark-canvas text-circle-slate dark:text-circle-dark-muted hover:bg-circle-wash dark:hover:bg-circle-dark-wash hover:text-circle-sage dark:hover:text-circle-primary transition-colors"
              title={t.circle.addCircleTitle}
              aria-label={t.circle.addCircleTitle}
            >
              <Plus className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>

        {isLoading ? (
          <div className="py-4 text-center text-xs text-circle-slate dark:text-circle-dark-muted animate-pulse">
            {t.circle.loadingCircles}
          </div>
        ) : circles.length > 0 ? (
          <div className="relative" ref={dropdownRef}>
            {/* Active Circle Button */}
            <button
              type="button"
              onClick={() => setIsDropdownOpen(!isDropdownOpen)}
              className="flex w-full items-center justify-between rounded-xl bg-circle-canvas dark:bg-circle-dark-canvas p-2.5 text-left hover:bg-circle-wash/80 dark:hover:bg-circle-dark-wash/80 transition-all shadow-2xs"
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <Avatar name={activeCircle?.name} src={activeCircle?.avatarUrl} size={32} variant="circle" />
                <div className="truncate">
                  <h4 className="text-xs font-semibold text-circle-charcoal dark:text-circle-dark-text truncate">
                    {activeCircle?.name || t.circle.selectCircle}
                  </h4>
                </div>
              </div>
              <ChevronDown className="h-3.5 w-3.5 text-circle-slate dark:text-circle-dark-muted shrink-0" />
            </button>

            {/* Circle Selector Dropdown */}
            {isDropdownOpen && (
              <div className="absolute left-0 right-0 top-full mt-1.5 z-30 rounded-xl border border-circle-hairline dark:border-circle-dark-hairline bg-white dark:bg-circle-dark-surface p-1.5 shadow-xl animate-in fade-in duration-150">
                <div className="max-h-48 overflow-y-auto space-y-0.5">
                  {circles.map((c) => (
                    <button
                      key={c.id}
                      type="button"
                      onMouseEnter={() => prefetchCircle(c)}
                      onFocus={() => prefetchCircle(c)}
                      onClick={() => {
                        setActiveCircle(c);
                        setIsDropdownOpen(false);
                        if (pathname === '/') {
                          router.push('/chat');
                        }
                      }}
                      className={`flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 text-left transition-colors ${
                        activeCircle?.id === c.id
                          ? 'bg-circle-wash dark:bg-circle-dark-wash text-circle-sage dark:text-circle-primary font-semibold'
                          : 'hover:bg-circle-canvas dark:hover:bg-circle-dark-canvas text-circle-charcoal dark:text-circle-dark-text'
                      }`}
                    >
                      <div className="flex items-center gap-2 truncate">
                        <Avatar name={c.name} src={c.avatarUrl} size={20} variant="circle" />
                        <span className="text-xs font-medium truncate">{c.name}</span>
                      </div>
                      {activeCircle?.id === c.id && (
                        <Check className="h-3.5 w-3.5 shrink-0 text-circle-sage dark:text-circle-primary" />
                      )}
                    </button>
                  ))}
                </div>

                <div className="pt-1.5 mt-1 border-t border-circle-hairline dark:border-circle-dark-hairline space-y-0.5">
                  <button
                    type="button"
                    onClick={() => {
                      setIsDropdownOpen(false);
                      setMobileDrawerOpen(false);
                      setCreateModalOpen(true);
                    }}
                    className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-xs font-medium text-circle-slate dark:text-circle-dark-muted hover:text-circle-sage dark:hover:text-circle-primary transition-colors"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    <span>{t.home.createCircleBtn}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setIsDropdownOpen(false);
                      setMobileDrawerOpen(false);
                      setJoinModalOpen(true);
                    }}
                    className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-xs font-medium text-circle-slate dark:text-circle-dark-muted hover:text-circle-sage dark:hover:text-circle-primary transition-colors"
                  >
                    <KeyRound className="h-3.5 w-3.5" />
                    <span>{t.home.joinWithCodeBtn}</span>
                  </button>
                </div>
              </div>
            )}
          </div>
        ) : (
          /* Clean Empty Circle State */
          <div className="flex flex-col gap-2 rounded-xl border border-dashed border-circle-hairline dark:border-circle-dark-hairline bg-circle-canvas/60 dark:bg-circle-dark-canvas/60 p-3 text-center">
            <div className="mx-auto flex h-8 w-8 items-center justify-center rounded-full bg-circle-primary/10 text-circle-sage dark:text-circle-primary">
              <HeartHandshake className="h-4 w-4" />
            </div>
            <div>
              <h4 className="text-xs font-semibold text-circle-charcoal dark:text-circle-dark-text">
                {t.nav.noActiveCircle}
              </h4>
              <p className="text-[10px] text-circle-slate dark:text-circle-dark-muted mt-0.5 leading-snug">
                {t.home.emptyCirclesTitle}
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                setMobileDrawerOpen(false);
                setAddCircleModalOpen(true);
              }}
              className="w-full rounded-lg bg-circle-charcoal dark:bg-circle-dark-primary py-1.5 text-xs font-medium text-white dark:text-circle-dark-canvas shadow-sm hover:bg-circle-charcoal/90 dark:hover:bg-circle-primary-hover transition-all active:scale-98"
            >
              {t.circle.addCircleTitle}
            </button>
          </div>
        )}
      </div>

      {/* Intimate Circle Navigation: Single Chat & Moments */}
      {Boolean(activeCircle && circles.length > 0) && (
        <>
          <div className="flex flex-col gap-1">
            <NavItem
              icon={<MessageSquare className="h-4 w-4" />}
              label={t.chat.title}
              count={unreadChatCount > 0 ? unreadChatCount : undefined}
              active={pathname === '/chat' || (pathname === '/' && activeCircleView === 'chat')}
              onPrefetch={() => prefetchToolView('chat')}
              onClick={() => {
                const defaultChannel = (activeCircle as any)?.channels?.[0];
                if (defaultChannel) {
                  setActiveChannelId(defaultChannel.id);
                }
                navigateTo('chat');
              }}
            />
            <NavItem
              icon={<Camera className="h-4 w-4" />}
              label={t.moments.momentWidgetTitle}
              count={unreadMomentCount > 0 ? unreadMomentCount : undefined}
              active={pathname === '/moments'}
              onPrefetch={() => prefetchToolView('moments')}
              onClick={() => navigateTo('moments')}
            />
          </div>

          {/* Divider line between navigation and group utilities */}
          <div className="border-t border-circle-hairline/80 dark:border-circle-dark-hairline/80 my-1 mx-1" />

          {/* Group Tools & Utilities */}
          <div className="flex flex-col gap-1 pt-1">
            <span className="px-3 text-xs font-semibold tracking-wider text-circle-slate dark:text-circle-dark-muted uppercase mb-1">
              {t.nav.groupTools}
            </span>
            <NavItem
              icon={<ImageIcon className="h-4 w-4" />}
              label={t.nav.photoAlbum}
              active={pathname === '/albums'}
              onPrefetch={() => prefetchToolView('albums')}
              onClick={() => navigateTo('albums')}
            />
            <NavItem
              icon={<Calendar className="h-4 w-4" />}
              label={t.nav.calendarEvents}
              active={pathname === '/calendar'}
              onPrefetch={() => prefetchToolView('calendar')}
              onClick={() => {
                resetCalendarView();
                navigateTo('calendar');
              }}
            />
            <NavItem
              icon={<FileSpreadsheet className="h-4 w-4" />}
              label={t.nav.planningSheet}
              active={pathname === '/planning'}
              onPrefetch={() => prefetchToolView('planning')}
              onClick={() => navigateTo('planning')}
            />
            <NavItem
              icon={<MapPin className="h-4 w-4" />}
              label={t.nav.liveLocation}
              active={pathname === '/location'}
              onPrefetch={() => prefetchToolView('location')}
              onClick={() => navigateTo('location')}
            />
            <NavItem
              icon={<Vote className="h-4 w-4" />}
              label={t.nav.groupPoll}
              active={pathname === '/polls'}
              onPrefetch={() => prefetchToolView('polls')}
              onClick={() => navigateTo('polls')}
            />
            <NavItem
              icon={<HelpCircle className="h-4 w-4" />}
              label={t.nav.reflectionMailbox}
              active={pathname === '/anonymous'}
              onPrefetch={() => prefetchToolView('anonymous')}
              onClick={() => navigateTo('anonymous')}
            />
          </div>

          {/* Circle Settings */}
          <div className="mt-auto pt-3">
            <NavItem
              icon={<Settings className="h-4 w-4" />}
              label={t.nav.circleSettings}
              onClick={() => {
                if (activeCircle) {
                  setMobileDrawerOpen(false);
                  setManageModalOpen(true, 'chatInfo');
                }
              }}
            />
          </div>
        </>
      )}
    </>
  );

  return (
    <>
      <aside className="hidden md:flex w-64 shrink-0 flex-col gap-4 bg-white dark:bg-circle-dark-surface p-3 pt-16 min-[1680px]:pt-3 h-full overflow-y-auto transition-colors border-r border-circle-hairline/60 dark:border-circle-dark-hairline/60">
        {renderSidebarBody()}
      </aside>

      {/* Responsive Mobile Navigation Drawer (< 768px) */}
      {isMobileDrawerOpen && (
        <div className="fixed inset-0 z-50 md:hidden flex animate-fadeIn">
          <div role="button" tabIndex={0} onKeyDown={(e) => { if (e.target === e.currentTarget && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); e.currentTarget.click(); } }}
            className="fixed inset-0 bg-black/50 backdrop-blur-xs"
            onClick={() => setMobileDrawerOpen(false)}
          />
          <aside className="relative z-10 w-72 max-w-[84vw] h-full flex flex-col gap-4 bg-white dark:bg-circle-dark-surface p-4 shadow-2xl border-r border-circle-hairline dark:border-circle-dark-hairline overflow-y-auto">
            <div className="flex items-center justify-between pb-2 border-b border-circle-hairline dark:border-circle-dark-hairline">
              <div className="flex items-center gap-2">
                <div className="flex h-7 w-7 items-center justify-center rounded-full bg-circle-primary text-circle-charcoal font-black text-xs">
                  C
                </div>
                <span className="text-sm font-bold text-circle-charcoal dark:text-circle-dark-text">
                  {t.common.appName}
                </span>
              </div>
              <button
                type="button"
                onClick={() => setMobileDrawerOpen(false)}
                aria-label={t.common.closeMenu}
                className="flex h-8 w-8 items-center justify-center text-circle-slate dark:text-circle-dark-muted hover:text-circle-charcoal dark:hover:text-white transition-colors"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            {renderSidebarBody()}
          </aside>
        </div>
      )}
    </>
  );
};
