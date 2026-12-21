'use client';

import React, { useState, useEffect, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import { KeyRound, X, Loader2, AlertCircle } from 'lucide-react';
import { createCircleSchemas, extractInviteCode } from '@circle/shared';
import { useJoinCircleMutation } from '../../hooks/use-circle-queries';
import { useLanguageStore } from '../../stores/language.store';
import { useCircleStore } from '../../stores/circle.store';

export const JoinCircleModal: React.FC = () => {
  const router = useRouter();
  const t = useLanguageStore((s) => s.t);
  const locale = useLanguageStore((s) => s.locale);
  const isJoinModalOpen = useCircleStore((s) => s.isJoinModalOpen);
  const setJoinModalOpen = useCircleStore((s) => s.setJoinModalOpen);
  const setCreateModalOpen = useCircleStore((s) => s.setCreateModalOpen);

  const [inviteCode, setInviteCode] = useState('');
  const [fieldError, setFieldError] = useState<string | null>(null);
  const [serverError, setServerError] = useState<string | null>(null);
  const [pendingNotice, setPendingNotice] = useState<string | null>(null);

  const joinCircleMutation = useJoinCircleMutation();

  const handleClose = useCallback(() => {
    setInviteCode('');
    setFieldError(null);
    setServerError(null);
    setPendingNotice(null);
    setJoinModalOpen(false);
  }, [setJoinModalOpen]);

  useEffect(() => {
    if (!isJoinModalOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') handleClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isJoinModalOpen, handleClose]);

  if (!isJoinModalOpen) {
    return null;
  }

  const handleCodeChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const rawVal = extractInviteCode(e.target.value);
    setInviteCode(rawVal);
    if (fieldError) setFieldError(null);
    if (serverError) setServerError(null);
    if (pendingNotice) setPendingNotice(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFieldError(null);
    setServerError(null);
    setPendingNotice(null);

    const schemas = createCircleSchemas(locale);
    const parsed = schemas.joinCircleSchema.safeParse({ inviteCode });

    if (!parsed.success) {
      const issue = parsed.error.issues[0];
      setFieldError(issue?.message || t.validation.circleInviteCodeRequired);
      return;
    }

    try {
      const res = await joinCircleMutation.mutateAsync({
        inviteCode: parsed.data.inviteCode,
      });

      if (res?.isPending) {
        setPendingNotice(t.circle.joinRequestSent);
      } else {
        handleClose();
        router.push('/chat');
      }
    } catch (err: any) {
      setServerError(err.message || t.circle.inviteCodeNotFound);
    }
  };

  return (
    <div role="button" tabIndex={0} onKeyDown={(e) => { if (e.target === e.currentTarget && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); e.currentTarget.click(); } }}
      onClick={(e) => e.target === e.currentTarget && handleClose()}
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-sm animate-fade-in"
    >
      <div
        className="w-full max-w-lg max-h-[90vh] overflow-y-auto rounded-3xl glass-sheet p-6 sm:p-7 shadow-2xl transition-all"
        role="dialog"
        aria-modal="true"
        aria-labelledby="join-modal-title"
      >
        {/* Header */}
        <div className="flex items-center justify-between gap-4 mb-5">
          <h2
            id="join-modal-title"
            className="text-lg font-bold text-circle-charcoal dark:text-circle-dark-text"
          >
            {t.circle.joinModalTitle}
          </h2>
          <button
            type="button"
            onClick={handleClose}
            aria-label={t.common.close}
            className="flex h-8 w-8 items-center justify-center rounded-full text-circle-slate dark:text-circle-dark-muted hover:bg-circle-canvas dark:hover:bg-circle-dark-canvas hover:text-circle-charcoal dark:hover:text-circle-dark-text transition-colors"
            title={t.common.close}
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Server Error Alert */}
        {serverError && (
          <div className="mb-4 flex items-center gap-2.5 rounded-2xl border border-circle-danger/30 dark:border-circle-dark-danger/35 bg-circle-danger/10 dark:bg-circle-dark-danger/15 p-3.5 text-xs text-circle-danger dark:text-circle-dark-danger">
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>{serverError}</span>
          </div>
        )}

        {/* Pending Join Request Sent Alert */}
        {pendingNotice ? (
          <div className="space-y-4 py-2 text-center animate-fade-in">
            <KeyRound className="mx-auto h-7 w-7 text-circle-warning dark:text-circle-dark-warning" />
            <div>
              <h3 className="text-sm font-bold text-circle-charcoal dark:text-circle-dark-text">
                {t.circle.privacyPrivate}
              </h3>
              <p className="mt-1 text-xs text-circle-slate dark:text-circle-dark-muted px-2">
                {pendingNotice}
              </p>
            </div>
            <div className="pt-2">
              <button
                type="button"
                onClick={handleClose}
                className="w-full rounded-2xl bg-circle-primary hover:bg-circle-sage text-circle-charcoal dark:text-circle-dark-canvas hover:text-circle-charcoal dark:hover:text-circle-charcoal py-2.5 text-xs font-bold transition-all shadow-sm"
              >
                {t.common.confirm}
              </button>
            </div>
          </div>
        ) : (
          /* Join Form */
          <form onSubmit={handleSubmit} className="space-y-5">
          <div className="space-y-1.5">
            <label className="block text-xs font-semibold text-circle-charcoal dark:text-circle-dark-text">
              {t.circle.inviteCodeLabel}
            </label>
            <div className="relative">
              <input
                type="text"
                value={inviteCode}
                onChange={handleCodeChange}
                placeholder={t.circle.inviteCodePlaceholder}
                maxLength={200}
                autoFocus
                className={`w-full rounded-2xl border py-3 px-4 text-center font-mono text-lg font-bold tracking-widest uppercase transition-all bg-circle-canvas dark:bg-circle-dark-canvas text-circle-charcoal dark:text-circle-dark-text placeholder:text-circle-slate/40 dark:placeholder:text-circle-dark-muted/40 placeholder:font-normal placeholder:tracking-normal focus:bg-white dark:focus:bg-circle-dark-elevated focus:outline-none focus:ring-2 ${
                  fieldError
                    ? 'border-circle-danger focus:border-circle-danger focus:ring-circle-danger'
                    : 'border-circle-hairline dark:border-circle-dark-hairline focus:border-circle-sage focus:ring-circle-primary/20'
                }`}
              />
            </div>
            {fieldError && (
              <p className="text-[11px] text-circle-danger dark:text-circle-dark-danger mt-1 pl-1">
                {fieldError}
              </p>
            )}
          </div>

          {/* Action Buttons */}
          <div className="flex flex-col-reverse sm:flex-row items-center justify-between gap-2.5 pt-3 border-t border-circle-hairline dark:border-circle-dark-hairline">
            <button
              type="button"
              onClick={() => {
                handleClose();
                setCreateModalOpen(true);
              }}
              className="text-center sm:text-left text-xs text-circle-slate dark:text-circle-dark-muted hover:text-circle-sage dark:hover:text-circle-primary font-medium hover:underline transition-colors"
            >
              {t.circle.dontHaveCircleYet}{' '}
              <span className="font-semibold text-circle-sage dark:text-circle-primary">
                {t.nav.createCircle}
              </span>
            </button>

            <button
              type="submit"
              disabled={joinCircleMutation.isPending || inviteCode.trim().length < 4}
              className="w-full sm:w-auto h-10 shrink-0 flex items-center justify-center gap-2 whitespace-nowrap rounded-full bg-circle-charcoal dark:bg-circle-dark-primary px-5 text-xs font-semibold text-white dark:text-circle-dark-canvas shadow-sm hover:bg-circle-charcoal/90 dark:hover:bg-circle-primary-hover transition-all disabled:opacity-50 disabled:pointer-events-none"
            >
              {joinCircleMutation.isPending && (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              )}
              <span>
                {joinCircleMutation.isPending
                  ? t.circle.joiningCircle
                  : t.circle.joinCircleBtn}
              </span>
            </button>
          </div>
        </form>
        )}
      </div>
    </div>
  );
};
