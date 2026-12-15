'use client';

import { ChevronRight, LifeBuoy, Plus } from 'lucide-react';
import { AdminBadge, AdminFilterBar, AdminList, AdminSelect } from '../admin/AdminList';
import { useMemo, useState, type FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { SupportConversation, SupportDirectory, SupportKind, SupportStatus } from '@circle/types';
import { apiRequest } from '../../lib/api';
import { useLanguageStore } from '../../stores/language.store';
import { useAuthStore } from '../../stores/auth.store';

const button = 'inline-flex h-9 items-center justify-center rounded-full border border-circle-hairline px-3.5 text-xs font-medium text-circle-charcoal hover:bg-black/[0.04] disabled:opacity-50 dark:border-circle-dark-hairline dark:text-white dark:hover:bg-white/[0.06] transition-colors cursor-pointer';
const input = 'min-h-10 w-full rounded-xl border border-circle-hairline bg-circle-canvas/50 px-3 py-2 text-xs text-circle-charcoal outline-none focus:border-circle-primary dark:border-circle-dark-hairline dark:bg-circle-dark-surface dark:text-white';
const primary = 'inline-flex h-8 items-center justify-center gap-1.5 rounded-full bg-circle-primary hover:bg-circle-sage px-3.5 text-xs font-semibold text-circle-charcoal hover:text-circle-charcoal disabled:opacity-50 transition-colors cursor-pointer shrink-0';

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
    placeholderData: keepPreviousData,
    staleTime: 20_000,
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

  const localTime = useMemo(() => new Intl.DateTimeFormat(locale, { dateStyle: 'short', timeStyle: 'short' }), [locale]);

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const values = new FormData(event.currentTarget);
    action.mutate({ endpoint: '', payload: Object.fromEntries(values) });
  }

  if (staff) {
    if (selected) { router.push(`/admin/support/${encodeURIComponent(selected)}`); return null; }
    return <AdminList
      items={list.data?.items ?? []} loading={list.isLoading} fetching={list.isFetching} error={list.isError && !list.data} onRetry={() => { void list.refetch(); }}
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
    <section className="rounded-2xl border border-circle-hairline bg-circle-canvas/30 dark:border-circle-dark-hairline dark:bg-circle-dark-surface overflow-hidden">
      <div className="flex min-h-12 items-center justify-between gap-3 px-4 py-3 border-b border-circle-hairline dark:border-circle-dark-hairline">
        <div className="flex items-center gap-2.5 min-w-0">
          <LifeBuoy size={16} className="shrink-0 text-circle-sage dark:text-circle-primary" aria-hidden="true" />
          <h3 className="text-xs font-bold text-circle-charcoal dark:text-white truncate">{labels.title}</h3>
        </div>
        {!staff && !draft && !selected && (
          <button type="button" className={primary} onClick={() => { action.reset(); setDraft(true); }}>
            <Plus size={13} />
            <span>{labels.newCase}</span>
          </button>
        )}
      </div>

      <div className="p-4 space-y-3">
        {draft ? (
          <form className="grid gap-3" onSubmit={submit}>
            <label className="grid gap-1 text-xs font-medium text-circle-charcoal dark:text-white">
              {labels.kind}
              <select className={input} name="kind">
                <option value="HELP">{labels.HELP}</option>
                <option value="FEEDBACK">{labels.FEEDBACK}</option>
              </select>
            </label>
            <label className="grid gap-1 text-xs font-medium text-circle-charcoal dark:text-white">
              {labels.subject}
              <input className={input} name="subject" required maxLength={120} />
            </label>
            <label className="grid gap-1 text-xs font-medium text-circle-charcoal dark:text-white">
              {labels.body}
              <textarea className={`${input} py-2 min-h-24`} name="body" required maxLength={3000} />
            </label>
            <div className="flex justify-end gap-2 pt-1">
              <button type="button" className={button} disabled={action.isPending} onClick={() => { setDraft(false); action.reset(); }}>
                {t.common.cancel}
              </button>
              <button type="submit" className={`${primary} h-9 px-4`} disabled={action.isPending}>
                {labels.send}
              </button>
            </div>
          </form>
        ) : selected ? (
          <div className="space-y-3">
            <button type="button" className={button} onClick={() => { setSelected(''); setBody(''); setHistoryPage(1); action.reset(); }}>
              {t.common.back}
            </button>
            {conversation.isError ? (
              <button type="button" className={button} onClick={() => conversation.refetch()}>{labels.error}</button>
            ) : conversation.data ? (
              <>
                <div className="flex items-center justify-between gap-2">
                  <h2 className="break-words text-sm font-semibold text-circle-charcoal dark:text-white">{conversation.data.subject}</h2>
                  <span className="rounded-full border border-circle-hairline dark:border-circle-dark-hairline px-2.5 py-0.5 text-[10px] font-semibold text-circle-slate dark:text-circle-dark-muted shrink-0">
                    {labels[conversation.data.kind]} · {labels[conversation.data.status]}
                  </span>
                </div>
                {(conversation.data.hasOlder || historyPage > 1) && (
                  <div className="flex gap-2">
                    {conversation.data.hasOlder && <button type="button" className={button} onClick={() => setHistoryPage(historyPage + 1)}>{labels.older}</button>}
                    {historyPage > 1 && <button type="button" className={button} onClick={() => setHistoryPage(historyPage - 1)}>{t.common.back}</button>}
                  </div>
                )}
                <ul className="divide-y divide-circle-hairline dark:divide-circle-dark-hairline rounded-xl border border-circle-hairline dark:border-circle-dark-hairline bg-white dark:bg-circle-dark-canvas px-3">
                  {conversation.data.messages.map((message) => (
                    <li className="py-2.5" key={message.id}>
                      <div className="flex flex-wrap justify-between gap-2 text-[11px] text-circle-slate dark:text-circle-dark-muted">
                        <span className="font-semibold">{message.staff ? labels.staff : labels.member}</span>
                        <time dateTime={message.createdAt}>{localTime.format(new Date(message.createdAt))}</time>
                      </div>
                      <p className="mt-1 whitespace-pre-wrap break-words text-xs text-circle-charcoal dark:text-white">{message.body}</p>
                    </li>
                  ))}
                </ul>
                {conversation.data.status !== 'RESOLVED' && (
                  <form className="grid gap-2" onSubmit={(event) => {
                    event.preventDefault();
                    action.mutate({ endpoint: `/${encodeURIComponent(selected)}/replies`, payload: { body } });
                  }}>
                    <textarea className={`${input} py-2 min-h-20`} aria-label={labels.reply} placeholder={labels.reply} required maxLength={3000} value={body} onChange={(event) => setBody(event.target.value)} />
                    <div className="flex justify-end">
                      <button type="submit" className={`${primary} h-9 px-4`} disabled={action.isPending || !body.trim()}>{labels.send}</button>
                    </div>
                  </form>
                )}
              </>
            ) : (
              <p role="status" className="text-xs text-circle-slate dark:text-circle-dark-muted">{t.common.loading}</p>
            )}
          </div>
        ) : (
          <div>
            {list.isError ? (
              <button type="button" className={button} onClick={() => list.refetch()}>{labels.error}</button>
            ) : list.data ? (
              <>
                {!list.data.items.length ? (
                  <p className="py-2 text-center text-xs text-circle-slate dark:text-circle-dark-muted">{labels.empty}</p>
                ) : (
                  <ul className="space-y-2">
                    {list.data.items.map((item) => (
                      <li key={item.id}>
                        <button
                          type="button"
                          className="flex w-full items-center justify-between gap-3 rounded-xl border border-circle-hairline dark:border-circle-dark-hairline bg-white dark:bg-circle-dark-canvas px-3 py-2.5 text-left hover:bg-black/[0.02] dark:hover:bg-white/[0.03] transition-colors cursor-pointer"
                          onClick={() => { setSelected(item.id); setHistoryPage(1); action.reset(); }}
                        >
                          <div className="min-w-0">
                            <p className="truncate text-xs font-semibold text-circle-charcoal dark:text-white">{item.subject}</p>
                            <p className="mt-0.5 text-[11px] text-circle-slate dark:text-circle-dark-muted">
                              {labels[item.kind]} · {labels[item.status]} · <time dateTime={item.updatedAt}>{localTime.format(new Date(item.updatedAt))}</time>
                            </p>
                          </div>
                          <ChevronRight size={15} className="shrink-0 text-circle-slate dark:text-circle-dark-muted" />
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
                {(page > 1 || list.data.hasNext) && (
                  <div className="mt-3 flex justify-end gap-2">
                    {page > 1 && <button type="button" className={button} onClick={() => setPage(page - 1)}>{t.admin.previous}</button>}
                    {list.data.hasNext && <button type="button" className={button} onClick={() => setPage(page + 1)}>{t.admin.next}</button>}
                  </div>
                )}
              </>
            ) : (
              <p role="status" className="text-xs text-circle-slate dark:text-circle-dark-muted">{t.common.loading}</p>
            )}
          </div>
        )}
        {action.isError && <p role="alert" className="text-xs text-circle-danger dark:text-circle-dark-danger">{labels.error}</p>}
      </div>
    </section>
  );
}
