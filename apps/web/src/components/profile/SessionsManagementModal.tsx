'use client';

import React, { useState, useEffect } from 'react';
import {
  Laptop,
  Smartphone,
  Tablet,
  Shield,
  LogOut,
  X,
  Loader2,
  AlertTriangle,
  CheckCircle2,
  Clock,
  MapPin,
  RefreshCw,
} from 'lucide-react';
import { SessionEntity } from '@circle/types';
import { useLanguageStore } from '../../stores/language.store';
import {
  useSessionsQuery,
  useRevokeSessionMutation,
  useRevokeOtherSessionsMutation,
} from '../../hooks/use-auth-mutations';

interface SessionsManagementModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const SessionsManagementModal: React.FC<SessionsManagementModalProps> = ({
  isOpen,
  onClose,
}) => {
  const t = useLanguageStore((s) => s.t);
  const locale = useLanguageStore((s) => s.locale);
  const { data: sessions = [], isLoading, isRefetching, refetch } = useSessionsQuery();
  const revokeSessionMutation = useRevokeSessionMutation();
  const revokeOtherSessionsMutation = useRevokeOtherSessionsMutation();

  const [revokingId, setRevokingId] = useState<string | null>(null);
  const [showConfirmRevokeAll, setShowConfirmRevokeAll] = useState(false);
  const [successNotice, setSuccessNotice] = useState<string | null>(null);
  const [errorNotice, setErrorNotice] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (showConfirmRevokeAll) {
          setShowConfirmRevokeAll(false);
        } else {
          onClose();
        }
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, showConfirmRevokeAll, onClose]);

  if (!isOpen) return null;

  const otherSessions = sessions.filter((s) => !s.isCurrent);

  const getDeviceIcon = (deviceType: SessionEntity['deviceType']) => {
    switch (deviceType) {
      case 'DESKTOP':
        return <Laptop className="h-5 w-5 text-circle-charcoal dark:text-circle-dark-text" />;
      case 'MOBILE':
        return <Smartphone className="h-5 w-5 text-circle-charcoal dark:text-circle-dark-text" />;
      case 'TABLET':
        return <Tablet className="h-5 w-5 text-circle-charcoal dark:text-circle-dark-text" />;
      default:
        return <Shield className="h-5 w-5 text-circle-charcoal dark:text-circle-dark-text" />;
    }
  };

  const formatSessionTime = (isoString: string) => {
    try {
      const d = new Date(isoString);
      return d.toLocaleString(locale === 'vi' ? 'vi-VN' : 'en-US', {
        hour: '2-digit',
        minute: '2-digit',
        day: '2-digit',
        month: '2-digit',
        year: 'numeric',
      });
    } catch {
      return isoString;
    }
  };

  const handleRevokeSingle = async (sessionId: string) => {
    setRevokingId(sessionId);
    setErrorNotice(null);
    try {
      await revokeSessionMutation.mutateAsync(sessionId);
      setSuccessNotice(t.auth.revokeSessionSuccess);
      setTimeout(() => setSuccessNotice(null), 3000);
    } catch (err: any) {
      setErrorNotice(err?.message || t.auth.sessionNotFound);
    } finally {
      setRevokingId(null);
    }
  };

  const handleRevokeAllOther = async () => {
    setErrorNotice(null);
    try {
      await revokeOtherSessionsMutation.mutateAsync();
      setShowConfirmRevokeAll(false);
      setSuccessNotice(t.auth.revokeAllOtherSuccess);
      setTimeout(() => setSuccessNotice(null), 3000);
    } catch (err: any) {
      setErrorNotice(err?.message || t.common.unknownError);
    }
  };

  return (
    <div role="button" tabIndex={0} onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); e.currentTarget.click(); } }}
      onClick={(e) => e.target === e.currentTarget && onClose()}
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-circle-charcoal/40 dark:bg-black/60 backdrop-blur-sm animate-fadeIn"
    >
      <div
        role="dialog"
        aria-modal="true"
        className="relative w-full max-w-lg rounded-2xl glass-sheet p-6 shadow-xl animate-scaleUp max-h-[90vh] flex flex-col"
      >
        {/* Header */}
        <div className="flex items-center justify-between pb-4 border-b border-circle-hairline dark:border-circle-dark-hairline shrink-0">
          <h3 className="text-base font-bold text-circle-charcoal dark:text-circle-dark-text">
            {t.auth.sessionsTitle}
          </h3>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => refetch()}
              disabled={isRefetching}
              aria-label={t.common.refresh}
              className="flex h-8 w-8 items-center justify-center rounded-full text-circle-slate dark:text-circle-dark-muted hover:bg-circle-canvas dark:hover:bg-circle-dark-elevated hover:text-circle-charcoal dark:hover:text-white transition-colors"
              title={t.common.refresh}
            >
              <RefreshCw className={`h-4 w-4 ${isRefetching ? 'animate-spin' : ''}`} />
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label={t.common.close}
              title={t.common.close}
              className="flex h-8 w-8 items-center justify-center rounded-full bg-circle-canvas dark:bg-circle-dark-canvas text-circle-slate dark:text-circle-dark-muted hover:bg-circle-wash dark:hover:bg-circle-dark-wash hover:text-circle-charcoal dark:hover:text-circle-dark-text transition-colors"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Notices */}
        {successNotice && (
          <div className="mt-3 flex items-center gap-2 rounded-lg bg-circle-wash/70 dark:bg-circle-dark-wash/30 p-2.5 text-xs text-circle-sage dark:text-circle-dark-primary border border-circle-sage/30 animate-fadeIn shrink-0">
            <CheckCircle2 className="h-4 w-4 shrink-0" />
            <span>{successNotice}</span>
          </div>
        )}
        {errorNotice && (
          <div className="mt-3 flex items-center gap-2 rounded-lg bg-circle-coral/10 p-2.5 text-xs text-circle-coral dark:text-circle-dark-danger border border-circle-coral/30 animate-fadeIn shrink-0">
            <AlertTriangle className="h-4 w-4 shrink-0" />
            <span>{errorNotice}</span>
          </div>
        )}

        {/* Sessions list */}
        <div className="mt-4 space-y-3 overflow-y-auto flex-1 pr-1 custom-scrollbar">
          {isLoading ? (
            <div className="flex h-40 flex-col items-center justify-center gap-2">
              <Loader2 className="h-6 w-6 animate-spin text-circle-sage" />
              <p className="text-xs text-circle-slate dark:text-circle-dark-muted">
                {t.common.loading}
              </p>
            </div>
          ) : sessions.length === 0 ? (
            <div className="flex h-32 flex-col items-center justify-center text-center p-4">
              <Shield className="h-8 w-8 text-circle-slate/40 mb-2" />
              <p className="text-xs text-circle-slate dark:text-circle-dark-muted">
                {t.auth.noOtherSessions}
              </p>
            </div>
          ) : (
            sessions.map((session) => (
              <div
                key={session.id}
                className={`relative flex items-center justify-between rounded-lg border p-3 transition-all ${
                  session.isCurrent
                    ? 'border-circle-sage/40 bg-circle-wash/20 dark:bg-circle-dark-wash/15'
                    : 'border-circle-hairline dark:border-circle-dark-hairline bg-circle-canvas/40 dark:bg-circle-dark-canvas/40 hover:bg-circle-canvas dark:hover:bg-circle-dark-elevated'
                }`}
              >
                <div className="flex items-start gap-3 min-w-0 flex-1">
                  <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-white dark:bg-circle-dark-elevated border border-circle-hairline dark:border-circle-dark-hairline shadow-xs">
                    {getDeviceIcon(session.deviceType)}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <p className="text-xs font-bold text-circle-charcoal dark:text-circle-dark-text truncate">
                        {session.browser} • {session.os}
                      </p>
                      {session.isCurrent && (
                        <span className="inline-flex items-center gap-1 rounded bg-circle-sage/15 dark:bg-circle-primary/20 px-1.5 py-0.5 text-[10px] font-semibold text-circle-sage dark:text-circle-primary">
                          <span className="h-1.5 w-1.5 rounded-full bg-circle-primary animate-presence-breathe" />
                          {t.auth.currentSession}
                        </span>
                      )}
                    </div>

                    <div className="mt-0.5 flex items-center gap-2.5 text-[11px] text-circle-slate dark:text-circle-dark-muted flex-wrap">
                      {session.ipAddress && (
                        <span className="flex items-center gap-1 font-mono">
                          <MapPin className="h-3 w-3" />
                          {session.ipAddress}
                        </span>
                      )}
                      <span className="flex items-center gap-1">
                        <Clock className="h-3 w-3" />
                        {formatSessionTime(session.createdAt)}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Revoke single session button */}
                {!session.isCurrent && (
                  <button
                    type="button"
                    onClick={() => handleRevokeSingle(session.id)}
                    disabled={revokingId === session.id}
                    className="ml-2 shrink-0 rounded-md border border-circle-coral/30 bg-circle-coral/10 hover:bg-circle-coral/20 px-2.5 py-1 text-xs font-semibold text-circle-coral dark:text-circle-dark-danger transition-colors flex items-center gap-1 disabled:opacity-50"
                  >
                    {revokingId === session.id ? (
                      <Loader2 className="h-3 w-3 animate-spin" />
                    ) : (
                      <LogOut className="h-3 w-3" />
                    )}
                    <span>{t.auth.revokeSession}</span>
                  </button>
                )}
              </div>
            ))
          )}
        </div>

        {/* Footer Actions */}
        <div className="mt-4 pt-3 border-t border-circle-hairline dark:border-circle-dark-hairline flex items-center justify-between shrink-0">
          {otherSessions.length > 0 ? (
            <button
              type="button"
              onClick={() => setShowConfirmRevokeAll(true)}
              className="rounded-lg border border-circle-coral/40 bg-circle-coral/10 hover:bg-circle-coral/20 px-3 py-1.5 text-xs font-semibold text-circle-coral dark:text-circle-dark-danger transition-colors flex items-center gap-1.5"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span>{t.auth.revokeAllOtherSessions} ({otherSessions.length})</span>
            </button>
          ) : (
            <p className="text-xs text-circle-slate dark:text-circle-dark-muted">
              {t.auth.noOtherSessions}
            </p>
          )}

        </div>

        {/* Confirm Revoke All Other Modal */}
        {showConfirmRevokeAll && (
          <div role="button" tabIndex={0} onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); e.currentTarget.click(); } }}
            onClick={(e) => e.target === e.currentTarget && setShowConfirmRevokeAll(false)}
            className="fixed inset-0 z-60 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm animate-fadeIn"
          >
            <div className="w-full max-w-sm rounded-2xl glass-sheet p-5 shadow-2xl animate-scaleUp">
              <AlertTriangle className="h-5 w-5 text-circle-coral dark:text-circle-dark-danger mb-3" />
              <h4 className="text-sm font-bold text-circle-charcoal dark:text-circle-dark-text">
                {t.auth.revokeAllOtherSessions}
              </h4>
              <p className="mt-1.5 text-xs text-circle-slate dark:text-circle-dark-muted leading-relaxed">
                {t.auth.revokeAllOtherSessionsConfirm}
              </p>
              <div className="mt-4 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowConfirmRevokeAll(false)}
                  className="rounded-lg border border-circle-hairline dark:border-circle-dark-hairline px-3.5 py-1.5 text-xs font-semibold text-circle-charcoal dark:text-circle-dark-text hover:bg-circle-canvas dark:hover:bg-circle-dark-elevated transition-colors"
                >
                  {t.common.cancel}
                </button>
                <button
                  type="button"
                  onClick={handleRevokeAllOther}
                  disabled={revokeOtherSessionsMutation.isPending}
                  className="rounded-lg bg-circle-coral hover:bg-circle-coral/90 px-3.5 py-1.5 text-xs font-semibold text-white transition-colors flex items-center gap-1.5 shadow-xs"
                >
                  {revokeOtherSessionsMutation.isPending && (
                    <Loader2 className="h-3 w-3 animate-spin" />
                  )}
                  <span>{t.auth.revokeAllOtherSessions}</span>
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
