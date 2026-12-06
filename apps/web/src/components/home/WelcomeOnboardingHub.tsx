'use client';

import React, { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Plus, Link2, ChevronRight } from 'lucide-react';
import { useCircleStore } from '@/stores/circle.store';
import { useMyCirclesQuery } from '@/hooks/use-circle-queries';
import { useLanguageStore } from '@/stores/language.store';
import { useAuth } from '@/context/AuthContext';
import { Button } from '@/components/ui/Button';
import { LoadingIndicator } from '@/components/ui/LoadingIndicator';
import { Avatar } from '@/components/ui/Avatar';

export function WelcomeOnboardingHub() {
  const router = useRouter();
  const { user } = useAuth();
  const setActiveCircle = useCircleStore((s) => s.setActiveCircle);
  const setCreateModalOpen = useCircleStore((s) => s.setCreateModalOpen);
  const setJoinModalOpen = useCircleStore((s) => s.setJoinModalOpen);
  const entryRedirectConsumed = useCircleStore((s) => s.entryRedirectConsumed);
  const consumeEntryRedirect = useCircleStore((s) => s.consumeEntryRedirect);
  const { data: circles = [], isLoading } = useMyCirclesQuery();
  const t = useLanguageStore((s) => s.t);
  const [isRedirectingToChat, setIsRedirectingToChat] = useState(false);

  // When returning to Home after initial entry (e.g. logo click or browser back),
  // clear activeCircle once on mount without watching activeCircle (so clicking a circle card isn't wiped mid-navigation).
  useEffect(() => {
    if (useCircleStore.getState().entryRedirectConsumed && useCircleStore.getState().activeCircle) {
      setActiveCircle(null);
    }
  }, [setActiveCircle]);

  useEffect(() => {
    if (isLoading) return;

    // One-shot post-auth / session-restore entry decision:
    // Users with at least one Circle go straight to /chat; users with 0 stay on Home.
    if (!entryRedirectConsumed) {
      consumeEntryRedirect();
      if (circles.length > 0) {
        setIsRedirectingToChat(true);
        const currentActive = useCircleStore.getState().activeCircle;
        const nextCircle =
          currentActive && circles.some((c) => c.id === currentActive.id)
            ? currentActive
            : circles[0];
        setActiveCircle(nextCircle);
        router.replace('/chat');
        return;
      }
      if (useCircleStore.getState().activeCircle) {
        setActiveCircle(null);
      }
    }
  }, [
    isLoading,
    entryRedirectConsumed,
    consumeEntryRedirect,
    circles,
    setActiveCircle,
    router,
  ]);

  const displayName =
    user?.profile?.displayName || user?.email?.split('@')[0] || t.auth.guest;

  if (isLoading || !entryRedirectConsumed || isRedirectingToChat) {
    return (
      <LoadingIndicator label={t.common.loading} size="lg" className="flex-1" />
    );
  }

  return (
    <div className="flex-1 flex flex-col items-center justify-center px-4 py-8 sm:p-8 text-center animate-fadeIn select-none overflow-y-auto">
      <div className="flex h-16 w-16 items-center justify-center rounded-3xl bg-circle-primary text-circle-charcoal shadow-md mb-6">
        <span className="text-2xl font-black">C</span>
      </div>
      <h2 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-circle-charcoal dark:text-circle-dark-text mb-3">
        {t.home.welcomeTitle.replace('{name}', displayName)}
      </h2>
      <p className="text-sm sm:text-base text-circle-slate dark:text-circle-dark-muted mb-8 leading-relaxed max-w-md">
        {t.home.emptyCirclesDesc || t.home.welcomeSubtitle}
      </p>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 w-full max-w-md mx-auto">
        <Button
          type="button"
          variant="primary"
          onClick={() => setCreateModalOpen(true)}
          className="w-full min-w-0"
        >
          <Plus className="h-4 w-4 shrink-0" />
          <span className="truncate">{t.home.createCircleBtn}</span>
        </Button>
        <Button
          type="button"
          variant="secondary"
          onClick={() => setJoinModalOpen(true)}
          className="w-full min-w-0"
        >
          <Link2 className="h-4 w-4 shrink-0 text-circle-slate dark:text-circle-dark-muted" />
          <span className="truncate">{t.home.joinWithCodeBtn}</span>
        </Button>
      </div>

      {/* If user already belongs to circles, show clean circle cards list so they can easily enter one */}
      {circles.length > 0 && (
        <div className="w-full max-w-sm mt-8 pt-6 border-t border-circle-hairline dark:border-circle-dark-hairline text-left">
          <h3 className="text-xs font-bold uppercase tracking-wider text-circle-slate dark:text-circle-dark-muted mb-3">
            {t.nav.yourCircles} ({circles.length})
          </h3>
          <div className="space-y-2 max-h-56 overflow-y-auto pr-1">
            {circles.map((c) => (
              <button
                key={c.id}
                type="button"
                onClick={() => {
                  setActiveCircle(c);
                  router.push('/chat');
                }}
                className="w-full flex items-center justify-between p-2.5 rounded-xl border border-circle-hairline dark:border-circle-dark-hairline bg-white dark:bg-circle-dark-surface hover:bg-circle-wash/70 dark:hover:bg-circle-dark-wash/70 hover:border-circle-primary/50 transition-all text-left shadow-2xs group"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <Avatar name={c.name} src={c.avatarUrl} size={32} variant="circle" />
                  <div className="truncate">
                    <div className="text-xs font-semibold text-circle-charcoal dark:text-circle-dark-text group-hover:text-circle-sage dark:group-hover:text-circle-primary truncate">
                      {c.name}
                    </div>
                    <div className="text-[10px] text-circle-slate dark:text-circle-dark-muted font-mono truncate">
                      @{c.handle}
                    </div>
                  </div>
                </div>
                <ChevronRight className="h-4 w-4 text-circle-slate dark:text-circle-dark-muted group-hover:text-circle-sage dark:group-hover:text-circle-primary shrink-0 transition-transform group-hover:translate-x-0.5" />
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
