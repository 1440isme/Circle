'use client';

import { LayoutDashboard, Users, Network, Flag, LifeBuoy, LogOut, Menu, ScrollText, X } from 'lucide-react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useCallback, useEffect, useState, type ReactNode } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { LanguageSwitcher } from '../common/LanguageSwitcher';
import { ThemeToggle } from '../common/ThemeToggle';
import { useLanguageStore } from '../../stores/language.store';
import { BrandLogo } from '../ui/BrandLogo';

const links = [
  { href: '/admin/dashboard', label: 'overview', Icon: LayoutDashboard },
  { href: '/admin/users', label: 'users', detailLabel: 'details', Icon: Users },
  { href: '/admin/circles', label: 'circles', detailLabel: 'circleDetails', Icon: Network },
  { href: '/admin/moderation', label: 'moderationCases', detailLabel: 'moderationDetails', Icon: Flag },
  { href: '/admin/support', label: 'supportCases', detailLabel: 'supportDetails', Icon: LifeBuoy },
  { href: '/admin/audit-logs', label: 'auditLogs', Icon: ScrollText },
] as const;

export function AdminShell({ email, children }: { email: string; children: ReactNode }) {
  const t = useLanguageStore((state) => state.t);
  const pathname = usePathname();
  const currentPage = links.find(({ href }) => pathname === href || pathname.startsWith(href + '/'));
  const detailLabel = currentPage && 'detailLabel' in currentPage && pathname.startsWith(currentPage.href + '/')
    ? t.admin[currentPage.detailLabel]
    : undefined;
  const [open, setOpen] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const [failed, setFailed] = useState(false);
  const queryClient = useQueryClient();

  const { data: inbox } = useQuery<{ pendingReports: number; supportOpen: number }>({
    queryKey: ['admin', 'metrics'],
    queryFn: async ({ signal }) => {
      const response = await fetch('/api/admin/metrics', { cache: 'no-store', signal });
      if (!response.ok) throw new Error();
      return response.json();
    },
    staleTime: 10_000,
    refetchInterval: 30_000,
    retry: false,
  });

  useEffect(() => {
    setOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open]);

  const prefetchTab = useCallback((href: string) => {
    const fetchJson = async (url: string) => {
      const response = await fetch(url, { cache: 'no-store' });
      if (!response.ok) throw new Error();
      return response.json();
    };
    if (href === '/admin/users') {
      void queryClient.prefetchQuery({ queryKey: ['admin', 'users?search=&page=1'], queryFn: () => fetchJson('/api/admin/users?search=&page=1'), staleTime: 20_000 });
    } else if (href === '/admin/circles') {
      void queryClient.prefetchQuery({ queryKey: ['admin', 'circles?search=&page=1'], queryFn: () => fetchJson('/api/admin/circles?search=&page=1'), staleTime: 20_000 });
    } else if (href === '/admin/audit-logs') {
      void queryClient.prefetchQuery({ queryKey: ['admin', 'audit-logs', 'search=&action=all&page=1'], queryFn: () => fetchJson('/api/admin/audit-logs?search=&action=all&page=1'), staleTime: 20_000 });
    } else if (href === '/admin/moderation') {
      void queryClient.prefetchQuery({ queryKey: ['moderation', 'list', 'page=1&status=ACTIVE'], queryFn: () => fetchJson('/api/admin/moderation?page=1&status=ACTIVE'), staleTime: 20_000 });
    } else if (href === '/admin/support') {
      void queryClient.prefetchQuery({ queryKey: ['support', 'admin', 'list', 'page=1&status=OPEN'], queryFn: () => fetchJson('/api/admin/support?page=1&status=OPEN'), staleTime: 20_000 });
    }
  }, [queryClient]);

  async function logout() {
    setSigningOut(true);
    setFailed(false);
    try {
      const response = await fetch('/api/admin/session', { method: 'DELETE' });
      if (!response.ok && ![401, 403].includes(response.status)) throw new Error();
      window.location.replace('/login');
    } catch {
      setFailed(true);
      setSigningOut(false);
    }
  }

  return (
    <div className="min-h-screen bg-circle-canvas text-circle-charcoal dark:bg-circle-dark-canvas dark:text-circle-dark-text lg:grid lg:grid-cols-[15.5rem_minmax(0,1fr)]">
      {open && (
        <div
          aria-hidden="true"
          className="fixed inset-0 z-20 bg-black/25 backdrop-blur-[1px] lg:hidden"
          onClick={() => setOpen(false)}
        />
      )}
      <aside className="relative z-30 border-b border-circle-hairline bg-white/90 backdrop-blur-md dark:border-circle-dark-hairline dark:bg-circle-dark-surface/90 lg:sticky lg:top-0 lg:flex lg:h-screen lg:flex-col lg:border-b-0 lg:border-r">
        <div className="flex min-h-16 items-center justify-between gap-3 px-4 lg:px-5">
          <Link href="/admin/dashboard" className="flex items-center gap-2.5 rounded-xl focus-visible:outline-circle-primary">
            <BrandLogo className="h-8 w-8" />
            <div>
              <p className="text-sm font-bold tracking-tight">{t.common.appName}</p>
              <p className="text-[11px] text-circle-slate dark:text-circle-dark-muted">{t.admin.workspace}</p>
            </div>
          </Link>
          <button
            type="button"
            className="grid h-10 w-10 place-items-center rounded-full border border-circle-hairline bg-white text-circle-charcoal hover:bg-black/[0.04] focus-visible:outline-circle-primary dark:border-circle-dark-hairline dark:bg-circle-dark-canvas dark:text-white dark:hover:bg-white/[0.06] lg:hidden cursor-pointer"
            aria-controls="admin-navigation"
            aria-expanded={open}
            aria-label={open ? t.common.close : t.admin.navigation}
            onClick={() => setOpen(!open)}
          >
            {open ? <X size={18} aria-hidden="true" /> : <Menu size={18} aria-hidden="true" />}
          </button>
        </div>
        <div id="admin-navigation" className={`${open ? 'flex' : 'hidden'} flex-1 flex-col lg:flex`}>
          <nav aria-label={t.admin.navigation} className="grid gap-1 px-3 pb-3 lg:px-3.5 lg:pt-3">
            {links.map(({ href, label, Icon }) => {
              const count = label === 'moderationCases' ? inbox?.pendingReports : label === 'supportCases' ? inbox?.supportOpen : undefined;
              const active = pathname === href || pathname.startsWith(href + '/');
              return (
                <Link
                  key={href}
                  href={href}
                  onMouseEnter={() => prefetchTab(href)}
                  onFocus={() => prefetchTab(href)}
                  onClick={() => setOpen(false)}
                  aria-current={active ? 'page' : undefined}
                  className={`flex h-10 items-center gap-3 rounded-xl px-3 text-[13px] transition-colors focus-visible:outline-circle-primary ${
                    active
                      ? 'bg-black/[0.05] font-semibold text-circle-charcoal dark:bg-white/[0.08] dark:text-white'
                      : 'font-medium text-circle-slate hover:bg-black/[0.03] hover:text-circle-charcoal dark:text-circle-dark-muted dark:hover:bg-white/[0.04] dark:hover:text-white'
                  }`}
                >
                  <Icon size={16} className={active ? 'text-circle-sage dark:text-circle-primary' : ''} aria-hidden="true" />
                  <span className="flex-1 truncate">{t.admin[label]}</span>
                  {!!count && (
                    <span
                      className="rounded-full bg-circle-primary/20 px-2 py-0.5 text-[11px] font-semibold tabular-nums text-circle-charcoal dark:text-circle-primary"
                      aria-label={`${t.support.OPEN}: ${count}`}
                    >
                      {count}
                    </span>
                  )}
                </Link>
              );
            })}
          </nav>
          <div className="mt-auto border-t border-circle-hairline px-4 py-3.5 dark:border-circle-dark-hairline lg:px-4">
            <div className="rounded-xl border border-circle-hairline bg-circle-canvas/60 px-3 py-2.5 dark:border-circle-dark-hairline dark:bg-circle-dark-canvas/60">
              <p className="truncate text-xs font-semibold" title={email}>{email}</p>
              <p className="text-[11px] text-circle-slate dark:text-circle-dark-muted">{t.admin.adminRole}</p>
            </div>
            <button
              type="button"
              onClick={logout}
              disabled={signingOut}
              className="mt-2 flex h-9 w-full items-center justify-center gap-2 rounded-full border border-circle-hairline px-3 text-[13px] font-medium text-circle-slate hover:bg-circle-danger/10 hover:text-circle-danger focus-visible:outline-circle-primary disabled:opacity-60 dark:border-circle-dark-hairline dark:text-circle-dark-muted dark:hover:text-circle-danger transition-colors cursor-pointer"
            >
              <LogOut size={15} aria-hidden="true" /> {t.admin.signOut}
            </button>
          </div>
        </div>
      </aside>
      <div className="min-w-0 flex flex-col">
        <header className="sticky top-0 z-10 flex min-h-16 flex-wrap items-center justify-between gap-3 border-b border-circle-hairline bg-white/85 px-4 backdrop-blur-md dark:border-circle-dark-hairline dark:bg-circle-dark-canvas/85 sm:px-7">
          <h1 className="flex min-w-0 flex-wrap items-baseline gap-x-2 gap-y-1 text-base font-bold tracking-tight sm:text-lg">
            {detailLabel && currentPage ? (
              <>
                <Link href={currentPage.href} className="rounded-sm text-circle-slate hover:text-circle-charcoal dark:text-circle-dark-muted dark:hover:text-white transition-colors focus-visible:outline-circle-primary">
                  {t.admin[currentPage.label]}
                </Link>
                <span aria-hidden="true" className="font-normal text-circle-slate/60 dark:text-circle-dark-muted/60">/</span>
                <span>{detailLabel}</span>
              </>
            ) : currentPage ? t.admin[currentPage.label] : t.admin.overview}
          </h1>
          <div className="flex shrink-0 items-center gap-2"><ThemeToggle /><LanguageSwitcher /></div>
        </header>
        {failed && <p role="alert" className="mx-auto w-full max-w-7xl px-4 pt-4 text-sm text-circle-danger dark:text-circle-dark-danger sm:px-7">{t.admin.error}</p>}
        <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 sm:px-7 lg:px-8 lg:py-7">{children}</main>
      </div>
    </div>
  );
}
