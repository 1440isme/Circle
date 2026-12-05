'use client';

import React, { useState } from 'react';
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
  X,
} from 'lucide-react';
import { extractInviteCode } from '@circle/shared';
import { AuthGuard } from '@/components/auth/AuthGuard';
import {
  useCircleInvitePreviewQuery,
  useJoinCircleMutation,
} from '@/hooks/use-circle-queries';
import { useLanguageStore } from '@/stores/language.store';

function JoinCircleByLinkContent() {
  const params = useParams<{ code: string }>();
  const router = useRouter();
  const t = useLanguageStore((s) => s.t);
  const joinMutation = useJoinCircleMutation();

  const rawCode = typeof params?.code === 'string' ? extractInviteCode(params.code) : '';
  const {
    data: preview,
    isLoading: isLoadingPreview,
    error: previewError,
  } = useCircleInvitePreviewQuery(rawCode || null);

  const [status, setStatus] = useState<'ready' | 'joined' | 'pending' | 'error'>(
    rawCode ? 'ready' : 'error',
  );
  const [circleName, setCircleName] = useState<string>('');
  const [errorMessage, setErrorMessage] = useState<string>(
    rawCode ? '' : t.circle.inviteCodeNotFound,
  );

  const handleJoin = async () => {
    if (!rawCode || joinMutation.isPending) return;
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

  const resolvedError =
    status === 'error'
      ? errorMessage
      : previewError
        ? (previewError as Error).message || t.circle.inviteCodeNotFound
        : '';

  return (
    <div className="min-h-screen w-full flex items-center justify-center bg-[var(--bg-canvas)] px-4 py-10">
      <div className="relative w-full max-w-md rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6 sm:p-8 shadow-lg text-center space-y-5">
        <button
          type="button"
          onClick={() => router.replace('/chat')}
          aria-label={t.common.close}
          className="absolute right-4 top-4 inline-flex h-8 w-8 items-center justify-center rounded-full text-[var(--text-secondary)] transition hover:bg-[var(--bg-wash)] hover:text-[var(--text-primary)]"
        >
          <X className="h-4 w-4" />
        </button>

        {status === 'ready' && isLoadingPreview && (
          <div className="py-8 flex flex-col items-center gap-3">
            <Loader2 className="h-7 w-7 animate-spin text-[var(--accent-primary)]" />
            <p className="text-sm text-[var(--text-secondary)]">{t.common.loading}</p>
          </div>
        )}

        {status === 'ready' && !isLoadingPreview && !resolvedError && (
          <>
            {preview?.avatarUrl ? (
              <img
                src={preview.avatarUrl}
                alt={preview.name}
                className="mx-auto h-16 w-16 rounded-full object-cover border border-[var(--border-subtle)]"
              />
            ) : (
              <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-[var(--bg-wash)] text-[var(--accent-primary)]">
                <Users className="h-7 w-7" />
              </div>
            )}

            <div className="space-y-1.5">
              <h1 className="text-lg font-bold text-[var(--text-primary)]">
                {preview?.name || t.circle.joinCircleBtn}
              </h1>
              {preview && (
                <div className="flex items-center justify-center gap-2 text-xs text-[var(--text-secondary)]">
                  <span className="inline-flex items-center gap-1 rounded-full bg-[var(--bg-wash)] px-2.5 py-1">
                    {preview.isPrivate ? (
                      <Lock className="h-3 w-3" />
                    ) : (
                      <Globe className="h-3 w-3" />
                    )}
                    {preview.isPrivate ? t.circle.privacyPrivate : t.circle.privacyPublic}
                  </span>
                  <span className="inline-flex items-center gap-1 rounded-full bg-[var(--bg-wash)] px-2.5 py-1">
                    <Users className="h-3 w-3" />
                    {preview.memberCount}/{preview.maxMembers}
                  </span>
                </div>
              )}
            </div>

            <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-wash)] px-4 py-2.5">
              <p className="text-xs text-[var(--text-secondary)]">{t.circle.inviteCodeLabel}</p>
              <p className="mt-0.5 font-mono text-sm font-bold tracking-widest text-[var(--text-primary)]">
                {rawCode}
              </p>
            </div>

            <button
              type="button"
              onClick={handleJoin}
              disabled={joinMutation.isPending}
              className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[var(--accent-primary)] px-4 py-3 text-sm font-semibold text-white transition hover:opacity-90 disabled:opacity-60"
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
          </>
        )}

        {status === 'joined' && (
          <>
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-emerald-500/10 text-emerald-600 dark:text-emerald-400">
              <CheckCircle2 className="h-7 w-7" />
            </div>
            <div className="space-y-1.5">
              <h1 className="text-lg font-bold text-[var(--text-primary)]">
                {circleName || t.circle.joinSuccess}
              </h1>
              <p className="text-sm text-[var(--text-secondary)]">{t.circle.joinSuccess}</p>
            </div>
            <button
              type="button"
              onClick={() => router.replace('/chat')}
              className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[var(--accent-primary)] px-4 py-2.5 text-sm font-semibold text-white transition hover:opacity-90"
            >
              <span>{t.nav.activeCircle}</span>
              <ArrowRight className="h-4 w-4" />
            </button>
          </>
        )}

        {status === 'pending' && (
          <>
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-amber-500/10 text-amber-600 dark:text-amber-400">
              <Clock className="h-7 w-7" />
            </div>
            <div className="space-y-1.5">
              <h1 className="text-lg font-bold text-[var(--text-primary)]">
                {circleName || t.circle.joinRequestSent}
              </h1>
              <p className="text-sm text-[var(--text-secondary)]">{t.circle.joinRequestSent}</p>
            </div>
            <button
              type="button"
              onClick={() => router.replace('/chat')}
              className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[var(--accent-primary)] px-4 py-2.5 text-sm font-semibold text-white transition hover:opacity-90"
            >
              <span>{t.common.back}</span>
              <ArrowRight className="h-4 w-4" />
            </button>
          </>
        )}

        {resolvedError && (status === 'error' || status === 'ready') && (
          <>
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-red-500/10 text-red-600 dark:text-red-400">
              <AlertCircle className="h-7 w-7" />
            </div>
            <div className="space-y-1.5">
              <h1 className="text-lg font-bold text-[var(--text-primary)]">
                {t.circle.actionFailed}
              </h1>
              <p className="text-sm text-[var(--text-secondary)]">{resolvedError}</p>
            </div>
            <button
              type="button"
              onClick={() => router.replace('/chat')}
              className="inline-flex w-full items-center justify-center rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-wash)] px-4 py-2.5 text-sm font-semibold text-[var(--text-primary)] transition hover:opacity-90"
            >
              {t.common.back}
            </button>
          </>
        )}
      </div>
    </div>
  );
}

export default function JoinCircleByLinkPage() {
  return (
    <AuthGuard>
      <JoinCircleByLinkContent />
    </AuthGuard>
  );
}
