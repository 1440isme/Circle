'use client';

import Link from 'next/link';
import { AdminBadge, AdminDetailLayout, AdminFilterBar, AdminList, AdminSelect, AdminSurface, adminButton } from '../admin/AdminList';
import { useMemo, useState } from 'react';
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { ModerationKind, ModerationReason, ModerationStatus, ModerationSummary, ReportEvidence } from '@circle/types';
import { useLanguageStore } from '../../stores/language.store';
import { EvidenceText } from './ReportDialog';

type Decision = 'CLAIM' | 'REQUEST' | 'DISMISS' | 'WARN' | 'REMOVE' | 'SUSPEND' | 'HOLD' | 'RELEASE';
type Details = ModerationSummary & {
  circleId: string;
  circleName: string | null;
  subjectUserId: string | null;
  assigneeId: string | null;
  evidenceExpiresAt: string | null;
  reports: { id: string; reason: string; evidence: { snapshot?: ReportEvidence; context?: ReportEvidence[]; note?: string; supplements?: string[] } | null }[];
  audit: { id: string; actorId: string; reason: string | null; action: Decision; createdAt: string }[];
};
const statuses: ModerationStatus[] = ['OPEN','REVIEWING','NEEDS_EVIDENCE','RESOLVED','DISMISSED'];
const button = 'min-h-9 rounded-full border border-circle-hairline bg-circle-canvas/60 px-4 text-[13px] hover:bg-black/[0.04] focus-visible:outline-circle-primary disabled:opacity-50 dark:border-circle-dark-hairline dark:bg-circle-dark-canvas dark:hover:bg-white/[0.06] cursor-pointer';
const field = 'min-h-10 rounded-xl border border-circle-hairline bg-circle-canvas/60 px-3 text-[13px] outline-none focus-visible:ring-2 focus-visible:ring-circle-primary/40 disabled:opacity-50 dark:border-circle-dark-hairline dark:bg-circle-dark-canvas';
const panel = 'space-y-3 rounded-2xl border border-circle-hairline bg-circle-canvas/30 p-4 dark:border-circle-dark-hairline dark:bg-circle-dark-canvas/50';

async function request<T>(route: string, options: RequestInit = {}) {
  const response = await fetch(`/api/admin/moderation${route}`, { ...options, cache: 'no-store', headers: { 'Content-Type': 'application/json' } });
  if ([401, 403].includes(response.status)) window.location.replace('/login?redirect=%2Fadmin%2Fmoderation');
  if (!response.ok) throw new Error();
  return response.json() as Promise<T>;
}

