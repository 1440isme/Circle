import React from 'react';

interface IconButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  icon: React.ReactNode;
  'aria-label': string;
  variant?: 'secondary' | 'ghost' | 'danger';
  size?: 'sm' | 'md';
}

const VARIANT_CLASSES = {
  secondary:
    'border border-circle-hairline bg-circle-surface text-circle-charcoal hover:bg-circle-wash dark:border-circle-dark-hairline dark:bg-circle-dark-surface dark:text-circle-dark-text dark:hover:bg-circle-dark-wash',
  ghost:
    'text-circle-slate hover:bg-circle-wash hover:text-circle-charcoal dark:text-circle-dark-muted dark:hover:bg-circle-dark-wash dark:hover:text-circle-dark-text',
  danger:
    'text-[color:var(--mk-danger)] hover:bg-circle-coral/10 dark:hover:bg-circle-dark-wash',
} as const;

export function IconButton({
  icon,
  variant = 'ghost',
  size = 'md',
  className = '',
  type = 'button',
  ...props
}: IconButtonProps) {
  return (
    <button
      {...props}
      type={type}
      className={`inline-flex shrink-0 items-center justify-center rounded-full transition-transform active:scale-[0.96] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-circle-primary/60 focus-visible:ring-offset-2 focus-visible:ring-offset-circle-canvas dark:focus-visible:ring-offset-circle-dark-canvas motion-reduce:transform-none disabled:pointer-events-none disabled:opacity-50 ${size === 'sm' ? 'h-11 w-11' : 'h-12 w-12'} ${VARIANT_CLASSES[variant]} ${className}`}
    >
      {icon}
    </button>
  );
}
