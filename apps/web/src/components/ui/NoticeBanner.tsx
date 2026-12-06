import React from 'react';
import { AlertCircle, CheckCircle2, Info, X } from 'lucide-react';
import { IconButton } from './IconButton';
import { Button } from './Button';

export type NoticeVariant = 'error' | 'success' | 'info';

const VARIANT_CLASSES: Record<NoticeVariant, string> = {
  error:
    'border-circle-coral/30 bg-circle-coral/10 text-circle-coral dark:border-circle-dark-hairline dark:bg-circle-dark-surface dark:text-[color:var(--mk-danger)]',
  success:
    'border-circle-primary/30 bg-circle-wash text-circle-sage dark:border-circle-dark-hairline dark:bg-circle-dark-surface dark:text-circle-dark-primary',
  info:
    'border-circle-hairline bg-circle-surface text-circle-charcoal dark:border-circle-dark-hairline dark:bg-circle-dark-surface dark:text-circle-dark-text',
};

const ICONS = {
  error: AlertCircle,
  success: CheckCircle2,
  info: Info,
};

export function NoticeBanner({
  variant = 'info',
  message,
  actionLabel,
  onAction,
  closeLabel,
  onClose,
  className = '',
}: {
  variant?: NoticeVariant;
  message: string;
  actionLabel?: string;
  onAction?: () => void;
  closeLabel?: string;
  onClose?: () => void;
  className?: string;
}) {
  const Icon = ICONS[variant];

  return (
    <div
      role={variant === 'error' ? 'alert' : 'status'}
      aria-live={variant === 'error' ? 'assertive' : 'polite'}
      className={`flex items-center gap-3 rounded-2xl border px-3.5 py-2.5 text-sm ${VARIANT_CLASSES[variant]} ${className}`}
    >
      <Icon aria-hidden="true" className="h-4 w-4 shrink-0" />
      <p className="min-w-0 flex-1 break-words">{message}</p>
      {actionLabel && onAction ? (
        <Button size="sm" variant={variant === 'error' ? 'dangerGhost' : 'ghost'} onClick={onAction}>
          {actionLabel}
        </Button>
      ) : null}
      {closeLabel && onClose ? (
        <IconButton
          aria-label={closeLabel}
          title={closeLabel}
          icon={<X aria-hidden="true" className="h-4 w-4" />}
          size="sm"
          onClick={onClose}
        />
      ) : null}
    </div>
  );
}
