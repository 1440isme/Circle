import React from 'react';
import { Loader2 } from 'lucide-react';

/**
 * Button — the single shared button for common actions across the web app.
 *
 * Design language: iOS 26/27 — capsule shape, bold label, soft shadow on
 * filled variants, springy press feedback (active:scale-95). Formalizes the
 * de-facto standard that ConfirmModal and the tool-tab modals converged on
 * (ghost cancel + filled confirm pairs) so new surfaces stop hand-rolling
 * their own copies.
 *
 * Variants:
 * - `primary`: filled brand button (confirm / main CTA).
 * - `secondary`: glass surface button (toolbar / neutral confirm).
 * - `ghost`: text-only button (cancel in dialogs).
 * - `danger`: filled destructive button.
 * - `dangerGhost`: text destructive button (delete in dialogs).
 */

export type ButtonVariant =
  | 'primary'
  | 'secondary'
  | 'ghost'
  | 'danger'
  | 'dangerGhost'
  | 'warning';
export type ButtonSize = 'sm' | 'md' | 'lg';

interface ButtonProps {
  children: React.ReactNode;
  onClick?: () => void;
  variant?: ButtonVariant;
  size?: ButtonSize;
  disabled?: boolean;
  loading?: boolean;
  title?: string;
  type?: 'button' | 'submit';
  className?: string;
}

const SIZE_CLASSES: Record<ButtonSize, string> = {
  sm: 'h-9 px-4 text-xs sm:text-sm gap-1.5',
  md: 'h-11 px-5 text-sm gap-2',
  lg: 'h-12 px-6 text-sm gap-2',
};

const VARIANT_CLASSES: Record<ButtonVariant, string> = {
  primary:
    'bg-circle-primary hover:bg-circle-sage text-white shadow-sm border border-circle-hairline/60 dark:border-white/12',
  secondary:
    'backdrop-blur-xl bg-white/92 dark:bg-circle-dark-surface/90 border border-circle-hairline/80 dark:border-white/12 shadow-sm text-circle-charcoal dark:text-circle-dark-text hover:bg-circle-wash dark:hover:bg-circle-dark-wash',
  ghost:
    'text-circle-slate dark:text-circle-dark-muted hover:bg-circle-wash dark:hover:bg-circle-dark-hover hover:text-circle-charcoal dark:hover:text-white',
  danger: 'bg-rose-500 hover:bg-rose-600 text-white shadow-sm',
  dangerGhost: 'text-rose-500 hover:bg-rose-500/10',
  warning: 'bg-amber-600 hover:bg-amber-700 text-white shadow-sm',
};

export function Button({
  children,
  onClick,
  variant = 'primary',
  size = 'md',
  disabled = false,
  loading = false,
  title,
  type = 'button',
  className = '',
}: ButtonProps) {
  return (
    <button
      type={type}
      onClick={onClick}
      disabled={disabled || loading}
      title={title}
      className={`inline-flex items-center justify-center rounded-full font-bold transition-all active:scale-95 cursor-pointer disabled:opacity-50 disabled:pointer-events-none shrink-0 select-none ${SIZE_CLASSES[size]} ${VARIANT_CLASSES[variant]} ${className}`}
    >
      {loading && <Loader2 className="h-4 w-4 animate-spin shrink-0" />}
      {children}
    </button>
  );
}
