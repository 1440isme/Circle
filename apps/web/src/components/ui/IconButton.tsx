import React from 'react';

/**
 * IconButton — the single shared round icon button (web).
 *
 * iOS 26/27 language: perfect circle, glass surface with hairline border and
 * soft shadow (the form the tool tabs converged on), springy press feedback.
 * `tone="danger"` switches the hover state to rose for destructive actions.
 * `variant="plain"` drops the glass surface for buttons that sit on an
 * already-elevated surface (cards, menus).
 */

export type IconButtonSize = 'sm' | 'md' | 'lg';
export type IconButtonVariant = 'glass' | 'plain' | 'solid';

interface IconButtonProps {
  children: React.ReactNode;
  onClick?: () => void;
  size?: IconButtonSize;
  variant?: IconButtonVariant;
  tone?: 'default' | 'danger';
  /** Selected/toggled state — applies the shared primary tint.
   * Designed for the `plain` variant (header/menu icon buttons). */
  active?: boolean;
  disabled?: boolean;
  title?: string;
  ariaLabel?: string;
  className?: string;
}

const SIZE_CLASSES: Record<IconButtonSize, string> = {
  sm: 'h-8 w-8',
  md: 'h-9 w-9',
  lg: 'h-10 w-10',
};

const VARIANT_CLASSES: Record<IconButtonVariant, string> = {
  glass:
    'backdrop-blur-xl bg-white/92 dark:bg-circle-dark-surface/90 border border-circle-hairline/80 dark:border-white/12 shadow-sm text-circle-slate dark:text-circle-dark-muted hover:bg-circle-wash dark:hover:bg-circle-dark-wash hover:text-circle-charcoal dark:hover:text-white',
  plain:
    'text-circle-slate dark:text-circle-dark-muted hover:bg-circle-wash dark:hover:bg-circle-dark-hover hover:text-circle-charcoal dark:hover:text-white',
  solid:
    'bg-circle-primary hover:bg-circle-sage text-white shadow-sm',
};

/** Active (toggled) form of the plain variant — replaces its colors entirely
 * so no conflicting text/background utilities are emitted together. */
const PLAIN_ACTIVE_CLASSES =
  'bg-circle-primary/15 text-circle-sage dark:text-circle-dark-primary hover:bg-circle-primary/25';

export function IconButton({
  children,
  onClick,
  size = 'md',
  variant = 'glass',
  tone = 'default',
  active = false,
  disabled = false,
  title,
  ariaLabel,
  className = '',
}: IconButtonProps) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      title={title}
      aria-label={ariaLabel || title}
      aria-pressed={active || undefined}
      className={`inline-flex items-center justify-center rounded-full transition-all active:scale-95 cursor-pointer disabled:opacity-50 disabled:pointer-events-none shrink-0 ${SIZE_CLASSES[size]} ${
        active && variant === 'plain' ? PLAIN_ACTIVE_CLASSES : VARIANT_CLASSES[variant]
      } ${
        tone === 'danger' ? 'hover:bg-rose-500/10 hover:text-rose-500 dark:hover:text-rose-400' : ''
      } ${
        active && variant !== 'plain'
          ? 'bg-circle-primary/15 text-circle-sage dark:text-circle-dark-primary hover:bg-circle-primary/25'
          : ''
      } ${className}`}
    >
      {children}
    </button>
  );
}
