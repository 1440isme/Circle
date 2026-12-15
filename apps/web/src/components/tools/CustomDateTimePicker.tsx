'use client';

import React, { useRef } from 'react';
import { Calendar as CalendarIcon, X } from 'lucide-react';
import { useLanguageStore } from '../../stores/language.store';

interface CustomDateTimePickerProps {
  value: string; // "YYYY-MM-DDTHH:mm" hoặc "YYYY-MM-DD" hoặc ""
  onChange: (val: string) => void;
  required?: boolean;
  min?: string; // "YYYY-MM-DDTHH:mm" hoặc "YYYY-MM-DD"
  placeholder?: string;
  align?: 'left' | 'right';
  className?: string;
  dateOnly?: boolean; // Khi chỉ chọn ngày, không có phần giờ
}

const formatDisplayValue = (raw: string, dateOnly: boolean): string => {
  if (!raw) return '';
  const [datePart, timePart] = raw.split('T');
  const [yyyy, mm, dd] = datePart.split('-');
  if (!yyyy || !mm || !dd) return raw;
  const formattedDate = `${dd}/${mm}/${yyyy}`;
  if (dateOnly) return formattedDate;
  const hhmm = timePart ? timePart.slice(0, 5) : '00:00';
  return `${formattedDate} ${hhmm}`;
};

export const CustomDateTimePicker: React.FC<CustomDateTimePickerProps> = ({
  value,
  onChange,
  required = false,
  min,
  placeholder,
  className = '',
  dateOnly = false,
}) => {
  const t = useLanguageStore((s) => s.t);
  const inputRef = useRef<HTMLInputElement>(null);

  const normalizedValue = dateOnly
    ? value
      ? value.split('T')[0]
      : ''
    : value
      ? value.slice(0, 16)
      : '';

  const normalizedMin = min
    ? dateOnly
      ? min.split('T')[0]
      : min.slice(0, 16)
    : undefined;

  const displayText = formatDisplayValue(normalizedValue, dateOnly);
  const effectivePlaceholder = placeholder || (dateOnly ? 'dd/mm/yyyy' : 'dd/mm/yyyy --:--');

  const openPicker = () => {
    const el = inputRef.current as (HTMLInputElement & { showPicker?: () => void }) | null;
    if (!el) return;
    el.focus();
    try {
      el.showPicker?.();
    } catch {
      // Some browsers throw if showPicker is invoked programmatically outside supported gestures
    }
  };

  return (
    <div
      className={`relative flex items-center justify-between w-full rounded-xl border border-circle-hairline dark:border-circle-dark-hairline bg-white dark:bg-circle-dark-canvas px-3 py-2 text-xs font-medium hover:border-circle-primary/60 focus-within:border-circle-primary focus-within:ring-2 focus-within:ring-circle-primary/20 transition-all ${className}`}
    >
      <div className="flex items-center gap-2 min-w-0 flex-1 pointer-events-none">
        <CalendarIcon className="w-3.5 h-3.5 shrink-0 text-circle-subtle dark:text-circle-dark-muted" />
        <span
          className={`truncate ${
            displayText
              ? 'text-circle-charcoal dark:text-circle-dark-text'
              : 'text-circle-subtle dark:text-circle-dark-muted'
          }`}
        >
          {displayText || effectivePlaceholder}
        </span>
      </div>

      <input
        ref={inputRef}
        type={dateOnly ? 'date' : 'datetime-local'}
        value={normalizedValue}
        min={normalizedMin}
        required={required}
        aria-label={effectivePlaceholder}
        onClick={openPicker}
        onChange={(e) => onChange(e.target.value)}
        className="absolute inset-0 w-full h-full opacity-0 cursor-pointer [color-scheme:light] dark:[color-scheme:dark]"
      />

      {!required && normalizedValue && (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onChange('');
          }}
          aria-label={t.common.close}
          className="relative z-10 ml-1.5 p-0.5 rounded-full text-circle-subtle hover:text-circle-charcoal dark:hover:text-circle-dark-text hover:bg-circle-wash dark:hover:bg-white/10 transition-colors"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      )}
    </div>
  );
};
