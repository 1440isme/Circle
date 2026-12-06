'use client';

import React, { useId } from 'react';
import { Search, X } from 'lucide-react';
import { IconButton } from './IconButton';

interface TextInputProps
  extends Omit<React.InputHTMLAttributes<HTMLInputElement>, 'value' | 'onChange'> {
  value: string;
  onChange: (value: string) => void;
  label?: string;
  error?: string;
  variant?: 'default' | 'inline';
  containerClassName?: string;
}

export function TextInput({
  value,
  onChange,
  label,
  error,
  variant = 'default',
  id,
  className = '',
  containerClassName = '',
  'aria-describedby': describedBy,
  ...props
}: TextInputProps) {
  const generatedId = useId();
  const inputId = id || generatedId;
  const errorId = `${inputId}-error`;

  return (
    <div className={containerClassName}>
      {label ? (
        <label
          htmlFor={inputId}
          className="mb-1.5 block text-sm font-medium text-circle-charcoal dark:text-circle-dark-text"
        >
          {label}
        </label>
      ) : null}
      <input
        {...props}
        id={inputId}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        aria-invalid={Boolean(error) || undefined}
        aria-describedby={[describedBy, error ? errorId : undefined].filter(Boolean).join(' ') || undefined}
        className={`${variant === 'inline'
          ? 'min-h-11 w-full rounded-xl border-0 bg-transparent px-3 py-1 text-xs focus:border-transparent focus:ring-0 dark:bg-transparent'
          : 'h-11 w-full rounded-2xl border border-circle-hairline bg-circle-canvas px-3.5 text-sm focus:border-circle-primary focus:ring-2 focus:ring-circle-primary/30 dark:border-circle-dark-hairline dark:bg-circle-dark-canvas'} text-circle-charcoal placeholder:text-circle-slate focus:outline-none dark:text-circle-dark-text dark:placeholder:text-circle-dark-muted ${error ? 'border-[color:var(--mk-danger)] focus:border-[color:var(--mk-danger)] focus:ring-[color:var(--mk-danger)]/30' : ''} disabled:cursor-not-allowed disabled:opacity-50 ${className}`}
      />
      {error ? (
        <p id={errorId} role="alert" className="mt-1.5 text-xs text-[color:var(--mk-danger)]">
          {error}
        </p>
      ) : null}
    </div>
  );
}

export function SearchInput({
  value,
  onChange,
  label,
  clearLabel,
  placeholder,
  className = '',
}: {
  value: string;
  onChange: (value: string) => void;
  label: string;
  clearLabel: string;
  placeholder?: string;
  className?: string;
}) {
  return (
    <div className={`relative ${className}`}>
      <Search
        aria-hidden="true"
        className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-circle-slate dark:text-circle-dark-muted"
      />
      <TextInput
        type="search"
        value={value}
        onChange={onChange}
        aria-label={label}
        placeholder={placeholder}
        className="pr-12 pl-10 [&::-webkit-search-cancel-button]:hidden"
      />
      {value ? (
        <IconButton
          type="button"
          aria-label={clearLabel}
          title={clearLabel}
          icon={<X aria-hidden="true" className="h-4 w-4" />}
          size="sm"
          className="absolute right-0.5 top-1/2 -translate-y-1/2"
          onClick={() => onChange('')}
        />
      ) : null}
    </div>
  );
}
