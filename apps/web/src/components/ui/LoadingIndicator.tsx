import React from 'react';
import { LoaderCircle } from 'lucide-react';

export function LoadingIndicator({
  label,
  size = 'md',
  className = '',
}: {
  label: string;
  size?: 'sm' | 'md' | 'lg';
  className?: string;
}) {
  const iconSize = size === 'sm' ? 'h-4 w-4' : size === 'lg' ? 'h-8 w-8' : 'h-5 w-5';

  return (
    <div
      role="status"
      aria-label={label}
      className={`inline-flex items-center justify-center text-circle-primary dark:text-circle-dark-primary ${className}`}
    >
      <LoaderCircle aria-hidden="true" className={`${iconSize} animate-spin motion-reduce:animate-none`} />
    </div>
  );
}
