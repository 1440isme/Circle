'use client';

import React from 'react';
import { Check, ChevronDown } from 'lucide-react';
import { formatRecurrenceSummary, getUiExt, RecurrenceConfig, RecurrenceFrequency } from '@circle/shared';
import { useLanguageStore } from '../../stores/language.store';

interface RecurrenceSelectorDropdownProps {
  dropdownRef: React.RefObject<HTMLDivElement | null>;
  isOpen: boolean;
  setIsOpen: React.Dispatch<React.SetStateAction<boolean>>;
  recurrenceConfig: RecurrenceConfig;
  onSelectOption: (val: RecurrenceFrequency | 'custom') => void;
}

export const RecurrenceSelectorDropdown: React.FC<RecurrenceSelectorDropdownProps> = ({
  dropdownRef,
  isOpen,
  setIsOpen,
  recurrenceConfig,
  onSelectOption,
}) => {
  const locale = useLanguageStore((s) => s.locale);
  const uiExt = getUiExt(locale);

  const presetOptions: ReadonlyArray<{ value: RecurrenceFrequency; label: string }> = [
    { value: 'none', label: uiExt.doesNotRepeat },
    { value: 'daily', label: uiExt.daily },
    { value: 'weekly', label: uiExt.weekly },
    { value: 'monthly', label: uiExt.monthly },
    { value: 'yearly', label: uiExt.yearly },
  ];

  const getSummaryLabel = (config: RecurrenceConfig): string => {
    if (config.frequency === 'none') return uiExt.doesNotRepeat;
    if (config.isCustom) return formatRecurrenceSummary(config, locale !== 'vi');
    const found = presetOptions.find((o) => o.value === config.frequency);
    return found ? found.label : uiExt.yearly;
  };

  return (
    <div ref={dropdownRef} className="relative">
      <button
        type="button"
        onClick={() => setIsOpen((prev) => !prev)}
        className="w-full flex items-center justify-between rounded-xl border border-circle-hairline dark:border-circle-dark-hairline bg-white dark:bg-circle-dark-canvas px-3.5 py-2 text-xs text-circle-charcoal dark:text-circle-dark-text hover:border-circle-primary/50 transition-colors text-left focus:outline-none focus:border-circle-primary/70 focus:ring-1 focus:ring-circle-primary/20 cursor-pointer"
      >
        <span className="truncate font-medium">{getSummaryLabel(recurrenceConfig)}</span>
        <ChevronDown
          className={`h-4 w-4 text-circle-slate transition-transform duration-200 shrink-0 ml-2 ${
            isOpen ? 'rotate-180' : ''
          }`}
        />
      </button>

      {isOpen && (
        <div className="absolute left-0 top-full mt-1.5 w-full bg-white dark:bg-circle-dark-surface rounded-xl border border-circle-hairline dark:border-circle-dark-hairline shadow-lg z-50 py-1 overflow-hidden">
          {presetOptions.map((opt) => {
            const isSelected =
              opt.value === 'none'
                ? recurrenceConfig.frequency === 'none'
                : !recurrenceConfig.isCustom && recurrenceConfig.frequency === opt.value;
            return (
              <button
                key={opt.value}
                type="button"
                onClick={() => {
                  onSelectOption(opt.value);
                  setIsOpen(false);
                }}
                className={`w-full flex items-center justify-between px-3.5 py-2.5 text-xs text-left hover:bg-circle-wash dark:hover:bg-circle-dark-wash cursor-pointer transition-colors ${
                  isSelected
                    ? 'font-bold text-circle-sage dark:text-circle-dark-primary bg-circle-wash dark:bg-circle-dark-wash'
                    : 'text-circle-charcoal dark:text-circle-dark-text'
                }`}
              >
                <span>{opt.label}</span>
                {isSelected && (
                  <Check className="h-3.5 w-3.5 text-circle-sage dark:text-circle-dark-primary shrink-0 ml-2" />
                )}
              </button>
            );
          })}

          <div className="my-1 border-t border-circle-hairline dark:border-circle-dark-hairline" />

          <button
            type="button"
            onClick={() => {
              setIsOpen(false);
              onSelectOption('custom');
            }}
            className={`w-full flex items-center justify-between px-3.5 py-2.5 text-xs text-left hover:bg-circle-wash dark:hover:bg-circle-dark-wash cursor-pointer transition-colors ${
              recurrenceConfig.isCustom
                ? 'font-bold text-circle-sage dark:text-circle-dark-primary bg-circle-wash dark:bg-circle-dark-wash'
                : 'text-circle-charcoal dark:text-circle-dark-text'
            }`}
          >
            <span>{uiExt.custom}</span>
            {recurrenceConfig.isCustom && (
              <Check className="h-3.5 w-3.5 text-circle-sage dark:text-circle-dark-primary shrink-0 ml-2" />
            )}
          </button>
        </div>
      )}
    </div>
  );
};
