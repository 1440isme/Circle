import React from 'react';

/**
 * Pill — the single shared pill component for every tool tab (COL / chat UI consistency).
 *
 * The canonical form is the media (Albums) tab pill: h-9, fully rounded, glass
 * backdrop blur, hairline border, bold label. Planning detail pills and every
 * tab sub-pill must render through this component instead of hand-rolled
 * class strings so the design stays identical across tabs.
 *
 * Variants:
 * - `glass` (default): the canonical media pill form.
 * - `primary`: filled brand pill (main action in a toolbar).
 * - `success` / `warning` / `muted`: small status chips (settlement states...).
 *
 * `active` marks a selected filter pill (filled brand state).
 * Renders a <button> when `onClick` is provided, otherwise a <span>.
 */

export type PillVariant = 'glass' | 'primary' | 'tint' | 'success' | 'warning' | 'muted';
export type PillSize = 'md' | 'sm';

interface PillProps {
  children: React.ReactNode;
  onClick?: () => void;
  variant?: PillVariant;
  size?: PillSize;
  active?: boolean;
  disabled?: boolean;
  title?: string;
  className?: string;
  /** 'between' for dropdown-style pills (label left, chevron right); 'start' for field-like pills. */
  align?: 'center' | 'between' | 'start';
  /** Tighter horizontal padding for fixed-width dropdown pills. */
  dense?: boolean;
}

const SIZE_CLASSES: Record<PillSize, string> = {
  md: 'h-9 gap-1.5 text-xs sm:text-sm',
  sm: 'h-7 gap-1 text-xs',
};

const VARIANT_CLASSES: Record<PillVariant, string> = {
  glass:
    'backdrop-blur-xl bg-white/92 dark:bg-circle-dark-surface/90 border border-circle-hairline/80 dark:border-white/12 shadow-sm text-circle-charcoal dark:text-circle-dark-text hover:bg-circle-wash dark:hover:bg-circle-dark-wash',
  primary:
    'bg-circle-primary hover:bg-circle-sage text-white border border-circle-hairline/60 dark:border-white/12 shadow-sm',
  tint:
    'backdrop-blur-xl bg-circle-primary/15 border border-circle-primary/30 text-circle-primary dark:text-circle-dark-primary shadow-sm',
  success:
    'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20',
  warning: 'bg-amber-500/15 text-amber-600 dark:text-amber-400 border border-amber-500/20',
  muted:
    'bg-slate-500/15 text-circle-slate dark:text-circle-dark-muted border border-slate-500/20',
};

const ACTIVE_CLASSES =
  'bg-circle-primary hover:bg-circle-sage text-white border border-circle-hairline/60 dark:border-white/12 shadow-sm';

export function Pill({
  children,
  onClick,
  variant = 'glass',
  size = 'md',
  active = false,
  disabled = false,
  title,
  className = '',
  align = 'center',
  dense = false,
}: PillProps) {
  const classes = `inline-flex items-center ${
    align === 'between'
      ? 'justify-between'
      : align === 'start'
        ? 'justify-start'
        : 'justify-center'
  } rounded-full font-bold shrink-0 select-none ${SIZE_CLASSES[size]} ${
    dense ? 'px-2.5' : size === 'sm' ? 'px-2.5' : 'px-3.5'
  } ${
    active ? ACTIVE_CLASSES : VARIANT_CLASSES[variant]
  } ${
    onClick
      ? 'cursor-pointer transition-all active:scale-95 disabled:opacity-50 disabled:pointer-events-none'
      : ''
  } ${className}`;

  if (onClick) {
    return (
      <button
        type="button"
        onClick={onClick}
        disabled={disabled}
        title={title}
        className={classes}
      >
        {children}
      </button>
    );
  }

  return (
    <span title={title} className={classes}>
      {children}
    </span>
  );
}

/**
 * PillSegment — one segment inside a PillGroup (tab switcher item).
 * Active segment is filled with the brand color; inactive is muted text.
 */
export function PillSegment({
  children,
  onClick,
  active = false,
  title,
}: {
  children: React.ReactNode;
  onClick: () => void;
  active?: boolean;
  title?: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      title={title}
      className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-bold transition-all cursor-pointer ${
        active
          ? 'bg-circle-primary text-white shadow-xs'
          : 'text-circle-slate dark:text-circle-dark-muted hover:text-circle-charcoal dark:hover:text-circle-dark-text'
      }`}
    >
      {children}
    </button>
  );
}

/**
 * PillGroup — the segmented-control shell that wraps a row of tab sub-pills
 * (e.g. Albums view switcher, Calendar mode switcher). Same glass form as
 * Pill so segmented controls and standalone pills read as one family.
 */
export function PillGroup({
  children,
  className = '',
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div
      className={`pointer-events-auto inline-flex items-center p-1 rounded-full backdrop-blur-xl bg-white/92 dark:bg-circle-dark-surface/90 border border-circle-hairline/80 dark:border-white/12 shadow-sm shrink-0 ${className}`}
    >
      {children}
    </div>
  );
}
