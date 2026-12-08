'use client';

import { ChevronDown, Flag, Send } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { ModerationStatus, ModerationSummary } from '@circle/types';
import { apiRequest } from '../../lib/api';
import { useAuthStore } from '../../stores/auth.store';
import { useLanguageStore } from '../../stores/language.store';

function statusBadgeClass(status: ModerationStatus): string {
  switch (status) {
    case 'NEEDS_EVIDENCE':
      return 'bg-circle-warning/12 text-circle-warning dark:text-circle-dark-warning border-circle-warning/25';
    case 'RESOLVED':
      return 'bg-circle-success/12 text-circle-success dark:text-circle-dark-success border-circle-success/25';
    case 'DISMISSED':
      return 'bg-black/[0.05] dark:bg-white/[0.07] text-circle-slate dark:text-circle-dark-muted border-circle-hairline dark:border-circle-dark-hairline';
    default:
      return 'bg-black/[0.05] dark:bg-white/[0.07] text-circle-charcoal dark:text-circle-dark-text border-circle-hairline dark:border-circle-dark-hairline';
  }
}

export function MyReports({
  defaultOpen = false,
  focusedCaseId = null,
}: {
  defaultOpen?: boolean;
  focusedCaseId?: string | null;
}) {
  const { t, locale } = useLanguageStore();
  const userId = useAuthStore((state) => state.user?.id);
  const [open, setOpen] = useState(defaultOpen || Boolean(focusedCaseId));
  const [page, setPage] = useState(1);
  const [notes, setNotes] = useState<Record<string, string>>({});
  const client = useQueryClient();

  useEffect(() => {
    if (defaultOpen || focusedCaseId) {
      setOpen(true);
    }
  }, [defaultOpen, focusedCaseId]);

  const key = ['my-reports', userId];
  const reports = useQuery({
    queryKey: [...key, page],
    enabled: Boolean(userId && open),
    queryFn: async () => (await apiRequest<{ items: ModerationSummary[]; hasNext: boolean }>(`/reports?page=${page}`)).data,
  });

  const withdraw = useMutation({
    mutationFn: (id: string) => apiRequest(`/reports/${encodeURIComponent(id)}/withdraw`, { method: 'POST' }),
    onSuccess: () => {
      setPage(1);
      return client.invalidateQueries({ queryKey: key });
    },
  });

  const reply = useMutation({
    mutationFn: ({ id, note }: { id: string; note: string }) =>
      apiRequest(`/reports/${encodeURIComponent(id)}/supplements`, {
        method: 'POST',
        body: JSON.stringify({ note }),
      }),
    onSuccess: (_, vars) => {
      setNotes((prev) => ({ ...prev, [vars.id]: '' }));
      return client.invalidateQueries({ queryKey: key });
    },
  });

  const dateLocale = locale === 'vi' ? 'vi-VN' : 'en-US';

  return (
    <section className="rounded-2xl border border-circle-hairline bg-circle-canvas/30 dark:border-circle-dark-hairline dark:bg-circle-dark-surface overflow-hidden">
      <button
        type="button"
        className="flex min-h-12 w-full items-center justify-between gap-3 px-4 py-3 text-left transition-colors hover:bg-black/[0.02] dark:hover:bg-white/[0.03] cursor-pointer"
        aria-expanded={open}
        onClick={() => setOpen(!open)}
      >
        <div className="flex items-center gap-2.5 min-w-0">
          <Flag size={16} className="shrink-0 text-circle-sage dark:text-circle-primary" aria-hidden="true" />
          <span className="text-xs font-bold text-circle-charcoal dark:text-white truncate">
            {t.moderation.yourReports}
          </span>
        </div>
        <ChevronDown
          size={16}
          className={`shrink-0 text-circle-slate dark:text-circle-dark-muted transition-transform ${open ? 'rotate-180' : ''}`}
          aria-hidden="true"
        />
      </button>

      {open && (
        <div className="border-t border-circle-hairline dark:border-circle-dark-hairline px-4 py-3 space-y-3">
          {reports.isError ? (
            <button
              type="button"
              onClick={() => reports.refetch()}
              className="w-full rounded-xl border border-circle-hairline dark:border-circle-dark-hairline py-2.5 text-xs font-semibold text-circle-danger dark:text-circle-dark-danger hover:bg-circle-danger/5 transition-colors cursor-pointer"
            >
              {t.moderation.error}
            </button>
          ) : reports.data ? (
            <>
              {!reports.data.items.length ? (
                <p className="py-3 text-center text-xs text-circle-slate dark:text-circle-dark-muted">
                  {t.moderation.empty}
                </p>
              ) : (
                <ul className="space-y-2.5">
                  {reports.data.items.map((item) => {
                    const isFocused = focusedCaseId === item.id;
                    const canWithdraw = !['RESOLVED', 'DISMISSED'].includes(item.status);
                    const noteValue = notes[item.id] ?? '';
                    return (
                      <li
                        key={item.id}
                        className={`rounded-xl border p-3 space-y-2.5 transition-colors ${
                          isFocused
                            ? 'border-circle-primary bg-circle-primary/5 dark:bg-circle-primary/10'
                            : 'border-circle-hairline dark:border-circle-dark-hairline bg-white dark:bg-circle-dark-canvas'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2 min-w-0">
                            <span className="text-xs font-semibold text-circle-charcoal dark:text-white truncate">
                              {t.moderation[item.kind]}
                            </span>
                            <span className="text-[11px] text-circle-slate dark:text-circle-dark-muted shrink-0">
                              {new Date(item.createdAt).toLocaleDateString(dateLocale, { dateStyle: 'short' })}
                            </span>
                          </div>
                          <span className={`px-2 py-0.5 rounded-full border text-[10px] font-semibold shrink-0 ${statusBadgeClass(item.status)}`}>
                            {t.moderation[item.status]}
                          </span>
                        </div>

                        {item.status === 'NEEDS_EVIDENCE' && (
                          <form
                            className="flex items-center gap-2"
                            onSubmit={(event) => {
                              event.preventDefault();
                              if (!noteValue.trim()) return;
                              reply.mutate({ id: item.id, note: noteValue.trim() });
                            }}
                          >
                            <input
                              value={noteValue}
                              onChange={(e) => setNotes((prev) => ({ ...prev, [item.id]: e.target.value }))}
                              maxLength={1000}
                              required
                              aria-label={t.moderation.note}
                              placeholder={t.moderation.note}
                              className="flex-1 min-w-0 h-9 rounded-xl border border-circle-hairline dark:border-circle-dark-hairline bg-circle-canvas/50 dark:bg-circle-dark-surface px-3 text-xs text-circle-charcoal dark:text-white placeholder:text-circle-slate focus:outline-none focus:border-circle-primary"
                            />
                            <button
                              type="submit"
                              disabled={reply.isPending || !noteValue.trim()}
                              className="inline-flex h-9 items-center gap-1.5 rounded-full bg-circle-primary hover:bg-circle-sage px-3.5 text-xs font-semibold text-circle-charcoal hover:text-circle-charcoal disabled:opacity-50 transition-colors cursor-pointer shrink-0"
                            >
                              <Send size={12} />
                              <span>{t.support.send}</span>
                            </button>
                          </form>
                        )}

                        {canWithdraw && (
                          <div className="flex justify-end">
                            <button
                              type="button"
                              disabled={withdraw.isPending}
                              onClick={() => withdraw.mutate(item.id)}
                              className="rounded-full border border-circle-hairline dark:border-circle-dark-hairline px-3 py-1 text-[11px] font-medium text-circle-slate dark:text-circle-dark-muted hover:text-circle-charcoal dark:hover:text-white hover:bg-black/[0.03] dark:hover:bg-white/[0.05] disabled:opacity-50 transition-colors cursor-pointer"
                            >
                              {t.moderation.withdraw}
                            </button>
                          </div>
                        )}
                      </li>
                    );
                  })}
                </ul>
              )}

              {(page > 1 || reports.data.hasNext) && (
                <div className="flex items-center justify-end gap-2 pt-1">
                  {page > 1 && (
                    <button
                      type="button"
                      onClick={() => setPage(page - 1)}
                      className="rounded-full border border-circle-hairline dark:border-circle-dark-hairline px-3 py-1 text-xs font-medium text-circle-charcoal dark:text-white hover:bg-black/[0.03] dark:hover:bg-white/[0.05] cursor-pointer"
                    >
                      {t.admin.previous}
                    </button>
                  )}
                  {reports.data.hasNext && (
                    <button
                      type="button"
                      onClick={() => setPage(page + 1)}
                      className="rounded-full border border-circle-hairline dark:border-circle-dark-hairline px-3 py-1 text-xs font-medium text-circle-charcoal dark:text-white hover:bg-black/[0.03] dark:hover:bg-white/[0.05] cursor-pointer"
                    >
                      {t.admin.next}
                    </button>
                  )}
                </div>
              )}
            </>
          ) : (
            <p role="status" className="py-3 text-center text-xs text-circle-slate dark:text-circle-dark-muted">
              {t.common.loading}
            </p>
          )}
          {(reply.isError || withdraw.isError) && (
            <p role="alert" className="text-xs text-circle-danger dark:text-circle-dark-danger">
              {t.moderation.error}
            </p>
          )}
        </div>
      )}
    </section>
  );
}
