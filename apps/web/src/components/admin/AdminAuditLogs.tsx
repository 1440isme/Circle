'use client';

import Link from 'next/link';
import { Download, Eye, X } from 'lucide-react';
import { usePathname } from 'next/navigation';
import { useEffect, useMemo, useState } from 'react';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { AdminBadge, AdminFilterBar, AdminList, AdminSelect, adminButton, exportAdminCsv } from './AdminList';
import { useLanguageStore } from '../../stores/language.store';

type AuditLogItem = {
  id: string;
  actorId: string;
  action: string;
  targetType: string;
  targetId: string;
  reason: string | null;
  createdAt: string;
  actor: { id: string; email: string; profile: { displayName: string } | null } | null;
};

type AuditLogResponse = {
  items: AuditLogItem[];
  hasNext: boolean;
};

const ACTION_OPTIONS = [
  'USER_CREATED',
  'USER_ROLE_CHANGED',
  'USER_SUSPENDED',
  'USER_RESTORED',
  'USER_WARNED',
  'USER_SESSIONS_REVOKED',
  'CIRCLE_ARCHIVED',
  'CIRCLE_RESTORED',
  'MODERATION_CLAIM',
  'MODERATION_REQUEST',
  'MODERATION_DISMISS',
  'MODERATION_WARN',
  'MODERATION_REMOVE',
  'MODERATION_SUSPEND',
  'MODERATION_HOLD',
  'MODERATION_RELEASE',
] as const;

function actionTone(action: string): 'active' | 'danger' | 'neutral' {
  if (action === 'USER_SUSPENDED' || action === 'CIRCLE_ARCHIVED' || action === 'USER_SESSIONS_REVOKED' || action === 'MODERATION_REMOVE' || action === 'MODERATION_SUSPEND') return 'danger';
  if (action === 'USER_CREATED' || action === 'USER_RESTORED' || action === 'CIRCLE_RESTORED' || action === 'MODERATION_CLAIM') return 'active';
  return 'neutral';
}

