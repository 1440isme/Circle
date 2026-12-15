'use client';

import { memo, useEffect, useId, useMemo, useRef, useState } from 'react';
import { Info } from 'lucide-react';
import { createPortal } from 'react-dom';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { AdminFilterBar, AdminMetricCard, AdminSelect, AdminSurface, adminControl, adminButton } from './AdminList';
import { useLanguageStore } from '../../stores/language.store';

type GroupBy = 'day' | 'week' | 'month';
type Filters = { from: string; to: string; groupBy: GroupBy; };
type DashboardReport = {
  activity: Record<'messages' | 'moments' | 'polls' | 'votes' | 'events' | 'rsvps' | 'support' | 'reports', number>;
  current: Record<'users' | 'circles' | 'pendingReports' | 'supportOpen', number>;
  updatedAt: string;
  rows: { period: string; newCircles: number; signups: number; activeCircles: number; eligibleCircles: number; activatedCircles: number; retentionEligibleCircles: number; retainedCircles: number }[];
};

const currentLinks: Record<keyof DashboardReport['current'], string> = {
  users: '/admin/users',
  circles: '/admin/circles',
  pendingReports: '/admin/moderation',
  supportOpen: '/admin/support',
};
const activityLinks: Partial<Record<keyof DashboardReport['activity'], string>> = {
  support: '/admin/support?status=all',
  reports: '/admin/moderation?status=all',
};

const rateFormat = { style: 'percent', maximumFractionDigits: 1 } as const;
const control = adminControl;

function dateInVietnam(daysAgo = 0) {
  return new Date(Date.now() + (7 * 3600 - daysAgo * 86400) * 1000).toISOString().slice(0, 10);
}

function preset(days: number, groupBy: GroupBy): Filters {
  return { from: dateInVietnam(days - 1), to: dateInVietnam(), groupBy };
}

function MetricInfo({ label, description }: { label: string; description: string }) {
  const id = useId();
  const [anchor, setAnchor] = useState<DOMRect>();
  const buttonRef = useRef<HTMLButtonElement>(null);
  const close = () => setAnchor(undefined);

  useEffect(() => {
    if (!anchor) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') close();
    };
    const onPointerDown = (event: PointerEvent) => {
      if (buttonRef.current && !buttonRef.current.contains(event.target as Node)) close();
    };
    window.addEventListener('scroll', close, true);
    window.addEventListener('resize', close);
    window.addEventListener('keydown', onKeyDown);
    document.addEventListener('pointerdown', onPointerDown);
    return () => {
      window.removeEventListener('scroll', close, true);
      window.removeEventListener('resize', close);
      window.removeEventListener('keydown', onKeyDown);
      document.removeEventListener('pointerdown', onPointerDown);
    };
  }, [anchor]);

  return <>
    <button
      ref={buttonRef}
      type="button"
      aria-label={label}
      aria-describedby={id}
      aria-expanded={Boolean(anchor)}
      className="inline-grid min-h-7 min-w-7 shrink-0 place-items-center rounded-md text-circle-slate hover:bg-circle-wash focus-visible:outline-circle-primary dark:text-circle-dark-muted dark:hover:bg-circle-dark-wash cursor-pointer"
      onMouseEnter={(event) => setAnchor(event.currentTarget.getBoundingClientRect())}
      onMouseLeave={close}
      onFocus={(event) => setAnchor(event.currentTarget.getBoundingClientRect())}
      onBlur={close}
      onClick={(event) => {
        const rect = event.currentTarget.getBoundingClientRect();
        setAnchor((prev) => (prev ? undefined : rect));
      }}
    ><Info size={15} aria-hidden="true" /></button>
    <span id={id} className="sr-only">{description}</span>
    {anchor && createPortal(
      <div aria-hidden="true" className="pointer-events-none fixed z-50 rounded-lg border border-circle-hairline bg-circle-surface p-3 text-left text-xs font-normal leading-relaxed text-circle-charcoal shadow-lg dark:border-circle-dark-hairline dark:bg-circle-dark-surface dark:text-circle-dark-text"
        style={{ width: 'min(22rem, calc(100vw - 24px))', left: Math.max(12, Math.min(anchor.left, window.innerWidth - 364)), ...(anchor.bottom < window.innerHeight - 180 ? { top: anchor.bottom + 6 } : { bottom: window.innerHeight - anchor.top + 6 }) }}
      >{description}</div>, document.body)}
  </>;
}

