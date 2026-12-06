import React from 'react';

export function EmptyState({
  icon,
  title,
  description,
  children,
  variant = 'plain',
  className = '',
}: {
  icon: React.ReactNode;
  title: string;
  description?: string;
  children?: React.ReactNode;
  variant?: 'plain' | 'surface';
  className?: string;
}) {
  const surfaceClass =
    variant === 'surface'
      ? 'rounded-3xl border border-circle-hairline bg-circle-surface/70 dark:border-circle-dark-hairline dark:bg-circle-dark-surface/70'
      : '';

  return (
    <div className={`flex flex-col items-center justify-center gap-3 p-6 text-center ${surfaceClass} ${className}`}>
      <div className="text-circle-sage dark:text-circle-dark-primary" aria-hidden="true">
        {icon}
      </div>
      <h3 className="text-sm font-semibold text-circle-charcoal dark:text-circle-dark-text">
        {title}
      </h3>
      {description ? (
        <p className="max-w-sm text-sm leading-relaxed text-circle-slate dark:text-circle-dark-muted">
          {description}
        </p>
      ) : null}
      {children}
    </div>
  );
}
