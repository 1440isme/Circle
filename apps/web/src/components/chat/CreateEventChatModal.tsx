'use client';

import React, { useState, useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import {
  X,
  Calendar,
  Clock,
  MapPin,
  AlignLeft,
  Repeat,
  Bell,
  ArrowRight,
  Check,
  ChevronDown,
  Loader2,
} from 'lucide-react';
import { useLanguageStore } from '../../stores/language.store';
import { useCreateCalendarEventMutation } from '../../hooks/use-circle-tools';
import { playMessageSentSound } from '../../utils/sound-effects';
import { LocationSearchInput } from '../tools/LocationSearchInput';
import { CustomDateTimePicker } from '../tools/CustomDateTimePicker';
import { CustomRecurrenceModal } from '../tools/CustomRecurrenceModal';
import {
  RecurrenceConfig,
  RecurrenceFrequency,
  createDefaultRecurrenceConfig,
  getDefaultWeeklyDays,
  getWeekdayNumber,
  getNthOrderFromDate,
  formatRecurrenceSummary,
  formatDateKey,
  serializeRecurrence,
} from '@circle/shared';

interface CreateEventChatModalProps {
  isOpen: boolean;
  onClose: () => void;
  circleId: string;
  onEventCreated?: (event: any) => void;
}

const formatToLocalDateTimeInput = (date: Date, hours = 0, minutes = 0) => {
  const d = new Date(date);
  d.setHours(hours, minutes, 0, 0);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  const h = String(d.getHours()).padStart(2, '0');
  const min = String(d.getMinutes()).padStart(2, '0');
  return `${y}-${m}-${day}T${h}:${min}`;
};

export const CreateEventChatModal: React.FC<CreateEventChatModalProps> = ({
  isOpen,
  onClose,
  circleId,
  onEventCreated,
}) => {
  const t = useLanguageStore((s) => s.t);
  const locale = useLanguageStore((s) => s.locale);
  const [mounted, setMounted] = useState(false);

  // Form states matching CircleCalendarView
  const [title, setTitle] = useState('');
  const [location, setLocation] = useState('');
  const [description, setDescription] = useState('');
  const [startTime, setStartTime] = useState(() => formatToLocalDateTimeInput(new Date(), 6, 0));
  const [endTime, setEndTime] = useState(() => formatToLocalDateTimeInput(new Date(), 23, 59));
  const [reminderMinutes, setReminderMinutes] = useState('15');

  const [recurrenceConfig, setRecurrenceConfig] = useState<RecurrenceConfig>(() =>
    createDefaultRecurrenceConfig(new Date())
  );
  const [isRepeatDropdownOpen, setIsRepeatDropdownOpen] = useState(false);
  const [isCustomRecurrenceOpen, setIsCustomRecurrenceOpen] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const repeatDropdownRef = useRef<HTMLDivElement>(null);
  const createEventMutation = useCreateCalendarEventMutation(circleId);

  useEffect(() => {
    setMounted(true);
  }, []);

  // Reset form when modal opens
  useEffect(() => {
    if (isOpen) {
      const now = new Date();
      setTitle('');
      setLocation('');
      setDescription('');
      setStartTime(formatToLocalDateTimeInput(now, 6, 0));
      setEndTime(formatToLocalDateTimeInput(now, 23, 59));
      setReminderMinutes('15');
      setRecurrenceConfig(createDefaultRecurrenceConfig(now));
      setIsRepeatDropdownOpen(false);
      setIsCustomRecurrenceOpen(false);
      setSubmitError(null);
    }
  }, [isOpen]);

  // Close repeat dropdown on outside click
  useEffect(() => {
    const handleOutsideClick = (e: MouseEvent) => {
      if (
        repeatDropdownRef.current &&
        !repeatDropdownRef.current.contains(e.target as Node)
      ) {
        setIsRepeatDropdownOpen(false);
      }
    };
    if (isRepeatDropdownOpen) {
      document.addEventListener('mousedown', handleOutsideClick);
    }
    return () => {
      document.removeEventListener('mousedown', handleOutsideClick);
    };
  }, [isRepeatDropdownOpen]);

  // Handle escape key
  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !isSubmitting) {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose, isSubmitting]);

  const handleRepeatOptionChange = (freq: RecurrenceFrequency | 'custom') => {
    if (freq === 'custom') {
      setIsCustomRecurrenceOpen(true);
      return;
    }
    if (freq === 'none') {
      setRecurrenceConfig((prev) => ({
        ...prev,
        frequency: 'none',
        isCustom: false,
      }));
    } else {
      const sDate = startTime ? new Date(startTime) : new Date();
      const eDate = endTime ? new Date(endTime) : sDate;
      const baseWk = getDefaultWeeklyDays(sDate, eDate);
      setRecurrenceConfig((prev) => ({
        ...prev,
        frequency: freq,
        interval: 1,
        weeklyDays: baseWk,
        monthlyType: 'day_of_month',
        monthlyDay: sDate.getDate(),
        monthlyNthWeekday: getWeekdayNumber(sDate),
        monthlyNthOrder: getNthOrderFromDate(sDate),
        yearlyType: 'specific_date',
        yearlyDay: sDate.getDate(),
        yearlyMonth: sDate.getMonth() + 1,
        isCustom: false,
      }));
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitError(null);

    const trimmedTitle = title.trim();
    if (!trimmedTitle) {
      setSubmitError('Vui lòng nhập tên sự kiện');
      return;
    }
    if (!startTime) {
      setSubmitError('Vui lòng chọn thời gian bắt đầu');
      return;
    }
    if (!endTime) {
      setSubmitError('Vui lòng chọn thời gian kết thúc');
      return;
    }

    const start = new Date(startTime);
    if (isNaN(start.getTime())) {
      setSubmitError('Thời gian bắt đầu không hợp lệ');
      return;
    }

    const end = new Date(endTime);
    if (isNaN(end.getTime())) {
      setSubmitError('Thời gian kết thúc không hợp lệ');
      return;
    }

    if (end.getTime() <= start.getTime()) {
      setSubmitError('Thời gian kết thúc phải lớn hơn thời gian bắt đầu');
      return;
    }

    const finalDesc = serializeRecurrence(recurrenceConfig, description);

    let reminderIso: string | undefined = undefined;
    if (reminderMinutes && reminderMinutes !== 'none') {
      const mins = parseInt(reminderMinutes, 10);
      reminderIso = new Date(start.getTime() - mins * 60 * 1000).toISOString();
    }

    try {
      setIsSubmitting(true);
      const created = await createEventMutation.mutateAsync({
        eventTitle: trimmedTitle,
        startTime: start.toISOString(),
        endTime: end.toISOString(),
        location: location.trim() || undefined,
        description: finalDesc || undefined,
        reminderTime: reminderIso,
      });

      playMessageSentSound();
      onEventCreated?.(created);
      onClose();
    } catch (err: any) {
      setSubmitError(err.message || 'Không thể tạo sự kiện');
    } finally {
      setIsSubmitting(false);
    }
  };

  if (!isOpen || !mounted) return null;

  return createPortal(
    <div
      onClick={(e) => e.target === e.currentTarget && !isSubmitting && onClose()}
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-in fade-in duration-150"
    >
      <div
        role="dialog"
        aria-modal="true"
        className="relative w-full max-w-lg max-h-[90vh] flex flex-col rounded-2xl bg-white dark:bg-circle-dark-surface border border-circle-hairline dark:border-circle-dark-hairline p-6 shadow-2xl animate-in zoom-in-95 duration-150"
      >
        {/* Header - Theo chuẩn CreatePollChatModal */}
        <div className="flex items-center justify-between pb-3 border-b border-circle-hairline dark:border-circle-dark-hairline mb-4 shrink-0">
          <div className="flex items-center gap-2.5">
            <Calendar className="w-5 h-5 text-circle-sage dark:text-circle-primary shrink-0" />
            <div>
              <h3 className="text-sm font-bold text-circle-charcoal dark:text-circle-dark-text">
                {t.collab.createEventTitle || 'Tạo sự kiện mới'}
              </h3>
              <p className="text-[11px] text-circle-slate dark:text-circle-dark-muted">
                Lên lịch hẹn và hoạt động chung cho nhóm
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={isSubmitting}
            aria-label={t.common.close}
            className="p-1 rounded-lg text-circle-slate dark:text-circle-dark-muted hover:text-circle-charcoal dark:hover:text-circle-dark-text hover:bg-circle-wash dark:hover:bg-circle-dark-wash transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {submitError && (
          <div className="mb-3 p-2.5 rounded-xl bg-rose-500/10 border border-rose-500/20 text-rose-600 dark:text-rose-400 text-xs font-medium shrink-0">
            {submitError}
          </div>
        )}

        {/* Scrollable Form Body */}
        <form
          id="create-event-chat-form"
          onSubmit={handleSubmit}
          className="flex flex-col flex-1 min-h-0 overflow-y-auto custom-scrollbar space-y-4 pr-1 pb-2"
        >
          {/* 1. Tiêu đề sự kiện */}
          <div>
            <label className="block text-xs font-semibold text-circle-charcoal dark:text-circle-dark-text mb-1.5">
              {locale === 'en' ? 'Event title *' : 'Tên sự kiện *'}
            </label>
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder={locale === 'en' ? 'Enter event title...' : 'Nhập tên sự kiện / lịch hẹn...'}
              autoFocus
              className="w-full rounded-xl border border-circle-hairline dark:border-circle-dark-hairline bg-white dark:bg-circle-dark-canvas px-3.5 py-2 text-xs text-circle-charcoal dark:text-circle-dark-text placeholder:text-circle-slate/60 hover:border-circle-primary/50 focus:outline-none focus:border-circle-primary/70 focus:ring-1 focus:ring-circle-primary/20 transition-all"
            />
          </div>

          {/* 2. Địa điểm */}
          <div>
            <label className="block text-xs font-semibold text-circle-charcoal dark:text-circle-dark-text mb-1.5">
              {locale === 'en' ? 'Location / Online meeting' : 'Địa điểm / Họp online'}
            </label>
            <LocationSearchInput
              value={location}
              onChange={(loc) => setLocation(loc)}
              placeholder={locale === 'en' ? 'Add location...' : 'Thêm địa điểm...'}
            />
          </div>

          {/* 3. Thời gian Bắt đầu & Kết thúc */}
          <div>
            <label className="block text-xs font-semibold text-circle-charcoal dark:text-circle-dark-text mb-1.5">
              {locale === 'en' ? 'Event schedule *' : 'Thời gian diễn ra *'}
            </label>
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
              <div className="flex-1 min-w-0">
                <CustomDateTimePicker
                  required
                  value={startTime}
                  onChange={(val) => {
                    const prevStartDate = startTime ? startTime.split('T')[0] : '';
                    setStartTime(val);
                    if (val) {
                      const s = new Date(val);
                      const newStartDate = val.split('T')[0];
                      const newStartTimePart = val.includes('T') ? val.split('T')[1] : '06:00';

                      if (!endTime) {
                        setEndTime(`${newStartDate}T23:59`);
                      } else {
                        const [endD, endT] = endTime.includes('T') ? endTime.split('T') : [endTime, '23:59'];
                        const timePart = endT || '23:59';

                        if (newStartDate !== prevStartDate || endD < newStartDate) {
                          if (timePart > newStartTimePart) {
                            setEndTime(`${newStartDate}T${timePart}`);
                          } else if (newStartTimePart === '23:59') {
                            const nextDay = new Date(s);
                            nextDay.setDate(nextDay.getDate() + 1);
                            setEndTime(`${formatDateKey(nextDay)}T23:59`);
                          } else {
                            setEndTime(`${newStartDate}T23:59`);
                          }
                        } else if (endD === newStartDate && timePart <= newStartTimePart) {
                          if (newStartTimePart === '23:59') {
                            const nextDay = new Date(s);
                            nextDay.setDate(nextDay.getDate() + 1);
                            setEndTime(`${formatDateKey(nextDay)}T23:59`);
                          } else {
                            setEndTime(`${newStartDate}T23:59`);
                          }
                        }
                      }
                    }
                  }}
                  placeholder={locale === 'en' ? 'Start: dd/mm/yyyy --:--' : 'Bắt đầu: dd/mm/yyyy --:--'}
                  align="left"
                />
              </div>

              <div className="hidden sm:flex items-center justify-center px-0.5 text-circle-slate shrink-0">
                <ArrowRight className="h-4 w-4" />
              </div>

              <div className="flex-1 min-w-0">
                <CustomDateTimePicker
                  required
                  value={endTime}
                  onChange={(val) => setEndTime(val)}
                  min={startTime || undefined}
                  placeholder={locale === 'en' ? 'End: dd/mm/yyyy --:--' : 'Kết thúc: dd/mm/yyyy --:--'}
                  align="right"
                />
              </div>
            </div>
          </div>

          {/* 4. Cấu hình Lặp lại (Repeat) */}
          <div>
            <label className="block text-xs font-semibold text-circle-charcoal dark:text-circle-dark-text mb-1.5">
              Lặp lại
            </label>
            <div className="space-y-2">
              <div ref={repeatDropdownRef} className="relative">
                <button
                  type="button"
                  onClick={() => setIsRepeatDropdownOpen((prev) => !prev)}
                  className="w-full flex items-center justify-between rounded-xl border border-circle-hairline dark:border-circle-dark-hairline bg-white dark:bg-circle-dark-canvas px-3.5 py-2 text-xs text-circle-charcoal dark:text-circle-dark-text hover:border-circle-primary/50 transition-colors text-left focus:outline-none focus:border-circle-primary/70 focus:ring-1 focus:ring-circle-primary/20 cursor-pointer"
                >
                  <span className="truncate font-medium">
                    {recurrenceConfig.frequency === 'none'
                      ? 'Không lặp lại'
                      : recurrenceConfig.isCustom
                      ? formatRecurrenceSummary(recurrenceConfig, false)
                      : recurrenceConfig.frequency === 'daily'
                      ? 'Hằng ngày'
                      : recurrenceConfig.frequency === 'weekly'
                      ? 'Hằng tuần'
                      : recurrenceConfig.frequency === 'monthly'
                      ? 'Hằng tháng'
                      : 'Hằng năm'}
                  </span>
                  <ChevronDown
                    className={`h-4 w-4 text-circle-slate transition-transform duration-200 shrink-0 ml-2 ${
                      isRepeatDropdownOpen ? 'rotate-180' : ''
                    }`}
                  />
                </button>

                {isRepeatDropdownOpen && (
                  <div className="absolute left-0 top-full mt-1.5 w-full bg-white dark:bg-circle-dark-surface rounded-xl border border-circle-hairline dark:border-circle-dark-hairline shadow-lg z-50 py-1 overflow-hidden">
                    <button
                      type="button"
                      onClick={() => {
                        handleRepeatOptionChange('none');
                        setIsRepeatDropdownOpen(false);
                      }}
                      className={`w-full flex items-center justify-between px-3.5 py-2.5 text-xs text-left hover:bg-circle-wash dark:hover:bg-circle-dark-wash cursor-pointer transition-colors ${
                        recurrenceConfig.frequency === 'none'
                          ? 'font-bold text-circle-sage dark:text-circle-dark-primary bg-circle-wash dark:bg-circle-dark-wash'
                          : 'text-circle-charcoal dark:text-circle-dark-text'
                      }`}
                    >
                      <span>Không lặp lại</span>
                      {recurrenceConfig.frequency === 'none' && (
                        <Check className="h-3.5 w-3.5 text-circle-sage dark:text-circle-dark-primary shrink-0 ml-2" />
                      )}
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        handleRepeatOptionChange('daily');
                        setIsRepeatDropdownOpen(false);
                      }}
                      className={`w-full flex items-center justify-between px-3.5 py-2.5 text-xs text-left hover:bg-circle-wash dark:hover:bg-circle-dark-wash cursor-pointer transition-colors ${
                        !recurrenceConfig.isCustom && recurrenceConfig.frequency === 'daily'
                          ? 'font-bold text-circle-sage dark:text-circle-dark-primary bg-circle-wash dark:bg-circle-dark-wash'
                          : 'text-circle-charcoal dark:text-circle-dark-text'
                      }`}
                    >
                      <span>Hằng ngày</span>
                      {!recurrenceConfig.isCustom && recurrenceConfig.frequency === 'daily' && (
                        <Check className="h-3.5 w-3.5 text-circle-sage dark:text-circle-dark-primary shrink-0 ml-2" />
                      )}
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        handleRepeatOptionChange('weekly');
                        setIsRepeatDropdownOpen(false);
                      }}
                      className={`w-full flex items-center justify-between px-3.5 py-2.5 text-xs text-left hover:bg-circle-wash dark:hover:bg-circle-dark-wash cursor-pointer transition-colors ${
                        !recurrenceConfig.isCustom && recurrenceConfig.frequency === 'weekly'
                          ? 'font-bold text-circle-sage dark:text-circle-dark-primary bg-circle-wash dark:bg-circle-dark-wash'
                          : 'text-circle-charcoal dark:text-circle-dark-text'
                      }`}
                    >
                      <span>Hằng tuần</span>
                      {!recurrenceConfig.isCustom && recurrenceConfig.frequency === 'weekly' && (
                        <Check className="h-3.5 w-3.5 text-circle-sage dark:text-circle-dark-primary shrink-0 ml-2" />
                      )}
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        handleRepeatOptionChange('monthly');
                        setIsRepeatDropdownOpen(false);
                      }}
                      className={`w-full flex items-center justify-between px-3.5 py-2.5 text-xs text-left hover:bg-circle-wash dark:hover:bg-circle-dark-wash cursor-pointer transition-colors ${
                        !recurrenceConfig.isCustom && recurrenceConfig.frequency === 'monthly'
                          ? 'font-bold text-circle-sage dark:text-circle-dark-primary bg-circle-wash dark:bg-circle-dark-wash'
                          : 'text-circle-charcoal dark:text-circle-dark-text'
                      }`}
                    >
                      <span>Hằng tháng</span>
                      {!recurrenceConfig.isCustom && recurrenceConfig.frequency === 'monthly' && (
                        <Check className="h-3.5 w-3.5 text-circle-sage dark:text-circle-dark-primary shrink-0 ml-2" />
                      )}
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        handleRepeatOptionChange('yearly');
                        setIsRepeatDropdownOpen(false);
                      }}
                      className={`w-full flex items-center justify-between px-3.5 py-2.5 text-xs text-left hover:bg-circle-wash dark:hover:bg-circle-dark-wash cursor-pointer transition-colors ${
                        !recurrenceConfig.isCustom && recurrenceConfig.frequency === 'yearly'
                          ? 'font-bold text-circle-sage dark:text-circle-dark-primary bg-circle-wash dark:bg-circle-dark-wash'
                          : 'text-circle-charcoal dark:text-circle-dark-text'
                      }`}
                    >
                      <span>Hằng năm</span>
                      {!recurrenceConfig.isCustom && recurrenceConfig.frequency === 'yearly' && (
                        <Check className="h-3.5 w-3.5 text-circle-sage dark:text-circle-dark-primary shrink-0 ml-2" />
                      )}
                    </button>

                    <div className="my-1 border-t border-circle-hairline dark:border-circle-dark-hairline" />

                    <button
                      type="button"
                      onClick={() => {
                        setIsRepeatDropdownOpen(false);
                        handleRepeatOptionChange('custom');
                      }}
                      className={`w-full flex items-center justify-between px-3.5 py-2.5 text-xs text-left hover:bg-circle-wash dark:hover:bg-circle-dark-wash cursor-pointer transition-colors ${
                        recurrenceConfig.isCustom
                          ? 'font-bold text-circle-sage dark:text-circle-dark-primary bg-circle-wash dark:bg-circle-dark-wash'
                          : 'text-circle-charcoal dark:text-circle-dark-text'
                      }`}
                    >
                      <span>Tùy chỉnh...</span>
                      {recurrenceConfig.isCustom && (
                        <Check className="h-3.5 w-3.5 text-circle-sage dark:text-circle-dark-primary shrink-0 ml-2" />
                      )}
                    </button>
                  </div>
                )}
              </div>

              {/* Kết thúc lặp lại nếu frequency !== 'none' */}
              {recurrenceConfig.frequency !== 'none' && (
                <div className="flex flex-wrap items-center gap-2 pt-1">
                  <span className="text-[11px] font-semibold text-circle-slate dark:text-circle-dark-muted">
                    Kết thúc lặp:
                  </span>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        setRecurrenceConfig((prev) => ({
                          ...prev,
                          endType: 'never',
                          endDate: null,
                        }));
                      }}
                      className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition-all cursor-pointer ${
                        recurrenceConfig.endType === 'never'
                          ? 'bg-circle-primary/15 text-circle-primary border-circle-primary/40 shadow-2xs font-bold'
                          : 'bg-white dark:bg-circle-dark-canvas border-transparent text-circle-slate dark:text-circle-dark-muted hover:border-circle-primary/50 hover:text-circle-primary hover:bg-circle-primary/5'
                      }`}
                    >
                      Không giới hạn
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setRecurrenceConfig((prev) => ({
                          ...prev,
                          endType: 'on_date',
                          endDate: prev.endDate || (startTime ? new Date(startTime) : new Date()),
                        }));
                      }}
                      className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition-all cursor-pointer ${
                        recurrenceConfig.endType === 'on_date'
                          ? 'bg-circle-primary/15 text-circle-primary border-circle-primary/40 shadow-2xs font-bold'
                          : 'bg-white dark:bg-circle-dark-canvas border-transparent text-circle-slate dark:text-circle-dark-muted hover:border-circle-primary/50 hover:text-circle-primary hover:bg-circle-primary/5'
                      }`}
                    >
                      Vào ngày
                    </button>
                  </div>

                  {recurrenceConfig.endType === 'on_date' && (
                    <div className="w-40">
                      <CustomDateTimePicker
                        dateOnly
                        value={
                          recurrenceConfig.endDate
                            ? formatDateKey(recurrenceConfig.endDate)
                            : ''
                        }
                        onChange={(val) => {
                          if (!val) {
                            setRecurrenceConfig((prev) => ({
                              ...prev,
                              endType: 'never',
                              endDate: null,
                            }));
                          } else {
                            const [y, m, d] = val.split('-').map(Number);
                            const targetDate = new Date(y, m - 1, d, 23, 59, 59);
                            setRecurrenceConfig((prev) => ({
                              ...prev,
                              endType: 'on_date',
                              endDate: targetDate,
                            }));
                          }
                        }}
                        min={startTime ? startTime.split('T')[0] : undefined}
                        placeholder="dd/mm/yyyy"
                        align="left"
                      />
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>

          {/* 5. Nhắc nhở */}
          <div>
            <label className="block text-xs font-semibold text-circle-charcoal dark:text-circle-dark-text mb-1.5">
              {locale === 'en' ? 'Reminder' : 'Nhắc trước'}
            </label>
            <select
              value={reminderMinutes}
              onChange={(e) => setReminderMinutes(e.target.value)}
              className="w-full rounded-xl border border-circle-hairline dark:border-circle-dark-hairline bg-white dark:bg-circle-dark-canvas px-3.5 py-2 text-xs text-circle-charcoal dark:text-circle-dark-text hover:border-circle-primary/50 focus:outline-none focus:border-circle-primary/70 focus:ring-1 focus:ring-circle-primary/20 cursor-pointer transition-all"
            >
              <option value="none">{locale === 'en' ? 'No reminder' : 'Không nhắc'}</option>
              <option value="0">{locale === 'en' ? 'At time of event' : 'Khi sự kiện diễn ra'}</option>
              <option value="5">{locale === 'en' ? '5 minutes before' : 'Trước 5 phút'}</option>
              <option value="15">{locale === 'en' ? '15 minutes before' : 'Trước 15 phút'}</option>
              <option value="30">{locale === 'en' ? '30 minutes before' : 'Trước 30 phút'}</option>
              <option value="60">{locale === 'en' ? '1 hour before' : 'Trước 1 giờ'}</option>
              <option value="120">{locale === 'en' ? '2 hours before' : 'Trước 2 giờ'}</option>
              <option value="1440">{locale === 'en' ? '1 day before' : 'Trước 1 ngày'}</option>
              <option value="2880">{locale === 'en' ? '2 days before' : 'Trước 2 ngày'}</option>
            </select>
          </div>

          {/* 6. Ghi chú / Mô tả */}
          <div>
            <label className="block text-xs font-semibold text-circle-charcoal dark:text-circle-dark-text mb-1.5">
              {locale === 'en' ? 'Additional notes' : 'Ghi chú thêm'}
            </label>
            <textarea
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder={locale === 'en' ? 'Add notes, links, or preparation details...' : 'Thêm ghi chú, tài liệu hoặc nội dung cần chuẩn bị...'}
              className="w-full rounded-xl border border-circle-hairline dark:border-circle-dark-hairline bg-white dark:bg-circle-dark-canvas px-3.5 py-2 text-xs text-circle-charcoal dark:text-circle-dark-text placeholder:text-circle-slate/60 hover:border-circle-primary/50 focus:outline-none focus:border-circle-primary/70 focus:ring-1 focus:ring-circle-primary/20 resize-y min-h-[72px] transition-all"
            />
          </div>
        </form>

        {/* Pinned Footer Submit Buttons - Theo chuẩn CreatePollChatModal */}
        <div className="flex items-center justify-end gap-2.5 pt-3 mt-2 border-t border-circle-hairline dark:border-circle-dark-hairline shrink-0">
          <button
            type="button"
            onClick={onClose}
            disabled={isSubmitting}
            className="px-3.5 py-2 rounded-xl text-xs font-semibold text-circle-slate dark:text-circle-dark-muted hover:bg-circle-wash dark:hover:bg-circle-dark-wash transition-colors cursor-pointer"
          >
            {t.common.cancel}
          </button>
          <button
            type="submit"
            form="create-event-chat-form"
            disabled={isSubmitting}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold bg-circle-primary hover:bg-circle-sage text-white transition-all shadow-sm active:scale-95 disabled:opacity-50 cursor-pointer"
          >
            {isSubmitting ? (
              <>
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                <span>{t.common.loading}</span>
              </>
            ) : (
              <span>Tạo sự kiện</span>
            )}
          </button>
        </div>
      </div>

      {/* Modal Cấu hình lặp lại tùy chỉnh */}
      <CustomRecurrenceModal
        isOpen={isCustomRecurrenceOpen}
        onClose={() => setIsCustomRecurrenceOpen(false)}
        config={recurrenceConfig}
        onApply={(newCfg) => {
          setRecurrenceConfig(newCfg);
          setIsCustomRecurrenceOpen(false);
        }}
        startDate={startTime ? new Date(startTime) : new Date()}
      />
    </div>,
    document.body
  );
};
