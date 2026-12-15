'use client';

import Link from 'next/link';
import dynamic from 'next/dynamic';
import { AdminBadge, AdminDetailLayout, AdminFilterBar, AdminKindBadge, AdminList, AdminMetricCard, AdminSelect, AdminSurface, adminButton, exportAdminCsv } from './AdminList';

import { usePathname } from 'next/navigation';
import { AlertTriangle, CircleAlert, Download, KeyRound, Network, ShieldCheck, UserPlus, X } from 'lucide-react';
import { type FormEvent, useEffect, useMemo, useState } from 'react';
import { keepPreviousData, useQuery, useQueryClient } from '@tanstack/react-query';
import { useLanguageStore } from '../../stores/language.store';

const AdminDashboard = dynamic(() => import('./AdminDashboard').then((mod) => mod.AdminDashboard));

type DirectoryUser = { id: string; createdAt: string; email: string; globalRole: string; isActivated: boolean; suspendedAt: string | null; profile: { displayName: string; handle: string | null } | null };
type DirectoryCircle = { id: string; name: string; handle: string; isPrivate: boolean; deletedAt: string | null; createdAt: string; _count: { members: number } };
type Directory = { items: (DirectoryUser | DirectoryCircle)[]; hasNext: boolean };
type UserDetails = {
  profile: DirectoryUser & { createdAt: string };
  memberships: { role?: string; circle: { id: string; name: string } }[];
  history: { id: string; actorId: string; suspended: boolean; reason: string; createdAt: string }[];
  reports: number;
  supportCases: number;
  ownedCirclesCount?: number;
  warningsCount?: number;
};

const panel = 'rounded-2xl border border-circle-hairline bg-white dark:border-circle-dark-hairline dark:bg-circle-dark-surface';
const control = 'min-h-10 rounded-xl border border-circle-hairline bg-circle-canvas/60 px-3 text-[13px] font-medium focus-visible:outline-circle-primary disabled:opacity-50 dark:border-circle-dark-hairline dark:bg-circle-dark-canvas';
class AdminRequestError extends Error {
  constructor(readonly status: number) { super(); }
}

async function requestAdmin<T>(path: string, options: RequestInit = {}): Promise<T> {
  const response = await fetch(`/api/admin/${path}`, {
    ...options, cache: 'no-store', headers: { 'Content-Type': 'application/json' },
  });
  if (!response.ok) throw new AdminRequestError(response.status);
  return response.json();
}

function redirectExpired(error: unknown, path: string) {
  if (error instanceof AdminRequestError && [401, 403].includes(error.status)) {
    window.location.replace(`/login?redirect=${encodeURIComponent(path)}`);
    return true;
  }
  return false;
}

function useAdminData<T>(path: string, keepPrev = false) {
  const pathname = usePathname();
  return useQuery<T>({
    queryKey: ['admin', path],
    queryFn: async ({ signal }) => {
      try {
        return await requestAdmin<T>(path, { signal });
      } catch (error) {
        redirectExpired(error, pathname);
        throw error;
      }
    },
    placeholderData: keepPrev ? keepPreviousData : undefined,
    staleTime: 20_000,
    retry: false,
  });
}

function LoadState({ error, retry }: { error?: boolean; retry: () => void }) {
  const t = useLanguageStore((state) => state.t);
  return error ? (
    <div role="alert" className={`flex flex-wrap items-center gap-3 p-5 ${panel}`}>
      <CircleAlert size={18} aria-hidden="true" /><p>{t.admin.error}</p>
      <button className="h-9 rounded-full border border-circle-hairline px-4 text-xs font-medium hover:bg-black/[0.04] dark:border-circle-dark-hairline dark:hover:bg-white/[0.06] cursor-pointer" onClick={retry}>{t.admin.retry}</button>
    </div>
  ) : (
    <div role="status" aria-label={t.common.loading} className={`grid gap-3 p-5 ${panel}`}>
      <div className="h-5 w-28 motion-safe:animate-pulse rounded bg-circle-wash dark:bg-circle-dark-wash" />
      <div className="h-12 motion-safe:animate-pulse rounded bg-circle-wash dark:bg-circle-dark-wash" />
      <div className="h-12 motion-safe:animate-pulse rounded bg-circle-wash dark:bg-circle-dark-wash" />
    </div>
  );
}

