'use client';

import { useEffect, useId, useState } from 'react';
import { Info } from 'lucide-react';
import { createPortal } from 'react-dom';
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
  const close = () => setAnchor(undefined);

  useEffect(() => {
    if (!anchor) return;
    window.addEventListener('scroll', close, true);
    window.addEventListener('resize', close);
    return () => {
      window.removeEventListener('scroll', close, true);
      window.removeEventListener('resize', close);
    };
  }, [anchor]);

  return <>
    <button
      type="button"
      aria-label={label}
      aria-describedby={id}
      className="inline-grid min-h-7 min-w-7 shrink-0 place-items-center rounded-md text-circle-slate hover:bg-circle-wash focus-visible:outline-circle-primary dark:text-circle-dark-muted dark:hover:bg-circle-dark-wash"
      onMouseEnter={(event) => setAnchor(event.currentTarget.getBoundingClientRect())}
      onMouseLeave={close}
      onFocus={(event) => setAnchor(event.currentTarget.getBoundingClientRect())}
      onBlur={close}
      onClick={(event) => setAnchor(event.currentTarget.getBoundingClientRect())}
      onKeyDown={(event) => { if (event.key === 'Escape') close(); }}
    ><Info size={15} aria-hidden="true" /></button>
    <span id={id} className="sr-only">{description}</span>
    {anchor && createPortal(
      <div aria-hidden="true" className="pointer-events-none fixed z-50 rounded-lg border border-circle-hairline bg-circle-surface p-3 text-left text-xs font-normal leading-relaxed text-circle-charcoal shadow-lg dark:border-circle-dark-hairline dark:bg-circle-dark-surface dark:text-circle-dark-text"
        style={{ width: 'min(22rem, calc(100vw - 24px))', left: Math.max(12, Math.min(anchor.left, window.innerWidth - 364)), ...(anchor.bottom < window.innerHeight - 180 ? { top: anchor.bottom + 6 } : { bottom: window.innerHeight - anchor.top + 6 }) }}
      >{description}</div>, document.body)}
  </>;
}

