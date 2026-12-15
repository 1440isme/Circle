'use client';

import React, { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import {
  Compass,
  X,
  Plus,
  Trash2,
  Loader2,
  Volume2,
  VolumeX,
  Shuffle,
  RotateCcw,
  Edit2,
  Check,
  ArrowDownAZ,
  BookmarkCheck,
  Sparkles,
} from 'lucide-react';
import { useLanguageStore } from '../../stores/language.store';
import { useAuthStore } from '../../stores/auth.store';
import {
  useWheelsQuery,
  useCreateWheelMutation,
  useUpdateWheelMutation,
  useDeleteWheelMutation,
  useDeleteAllWheelsMutation,
  useCreateLiveWheelStageMutation,
} from '../../hooks/use-circle-tools';

interface LiveWheelPickerModalProps {
  isOpen: boolean;
  onClose: () => void;
  circleId: string;
  channelId?: string;
}

import { PASTEL_WHEEL_COLORS } from './wheel-palette';
import { getUiExt } from '@circle/shared';
import { ConfirmModal } from '../ui/ConfirmModal';

export const LiveWheelPickerModal: React.FC<LiveWheelPickerModalProps> = ({
  isOpen,
  onClose,
  circleId,
  channelId,
}) => {
  const { t, locale } = useLanguageStore();
  const user = useAuthStore((s) => s.user);
  const queryClient = useQueryClient();

  const { data: rawWheels = [], isLoading: isLoadingWheels, refetch: refetchWheels } = useWheelsQuery(circleId);
  const [stageError, setStageError] = useState<string | null>(null);
  const [confirmModal, setConfirmModal] = useState<{
    isOpen: boolean;
    title: string;
    description: string;
    onConfirm: () => void;
  }>({ isOpen: false, title: '', description: '', onConfirm: () => {} });

  // Khi modal mở lên, luôn refetch để đồng bộ danh sách mới nhất từ server
  useEffect(() => {
    if (isOpen) {
      void refetchWheels();
    }
  }, [isOpen, refetchWheels]);

  // Sắp xếp vòng 1, 2, 3, 4 theo thứ tự thời gian tạo tăng dần
  const wheels = useMemo(() => {
    return [...rawWheels].sort((a, b) => {
      const timeA = a.createdAt ? new Date(a.createdAt).getTime() : 0;
      const timeB = b.createdAt ? new Date(b.createdAt).getTime() : 0;
      if (timeA !== timeB) return timeA - timeB;
      return a.title.localeCompare(b.title, 'vi', { numeric: true });
    });
  }, [rawWheels]);

  const createWheelMutation = useCreateWheelMutation(circleId);
  const updateWheelMutation = useUpdateWheelMutation(circleId);
  const deleteWheelMutation = useDeleteWheelMutation(circleId);
  const deleteAllMutation = useDeleteAllWheelsMutation(circleId);
  const createStageMutation = useCreateLiveWheelStageMutation(circleId);

  // Auto-seed: Khởi tạo 1 vòng mặc định nếu chưa có
  const autoSeedRef = useRef(false);
  useEffect(() => {
    if (
      isOpen &&
      !isLoadingWheels &&
      rawWheels.length === 0 &&
      !autoSeedRef.current &&
      !createWheelMutation.isPending
    ) {
      autoSeedRef.current = true;
      const defaultTitle = t.luckyWheel.wheelNumber.replace('{number}', '1');
      const sampleOptions = [
        { optionLabel: 'Lựa chọn 1' },
        { optionLabel: 'Lựa chọn 2' },
        { optionLabel: 'Lựa chọn 3' },
        { optionLabel: 'Lựa chọn 4' },
      ];
      createWheelMutation.mutate({
        title: defaultTitle,
        options: sampleOptions,
        initialOptions: sampleOptions.map((o) => o.optionLabel),
        soundEnabled: true,
        confettiEnabled: true,
      });
    }
  }, [isOpen, isLoadingWheels, rawWheels.length, createWheelMutation, t.luckyWheel.wheelNumber]);

  // Active Tab trong bảng Setup
  const [activeWheelId, setActiveWheelId] = useState<string | null>(null);

  // Bật/tắt âm thanh
  const [soundEnabled, setSoundEnabled] = useState(true);

  // State các vòng quay
  const [wheelsState, setWheelsState] = useState<Record<string, { optionsText: string }>>({});

  // Editing title inline
  const [isEditingTitle, setIsEditingTitle] = useState(false);
  const [editingTitleText, setEditingTitleText] = useState('');
  const [saveInitialFeedback, setSaveInitialFeedback] = useState(false);

  // Parse options helper
  const parseOptions = useCallback((text: string) => {
    const lines = text
      .split('\n')
      .map((l) => l.trim())
      .filter((l) => l.length > 0);
    return lines.map((label, idx) => ({
      label,
      color: PASTEL_WHEEL_COLORS[idx % PASTEL_WHEEL_COLORS.length]!,
    }));
  }, []);

  // Sync server wheels into local state
  useEffect(() => {
    if (wheels.length > 0) {
      setWheelsState((prev) => {
        const next = { ...prev };
        wheels.forEach((w) => {
          if (!next[w.id]) {
            next[w.id] = {
              optionsText: (w.options || []).map((o) => o.optionLabel).join('\n'),
            };
          }
        });
        return next;
      });

      if (!activeWheelId || !wheels.some((w) => w.id === activeWheelId)) {
        setActiveWheelId(wheels[0]!.id);
      }
    }
  }, [wheels, activeWheelId]);

  const activeWheel = useMemo(() => {
    return wheels.find((w) => w.id === activeWheelId) || wheels[0] || null;
  }, [wheels, activeWheelId]);

  const activeLocalState = activeWheel ? wheelsState[activeWheel.id] : null;

  const activeParsedOptions = useMemo(() => {
    return parseOptions(activeLocalState?.optionsText || '');
  }, [activeLocalState, parseOptions]);

  const handleOptionsChange = (newText: string) => {
    if (!activeWheel) return;
    setWheelsState((prev) => ({
      ...prev,
      [activeWheel.id]: {
        ...(prev[activeWheel.id] || {}),
        optionsText: newText,
      },
    }));
  };

  // Thêm 1 vòng mặc định không có popup
  const handleAddDefaultWheel = () => {
    if (wheels.length >= 4 || createWheelMutation.isPending) return;
    const nextNumber = wheels.length + 1;
    const defaultTitle = t.luckyWheel.wheelNumber.replace('{number}', String(nextNumber));
    const sampleOptions = [
      { optionLabel: 'Lựa chọn 1' },
      { optionLabel: 'Lựa chọn 2' },
      { optionLabel: 'Lựa chọn 3' },
      { optionLabel: 'Lựa chọn 4' },
    ];

    createWheelMutation.mutate(
      {
        title: defaultTitle,
        options: sampleOptions,
        initialOptions: sampleOptions.map((o) => o.optionLabel),
        soundEnabled: true,
        confettiEnabled: true,
      },
      {
        onSuccess: (newWheel) => {
          if (newWheel?.id) {
            setActiveWheelId(newWheel.id);
          }
        },
      }
    );
  };

  // Đổi tên vòng quay inline
  const startEditTitle = () => {
    if (!activeWheel) return;
    setEditingTitleText(activeWheel.title);
    setIsEditingTitle(true);
  };

  const saveEditTitle = () => {
    if (!activeWheel) return;
    const trimmed = editingTitleText.trim();
    if (trimmed && trimmed !== activeWheel.title) {
      updateWheelMutation.mutate({
        wheelId: activeWheel.id,
        input: { title: trimmed },
      });
    }
    setIsEditingTitle(false);
  };

  // Xóa vòng hiện tại
  const handleDeleteCurrentWheel = () => {
    if (!activeWheel || wheels.length <= 1) return;
    setConfirmModal({
      isOpen: true,
      title: t.luckyWheel.confirmDeleteTitle,
      description: t.luckyWheel.confirmDeleteDesc,
      onConfirm: () => {
        deleteWheelMutation.mutate(activeWheel.id, {
          onSuccess: () => {
            const remaining = wheels.filter((w) => w.id !== activeWheel.id);
            if (remaining.length > 0) {
              setActiveWheelId(remaining[0]!.id);
            }
          },
        });
      },
    });
  };

  // Xóa tất cả các vòng (reset về 1 vòng mặc định)
  const handleDeleteAllWheels = () => {
    if (wheels.length === 0) return;
    setConfirmModal({
      isOpen: true,
      title: t.luckyWheel.deleteAllWheels,
      description: t.luckyWheel.confirmDeleteAllWheels,
      onConfirm: () => {
        const defaultTitle = t.luckyWheel.wheelNumber.replace('{number}', '1');
        deleteAllMutation.mutate(defaultTitle, {
          onSuccess: (res: any) => {
            if (res?.defaultWheel?.id) {
              setActiveWheelId(res.defaultWheel.id);
            }
          },
        });
      },
    });
  };

  // Trộn ngẫu nhiên
  const handleShuffle = () => {
    if (!activeLocalState) return;
    const lines = activeLocalState.optionsText
      .split('\n')
      .map((l) => l.trim())
      .filter((l) => l.length > 0);
    if (lines.length < 2) return;

    for (let i = lines.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [lines[i], lines[j]] = [lines[j]!, lines[i]!];
    }
    handleOptionsChange(lines.join('\n'));
  };

  // Sắp xếp A-Z
  const handleSortAZ = () => {
    if (!activeLocalState) return;
    const lines = activeLocalState.optionsText
      .split('\n')
      .map((l) => l.trim())
      .filter((l) => l.length > 0);
    if (lines.length < 2) return;

    lines.sort((a, b) => a.localeCompare(b, 'vi', { sensitivity: 'base' }));
    handleOptionsChange(lines.join('\n'));
  };

  // Lưu làm ban đầu
  const handleSaveAsInitial = () => {
    if (!activeWheel || !activeLocalState) return;
    const lines = activeLocalState.optionsText
      .split('\n')
      .map((l) => l.trim())
      .filter((l) => l.length > 0);
    if (lines.length < 1) return;

    updateWheelMutation.mutate(
      {
        wheelId: activeWheel.id,
        input: { initialOptions: lines },
      },
      {
        onSuccess: () => {
          setSaveInitialFeedback(true);
          setTimeout(() => setSaveInitialFeedback(false), 2000);
        },
      }
    );
  };

  // Reset về ban đầu
  const handleReset = () => {
    if (!activeWheel) return;
    const initial =
      activeWheel.initialOptions && activeWheel.initialOptions.length > 0
        ? activeWheel.initialOptions
        : (activeWheel.options || []).map((o) => o.optionLabel);
    handleOptionsChange(initial.join('\n'));
  };

  // KHI BẤM NÚT "TẠO": Lưu cấu hình, kích hoạt sân khấu và mở bung LiveWheelOverlay
  const handleCreateStage = async () => {
    try {
      // Lưu các lựa chọn đã chỉnh sửa của active wheel nếu có
      if (activeWheel && activeLocalState?.optionsText) {
        const lines = parseOptions(activeLocalState.optionsText);
        if (lines.length >= 2) {
          try {
            await updateWheelMutation.mutateAsync({
              wheelId: activeWheel.id,
              input: {
                options: lines.map((l) => ({
                  optionLabel: l.label,
                  color: l.color,
                })),
              },
            });
          } catch (updateErr) {
            console.warn('Could not update active wheel before creating stage, proceeding:', updateErr);
          }
        }
      }

      setStageError(null);
      const created = await createStageMutation.mutateAsync({ channelId });
      void queryClient.invalidateQueries({ queryKey: ['wheels', circleId] });

      if (created?.creatorId && user?.id && created.creatorId !== user.id) {
        setStageError(t.common.error);
        return;
      }

      if (typeof window !== 'undefined') {
        window.dispatchEvent(
          new CustomEvent('circle:open-live-wheel', {
            detail: { circleId, sessionId: created?.id, session: created },
          })
        );
      }
      onClose();
    } catch (err: any) {
      setStageError(err?.response?.data?.message || err?.message || t.common.error);
    }
  };

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={t.luckyWheel.createRandomWheel}
      onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/60 backdrop-blur-sm animate-in fade-in duration-150"
    >
      <div
        className="relative w-full max-w-xl rounded-2xl bg-white dark:bg-circle-dark-surface border border-circle-hairline dark:border-circle-dark-hairline shadow-2xl p-5 sm:p-6 flex flex-col max-h-[90vh] overflow-hidden"
      >
        {/* ============================================================== */}
        {/* HEADER                                                         */}
        {/* ============================================================== */}
        <div className="flex items-center justify-between pb-3 border-b border-circle-hairline dark:border-circle-dark-hairline shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-full bg-circle-primary/15 text-circle-sage dark:text-circle-primary flex items-center justify-center">
              <Compass className="w-4.5 h-4.5" />
            </div>
            <div>
              <h3 className="text-base font-bold text-circle-charcoal dark:text-circle-dark-text leading-tight">
                {t.luckyWheel.createRandomWheel || (getUiExt(locale).createRandomWheel)}
              </h3>
              <p className="text-[11px] text-circle-slate dark:text-circle-dark-muted">
                {getUiExt(locale).configureOptionsForRandomWheel}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-full text-circle-slate dark:text-circle-dark-muted hover:text-circle-charcoal dark:hover:text-circle-dark-text hover:bg-circle-wash dark:hover:bg-circle-dark-wash transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* ============================================================== */}
        {/* BẢNG THIẾT LẬP CÁC VÒNG                                        */}
        {/* ============================================================== */}
        <div className="flex items-center gap-1.5 overflow-x-auto py-3 border-b border-circle-hairline dark:border-circle-dark-hairline no-scrollbar shrink-0">
          {wheels.map((wheel) => {
            const isSelected = activeWheelId === wheel.id;
            return (
              <button
                key={wheel.id}
                type="button"
                onClick={() => setActiveWheelId(wheel.id)}
                className={`flex items-center justify-center w-28 px-2.5 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap border transition-all cursor-pointer ${
                  isSelected
                    ? 'bg-circle-primary text-circle-charcoal border-circle-primary shadow-xs font-bold'
                    : 'bg-white dark:bg-circle-dark-canvas border-transparent text-circle-slate dark:text-circle-dark-muted hover:border-circle-primary hover:text-circle-primary hover:bg-circle-primary/5 shadow-2xs'
                }`}
                title={wheel.title}
              >
                <span className="truncate">{wheel.title}</span>
              </button>
            );
          })}
        </div>

        {/* Nội dung cấu hình của vòng đang chọn */}
        <div className="flex-1 overflow-y-auto py-3 flex flex-col gap-3 min-h-0">
          {isLoadingWheels ? (
            <div className="flex items-center justify-center py-12 gap-2 text-xs text-circle-slate dark:text-circle-dark-muted">
              <Loader2 className="w-4 h-4 animate-spin text-circle-primary" />
              <span>{getUiExt(locale).loadingWheels}</span>
            </div>
          ) : (
            activeWheel && (
              <div className="flex-1 flex flex-col gap-3 min-h-[220px]">
                {/* Tên vòng + Sửa + Xóa */}
                <div className="flex items-center justify-between gap-2">
                  {isEditingTitle ? (
                    <div className="flex items-center gap-1.5 flex-1">
                      <input
                        type="text"
                        maxLength={50}
                        value={editingTitleText}
                        onChange={(e) => setEditingTitleText(e.target.value)}
                        onBlur={saveEditTitle}
                        onKeyDown={(e) => e.key === 'Enter' && saveEditTitle()}
                        className="flex-1 px-2.5 py-1 text-xs font-semibold rounded-lg border border-circle-primary bg-circle-canvas dark:bg-circle-dark-canvas text-circle-charcoal dark:text-circle-dark-text focus:outline-none"
                      />
                      <button
                        type="button"
                        onClick={saveEditTitle}
                        className="p-1 rounded-md bg-circle-primary text-circle-charcoal cursor-pointer"
                      >
                        <Check className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ) : (
                    <div className="flex items-center gap-2 flex-1 group">
                      <span className="font-bold text-sm text-circle-charcoal dark:text-circle-dark-text truncate max-w-[240px]">
                        {activeWheel.title}
                      </span>
                      <button
                        type="button"
                        onClick={startEditTitle}
                        className="opacity-70 hover:opacity-100 p-1 rounded hover:bg-circle-wash dark:hover:bg-circle-dark-wash text-circle-slate dark:text-circle-dark-muted transition-opacity cursor-pointer"
                        title={t.luckyWheel.renameWheel}
                      >
                        <Edit2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  )}

                  {wheels.length > 1 && (
                    <button
                      type="button"
                      onClick={handleDeleteCurrentWheel}
                      className="p-1.5 rounded-lg text-circle-slate dark:text-circle-dark-muted hover:text-circle-danger hover:bg-circle-danger/10 dark:hover:bg-circle-danger/20 transition-colors cursor-pointer"
                      title={t.luckyWheel.confirmDeleteTitle}
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>

                {/* Textarea Options */}
                <div className="flex-1 flex flex-col gap-1">
                  <div className="flex items-center justify-between text-xs text-circle-slate dark:text-circle-dark-muted">
                    <span className="font-medium">{t.luckyWheel.optionsListTitle}</span>
                    <span
                      className={`font-semibold ${
                        activeParsedOptions.length < 2 ? 'text-circle-warning' : 'text-circle-primary'
                      }`}
                    >
                      {t.luckyWheel.optionsCount.replace('{count}', String(activeParsedOptions.length))}
                    </span>
                  </div>

                  <textarea
                    value={activeLocalState?.optionsText || ''}
                    onChange={(e) => handleOptionsChange(e.target.value)}
                    placeholder={t.luckyWheel.optionsPlaceholder}
                    rows={6}
                    className="w-full flex-1 min-h-[140px] p-2.5 text-xs rounded-xl border border-circle-hairline dark:border-circle-dark-hairline bg-white dark:bg-circle-dark-canvas text-circle-charcoal dark:text-circle-dark-text placeholder:text-circle-slate/50 dark:placeholder:text-circle-dark-muted/50 hover:border-circle-primary/50 focus:outline-none focus:border-circle-primary/70 focus:ring-1 focus:ring-circle-primary/20 resize-none font-mono transition-all"
                  />
                  <p className="text-[10px] text-circle-slate dark:text-circle-dark-muted">
                    {t.luckyWheel.optionsHint}
                  </p>
                </div>

                {/* 4 Nút thao tác icon */}
                <div className="grid grid-cols-4 gap-2 pt-1 border-t border-circle-hairline dark:border-circle-dark-hairline">
                  <button
                    type="button"
                    onClick={handleShuffle}
                    className="flex items-center justify-center py-1.5 px-2 rounded-xl border border-transparent bg-white dark:bg-circle-dark-canvas hover:border-circle-primary hover:bg-circle-primary/5 hover:text-circle-primary text-circle-charcoal dark:text-circle-dark-text shadow-2xs transition-all active:scale-95 cursor-pointer"
                    title={t.luckyWheel.shuffleOptions}
                  >
                    <Shuffle className="w-4 h-4 text-circle-sage dark:text-circle-primary" />
                  </button>

                  <button
                    type="button"
                    onClick={handleSortAZ}
                    className="flex items-center justify-center py-1.5 px-2 rounded-xl border border-transparent bg-white dark:bg-circle-dark-canvas hover:border-circle-primary hover:bg-circle-primary/5 hover:text-circle-primary text-circle-charcoal dark:text-circle-dark-text shadow-2xs transition-all active:scale-95 cursor-pointer"
                    title={t.luckyWheel.sortAZ}
                  >
                    <ArrowDownAZ className="w-4 h-4 text-circle-sage dark:text-circle-primary" />
                  </button>

                  <button
                    type="button"
                    onClick={handleSaveAsInitial}
                    className={`flex items-center justify-center py-1.5 px-2 rounded-xl border transition-all active:scale-95 cursor-pointer shadow-2xs ${
                      saveInitialFeedback
                        ? 'border-circle-primary bg-circle-primary/10 text-circle-primary font-bold'
                        : 'border-transparent bg-white dark:bg-circle-dark-canvas hover:border-circle-primary hover:bg-circle-primary/5 text-circle-charcoal dark:text-circle-dark-text'
                    }`}
                    title={t.luckyWheel.saveAsInitial}
                  >
                    <BookmarkCheck
                      className={`w-4 h-4 ${
                        saveInitialFeedback ? 'text-circle-primary' : 'text-circle-sage dark:text-circle-primary'
                      }`}
                    />
                  </button>

                  <button
                    type="button"
                    onClick={handleReset}
                    className="flex items-center justify-center py-1.5 px-2 rounded-xl border border-transparent bg-white dark:bg-circle-dark-canvas hover:border-circle-primary hover:bg-circle-primary/5 hover:text-circle-primary text-circle-charcoal dark:text-circle-dark-text shadow-2xs transition-all active:scale-95 cursor-pointer"
                    title={t.luckyWheel.resetOptions}
                  >
                    <RotateCcw className="w-4 h-4 text-circle-sage dark:text-circle-primary" />
                  </button>
                </div>
              </div>
            )
          )}
        </div>

        {/* Hàng thiết lập: Xóa tất cả vòng (Đã bỏ nút âm thanh theo yêu cầu) */}
        <div className="flex items-center justify-end pt-2.5 pb-2 border-t border-circle-hairline dark:border-circle-dark-hairline text-xs shrink-0">
          <button
            type="button"
            onClick={handleDeleteAllWheels}
            disabled={wheels.length === 0 || deleteAllMutation.isPending}
            className="flex items-center gap-1 text-circle-danger hover:text-circle-danger font-semibold disabled:opacity-40 transition-colors cursor-pointer"
          >
            <Trash2 className="w-3.5 h-3.5" />
            <span>{t.luckyWheel.deleteAllWheels}</span>
          </button>
        </div>

        {stageError && (
          <div role="alert" className="mb-2 flex items-center justify-between gap-2 rounded-xl border border-circle-danger/30 bg-circle-danger/10 px-3 py-2 text-xs text-circle-danger dark:text-circle-dark-danger shrink-0">
            <span>{stageError}</span>
            <button type="button" onClick={() => setStageError(null)} aria-label={t.common.close} className="shrink-0 hover:opacity-70">
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {/* HÀNG NÚT DƯỚI CÙNG: [Thêm vòng xoay] & [Tạo] */}
        <div className="flex items-center gap-2.5 pt-2 border-t border-circle-hairline dark:border-circle-dark-hairline shrink-0">
          {/* Nút Thêm vòng xoay */}
          <button
            type="button"
            onClick={handleAddDefaultWheel}
            disabled={wheels.length >= 4 || createWheelMutation.isPending}
            className="flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl border border-transparent bg-white dark:bg-circle-dark-canvas hover:border-circle-primary hover:bg-circle-primary/5 hover:text-circle-primary text-xs font-bold text-circle-charcoal dark:text-circle-dark-text disabled:opacity-40 transition-all active:scale-95 cursor-pointer shrink-0 shadow-2xs"
            title={wheels.length >= 4 ? t.luckyWheel.maxWheelsBadge : undefined}
          >
            <Plus className="w-4 h-4 text-circle-sage dark:text-circle-primary" />
            <span>{t.luckyWheel.addWheel}</span>
          </button>

          {/* Nút TẠO */}
          <button
            type="button"
            onClick={handleCreateStage}
            disabled={wheels.length === 0 || createStageMutation.isPending}
            className="flex-1 flex items-center justify-center gap-2 py-2.5 px-4 rounded-full bg-circle-primary hover:bg-circle-sage text-circle-charcoal hover:text-circle-charcoal font-bold text-xs sm:text-sm shadow-sm transition-all active:scale-95 cursor-pointer disabled:opacity-50"
          >
            {createStageMutation.isPending ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Sparkles className="w-4 h-4" />
            )}
            <span>
              {createStageMutation.isPending
                ? getUiExt(locale).creating
                : getUiExt(locale).createWheel}
            </span>
          </button>
        </div>
      </div>

      <ConfirmModal
        isOpen={confirmModal.isOpen}
        onClose={() => setConfirmModal((prev) => ({ ...prev, isOpen: false }))}
        onConfirm={() => {
          confirmModal.onConfirm();
          setConfirmModal((prev) => ({ ...prev, isOpen: false }));
        }}
        title={confirmModal.title}
        description={confirmModal.description}
        confirmLabel={t.common.delete}
        variant="danger"
      />
    </div>
  );
};