export function AdminAuditLogs() {
  const { t, locale } = useLanguageStore();
  const pathname = usePathname();
  const [search, setSearch] = useState('');
  const [query, setQuery] = useState('');
  const [actionFilter, setActionFilter] = useState('all');
  const [page, setPage] = useState(1);
  const [selectedLog, setSelectedLog] = useState<AuditLogItem | null>(null);

  const requestKey = useMemo(() => new URLSearchParams({
    search: query,
    action: actionFilter,
    page: String(page),
  }).toString(), [query, actionFilter, page]);

  const { data, isLoading, isFetching, isError, refetch } = useQuery<AuditLogResponse>({
    queryKey: ['admin', 'audit-logs', requestKey],
    queryFn: async ({ signal }) => {
      const response = await fetch(`/api/admin/audit-logs?${requestKey}`, { cache: 'no-store', signal });
      if ([401, 403].includes(response.status)) {
        window.location.replace(`/login?redirect=${encodeURIComponent(pathname)}`);
      }
      if (!response.ok) throw new Error();
      return response.json();
    },
    placeholderData: keepPreviousData,
    staleTime: 20_000,
    retry: false,
  });

  useEffect(() => {
    if (!selectedLog) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setSelectedLog(null);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [selectedLog]);

  const dateTimeFormat = useMemo(
    () => new Intl.DateTimeFormat(locale, { dateStyle: 'medium', timeStyle: 'short' }),
    [locale],
  );

  return (
    <>
      {selectedLog && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-labelledby="audit-log-detail-title"
          onClick={(event) => { if (event.target === event.currentTarget) setSelectedLog(null); }}
        >
          <div className="w-full max-w-2xl rounded-2xl border border-circle-hairline bg-white p-5 shadow-xl dark:border-circle-dark-hairline dark:bg-circle-dark-surface sm:p-6">
            <div className="mb-4 flex items-center justify-between gap-3">
              <div className="min-w-0">
                <h2 id="audit-log-detail-title" className="text-base font-semibold">
                  {t.admin.auditActions[selectedLog.action as keyof typeof t.admin.auditActions] ?? selectedLog.action}
                </h2>
                <p className="truncate font-mono text-xs text-circle-slate dark:text-circle-dark-muted">{selectedLog.id}</p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedLog(null)}
                aria-label={t.common.close}
                className="grid h-8 w-8 shrink-0 place-items-center rounded-full border border-circle-hairline hover:bg-black/[0.04] dark:border-circle-dark-hairline dark:hover:bg-white/[0.06] cursor-pointer"
              >
                <X size={16} aria-hidden="true" />
              </button>
            </div>
            <pre className="max-h-[60vh] overflow-auto rounded-xl border border-circle-hairline bg-circle-canvas/70 p-4 font-mono text-xs leading-relaxed text-circle-charcoal dark:border-circle-dark-hairline dark:bg-circle-dark-canvas dark:text-circle-dark-text">
              {JSON.stringify(selectedLog, null, 2)}
            </pre>
            <div className="mt-4 flex justify-end">
              <button type="button" onClick={() => setSelectedLog(null)} className={adminButton}>
                {t.common.close}
              </button>
            </div>
          </div>
        </div>
      )}
      <AdminList<AuditLogItem>
        items={data?.items ?? []}
        loading={isLoading}
        fetching={isFetching}
        error={isError && !data}
        onRetry={() => { void refetch(); }}
        page={page}
        hasNext={data?.hasNext ?? false}
        onPageChange={setPage}
        toolbar={
          <AdminFilterBar
            search={{
              value: search,
              placeholder: t.admin.searchUsers,
              onChange: (value) => {
                setSearch(value);
                if (!value) {
                  setQuery('');
                  setPage(1);
                }
              },
            }}
            onSubmit={(event) => {
              event.preventDefault();
              setPage(1);
              setQuery(search.trim());
            }}
            actions={
              <button
                type="button"
                disabled={!data?.items?.length}
                onClick={() => {
                  const items = data?.items ?? [];
                  exportAdminCsv(
                    `circle-audit-logs-p${page}.csv`,
                    [t.admin.auditTime, t.admin.auditAction, t.admin.auditActor, t.admin.auditTarget, t.admin.auditReason],
                    items.map((item) => [
                      item.createdAt,
                      t.admin.auditActions[item.action as keyof typeof t.admin.auditActions] ?? item.action,
                      item.actor?.profile?.displayName || item.actor?.email || item.actorId,
                      `${item.targetType}:${item.targetId}`,
                      item.reason ?? '',
                    ]),
                  );
                }}
                className={adminButton}
              >
                <Download size={14} aria-hidden="true" />
                {t.admin.exportCsv}
              </button>
            }
          >
            <AdminSelect
              label={t.admin.auditAction}
              value={actionFilter}
              onChange={(value) => {
                setActionFilter(value);
                setPage(1);
              }}
              options={[
                { value: 'all', label: t.admin.all },
                ...ACTION_OPTIONS.map((code) => ({
                  value: code,
                  label: t.admin.auditActions[code] ?? code,
                })),
              ]}
            />
          </AdminFilterBar>
        }
        columns={[
          {
            key: 'action',
            label: t.admin.auditAction,
            primary: true,
            render: (item) => (
              <AdminBadge tone={actionTone(item.action)}>
                {t.admin.auditActions[item.action as keyof typeof t.admin.auditActions] ?? item.action}
              </AdminBadge>
            ),
          },
          {
            key: 'actor',
            label: t.admin.auditActor,
            render: (item) => (
              <div className="min-w-0">
                <p className="font-medium break-words">
                  {item.actor?.profile?.displayName || item.actor?.email || item.actorId}
                </p>
                {item.actor?.email && item.actor?.profile?.displayName && (
                  <p className="text-xs text-circle-slate dark:text-circle-dark-muted break-all">{item.actor.email}</p>
                )}
              </div>
            ),
          },
          {
            key: 'target',
            label: t.admin.auditTarget,
            render: (item) => {
              const href =
                item.targetType === 'USER'
                  ? `/admin/users/${encodeURIComponent(item.targetId)}`
                  : item.targetType === 'CIRCLE'
                    ? `/admin/circles/${encodeURIComponent(item.targetId)}`
                    : item.targetType === 'MODERATION_CASE'
                      ? `/admin/moderation/${encodeURIComponent(item.targetId)}`
                      : null;
              return href ? (
                <Link href={href} className="font-mono text-xs text-circle-sage hover:underline dark:text-circle-primary break-all">
                  {item.targetType}: {item.targetId}
                </Link>
              ) : (
                <span className="font-mono text-xs break-all">
                  {item.targetType}: {item.targetId}
                </span>
              );
            },
          },
          {
            key: 'reason',
            label: t.admin.auditReason,
            render: (item) => <span className="break-words text-sm">{item.reason || '—'}</span>,
          },
          {
            key: 'createdAt',
            label: t.admin.auditTime,
            render: (item) => {
              const parsed = item.createdAt ? Date.parse(item.createdAt) : Number.NaN;
              return Number.isFinite(parsed) ? (
                <time className="whitespace-nowrap text-xs text-circle-slate dark:text-circle-dark-muted" dateTime={item.createdAt}>
                  {dateTimeFormat.format(parsed)}
                </time>
              ) : (
                <span className="text-xs text-circle-slate dark:text-circle-dark-muted">—</span>
              );
            },
          },
          {
            key: 'inspect',
            label: '',
            render: (item) => (
              <button
                type="button"
                onClick={() => setSelectedLog(item)}
                className="inline-flex h-8 items-center gap-1.5 rounded-full border border-circle-hairline px-3 text-xs font-medium hover:bg-black/[0.04] dark:border-circle-dark-hairline dark:hover:bg-white/[0.06] cursor-pointer"
              >
                <Eye size={13} aria-hidden="true" />
                {t.admin.details}
              </button>
            ),
          },
        ]}
      />
    </>
  );
}
