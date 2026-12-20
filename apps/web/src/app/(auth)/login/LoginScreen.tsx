'use client';

import React, { useState, Suspense, useCallback } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { Eye, EyeOff, Lock, Mail, AlertCircle, ArrowRight, Loader2 } from 'lucide-react';
import { loginSchema } from '@circle/shared';
import { useLoginMutation } from '../../../hooks/use-auth-mutations';
import { useLanguageStore } from '../../../stores/language.store';
import { GoogleLogin } from '../../../components/auth/GoogleLogin';
import { AuthGuard } from '../../../components/auth/AuthGuard';
import { TurnstileWidget } from '../../../components/auth/TurnstileWidget';

function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const requested = searchParams.get('redirect') ?? searchParams.get('next') ?? '';
  const adminReturn = /^\/admin(?:\/(?:dashboard|users(?:\/[a-z\d_-]{1,80})?|circles(?:\/[a-z\d_-]{1,80})?|support(?:\/[a-z\d_-]{1,80})?|moderation(?:\/[a-z\d_-]{1,80})?|growth))?$/.test(requested);
  const safeRedirect = requested.startsWith('/') && !requested.startsWith('//') &&
    !/[\\\u0000-\u001f\u007f]/.test(requested);
  const redirectUrl = safeRedirect && !adminReturn ? requested : '/';

  const t = useLanguageStore((s) => s.t);
  const loginMutation = useLoginMutation();

  const [googleLinking, setGoogleLinking] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [turnstileToken, setTurnstileToken] = useState<string | undefined>(undefined);
  const [challengeVersion, setChallengeVersion] = useState(0);
  const clearChallenge = useCallback(() => setTurnstileToken(undefined), []);
  const [fieldErrors, setFieldErrors] = useState<{ email?: string[]; password?: string[] }>({});
  const [apiError, setApiError] = useState<string | null>(null);

  const [suspended, setSuspended] = useState(false);
  const [appealOpen, setAppealOpen] = useState(false);
  const [appeal, setAppeal] = useState('');
  const [appealReceived, setAppealReceived] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setApiError(null);
    setFieldErrors({});

    // Zod validation (Single Source of Truth from @circle/shared)
    const validationResult = loginSchema.safeParse({
      email,
      password,
    });

    if (!validationResult.success) {
      const flattened = validationResult.error.flatten().fieldErrors;
      setFieldErrors({
        email: flattened.email,
        password: flattened.password,
      });
      return;
    }

    try {
      const session = await loginMutation.mutateAsync({
        ...validationResult.data,
        turnstileToken,
        ...(appealOpen && { appeal: appeal.trim() }),
      });
      if ('admin' in session) {
        window.location.assign(adminReturn && requested !== '/admin' ? requested : '/admin/dashboard');
        return;
      }
      router.replace(redirectUrl);
    } catch (err: any) {
      if (err?.details?.code === 'ACCOUNT_APPEAL_RECEIVED') {
        setAppealReceived(true);
        setAppealOpen(false);
        setAppeal('');
        clearChallenge();
        setChallengeVersion((version) => version + 1);
        return;
      }
      if (err?.details?.code === 'ACCOUNT_SUSPENDED' || err?.code === 'ACCOUNT_SUSPENDED') {
        setSuspended(true);
        setApiError(t.auth.accountSuspended);
        clearChallenge();
        setChallengeVersion((version) => version + 1);
        return;
      }
      if (
        err?.details?.code === 'ACCOUNT_NOT_ACTIVATED' ||
        err?.code === 'ACCOUNT_NOT_ACTIVATED' ||
        err?.message?.toLowerCase().includes('not activated') ||
        err?.message?.includes('kích hoạt')
      ) {
        router.push(
          `/verify-otp?email=${encodeURIComponent(validationResult.data.email)}&from=login`,
        );
        return;
      }
      clearChallenge();
      setChallengeVersion((version) => version + 1);
      setApiError(err?.message || t.auth.loginFailed);
    }
  };

  return (
    <div className="rounded-3xl border border-circle-hairline/90 dark:border-white/15 bg-white/92 dark:bg-circle-dark-surface/90 p-8 sm:p-10 shadow-xl shadow-circle-charcoal/5 dark:shadow-black/35 backdrop-blur-xl transition-all">
      {/* Card Header */}
      <div className="mb-8 text-center sm:text-left">
        <h1 className="text-2xl font-bold tracking-tight text-circle-charcoal dark:text-circle-dark-text sm:text-3xl">
          {adminReturn ? t.admin.signIn : t.auth.welcomeBack}
        </h1>
        {adminReturn && <p className="mt-2 text-sm text-circle-slate dark:text-circle-dark-muted">{t.admin.adminOnly}</p>}
      </div>

      {/* API Error Banner */}
      {apiError && (
        <div className="mb-6 flex items-start gap-3 rounded-2xl border border-circle-coral/30 bg-circle-coral/10 p-3.5 text-xs text-circle-charcoal dark:text-circle-dark-text animate-fadeIn">
          <AlertCircle className="h-4 w-4 shrink-0 text-circle-coral mt-0.5" />
          <div className="flex-1 font-medium">{apiError}</div>
        </div>
      )}

      {/* Form */}
      <form hidden={googleLinking} onSubmit={handleSubmit} className="space-y-4">
        {/* Email Field */}
        <div>
          <label htmlFor="login-email" className="block text-xs font-semibold uppercase tracking-wider text-circle-slate dark:text-circle-dark-muted mb-1.5">
            {t.auth.email}
          </label>
          <div className="relative">
            <Mail className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-circle-slate dark:text-circle-dark-muted" />
            <input
              id="login-email"
              type="email"
              autoComplete="email"
              value={email}
              onChange={(e) => {
                setEmail(e.target.value);
                setSuspended(false);
                setAppealOpen(false);
                setAppealReceived(false);
                setAppeal('');
                setApiError(null);
                if (fieldErrors.email) setFieldErrors((prev) => ({ ...prev, email: undefined }));
              }}
              placeholder={t.auth.emailPlaceholder}
              className={`w-full rounded-2xl border bg-circle-canvas/80 dark:bg-circle-dark-canvas/80 py-3 pl-10 pr-4 text-sm text-circle-charcoal dark:text-circle-dark-text placeholder:text-circle-slate/60 dark:placeholder:text-circle-dark-muted/60 focus:bg-white dark:focus:bg-circle-dark-elevated focus:outline-none focus:ring-4 transition-all ${
                fieldErrors.email
                  ? 'border-circle-coral focus:border-circle-coral focus:ring-circle-coral/20'
                  : 'border-circle-hairline dark:border-circle-dark-hairline focus:border-circle-sage focus:ring-circle-wash/60'
              }`}
            />
          </div>
          {fieldErrors.email?.[0] && (
            <p className="mt-1 text-xs text-circle-coral font-medium">{fieldErrors.email[0]}</p>
          )}
        </div>

        {/* Password Field */}
        <div>
          <div className="flex items-center justify-between mb-1.5">
            <label htmlFor="login-password" className="block text-xs font-semibold uppercase tracking-wider text-circle-slate dark:text-circle-dark-muted">
              {t.auth.password}
            </label>
            <Link
              href="/forgot-password"
              className="text-xs font-medium text-circle-sage hover:underline"
            >
              {t.auth.forgotPassword}
            </Link>
          </div>
          <div className="relative">
            <Lock className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-circle-slate dark:text-circle-dark-muted" />
            <input
              id="login-password"
              type={showPassword ? 'text' : 'password'}
              autoComplete="current-password"
              value={password}
              onChange={(e) => {
                setPassword(e.target.value);
                if (fieldErrors.password) setFieldErrors((prev) => ({ ...prev, password: undefined }));
              }}
              placeholder={t.auth.passwordPlaceholder}
              className={`w-full rounded-2xl border bg-circle-canvas/80 dark:bg-circle-dark-canvas/80 py-3 pl-10 pr-11 text-sm text-circle-charcoal dark:text-circle-dark-text placeholder:text-circle-slate/60 dark:placeholder:text-circle-dark-muted/60 focus:bg-white dark:focus:bg-circle-dark-elevated focus:outline-none focus:ring-4 transition-all ${
                fieldErrors.password
                  ? 'border-circle-coral focus:border-circle-coral focus:ring-circle-coral/20'
                  : 'border-circle-hairline dark:border-circle-dark-hairline focus:border-circle-sage focus:ring-circle-wash/60'
              }`}
            />
            <button
              type="button"
              onClick={() => setShowPassword(!showPassword)}
              className="absolute right-3.5 top-1/2 -translate-y-1/2 text-circle-slate dark:text-circle-dark-muted hover:text-circle-charcoal dark:hover:text-circle-dark-text transition-colors"
              title={showPassword ? 'Hide password' : 'Show password'}
            >
              {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            </button>
          </div>
          {fieldErrors.password?.[0] && (
            <p className="mt-1 text-xs text-circle-coral font-medium">{fieldErrors.password[0]}</p>
          )}
        </div>

        {/* Cloudflare Turnstile bot verification */}
        <TurnstileWidget
          key={challengeVersion}
          onVerify={setTurnstileToken}
          onExpire={clearChallenge}
          onError={clearChallenge}
        />

        {suspended && !appealOpen && !appealReceived && (
          <button type="button" className="text-sm font-semibold underline" onClick={() => setAppealOpen(true)}>{t.auth.appealSend}</button>
        )}
        {appealOpen && (
          <label className="grid gap-2 text-sm font-medium">
            {t.auth.appealBody}
            <textarea className="rounded-xl border border-circle-hairline bg-circle-canvas p-3 dark:bg-circle-dark-canvas" required maxLength={1000} rows={4} value={appeal} onChange={(event) => setAppeal(event.target.value)} />
          </label>
        )}
        {appealReceived && <p role="status" className="text-sm">{t.auth.appealReceived}</p>}

        {/* Submit Button */}
        <div className="pt-2">
          <button
            type="submit"
            disabled={loginMutation.isPending || (appealOpen && !appeal.trim())}
            className="w-full flex items-center justify-center gap-2 rounded-2xl bg-circle-charcoal dark:bg-circle-dark-primary py-3.5 text-sm font-semibold text-white dark:text-circle-dark-canvas shadow-sm hover:bg-circle-charcoal/90 dark:hover:bg-circle-primary-hover active:scale-[0.99] disabled:opacity-70 disabled:cursor-not-allowed transition-all"
          >
            {loginMutation.isPending ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin text-circle-primary dark:text-circle-charcoal" />
                <span>{t.auth.authenticating}</span>
              </>
            ) : (
              <>
                <span>{appealOpen ? t.auth.appealSend : t.auth.login}</span>
                <ArrowRight className="h-4 w-4 text-circle-primary dark:text-circle-charcoal" />
              </>
            )}
          </button>
        </div>
      </form>

      {!adminReturn && <GoogleLogin
        redirectUrl={redirectUrl}
        disabled={loginMutation.isPending}
        onLinkingChange={setGoogleLinking}
      />}

      {/* Switch to Register */}
      <div className="mt-8 text-center border-t border-circle-hairline dark:border-circle-dark-hairline pt-6">
        <p className="text-xs text-circle-slate dark:text-circle-dark-muted">
          {t.auth.noAccount}{' '}
          <Link
            href={redirectUrl !== '/' ? `/register?redirect=${encodeURIComponent(redirectUrl)}` : '/register'}
            className="font-semibold text-circle-sage hover:underline hover:text-circle-charcoal dark:hover:text-white transition-colors ml-1"
          >
            {t.auth.signUpNow}
          </Link>
        </p>
      </div>
    </div>
  );
}

export default function LoginScreen() {
  const t = useLanguageStore((s) => s.t);

  return (
      <Suspense
        fallback={
          <div className="flex min-h-[400px] w-full items-center justify-center rounded-3xl border border-circle-hairline/90 dark:border-white/15 bg-white/92 dark:bg-circle-dark-surface/90 p-8 shadow-xl backdrop-blur-xl">
            <div className="flex items-center gap-2 text-sm text-circle-slate dark:text-circle-dark-muted">
              <Loader2 className="h-5 w-5 animate-spin text-circle-primary" />
              <span>{t.common.loading}</span>
            </div>
          </div>
        }
      >
        <LoginEntry />
      </Suspense>
  );
}

function LoginEntry() {
  const redirect = useSearchParams().get('redirect') ?? '';
  if (/^\/admin(?:\/|$)/.test(redirect)) return <LoginForm />;
  return <AuthGuard mode="guest-only"><LoginForm /></AuthGuard>;
}
