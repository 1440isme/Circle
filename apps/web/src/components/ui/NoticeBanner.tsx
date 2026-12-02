import React from 'react';
import { AlertCircle, CheckCircle2, Info, X } from 'lucide-react';

/**
 * NoticeBanner — the single shared inline notice (web) for error, success
 * and info messages at the top of a view. Replaces the per-view rose/emerald
 * banner copies. For transient toast-style notices inside chat, the views
 * keep their floating pill; this banner is for persistent in-flow messages.
 */

export type NoticeVariant = 'error' | 'success' | 'info';

const VARIANT_CLASSES: Record<NoticeVariant, string> = {
  error:
    'border-rose-500/30 bg-rose-500/10 text-rose-600 dark:text-rose-400',
  success:
    'border-emerald-500/30 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400',
  info: 'border-circle-primary/30 bg-circle-primary/10 text-circle-sage dark:text-circle-dark-primary',
};

const VARIANT_ICONS: Record<NoticeVariant, React.ReactNode> = {
  error: <AlertCircle className="h-4 w-4 shrink-0" />,
  success: <CheckCircle2 className="h-4 w-4 shrink-0" />,
  info: <Info className="h-4 w-4 shrink-0" />,
};

export function NoticeBanner({
  variant = 'info',
  children,
  onClose,
  className = '',
}: {
  variant?: NoticeVariant;
  children: React.ReactNode;
  onClose?: () => void;
  className?: string;
}) {
  return (
    <div
      role={variant === 'error' ? 'alert' : 'status'}
      className={`flex items-center justify-between gap-2 rounded-2xl border px-4 py-2.5 text-xs font-semibold shadow-sm animate-fade-in ${VARIANT_CLASSES[variant]} ${className}`}
    >
      <div className="flex items-center gap-2 min-w-0">
        {VARIANT_ICONS[variant]}
        <span className="min-w-0">{children}</span>
      </div>
      {onClose && (
        <button
          type="button"
          onClick={onClose}
          aria-label="Dismiss"
          className="p-1 shrink-0 rounded-full hover:bg-black/5 dark:hover:bg-white/10 transition-colors cursor-pointer"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      )}
    </div>
  );
}
