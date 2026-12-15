'use client';

import Link from 'next/link';
import { CheckCheck, MessageSquare, Send, UserRound } from 'lucide-react';
import { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { SupportConversation } from '@circle/types';
import { useLanguageStore } from '../../stores/language.store';
import { AdminBadge, AdminDetailLayout, AdminKindBadge, AdminSurface, adminButton } from '../admin/AdminList';

async function supportRequest<T>(path: string, options: RequestInit = {}): Promise<T> {
  const response = await fetch(`/api/admin/support/${path}`, { ...options, cache: 'no-store', headers: { 'Content-Type': 'application/json' } });
  if ([401, 403].includes(response.status)) window.location.replace('/login?redirect=%2Fadmin%2Fsupport');
  if (!response.ok) throw new Error();
  return response.json();
}

export function SupportCaseDetail({ id }: { id: string }) {
  const { t, locale } = useLanguageStore();
  const labels = t.support;
  const client = useQueryClient();
  const [page, setPage] = useState(1);
  const [body, setBody] = useState('');
  const [reopening, setReopening] = useState(false);
  const [reopenReason, setReopenReason] = useState('');
  const conversation = useQuery({
    queryKey: ['support', 'admin', 'case', id, page],
    queryFn: () => supportRequest<SupportConversation>(`${encodeURIComponent(id)}?page=${page}`),
  });
  const session = useQuery({
    queryKey: ['admin-session'],
    queryFn: async () => {
      const response = await fetch('/api/admin/session', { cache: 'no-store' });
      if (!response.ok) throw new Error();
      return response.json() as Promise<{ id: string }>;
    },
  });
  const caseAction = useMutation({
    mutationFn: (action: 'CLAIM' | 'REOPEN') => supportRequest(`${encodeURIComponent(id)}/actions`, { method: 'POST', body: JSON.stringify({ action, reason: reopenReason }) }),
    onSuccess: async () => {
      setReopening(false);
      setReopenReason('');
      await Promise.all([
        client.invalidateQueries({ queryKey: ['support', 'admin'] }),
        client.invalidateQueries({ queryKey: ['admin', 'metrics'] }),
      ]);
    },
  });
  const action = useMutation({
    mutationFn: (resolve: boolean) => supportRequest(`${encodeURIComponent(id)}/replies`, { method: 'POST', body: JSON.stringify({ body, resolve }) }),
    onSuccess: async () => {
      setBody('');
      setPage(1);
      await Promise.all([
        client.invalidateQueries({ queryKey: ['support', 'admin'] }),
        client.invalidateQueries({ queryKey: ['admin', 'metrics'] }),
      ]);
    },
  });
  const data = conversation.data;
  const otherAssignee = Boolean(data?.assigneeId && session.data && data.assigneeId !== session.data.id);
  const dateFormatter = useMemo(() => new Intl.DateTimeFormat(locale, { dateStyle: 'medium', timeStyle: 'short' }), [locale]);
  const date = (value: string) => {
    const parsed = Date.parse(value);
    return Number.isFinite(parsed) ? dateFormatter.format(parsed) : '—';
  };

  const sidebar = data && !conversation.isError && (
    <AdminSurface className="p-5">
          <h3 className="mb-5 text-sm font-semibold">{labels.caseDetails}</h3>
          <dl className="space-y-5 text-sm">
            <div><dt className="mb-2 text-xs text-circle-slate dark:text-circle-dark-muted">{labels.assignee}</dt><dd className="space-y-3">
              <p className="text-sm">{data.assigneeId ? otherAssignee ? labels.assigned : labels.you : labels.unassigned}</p>
              {!data.assigneeId && data.status !== 'RESOLVED' && <button className={`${adminButton} w-full`} disabled={caseAction.isPending} onClick={() => caseAction.mutate('CLAIM')}>{labels.claim}</button>}
            </dd></div>
            <div><dt className="mb-1 text-xs text-circle-slate dark:text-circle-dark-muted">{t.admin.status}</dt><dd><AdminBadge tone={data.status === 'OPEN' ? 'active' : 'neutral'}>{labels[data.status]}</AdminBadge></dd></div>
            <div><dt className="mb-1 text-xs text-circle-slate dark:text-circle-dark-muted">{labels.kind}</dt><dd>{labels[data.kind]}</dd></div>
            <div><dt className="mb-1 text-xs text-circle-slate dark:text-circle-dark-muted">{t.admin.createdAt}</dt><dd>{date(data.createdAt)}</dd></div>
            <div><dt className="mb-1 text-xs text-circle-slate dark:text-circle-dark-muted">{t.admin.updatedAt}</dt><dd>{date(data.updatedAt)}</dd></div>
            {data.userId && <div><dt className="mb-1 text-xs text-circle-slate dark:text-circle-dark-muted">{labels.member}</dt><dd><Link className="inline-flex min-h-10 items-center text-sm underline" href={`/admin/users/${encodeURIComponent(data.userId)}`}>{t.admin.details}</Link></dd></div>}
          </dl>
          {data.status === 'RESOLVED' && !otherAssignee && <div className="mt-5 border-t border-circle-hairline pt-4 dark:border-circle-dark-hairline">
            {!reopening ? <button className={`${adminButton} w-full`} onClick={() => setReopening(true)}>{labels.reopen}</button> :
              <form className="space-y-2" onSubmit={(event) => { event.preventDefault(); caseAction.mutate('REOPEN'); }}>
                <label className="grid gap-2 text-xs">{labels.reopenReason}<textarea required maxLength={1000} rows={3} value={reopenReason} onChange={(event) => setReopenReason(event.target.value)} className="rounded-lg border border-circle-hairline bg-circle-canvas p-2 text-sm dark:border-circle-dark-hairline dark:bg-circle-dark-canvas" /></label>
                <button type="submit" className={`${adminButton} w-full`} disabled={caseAction.isPending || !reopenReason.trim()}>{labels.reopen}</button>
                <button type="button" className={`${adminButton} w-full`} onClick={() => setReopening(false)}>{t.common.cancel}</button>
              </form>}
          </div>}
          {caseAction.isError && <p role="alert" className="mt-3 text-xs font-medium text-circle-danger dark:text-circle-dark-danger">{labels.error}</p>}

        </AdminSurface>
  );

  return <AdminDetailLayout aside={sidebar} backHref="/admin/support" backLabel={t.support.title} eyebrow={labels.caseDetails} title={data?.subject ?? (conversation.isError ? t.admin.error : t.common.loading)} badges={data&&<><AdminKindBadge>{labels[data.kind]}</AdminKindBadge><AdminBadge tone={data.status === 'OPEN' ? 'active' : 'neutral'}>{labels[data.status]}</AdminBadge></>}>
    {conversation.isError ? <div role="alert" className="flex items-center gap-3 rounded-xl border border-circle-hairline p-6 dark:border-circle-dark-hairline"><p>{labels.error}</p><button className={adminButton} onClick={() => conversation.refetch()}>{t.admin.retry}</button></div> :
      !data ? (
        <AdminSurface className="p-5 sm:p-7">
          <div role="status" aria-label={t.common.loading} className="space-y-4">
            <div className="h-5 w-36 rounded bg-circle-wash motion-safe:animate-pulse dark:bg-circle-dark-wash" />
            <div className="h-20 rounded-xl bg-circle-wash motion-safe:animate-pulse dark:bg-circle-dark-wash" />
            <div className="h-20 rounded-xl bg-circle-wash motion-safe:animate-pulse dark:bg-circle-dark-wash" />
          </div>
        </AdminSurface>
      ) :
        <AdminSurface className="min-w-0 overflow-hidden">
          <div className="space-y-6 p-5 sm:p-7">
            {(data.hasOlder || page > 1) && <div className="flex flex-wrap gap-2">
              {data.hasOlder && <button className={adminButton} onClick={() => setPage(page + 1)}>{labels.older}</button>}
              {page > 1 && <button className={adminButton} onClick={() => setPage(page - 1)}>{t.admin.next}</button>}
            </div>}
            <ol className="space-y-6">{data.messages.map((message) => <li key={message.id} className={`flex gap-3 ${message.staff ? 'flex-row-reverse' : ''}`}>
              <div className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-circle-wash text-circle-slate dark:bg-circle-dark-wash dark:text-circle-dark-muted">
                {message.staff ? <MessageSquare size={16} aria-hidden="true" /> : <UserRound size={16} aria-hidden="true" />}
              </div>
              <article className="min-w-0 max-w-[90%] flex-1">
                <div className={`mb-2 flex flex-wrap gap-x-3 gap-y-1 text-xs text-circle-slate dark:text-circle-dark-muted ${message.staff ? 'justify-end' : ''}`}>
                  <span className="font-medium">{message.staff ? labels.staff : labels.member}</span><time dateTime={message.createdAt}>{date(message.createdAt)}</time>
                </div>
                <p className={`whitespace-pre-wrap break-words rounded-xl px-4 py-3 text-sm leading-6 ${message.staff ? 'bg-circle-wash dark:bg-circle-dark-wash' : 'border border-circle-hairline bg-circle-canvas dark:border-circle-dark-hairline dark:bg-circle-dark-canvas'}`}>{message.body}</p>
              </article>
            </li>)}</ol>
          </div>
          {data.status === 'RESOLVED' ? <p role="status" className="flex items-center gap-2 border-t border-circle-hairline px-6 py-4 text-sm dark:border-circle-dark-hairline"><CheckCheck size={17} className="text-circle-primary" aria-hidden="true" />{labels.RESOLVED}</p> :
            <form className="border-t border-circle-hairline p-5 dark:border-circle-dark-hairline sm:p-7" onSubmit={(event) => {
              event.preventDefault();
              const submitter = (event.nativeEvent as SubmitEvent).submitter as HTMLButtonElement | null;
              action.mutate(submitter?.value === 'resolve');
            }}>
              <label className="mb-2 block text-sm font-medium" htmlFor="support-response">{labels.reply}</label>
              <textarea id="support-response" required maxLength={3000} rows={5} className="w-full resize-y rounded-xl border border-circle-hairline bg-circle-canvas p-4 text-sm leading-6 outline-none focus-visible:ring-2 focus-visible:ring-circle-primary/40 dark:border-circle-dark-hairline dark:bg-circle-dark-canvas" value={body} onChange={(event) => setBody(event.target.value)} />
              <div className="mt-3 flex flex-wrap justify-end gap-2">
                <button type="submit" className={adminButton} disabled={otherAssignee || action.isPending || !body.trim()} value="resolve"><CheckCheck size={16} aria-hidden="true" />{labels.resolve}</button>
                <button type="submit" className={`${adminButton} border-circle-primary bg-circle-primary text-circle-charcoal hover:bg-circle-primary/90 dark:border-circle-primary dark:bg-circle-primary dark:text-circle-charcoal`} disabled={otherAssignee || action.isPending || !body.trim()}><Send size={15} aria-hidden="true" />{labels.send}</button>
              </div>
              {action.isError && <p role="alert" className="mt-3 text-sm font-medium text-circle-danger dark:text-circle-dark-danger">{labels.error}</p>}
            </form>}
        </AdminSurface>
}
  </AdminDetailLayout>;
}
