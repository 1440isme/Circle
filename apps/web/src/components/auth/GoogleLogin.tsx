'use client';

import { FormEvent, useCallback, useEffect, useRef, useState } from 'react';
import Image from 'next/image';
import { useQuery } from '@tanstack/react-query';
import { Loader2 } from 'lucide-react';
import type { GoogleLoginResult, GoogleLoginStart } from '@circle/types';
import { ApiError, apiRequest } from '@/lib/api';
import { saveTokens, saveUser } from '@/lib/auth-storage';
import { useLanguageStore } from '@/stores/language.store';

const ATTEMPT_KEY = 'circle:google-login';

type Attempt = { proof: string; next: string };

export function GoogleLogin({ redirectUrl, disabled, onLinkingChange }: {
  redirectUrl: string;
  disabled: boolean;
  onLinkingChange: (linking: boolean) => void;
}) {
  const t = useLanguageStore((s) => s.t);
  const [attempt, setAttempt] = useState<Attempt | null>(null);
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const inFlight = useRef(false);
  const handledReturn = useRef(false);

  const status = useQuery({
    queryKey: ['auth', 'google-status'],
    queryFn: async () => (await apiRequest<{ enabled: boolean }>('/auth/google/status', { skipAuth: true })).data,
    retry: false,
    staleTime: 60_000,
  });

  const complete = useCallback(async (current: Attempt, linkPassword?: string) => {
    if (inFlight.current) return;
    inFlight.current = true;
    setLoading(true);
    setError('');
    try {
      const { data: result } = await apiRequest<GoogleLoginResult>('/auth/google/finish', {
        method: 'POST',
        body: JSON.stringify({ proof: current.proof, password: linkPassword }),
        skipAuth: true,
      });
      if ('requiresPassword' in result) {
        setAttempt(current);
        onLinkingChange(true);
        return;
      }
      saveTokens(result.tokens);
      saveUser(result.user);
      window.location.replace(current.next);
    } catch (error) {
      setError(error instanceof ApiError ? error.message : t.auth.googleLoginFailed);
    } finally {
      setPassword('');
      setLoading(false);
      inFlight.current = false;
    }
  }, [onLinkingChange, t.auth.googleLoginFailed]);

  useEffect(() => {
    if (handledReturn.current) return;
    const currentUrl = new URL(window.location.href);
    const result = currentUrl.searchParams.get('google');
    if (!result) return;
    handledReturn.current = true;
    currentUrl.searchParams.delete('google');

    try {
      const stored = sessionStorage.getItem(ATTEMPT_KEY);
      sessionStorage.removeItem(ATTEMPT_KEY);
      const current: Attempt | null = stored && JSON.parse(stored);
      if (current?.next && current.next !== '/') currentUrl.searchParams.set('redirect', current.next);
      if (result === 'ready' && current) void complete(current);
      else if (current) setError(t.auth.googleLoginFailed);
    } catch {
      setError(t.auth.googleLoginFailed);
    } finally {
      window.history.replaceState(window.history.state, '', currentUrl);
    }
  }, [complete, t.auth.googleLoginFailed]);

  useEffect(() => {
    const handleRestore = (event: PageTransitionEvent) => {
      if (!event.persisted) return;
      inFlight.current = false;
      setLoading(false);
    };
    window.addEventListener('pageshow', handleRestore);
    return () => window.removeEventListener('pageshow', handleRestore);
  }, []);

  async function begin() {
    if (inFlight.current) return;
    inFlight.current = true;
    setLoading(true);
    setError('');
    try {
      const { data: { url, proof } } = await apiRequest<GoogleLoginStart>('/auth/google/start', {
        method: 'POST',
        body: JSON.stringify({ platform: 'web' }),
        skipAuth: true,
      });
      sessionStorage.setItem(ATTEMPT_KEY, JSON.stringify({ proof, next: redirectUrl }));
      window.location.assign(url);
    } catch (error) {
      setError(error instanceof ApiError ? error.message : t.auth.googleLoginFailed);
      setLoading(false);
      inFlight.current = false;
    }
  }

  const unavailable = !status.isPending && status.data?.enabled !== true;
  const busy = disabled || loading;
  const buttonClass = 'flex min-h-12 w-full items-center justify-center gap-2.5 rounded-2xl border border-circle-hairline bg-white px-4 py-2 text-sm font-semibold text-circle-charcoal transition-colors hover:bg-circle-canvas focus-visible:outline focus-visible:outline-2 focus-visible:outline-circle-primary disabled:opacity-60 dark:border-circle-dark-hairline dark:bg-circle-dark-surface dark:text-circle-dark-text dark:hover:bg-circle-dark-canvas';

  return (
    <div className="mt-4 grid gap-3">
      {error && <p role="alert" className="text-sm text-circle-coral">{error}</p>}
      {attempt ? (
        <form className="grid gap-3" onSubmit={(event: FormEvent) => {
          event.preventDefault();
          if (!busy && password) void complete(attempt, password);
        }}>
          <label className="grid gap-2 text-sm font-medium">
            {t.auth.googleLinkPassword}
            <input
              type="password"
              autoComplete="current-password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              className="min-h-12 rounded-xl border border-circle-hairline bg-circle-canvas px-3 focus-visible:outline focus-visible:outline-circle-primary dark:border-circle-dark-hairline dark:bg-circle-dark-canvas"
              required
            />
          </label>
          <button type="submit" className={buttonClass} disabled={busy || !password}>
            {loading ? t.auth.authenticating : t.auth.googleLink}
          </button>
          <button type="button" className="min-h-11 text-sm underline" disabled={busy} onClick={() => {
            setAttempt(null);
            onLinkingChange(false);
            setPassword('');
            setError('');
          }}>
            {t.common.cancel}
          </button>
        </form>
      ) : (
        <>
          <div className="flex items-center gap-3 text-xs text-circle-slate dark:text-circle-dark-muted">
            <span aria-hidden="true" className="h-px flex-1 bg-circle-hairline dark:bg-circle-dark-hairline" />
            {t.auth.loginDivider}
            <span aria-hidden="true" className="h-px flex-1 bg-circle-hairline dark:bg-circle-dark-hairline" />
          </div>
          <button
            type="button"
            className={buttonClass}
            disabled={busy || status.isPending || unavailable}
            aria-describedby={unavailable ? 'google-login-unavailable' : undefined}
            onClick={() => void begin()}
          >
            {loading ? <Loader2 className="size-5 animate-spin" aria-hidden /> : <Image src="/google-g.png" width={20} height={20} className="object-contain" alt="" unoptimized />}
            {loading ? t.auth.authenticating : t.auth.googleLogin}
          </button>
          {unavailable && (
            <p id="google-login-unavailable" role="status" className="text-center text-xs text-circle-slate dark:text-circle-dark-muted">
              {t.auth.googleUnavailable}
            </p>
          )}
        </>
      )}
    </div>
  );
}
