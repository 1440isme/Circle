'use client';

import { Flag } from 'lucide-react';

import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { ModerationSummary } from '@circle/types';
import { apiRequest } from '../../lib/api';
import { useAuthStore } from '../../stores/auth.store';
import { useLanguageStore } from '../../stores/language.store';

export function MyReports() {
  const t = useLanguageStore((state) => state.t);
  const userId = useAuthStore((state) => state.user?.id);
  const [open, setOpen] = useState(false);
  const [page, setPage] = useState(1);
  const client = useQueryClient();
  const key = ['my-reports', userId];
  const reports = useQuery({
    queryKey: [...key, page],
    enabled: Boolean(userId && open),
    queryFn: async () => (await apiRequest<{ items: ModerationSummary[]; hasNext: boolean }>(`/reports?page=${page}`)).data,
  });
  const withdraw = useMutation({
    mutationFn: (id: string) => apiRequest(`/reports/${encodeURIComponent(id)}/withdraw`, { method: 'POST' }),
    onSuccess: () => { setPage(1); return client.invalidateQueries({ queryKey: key }); },
  });
  const reply = useMutation({
    mutationFn: ({ id, note }: { id: string; note: string }) => apiRequest(`/reports/${encodeURIComponent(id)}/supplements`, {
      method: 'POST', body: JSON.stringify({ note }),
    }),
    onSuccess: () => client.invalidateQueries({ queryKey: key }),
  });
  const button = 'min-h-11 rounded-lg border border-circle-hairline px-3 text-sm dark:border-circle-dark-hairline';
  return <section className="space-y-3 rounded-2xl border border-circle-hairline bg-circle-surface p-4 dark:border-circle-dark-hairline dark:bg-circle-dark-surface sm:p-5">
    <button type="button" className="flex min-h-11 w-full items-center justify-between text-left text-base font-semibold focus-visible:outline-circle-primary" aria-expanded={open} onClick={() => setOpen(!open)}><span className="inline-flex items-center gap-2"><Flag size={16} className="shrink-0" aria-hidden="true" />{t.moderation.yourReports}</span><span aria-hidden="true">{open ? '−' : '+'}</span></button>
    {open && (reports.isError ? <button type="button" className={button} onClick={() => reports.refetch()}>{t.moderation.error}</button> : reports.data ? <>
      {!reports.data.items.length && <p>{t.moderation.empty}</p>}
      <ul className="divide-y divide-circle-hairline dark:divide-circle-dark-hairline">{reports.data.items.map((item) => <li key={item.id} className="space-y-2 py-2">
        <p>{t.moderation[item.kind]} · {t.moderation[item.status]}</p>
        {!['RESOLVED', 'DISMISSED'].includes(item.status) && (
          <button type="button" className={button} disabled={withdraw.isPending} onClick={() => withdraw.mutate(item.id)}>{t.moderation.withdraw}</button>
        )}
        {item.status === 'NEEDS_EVIDENCE' && <form className="flex flex-wrap gap-2" onSubmit={(event) => {
          event.preventDefault();
          const note = String(new FormData(event.currentTarget).get('note') ?? '');
          reply.mutate({ id: item.id, note });
        }}>
          <input className={button} name="note" maxLength={1000} required aria-label={t.moderation.note} placeholder={t.moderation.note} />
          <button className={button} disabled={reply.isPending}>{t.support.send}</button>
        </form>}
      </li>)}</ul>
      <div className="flex gap-2">
        {page > 1 && <button className={button} onClick={() => setPage(page - 1)}>{t.admin.previous}</button>}
        {reports.data.hasNext && <button className={button} onClick={() => setPage(page + 1)}>{t.admin.next}</button>}
      </div>
    </> : <p role="status">{t.common.loading}</p>)}
    {(reply.isError || withdraw.isError) && <p role="alert">{t.moderation.error}</p>}
  </section>;
}