function UserStatus({ item }: { item: DirectoryUser }) {
  const t = useLanguageStore((state) => state.t);
  return <AdminBadge tone={item.suspendedAt ? 'danger' : item.isActivated ? 'active' : 'neutral'}>{item.suspendedAt ? t.admin.suspended : item.isActivated ? t.admin.active : t.admin.inactive}</AdminBadge>;
}

function CreateUserModal({ onClose, onCreated }: { onClose: () => void; onCreated: () => void }) {
  const { t } = useLanguageStore();
  const pathname = usePathname();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !busy) onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [busy, onClose]);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const fields = new FormData(event.currentTarget);
    setBusy(true);
    setError(false);
    try {
      await requestAdmin('users', {
        method: 'POST',
        body: JSON.stringify({
          email: String(fields.get('email') ?? '').trim(),
          displayName: String(fields.get('displayName') ?? '').trim(),
          password: String(fields.get('password') ?? ''),
          globalRole: String(fields.get('globalRole') ?? 'USER'),
          isActivated: fields.get('isActivated') === 'on',
          reason: String(fields.get('reason') ?? '').trim() || undefined,
        }),
      });
      onCreated();
    } catch (err) {
      if (!redirectExpired(err, pathname)) setError(true);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="create-user-title"
      onClick={(event) => { if (event.target === event.currentTarget && !busy) onClose(); }}
    >
      <div className={`w-full max-w-md p-5 sm:p-6 ${panel} shadow-xl`}>
        <div className="mb-4 flex items-center justify-between gap-2">
          <h2 id="create-user-title" className="text-base font-semibold">{t.admin.createUserTitle}</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label={t.common.close}
            className="grid h-8 w-8 place-items-center rounded-full border border-circle-hairline hover:bg-black/[0.04] dark:border-circle-dark-hairline dark:hover:bg-white/[0.06] cursor-pointer"
          >
            <X size={16} aria-hidden="true" />
          </button>
        </div>
        <form onSubmit={handleSubmit} className="grid gap-3.5 text-sm">
          <label className="grid gap-1 font-medium">
            {t.admin.email}
            <input name="email" type="email" required maxLength={254} className={control} placeholder="user@example.com" />
          </label>
          <label className="grid gap-1 font-medium">
            {t.admin.displayName}
            <input name="displayName" type="text" required maxLength={60} className={control} />
          </label>
          <label className="grid gap-1 font-medium">
            {t.admin.password}
            <input name="password" type="password" required minLength={8} maxLength={100} className={control} />
          </label>
          <label className="grid gap-1 font-medium">
            {t.admin.role}
            <select name="globalRole" defaultValue="USER" className={control}>
              <option value="USER">{t.admin.userRole}</option>
              <option value="ADMIN">{t.admin.adminRole}</option>
            </select>
          </label>
          <label className="flex items-center gap-2 text-sm font-medium cursor-pointer">
            <input name="isActivated" type="checkbox" defaultChecked className="h-4 w-4 accent-circle-sage" />
            {t.admin.activateImmediately}
          </label>
          <label className="grid gap-1 font-medium">
            {t.admin.auditReason}
            <input name="reason" type="text" maxLength={500} className={control} />
          </label>
          {error && <p role="alert" className="text-xs font-medium text-circle-danger dark:text-circle-dark-danger">{t.admin.userCreateError}</p>}
          <div className="mt-2 flex justify-end gap-2">
            <button type="button" disabled={busy} onClick={onClose} className="h-9 rounded-full border border-circle-hairline px-4 text-xs font-medium hover:bg-black/[0.04] dark:border-circle-dark-hairline dark:hover:bg-white/[0.06] cursor-pointer">
              {t.common.cancel}
            </button>
            <button type="submit" disabled={busy} className="h-9 rounded-full bg-circle-primary px-4 text-xs font-semibold text-circle-charcoal hover:bg-circle-sage hover:text-circle-charcoal disabled:opacity-50 cursor-pointer">
              {busy ? t.admin.creatingUser : t.admin.createUser}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

function DirectoryView({ section }: { section: 'users' | 'circles' }) {
  const { t, locale } = useLanguageStore();
  const queryClient = useQueryClient();
  const [search, setSearch] = useState('');
  const [query, setQuery] = useState('');
  const [roleFilter, setRoleFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [page, setPage] = useState(1);
  const [createOpen, setCreateOpen] = useState(false);
  const [createdBanner, setCreatedBanner] = useState(false);
  const params = new URLSearchParams({ search: query, page: String(page) });
  if (section === 'users') {
    if (roleFilter !== 'all') params.set('role', roleFilter);
    if (statusFilter !== 'all') params.set('status', statusFilter);
  } else if (statusFilter !== 'all') {
    params.set('status', statusFilter);
  }
  const state = useAdminData<Directory>(`${section}?${params}`, true);
  const dateFormat = useMemo(() => new Intl.DateTimeFormat(locale, { dateStyle: 'medium' }), [locale]);
  const numberFormat = useMemo(() => new Intl.NumberFormat(locale), [locale]);
  return <>
    {createdBanner && (
      <div role="status" className="mb-4 flex items-center justify-between gap-2 rounded-2xl border border-circle-primary/30 bg-circle-primary/10 px-4 py-2.5 text-sm font-medium text-circle-charcoal dark:text-circle-primary">
        <span>{t.admin.userCreated}</span>
        <button type="button" onClick={() => setCreatedBanner(false)} className="text-xs underline cursor-pointer">{t.common.close}</button>
      </div>
    )}
    {createOpen && (
      <CreateUserModal
        onClose={() => setCreateOpen(false)}
        onCreated={() => {
          setCreateOpen(false);
          setCreatedBanner(true);
          setPage(1);
          void queryClient.invalidateQueries({ queryKey: ['admin'] });
        }}
      />
    )}
    <AdminList<DirectoryUser | DirectoryCircle>
      items={state.data?.items ?? []} loading={state.isLoading} fetching={state.isFetching} error={state.isError && !state.data}
      onRetry={() => { void state.refetch(); }} page={page} hasNext={state.data?.hasNext ?? false} onPageChange={setPage}
      toolbar={<AdminFilterBar
        search={{
          value: search, placeholder: section === 'users' ? t.admin.searchUsers : t.admin.searchCircles,
          onChange: (value) => { setSearch(value); if (!value) { setQuery(''); setPage(1); } },
        }}
        onSubmit={(event) => { event.preventDefault(); setPage(1); setQuery(search.trim()); }}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={!state?.data?.items?.length}
              onClick={() => {
                const items = state?.data?.items ?? [];
                if (section === 'users') {
                  const rows = items.filter((item): item is DirectoryUser => 'email' in item);
                  exportAdminCsv(
                    `circle-users-p${page}.csv`,
                    ['ID', t.admin.displayName, t.admin.email, t.admin.role, t.admin.status, t.admin.createdAt],
                    rows.map((u) => [
                      u.id,
                      u.profile?.displayName ?? '',
                      u.email,
                      u.globalRole,
                      u.suspendedAt ? t.admin.suspended : u.isActivated ? t.admin.active : t.admin.inactive,
                      u.createdAt,
                    ]),
                  );
                } else {
                  const rows = items.filter((item): item is DirectoryCircle => !('email' in item));
                  exportAdminCsv(
                    `circle-groups-p${page}.csv`,
                    ['ID', t.admin.circleName, 'Handle', t.support.kind, t.admin.memberCount, t.admin.status, t.admin.createdAt],
                    rows.map((c) => [
                      c.id,
                      c.name,
                      c.handle,
                      c.isPrivate ? t.admin.privateCircle : t.admin.publicCircle,
                      c._count.members,
                      c.deletedAt ? t.admin.archived : t.admin.active,
                      c.createdAt,
                    ]),
                  );
                }
              }}
              className={adminButton}
            >
              <Download size={14} aria-hidden="true" />
              {t.admin.exportCsv}
            </button>
            {section === 'users' && (
              <button
                type="button"
                onClick={() => { setCreatedBanner(false); setCreateOpen(true); }}
                className="inline-flex h-9 items-center gap-1.5 rounded-full bg-circle-primary px-4 text-xs font-semibold text-circle-charcoal transition-colors hover:bg-circle-sage hover:text-circle-charcoal cursor-pointer"
              >
                <UserPlus size={14} aria-hidden="true" />
                {t.admin.createUser}
              </button>
            )}
          </div>
        }
      >
        {section === 'users' ? <>
          <AdminSelect
            label={t.admin.filterRole}
            value={roleFilter}
            onChange={(value) => { setRoleFilter(value); setPage(1); }}
            options={[
              { value: 'all', label: t.admin.all },
              { value: 'USER', label: t.admin.userRole },
              { value: 'ADMIN', label: t.admin.adminRole },
            ]}
          />
          <AdminSelect
            label={t.admin.filterStatus}
            value={statusFilter}
            onChange={(value) => { setStatusFilter(value); setPage(1); }}
            options={[
              { value: 'all', label: t.admin.all },
              { value: 'active', label: t.admin.active },
              { value: 'suspended', label: t.admin.suspended },
              { value: 'inactive', label: t.admin.inactive },
            ]}
          />
        </> : (
          <AdminSelect
            label={t.admin.filterStatus}
            value={statusFilter}
            onChange={(value) => { setStatusFilter(value); setPage(1); }}
            options={[
              { value: 'all', label: t.admin.all },
              { value: 'active', label: t.admin.active },
              { value: 'archived', label: t.admin.archived },
            ]}
          />
        )}
      </AdminFilterBar>}
      columns={[
        { key: 'name', label: section === 'users' ? t.admin.account : t.admin.circleName, primary: true, render: (item) => 'email' in item ? <Link className="block py-1 hover:underline focus-visible:outline-circle-primary" href={`/admin/users/${encodeURIComponent(item.id)}`}>
          <span className="block break-words font-semibold">{item.profile?.displayName || item.email}</span>
          {item.profile?.displayName && <span className="block break-all text-xs font-normal text-circle-slate dark:text-circle-dark-muted">{item.email}</span>}
        </Link> : <Link className="block py-1 hover:underline" href={`/admin/circles/${encodeURIComponent(item.id)}`}><p className="font-semibold">{item.name}</p><p className="text-xs font-normal text-circle-slate dark:text-circle-dark-muted">@{item.handle}</p></Link> },
        ...(section === 'users'
          ? [{ key: 'role', label: t.admin.role, render: (item: DirectoryUser | DirectoryCircle) => 'email' in item ? <AdminBadge tone={item.globalRole === 'ADMIN' ? 'active' : 'neutral'}>{item.globalRole === 'ADMIN' ? t.admin.adminRole : t.admin.userRole}</AdminBadge> : null }]
          : [{ key: 'visibility', label: t.support.kind, render: (item: DirectoryUser | DirectoryCircle) => !('email' in item) ? <AdminKindBadge>{item.isPrivate ? t.admin.privateCircle : t.admin.publicCircle}</AdminKindBadge> : null }]),
        { key: 'status', label: section === 'users' ? t.admin.status : t.admin.memberCount, render: (item) => 'email' in item ? <UserStatus item={item} /> : <span className="tabular-nums font-medium">{numberFormat.format(item._count.members)}</span> },
        ...(section === 'circles' ? [{ key: 'circleStatus', label: t.admin.status, render: (item: DirectoryUser | DirectoryCircle) => !('email' in item) ? <AdminBadge tone={item.deletedAt ? 'danger' : 'active'}>{item.deletedAt ? t.admin.archived : t.admin.active}</AdminBadge> : null }] : []),
        { key: 'createdAt', label: t.admin.createdAt, render: (item) => {
          const parsed = item.createdAt ? Date.parse(item.createdAt) : Number.NaN;
          return Number.isFinite(parsed)
            ? <time className="whitespace-nowrap text-xs text-circle-slate dark:text-circle-dark-muted" dateTime={item.createdAt}>{dateFormat.format(parsed)}</time>
            : <span className="text-xs text-circle-slate dark:text-circle-dark-muted">—</span>;
        } },
        { key: 'action', label: '', render: (item) => <Link className="inline-flex h-8 items-center rounded-full border border-circle-hairline px-3 text-xs font-medium hover:bg-black/[0.04] dark:border-circle-dark-hairline dark:hover:bg-white/[0.06]" href={'email' in item ? `/admin/users/${encodeURIComponent(item.id)}` : `/admin/circles/${encodeURIComponent(item.id)}`}>{'email' in item ? t.admin.details : t.admin.circleDetails}</Link> },
      ]}
    />
  </>;
}

export function AdminWorkspace({ section }: { section: 'dashboard' | 'users' | 'circles' }) {
  return section === 'dashboard' ? <AdminDashboard /> : <DirectoryView section={section} />;
}

export function AdminUserDetails({ id }: { id: string }) {
  const { t, locale } = useLanguageStore();
  const pathname = usePathname();
  const queryClient = useQueryClient();
  const [actionMode, setActionMode] = useState<'status' | 'role' | 'warn' | 'revoke' | null>(null);
  const [confirmText, setConfirmText] = useState('');
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string }>();
  const state = useAdminData<UserDetails>(`users/${encodeURIComponent(id)}`);
  const details = state.data;
  const dateFormat = useMemo(() => new Intl.DateTimeFormat(locale, { dateStyle: 'medium' }), [locale]);
  const dateTimeFormat = useMemo(() => new Intl.DateTimeFormat(locale, { dateStyle: 'short', timeStyle: 'short' }), [locale]);

  const isHeavyAction =
    actionMode === 'role' || (actionMode === 'status' && !details?.profile.suspendedAt);
  const keywordOk = !isHeavyAction || confirmText.trim().toUpperCase() === t.admin.confirmWord;

  function openAction(mode: 'status' | 'role' | 'warn' | 'revoke') {
    setActionMode(mode);
    setConfirmText('');
    setFeedback(undefined);
  }

  async function submitAction(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!details || !actionMode || !keywordOk) return;
    const fields = new FormData(event.currentTarget);
    const reason = String(fields.get('reason') ?? '').trim();
    if (!reason) return;
    setBusy(true);
    setFeedback(undefined);
    try {
      if (actionMode === 'status') {
        await requestAdmin(`users/${encodeURIComponent(id)}/status`, {
          method: 'PATCH',
          body: JSON.stringify({ suspended: !details.profile.suspendedAt, reason }),
        });
        setFeedback({ type: 'success', text: t.admin.statusChanged });
      } else if (actionMode === 'role') {
        const nextRole = details.profile.globalRole === 'ADMIN' ? 'USER' : 'ADMIN';
        await requestAdmin(`users/${encodeURIComponent(id)}/role`, {
          method: 'PATCH',
          body: JSON.stringify({ role: nextRole, reason }),
        });
        setFeedback({ type: 'success', text: t.admin.roleChanged });
      } else if (actionMode === 'warn') {
        await requestAdmin(`users/${encodeURIComponent(id)}/warn`, {
          method: 'POST',
          body: JSON.stringify({ reason }),
        });
        setFeedback({ type: 'success', text: t.admin.userWarned });
      } else if (actionMode === 'revoke') {
        await requestAdmin(`users/${encodeURIComponent(id)}/revoke-sessions`, {
          method: 'POST',
          body: JSON.stringify({ reason }),
        });
        setFeedback({ type: 'success', text: t.admin.sessionsRevoked });
      }
      setActionMode(null);
      setConfirmText('');
      await queryClient.invalidateQueries({ queryKey: ['admin'] });
    } catch (error) {
      if (!redirectExpired(error, pathname)) {
        setFeedback({
          type: 'error',
          text: actionMode === 'role' ? t.admin.roleChangeError : t.admin.statusError,
        });
      }
    } finally {
      setBusy(false);
    }
  }

  const createdTimestamp = details?.profile.createdAt ? Date.parse(details.profile.createdAt) : Number.NaN;

  return (
    <>
      {!details ? <LoadState error={state.isError} retry={() => { void state.refetch(); }} /> : <AdminDetailLayout
        backHref="/admin/users"
        backLabel={t.admin.users}
        eyebrow={details.profile.email}
        title={details.profile.profile?.displayName || details.profile.email}
        badges={<><AdminKindBadge>{details.profile.globalRole === 'ADMIN' ? t.admin.adminRole : t.admin.userRole}</AdminKindBadge><UserStatus item={details.profile} /></>}
        actions={!actionMode && (
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => openAction('warn')}
              className="inline-flex h-9 items-center gap-1.5 rounded-full border border-circle-hairline bg-circle-canvas/60 px-3.5 text-xs font-medium hover:bg-black/[0.04] dark:border-circle-dark-hairline dark:bg-circle-dark-canvas dark:hover:bg-white/[0.06] cursor-pointer"
            >
              <AlertTriangle size={14} aria-hidden="true" />
              {t.admin.warnUser}
            </button>
            <button
              type="button"
              onClick={() => openAction('revoke')}
              className="inline-flex h-9 items-center gap-1.5 rounded-full border border-circle-hairline bg-circle-canvas/60 px-3.5 text-xs font-medium hover:bg-black/[0.04] dark:border-circle-dark-hairline dark:bg-circle-dark-canvas dark:hover:bg-white/[0.06] cursor-pointer"
            >
              <KeyRound size={14} aria-hidden="true" />
              {t.admin.revokeSessions}
            </button>
            <button
              type="button"
              onClick={() => openAction('role')}
              className="inline-flex h-9 items-center gap-1.5 rounded-full border border-circle-hairline bg-circle-canvas/60 px-3.5 text-xs font-medium hover:bg-black/[0.04] dark:border-circle-dark-hairline dark:bg-circle-dark-canvas dark:hover:bg-white/[0.06] cursor-pointer"
            >
              <ShieldCheck size={14} aria-hidden="true" />
              {details.profile.globalRole === 'ADMIN' ? t.admin.demoteToUser : t.admin.promoteToAdmin}
            </button>
            <button
              type="button"
              className={`h-9 rounded-full px-4 text-xs font-semibold transition-colors cursor-pointer ${
                details.profile.suspendedAt
                  ? 'bg-circle-primary hover:bg-circle-sage text-circle-charcoal hover:text-circle-charcoal'
                  : 'border border-circle-danger/30 bg-circle-danger/10 text-circle-danger hover:bg-circle-danger/20 dark:text-circle-dark-danger'
              }`}
              onClick={() => openAction('status')}
            >
              {details.profile.suspendedAt ? t.admin.restore : t.admin.suspend}
            </button>
          </div>
        )}
      >
        {feedback?.type === 'success' && (
          <p className="mt-3 rounded-xl border border-circle-primary/30 bg-circle-primary/10 px-4 py-2.5 text-sm font-medium" role="status">
            {feedback.text}
          </p>
        )}
        {actionMode && <form onSubmit={submitAction} className={`mt-4 grid gap-3 p-4 sm:p-6 ${panel}`}>
          <h2 className="font-semibold">
            {actionMode === 'status'
              ? (details.profile.suspendedAt ? t.admin.restore : t.admin.suspend)
              : actionMode === 'role'
                ? (details.profile.globalRole === 'ADMIN' ? t.admin.demoteToUser : t.admin.promoteToAdmin)
                : actionMode === 'warn'
                  ? t.admin.warnUser
                  : t.admin.revokeSessions}
          </h2>
          {actionMode === 'status' && !details.profile.suspendedAt && (
            <p className="text-sm text-circle-slate dark:text-circle-dark-muted">{t.admin.suspendEffect}</p>
          )}
          {actionMode === 'status' && !details.profile.suspendedAt && !!details.ownedCirclesCount && (
            <p className="rounded-xl border border-circle-warning/30 bg-circle-warning/10 px-3.5 py-2 text-xs font-medium text-circle-warning dark:text-circle-dark-warning">
              {t.admin.ownerSuspendWarning.replace('{count}', String(details.ownedCirclesCount))}
            </p>
          )}
          <label className="grid gap-1 text-sm">
            {actionMode === 'warn' ? t.admin.warnReason : actionMode === 'revoke' ? t.admin.revokeReason : t.admin.statusReason}
            <textarea name="reason" required maxLength={500} className={`py-2 ${control}`} />
          </label>
          {isHeavyAction && (
            <label className="grid gap-1 text-sm">
              {t.admin.confirmKeywordLabel.replace('{word}', t.admin.confirmWord)}
              <input
                type="text"
                value={confirmText}
                onChange={(event) => setConfirmText(event.target.value)}
                placeholder={t.admin.confirmWord}
                required
                className={control}
              />
            </label>
          )}
          {feedback?.type === 'error' && <p role="alert" className="text-sm text-circle-danger dark:text-circle-dark-danger">{feedback.text}</p>}
          <div className="flex flex-wrap justify-end gap-2">
            <button type="button" disabled={busy} className="h-9 rounded-full border border-circle-hairline px-4 text-xs font-medium hover:bg-black/[0.04] dark:border-circle-dark-hairline dark:hover:bg-white/[0.06] cursor-pointer" onClick={() => setActionMode(null)}>{t.common.cancel}</button>
            <button type="submit" disabled={busy || !keywordOk} className="h-9 rounded-full bg-circle-primary hover:bg-circle-sage px-4 text-xs font-semibold text-circle-charcoal hover:text-circle-charcoal disabled:opacity-50 cursor-pointer">{t.common.confirm}</button>
          </div>
        </form>}
        <div className="mt-5 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {[
            { label: t.admin.circles, value: details.memberships.length },
            { label: t.admin.reports, value: details.reports, href: '/admin/moderation' },
            { label: t.admin.supportCasesLabel, value: details.supportCases, href: '/admin/support' },
            {
              label: t.admin.createdAt,
              value: Number.isFinite(createdTimestamp)
                ? dateFormat.format(createdTimestamp)
                : '—',
            },
          ].map((metric) => <AdminMetricCard key={metric.label} label={metric.label} value={metric.value} href={metric.href} />)}
        </div>
        <div className="mt-5 grid gap-5 xl:grid-cols-2">
          <AdminSurface className="p-4 sm:p-5">
            <h2 className="mb-3 flex items-center gap-2 font-semibold"><Network size={16} aria-hidden="true" />{t.admin.circles}</h2>
            {details.memberships.length ? (
              <ul className="divide-y divide-circle-hairline text-sm dark:divide-circle-dark-hairline">
                {details.memberships.map(({ circle }) => (
                  <li key={circle.id} className="py-2.5 flex items-center justify-between gap-2">
                    <Link href={`/admin/circles/${encodeURIComponent(circle.id)}`} className="font-medium hover:underline break-words">
                      {circle.name}
                    </Link>
                    <Link href={`/admin/circles/${encodeURIComponent(circle.id)}`} className="text-xs text-circle-slate dark:text-circle-dark-muted hover:underline shrink-0">
                      {t.admin.circleDetails}
                    </Link>
                  </li>
                ))}
              </ul>
            ) : <p className="text-sm text-circle-slate dark:text-circle-dark-muted">{t.admin.empty}</p>}
          </AdminSurface>
          <AdminSurface className="p-4 sm:p-5">
            <h2 className="mb-3 flex items-center gap-2 font-semibold"><ShieldCheck size={16} aria-hidden="true" />{t.admin.history}</h2>
            {details.history.length ? <ul className="divide-y divide-circle-hairline text-sm dark:divide-circle-dark-hairline">{details.history.map((entry) => {
              const entryTs = entry.createdAt ? Date.parse(entry.createdAt) : Number.NaN;
              return <li key={entry.id} className="py-3"><p className="font-medium">{entry.suspended ? t.admin.suspended : t.admin.accountRestored}</p><p className="break-words">{entry.reason}</p><p className="mt-1 break-all text-xs text-circle-slate dark:text-circle-dark-muted">{Number.isFinite(entryTs) ? dateTimeFormat.format(entryTs) : '—'} · {entry.actorId}</p></li>;
            })}</ul> : <p className="text-sm text-circle-slate dark:text-circle-dark-muted">{t.admin.empty}</p>}
          </AdminSurface>
        </div>
      </AdminDetailLayout>}
    </>
  );
}

