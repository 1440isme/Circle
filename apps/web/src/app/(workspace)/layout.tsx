'use client';

import React, { useEffect } from 'react';
import { usePathname } from 'next/navigation';
import { AppShell } from '@/components/layout/AppShell';
import { Sidebar } from '@/components/navigation/Sidebar';
import { PresenceRail } from '@/components/presence/PresenceRail';
import { useCircleStore } from '@/stores/circle.store';
import { useMyCirclesQuery } from '@/hooks/use-circle-queries';

export default function WorkspaceLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const activeCircle = useCircleStore((s) => s.activeCircle);
  const setActiveCircle = useCircleStore((s) => s.setActiveCircle);
  const { data: circles = [], isLoading } = useMyCirclesQuery();

  // If user visits specific workspace tools directly (e.g. /calendar, /albums), auto-select first circle if none active.
  // But on /chat or /, allow activeCircle to stay null to show the Welcome Onboarding Hub when user clicks logo or has no circle.
  useEffect(() => {
    if (!activeCircle && circles.length > 0 && pathname !== '/chat' && pathname !== '/') {
      setActiveCircle(circles[0]);
    }
  }, [activeCircle, circles, pathname, setActiveCircle]);

  const hasActiveCircle = Boolean(activeCircle);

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
    </AppShell>
  );
}
