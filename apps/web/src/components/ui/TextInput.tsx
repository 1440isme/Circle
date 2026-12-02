import React from 'react';
import { Search } from 'lucide-react';

/**
 * TextInput — the single shared form input (web), with label and error text.
 *
 * iOS 26/27 language: softly filled surface, generous 16px corner radius,
 * hairline border, brand focus ring. Matches the fill/border tokens the
 * app's forms already use (bg-circle-canvas + hairline) so adoption does not
 * change the visual identity — it just stops the per-form copies.
 */

interface TextInputProps {
  value: string;
  onChange: (value: string) => void;
  label?: string;
  placeholder?: string;
  error?: string;
  type?: string;
  disabled?: boolean;
  autoFocus?: boolean;
  onEnter?: () => void;
  className?: string;
  inputClassName?: string;
}

export function TextInput({
  value,
  onChange,
  label,
  placeholder,
  error,
  type = 'text',
  disabled = false,
  autoFocus = false,
  onEnter,
  className = '',
  inputClassName = '',
}: TextInputProps) {
  return (
    <div className={className}>
      {label && (
        <label className="block text-xs font-semibold text-circle-slate dark:text-circle-dark-muted mb-1.5">
          {label}
        </label>
      )}
      <input
        type={type}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Enter' && onEnter) onEnter();
        }}
        placeholder={placeholder}
        disabled={disabled}
        autoFocus={autoFocus}
        className={`w-full h-11 rounded-2xl bg-circle-canvas dark:bg-circle-dark-canvas border ${
          error
            ? 'border-rose-500/60'
            : 'border-circle-hairline dark:border-circle-dark-hairline'
        } px-3.5 text-sm text-circle-charcoal dark:text-circle-dark-text placeholder:text-circle-slate dark:placeholder:text-circle-dark-muted focus:outline-none focus:ring-2 focus:ring-circle-primary/40 focus:border-circle-primary transition-all disabled:opacity-50 ${inputClassName}`}
      />
      {error && <p className="mt-1.5 text-xs font-medium text-rose-500">{error}</p>}
    </div>
  );
}

/**
 * SearchInput — the pill-shaped search field used in toolbars (same form as
 * the Albums/Calendar search pills), with a leading search icon and a clear
 * button when there is a query.
 */
export function SearchInput({
  value,
  onChange,
  placeholder,
  autoFocus = false,
  className = '',
}: {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  autoFocus?: boolean;
  className?: string;
}) {
  return (
    <div className={`relative flex items-center ${className}`}>
      <Search className="absolute left-3 h-3.5 w-3.5 text-circle-slate dark:text-circle-dark-muted pointer-events-none" />
      <input
        type="text"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        autoFocus={autoFocus}
        className="h-9 w-full rounded-full backdrop-blur-xl bg-white/92 dark:bg-circle-dark-surface/90 border border-circle-hairline/80 dark:border-white/12 shadow-sm pl-8 pr-7 text-xs text-circle-charcoal dark:text-circle-dark-text placeholder:text-circle-slate dark:placeholder:text-circle-dark-muted focus:outline-none focus:ring-2 focus:ring-circle-primary/40 focus:border-circle-primary transition-all"
      />
      {value && (
        <button
          type="button"
          onClick={() => onChange('')}
          aria-label="Clear search"
          className="absolute right-2.5 p-0.5 rounded-full text-circle-slate hover:text-circle-charcoal dark:hover:text-white hover:bg-circle-wash dark:hover:bg-circle-dark-wash transition-colors cursor-pointer"
        >
          <span className="block h-3 w-3 leading-none text-[10px]">✕</span>
        </button>
      )}
    </div>
  );
}
