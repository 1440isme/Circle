'use client';

import Link from 'next/link';
import { AdminBadge, AdminDetailLayout, AdminFilterBar, AdminKindBadge, AdminList, AdminMetricCard, AdminSurface } from './AdminList';
import { AdminDashboard } from './AdminDashboard';

import { usePathname } from 'next/navigation';
import { CircleAlert, Network, ShieldCheck } from 'lucide-react';
import { type FormEvent, useEffect, useState } from 'react';
import { useLanguageStore } from '../../stores/language.store';

type DirectoryUser = { id: string; createdAt: string; email: string; globalRole: string; isActivated: boolean; suspendedAt: string | null; profile: { displayName: string; handle: string | null } | null };
type DirectoryCircle = { id: string; name: string; handle: string; isPrivate: boolean; deletedAt: string | null; createdAt: string; _count: { members: number } };
type Directory = { items: (DirectoryUser | DirectoryCircle)[]; hasNext: boolean };
type UserDetails = {
  profile: DirectoryUser & { createdAt: string };
  memberships: { circle: { id: string; name: string } }[];
  history: { id: string; actorId: string; suspended: boolean; reason: string; createdAt: string }[]; reports: number; supportCases: number;
};

const panel = 'rounded-xl border border-circle-hairline bg-circle-surface dark:border-circle-dark-hairline dark:bg-circle-dark-surface';
const control = 'min-h-11 rounded-lg border border-circle-hairline bg-circle-canvas px-3 text-sm font-medium hover:bg-circle-wash focus-visible:outline-circle-primary disabled:opacity-50 dark:border-circle-dark-hairline dark:bg-circle-dark-canvas dark:hover:bg-circle-dark-wash';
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

function useAdminData<T>(path: string, revision: number) {
  const pathname = usePathname();
  const [state, setState] = useState<{ path: string; data?: T; error?: true }>();
  useEffect(() => {
    const controller = new AbortController();
    requestAdmin<T>(path, { signal: controller.signal })
      .then((data) => { if (!controller.signal.aborted) setState({ path, data }); })
      .catch((error: unknown) => {
        if (!controller.signal.aborted && !redirectExpired(error, pathname)) setState({ path, error: true });
      });
    return () => controller.abort();
  }, [path, pathname, revision]);
  return state?.path === path ? state : undefined;
}