export function AdminCircleDetails({ id }: { id: string }) {
  const { t, locale } = useLanguageStore();
  const pathname = usePathname();
  const queryClient = useQueryClient();
  const [confirming, setConfirming] = useState(false);
  const [reason, setReason] = useState('');
  const [confirmText, setConfirmText] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);
  const [successBanner, setSuccessBanner] = useState(false);
  const state = useAdminData<{id:string;name:string;handle:string;deletedAt:string|null;createdAt:string;updatedAt:string;isPrivate:boolean;moderationCases:number;members:{role:string;joinedAt:string;user:{id:string;email:string;profile:{displayName:string}|null}}[]}>(`circles/${encodeURIComponent(id)}`);
  const circle = state.data;
  const dateFormat = useMemo(() => new Intl.DateTimeFormat(locale, { dateStyle: 'medium' }), [locale]);
  const keywordOk = Boolean(circle?.deletedAt) || confirmText.trim().toUpperCase() === t.admin.confirmWord;
  async function setArchived(archived:boolean) {
    if (!keywordOk) return;
    setBusy(true);setError(false);setSuccessBanner(false);
    try { await requestAdmin(`circles/${encodeURIComponent(id)}/status`,{method:'PATCH',body:JSON.stringify({archived,reason})});setConfirming(false);setReason('');setConfirmText('');setSuccessBanner(true);await queryClient.invalidateQueries({ queryKey: ['admin'] }); }
    catch(e){if(!redirectExpired(e,pathname))setError(true)}finally{setBusy(false)}
  }
  const circleCreated = circle?.createdAt ? Date.parse(circle.createdAt) : Number.NaN;
  return !circle ? <LoadState error={state.isError} retry={()=>{ void state.refetch(); }}/> : <AdminDetailLayout backHref="/admin/circles" backLabel={t.admin.circles} eyebrow={`@${circle.handle}`} title={circle.name} badges={<><AdminKindBadge>{circle.isPrivate?t.admin.privateCircle:t.admin.publicCircle}</AdminKindBadge><AdminBadge tone={circle.deletedAt?'danger':'active'}>{circle.deletedAt?t.admin.archived:t.admin.active}</AdminBadge></>} actions={<button type="button" className={`h-9 rounded-full px-4 text-xs font-semibold transition-colors cursor-pointer ${circle.deletedAt ? 'bg-circle-primary hover:bg-circle-sage text-circle-charcoal hover:text-circle-charcoal' : 'border border-circle-danger/30 bg-circle-danger/10 text-circle-danger hover:bg-circle-danger/20 dark:text-circle-dark-danger'}`} onClick={()=>{setConfirming(!confirming);setReason('');setConfirmText('');setSuccessBanner(false)}}>{circle.deletedAt?t.admin.restoreCircle:t.admin.archiveCircle}</button>}>

    {successBanner && (
      <p className="mt-3 rounded-xl border border-circle-primary/30 bg-circle-primary/10 px-4 py-2.5 text-sm font-medium text-circle-charcoal dark:text-circle-primary" role="status">
        {t.admin.statusChanged}
      </p>
    )}
    <div className="mt-5 grid gap-4 sm:grid-cols-3">
      <AdminMetricCard label={t.admin.memberCount} value={circle.members.length}/>
      <AdminMetricCard label={t.admin.circleModerationCases} value={circle.moderationCases} href="/admin/moderation"/>
      <AdminMetricCard label={t.admin.createdAt} value={Number.isFinite(circleCreated) ? dateFormat.format(circleCreated) : '—'}/>
    </div>
    {confirming&&<AdminSurface className="mt-5 p-5"><form className="grid gap-3" onSubmit={e=>{e.preventDefault();void setArchived(!circle.deletedAt)}}><label className="grid gap-2 text-sm">{t.admin.statusReason}<textarea required maxLength={500} value={reason} onChange={e=>setReason(e.target.value)} className={`py-2 ${control}`}/></label>{!circle.deletedAt&&<label className="grid gap-2 text-sm">{t.admin.confirmKeywordLabel.replace('{word}', t.admin.confirmWord)}<input type="text" required value={confirmText} onChange={e=>setConfirmText(e.target.value)} placeholder={t.admin.confirmWord} className={control}/></label>}{error&&<p role="alert" className="text-sm text-circle-danger dark:text-circle-dark-danger">{t.admin.statusError}</p>}<div className="flex justify-end gap-2"><button type="button" className="h-9 rounded-full border border-circle-hairline px-4 text-xs font-medium hover:bg-black/[0.04] dark:border-circle-dark-hairline dark:hover:bg-white/[0.06] cursor-pointer" onClick={()=>setConfirming(false)}>{t.common.cancel}</button><button type="submit" className="h-9 rounded-full bg-circle-primary hover:bg-circle-sage px-4 text-xs font-semibold text-circle-charcoal hover:text-circle-charcoal disabled:opacity-50 cursor-pointer" disabled={busy||!reason.trim()||!keywordOk}>{t.common.confirm}</button></div></form></AdminSurface>}
    <AdminSurface className="mt-5 overflow-hidden"><header className="border-b border-circle-hairline p-5 font-semibold dark:border-circle-dark-hairline">{t.admin.circleMembers}</header>{circle.members.length ? <ul className="divide-y divide-circle-hairline dark:divide-circle-dark-hairline">{circle.members.map(m=><li key={m.user.id} className="flex flex-wrap items-center justify-between gap-3 p-4"><div className="min-w-0"><Link className="font-medium hover:underline break-words" href={`/admin/users/${encodeURIComponent(m.user.id)}`}>{m.user.profile?.displayName||m.user.email}</Link><p className="text-xs text-circle-slate dark:text-circle-dark-muted break-all">{m.user.email}</p></div><AdminBadge>{m.role}</AdminBadge></li>)}</ul> : <p className="p-5 text-sm text-circle-slate dark:text-circle-dark-muted">{t.admin.empty}</p>}</AdminSurface>
  </AdminDetailLayout>;
}
