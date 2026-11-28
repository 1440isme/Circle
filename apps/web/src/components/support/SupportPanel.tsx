'use client';

import { AdminBadge, AdminFilterBar, AdminList, AdminSelect } from '../admin/AdminList';
import { useState, type FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { SupportConversation, SupportDirectory, SupportKind, SupportStatus } from '@circle/types';
import { apiRequest } from '../../lib/api';
import { useLanguageStore } from '../../stores/language.store';
import { useAuthStore } from '../../stores/auth.store';

const button = 'min-h-11 rounded-lg border border-circle-hairline px-3 text-sm font-medium hover:bg-circle-wash focus-visible:outline-circle-primary disabled:opacity-50 dark:border-circle-dark-hairline dark:hover:bg-circle-dark-wash';
const input = 'min-h-11 w-full rounded-xl border border-circle-hairline bg-circle-canvas px-3 py-2.5 text-sm outline-none focus-visible:ring-2 focus-visible:ring-circle-primary/40 dark:border-circle-dark-hairline dark:bg-circle-dark-canvas';
const primary = 'min-h-11 rounded-xl bg-circle-primary px-4 text-sm font-semibold text-circle-charcoal hover:opacity-90 focus-visible:outline-circle-primary disabled:opacity-50';
const panel = 'rounded-2xl border border-circle-hairline bg-circle-surface p-4 sm:p-5 dark:border-circle-dark-hairline dark:bg-circle-dark-surface';

async function request<T>(staff: boolean, endpoint: string, options: RequestInit = {}) {
  if (!staff) return (await apiRequest<T>(`/support${endpoint}`, options)).data;
  const result = await fetch(`/api/admin/support${endpoint}`, {
    ...options, headers: { 'Content-Type': 'application/json' }, cache: 'no-store',
  });
  if ([401, 403].includes(result.status)) window.location.replace('/login?redirect=%2Fadmin%2Fsupport');
  if (!result.ok) throw new Error();
  return result.json() as Promise<T>;
}

export function SupportPanel({ staff = false, initialCaseId = '', showAllStatuses = false }: { staff?: boolean; initialCaseId?: string; showAllStatuses?: boolean }) {
  const { t, locale } = useLanguageStore();
  const router = useRouter();
  const labels = t.support;
  const userId = useAuthStore((state) => state.user?.id);
  const client = useQueryClient();
  const key = ['support', staff ? 'admin' : userId];
  const [page, setPage] = useState(1);
  const [historyPage, setHistoryPage] = useState(1);
  const [status, setStatus] = useState<SupportStatus | ''>(staff && !showAllStatuses ? 'OPEN' : '');
  const [kind, setKind] = useState<SupportKind | ''>('');
  const [selected, setSelected] = useState(initialCaseId);
  const [draft, setDraft] = useState(false);
  const [body, setBody] = useState('');
  const filters = new URLSearchParams({ page: String(page), ...(status && { status }), ...(kind && { kind }) });
  const list = useQuery({
    queryKey: [...key, 'list', filters.toString()],
    queryFn: () => request<SupportDirectory>(staff, `?${filters}`),
    enabled: staff || Boolean(userId),
  });
  const conversation = useQuery({
    queryKey: [...key, 'case', selected, historyPage],
    queryFn: () => request<SupportConversation>(staff, `/${encodeURIComponent(selected)}?page=${historyPage}`),
    enabled: !staff && Boolean(selected) && Boolean(userId),
  });
  const action = useMutation({
    mutationFn: ({ endpoint, payload }: { endpoint: string; payload: object }) =>
      request<{ id?: string }>(staff, endpoint, { method: 'POST', body: JSON.stringify(payload) }),
    onSuccess: async (result) => {
      setBody('');
      setHistoryPage(1);
      if (result.id) { setDraft(false); setSelected(result.id); }
      await client.invalidateQueries({ queryKey: key });
    },
  });

  const localTime = new Intl.DateTimeFormat(locale, { dateStyle: 'short', timeStyle: 'short' });

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const values = new FormData(event.currentTarget);
    action.mutate({ endpoint: '', payload: Object.fromEntries(values) });
  }

  if (staff) {
    if (selected) { router.push(`/admin/support/${encodeURIComponent(selected)}`); return null; }
    return <AdminList
      items={list.data?.items ?? []} loading={list.isLoading} error={list.isError} onRetry={() => { void list.refetch(); }}
      page={page} hasNext={list.data?.hasNext ?? false} onPageChange={setPage}
      toolbar={<AdminFilterBar>
        <AdminSelect label={t.admin.status} value={status} onChange={(value) => { setPage(1); setStatus(value as SupportStatus | ''); }} options={[
          { value: '', label: labels.all }, ...(['OPEN', 'WAITING_USER', 'RESOLVED'] as const).map((value) => ({ value, label: labels[value] })),
        ]} />
        <AdminSelect label={labels.kind} value={kind} onChange={(value) => { setPage(1); setKind(value as SupportKind | ''); }} options={[
          { value: '', label: labels.all }, ...(['HELP', 'FEEDBACK'] as const).map((value) => ({ value, label: labels[value] })),
        ]} />
      </AdminFilterBar>}
      columns={[
        { key: 'subject', label: labels.subject, primary: true, render: (item) => <button className="min-h-11 text-left hover:underline" onClick={() => { router.push(`/admin/support/${encodeURIComponent(item.id)}`); setHistoryPage(1); }}>{item.subject}</button> },
        { key: 'kind', label: labels.kind, render: (item) => labels[item.kind] },
        { key: 'status', label: t.admin.status, render: (item) => <AdminBadge tone={item.status === 'OPEN' ? 'active' : 'neutral'}>{labels[item.status]}</AdminBadge> },
        { key: 'updated', label: t.admin.updatedAt, render: (item) => <time className="whitespace-nowrap text-xs text-circle-slate dark:text-circle-dark-muted" dateTime={item.updatedAt}>{localTime.format(new Date(item.updatedAt))}</time> },
      ]}
    />;
  }

  return (
    <section className={`space-y-4 ${panel}`}>
      {!staff && <h1 className="text-xl font-semibold tracking-tight">{labels.title}</h1>}
      {!staff && !draft && !selected && <button className={primary} onClick={() => { action.reset(); setDraft(true); }}>{labels.newCase}</button>}
      {draft ? <form className="grid gap-4" onSubmit={submit}>
        <label className="grid gap-1">{labels.kind}<select className={input} name="kind"><option value="HELP">{labels.HELP}</option><option value="FEEDBACK">{labels.FEEDBACK}</option></select></label>
        <label className="grid gap-1">{labels.subject}<input className={input} name="subject" required maxLength={120} /></label>
        <label className="grid gap-1">{labels.body}<textarea className={`${input} py-2`} name="body" required maxLength={3000} /></label>
        <div className="flex gap-2"><button type="button" className={button} disabled={action.isPending} onClick={() => { setDraft(false); action.reset(); }}>{t.common.cancel}</button><button className={primary} disabled={action.isPending}>{labels.send}</button></div>
      </form> : selected ? <div className="space-y-4">
        <button className={button} onClick={() => { setSelected(''); setBody(''); setHistoryPage(1); action.reset(); }}>{t.common.back}</button>
        {conversation.isError ? <button className={button} onClick={() => conversation.refetch()}>{labels.error}</button> : conversation.data ? <>
          <h2 className="break-words font-semibold">{conversation.data.subject}</h2>
          <p className="text-sm">{labels[conversation.data.kind]} · {labels[conversation.data.status]}</p>
          <div className="flex gap-2">
            {conversation.data.hasOlder && <button className={button} onClick={() => setHistoryPage(historyPage + 1)}>{labels.older}</button>}
            {historyPage > 1 && <button className={button} onClick={() => setHistoryPage(historyPage - 1)}>{t.common.back}</button>}
          </div>
          <ul className="divide-y divide-circle-hairline dark:divide-circle-dark-hairline">{conversation.data.messages.map((message) => <li className="py-3" key={message.id}>
            <div className="flex flex-wrap justify-between gap-2 text-xs text-circle-slate dark:text-circle-dark-muted"><span>{message.staff ? labels.staff : labels.member}</span><time dateTime={message.createdAt}>{localTime.format(new Date(message.createdAt))}</time></div>
            <p className="mt-1 whitespace-pre-wrap break-words text-sm">{message.body}</p>
          </li>)}</ul>
          {conversation.data.status !== 'RESOLVED' && <form className="grid gap-2" onSubmit={(event) => {
            event.preventDefault();
            action.mutate({ endpoint: `/${encodeURIComponent(selected)}/replies`, payload: { body } });
          }}>
            <label className="grid gap-1">{labels.reply}<textarea className={`${input} py-2`} required maxLength={3000} value={body} onChange={(event) => setBody(event.target.value)} /></label>
            <div className="flex flex-wrap gap-2"><button className={button} disabled={action.isPending || !body.trim()}>{labels.send}</button></div>
          </form>}
        </> : <p role="status">{t.common.loading}</p>}
      </div> : <div>
        {list.isError ? <button className={button} onClick={() => list.refetch()}>{labels.error}</button> : list.data ? <>
          {!list.data.items.length && <p className="text-sm">{labels.empty}</p>}
          <ul className="divide-y divide-circle-hairline dark:divide-circle-dark-hairline">{list.data.items.map((item) => <li key={item.id}><button className="grid w-full gap-1 rounded-lg px-2 py-3 text-left hover:bg-circle-wash focus-visible:outline-circle-primary dark:hover:bg-circle-dark-wash" onClick={() => { setSelected(item.id); setHistoryPage(1); action.reset(); }}>
            <span className="break-all font-medium">{item.subject}</span><span className="text-xs text-circle-slate dark:text-circle-dark-muted">{labels[item.kind]} · {labels[item.status]} · <time dateTime={item.updatedAt}>{localTime.format(new Date(item.updatedAt))}</time></span>
          </button></li>)}</ul>
          {(page > 1 || list.data.hasNext) && <div className="mt-3 flex gap-2"><button className={button} disabled={page === 1} onClick={() => setPage(page - 1)}>{t.admin.previous}</button><button className={button} disabled={!list.data.hasNext} onClick={() => setPage(page + 1)}>{t.admin.next}</button></div>}
        </> : <p role="status">{t.common.loading}</p>}
      </div>}
      {action.isError && <p role="alert" className="text-sm text-circle-coral">{labels.error}</p>}
    </section>
  );
}