function LoadState({ error, retry }: { error?: boolean; retry: () => void }) {
  const t = useLanguageStore((state) => state.t);
  return error ? (
    <div role="alert" className={`flex flex-wrap items-center gap-3 p-5 ${panel}`}>
      <CircleAlert size={18} aria-hidden="true" /><p>{t.admin.error}</p>
      <button className={control} onClick={retry}>{t.admin.retry}</button>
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

function DirectoryView({ section }: { section: 'users' | 'circles' }) {
  const { t, locale } = useLanguageStore();
  const [search, setSearch] = useState('');
  const [query, setQuery] = useState('');
  const [page, setPage] = useState(1);
  const [revision, setRevision] = useState(0);
  const state = useAdminData<Directory>(`${section}?${new URLSearchParams({ search: query, page: String(page) })}`, revision);
  return <AdminList<DirectoryUser | DirectoryCircle>
    items={state?.data?.items ?? []} loading={!state?.data && !state?.error} error={state?.error}
    onRetry={() => setRevision(revision + 1)} page={page} hasNext={state?.data?.hasNext ?? false} onPageChange={setPage}
    toolbar={<AdminFilterBar search={{
      value: search, placeholder: section === 'users' ? t.admin.searchUsers : t.admin.searchCircles,
      onChange: (value) => { setSearch(value); if (!value) { setQuery(''); setPage(1); } },
    }} onSubmit={(event) => { event.preventDefault(); setPage(1); setQuery(search.trim()); }} />}
    columns={[
      { key: 'name', label: section === 'users' ? t.admin.account : t.admin.circleName, primary: true, render: (item) => 'email' in item ? <Link className="block min-h-11 rounded-sm py-1 hover:underline focus-visible:outline-circle-primary" href={`/admin/users/${encodeURIComponent(item.id)}`}>
        <span className="block break-words">{item.profile?.displayName || item.email}</span>
        {item.profile?.displayName && <span className="block break-all text-xs font-normal text-circle-slate dark:text-circle-dark-muted">{item.email}</span>}
      </Link> : <Link className="block min-h-11 py-1 hover:underline" href={`/admin/circles/${encodeURIComponent(item.id)}`}><p>{item.name}</p><p className="text-xs font-normal text-circle-slate dark:text-circle-dark-muted">@{item.handle}</p></Link> },
      ...(section === 'users' ? [{ key: 'role', label: t.admin.role, render: (item: DirectoryUser | DirectoryCircle) => 'email' in item ? item.globalRole === 'ADMIN' ? t.admin.adminRole : t.admin.userRole : null }] : []),
      { key: 'status', label: section === 'users' ? t.admin.status : t.admin.memberCount, render: (item) => 'email' in item ? <UserStatus item={item} /> : <span className="tabular-nums">{new Intl.NumberFormat(locale).format(item._count.members)}</span> },
    ]}
  />;
}

export function AdminWorkspace({ section }: { section: 'dashboard' | 'users' | 'circles' }) {
  return section === 'dashboard' ? <AdminDashboard /> : <DirectoryView section={section} />;
}

export function AdminUserDetails({ id }: { id: string }) {
  const { t, locale } = useLanguageStore();
  const pathname = usePathname();
  const [revision, setRevision] = useState(0);
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<'success' | 'error'>();
  const state = useAdminData<UserDetails>(`users/${encodeURIComponent(id)}`, revision);
  const details = state?.data;

  async function updateStatus(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!details) return;
    const fields = new FormData(event.currentTarget);
    setBusy(true);
    try {
      await requestAdmin(`users/${encodeURIComponent(id)}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ suspended: !details.profile.suspendedAt, reason: fields.get('reason') }),
      });
      setFeedback('success');
      setConfirming(false);
      setRevision(revision + 1);
    } catch (error) {
      if (!redirectExpired(error, pathname)) setFeedback('error');
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      {!details ? <LoadState error={state?.error} retry={() => setRevision(revision + 1)} /> : <AdminDetailLayout backHref="/admin/users" backLabel={t.admin.users} eyebrow={details.profile.email} title={details.profile.profile?.displayName || details.profile.email} badges={<UserStatus item={details.profile} />} actions={!confirming && (
        <button className={control} onClick={() => { setConfirming(true); setFeedback(undefined); }}>
          {details.profile.suspendedAt ? t.admin.restore : t.admin.suspend}
        </button>
      )}>
        {feedback === 'success' && <p className="mt-3 text-sm" role="status">{t.admin.statusChanged}</p>}
        {confirming && <form onSubmit={updateStatus} className={`mt-4 grid gap-3 p-4 sm:p-6 ${panel}`}>
          <h2 className="font-semibold">{details.profile.suspendedAt ? t.admin.restore : t.admin.suspend}</h2>
          {!details.profile.suspendedAt && <p className="text-sm">{t.admin.suspendEffect}</p>}
          <label className="grid gap-1 text-sm">{t.admin.statusReason}<textarea name="reason" required maxLength={500} className={`py-2 ${control}`} /></label>
          {feedback === 'error' && <p role="alert" className="text-sm text-circle-coral">{t.admin.statusError}</p>}
          <div className="flex flex-wrap gap-2">
            <button type="button" disabled={busy} className={control} onClick={() => setConfirming(false)}>{t.common.cancel}</button>
            <button disabled={busy} className={control}>{t.common.confirm}</button>
          </div>
        </form>}
        <div className="mt-5 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {[{label:t.admin.circles,value:details.memberships.length},{label:t.admin.reports,value:details.reports},{label:t.admin.supportCasesLabel,value:details.supportCases},{label:t.admin.createdAt,value:new Intl.DateTimeFormat(locale,{dateStyle:'medium'}).format(new Date(details.profile.createdAt))}].map((metric)=><AdminMetricCard key={metric.label} label={metric.label} value={metric.value} />)}
        </div>
        <div className="mt-5 grid gap-5 xl:grid-cols-2">
          <AdminSurface className="p-4 sm:p-5">
            <h2 className="mb-3 flex items-center gap-2 font-semibold"><Network size={16} aria-hidden="true" />{t.admin.circles}</h2>
            {details.memberships.length ? <ul className="space-y-2 text-sm">{details.memberships.map(({ circle }) => <li key={circle.id} className="break-words">{circle.name}</li>)}</ul> : <p className="text-sm text-circle-slate dark:text-circle-dark-muted">{t.admin.empty}</p>}
          </AdminSurface>
          <AdminSurface className="p-4 sm:p-5">
            <h2 className="mb-3 flex items-center gap-2 font-semibold"><ShieldCheck size={16} aria-hidden="true" />{t.admin.history}</h2>
            {details.history.length ? <ul className="divide-y divide-circle-hairline text-sm dark:divide-circle-dark-hairline">{details.history.map((entry) =>
              <li key={entry.id} className="py-3"><p className="font-medium">{entry.suspended ? t.admin.suspended : t.admin.accountRestored}</p><p className="break-words">{entry.reason}</p><p className="mt-1 break-all text-xs text-circle-slate dark:text-circle-dark-muted">{new Intl.DateTimeFormat(locale, { dateStyle: 'short', timeStyle: 'short' }).format(new Date(entry.createdAt))} · {entry.actorId}</p></li>
            )}</ul> : <p className="text-sm text-circle-slate dark:text-circle-dark-muted">{t.admin.empty}</p>}
          </AdminSurface>
        </div>
      </AdminDetailLayout>}
    </>
  );
}

export function AdminCircleDetails({ id }: { id: string }) {
  const { t, locale } = useLanguageStore();
  const pathname = usePathname();
  const [revision, setRevision] = useState(0);
  const [confirming, setConfirming] = useState(false);
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);
  const state = useAdminData<{id:string;name:string;handle:string;deletedAt:string|null;createdAt:string;updatedAt:string;isPrivate:boolean;moderationCases:number;members:{role:string;joinedAt:string;user:{id:string;email:string;profile:{displayName:string}|null}}[]}>(`circles/${encodeURIComponent(id)}`, revision);
  const circle = state?.data;
  async function setArchived(archived:boolean) {
    setBusy(true);setError(false);
    try { await requestAdmin(`circles/${encodeURIComponent(id)}/status`,{method:'PATCH',body:JSON.stringify({archived,reason})});setConfirming(false);setReason('');setRevision(revision+1); }
    catch(e){if(!redirectExpired(e,pathname))setError(true)}finally{setBusy(false)}
  }
  return !circle ? <LoadState error={state?.error} retry={()=>setRevision(revision+1)}/> : <AdminDetailLayout backHref="/admin/circles" backLabel={t.admin.circles} eyebrow={`@${circle.handle}`} title={circle.name} badges={<><AdminKindBadge>{circle.isPrivate?t.admin.privateCircle:t.admin.publicCircle}</AdminKindBadge><AdminBadge tone={circle.deletedAt?'danger':'active'}>{circle.deletedAt?t.admin.archived:t.admin.active}</AdminBadge></>} actions={<button className={control} onClick={()=>{setConfirming(!confirming);setReason('')}}>{circle.deletedAt?t.admin.restoreCircle:t.admin.archiveCircle}</button>}>

    <div className="mt-5 grid gap-4 sm:grid-cols-2"><AdminMetricCard label={t.admin.memberCount} value={circle.members.length}/><AdminMetricCard label={t.admin.circleModerationCases} value={circle.moderationCases}/></div>
    {confirming&&<AdminSurface className="mt-5 p-5"><form className="grid gap-3" onSubmit={e=>{e.preventDefault();void setArchived(!circle.deletedAt)}}><label className="grid gap-2 text-sm">{t.admin.statusReason}<textarea required maxLength={500} value={reason} onChange={e=>setReason(e.target.value)} className={control}/></label>{error&&<p role="alert">{t.admin.statusError}</p>}<div className="flex gap-2"><button type="button" className={control} onClick={()=>setConfirming(false)}>{t.common.cancel}</button><button className={control} disabled={busy||!reason.trim()}>{t.common.confirm}</button></div></form></AdminSurface>}
    <AdminSurface className="mt-5 overflow-hidden"><header className="border-b border-circle-hairline p-5 font-semibold dark:border-circle-dark-hairline">{t.admin.circleMembers}</header><ul className="divide-y divide-circle-hairline dark:divide-circle-dark-hairline">{circle.members.map(m=><li key={m.user.id} className="flex flex-wrap items-center justify-between gap-3 p-4"><div><Link className="font-medium hover:underline" href={`/admin/users/${encodeURIComponent(m.user.id)}`}>{m.user.profile?.displayName||m.user.email}</Link><p className="text-xs text-circle-slate">{m.user.email}</p></div><AdminBadge>{m.role}</AdminBadge></li>)}</ul></AdminSurface>
  </AdminDetailLayout>;
}
