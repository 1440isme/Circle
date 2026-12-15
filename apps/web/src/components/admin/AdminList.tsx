'use client';

import { ChevronLeft, ChevronRight, Search, SlidersHorizontal } from 'lucide-react';
import { memo, type FormEventHandler, type ReactNode } from 'react';
import Link from 'next/link';
import { useLanguageStore } from '../../stores/language.store';

export const adminControl = 'h-9 min-w-0 rounded-xl border border-circle-hairline bg-circle-canvas/60 px-3 text-[13px] outline-none transition-colors focus-visible:ring-2 focus-visible:ring-circle-primary/40 disabled:opacity-50 dark:border-circle-dark-hairline dark:bg-circle-dark-canvas';
export const adminButton = 'h-9 min-w-0 rounded-full border border-circle-hairline bg-circle-canvas/60 px-4 text-[13px] font-medium inline-flex items-center justify-center gap-2 outline-none transition-colors hover:bg-black/[0.04] focus-visible:ring-2 focus-visible:ring-circle-primary/40 disabled:opacity-50 dark:border-circle-dark-hairline dark:bg-circle-dark-canvas dark:hover:bg-white/[0.06] cursor-pointer';

export function exportAdminCsv(filename: string, headers: string[], rows: (string | number | null | undefined)[][]) {
  const escape = (cell: string | number | null | undefined) => {
    const raw = cell == null ? '' : String(cell);
    return `"${raw.replace(/"/g, '""')}"`;
  };
  const csv = [headers.map(escape).join(','), ...rows.map((row) => row.map(escape).join(','))].join('\r\n');
  const blob = new Blob([`\uFEFF${csv}`], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}

export function AdminFilterBar({ children, onSubmit, search, actions }: {
  children?: ReactNode;
  onSubmit?: FormEventHandler<HTMLFormElement>;
  search?: { value: string; placeholder: string; onChange: (value: string) => void };
  actions?: ReactNode;
}) {
  const t = useLanguageStore((state) => state.t);
  const content = <>
    <SlidersHorizontal size={16} aria-hidden="true" className="hidden shrink-0 text-circle-slate dark:text-circle-dark-muted sm:block" />
    {search && <label className="relative min-w-0 flex-1 sm:min-w-56 sm:max-w-sm">
      <span className="sr-only">{search.placeholder}</span>
      <Search size={16} aria-hidden="true" className="pointer-events-none absolute left-3 top-3 text-circle-slate dark:text-circle-dark-muted" />
      <input type="search" maxLength={120} className={`w-full pl-9 ${adminControl}`} value={search.value} placeholder={search.placeholder} onChange={(event) => search.onChange(event.target.value)} />
    </label>}
    {children}
    {onSubmit && <button type="submit" className={adminButton}>{t.admin.search}</button>}
    {actions && <div className="flex flex-wrap items-center gap-2 sm:ml-auto">{actions}</div>}
  </>;
  const style = 'flex flex-wrap items-center gap-3 border-b border-circle-hairline bg-circle-surface px-4 py-3 dark:border-circle-dark-hairline dark:bg-circle-dark-surface';
  return onSubmit ? <form className={style} onSubmit={onSubmit}>{content}</form> : <div className={style}>{content}</div>;
}

export function AdminSelect({ label, value, onChange, options }: {
  label: string; value: string; onChange: (value: string) => void;
  options: readonly { value: string; label: string }[];
}) {
  return <label className="flex min-w-0 items-center gap-2 text-xs font-medium text-circle-slate dark:text-circle-dark-muted">
    <span className="shrink-0">{label}</span><select className={`${adminControl} max-w-full cursor-pointer text-circle-charcoal dark:text-circle-dark-text`} value={value} onChange={(event) => onChange(event.target.value)}>
      {options.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
    </select>
  </label>;
}

export function AdminBadge({ children, tone = 'neutral' }: { children: ReactNode; tone?: 'neutral' | 'active' | 'danger' }) {
  return <span className={`inline-flex max-w-full items-center rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${tone === 'danger' ? 'border-circle-danger/25 bg-circle-danger/10 text-circle-danger dark:text-circle-dark-danger' : tone === 'active' ? 'border-circle-primary/30 bg-circle-primary/15 text-circle-charcoal dark:text-circle-primary' : 'border-circle-hairline bg-black/[0.03] text-circle-slate dark:border-circle-dark-hairline dark:bg-white/[0.05] dark:text-circle-dark-muted'}`}>{children}</span>;
}

export interface AdminColumn<T> { key: string; label: string; render: (item: T) => ReactNode; primary?: boolean }

function AdminTableRowRaw<T extends { id: string }>({ item, columns }: { item: T; columns: readonly AdminColumn<T>[] }) {
  return (
    <tr className="transition-colors hover:bg-circle-wash/40 dark:hover:bg-circle-dark-wash/40">
      {columns.map((column) => <td key={column.key} className={`px-5 py-3 ${column.primary ? 'font-medium' : ''}`}>{column.render(item)}</td>)}
    </tr>
  );
}
const AdminTableRow = memo(AdminTableRowRaw) as typeof AdminTableRowRaw;

function AdminMobileCardRaw<T extends { id: string }>({ item, columns }: { item: T; columns: readonly AdminColumn<T>[] }) {
  return (
    <li className="space-y-3 p-4">
      {columns.filter((column) => column.primary).map((column) => <div key={column.key} className="font-medium">{column.render(item)}</div>)}
      <dl className="grid grid-cols-2 gap-3">{columns.filter((column) => !column.primary).map((column) => <div key={column.key} className="min-w-0"><dt className="mb-1 text-xs text-circle-slate dark:text-circle-dark-muted">{column.label}</dt><dd className="break-words text-sm">{column.render(item)}</dd></div>)}</dl>
    </li>
  );
}
const AdminMobileCard = memo(AdminMobileCardRaw) as typeof AdminMobileCardRaw;

export function AdminList<T extends { id: string }>({
  columns, items, loading, fetching, error, onRetry, toolbar, page, hasNext, onPageChange,
}: {
  columns: readonly AdminColumn<T>[]; items: T[]; loading?: boolean; fetching?: boolean; error?: boolean; onRetry: () => void;
  toolbar: ReactNode; page: number; hasNext: boolean; onPageChange: (page: number) => void;
}) {
  const { t, locale } = useLanguageStore();
  return <section className="relative overflow-hidden rounded-2xl border border-circle-hairline bg-white dark:border-circle-dark-hairline dark:bg-circle-dark-surface">
    {toolbar}
    {fetching && !loading && (
      <div aria-hidden="true" className="h-0.5 w-full overflow-hidden bg-circle-primary/15">
        <div className="h-full w-1/3 bg-circle-primary motion-safe:animate-pulse" />
      </div>
    )}
    {error ? <div role="alert" className="flex flex-wrap items-center gap-3 px-5 py-10 text-sm"><p>{t.admin.error}</p><button className={adminButton} onClick={onRetry}>{t.admin.retry}</button></div> :
      loading ? <div role="status" aria-label={t.common.loading} className="space-y-4 p-5">{[0, 1, 2].map((row) => <div key={row} className="h-12 rounded-lg bg-circle-wash motion-safe:animate-pulse dark:bg-circle-dark-wash" />)}</div> :
      !items.length ? <p className="px-5 py-16 text-center text-sm text-circle-slate dark:text-circle-dark-muted">{t.admin.empty}</p> : <div className={fetching ? 'opacity-70 transition-opacity' : 'transition-opacity'}>
        <table className="hidden w-full text-left text-sm md:table">
          <thead className="border-b border-circle-hairline bg-circle-canvas/60 text-xs text-circle-slate dark:border-circle-dark-hairline dark:bg-circle-dark-canvas/60 dark:text-circle-dark-muted">
            <tr>{columns.map((column) => <th key={column.key} scope="col" className="px-5 py-3 font-medium">{column.label}</th>)}</tr>
          </thead>
          <tbody className="divide-y divide-circle-hairline dark:divide-circle-dark-hairline">
            {items.map((item) => <AdminTableRow key={item.id} item={item} columns={columns} />)}
          </tbody>
        </table>
        <ul className="divide-y divide-circle-hairline dark:divide-circle-dark-hairline md:hidden">
          {items.map((item) => <AdminMobileCard key={item.id} item={item} columns={columns} />)}
        </ul>
      </div>}
    <footer className="flex items-center justify-between gap-3 border-t border-circle-hairline px-4 py-3 text-xs text-circle-slate dark:border-circle-dark-hairline dark:text-circle-dark-muted">
      <span>{t.admin.pageLabel.replace('{page}', new Intl.NumberFormat(locale).format(page))}</span>
      <div className="flex gap-2">
        <button type="button" className={adminButton} disabled={loading || fetching || page <= 1} aria-label={t.admin.previous} onClick={() => onPageChange(page - 1)}><ChevronLeft size={16} aria-hidden="true" /></button>
        <button type="button" className={adminButton} disabled={loading || fetching || !hasNext} aria-label={t.admin.next} onClick={() => onPageChange(page + 1)}><ChevronRight size={16} aria-hidden="true" /></button>
      </div>
    </footer>
  </section>;
}

export function AdminDetailLayout({ backHref, backLabel, eyebrow, title, badges, actions, children, aside }: {
  backHref: string; backLabel: string; eyebrow?: string; title: ReactNode; badges?: ReactNode;
  actions?: ReactNode; children: ReactNode; aside?: ReactNode;
}) {
  return <div className="space-y-5">
    <Link href={backHref} className="inline-flex min-h-11 items-center gap-2 rounded-md text-sm font-medium hover:underline focus-visible:outline-circle-primary">
      <ChevronLeft size={16} aria-hidden="true" />{backLabel}
    </Link>
    <AdminSurface className="flex flex-wrap items-center justify-between gap-3 p-4 sm:p-6">
      <div className="min-w-0">
        <h2 className="break-words text-2xl font-semibold tracking-tight">{title}</h2>
        {eyebrow && <p className="mt-1 break-words text-sm text-circle-slate dark:text-circle-dark-muted">{eyebrow}</p>}
      </div>
      {(badges || actions) && <div className="flex flex-wrap items-center gap-3">{badges}{actions}</div>}
    </AdminSurface>
    {aside ? <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_18rem]">
      <div className="min-w-0">{children}</div>
      <aside className="min-w-0">{aside}</aside>
    </div> : children}
  </div>;
}

export function AdminKindBadge({ children }: { children: ReactNode }) {
  return <span className="inline-flex min-h-6 items-center rounded-full border border-circle-primary/25 bg-circle-primary/10 px-2.5 py-0.5 text-[11px] font-semibold leading-4 text-circle-charcoal dark:text-circle-dark-text">{children}</span>;
}

export function AdminSurface({ children, className = '' }: { children: ReactNode; className?: string }) { return <section className={`rounded-2xl border border-circle-hairline bg-white dark:border-circle-dark-hairline dark:bg-circle-dark-surface ${className}`}>{children}</section>; }
export function AdminMetricCard({ label, value, href }: { label: string; value: ReactNode; href?: string }) {
  const content = <>
    <p className="text-xs font-medium text-circle-slate dark:text-circle-dark-muted">{label}</p>
    <p className={`mt-1.5 text-2xl font-bold tracking-tight tabular-nums ${href ? 'pr-7' : ''}`}>{value}</p>
  </>;

  return <AdminSurface className="relative overflow-hidden">
    {href ? (
      <Link href={href} className="block h-full rounded-2xl p-4 transition-colors hover:bg-black/[0.02] focus-visible:outline-circle-primary dark:hover:bg-white/[0.03] sm:p-5">
        {content}
        <ChevronRight size={16} className="absolute bottom-4 right-4 text-circle-slate dark:text-circle-dark-muted" aria-hidden="true" />
      </Link>
    ) : <div className="p-4 sm:p-5">{content}</div>}
  </AdminSurface>;
}