export function AdminDashboard() {
  const { t, locale } = useLanguageStore();
  const labels = t.admin.growthReport;
  const [filters, setFilters] = useState(() => preset(30, 'week'));
  const [query, setQuery] = useState(filters);
  const [revision, setRevision] = useState(0);
  const [report, setReport] = useState<DashboardReport>();
  const [error, setError] = useState(false);
  useEffect(() => {
    const controller = new AbortController();
    setReport(undefined);
    setError(false);
    fetch(`/api/admin/growth?${new URLSearchParams(query)}`, { cache: 'no-store', signal: controller.signal })
      .then((response) => {
        if ([401, 403].includes(response.status)) window.location.replace('/login?redirect=%2Fadmin%2Fdashboard');
        if (!response.ok) throw new Error();
        return response.json();
      })
      .then((data: DashboardReport) => { if (!controller.signal.aborted) setReport(data); })
      .catch(() => { if (!controller.signal.aborted) setError(true); });
    return () => controller.abort();
  }, [query, revision]);

  const dateFormat = new Intl.DateTimeFormat(locale, { dateStyle: 'medium', timeZone: 'UTC' });
  const numbers = new Intl.NumberFormat(locale);
  const peak = Math.max(1, ...(report?.rows.map((row) => Math.max(row.signups, row.newCircles)) ?? []));
  const percentage = new Intl.NumberFormat(locale, rateFormat);
  const formatRate = (count: number, eligible: number) =>
    eligible ? `${percentage.format(count / eligible)} (${numbers.format(count)}/${numbers.format(eligible)})` : '—';
  return (
    <>
      
      <AdminSurface className="overflow-hidden">
        <AdminFilterBar>
          <div className="flex flex-wrap gap-1 rounded-full bg-circle-canvas p-1 dark:bg-circle-dark-canvas">
            {([7, 30, 90] as const).map((days) => <button key={days} type="button" className={`${adminButton} border-transparent`} onClick={() => {
              const range = preset(days, days === 7 ? 'day' : 'week');
              setFilters(range); setQuery(range);
            }}>{labels.days.replace('{count}', numbers.format(days))}</button>)}
          </div>
          <label className="flex min-w-0 items-center gap-2 text-xs font-medium text-circle-slate dark:text-circle-dark-muted">{labels.from}<input className={control} type="date" required value={filters.from} max={filters.to} onChange={(event) => setFilters({ ...filters, from: event.target.value })} /></label>
          <label className="flex min-w-0 items-center gap-2 text-xs font-medium text-circle-slate dark:text-circle-dark-muted">{labels.to}<input className={control} type="date" required value={filters.to} min={filters.from} max={dateInVietnam()} onChange={(event) => setFilters({ ...filters, to: event.target.value })} /></label>
          <AdminSelect label={labels.group} value={filters.groupBy} onChange={(value) => setFilters({ ...filters, groupBy: value as GroupBy })} options={(['day', 'week', 'month'] as const).map((value) => ({ value, label: labels[value] }))} />
          <button type="button" className={adminButton} onClick={() => { if (filters.from && filters.to && filters.from <= filters.to) setQuery(filters); }}>{labels.apply}</button>
        </AdminFilterBar>
      </AdminSurface>
      {error ? (
        <AdminSurface className="p-4"><div role="alert" className="flex flex-wrap items-center gap-3">
          <p>{labels.error}</p><button className={control} type="button" onClick={() => setRevision(revision + 1)}>{t.admin.retry}</button>
        </div></AdminSurface>
      ) : report ? (
        <><p className="mb-5 mt-4 text-xs text-circle-slate dark:text-circle-dark-muted">{labels.selectedRange} {dateFormat.format(new Date(query.from))} – {dateFormat.format(new Date(query.to))}</p>
        <section className="mb-6"><h2 className="mb-3 text-sm font-semibold">{labels.current}</h2>
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">{Object.entries(report.current).map(([key, count]) => <AdminMetricCard key={key} label={labels.currentLabels[key as keyof typeof report.current]} value={numbers.format(count)} href={currentLinks[key as keyof DashboardReport['current']]} />)}</div>
        </section>
        <h2 className="mb-3 text-sm font-semibold">{labels.activityTitle}</h2>
        <div className="mb-5 grid grid-cols-2 gap-3 lg:grid-cols-4">
          {Object.entries(report.activity).map(([key, count]) => <AdminMetricCard key={key} label={labels.features[key as keyof typeof report.activity]} value={numbers.format(count)} href={activityLinks[key as keyof DashboardReport['activity']]} />)}
        </div>
        <AdminSurface className="mb-6 p-4 sm:p-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="flex items-center gap-1 font-semibold">{labels.periodTitle}<MetricInfo label={labels.metricDefinitions} description={labels.definition} /></h2>
            <div className="flex gap-4 text-xs"><span className="flex items-center gap-2"><span className="h-2 w-2 rounded-full bg-circle-primary" />{labels.signups}</span><span className="flex items-center gap-2"><span className="h-2 w-2 rounded-full bg-circle-slate dark:bg-circle-dark-muted" />{labels.newCircles}</span></div>
          </div>
          <div className="mt-5 overflow-x-auto">
            <ol className="flex h-40 items-stretch gap-3 border-b border-circle-hairline dark:border-circle-dark-hairline">
              {report.rows.map((row) => <li key={row.period} className="flex min-w-8 flex-1 flex-col justify-end" title={`${dateFormat.format(new Date(row.period))}: ${labels.signups} ${row.signups}, ${labels.newCircles} ${row.newCircles}`}>
                <div className="flex h-full items-end justify-center gap-1" aria-hidden="true">
                  <div className="w-3 min-h-px rounded-t bg-circle-primary" style={{height: `${row.signups / peak * 100}%`}} />
                  <div className="w-3 min-h-px rounded-t bg-circle-slate dark:bg-circle-dark-muted" style={{height: `${row.newCircles / peak * 100}%`}} />
                </div>
                <span className="sr-only">{dateFormat.format(new Date(row.period))} {labels.signups} {numbers.format(row.signups)} {labels.newCircles} {numbers.format(row.newCircles)}</span>
              </li>)}
            </ol>
            <div className="mt-2 flex justify-between text-xs text-circle-slate dark:text-circle-dark-muted"><span>{dateFormat.format(new Date(query.from))}</span><span>{dateFormat.format(new Date(query.to))}</span></div>
          </div>
        </AdminSurface>
        <h2 className="mb-3 flex items-center gap-1 text-sm font-semibold">{labels.periodTitle}<MetricInfo label={labels.metricDefinitions} description={labels.definition} /></h2>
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
              {report.rows.map((row) => (
                <tr key={row.period}>
                  <td className="px-3 py-3 sm:px-5"><time dateTime={row.period}>{dateFormat.format(new Date(row.period))}</time></td>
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
        </>
      ) : <p role="status">{t.common.loading}</p>}
    </>
  );
}
