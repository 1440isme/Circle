'use client';

import React, { useEffect, useMemo, useRef } from 'react';
import { useLanguageStore } from '../../stores/language.store';

interface MonthYearWheelPickerProps {
  month: number;
  year: number;
  open: boolean;
  onMonthChange: (monthIndex: number) => void;
  onYearChange: (year: number) => void;
}

const ITEM_HEIGHT = 40;
const START_YEAR = 1950;
const END_YEAR = 2100;
const YEARS = Array.from({ length: END_YEAR - START_YEAR + 1 }, (_, index) => START_YEAR + index);

export const MonthYearWheelPicker: React.FC<MonthYearWheelPickerProps> = ({
  month,
  year,
  open,
  onMonthChange,
  onYearChange,
}) => {
  const locale = useLanguageStore((state) => state.locale);
  const monthScrollRef = useRef<HTMLDivElement>(null);
  const yearScrollRef = useRef<HTMLDivElement>(null);
  const selectedDateRef = useRef({ month, year });
  const isProgrammaticScrollRef = useRef(false);
  const monthScrollTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const yearScrollTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const programmaticScrollTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  selectedDateRef.current = { month, year };

  const monthNames = useMemo(() => {
    const formatter = new Intl.DateTimeFormat(locale, { month: 'long', timeZone: 'UTC' });
    return Array.from({ length: 12 }, (_, index) =>
      formatter.format(new Date(Date.UTC(2020, index, 1))),
    );
  }, [locale]);

  useEffect(() => {
    if (!open) return;

    isProgrammaticScrollRef.current = true;
    const timer = setTimeout(() => {
      const selectedDate = selectedDateRef.current;
      if (monthScrollRef.current) {
        monthScrollRef.current.scrollTop = (selectedDate.month - 1) * ITEM_HEIGHT;
      }
      if (yearScrollRef.current) {
        const yearIndex = Math.max(0, Math.min(YEARS.length - 1, selectedDate.year - START_YEAR));
        yearScrollRef.current.scrollTop = yearIndex * ITEM_HEIGHT;
      }
      programmaticScrollTimerRef.current = setTimeout(() => {
        isProgrammaticScrollRef.current = false;
      }, 60);
    }, 10);

    return () => {
      clearTimeout(timer);
      if (programmaticScrollTimerRef.current) {
        clearTimeout(programmaticScrollTimerRef.current);
      }
      isProgrammaticScrollRef.current = false;
    };
  }, [open]);

  useEffect(
    () => () => {
      if (monthScrollTimerRef.current) clearTimeout(monthScrollTimerRef.current);
      if (yearScrollTimerRef.current) clearTimeout(yearScrollTimerRef.current);
      if (programmaticScrollTimerRef.current) clearTimeout(programmaticScrollTimerRef.current);
    },
    [],
  );

  const scrollToSelection = (element: HTMLDivElement | null, index: number) => {
    isProgrammaticScrollRef.current = true;
    if (element) {
      element.scrollTo({ top: index * ITEM_HEIGHT, behavior: 'smooth' });
    }
    if (programmaticScrollTimerRef.current) {
      clearTimeout(programmaticScrollTimerRef.current);
    }
    programmaticScrollTimerRef.current = setTimeout(() => {
      isProgrammaticScrollRef.current = false;
    }, 250);
  };

  const handleMonthScroll = () => {
    if (isProgrammaticScrollRef.current || !monthScrollRef.current) return;
    if (monthScrollTimerRef.current) clearTimeout(monthScrollTimerRef.current);
    monthScrollTimerRef.current = setTimeout(() => {
      if (!monthScrollRef.current || isProgrammaticScrollRef.current) return;
      const monthIndex = Math.min(11, Math.max(0, Math.round(monthScrollRef.current.scrollTop / ITEM_HEIGHT)));
      if (monthIndex !== month - 1) onMonthChange(monthIndex);
    }, 90);
  };

  const handleYearScroll = () => {
    if (isProgrammaticScrollRef.current || !yearScrollRef.current) return;
    if (yearScrollTimerRef.current) clearTimeout(yearScrollTimerRef.current);
    yearScrollTimerRef.current = setTimeout(() => {
      if (!yearScrollRef.current || isProgrammaticScrollRef.current) return;
      const yearIndex = Math.min(
        YEARS.length - 1,
        Math.max(0, Math.round(yearScrollRef.current.scrollTop / ITEM_HEIGHT)),
      );
      const selectedYear = YEARS[yearIndex];
      if (selectedYear !== year) onYearChange(selectedYear);
    }, 90);
  };

  const handleSelectMonth = (monthIndex: number) => {
    scrollToSelection(monthScrollRef.current, monthIndex);
    onMonthChange(monthIndex);
  };

  const handleSelectYear = (selectedYear: number) => {
    scrollToSelection(yearScrollRef.current, selectedYear - START_YEAR);
    onYearChange(selectedYear);
  };

  return (
    <div className="relative h-[210px] w-full overflow-hidden flex justify-center items-center select-none">
      <div className="absolute inset-x-1 top-[85px] h-10 rounded-xl bg-circle-charcoal dark:bg-circle-primary shadow-lg pointer-events-none z-0 border border-white/10" />

      <div
        ref={monthScrollRef}
        onScroll={handleMonthScroll}
        className="h-full w-24 overflow-y-auto snap-y snap-mandatory z-10 text-center py-0 scrollbar-none [&::-webkit-scrollbar]:hidden [-ms-overflow-style:none] [scrollbar-width:none]"
      >
        <div className="h-[85px] shrink-0 pointer-events-none" />
        {monthNames.map((monthName, index) => {
          const isSelected = index === month - 1;
          return (
            <button
              key={index}
              type="button"
              aria-label={monthName}
              aria-pressed={isSelected}
              onClick={() => handleSelectMonth(index)}
              className={`h-10 w-full flex items-center justify-center snap-center text-sm font-bold transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-circle-primary ${
                isSelected
                  ? 'text-white dark:text-circle-charcoal scale-105'
                  : 'text-circle-slate dark:text-circle-dark-muted opacity-30 hover:opacity-80 scale-90'
              }`}
            >
              {monthName}
            </button>
          );
        })}
        <div className="h-[85px] shrink-0 pointer-events-none" />
      </div>

      <div className="z-10 font-bold text-sm text-white/70 dark:text-circle-charcoal/70 pointer-events-none px-1">
        /
      </div>

      <div
        ref={yearScrollRef}
        onScroll={handleYearScroll}
        className="h-full w-20 overflow-y-auto snap-y snap-mandatory z-10 text-center py-0 scrollbar-none [&::-webkit-scrollbar]:hidden [-ms-overflow-style:none] [scrollbar-width:none]"
      >
        <div className="h-[85px] shrink-0 pointer-events-none" />
        {YEARS.map((value) => {
          const isSelected = value === year;
          return (
            <button
              key={value}
              type="button"
              aria-label={String(value)}
              aria-pressed={isSelected}
              onClick={() => handleSelectYear(value)}
              className={`h-10 w-full flex items-center justify-center snap-center text-sm font-bold transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-circle-primary ${
                isSelected
                  ? 'text-white dark:text-circle-charcoal scale-105'
                  : 'text-circle-slate dark:text-circle-dark-muted opacity-30 hover:opacity-80 scale-90'
              }`}
            >
              {value}
            </button>
          );
        })}
        <div className="h-[85px] shrink-0 pointer-events-none" />
      </div>
    </div>
  );
};