function safeFormatDate(value: string, formatter: Intl.DateTimeFormat) {
  const parsed = Date.parse(value);
  return Number.isFinite(parsed) ? formatter.format(parsed) : '—';
}

const GrowthChart = memo(function GrowthChart({
  rows,
  from,
  to,
  locale,
}: {
  rows: DashboardReport['rows'];
  from: string;
  to: string;
  locale: string;
}) {
  const t = useLanguageStore((state) => state.t);
  const labels = t.admin.growthReport;
  const dateFormat = useMemo(() => new Intl.DateTimeFormat(locale, { dateStyle: 'medium', timeZone: 'UTC' }), [locale]);
  const numbers = useMemo(() => new Intl.NumberFormat(locale), [locale]);
  const peak = useMemo(() => Math.max(1, ...rows.map((row) => Math.max(row.signups, row.newCircles))), [rows]);

  return (
    <AdminSurface className="mb-6 p-4 sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="flex items-center gap-1 font-semibold">{labels.periodTitle}<MetricInfo label={labels.metricDefinitions} description={labels.definition} /></h2>
        <div className="flex gap-4 text-xs"><span className="flex items-center gap-2"><span className="h-2 w-2 rounded-full bg-circle-primary" />{labels.signups}</span><span className="flex items-center gap-2"><span className="h-2 w-2 rounded-full bg-circle-slate dark:bg-circle-dark-muted" />{labels.newCircles}</span></div>
      </div>
      {!rows.length ? (
        <p className="py-10 text-center text-sm text-circle-slate dark:text-circle-dark-muted">{t.admin.empty}</p>
      ) : (
        <div className="mt-5 overflow-x-auto">
          <ol className="flex h-40 items-stretch gap-3 border-b border-circle-hairline dark:border-circle-dark-hairline">
            {rows.map((row) => <li key={row.period} className="flex min-w-8 flex-1 flex-col justify-end" title={`${safeFormatDate(row.period, dateFormat)}: ${labels.signups} ${row.signups}, ${labels.newCircles} ${row.newCircles}`}>
              <div className="flex h-full items-end justify-center gap-1" aria-hidden="true">
                <div className="w-3 min-h-px rounded-t bg-circle-primary" style={{ height: `${row.signups / peak * 100}%` }} />
                <div className="w-3 min-h-px rounded-t bg-circle-slate dark:bg-circle-dark-muted" style={{ height: `${row.newCircles / peak * 100}%` }} />
              </div>
              <span className="sr-only">{safeFormatDate(row.period, dateFormat)} {labels.signups} {numbers.format(row.signups)} {labels.newCircles} {numbers.format(row.newCircles)}</span>
            </li>)}
          </ol>
          <div className="mt-2 flex justify-between text-xs text-circle-slate dark:text-circle-dark-muted"><span>{safeFormatDate(from, dateFormat)}</span><span>{safeFormatDate(to, dateFormat)}</span></div>
        </div>
      )}
    </AdminSurface>
  );
});