export function ModerationQueue({ caseId = '', showAllStatuses = false }: { caseId?: string; showAllStatuses?: boolean }) {
  const { t, locale } = useLanguageStore();
  const labels = t.moderation;
  const client = useQueryClient();
  const [status, setStatus] = useState<ModerationStatus | 'ACTIVE' | 'CLOSED' | ''>(showAllStatuses ? '' : 'ACTIVE');
  const [kind, setKind] = useState<ModerationKind | ''>('');
  const [page, setPage] = useState(1);
  const id = caseId;
  const [decision, setDecision] = useState<Decision>('DISMISS');
  const [reason, setReason] = useState('');
  const filters = new URLSearchParams({ page: String(page), ...(status && { status }), ...(kind && { kind }) });
  const list = useQuery({
    queryKey: ['moderation', 'list', filters.toString()],
    queryFn: () => request<{ items: ModerationSummary[]; hasNext: boolean }>(`?${filters}`),
    placeholderData: keepPreviousData,
    staleTime: 20_000,
    enabled: !id,
  });
  const detail = useQuery({
    queryKey: ['moderation', 'case', id],
    queryFn: () => request<Details>(`/${encodeURIComponent(id)}`),
    staleTime: 20_000,
    enabled: Boolean(id),
  });
  const mutate = useMutation({
    mutationFn: (action: Decision) => request(`/${encodeURIComponent(id)}/decisions`, {
      method: 'POST', body: JSON.stringify({ action, reason: action === 'CLAIM' ? '' : reason }),
    }),
    onSuccess: async () => {
      setReason('');
      await Promise.all([
        client.invalidateQueries({ queryKey: ['moderation'] }),
        client.invalidateQueries({ queryKey: ['admin', 'metrics'] }),
      ]);
    },
  });
  const clock = useMemo(() => new Intl.DateTimeFormat(locale, { dateStyle: 'short', timeStyle: 'short' }), [locale]);
  const date = (value: string) => {
    const parsed = Date.parse(value);
    return Number.isFinite(parsed) ? clock.format(parsed) : '—';
  };
  const item = detail.data;

  const sidebar = item && !detail.isError && (
    <AdminSurface className="space-y-4 p-5">
      <h3 className="text-sm font-semibold">{t.admin.moderationDetails}</h3>
      <div className="grid gap-3 text-sm break-words text-circle-slate dark:text-circle-dark-muted"><span>{t.admin.circleName}: {item.circleName ? <Link className="underline" href={`/admin/circles/${encodeURIComponent(item.circleId)}`}>{item.circleName}</Link> : '—'}</span><span>{t.moderation.count}: {item._count?.reports ?? item.reports.length}</span></div>
        {!item.assigneeId && <button className={adminButton} disabled={mutate.isPending} onClick={() => mutate.mutate('CLAIM')}>{labels.CLAIM}</button>}
        {item.assigneeId && !['RESOLVED','DISMISSED'].includes(item.status) && <>
          <form className="grid max-w-xl gap-2" onSubmit={(event) => { event.preventDefault(); mutate.mutate(decision); }}>
            <select className={field} aria-label={labels.title} value={decision} onChange={(event) => setDecision(event.target.value as Decision)}>
              <option value="DISMISS">{labels.DISMISS}</option><option value="REQUEST">{labels.REQUEST}</option>
              {item.subjectUserId && <><option value="WARN">{labels.WARN}</option><option value="SUSPEND">{labels.SUSPEND}</option></>}
              {['MESSAGE','MOMENT'].includes(item.kind) && <option value="REMOVE">{labels.REMOVE}</option>}
            </select>
            <label className="grid gap-1 text-xs font-medium">{labels.reason}<textarea className={`${field} py-2`} value={reason} required maxLength={decision === 'SUSPEND' ? 400 : 1000} onChange={(event) => setReason(event.target.value)} /></label>
            <button type="submit" className="h-10 rounded-full bg-circle-primary hover:bg-circle-sage px-4 text-[13px] font-semibold text-circle-charcoal hover:text-circle-charcoal disabled:opacity-50 transition-colors cursor-pointer" disabled={mutate.isPending || !reason.trim()}>{t.common.confirm}</button>
          </form>
          {item.subjectUserId && <Link href={`/admin/users/${encodeURIComponent(item.subjectUserId)}`} className="inline-block py-2 text-sm underline">{labels.lockAccount}</Link>}
        </>}
        {['RESOLVED','DISMISSED'].includes(item.status) && (!item.evidenceExpiresAt || Date.parse(item.evidenceExpiresAt) > Date.now()) && (
          <form className="grid max-w-xl gap-2" onSubmit={(event) => { event.preventDefault(); mutate.mutate(item.evidenceExpiresAt ? 'HOLD' : 'RELEASE'); }}>
            <label className="grid gap-1 text-xs font-medium">{labels.reason}<textarea className={`${field} py-2`} value={reason} required maxLength={1000} onChange={(event) => setReason(event.target.value)} /></label>
            <button type="submit" className={adminButton} disabled={mutate.isPending || !reason.trim()}>{item.evidenceExpiresAt ? labels.HOLD : labels.RELEASE}</button>
          </form>
        )}
        {mutate.isError && <p role="alert" className="text-xs font-medium text-circle-danger dark:text-circle-dark-danger">{labels.error}</p>}
    </AdminSurface>
  );

  return <section className="space-y-4">
    {!id ? <AdminList<ModerationSummary>
      items={list.data?.items ?? []} loading={list.isLoading} fetching={list.isFetching} error={list.isError && !list.data} onRetry={() => { void list.refetch(); }}
      page={page} hasNext={list.data?.hasNext ?? false} onPageChange={setPage}
      toolbar={<AdminFilterBar actions={<span className="text-xs text-circle-slate dark:text-circle-dark-muted">{t.moderation.closedCases} {list.data?.items.filter(item=>item.closedAt).length ?? 0}</span>}>
        <AdminSelect label={t.admin.status} value={status} onChange={(value) => { setPage(1); setStatus(value as typeof status); }} options={[
          { value: 'ACTIVE', label: t.support.OPEN }, { value: 'CLOSED', label: labels.closedCases }, { value: '', label: t.support.all },
          ...statuses.map((value) => ({ value, label: labels[value] })),
        ]} />
        <AdminSelect label={t.support.kind} value={kind} onChange={(value) => { setPage(1); setKind(value as typeof kind); }} options={[
          { value: '', label: t.support.all }, ...(['MESSAGE','MOMENT','USER','CIRCLE'] as const).map((value) => ({ value, label: labels[value] })),
        ]} />
      </AdminFilterBar>}
      columns={[
        { key: 'kind', label: t.support.kind, primary: true, render: (entry) => <div className="flex flex-wrap items-center gap-2">
          <Link className="py-2 font-medium hover:underline" href={`/admin/moderation/${encodeURIComponent(entry.id)}`}>{labels[entry.kind]}</Link>
          {entry.id.startsWith('demo-moderation-') && <AdminBadge>[Demo]</AdminBadge>}
          {entry.urgent && <AdminBadge tone="danger">{labels.urgent}</AdminBadge>}
        </div> },
        { key: 'status', label: t.admin.status, render: (entry) => <AdminBadge tone={entry.status === 'OPEN' ? 'active' : 'neutral'}>{labels[entry.status]}</AdminBadge> },
        { key: 'count', label: labels.count, render: (entry) => <span className="tabular-nums">{entry._count?.reports}</span> },
        { key: 'created', label: t.admin.createdAt, render: (entry) => <time className="whitespace-nowrap text-xs text-circle-slate dark:text-circle-dark-muted" dateTime={entry.createdAt}>{date(entry.createdAt)}</time> },
      ]}
    /> : <AdminDetailLayout aside={sidebar} backHref="/admin/moderation" backLabel={t.admin.moderationCases} title={item ? labels[item.kind] : detail.isError ? t.admin.error : t.common.loading} badges={item&&<><AdminBadge tone={item.status === 'OPEN' ? 'active' : 'neutral'}>{labels[item.status]}</AdminBadge></>}>
      {detail.isError ? <button className={button} onClick={() => detail.refetch()}>{labels.error}</button> : item ? <AdminSurface className="space-y-5 p-5 sm:p-7">
        <ul className="space-y-3">{item.reports.map((report) => <li key={report.id} className={panel}>
          <p className="font-medium">{labels[report.reason as ModerationReason] ?? report.reason}</p>
          {report.evidence ? <>
            {report.evidence.snapshot && <EvidenceText evidence={report.evidence.snapshot} />}
            {report.evidence.note && <p className="whitespace-pre-wrap break-words text-sm">{report.evidence.note}</p>}
            {report.evidence.supplements?.map((note, index) => <p className="whitespace-pre-wrap break-words text-sm" key={index}>{note}</p>)}
            {report.evidence.context?.map((entry) => <div key={entry.id} className="border-l-2 border-circle-hairline pl-2 dark:border-circle-dark-hairline"><EvidenceText evidence={entry} /></div>)}
          </> : <p className="text-sm">{labels.evidenceExpired}</p>}
        </li>)}</ul>
        <h3 className="font-semibold">{labels.audit}</h3>
        <ul className="space-y-2">{item.audit.map((entry) => <li className="break-words text-sm" key={entry.id}>
          <p>{labels[entry.action] ?? entry.action} · {date(entry.createdAt)} · {entry.actorId}</p>{entry.reason && <p>{entry.reason}</p>}
        </li>)}</ul>
      </AdminSurface> : (
        <AdminSurface className="space-y-3 p-5 sm:p-7">
          <div role="status" aria-label={t.common.loading} className="space-y-3">
            <div className="h-5 w-32 rounded bg-circle-wash motion-safe:animate-pulse dark:bg-circle-dark-wash" />
            <div className="h-20 rounded-xl bg-circle-wash motion-safe:animate-pulse dark:bg-circle-dark-wash" />
            <div className="h-16 rounded-xl bg-circle-wash motion-safe:animate-pulse dark:bg-circle-dark-wash" />
          </div>
        </AdminSurface>
      )}
    </AdminDetailLayout>}
  </section>;
}
