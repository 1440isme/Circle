'use client';

import { LayoutDashboard, Users, Network, ShieldCheck, Flag, LifeBuoy, LogOut, Menu } from 'lucide-react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useState, type ReactNode } from 'react';
import { LanguageSwitcher } from '../common/LanguageSwitcher';
import { ThemeToggle } from '../common/ThemeToggle';
import { useLanguageStore } from '../../stores/language.store';

const links = [
  { href: '/admin/dashboard', label: 'overview', Icon: LayoutDashboard },
  { href: '/admin/users', label: 'users', detailLabel: 'details', Icon: Users },
  { href: '/admin/circles', label: 'circles', detailLabel: 'circleDetails', Icon: Network },
  { href: '/admin/moderation', label: 'moderationCases', detailLabel: 'moderationDetails', Icon: Flag },
  { href: '/admin/support', label: 'supportCases', detailLabel: 'supportDetails', Icon: LifeBuoy },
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

  const [inbox, setInbox] = useState<{ pendingReports: number; supportOpen: number }>();
  useEffect(() => {
    const controller = new AbortController();
    const refresh = async () => {
      try {
        const response = await fetch('/api/admin/metrics', { cache: 'no-store', signal: controller.signal });
        if (response.ok) setInbox(await response.json());
      } catch {
        // Keep the last successful counts while the connection is unavailable.
      }
    };
    void refresh();
    const interval = window.setInterval(() => { if (!document.hidden) void refresh(); }, 30000);
    window.addEventListener('focus', refresh);
    return () => {
      controller.abort();
      window.clearInterval(interval);
      window.removeEventListener('focus', refresh);
    };
  }, [pathname]);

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
    <div className="min-h-screen bg-circle-canvas text-circle-charcoal dark:bg-circle-dark-canvas dark:text-circle-dark-text lg:grid lg:grid-cols-[15rem_minmax(0,1fr)]">
      <aside className="relative z-20 border-b border-circle-hairline bg-circle-surface dark:border-circle-dark-hairline dark:bg-circle-dark-surface lg:sticky lg:top-0 lg:flex lg:h-screen lg:flex-col lg:border-b-0 lg:border-r">
        <div className="flex min-h-16 items-center justify-between gap-3 px-4 lg:px-5">
          <Link href="/admin/dashboard" className="flex items-center gap-3 rounded-lg focus-visible:outline-circle-primary">
            <ShieldCheck size={23} className="text-circle-primary" aria-hidden="true" />
            <div><p className="text-sm font-bold tracking-tight">{t.common.appName}</p><p className="text-xs text-circle-slate dark:text-circle-dark-muted">{t.admin.workspace}</p></div>
          </Link>
          <button type="button" className="grid h-11 w-11 place-items-center rounded-lg hover:bg-circle-wash focus-visible:outline-circle-primary dark:hover:bg-circle-dark-wash lg:hidden" aria-controls="admin-navigation" aria-expanded={open} aria-label={t.admin.navigation} onClick={() => setOpen(!open)}>
            <Menu size={20} aria-hidden="true" />
          </button>
        </div>
        <div id="admin-navigation" className={`${open ? 'flex' : 'hidden'} flex-1 flex-col lg:flex`}>
          <nav aria-label={t.admin.navigation} className="grid gap-1 px-3 pb-3 lg:px-4 lg:pt-5">
            {links.map(({ href, label, Icon }) => {
              const count = label === 'moderationCases' ? inbox?.pendingReports : label === 'supportCases' ? inbox?.supportOpen : undefined;
              const active = pathname === href || pathname.startsWith(href + '/');
              return <Link key={href} href={href} onClick={() => setOpen(false)} aria-current={active ? 'page' : undefined} className={`flex min-h-11 items-center gap-3 rounded-lg px-3 text-sm font-medium focus-visible:outline-circle-primary ${active ? 'bg-circle-wash dark:bg-circle-dark-wash' : 'text-circle-slate hover:bg-circle-wash/60 dark:text-circle-dark-muted dark:hover:bg-circle-dark-wash/60'}`}>
                <Icon size={17} className={active ? 'text-circle-primary' : ''} aria-hidden="true" />
                <span className="flex-1">{t.admin[label]}</span>
                {!!count && <span className="rounded-full bg-circle-primary/15 px-2 py-0.5 text-xs font-semibold tabular-nums" aria-label={`${t.support.OPEN}: ${count}`}>{count}</span>}
              </Link>;
            })}
          </nav>
          <div className="mt-auto border-t border-circle-hairline px-4 py-3 dark:border-circle-dark-hairline lg:px-5 lg:py-4">
            <p className="truncate text-sm font-medium" title={email}>{email}</p>
            <p className="text-xs text-circle-slate dark:text-circle-dark-muted">{t.admin.adminRole}</p>
            <button type="button" onClick={logout} disabled={signingOut} className="mt-2 flex min-h-11 w-full items-center gap-2 rounded-lg px-2 text-sm font-medium text-circle-slate hover:bg-circle-wash hover:text-circle-charcoal focus-visible:outline-circle-primary disabled:opacity-60 dark:text-circle-dark-muted dark:hover:bg-circle-dark-wash dark:hover:text-circle-dark-text">
              <LogOut size={16} aria-hidden="true" /> {t.admin.signOut}
            </button>
          </div>
        </div>
      </aside>
      <div className="min-w-0">
        <header className="flex min-h-16 flex-wrap items-center justify-between gap-3 border-b border-circle-hairline px-4 dark:border-circle-dark-hairline sm:px-7">
          <h1 className="flex min-w-0 flex-wrap items-baseline gap-x-2 gap-y-1 text-base font-semibold tracking-tight sm:text-lg">
            {detailLabel && currentPage ? (
              <>
                <Link href={currentPage.href} className="rounded-sm hover:underline focus-visible:outline-circle-primary">{t.admin[currentPage.label]}</Link>
                <span aria-hidden="true" className="font-normal text-circle-slate dark:text-circle-dark-muted">/</span>
                <span>{detailLabel}</span>
              </>
            ) : currentPage ? t.admin[currentPage.label] : t.admin.overview}
          </h1>
          <div className="flex shrink-0 items-center gap-2"><ThemeToggle /><LanguageSwitcher /></div>
        </header>
        {failed && <p role="alert" className="mx-auto max-w-7xl px-4 pt-4 text-sm text-circle-coral sm:px-7">{t.admin.error}</p>}
        <main className="mx-auto max-w-7xl px-4 py-7 sm:px-7 lg:px-9 lg:py-9">{children}</main>
      </div>
    </div>
  );
}
