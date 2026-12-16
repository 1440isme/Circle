import React from 'react';
import { LoaderCircle } from 'lucide-react';

export type ButtonVariant =
  | 'primary'
  | 'secondary'
  | 'outline'
  | 'ghost'
  | 'danger'
  | 'dangerGhost'
  | 'warning';
export type ButtonSize = 'sm' | 'md' | 'lg';

interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  loading?: boolean;
}

const SIZE_CLASSES: Record<ButtonSize, string> = {
  sm: 'min-h-11 px-4 text-xs sm:text-sm',
  md: 'min-h-11 px-5 text-sm',
  lg: 'min-h-12 px-6 text-sm',
};

const VARIANT_CLASSES: Record<ButtonVariant, string> = {
  primary:
    'border border-transparent bg-circle-primary text-circle-charcoal hover:bg-circle-primary-hover dark:bg-circle-dark-primary dark:text-circle-dark-canvas',
  secondary:
    'border border-circle-hairline bg-circle-surface text-circle-charcoal hover:bg-circle-wash dark:border-circle-dark-hairline dark:bg-circle-dark-surface dark:text-circle-dark-text dark:hover:bg-circle-dark-wash',
  outline:
    'border border-circle-hairline text-circle-charcoal hover:bg-circle-wash dark:border-circle-dark-hairline dark:text-circle-dark-text dark:hover:bg-circle-dark-wash',
  ghost:
    'border border-transparent text-circle-charcoal hover:bg-circle-wash dark:text-circle-dark-text dark:hover:bg-circle-dark-wash',
  danger:
    'border border-transparent bg-[color:var(--mk-danger)] text-white dark:text-circle-dark-canvas hover:opacity-90',
  dangerGhost:
    'border border-transparent text-[color:var(--mk-danger)] hover:bg-circle-coral/10 dark:hover:bg-circle-dark-wash',
  warning:
    'border border-transparent bg-[color:var(--glass-warning)] text-white hover:opacity-90 dark:text-circle-dark-canvas',
};

export function Button({
  variant = 'primary',
  size = 'md',
  loading = false,
  disabled,
  className = '',
  children,
  type = 'button',
  ...props
}: ButtonProps) {
  return (
    <button
      {...props}
      type={type}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      className={`inline-flex shrink-0 select-none items-center justify-center gap-2 whitespace-nowrap rounded-2xl font-semibold shadow-sm transition-transform active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-circle-primary/60 focus-visible:ring-offset-2 focus-visible:ring-offset-circle-canvas dark:focus-visible:ring-offset-circle-dark-canvas disabled:pointer-events-none disabled:opacity-50 motion-reduce:transform-none ${SIZE_CLASSES[size]} ${VARIANT_CLASSES[variant]} ${className}`}
    >
      {loading ? (
        <LoaderCircle
          aria-hidden="true"
          className="h-4 w-4 animate-spin motion-reduce:animate-none"
        />
      ) : null}
      {children}
    </button>
  );
}