const GrowthTable = memo(function GrowthTable({
  rows,
  locale,
}: {
  rows: DashboardReport['rows'];
  locale: string;
}) {
  const t = useLanguageStore((state) => state.t);
  const labels = t.admin.growthReport;
  const dateFormat = useMemo(() => new Intl.DateTimeFormat(locale, { dateStyle: 'medium', timeZone: 'UTC' }), [locale]);
  const numbers = useMemo(() => new Intl.NumberFormat(locale), [locale]);
  const percentage = useMemo(() => new Intl.NumberFormat(locale, rateFormat), [locale]);
  const formatRate = (count: number, eligible: number) =>
    eligible ? `${percentage.format(count / eligible)} (${numbers.format(count)}/${numbers.format(eligible)})` : '—';

  return (
    <AdminSurface className="overflow-x-auto">
      <table className="w-full text-left text-sm">
        <thead className="border-b border-circle-hairline dark:border-circle-dark-hairline">
          <tr>{(['period', 'signups', 'newCircles', 'active', 'activation', 'retention'] as const).map((key) => (
            <th key={key} scope="col" className="px-3 py-3 sm:px-5">
              <div className="flex items-center gap-1">
                <span>{labels[key]}</span>
                <MetricInfo label={labels[key]} description={labels.columnDefinitions[key]} />
              </div>
            </th>
          ))}</tr>
        </thead>
        <tbody className="divide-y divide-circle-hairline tabular-nums dark:divide-circle-dark-hairline">
          {!rows.length ? (
            <tr><td colSpan={6} className="px-5 py-10 text-center text-circle-slate dark:text-circle-dark-muted">{t.admin.empty}</td></tr>
          ) : rows.map((row) => (
            <tr key={row.period} className="transition-colors hover:bg-circle-wash/40 dark:hover:bg-circle-dark-wash/40">
              <td className="px-3 py-3 sm:px-5"><time dateTime={row.period}>{safeFormatDate(row.period, dateFormat)}</time></td>
              <td className="px-3 py-3 sm:px-5">{numbers.format(row.signups)}</td>
              <td className="px-3 py-3 sm:px-5">{numbers.format(row.newCircles)}</td>
              <td className="px-3 py-3 sm:px-5">{numbers.format(row.activeCircles)}</td>
              <td className="px-3 py-3 sm:px-5">{formatRate(row.activatedCircles, row.eligibleCircles)}</td>
              <td className="px-3 py-3 sm:px-5">{formatRate(row.retainedCircles, row.retentionEligibleCircles)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </AdminSurface>
  );
});

export function AdminDashboard() {
  const { t, locale } = useLanguageStore();
  const labels = t.admin.growthReport;
  const [filters, setFilters] = useState(() => preset(30, 'week'));
  const [query, setQuery] = useState(filters);

  const queryString = useMemo(() => new URLSearchParams(query).toString(), [query]);
  const { data: report, isLoading, isFetching, isError, refetch } = useQuery<DashboardReport>({
    queryKey: ['admin', 'growth', queryString],
    queryFn: async ({ signal }) => {
      const response = await fetch(`/api/admin/growth?${queryString}`, { cache: 'no-store', signal });
      if ([401, 403].includes(response.status)) {
        window.location.replace('/login?redirect=%2Fadmin%2Fdashboard');
      }
      if (!response.ok) throw new Error();
      return response.json();
    },
    placeholderData: keepPreviousData,
    staleTime: 20_000,
    retry: false,
  });

  const dateFormat = useMemo(() => new Intl.DateTimeFormat(locale, { dateStyle: 'medium', timeZone: 'UTC' }), [locale]);
  const numbers = useMemo(() => new Intl.NumberFormat(locale), [locale]);
  const today = dateInVietnam();

  return (
    <>
      <AdminSurface className="overflow-hidden">
        <AdminFilterBar>
          <div className="flex flex-wrap gap-1 rounded-full bg-circle-canvas p-1 dark:bg-circle-dark-canvas">
            {([7, 30, 90] as const).map((days) => {
              const expected = preset(days, days === 7 ? 'day' : 'week');
              const isActive = filters.from === expected.from && filters.to === expected.to && filters.groupBy === expected.groupBy;
              return (
                <button
                  key={days}
                  type="button"
                  aria-pressed={isActive}
                  className={`${adminButton} ${isActive ? 'border-circle-primary/40 bg-circle-primary/20 font-semibold text-circle-charcoal dark:border-circle-primary/40 dark:bg-circle-primary/20 dark:text-circle-primary' : 'border-transparent'}`}
                  onClick={() => {
                    setFilters(expected);
                    setQuery(expected);
                  }}
                >
                  {labels.days.replace('{count}', numbers.format(days))}
                </button>
              );
            })}
          </div>
          <label className="flex min-w-0 items-center gap-2 text-xs font-medium text-circle-slate dark:text-circle-dark-muted"><span className="shrink-0">{labels.from}</span><input className={control} type="date" required value={filters.from} max={filters.to} onChange={(event) => setFilters({ ...filters, from: event.target.value })} /></label>
          <label className="flex min-w-0 items-center gap-2 text-xs font-medium text-circle-slate dark:text-circle-dark-muted"><span className="shrink-0">{labels.to}</span><input className={control} type="date" required value={filters.to} min={filters.from} max={today} onChange={(event) => setFilters({ ...filters, to: event.target.value })} /></label>
          <AdminSelect label={labels.group} value={filters.groupBy} onChange={(value) => setFilters({ ...filters, groupBy: value as GroupBy })} options={(['day', 'week', 'month'] as const).map((value) => ({ value, label: labels[value] }))} />
          <button type="button" className={adminButton} onClick={() => { if (filters.from && filters.to && filters.from <= filters.to) setQuery(filters); }}>{labels.apply}</button>
        </AdminFilterBar>
        {isFetching && !isLoading && (
          <div aria-hidden="true" className="h-0.5 w-full overflow-hidden bg-circle-primary/15">
            <div className="h-full w-1/3 bg-circle-primary motion-safe:animate-pulse" />
          </div>
        )}
      </AdminSurface>
      {isError && !report ? (
        <AdminSurface className="mt-4 p-4"><div role="alert" className="flex flex-wrap items-center gap-3">
          <p>{labels.error}</p><button className={adminButton} type="button" onClick={() => { void refetch(); }}>{t.admin.retry}</button>
        </div></AdminSurface>
      ) : report ? (
        <div className={isFetching ? 'opacity-75 transition-opacity' : 'transition-opacity'}>
          <p className="mb-5 mt-4 text-xs text-circle-slate dark:text-circle-dark-muted">{labels.selectedRange} {safeFormatDate(query.from, dateFormat)} – {safeFormatDate(query.to, dateFormat)}</p>
          <section className="mb-6"><h2 className="mb-3 text-sm font-semibold">{labels.current}</h2>
            <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">{Object.entries(report.current).map(([key, count]) => <AdminMetricCard key={key} label={labels.currentLabels[key as keyof typeof report.current]} value={numbers.format(count)} href={currentLinks[key as keyof DashboardReport['current']]} />)}</div>
          </section>
          <h2 className="mb-3 text-sm font-semibold">{labels.activityTitle}</h2>
          <div className="mb-5 grid grid-cols-2 gap-3 lg:grid-cols-4">
            {Object.entries(report.activity).map(([key, count]) => <AdminMetricCard key={key} label={labels.features[key as keyof typeof report.activity]} value={numbers.format(count)} href={activityLinks[key as keyof DashboardReport['activity']]} />)}
          </div>
          <GrowthChart rows={report.rows} from={query.from} to={query.to} locale={locale} />
          <h2 className="mb-3 flex items-center gap-1 text-sm font-semibold">{labels.periodTitle}<MetricInfo label={labels.metricDefinitions} description={labels.definition} /></h2>
          <GrowthTable rows={report.rows} locale={locale} />
        </div>
      ) : (
        <div role="status" aria-label={t.common.loading} className="mt-5 space-y-4">
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            {[0, 1, 2, 3].map((i) => <div key={i} className="h-24 rounded-2xl bg-circle-wash motion-safe:animate-pulse dark:bg-circle-dark-wash" />)}
          </div>
          <div className="h-56 rounded-2xl bg-circle-wash motion-safe:animate-pulse dark:bg-circle-dark-wash" />
        </div>
      )}
    </>
  );
}
