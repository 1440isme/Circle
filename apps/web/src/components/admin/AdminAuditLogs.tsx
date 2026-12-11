'use client';

import Link from 'next/link';
import { Download } from 'lucide-react';
import { usePathname } from 'next/navigation';
import { useEffect, useState } from 'react';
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
  const [revision, setRevision] = useState(0);
  const [state, setState] = useState<{ key: string; data?: AuditLogResponse; error?: boolean }>();

  const requestKey = new URLSearchParams({
    search: query,
    action: actionFilter,
    page: String(page),
  }).toString();

  useEffect(() => {
    const controller = new AbortController();
    fetch(`/api/admin/audit-logs?${requestKey}`, { cache: 'no-store', signal: controller.signal })
      .then(async (response) => {
        if ([401, 403].includes(response.status)) {
          window.location.replace(`/login?redirect=${encodeURIComponent(pathname)}`);
          return;
        }
        if (!response.ok) throw new Error();
        const data: AuditLogResponse = await response.json();
        if (!controller.signal.aborted) setState({ key: requestKey, data });
      })
      .catch(() => {
        if (!controller.signal.aborted) setState({ key: requestKey, error: true });
      });
    return () => controller.abort();
  }, [pathname, requestKey, revision]);

  const current = state?.key === requestKey ? state : undefined;

  return (
    <AdminList<AuditLogItem>
      items={current?.data?.items ?? []}
      loading={!current?.data && !current?.error}
      error={current?.error}
      onRetry={() => setRevision((r) => r + 1)}
      page={page}
      hasNext={current?.data?.hasNext ?? false}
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
              disabled={!current?.data?.items?.length}
              onClick={() => {
                const items = current?.data?.items ?? [];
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
                {new Intl.DateTimeFormat(locale, { dateStyle: 'medium', timeStyle: 'short' }).format(parsed)}
              </time>
            ) : (
              <span className="text-xs text-circle-slate dark:text-circle-dark-muted">—</span>
            );
          },
        },
      ]}
    />
  );
}
