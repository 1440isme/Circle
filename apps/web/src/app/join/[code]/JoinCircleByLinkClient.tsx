'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import {
  Users,
  Lock,
  Globe,
  Loader2,
  CheckCircle2,
  Clock,
  AlertCircle,
  ArrowRight,
  ExternalLink,
  RefreshCw,
  X,
} from 'lucide-react';
import { extractInviteCode } from '@circle/shared';
import { useAuth } from '@/context/AuthContext';
import {
  useCircleInvitePreviewQuery,
  useJoinCircleMutation,
} from '@/hooks/use-circle-queries';
import { useCircleStore } from '@/stores/circle.store';
import { useLanguageStore } from '@/stores/language.store';
import { Avatar } from '@/components/ui/Avatar';

export function JoinCircleByLinkClient() {
  const params = useParams<{ code: string }>();
  const router = useRouter();
  const { isAuthenticated, isLoading: isAuthLoading, user } = useAuth();
  const t = useLanguageStore((s) => s.t);
  const joinMutation = useJoinCircleMutation();
  const setActiveCircle = useCircleStore((s) => s.setActiveCircle);

  const rawCode = typeof params?.code === 'string' ? extractInviteCode(params.code) : '';
  const {
    data: preview,
    isLoading: isLoadingPreview,
    error: previewError,
    refetch: refetchPreview,
  } = useCircleInvitePreviewQuery(rawCode || null, user?.id || 'anon');

  const [status, setStatus] = useState<'ready' | 'joined' | 'pending' | 'error'>(
    rawCode ? 'ready' : 'error',
  );
  const [circleName, setCircleName] = useState<string>('');
  const [errorMessage, setErrorMessage] = useState<string>(
    rawCode ? '' : t.circle.inviteCodeNotFound,
  );

  const loginHref = rawCode
    ? `/login?redirect=${encodeURIComponent(`/join/${rawCode}`)}`
    : '/login';
  const appDeepLink = rawCode ? `circle://join/${encodeURIComponent(rawCode)}` : 'circle://join';

  const handleOpenExistingCircle = () => {
    if (preview?.circleId) {
      setActiveCircle({
        id: preview.circleId,
        name: preview.name,
        avatarUrl: preview.avatarUrl ?? null,
        inviteCode: rawCode,
        isPrivate: preview.isPrivate,
        maxMembers: preview.maxMembers,
        memberCount: preview.memberCount,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      } as any);
    }
    router.replace('/chat');
  };

  const handleJoin = async () => {
    if (!rawCode || joinMutation.isPending) return;
    if (!isAuthenticated) {
      router.push(loginHref);
      return;
    }
    setErrorMessage('');
    try {
      const result = await joinMutation.mutateAsync({ inviteCode: rawCode });
      setCircleName(result?.name || preview?.name || '');
      if (result?.isPending) {
        setStatus('pending');
      } else {
        setStatus('joined');
        setTimeout(() => {
          router.replace('/chat');
        }, 700);
      }
    } catch (err: any) {
      setStatus('error');
      setErrorMessage(err?.message || t.circle.actionFailed);
    }
  };

  const handleRetry = () => {
    setStatus(rawCode ? 'ready' : 'error');
    setErrorMessage('');
    void refetchPreview();
  };

  const resolvedError =
    status === 'error'
      ? errorMessage
      : previewError
        ? (previewError as Error).message || t.circle.inviteCodeNotFound
        : '';

  const isAlreadyMember = isAuthenticated && preview?.membershipStatus === 'ACTIVE';
  const isAlreadyPending = isAuthenticated && preview?.membershipStatus === 'PENDING';

  return (
    <div className="min-h-screen w-full flex items-center justify-center bg-circle-canvas dark:bg-circle-dark-canvas px-4 py-10 transition-colors">
      <div className="relative w-full max-w-md rounded-3xl border border-circle-hairline dark:border-circle-dark-hairline bg-white dark:bg-circle-dark-surface p-6 sm:p-8 shadow-xl shadow-circle-charcoal/5 dark:shadow-black/35 text-center space-y-5">
        <button
          type="button"
          onClick={() => router.replace(isAuthenticated ? '/chat' : '/login')}
          aria-label={t.common.close}
          className="absolute right-4 top-4 inline-flex h-8 w-8 items-center justify-center rounded-full text-circle-slate dark:text-circle-dark-muted transition hover:bg-circle-canvas dark:hover:bg-circle-dark-canvas hover:text-circle-charcoal dark:hover:text-circle-dark-text"
        >
          <X className="h-4 w-4" />
        </button>

        {status === 'ready' && isLoadingPreview && (
          <div className="py-8 flex flex-col items-center gap-3">
            <Loader2 className="h-7 w-7 animate-spin text-circle-primary dark:text-circle-dark-primary" />
            <p className="text-sm text-circle-slate dark:text-circle-dark-muted">{t.common.loading}</p>
          </div>
        )}

        {status === 'ready' && !isLoadingPreview && !resolvedError && (
          <>
            <Avatar
              name={preview?.name}
              src={preview?.avatarUrl}
              size={64}
              variant="circle"
              className="mx-auto border border-circle-hairline dark:border-circle-dark-hairline"
            />

            <div className="space-y-2">
              <h1 className="text-lg font-bold tracking-tight text-circle-charcoal dark:text-circle-dark-text">
                {preview?.name || t.circle.joinCircleBtn}
              </h1>
              {preview && (
                <div className="flex items-center justify-center gap-2 text-xs text-circle-slate dark:text-circle-dark-muted">
                  <span className="inline-flex items-center gap-1 rounded-full bg-circle-canvas dark:bg-circle-dark-canvas border border-circle-hairline dark:border-circle-dark-hairline px-2.5 py-1">
                    {preview.isPrivate ? (
                      <Lock className="h-3 w-3" />
                    ) : (
                      <Globe className="h-3 w-3" />
                    )}
                    {preview.isPrivate ? t.circle.privacyPrivate : t.circle.privacyPublic}
                  </span>
                  <span className="inline-flex items-center gap-1 rounded-full bg-circle-canvas dark:bg-circle-dark-canvas border border-circle-hairline dark:border-circle-dark-hairline px-2.5 py-1">
                    <Users className="h-3 w-3" />
                    {preview.memberCount}/{preview.maxMembers}
                  </span>
                </div>
              )}
            </div>

            <div className="rounded-2xl border border-circle-hairline dark:border-circle-dark-hairline bg-circle-canvas dark:bg-circle-dark-canvas px-4 py-3">
              <p className="text-xs text-circle-slate dark:text-circle-dark-muted">{t.circle.inviteCodeLabel}</p>
              <p className="mt-0.5 font-mono text-sm font-bold tracking-widest text-circle-charcoal dark:text-circle-dark-text">
                {rawCode}
              </p>
            </div>

            <div className="space-y-2.5">
              {isAlreadyMember ? (
                <button
                  type="button"
                  onClick={handleOpenExistingCircle}
                  className="inline-flex w-full items-center justify-center gap-2 rounded-2xl bg-circle-charcoal dark:bg-circle-dark-primary px-4 py-3 text-sm font-semibold text-white dark:text-circle-dark-canvas shadow-sm transition hover:bg-circle-charcoal/90 dark:hover:bg-circle-primary-hover active:scale-[0.99]"
                >
                  <span>{t.circle.openCircleBtn}</span>
                  <ArrowRight className="h-4 w-4" />
                </button>
              ) : isAlreadyPending ? (
                <div className="inline-flex w-full items-center justify-center gap-2 rounded-2xl border border-circle-hairline dark:border-circle-dark-hairline bg-circle-canvas dark:bg-circle-dark-canvas px-4 py-3 text-sm font-semibold text-circle-slate dark:text-circle-dark-muted">
                  <Clock className="h-4 w-4 text-circle-warning dark:text-circle-dark-warning" />
                  <span>{t.circle.joinRequestPendingStatus}</span>
                </div>
              ) : isAuthenticated ? (
                <button
                  type="button"
                  onClick={handleJoin}
                  disabled={joinMutation.isPending || isAuthLoading}
                  className="inline-flex w-full items-center justify-center gap-2 rounded-2xl bg-circle-charcoal dark:bg-circle-dark-primary px-4 py-3 text-sm font-semibold text-white dark:text-circle-dark-canvas shadow-sm transition hover:bg-circle-charcoal/90 dark:hover:bg-circle-primary-hover active:scale-[0.99] disabled:opacity-60"
                >
                  {joinMutation.isPending ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      <span>{t.common.loading}</span>
                    </>
                  ) : (
                    <>
                      <span>
                        {preview?.isPrivate ? t.circle.sendJoinRequest : t.circle.joinCircleBtn}
                      </span>
                      <ArrowRight className="h-4 w-4" />
                    </>
                  )}
                </button>
              ) : (
                <Link
                  href={loginHref}
                  className="inline-flex w-full items-center justify-center gap-2 rounded-2xl bg-circle-charcoal dark:bg-circle-dark-primary px-4 py-3 text-sm font-semibold text-white dark:text-circle-dark-canvas shadow-sm transition hover:bg-circle-charcoal/90 dark:hover:bg-circle-primary-hover active:scale-[0.99]"
                >
                  <span>{t.circle.loginToJoinBtn}</span>
                  <ArrowRight className="h-4 w-4" />
                </Link>
              )}

              <a
                href={appDeepLink}
                className="inline-flex w-full items-center justify-center gap-2 rounded-2xl border border-circle-hairline dark:border-circle-dark-hairline bg-circle-canvas dark:bg-circle-dark-canvas px-4 py-2.5 text-sm font-semibold text-circle-charcoal dark:text-circle-dark-text transition hover:opacity-90 sm:hidden"
              >
                <ExternalLink className="h-4 w-4" />
                <span>{t.circle.openInAppBtn}</span>
              </a>
            </div>
          </>
        )}

        {status === 'joined' && (
          <>
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-circle-success/10 text-circle-success dark:text-circle-dark-success">
              <CheckCircle2 className="h-7 w-7" />
            </div>
            <div className="space-y-1.5">
              <h1 className="text-lg font-bold text-circle-charcoal dark:text-circle-dark-text">
                {circleName || t.circle.joinSuccess}
              </h1>
              <p className="text-sm text-circle-slate dark:text-circle-dark-muted">{t.circle.joinSuccess}</p>
            </div>
            <button
              type="button"
              onClick={() => router.replace('/chat')}
              className="inline-flex w-full items-center justify-center gap-2 rounded-2xl bg-circle-charcoal dark:bg-circle-dark-primary px-4 py-2.5 text-sm font-semibold text-white dark:text-circle-dark-canvas shadow-sm transition hover:bg-circle-charcoal/90 dark:hover:bg-circle-primary-hover"
            >
              <span>{t.circle.openCircleBtn}</span>
              <ArrowRight className="h-4 w-4" />
            </button>
          </>
        )}

        {status === 'pending' && (
          <>
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-circle-warning/10 text-circle-warning dark:text-circle-dark-warning">
              <Clock className="h-7 w-7" />
            </div>
            <div className="space-y-1.5">
              <h1 className="text-lg font-bold text-circle-charcoal dark:text-circle-dark-text">
                {circleName || t.circle.joinRequestSent}
              </h1>
              <p className="text-sm text-circle-slate dark:text-circle-dark-muted">{t.circle.joinRequestSent}</p>
            </div>
            <button
              type="button"
              onClick={() => router.replace('/chat')}
              className="inline-flex w-full items-center justify-center gap-2 rounded-2xl bg-circle-charcoal dark:bg-circle-dark-primary px-4 py-2.5 text-sm font-semibold text-white dark:text-circle-dark-canvas shadow-sm transition hover:bg-circle-charcoal/90 dark:hover:bg-circle-primary-hover"
            >
              <span>{t.common.back}</span>
              <ArrowRight className="h-4 w-4" />
            </button>
          </>
        )}

        {resolvedError && (status === 'error' || status === 'ready') && (
          <>
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-circle-danger/10 text-circle-danger dark:text-circle-dark-danger">
              <AlertCircle className="h-7 w-7" />
            </div>
            <div className="space-y-1.5">
              <h1 className="text-lg font-bold text-circle-charcoal dark:text-circle-dark-text">
                {t.circle.actionFailed}
              </h1>
              <p className="text-sm text-circle-slate dark:text-circle-dark-muted">{resolvedError}</p>
            </div>
            <div className="flex flex-col gap-2">
              {rawCode ? (
                <button
                  type="button"
                  onClick={handleRetry}
                  className="inline-flex w-full items-center justify-center gap-2 rounded-2xl bg-circle-charcoal dark:bg-circle-dark-primary px-4 py-2.5 text-sm font-semibold text-white dark:text-circle-dark-canvas shadow-sm transition hover:bg-circle-charcoal/90 dark:hover:bg-circle-primary-hover"
                >
                  <RefreshCw className="h-4 w-4" />
                  <span>{t.common.retry}</span>
                </button>
              ) : null}
              <button
                type="button"
                onClick={() => router.replace(isAuthenticated ? '/chat' : '/login')}
                className="inline-flex w-full items-center justify-center rounded-2xl border border-circle-hairline dark:border-circle-dark-hairline bg-circle-canvas dark:bg-circle-dark-canvas px-4 py-2.5 text-sm font-semibold text-circle-charcoal dark:text-circle-dark-text transition hover:opacity-90"
              >
                {t.common.back}
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
