import React from 'react';

/**
 * EmptyState — the single shared empty placeholder (web).
 *
 * iOS 26/27 language: large soft card, dashed hairline border, the icon in a
 * tinted circle, clear title/description hierarchy, one primary action.
 * Formalizes the empty boxes the tool tabs each hand-rolled (Planning,
 * Poll, Albums...).
 */
export function EmptyState({
  icon,
  title,
  description,
  children,
  className = '',
}: {
  icon: React.ReactNode;
  title: string;
  description?: string;
  /** Action area, usually a shared <Button>. */
  children?: React.ReactNode;
  className?: string;
}) {
  return (
    <div
      className={`flex flex-col items-center justify-center text-center p-8 rounded-3xl border-2 border-dashed border-circle-hairline dark:border-circle-dark-border bg-white/70 dark:bg-circle-dark-canvas/70 ${className}`}
    >
      <div className="w-14 h-14 rounded-full bg-circle-primary/10 flex items-center justify-center text-circle-sage dark:text-circle-dark-primary mb-4">
        {icon}
      </div>
      <h3 className="text-base font-bold text-circle-charcoal dark:text-circle-dark-text mb-1">
        {title}
      </h3>
      {description && (
        <p className="text-xs text-circle-slate dark:text-circle-dark-muted max-w-sm mb-5">
          {description}
        </p>
      )}
      {children}
    </div>
  );
}
