'use client';

import React, { useEffect } from 'react';
import { usePathname } from 'next/navigation';
import { AlertCircle, X } from 'lucide-react';
import { AppShell } from '@/components/layout/AppShell';
import { Sidebar } from '@/components/navigation/Sidebar';
import { PresenceRail } from '@/components/presence/PresenceRail';
import { useCircleStore } from '@/stores/circle.store';
import { useLanguageStore } from '@/stores/language.store';
import { useCircleMembershipRealtime, useMyCirclesQuery } from '@/hooks/use-circle-queries';

export default function WorkspaceLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const t = useLanguageStore((s) => s.t);
  const activeCircle = useCircleStore((s) => s.activeCircle);
  const setActiveCircle = useCircleStore((s) => s.setActiveCircle);
  const setManageModalOpen = useCircleStore((s) => s.setManageModalOpen);
  const revokedCircleNotice = useCircleStore((s) => s.revokedCircleNotice);
  const setRevokedCircleNotice = useCircleStore((s) => s.setRevokedCircleNotice);
  const { data: circles = [], isLoading } = useMyCirclesQuery();

  useCircleMembershipRealtime();

  // Keep activeCircle synced with fresh server data (role transfers, kicks, metadata updates)
  useEffect(() => {
    if (!activeCircle || isLoading) return;
    const latest = circles.find((c) => c.id === activeCircle.id);
    if (!latest) {
      if (revokedCircleNotice?.circleId === activeCircle.id) {
        return;
      }
      setManageModalOpen(false);
      setActiveCircle(null);
      return;
    }
    if (
      latest.role !== activeCircle.role ||
      latest.name !== activeCircle.name ||
      latest.avatarUrl !== activeCircle.avatarUrl ||
      latest.memberCount !== activeCircle.memberCount ||
      latest.maxMembers !== activeCircle.maxMembers ||
      latest.isPrivate !== activeCircle.isPrivate
    ) {
      setActiveCircle(latest);
    }
  }, [activeCircle, circles, isLoading, revokedCircleNotice, setActiveCircle, setManageModalOpen]);

  const handleDismissRevokedNotice = () => {
    const noticeCircleId = revokedCircleNotice?.circleId;
    setRevokedCircleNotice(null);
    if (noticeCircleId && activeCircle?.id === noticeCircleId) {
      setManageModalOpen(false);
      setActiveCircle(null);
    }
  };

  // If user visits specific workspace tools directly (e.g. /calendar, /albums), auto-select first circle if none active.
  // On /, allow activeCircle to stay null to show the Welcome Onboarding Hub when user clicks logo or has no circle.
  useEffect(() => {
    if (!activeCircle && circles.length > 0 && pathname !== '/') {
      setActiveCircle(circles[0]);
    }
  }, [activeCircle, circles, pathname, setActiveCircle]);

  const hasActiveCircle = Boolean(activeCircle) && pathname !== '/';

  return (
    <AppShell>
      {/* 3 columns sticky together in the center of the screen */}
      <div className="flex w-full max-w-[1400px] 2xl:max-w-[1600px] h-full min-h-0 justify-center mx-auto overflow-hidden">
        {hasActiveCircle && <Sidebar />}
        <main className="flex-1 flex flex-col h-full min-h-0 overflow-hidden relative min-w-0">
          {children}
        </main>
        {hasActiveCircle && <PresenceRail />}
      </div>

      {revokedCircleNotice && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-[100] flex items-center justify-center bg-black/55 backdrop-blur-xs px-4"
        >
          <div className="relative w-full max-w-sm rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6 shadow-xl text-center space-y-4">
            <button
              type="button"
              onClick={handleDismissRevokedNotice}
              aria-label={t.common.close}
              className="absolute right-3.5 top-3.5 inline-flex h-8 w-8 items-center justify-center rounded-full text-[var(--text-secondary)] transition hover:bg-[var(--bg-wash)] hover:text-[var(--text-primary)]"
            >
              <X className="h-4 w-4" />
            </button>
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-circle-danger/10 text-circle-danger dark:text-circle-dark-danger">
              <AlertCircle className="h-6 w-6" />
            </div>
            <div className="space-y-1.5">
              <h2 className="text-base font-bold text-[var(--text-primary)]">
                {t.notificationsCenter.events.CIRCLE_MEMBER_REMOVED.title}
              </h2>
              <p className="text-sm text-[var(--text-secondary)]">
                {t.notificationsCenter.events.CIRCLE_MEMBER_REMOVED.body.replace(
                  '{circle}',
                  revokedCircleNotice.circleName || '',
                )}
              </p>
            </div>
          </div>
        </div>
      )}
    </AppShell>
  );
}
