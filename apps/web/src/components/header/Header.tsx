'use client';

import React, { useState, useRef, useEffect } from 'react';
import dynamic from 'next/dynamic';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Bell, LogOut, User as UserIcon, Sliders, AtSign, Menu, Users, CheckCircle2 } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useCircleStore } from '../../stores/circle.store';
import { useLanguageStore } from '../../stores/language.store';
import { EditProfileModal } from '../profile/EditProfileModal';
import { NotificationCenterPopover } from '../notifications/NotificationCenterPopover';

const SystemSettingsModal = dynamic(
  () => import('../settings/SystemSettingsModal').then((m) => m.SystemSettingsModal),
  {
    ssr: false,
    loading: () => (
      <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-xs">
        <div className="h-10 w-10 animate-spin rounded-full border-2 border-circle-primary border-t-transparent" />
      </div>
    ),
  },
);
import { apiRequest } from '@/lib/api';
import { getSocket } from '@/lib/socket';
import { Avatar } from '../ui/Avatar';
import { BrandLogo } from '../ui/BrandLogo';

export const Header: React.FC = () => {
  const router = useRouter();
  const { user, isAuthenticated, isLoading, logout } = useAuth();
  const activeCircle = useCircleStore((s) => s.activeCircle);
  const setActiveCircle = useCircleStore((s) => s.setActiveCircle);
  const consumeEntryRedirect = useCircleStore((s) => s.consumeEntryRedirect);
  const isMobileDrawerOpen = useCircleStore((s) => s.isMobileDrawerOpen);
  const setMobileDrawerOpen = useCircleStore((s) => s.setMobileDrawerOpen);
  const t = useLanguageStore((s) => s.t);
  const [showMenu, setShowMenu] = useState(false);
  const [showNotifications, setShowNotifications] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);
  const [isProfileModalOpen, setIsProfileModalOpen] = useState(false);
  const isSystemSettingsModalOpen = useCircleStore((s) => s.isSystemSettingsOpen);
  const systemSettingsTab = useCircleStore((s) => s.systemSettingsTab);
  const focusedModerationCaseId = useCircleStore((s) => s.focusedModerationCaseId);
  const openSystemSettings = useCircleStore((s) => s.openSystemSettings);
  const closeSystemSettings = useCircleStore((s) => s.closeSystemSettings);
  const menuRef = useRef<HTMLDivElement>(null);
  const notifRef = useRef<HTMLDivElement>(null);

  // Sync unread notification count
  useEffect(() => {
    if (!isAuthenticated) return;
    let isMounted = true;

    const refreshUnreadCount = () => {
      apiRequest<{ unreadCount: number }>('/notifications/unread-count')
        .then((res) => {
          if (isMounted && res.success && res.data) {
            setUnreadCount(res.data.unreadCount);
          }
        })
        .catch(() => {});
    };
    refreshUnreadCount();
    window.addEventListener('focus', refreshUnreadCount);

    const socket = getSocket();
    if (socket) {
      const handleUnreadCount = (payload: { unreadCount: number }) => {
        if (isMounted && typeof payload?.unreadCount === 'number') {
          setUnreadCount(payload.unreadCount);
        }
      };
      const handleNewNotif = (payload: { unreadCount?: number }) => {
        if (isMounted && typeof payload?.unreadCount === 'number') {
          setUnreadCount(payload.unreadCount);
        }
      };
      socket.on('notification:unread_count', handleUnreadCount);
      socket.on('notification:new', handleNewNotif);
      socket.on('connect', refreshUnreadCount);

      return () => {
        isMounted = false;
        socket.off('notification:unread_count', handleUnreadCount);
        socket.off('notification:new', handleNewNotif);
        socket.off('connect', refreshUnreadCount);
        window.removeEventListener('focus', refreshUnreadCount);
      };
    }

    return () => {
      isMounted = false;
      window.removeEventListener('focus', refreshUnreadCount);
    };
  }, [isAuthenticated]);

  // Close menus on click outside or Escape
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        setShowMenu(false);
      }
      if (notifRef.current && !notifRef.current.contains(event.target as Node)) {
        setShowNotifications(false);
      }
    }
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        setShowMenu(false);
        setShowNotifications(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, []);

  const displayName = user?.profile?.displayName || user?.email?.split('@')[0] || t.auth.guest;
  const avatarUrl = user?.profile?.avatarUrl;
  const handle = (user?.profile as any)?.handle;

  return (
    <>
      {/* Floating Header Layer */}
      <header className="pointer-events-none fixed top-0 left-0 right-0 z-40 flex items-center justify-between px-3 pb-3 pt-[max(0.75rem,env(safe-area-inset-top))] sm:p-3.5 w-full bg-transparent border-0 shadow-none transition-colors">
        {/* Top-Left: Floating Brand Capsule Pill + Mobile Sidebar Toggle */}
        <div className="pointer-events-auto flex items-center gap-2">
          <button
            type="button"
            onClick={() => {
              consumeEntryRedirect();
              setActiveCircle(null);
              router.push('/');
            }}
            className="inline-flex h-9 sm:h-10 items-center gap-2 pl-1 sm:pl-1.5 pr-3.5 sm:pr-4 rounded-full border border-circle-hairline dark:border-circle-dark-hairline backdrop-blur-md bg-white/90 dark:bg-circle-dark-surface/90 shadow-xs hover:border-circle-slate dark:hover:border-circle-dark-muted transition-all select-none group active:scale-95"
            title={t.common.appName}
          >
            <BrandLogo className="h-7 w-7 sm:h-7.5 sm:w-7.5 min-w-[28px] sm:min-w-[30px] transition-transform group-hover:scale-105" />
            <span className="text-sm sm:text-[15px] font-bold tracking-tight text-circle-charcoal dark:text-circle-dark-text">
              {t.common.appName}
            </span>
          </button>

          {isAuthenticated && activeCircle && (
            <button
              type="button"
              onClick={() => setMobileDrawerOpen(!isMobileDrawerOpen)}
              aria-label={t.common.openMenu}
              title={t.common.openMenu}
              className="flex md:hidden h-9 w-9 items-center justify-center rounded-full border border-circle-hairline dark:border-circle-dark-hairline backdrop-blur-md bg-white/90 dark:bg-circle-dark-surface/90 shadow-xs transition-all text-circle-charcoal dark:text-circle-dark-text active:scale-95"
            >
              <Menu className="h-4 w-4" />
            </button>
          )}
        </div>

        {/* Top-Right: Floating Notification Button + Floating User Avatar */}
        <div className="pointer-events-auto flex items-center gap-2">
          {/* Notification Bell + Popover */}
          <div className="relative" ref={notifRef}>
            <button
              type="button"
              onClick={() => {
                setShowMenu(false);
                setShowNotifications((prev) => !prev);
              }}
              aria-label={t.nav.notifications}
              title={t.nav.notifications}
              className="flex h-9 w-9 sm:h-10 sm:w-10 items-center justify-center rounded-full border border-circle-hairline dark:border-circle-dark-hairline backdrop-blur-md bg-white/90 dark:bg-circle-dark-surface/90 shadow-xs hover:border-circle-slate dark:hover:border-circle-dark-muted transition-all text-circle-slate dark:text-circle-dark-muted hover:text-circle-charcoal dark:hover:text-circle-dark-text relative active:scale-95"
            >
              <Bell className="h-4 w-4" />
              {unreadCount > 0 && (
                <span className="absolute -top-1 -right-1 flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-circle-coral px-1 text-[10px] font-bold leading-none text-white ring-2 ring-white dark:ring-circle-dark-surface">
                  {unreadCount > 99 ? '99+' : unreadCount}
                </span>
              )}
            </button>

            <NotificationCenterPopover
              isOpen={showNotifications}
              onClose={() => setShowNotifications(false)}
              unreadCount={unreadCount}
              onUnreadCountChange={setUnreadCount}
            />
          </div>

          {/* User Avatar Circle */}
          {isLoading ? (
            <div className="h-9 w-9 sm:h-10 sm:w-10 rounded-full bg-circle-hairline dark:bg-circle-dark-hairline animate-pulse" />
          ) : isAuthenticated && user ? (
            <div className="relative" ref={menuRef}>
              <button
                type="button"
                onClick={() => {
                  setShowNotifications(false);
                  setShowMenu(!showMenu);
                }}
                className="flex h-9 w-9 sm:h-10 sm:w-10 items-center justify-center rounded-full border border-circle-hairline dark:border-circle-dark-hairline backdrop-blur-md bg-white/90 dark:bg-circle-dark-surface/90 shadow-xs hover:border-circle-slate dark:hover:border-circle-dark-muted transition-all overflow-hidden focus:outline-none active:scale-95"
                title={displayName}
              >
                <Avatar name={displayName} src={avatarUrl} size={40} variant="user" className="h-full w-full" />
              </button>

              {/* Profile Popover Menu */}
              {showMenu && (
                <div
                  className="absolute right-0 mt-2 w-60 rounded-2xl p-1.5 animate-fadeIn z-50 backdrop-blur-md bg-white/95 dark:bg-circle-dark-surface/95 border border-circle-hairline dark:border-circle-dark-hairline shadow-lg"
                >
                  <div className="px-3 py-2.5 border-b border-circle-hairline dark:border-circle-dark-hairline">
                    <p className="text-xs font-bold text-circle-charcoal dark:text-circle-dark-text truncate">{displayName}</p>
                    <div className="flex items-center gap-1.5 mt-0.5">
                      {handle ? (
                        <span className="text-[11px] font-medium text-circle-sage dark:text-circle-primary truncate">@{handle}</span>
                      ) : (
                        <span className="text-[11px] text-circle-slate dark:text-circle-dark-muted truncate">{user.email}</span>
                      )}
                    </div>
                  </div>
                  <div className="py-1 space-y-0.5">
                    {/* Mục 1: Hồ sơ cá nhân */}
                    <button
                      onClick={() => {
                        setShowMenu(false);
                        setIsProfileModalOpen(true);
                      }}
                      className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-xs font-medium text-circle-charcoal dark:text-circle-dark-text hover:bg-circle-canvas dark:hover:bg-circle-dark-elevated transition-colors"
                    >
                      <UserIcon className="h-3.5 w-3.5 text-circle-slate dark:text-circle-dark-muted" />
                      <span>{t.auth.profile}</span>
                    </button>

                    {/* Mục 2: Cài đặt hệ thống (Theme, Ngôn ngữ, Phiên đăng nhập) */}
                    <button
                      onClick={() => {
                        setShowMenu(false);
                        openSystemSettings('appearance');
                      }}
                      className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-xs font-medium text-circle-charcoal dark:text-circle-dark-text hover:bg-circle-canvas dark:hover:bg-circle-dark-elevated transition-colors"
                    >
                      <Sliders className="h-3.5 w-3.5 text-circle-slate dark:text-circle-dark-muted" />
                      <span>{t.common.systemSettings}</span>
                    </button>

                    {user?.globalRole === 'ADMIN' && (
                      <Link
                        href="/admin"
                        onClick={() => setShowMenu(false)}
                        className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-xs font-medium text-circle-charcoal dark:text-circle-dark-text hover:bg-circle-canvas dark:hover:bg-circle-dark-elevated transition-colors"
                      >
                        <AtSign className="h-3.5 w-3.5 text-circle-slate dark:text-circle-dark-muted" />
                        <span>{t.auth.admin}</span>
                      </Link>
                    )}
                  </div>

                  {/* Mục 3: Đăng xuất */}
                  <div className="border-t border-circle-hairline dark:border-circle-dark-hairline pt-1 mt-0.5">
                    <button
                      onClick={async () => {
                        setShowMenu(false);
                        await logout();
                      }}
                      className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-xs font-medium text-circle-coral hover:bg-circle-coral/10 transition-colors"
                    >
                      <LogOut className="h-3.5 w-3.5" />
                      <span>{t.auth.logout}</span>
                    </button>
                  </div>
                </div>
              )}
            </div>
          ) : (
            <div className="flex items-center gap-2">
              <Link
                href="/login"
                className="rounded-full border border-circle-hairline dark:border-circle-dark-hairline bg-white dark:bg-circle-dark-surface px-4 py-1.5 text-xs font-semibold text-circle-charcoal dark:text-circle-dark-text hover:bg-circle-canvas dark:hover:bg-circle-dark-elevated transition-colors shadow-xs"
              >
                {t.auth.login}
              </Link>
              <Link
                href="/register"
                className="rounded-full bg-circle-charcoal dark:bg-circle-dark-primary px-4 py-1.5 text-xs font-semibold text-white dark:text-circle-dark-canvas hover:bg-circle-charcoal/90 dark:hover:bg-circle-primary-hover transition-colors shadow-xs"
              >
                {t.auth.register}
              </Link>
            </div>
          )}
        </div>
      </header>

      {/* Edit Profile Modal */}
      <EditProfileModal
        isOpen={isProfileModalOpen}
        onClose={() => setIsProfileModalOpen(false)}
      />

      {/* System Settings Modal (Theme, Language, Active Sessions) */}
      {isSystemSettingsModalOpen && (
        <SystemSettingsModal
          isOpen={isSystemSettingsModalOpen}
          onClose={closeSystemSettings}
          defaultTab={systemSettingsTab}
          focusedModerationCaseId={focusedModerationCaseId}
        />
      )}
    </>
  );
};
