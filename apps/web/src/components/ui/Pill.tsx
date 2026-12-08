import type { ReactNode } from 'react';

interface PillProps {
  children: ReactNode;
  onClick?: () => void;
  variant?: 'glass' | 'primary' | 'tint' | 'success' | 'warning' | 'muted';
  size?: 'md' | 'sm';
  active?: boolean;
  disabled?: boolean;
  title?: string;
  className?: string;
  align?: 'center' | 'between' | 'start';
  dense?: boolean;
  segment?: boolean;
}

const GLASS_SURFACE =
  'backdrop-blur-xl bg-circle-canvas/92 dark:bg-circle-dark-surface/90 border border-circle-hairline dark:border-circle-dark-hairline shadow-sm';
const PRIMARY = 'bg-circle-primary dark:bg-circle-dark-primary text-circle-charcoal';
const COLORS = {
  glass: `${GLASS_SURFACE} text-circle-charcoal dark:text-circle-dark-text`,
  primary: PRIMARY,
  tint: 'bg-circle-wash dark:bg-circle-dark-wash border border-circle-sage/30 dark:border-circle-dark-primary/30 text-circle-sage dark:text-circle-dark-primary',
  success: 'bg-circle-success/10 border border-circle-success/20 text-circle-success dark:text-circle-dark-success',
  warning: 'bg-circle-warning/10 border border-circle-warning/20 text-circle-warning dark:text-circle-dark-warning',
  muted: 'bg-circle-surface dark:bg-circle-dark-elevated border border-circle-hairline dark:border-circle-dark-hairline text-circle-slate dark:text-circle-dark-muted',
};
const ALIGN = {
  center: 'justify-center',
  between: 'justify-between',
  start: 'justify-start',
};

export function Pill({
  children,
  onClick,
  variant = 'glass',
  size = 'md',
  active,
  disabled,
  title,
  className = '',
  align = 'center',
  dense,
  segment,
}: PillProps) {
  const appearance = active ? PRIMARY : segment
    ? 'text-circle-slate dark:text-circle-dark-muted hover:text-circle-charcoal dark:hover:text-circle-dark-text'
    : COLORS[variant];
  const sizing = segment ? 'min-h-8 gap-1.5 text-xs'
    : size === 'sm' ? 'min-h-7 gap-1 text-xs' : 'min-h-9 gap-1.5 text-xs sm:text-sm';
  const padding = dense || size === 'sm' ? 'px-2.5' : 'px-3.5';
  const interactive = onClick
    ? 'cursor-pointer transition-colors hover:brightness-95 dark:hover:brightness-110 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-circle-primary disabled:opacity-50 disabled:cursor-not-allowed'
    : '';

  const classes = `inline-flex items-center rounded-full font-bold shrink-0 whitespace-nowrap ${ALIGN[align]} ${sizing} ${padding} ${appearance} ${interactive} ${className}`;

  if (onClick) {
    return (
      <button type="button" onClick={onClick} disabled={disabled} aria-pressed={active} title={title} className={classes}>
        {children}
      </button>
    );
  }

  return <span title={title} className={classes}>{children}</span>;
}

export function PillSegment(props: Pick<
  PillProps,
  'children' | 'onClick' | 'active' | 'title' | 'className'
>) {
  return <Pill {...props} active={props.active ?? false} segment />;
}

export function PillGroup({
  children,
  className = '',
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <div className={`pointer-events-auto inline-flex items-center rounded-full p-1 shrink-0 ${GLASS_SURFACE} ${className}`}>
      {children}
    </div>
  );
}
