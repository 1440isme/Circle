'use client';

import { LoadingIndicator } from '../ui/LoadingIndicator';
import React, { useState, useRef, useEffect, useCallback, useMemo } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import {
  Compass,
  Plus,
  Trash2,
  X,
  Trophy,
  RotateCw,
  Volume2,
  VolumeX,
  Shuffle,
  RotateCcw,
  Edit2,
  Check,
  ArrowDownAZ,
  PanelRightClose,
  PanelRightOpen,
  BookmarkCheck,
  Share2,
  Sparkles,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useLanguageStore } from '../../stores/language.store';
import { getSocket } from '../../lib/socket';
import {
  useWheelsQuery,
  useCreateWheelMutation,
  useUpdateWheelMutation,
  useSpinWheelMutation,
  useSpinAllWheelsMutation,
  useDeleteWheelMutation,
  useDeleteAllWheelsMutation,
  useShareWheelResultsToChatMutation,
  TOOLS_KEYS,
} from '../../hooks/use-circle-tools';
import { DecisionWheelEntity, SpinWheelResult } from '@circle/types';
import { ConfirmModal } from '../ui/ConfirmModal';
import { Pill, PillGroup, PillSegment } from '../ui/Pill';

interface CircleWheelViewProps {
  circleId: string;
}

import { PASTEL_WHEEL_COLORS, WHEEL_CANVAS_COLORS } from '../chat/wheel-palette';

// Web Audio API Synthesizer (Zero external dependencies)
class WheelAudioEngine {
  private ctx: AudioContext | null = null;

  private getContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (AudioCtx) this.ctx = new AudioCtx();
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  playTick() {
    try {
      const ctx = this.getContext();
      if (!ctx) return;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(650, ctx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(120, ctx.currentTime + 0.035);
      gain.gain.setValueAtTime(0.12, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.035);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + 0.035);
    } catch {}
  }

  playFanfare() {
    try {
      const ctx = this.getContext();
      if (!ctx) return;
      const notes = [523.25, 659.25, 783.99, 1046.5]; // C5, E5, G5, C6
      notes.forEach((freq, idx) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        const start = ctx.currentTime + idx * 0.1;
        osc.frequency.setValueAtTime(freq, start);
        gain.gain.setValueAtTime(0, start);
        gain.gain.linearRampToValueAtTime(0.2, start + 0.02);
        gain.gain.exponentialRampToValueAtTime(0.001, start + 0.55);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(start);
        osc.stop(start + 0.55);
      });
    } catch {}
  }
}

const audio = new WheelAudioEngine();

// Canvas Wheel Component
const WheelCanvas: React.FC<{
  options: { label: string; color: string }[];
  rotation: number;
  size?: number;
  onClick?: () => void;
}> = ({ options, rotation, size = 260, onClick }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = window.devicePixelRatio || 1;
    canvas.width = size * dpr;
    canvas.height = size * dpr;
    ctx.scale(dpr, dpr);

    const center = size / 2;
    const radius = center - 1;
    const count = Math.max(options.length, 1);
    const sliceAngle = (2 * Math.PI) / count;

    ctx.clearRect(0, 0, size, size);

    // Save and rotate context
    ctx.save();
    ctx.translate(center, center);
    ctx.rotate((rotation * Math.PI) / 180);

    // Draw slices
    options.forEach((opt, idx) => {
      const startAngle = idx * sliceAngle;
      const endAngle = startAngle + sliceAngle;

      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.arc(0, 0, radius, startAngle, endAngle);
      ctx.closePath();
      ctx.fillStyle = opt.color || PASTEL_WHEEL_COLORS[idx % PASTEL_WHEEL_COLORS.length]!;
      ctx.fill();



      // Label text: Modern, crisp, dark charcoal color for high readability on pastel
      ctx.save();
      const midAngle = startAngle + sliceAngle / 2;
      ctx.rotate(midAngle);
      ctx.textAlign = 'right';
      ctx.fillStyle = WHEEL_CANVAS_COLORS.light.labelText;
      ctx.font = `600 ${size > 280 ? 13 : 11}px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif`;
      ctx.shadowColor = 'rgba(255, 255, 255, 0.7)';
      ctx.shadowBlur = 2;

      const maxLabelLen = size > 280 ? 15 : 11;
      let label = opt.label;
      if (label.length > maxLabelLen) {
        label = label.substring(0, maxLabelLen - 1) + '…';
      }
      ctx.fillText(label, radius - 16, 4);
      ctx.restore();
    });

    ctx.restore();

    // Center circular hub
    ctx.beginPath();
    ctx.arc(center, center, size > 280 ? 22 : 18, 0, 2 * Math.PI);
    const isDark = typeof document !== 'undefined' && document.documentElement.classList.contains('dark');
    const canvasTheme = isDark ? WHEEL_CANVAS_COLORS.dark : WHEEL_CANVAS_COLORS.light;
    ctx.fillStyle = canvasTheme.hubFill;
    ctx.shadowColor = 'rgba(0, 0, 0, 0.12)';
    ctx.shadowBlur = 5;
    ctx.shadowOffsetY = 2;
    ctx.fill();
    ctx.shadowColor = 'transparent';

    ctx.lineWidth = 2.5;
    ctx.strokeStyle = canvasTheme.hubStroke;
    ctx.stroke();

    // Center small circle (brand teal)
    ctx.beginPath();
    ctx.arc(center, center, size > 280 ? 8 : 6, 0, 2 * Math.PI);
    ctx.fillStyle = canvasTheme.accent;
    ctx.fill();
  }, [options, rotation, size]);

  return (
    <div
      onClick={onClick}
      className="relative cursor-pointer transition-transform hover:scale-[1.02] active:scale-[0.99]"
      style={{ width: size, height: size }}
    >
      <canvas
        ref={canvasRef}
        style={{ width: size, height: size }}
        className="rounded-full shadow-lg"
      />
      {/* Sleek needle pointer anchored on the RIGHT OUTSIDE, pointing into the wheel */}
      <div
        className="absolute top-1/2 -translate-y-1/2 z-20 pointer-events-none drop-shadow-md flex items-center"
        style={{ right: -26 }}
      >
        <svg width="34" height="24" viewBox="0 0 34 24" fill="none" xmlns="http://www.w3.org/2000/svg">
          {/* Needle body pointing left */}
          <path
            d="M 2 12 L 20 3 C 22 2 24 3 24 5.5 V 18.5 C 24 21 22 22 20 21 L 2 12 Z"
            fill={WHEEL_CANVAS_COLORS.light.accent}
            stroke={WHEEL_CANVAS_COLORS.light.hubFill}
            strokeWidth="1.5"
            strokeLinejoin="round"
          />
          {/* Base mounting bracket on the right (firmly outside the wheel) */}
          <rect x="22" y="5" width="10" height="14" rx="3.5" fill={WHEEL_CANVAS_COLORS.light.accentDark} stroke={WHEEL_CANVAS_COLORS.light.hubFill} strokeWidth="1.5" />
          <circle cx="27" cy="12" r="3" fill={WHEEL_CANVAS_COLORS.light.hubFill} />
          <circle cx="27" cy="12" r="1.5" fill={WHEEL_CANVAS_COLORS.light.accent} />
        </svg>
      </div>
    </div>
  );
};

export const CircleWheelView: React.FC<CircleWheelViewProps> = ({ circleId }) => {
  const { user } = useAuth();
  const { t } = useLanguageStore();
  const queryClient = useQueryClient();

  const { data: rawWheels = [], isLoading: isLoadingWheels } = useWheelsQuery(circleId);

  // Sắp xếp vòng 1, 2, 3, 4 theo thứ tự thời gian tạo tăng dần (Vòng 1 ở trên chứ không phải mới nhất)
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
  const spinWheelMutation = useSpinWheelMutation(circleId);
  const spinAllMutation = useSpinAllWheelsMutation(circleId);

  const shareResultsMutation = useShareWheelResultsToChatMutation(circleId);
  const [shareSuccess, setShareSuccess] = useState(false);

  // Active Tab: Selected Wheel ID or 'results'
  const [activeTab, setActiveTab] = useState<string>('wheel');
  const [activeWheelId, setActiveWheelId] = useState<string | null>(null);

  // Results Text: Mỗi dòng là kết quả của 1 lần quay (các vòng cách nhau bởi dấu " - ")
  const [resultsText, setResultsText] = useState<string>('');
  const resultLines = useMemo(() => {
    return resultsText
      .split('\n')
      .map((l) => l.trim())
      .filter((l) => l.length > 0);
  }, [resultsText]);
  const resultLinesCount = resultLines.length;

  // Panel Collapsed State (mặc định mở bảng khi mới vào, cho phép thu gọn để xem vòng to hơn)
  const [isPanelCollapsed, setIsPanelCollapsed] = useState(false);

  // Unified confirmation modal (Rule 9)
  const [confirmModal, setConfirmModal] = useState<{
    isOpen: boolean;
    title: string;
    description: string;
    confirmLabel?: string;
    variant?: 'danger' | 'warning' | 'primary';
    onConfirm: () => void | Promise<void>;
  } | null>(null);

  // Auto-seed: Khởi tạo 1 vòng mặc định ngay khi tải trang nếu Circle chưa có vòng nào (mở ra là quay ngay)
  const autoSeedRef = useRef(false);
  useEffect(() => {
    if (!isLoadingWheels && wheels.length === 0 && !autoSeedRef.current && !createWheelMutation.isPending) {
      autoSeedRef.current = true;
      const defaultTitle = t.luckyWheel.wheelNumber.replace('{number}', '1');
      const sampleOptions = [
        { optionLabel: 'Phở bò' },
        { optionLabel: 'Bún chả' },
        { optionLabel: 'Cơm tấm' },
        { optionLabel: 'Bánh mì' },
      ];

      createWheelMutation.mutate(
        {
          title: defaultTitle,
          options: sampleOptions,
          initialOptions: sampleOptions.map((o) => o.optionLabel),
          soundEnabled: true,
          confettiEnabled: false,
        },
        {
          onSuccess: (newWheel) => {
            if (newWheel?.id) {
              setActiveWheelId(newWheel.id);
            }
          },
        }
      );
    }
  }, [isLoadingWheels, wheels.length, createWheelMutation, t.luckyWheel.wheelNumber]);

  // Local state per wheel (textarea, rotation, isSpinning)
  interface WheelLocalState {
    optionsText: string;
    rotation: number;
    isSpinning: boolean;
    lastResult: string | null;
  }
  const [wheelsState, setWheelsState] = useState<Record<string, WheelLocalState>>({});

  // Batch Spinning Accumulator (gom kết quả chung khi quay nhiều vòng cùng lúc)
  const activeSpinningBatchRef = useRef<Set<string>>(new Set());
  const batchResultsAccumulatorRef = useRef<
    { wheelId: string; wheelTitle: string; result: string; resultIndex: number }[]
  >([]);

  // Batch Results Modal
  const [combinedResultsModal, setCombinedResultsModal] = useState<
    { wheelId: string; wheelTitle: string; result: string; resultIndex: number }[] | null
  >(null);

  // Synchronize wheels into local state
  useEffect(() => {
    if (wheels.length === 0) return;

    setWheelsState((prev) => {
      const next: Record<string, WheelLocalState> = {};
      const activeIds = new Set(wheels.map((w) => w.id));
      wheels.forEach((w) => {
        const serverText = (w.options || []).map((o) => o.optionLabel).join('\n');
        const existing = prev[w.id];
        if (!existing) {
          next[w.id] = {
            optionsText: serverText,
            rotation: 0,
            isSpinning: false,
            lastResult: w.lastResult || null,
          };
        } else {
          const isPendingLocalEdit = pendingAutoSaveWheelIdRef.current === w.id;
          next[w.id] = {
            ...existing,
            optionsText: isPendingLocalEdit || existing.isSpinning ? existing.optionsText : serverText,
            lastResult: w.lastResult ?? existing.lastResult,
          };
        }
      });
      Object.keys(prev).forEach((id) => {
        if (!activeIds.has(id)) {
          delete next[id];
        }
      });
      return next;
    });

    if (!activeWheelId || !wheels.some((w) => w.id === activeWheelId)) {
      const fallbackId = wheels[0]?.id || null;
      setActiveWheelId(fallbackId);
      if (activeTab !== 'results' && fallbackId) {
        setActiveTab(fallbackId);
      }
    }
  }, [wheels, activeWheelId, activeTab]);

  // Active Wheel entity
  const activeWheel = useMemo(
    () => wheels.find((w) => w.id === activeWheelId) || wheels[0] || null,
    [wheels, activeWheelId]
  );

  const activeLocalState = useMemo(() => {
    if (!activeWheel) return null;
    return (
      wheelsState[activeWheel.id] || {
        optionsText: (activeWheel.options || []).map((o) => o.optionLabel).join('\n'),
        rotation: 0,
        isSpinning: false,
        lastResult: activeWheel.lastResult || null,
      }
    );
  }, [activeWheel, wheelsState]);

  // Is any wheel spinning currently?
  const isAnySpinning = useMemo(
    () => Object.values(wheelsState).some((s) => s.isSpinning),
    [wheelsState]
  );

  // Parse lines to options helper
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

  // Debounced auto-save timer
  const autoSaveTimerRef = useRef<NodeJS.Timeout | null>(null);
  const pendingAutoSaveWheelIdRef = useRef<string | null>(null);
  const triggerAutoSave = useCallback(
    (wheelId: string, text: string) => {
      pendingAutoSaveWheelIdRef.current = wheelId;
      if (autoSaveTimerRef.current) clearTimeout(autoSaveTimerRef.current);
      autoSaveTimerRef.current = setTimeout(() => {
        pendingAutoSaveWheelIdRef.current = null;
        const lines = text
          .split('\n')
          .map((l) => l.trim())
          .filter((l) => l.length > 0);
        if (lines.length >= 1) {
          updateWheelMutation.mutate({
            wheelId,
            input: {
              options: lines.map((opt, idx) => ({
                optionLabel: opt,
                color: PASTEL_WHEEL_COLORS[idx % PASTEL_WHEEL_COLORS.length],
              })),
            },
          });
        }
      }, 900);
    },
    [updateWheelMutation]
  );

  // Add default wheel without popup
  const handleAddDefaultWheel = () => {
    if (wheels.length >= 4 || isAnySpinning) return;
    const nextNumber = wheels.length + 1;
    const defaultTitle = t.luckyWheel.wheelNumber.replace('{number}', String(nextNumber));
    const sampleOptions = [
      { optionLabel: 'Phở bò' },
      { optionLabel: 'Bún chả' },
      { optionLabel: 'Cơm tấm' },
      { optionLabel: 'Bánh mì' },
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

  // Textarea change handler for active wheel
  const handleOptionsChange = (newText: string) => {
    if (!activeWheel || isAnySpinning) return;
    setWheelsState((prev) => ({
      ...prev,
      [activeWheel.id]: {
        ...(prev[activeWheel.id] || { rotation: 0, isSpinning: false, lastResult: null }),
        optionsText: newText,
      },
    }));
    triggerAutoSave(activeWheel.id, newText);
  };

  // Shuffle options for active wheel
  const handleShuffle = () => {
    if (!activeWheel || !activeLocalState || isAnySpinning) return;
    const lines = activeLocalState.optionsText
      .split('\n')
      .map((l) => l.trim())
      .filter((l) => l.length > 0);
    if (lines.length < 2) return;

    for (let i = lines.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [lines[i], lines[j]] = [lines[j]!, lines[i]!];
    }
    const shuffledText = lines.join('\n');
    handleOptionsChange(shuffledText);
  };

  // Sort options A-Z (Alphabetical)
  const handleSortAZ = () => {
    if (!activeWheel || !activeLocalState || isAnySpinning) return;
    const lines = activeLocalState.optionsText
      .split('\n')
      .map((l) => l.trim())
      .filter((l) => l.length > 0);
    if (lines.length < 2) return;

    lines.sort((a, b) => a.localeCompare(b, 'vi', { sensitivity: 'base' }));
    const sortedText = lines.join('\n');
    handleOptionsChange(sortedText);
  };

  // Save current options as initial baseline
  const [saveInitialFeedback, setSaveInitialFeedback] = useState(false);
  const handleSaveAsInitial = () => {
    if (!activeWheel || !activeLocalState || isAnySpinning) return;
    const lines = activeLocalState.optionsText
      .split('\n')
      .map((l) => l.trim())
      .filter((l) => l.length > 0);
    if (lines.length < 1) return;

    updateWheelMutation.mutate(
      {
        wheelId: activeWheel.id,
        input: {
          initialOptions: lines,
        },
      },
      {
        onSuccess: () => {
          setSaveInitialFeedback(true);
          setTimeout(() => setSaveInitialFeedback(false), 2000);
        },
      }
    );
  };

  // Reset options to initial
  const handleReset = () => {
    if (!activeWheel || isAnySpinning) return;
    const initial = activeWheel.initialOptions || [];
    if (initial.length >= 2) {
      setConfirmModal({
        isOpen: true,
        title: t.luckyWheel.resetOptions || t.common.confirm,
        description: t.luckyWheel.confirmReset,
        confirmLabel: t.luckyWheel.resetOptions || t.common.confirm,
        variant: 'warning',
        onConfirm: () => handleOptionsChange(initial.join('\n')),
      });
    } else {
      alert(t.luckyWheel.resetEmptyWarning);
    }
  };

  // Delete All Wheels (leaves 1 default wheel)
  const handleDeleteAllWheels = () => {
    if (isAnySpinning || wheels.length === 0) return;
    setConfirmModal({
      isOpen: true,
      title: t.luckyWheel.deleteAllWheels || t.common.delete,
      description: t.luckyWheel.confirmDeleteAllWheels,
      confirmLabel: t.common.delete,
      variant: 'danger',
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

  // Settings toggle (hoạt động cho cả tab setup lẫn tab kết quả)
  const currentSoundEnabled = activeWheel
    ? (activeWheel.soundEnabled ?? true)
    : (wheels[0]?.soundEnabled ?? true);

  const handleToggleSound = () => {
    const target = activeWheel || wheels[0];
    if (!target || isAnySpinning) return;
    updateWheelMutation.mutate({
      wheelId: target.id,
      input: { soundEnabled: !currentSoundEnabled },
    });
  };

  // Inline rename title
  const [isEditingTitle, setIsEditingTitle] = useState(false);
  const [editingTitleText, setEditingTitleText] = useState('');

  const startEditTitle = () => {
    if (!activeWheel || isAnySpinning) return;
    setEditingTitleText(activeWheel.title);
    setIsEditingTitle(true);
  };

  const saveEditTitle = () => {
    if (!activeWheel || isAnySpinning) return;
    const trimmed = editingTitleText.trim();
    if (trimmed && trimmed !== activeWheel.title) {
      updateWheelMutation.mutate({
        wheelId: activeWheel.id,
        input: { title: trimmed },
      });
    }
    setIsEditingTitle(false);
  };

  // Animate a single wheel rotation
  const animateWheelRotation = useCallback(
    (
      wheelId: string,
      targetIndex: number,
      totalCount: number,
      soundEnabled: boolean,
      wheelTitle: string,
      resultLabel: string
    ) => {
      const sliceDeg = 360 / totalCount;
      const targetCenterDeg = targetIndex * sliceDeg + sliceDeg / 2;
      const stopAngle = (360 - (targetCenterDeg % 360)) % 360;

      const currentRotation = wheelsState[wheelId]?.rotation || 0;
      const currentNorm = currentRotation % 360;
      const extraSpins = 6 * 360;
      let delta = stopAngle - currentNorm;
      if (delta < 0) delta += 360;
      const finalRotation = currentRotation + extraSpins + delta;

      const duration = 5200; // 5.2 seconds
      const startTime = performance.now();
      let lastTickAngle = currentRotation;

      setWheelsState((prev) => ({
        ...prev,
        [wheelId]: {
          ...(prev[wheelId] || { optionsText: '', lastResult: null }),
          isSpinning: true,
          rotation: currentRotation,
        },
      }));

      const step = (now: number) => {
        const elapsed = now - startTime;
        const progress = Math.min(elapsed / duration, 1);
        const easeOut = 1 - Math.pow(1 - progress, 4);
        const currRot = currentRotation + (finalRotation - currentRotation) * easeOut;

        if (soundEnabled && Math.abs(currRot - lastTickAngle) >= sliceDeg) {
          audio.playTick();
          lastTickAngle = currRot;
        }

        setWheelsState((prev) => ({
          ...prev,
          [wheelId]: {
            ...(prev[wheelId] || { optionsText: '', lastResult: null }),
            isSpinning: true,
            rotation: currRot,
          },
        }));

        if (progress < 1) {
          requestAnimationFrame(step);
        } else {
          setWheelsState((prev) => ({
            ...prev,
            [wheelId]: {
              ...(prev[wheelId] || { optionsText: '' }),
              isSpinning: false,
              rotation: finalRotation,
              lastResult: resultLabel,
            },
          }));

          if (soundEnabled) audio.playFanfare();

          // Add this result to the batch accumulator
          batchResultsAccumulatorRef.current.push({
            wheelId,
            wheelTitle,
            result: resultLabel,
            resultIndex: targetIndex,
          });

          // Remove from active batch
          activeSpinningBatchRef.current.delete(wheelId);

          // If ALL spinning wheels in this active batch have completed, display combined modal!
          if (activeSpinningBatchRef.current.size === 0) {
            const rawBatch = [...batchResultsAccumulatorRef.current];

            // Sắp xếp các kết quả theo thứ tự của wheels
            const sortedBatch = [...rawBatch].sort((a, b) => {
              const idxA = wheels.findIndex((w) => w.id === a.wheelId);
              const idxB = wheels.findIndex((w) => w.id === b.wheelId);
              return idxA - idxB;
            });

            setCombinedResultsModal(sortedBatch);

            // Nối kết quả của các vòng trong lần này bằng dấu " - " (ghi dạng text như khi nhập)
            const roundLine = sortedBatch.map((b) => b.result).join(' - ');
            setResultsText((prev) => (prev ? `${prev}\n${roundLine}` : roundLine));

            batchResultsAccumulatorRef.current = [];
          }
        }
      };

      requestAnimationFrame(step);
    },
    [wheelsState, wheels]
  );

  // Spin a single wheel
  const handleSpinSingle = (wheel: DecisionWheelEntity) => {
    const localState = wheelsState[wheel.id];
    if (localState?.isSpinning) return;

    const parsed = parseOptions(localState?.optionsText || '');
    if (parsed.length < 1) return;

    // Register into active batch
    activeSpinningBatchRef.current.add(wheel.id);

    spinWheelMutation.mutate(wheel.id, {
      onSuccess: (res) => {
        const targetIdx =
          res.selectedOptionIndex !== undefined
            ? res.selectedOptionIndex
            : parsed.findIndex((p) => p.label === res.selectedOption.optionLabel);
        const validIdx = targetIdx >= 0 ? targetIdx : 0;

        animateWheelRotation(
          wheel.id,
          validIdx,
          parsed.length,
          wheel.soundEnabled ?? true,
          wheel.title,
          res.selectedOption.optionLabel
        );
      },
      onError: () => {
        activeSpinningBatchRef.current.delete(wheel.id);
      },
    });
  };

  // Spin ALL wheels simultaneously
  const handleSpinAll = () => {
    if (wheels.length === 0 || isAnySpinning || spinAllMutation.isPending) return;

    wheels.forEach((w) => {
      const parsed = parseOptions(wheelsState[w.id]?.optionsText || '');
      if (parsed.length >= 1) {
        activeSpinningBatchRef.current.add(w.id);
      }
    });

    spinAllMutation.mutate(undefined, {
      onSuccess: (results: SpinWheelResult[]) => {
        results.forEach((r: SpinWheelResult) => {
          const w = wheels.find((item) => item.id === r.wheelId);
          if (!w) return;
          const parsed = parseOptions(wheelsState[w.id]?.optionsText || '');
          if (parsed.length < 1) return;

          const targetIdx =
            r.selectedOptionIndex !== undefined
              ? r.selectedOptionIndex
              : parsed.findIndex((p) => p.label === r.selectedOption.optionLabel);
          const validIdx = targetIdx >= 0 ? targetIdx : 0;

          animateWheelRotation(
            w.id,
            validIdx,
            parsed.length,
            w.soundEnabled ?? true,
            w.title,
            r.selectedOption.optionLabel
          );
        });
      },
      onError: () => {
        activeSpinningBatchRef.current.clear();
      },
    });
  };

  // Remove result from a wheel
  const handleRemoveResult = (wheelId: string, resultIndex: number) => {
    const local = wheelsState[wheelId];
    if (!local) return;
    const lines = local.optionsText
      .split('\n')
      .map((l) => l.trim())
      .filter((l) => l.length > 0);

    if (resultIndex >= 0 && resultIndex < lines.length) {
      lines.splice(resultIndex, 1);
      const newText = lines.join('\n');
      setWheelsState((prev) => ({
        ...prev,
        [wheelId]: {
          ...prev[wheelId]!,
          optionsText: newText,
        },
      }));
      triggerAutoSave(wheelId, newText);
    }

    setCombinedResultsModal((prev) => {
      if (!prev) return null;
      const remaining = prev.filter(
        (p) => !(p.wheelId === wheelId && p.resultIndex === resultIndex),
      );
      return remaining.length > 0 ? remaining : null;
    });
  };

  // Sort results: toggle between alphabetical (A-Z) and reverse order
  const handleSortResults = () => {
    if (resultLines.length < 2) return;
    const isSortedAZ = resultLines.every(
      (line, idx, arr) => idx === 0 || line.localeCompare(arr[idx - 1]!, 'vi') >= 0
    );
    const sorted = isSortedAZ
      ? [...resultLines].reverse()
      : [...resultLines].sort((a, b) => a.localeCompare(b, 'vi'));
    setResultsText(sorted.join('\n'));
  };

  // Share results board to circle chat channel
  const handleShareResultsToChat = () => {
    if (resultLines.length === 0 || shareResultsMutation.isPending) return;
    shareResultsMutation.mutate(
      resultLines.map((line, idx) => ({
        wheelTitle: (t.luckyWheel.turnNumber || 'Lần {number}').replace('{number}', String(idx + 1)),
        winner: line,
      })),
      {
        onSuccess: () => {
          setShareSuccess(true);
          setTimeout(() => setShareSuccess(false), 2500);
        },
      }
    );
  };

  // Clear all results history with confirmation
  const handleClearResults = () => {
    if (resultLines.length === 0) return;
    setConfirmModal({
      isOpen: true,
      title: t.luckyWheel.clearResults || t.common.delete,
      description: t.luckyWheel.confirmClearResultsDesc,
      confirmLabel: t.common.delete,
      variant: 'danger',
      onConfirm: () => setResultsText(''),
    });
  };

  // Realtime Socket.IO listener
  useEffect(() => {
    const socket = getSocket();
    if (!socket) return;

    const handleWheelSpun = (data: any) => {
      if (data.spunBy?.userId === user?.id) return; // Ignore own trigger already animated

      if (data.isSpinAll && Array.isArray(data.results)) {
        data.results.forEach((r: any) => {
          const w = wheels.find((item) => item.id === r.wheelId);
          if (!w) return;
          const parsed = parseOptions(wheelsState[w.id]?.optionsText || '');
          if (parsed.length >= 1) {
            animateWheelRotation(
              w.id,
              r.selectedOptionIndex ?? 0,
              parsed.length,
              w.soundEnabled ?? true,
              w.title,
              r.selectedOption.optionLabel
            );
          }
        });
      } else if (data.wheelId) {
        const w = wheels.find((item) => item.id === data.wheelId);
        if (w) {
          const parsed = parseOptions(wheelsState[w.id]?.optionsText || '');
          if (parsed.length >= 1) {
            animateWheelRotation(
              w.id,
              data.selectedOptionIndex ?? 0,
              parsed.length,
              w.soundEnabled ?? true,
              w.title,
              data.selectedOption.optionLabel
            );
          }
        }
      }
    };

    const handleWheelsUpdated = (data: any) => {
      if (data?.circleId === circleId) {
        queryClient.invalidateQueries({ queryKey: TOOLS_KEYS.wheels(circleId) });
        queryClient.invalidateQueries({ queryKey: TOOLS_KEYS.wheelFolders(circleId) });
      }
    };

    socket.on('circle:wheel-spun', handleWheelSpun);
    socket.on('circle:wheels-updated', handleWheelsUpdated);
    return () => {
      socket.off('circle:wheel-spun', handleWheelSpun);
      socket.off('circle:wheels-updated', handleWheelsUpdated);
    };
  }, [wheels, wheelsState, user?.id, animateWheelRotation, parseOptions, circleId, queryClient]);

  if (isLoadingWheels) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[400px] gap-3">
        <LoadingIndicator label={t.common.loading} size="lg" />
        <p className="text-sm text-circle-slate dark:text-circle-dark-muted">{t.luckyWheel.saving}</p>
      </div>
    );
  }

  // Active wheel parsed options
  const activeParsedOptions = parseOptions(activeLocalState?.optionsText || '');

  // Calculate dynamic wheel size depending on panel collapsed state
  const getWheelSize = (count: number) => {
    if (isPanelCollapsed) {
      if (count === 1) return 460;
      if (count === 2) return 320;
      if (count === 3) return 280;
      return 260; // 4 wheels 2x2
    } else {
      if (count === 1) return 360;
      if (count === 2) return 250;
      if (count === 3) return 220;
      return 210; // 4 wheels 2x2
    }
  };

  const wheelSize = getWheelSize(wheels.length);

  // Loại bỏ tất cả kết quả trúng thưởng vừa quay và đóng modal
  const handleRemoveAllBatchResults = () => {
    if (!combinedResultsModal) return;
    combinedResultsModal.forEach((item) => {
      handleRemoveResult(item.wheelId, item.resultIndex);
    });
    setCombinedResultsModal(null);
  };

  return (
    <div className="relative flex-1 flex flex-col h-full bg-circle-canvas dark:bg-circle-dark-surface overflow-hidden transition-colors">
      {/* Floating Pill Controls */}
      <div className="pointer-events-none absolute top-4 left-0 right-0 z-20 flex flex-col items-center px-4 md:px-6">
        <div className="w-full max-w-6xl mx-auto flex items-center justify-end gap-2.5">
          {/* Add Wheel Pill Button */}
          <Pill
            className="pointer-events-auto px-4"
            onClick={handleAddDefaultWheel}
            disabled={wheels.length >= 4 || isAnySpinning || createWheelMutation.isPending}
            title={wheels.length >= 4 ? t.luckyWheel.maxWheelsBadge : undefined}
          >
            <Plus className="w-4 h-4 text-circle-sage dark:text-circle-dark-primary" />
            <span>{t.luckyWheel.addWheel}</span>
          </Pill>

          {/* Spin All Pill Button */}
          {wheels.length > 0 && (
            <Pill
              variant="primary"
              className="pointer-events-auto px-4"
              onClick={handleSpinAll}
              disabled={isAnySpinning || spinAllMutation.isPending}
            >
              <RotateCw className={`w-4 h-4 ${isAnySpinning ? 'animate-spin' : ''}`} />
              <span>{t.luckyWheel.spinAll}</span>
            </Pill>
          )}
        </div>
      </div>

      {/* Scroll-under Content Layer */}
      <div className="flex-1 overflow-y-auto px-4 md:px-6 pt-16 md:pt-18 pb-12">
        {/* Main Responsive Layout */}
        <div className="relative flex flex-col lg:flex-row gap-6 lg:gap-8 w-full flex-1 items-stretch max-w-6xl mx-auto">
        {/* LEFT COLUMN: Visual Arena */}
        <div className="flex-1 flex flex-col items-center justify-center p-2 sm:p-4 transition-all min-h-[460px]">
          {/* SÂN KHẤU VÒNG QUAY (VISUAL ARENA) */}
          {wheels.length === 0 ? (
            <div className="flex-1 flex flex-col items-center justify-center p-8 text-center">
              <Compass className="w-16 h-16 text-circle-slate/30 dark:text-circle-dark-muted/30 mb-3" />
              <h3 className="text-base font-semibold text-circle-charcoal dark:text-circle-dark-text mb-1">
                {t.luckyWheel.emptyWheelsTitle}
              </h3>
              <p className="text-xs text-circle-slate dark:text-circle-dark-muted max-w-sm mb-4">
                {t.luckyWheel.emptyWheelsDesc}
              </p>
              <button
                onClick={handleAddDefaultWheel}
                className="inline-flex items-center gap-1.5 px-5 h-9 text-xs sm:text-sm font-bold rounded-full bg-circle-primary hover:bg-circle-sage text-circle-charcoal shadow-sm transition-all active:scale-95 cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                <span>{t.luckyWheel.createWheel}</span>
              </button>
            </div>
          ) : (
            <div className="flex-1 flex flex-col items-center justify-center py-6 w-full">
              {/* 1 VÒNG: Hiển thị 1 vòng to chính giữa */}
              {wheels.length === 1 && (
                <div className="flex flex-col items-center justify-center gap-3">
                  {/* Tên vòng xoay ghi trên vòng: ấn vào tên mới mở bảng setup */}
                  <button
                    type="button"
                    onClick={() => {
                      setActiveWheelId(wheels[0]!.id);
                      setActiveTab(wheels[0]!.id);
                      setIsPanelCollapsed(false);
                    }}
                    className={`flex items-center justify-center gap-1.5 px-3 py-1 rounded-xl border text-xs sm:text-sm font-bold transition-all shadow-2xs w-36 ${
                      activeWheelId === wheels[0]!.id
                        ? 'bg-circle-primary border-circle-primary text-circle-charcoal shadow-xs'
                        : 'bg-white/90 dark:bg-circle-dark-surface/90 border-circle-hairline/80 dark:border-white/12 text-circle-charcoal dark:text-circle-dark-text hover:bg-circle-wash dark:hover:bg-circle-dark-wash'
                    }`}
                    title={wheels[0]!.title}
                  >
                    <Compass className={`w-3.5 h-3.5 shrink-0 ${activeWheelId === wheels[0]!.id ? 'text-white' : 'text-circle-sage dark:text-circle-dark-primary'}`} />
                    <span className="truncate">{wheels[0]!.title}</span>
                  </button>

                  <WheelCanvas
                    options={parseOptions(wheelsState[wheels[0]!.id]?.optionsText || '')}
                    rotation={wheelsState[wheels[0]!.id]?.rotation || 0}
                    size={wheelSize}
                    onClick={() => {
                      handleSpinSingle(wheels[0]!);
                    }}
                  />
                </div>
              )}

              {/* 2 VÒNG: Hàng trên 2 vòng đặt cạnh nhau */}
              {wheels.length === 2 && (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-8 w-full max-w-3xl justify-items-center">
                  {wheels.map((wheel) => {
                    const local = wheelsState[wheel.id];
                    const parsed = parseOptions(local?.optionsText || '');
                    return (
                      <div
                        key={wheel.id}
                        className="flex flex-col items-center gap-2.5 p-2 rounded-2xl transition-all"
                      >
                        {/* Tên vòng quay ghi trên vòng: ấn vào tên mới mở bảng setup */}
                        <button
                          type="button"
                          onClick={() => {
                            setActiveWheelId(wheel.id);
                            setActiveTab(wheel.id);
                            setIsPanelCollapsed(false);
                          }}
                          className={`flex items-center justify-center gap-1.5 px-3 py-1 rounded-xl border text-xs sm:text-sm font-bold transition-all shadow-2xs w-36 ${
                            activeWheelId === wheel.id
                              ? 'bg-circle-primary border-circle-primary text-circle-charcoal shadow-xs'
                              : 'bg-white/90 dark:bg-circle-dark-surface/90 border-circle-hairline/80 dark:border-white/12 text-circle-charcoal dark:text-circle-dark-text hover:bg-circle-wash dark:hover:bg-circle-dark-wash'
                          }`}
                          title={wheel.title}
                        >
                          <Compass className={`w-3.5 h-3.5 shrink-0 ${activeWheelId === wheel.id ? 'text-white' : 'text-circle-sage dark:text-circle-dark-primary'}`} />
                          <span className="truncate">{wheel.title}</span>
                        </button>

                        <WheelCanvas
                          options={parsed}
                          rotation={local?.rotation || 0}
                          size={wheelSize}
                          onClick={() => {
                            handleSpinSingle(wheel);
                          }}
                        />
                      </div>
                    );
                  })}
                </div>
              )}

              {/* 3 VÒNG: Hàng trên 2 vòng, Hàng dưới 1 vòng ở giữa */}
              {wheels.length === 3 && (
                <div className="flex flex-col items-center gap-8 w-full max-w-3xl">
                  {/* Top row: 2 wheels */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-8 w-full justify-items-center">
                    {wheels.slice(0, 2).map((wheel) => {
                      const local = wheelsState[wheel.id];
                      const parsed = parseOptions(local?.optionsText || '');
                      return (
                        <div
                          key={wheel.id}
                          className="flex flex-col items-center gap-2.5 p-2 rounded-2xl transition-all"
                        >
                          {/* Tên vòng quay ghi trên vòng: ấn vào tên mới mở bảng setup */}
                          <button
                            type="button"
                            onClick={() => {
                              setActiveWheelId(wheel.id);
                              setActiveTab(wheel.id);
                              setIsPanelCollapsed(false);
                            }}
                            className={`flex items-center justify-center gap-1.5 px-3 py-1 rounded-xl border text-xs sm:text-sm font-bold transition-all shadow-2xs w-36 ${
                              activeWheelId === wheel.id
                                ? 'bg-circle-primary border-circle-primary text-circle-charcoal shadow-xs'
                              : 'bg-white/90 dark:bg-circle-dark-surface/90 border-circle-hairline/80 dark:border-white/12 text-circle-charcoal dark:text-circle-dark-text hover:bg-circle-wash dark:hover:bg-circle-dark-wash'
                            }`}
                            title={wheel.title}
                          >
                            <Compass className={`w-3.5 h-3.5 shrink-0 ${activeWheelId === wheel.id ? 'text-white' : 'text-circle-sage dark:text-circle-dark-primary'}`} />
                            <span className="truncate">{wheel.title}</span>
                          </button>

                          <WheelCanvas
                            options={parsed}
                            rotation={local?.rotation || 0}
                            size={wheelSize}
                            onClick={() => {
                              handleSpinSingle(wheel);
                            }}
                          />
                        </div>
                      );
                    })}
                  </div>

                  {/* Bottom row: 1 wheel centered */}
                  {wheels[2] && (
                    <div className="flex flex-col items-center gap-2.5 p-2 rounded-2xl transition-all">
                      {/* Tên vòng quay ghi trên vòng: ấn vào tên mới mở bảng setup */}
                      <button
                        type="button"
                        onClick={() => {
                          setActiveWheelId(wheels[2]!.id);
                          setActiveTab(wheels[2]!.id);
                          setIsPanelCollapsed(false);
                        }}
                        className={`flex items-center justify-center gap-1.5 px-3 py-1 rounded-xl border text-xs sm:text-sm font-bold transition-all shadow-2xs w-36 ${
                          activeWheelId === wheels[2]!.id
                            ? 'bg-circle-primary border-circle-primary text-circle-charcoal shadow-xs'
                            : 'bg-white/90 dark:bg-circle-dark-surface/90 border-circle-hairline/80 dark:border-white/12 text-circle-charcoal dark:text-circle-dark-text hover:bg-circle-wash dark:hover:bg-circle-dark-wash'
                        }`}
                        title={wheels[2]!.title}
                      >
                        <Compass className={`w-3.5 h-3.5 shrink-0 ${activeWheelId === wheels[2]!.id ? 'text-white' : 'text-circle-sage dark:text-circle-dark-primary'}`} />
                        <span className="truncate">{wheels[2]!.title}</span>
                      </button>

                      <WheelCanvas
                        options={parseOptions(wheelsState[wheels[2]!.id]?.optionsText || '')}
                        rotation={wheelsState[wheels[2]!.id]?.rotation || 0}
                        size={wheelSize}
                        onClick={() => {
                          handleSpinSingle(wheels[2]!);
                        }}
                      />
                    </div>
                  )}
                </div>
              )}

              {/* 4 VÒNG: LƯỚI 2x2 (2 vòng hàng trên, 2 vòng hàng dưới) */}
              {wheels.length === 4 && (
                <div className="grid grid-cols-2 gap-4 sm:gap-8 w-full max-w-3xl justify-items-center">
                  {wheels.map((wheel) => {
                    const local = wheelsState[wheel.id];
                    const parsed = parseOptions(local?.optionsText || '');
                    return (
                      <div
                        key={wheel.id}
                        className="flex flex-col items-center gap-2.5 p-2 rounded-2xl transition-all"
                      >
                        {/* Tên vòng quay ghi trên vòng: ấn vào tên mới mở bảng setup */}
                        <button
                          type="button"
                          onClick={() => {
                            setActiveWheelId(wheel.id);
                            setActiveTab(wheel.id);
                            setIsPanelCollapsed(false);
                          }}
                          className={`flex items-center justify-center gap-1.5 px-3 py-1 rounded-xl border text-xs sm:text-sm font-bold transition-all shadow-2xs w-36 ${
                            activeWheelId === wheel.id
                              ? 'bg-circle-primary border-circle-primary text-circle-charcoal shadow-xs'
                              : 'bg-white/90 dark:bg-circle-dark-surface/90 border-circle-hairline/80 dark:border-white/12 text-circle-charcoal dark:text-circle-dark-text hover:bg-circle-wash dark:hover:bg-circle-dark-wash'
                          }`}
                          title={wheel.title}
                        >
                          <Compass className={`w-3.5 h-3.5 shrink-0 ${activeWheelId === wheel.id ? 'text-white' : 'text-circle-sage dark:text-circle-dark-primary'}`} />
                          <span className="truncate">{wheel.title}</span>
                        </button>

                        <WheelCanvas
                          options={parsed}
                          rotation={local?.rotation || 0}
                          size={wheelSize}
                          onClick={() => {
                            handleSpinSingle(wheel);
                          }}
                        />
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </div>

        {/* RIGHT COLUMN: "CÁI BẢNG" (TABBED OPTIONS BOARD & RESULTS) */}
        {!isPanelCollapsed && (
          <div className="relative w-full lg:w-[380px] xl:w-[420px] flex flex-col bg-white dark:bg-circle-dark-surface rounded-2xl border border-circle-hairline/80 dark:border-circle-dark-hairline shadow-sm p-4 sm:p-5 transition-all">
            {/* Nút thu gọn bảng: Nằm giữa cái viền luôn nửa trong nửa ngoài, to và thẳng hàng với nút mở bảng */}
            <button
              type="button"
              onClick={() => setIsPanelCollapsed(true)}
              className="absolute top-6 -left-4 z-30 w-8 h-12 flex items-center justify-center rounded-xl bg-white dark:bg-circle-dark-surface border border-circle-hairline/80 dark:border-white/12 shadow-md hover:bg-circle-wash dark:hover:bg-circle-dark-wash text-circle-slate dark:text-circle-dark-muted hover:text-circle-primary dark:hover:text-circle-primary transition-all active:scale-90 group cursor-pointer"
              title={t.luckyWheel.collapsePanel}
              aria-label={t.luckyWheel.collapsePanel}
            >
              <PanelRightClose className="w-4.5 h-4.5 group-hover:scale-110 transition-transform" />
            </button>

            <div className="overflow-x-auto pb-3 border-b border-circle-hairline dark:border-circle-dark-hairline">
              <PillGroup>
                {wheels.map((wheel) => (
                  <PillSegment
                    key={wheel.id}
                    active={activeTab === wheel.id}
                    onClick={() => {
                      setActiveTab(wheel.id);
                      setActiveWheelId(wheel.id);
                    }}
                    className="max-w-40"
                    title={wheel.title}
                  >
                    <span className="truncate">{wheel.title}</span>
                  </PillSegment>
                ))}
                <PillSegment active={activeTab === 'results'} onClick={() => setActiveTab('results')}>
                  <Trophy className="w-3.5 h-3.5 shrink-0" />
                  {t.luckyWheel.resultsTab}
                  {resultLinesCount > 0 && <span className="tabular-nums">{resultLinesCount}</span>}
                </PillSegment>
              </PillGroup>
            </div>

            {/* TAB CONTENT: KẾT QUẢ (DẠNG TEXT CHỈ ĐỌC, GHI THEO LẦN) */}
            {activeTab === 'results' ? (
              <div className="flex-1 flex flex-col pt-4 gap-3">
                <div className="flex items-center justify-between pb-2 border-b border-circle-hairline dark:border-circle-dark-hairline">
                  <div className="flex items-center gap-2">
                    <Trophy className="w-4 h-4 text-circle-warning" />
                    <span className="font-bold text-sm text-circle-charcoal dark:text-circle-dark-text truncate">
                      {t.luckyWheel.resultsHistoryTitle}
                    </span>
                    <span className="text-xs text-circle-slate dark:text-circle-dark-muted font-semibold">
                      ({resultLinesCount})
                    </span>
                  </div>
                </div>

                {/* Textarea lớn chỉ đọc hiển thị kết quả */}
                <div className="flex-1 flex flex-col gap-1.5">
                  <textarea
                    value={resultsText}
                    readOnly
                    placeholder={t.luckyWheel.resultsPlaceholder}
                    className="w-full flex-1 min-h-[220px] p-3 text-sm rounded-xl border border-circle-hairline dark:border-circle-dark-hairline bg-circle-canvas dark:bg-circle-dark-canvas text-circle-charcoal dark:text-circle-dark-text placeholder:text-circle-slate/60 dark:placeholder:text-circle-dark-muted/60 focus:outline-none resize-none leading-relaxed transition-all font-mono select-text cursor-default"
                  />
                  <p className="text-[11px] text-circle-slate dark:text-circle-dark-muted truncate">
                    {t.luckyWheel.resultsHint}
                  </p>
                </div>

                {/* Thanh tác vụ dưới cùng: Sắp xếp, Gửi tin nhắn, Xoá tất cả (Icons only) */}
                <div className="grid grid-cols-3 gap-2 pt-2 border-t border-circle-hairline dark:border-circle-dark-hairline">
                  {/* Nút Sắp xếp */}
                  <button
                    onClick={handleSortResults}
                    disabled={resultLinesCount < 2}
                    className="flex items-center justify-center py-2 px-2 rounded-xl border border-circle-hairline dark:border-circle-dark-hairline bg-white dark:bg-circle-dark-surface hover:bg-circle-wash dark:hover:bg-circle-dark-wash text-circle-charcoal dark:text-circle-dark-text disabled:opacity-40 transition-all active:scale-95 cursor-pointer"
                    title={t.luckyWheel.sortResults}
                    aria-label={t.luckyWheel.sortResults}
                  >
                    <ArrowDownAZ className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
                  </button>

                  {/* Nút Gửi bảng kết quả vào tin nhắn */}
                  <button
                    onClick={handleShareResultsToChat}
                    disabled={resultLinesCount === 0 || shareResultsMutation.isPending}
                    className="flex items-center justify-center py-2 px-2 rounded-xl border border-circle-hairline dark:border-circle-dark-hairline bg-white dark:bg-circle-dark-surface hover:bg-circle-wash dark:hover:bg-circle-dark-wash text-circle-charcoal dark:text-circle-dark-text disabled:opacity-40 transition-all active:scale-95 cursor-pointer"
                    title={shareSuccess ? t.luckyWheel.shareResultsSuccess : t.luckyWheel.shareResultsToChat}
                    aria-label={t.luckyWheel.shareResultsToChat}
                  >
                    {shareSuccess ? (
                      <Check className="w-4 h-4 text-circle-success dark:text-circle-dark-success" />
                    ) : (
                      <Share2 className="w-4 h-4 text-circle-success dark:text-circle-dark-success" />
                    )}
                  </button>

                  {/* Nút Xoá tất cả kết quả */}
                  <button
                    onClick={handleClearResults}
                    disabled={resultLinesCount === 0}
                    className="flex items-center justify-center py-2 px-2 rounded-xl border border-circle-hairline dark:border-circle-dark-hairline bg-white dark:bg-circle-dark-surface hover:bg-circle-danger/10 dark:hover:bg-circle-danger/20 hover:border-circle-danger dark:hover:border-circle-danger/40 text-circle-charcoal dark:text-circle-dark-text disabled:opacity-40 transition-all active:scale-95 cursor-pointer"
                    title={t.luckyWheel.clearResults}
                    aria-label={t.luckyWheel.clearResults}
                  >
                    <Trash2 className="w-4 h-4 text-circle-danger dark:text-circle-dark-danger" />
                  </button>
                </div>

                {/* Hàng thiết lập ở đáy: Bật/Tắt âm thanh & Xoá tất cả vòng quay (đồng bộ với Tab Setup) */}
                <div className="flex items-center justify-between pt-2 border-t border-circle-hairline dark:border-circle-dark-hairline text-xs">
                  {/* Sound Toggle */}
                  <button
                    onClick={handleToggleSound}
                    disabled={isAnySpinning}
                    className="flex items-center gap-1.5 text-circle-slate dark:text-circle-dark-muted hover:text-circle-charcoal dark:hover:text-circle-dark-text disabled:opacity-40 transition-colors cursor-pointer"
                  >
                    {currentSoundEnabled ? (
                      <Volume2 className="w-4 h-4 text-circle-primary dark:text-circle-dark-primary" />
                    ) : (
                      <VolumeX className="w-4 h-4 text-circle-slate/60 dark:text-circle-dark-muted/60" />
                    )}
                    <span>{t.luckyWheel.soundSetting}</span>
                  </button>

                  {/* Delete All Wheels Button */}
                  <button
                    onClick={handleDeleteAllWheels}
                    disabled={isAnySpinning || wheels.length === 0}
                    className="flex items-center gap-1 text-circle-danger hover:text-circle-danger font-semibold disabled:opacity-30 transition-colors cursor-pointer"
                    title={t.luckyWheel.deleteAllWheels}
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>{t.luckyWheel.deleteAllWheels}</span>
                  </button>
                </div>
              </div>
            ) : (
              /* TAB CONTENT: ACTIVE WHEEL (OPTIONS & SETTINGS) */
              activeWheel && (
                <div className="flex-1 flex flex-col pt-4 gap-4">
                  {/* Wheel Title Row */}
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
                          autoFocus
                          disabled={isAnySpinning}
                          className="flex-1 px-2.5 py-1 text-sm font-semibold rounded-lg border border-circle-primary bg-circle-canvas dark:bg-circle-dark-canvas text-circle-charcoal dark:text-circle-dark-text focus:outline-none disabled:opacity-50"
                        />
                        <button
                          onClick={saveEditTitle}
                          disabled={isAnySpinning}
                          className="p-1 rounded-md bg-circle-primary hover:bg-circle-sage text-circle-charcoal disabled:opacity-50 cursor-pointer"
                        >
                          <Check className="w-4 h-4" />
                        </button>
                      </div>
                    ) : (
                      <div className="flex items-center gap-2 flex-1 group">
                        <span className="font-bold text-sm text-circle-charcoal dark:text-circle-dark-text truncate max-w-[240px]">
                          {activeWheel.title}
                        </span>
                        {!isAnySpinning && (
                          <button
                            onClick={startEditTitle}
                            className="opacity-70 group-hover:opacity-100 p-1 rounded hover:bg-circle-wash dark:hover:bg-circle-dark-wash text-circle-slate dark:text-circle-dark-muted transition-opacity cursor-pointer"
                            title={t.luckyWheel.renameWheel}
                          >
                            <Edit2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    )}

                    {/* Delete wheel if more than 1 wheel */}
                    {wheels.length > 1 && (
                      <button
                        onClick={() => {
                          if (isAnySpinning) return;
                          setConfirmModal({
                            isOpen: true,
                            title: t.luckyWheel.confirmDeleteTitle || t.common.delete,
                            description: t.luckyWheel.confirmDeleteDesc,
                            confirmLabel: t.common.delete,
                            variant: 'danger',
                            onConfirm: () => deleteWheelMutation.mutate(activeWheel.id),
                          });
                        }}
                        disabled={isAnySpinning}
                        className="p-1.5 rounded-lg text-circle-slate dark:text-circle-dark-muted hover:text-circle-danger hover:bg-circle-danger/10 dark:hover:bg-circle-danger/20 disabled:opacity-30 transition-colors cursor-pointer"
                        title={t.luckyWheel.confirmDeleteTitle}
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>

                  {/* Textarea: Large, 1 line = 1 option */}
                  <div className="flex-1 flex flex-col gap-1.5">
                    <div className="flex items-center justify-between text-xs text-circle-slate dark:text-circle-dark-muted">
                      <span className="font-medium">{t.luckyWheel.optionsListTitle}</span>
                      <span
                        className={`font-semibold ${
                          activeParsedOptions.length < 1 ? 'text-circle-warning' : 'text-circle-primary dark:text-circle-dark-primary'
                        }`}
                      >
                        {t.luckyWheel.optionsCount.replace(
                          '{count}',
                          String(activeParsedOptions.length)
                        )}
                      </span>
                    </div>

                    <textarea
                      value={activeLocalState?.optionsText || ''}
                      onChange={(e) => handleOptionsChange(e.target.value)}
                      readOnly={isAnySpinning}
                      placeholder={t.luckyWheel.optionsPlaceholder}
                      className="w-full flex-1 min-h-[200px] p-3 text-sm rounded-xl border border-circle-hairline dark:border-circle-dark-hairline bg-circle-canvas dark:bg-circle-dark-canvas text-circle-charcoal dark:text-circle-dark-text placeholder:text-circle-slate/60 dark:placeholder:text-circle-dark-muted/60 focus:bg-white dark:focus:bg-circle-dark-canvas focus:ring-2 focus:ring-circle-primary/40 focus:outline-none resize-none leading-relaxed transition-all font-mono disabled:opacity-50"
                    />

                    <p className="text-[11px] text-circle-slate dark:text-circle-dark-muted">{t.luckyWheel.optionsHint}</p>
                  </div>

                  {/* Action Buttons: Shuffle, Sort A-Z, Save Initial & Reset (Icons only, no text) */}
                  <div className="grid grid-cols-4 gap-2 pt-1 border-t border-circle-hairline dark:border-circle-dark-hairline">
                    {/* Shuffle Button */}
                    <button
                      onClick={handleShuffle}
                      disabled={isAnySpinning}
                      className="flex items-center justify-center py-2 px-2 rounded-xl border border-circle-hairline dark:border-circle-dark-hairline bg-white dark:bg-circle-dark-surface hover:bg-circle-wash dark:hover:bg-circle-dark-wash text-circle-charcoal dark:text-circle-dark-text disabled:opacity-40 transition-all active:scale-95 cursor-pointer"
                      title={t.luckyWheel.shuffleOptions}
                      aria-label={t.luckyWheel.shuffleOptions}
                    >
                      <Shuffle className="w-4 h-4 text-circle-sage dark:text-circle-dark-primary" />
                    </button>

                    {/* Sort A-Z Button */}
                    <button
                      onClick={handleSortAZ}
                      disabled={isAnySpinning}
                      className="flex items-center justify-center py-2 px-2 rounded-xl border border-circle-hairline dark:border-circle-dark-hairline bg-white dark:bg-circle-dark-surface hover:bg-circle-wash dark:hover:bg-circle-dark-wash text-circle-charcoal dark:text-circle-dark-text disabled:opacity-40 transition-all active:scale-95 cursor-pointer"
                      title={t.luckyWheel.sortAZ}
                      aria-label={t.luckyWheel.sortAZ}
                    >
                      <ArrowDownAZ className="w-4 h-4 text-indigo-500" />
                    </button>

                    {/* Save as Initial Button */}
                    <button
                      onClick={handleSaveAsInitial}
                      disabled={isAnySpinning || updateWheelMutation.isPending}
                      className={`flex items-center justify-center py-2 px-2 rounded-xl border transition-all active:scale-95 ${
                        saveInitialFeedback
                          ? 'border-circle-primary bg-circle-wash dark:bg-circle-dark-wash text-circle-sage dark:text-circle-dark-primary'
                          : 'border-circle-hairline dark:border-circle-dark-hairline bg-white dark:bg-circle-dark-surface hover:bg-circle-wash dark:hover:bg-circle-dark-wash text-circle-charcoal dark:text-circle-dark-text disabled:opacity-40 cursor-pointer'
                      }`}
                      title={t.luckyWheel.saveAsInitial}
                      aria-label={t.luckyWheel.saveAsInitial}
                    >
                      <BookmarkCheck
                        className={`w-4 h-4 ${
                          saveInitialFeedback ? 'text-circle-primary' : 'text-circle-sage dark:text-circle-dark-primary'
                        }`}
                      />
                    </button>

                    {/* Reset Button */}
                    <button
                      onClick={handleReset}
                      disabled={isAnySpinning}
                      className="flex items-center justify-center py-2 px-2 rounded-xl border border-circle-hairline dark:border-circle-dark-hairline bg-white dark:bg-circle-dark-surface hover:bg-circle-wash dark:hover:bg-circle-dark-wash text-circle-charcoal dark:text-circle-dark-text disabled:opacity-40 transition-all active:scale-95 cursor-pointer"
                      title={t.luckyWheel.resetOptions}
                      aria-label={t.luckyWheel.resetOptions}
                    >
                      <RotateCcw className="w-4 h-4 text-circle-warning" />
                    </button>
                  </div>

                  {/* Wheel Settings: Sound and Delete All */}
                  <div className="flex items-center justify-between pt-2 border-t border-circle-hairline dark:border-circle-dark-hairline text-xs">
                    {/* Sound Toggle */}
                    <button
                      onClick={handleToggleSound}
                      disabled={isAnySpinning}
                      className="flex items-center gap-1.5 text-circle-slate dark:text-circle-dark-muted hover:text-circle-charcoal dark:hover:text-circle-dark-text disabled:opacity-40 transition-colors cursor-pointer"
                    >
                      {activeWheel.soundEnabled ? (
                        <Volume2 className="w-4 h-4 text-circle-primary dark:text-circle-dark-primary" />
                      ) : (
                        <VolumeX className="w-4 h-4 text-circle-slate/60 dark:text-circle-dark-muted/60" />
                      )}
                      <span>{t.luckyWheel.soundSetting}</span>
                    </button>

                    {/* Delete All Wheels Button */}
                    <button
                      onClick={handleDeleteAllWheels}
                      disabled={isAnySpinning || wheels.length === 0}
                      className="flex items-center gap-1 text-circle-danger hover:text-circle-danger font-semibold disabled:opacity-30 transition-colors cursor-pointer"
                      title={t.luckyWheel.deleteAllWheels}
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>{t.luckyWheel.deleteAllWheels}</span>
                    </button>
                  </div>
                </div>
              )
            )}
          </div>
        )}

        {/* Nút mở lại bảng: Ghim ở mép bên phải của phần hiển thị nội dung khi thu gọn, to và thẳng hàng với nút thu gọn */}
        {isPanelCollapsed && (
          <button
            type="button"
            onClick={() => setIsPanelCollapsed(false)}
            className="absolute right-0 top-6 z-30 flex items-center justify-center w-8 h-12 rounded-l-2xl bg-white dark:bg-circle-dark-surface border-y border-l border-circle-hairline/80 dark:border-white/12 shadow-md text-circle-slate dark:text-circle-dark-muted hover:text-circle-primary dark:hover:text-circle-primary transition-all active:scale-90 group cursor-pointer"
            title={t.luckyWheel.expandPanel}
            aria-label={t.luckyWheel.expandPanel}
          >
            <PanelRightOpen className="w-4.5 h-4.5 group-hover:scale-110 transition-transform" />
          </button>
        )}
      </div>
      </div>

      {/* COMBINED / BATCH RESULTS MODAL - CELEBRATION WINNER SHOWCASE */}
      {combinedResultsModal && combinedResultsModal.length > 0 && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-fadeIn">
          <div
            className="relative w-full max-w-md overflow-hidden rounded-3xl border border-circle-warning/60 dark:border-circle-dark-warning/30 bg-white dark:bg-circle-dark-surface text-circle-charcoal dark:text-white shadow-2xl animate-scaleUp flex flex-col"
            role="dialog"
            aria-modal="true"
          >
            {/* Celebration Header Background Glow */}
            <div className="relative pt-7 pb-3 px-6 flex flex-col items-center text-center bg-gradient-to-b from-circle-warning/15 via-circle-wash to-transparent">
              {/* Nút X đóng ở góc trên bên phải */}
              <button
                type="button"
                onClick={() => setCombinedResultsModal(null)}
                className="absolute top-4 right-4 p-1.5 rounded-full text-circle-slate hover:text-circle-slate dark:hover:text-white hover:bg-black/5 dark:hover:bg-white/10 transition-colors"
                title={t.luckyWheel.close}
              >
                <X className="w-4 h-4" />
              </button>

              {/* Glowing Golden Trophy Icon */}
              <div className="relative mb-2.5 flex items-center justify-center">
                <div className="absolute inset-0 rounded-full bg-gradient-to-r from-circle-warning to-circle-warning blur-lg opacity-40 animate-pulse" />
                <div className="relative w-14 h-14 rounded-2xl bg-gradient-to-br from-circle-warning to-circle-warning flex items-center justify-center shadow-md shadow-circle-warning/30 text-white">
                  <Trophy className="w-7 h-7" />
                </div>
              </div>

              {/* Header Title */}
              <h3 className="text-xl sm:text-2xl font-black text-circle-slate dark:text-white tracking-tight flex items-center gap-1.5">
                <span>🎉</span>
                <span>{t.luckyWheel.winnerTitle}</span>
              </h3>
            </div>

            {/* Single Winner Showcase */}
            {combinedResultsModal.length === 1 && (
              <div className="p-6 pt-2 pb-6 flex flex-col items-center">
                <div className="w-full relative overflow-hidden rounded-2xl border-2 border-circle-warning/80 dark:border-circle-dark-warning/40 bg-gradient-to-b from-circle-warning/90 via-white to-circle-warning/40 dark:from-circle-dark-warning/30 dark:via-circle-dark-surface dark:to-circle-dark-warning/20 p-5 flex flex-col items-center justify-center text-center shadow-sm">
                  {/* Wheel Name Badge */}
                  <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-circle-warning/15 border border-circle-warning/30 text-circle-warning dark:text-circle-dark-warning text-xs font-bold uppercase tracking-wider mb-2.5">
                    <Compass className="w-3.5 h-3.5" />
                    <span className="truncate max-w-[220px]">{combinedResultsModal[0]!.wheelTitle}</span>
                  </div>

                  {/* Winner Name in Big Typography */}
                  <span className="text-3xl sm:text-4xl font-black text-circle-slate dark:text-white tracking-tight select-all leading-tight drop-shadow-xs my-1">
                    {combinedResultsModal[0]!.result}
                  </span>

                  {/* Sparkle decorative text */}
                  <p className="text-xs text-circle-warning/80 dark:text-circle-dark-warning/80 font-medium mt-2 flex items-center gap-1">
                    <Sparkles className="w-3.5 h-3.5 text-circle-warning" />
                    <span>{t.luckyWheel.luckyChoiceBadge}</span>
                    <Sparkles className="w-3.5 h-3.5 text-circle-warning" />
                  </p>
                </div>

                {/* Actions */}
                <div className="w-full flex flex-col gap-2 mt-5">
                  <button
                    type="button"
                    onClick={() => setCombinedResultsModal(null)}
                    className="w-full py-3 px-6 rounded-2xl bg-circle-primary hover:bg-circle-sage text-circle-charcoal font-bold text-sm shadow-sm transition-all active:scale-[0.98] flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <Check className="w-4 h-4" />
                    <span>{t.luckyWheel.close}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() =>
                      handleRemoveResult(
                        combinedResultsModal[0]!.wheelId,
                        combinedResultsModal[0]!.resultIndex,
                      )
                    }
                    className="w-full py-2 px-4 rounded-xl text-xs font-semibold text-circle-danger dark:text-circle-dark-danger hover:bg-circle-danger/10 dark:hover:bg-circle-dark-danger/15 transition-all flex items-center justify-center gap-1.5 cursor-pointer active:scale-95"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>{t.luckyWheel.removeResult}</span>
                  </button>
                </div>
              </div>
            )}

            {/* Multiple Winners Showcase (Spin All) */}
            {combinedResultsModal.length > 1 && (
              <div className="p-6 pt-2 pb-6 flex flex-col">
                <div className="flex flex-col gap-2.5 max-h-[50vh] overflow-y-auto pr-1">
                  {combinedResultsModal.map((item) => (
                    <div
                      key={item.wheelId}
                      className="flex items-center justify-between p-3.5 rounded-2xl bg-gradient-to-r from-circle-warning/70 to-circle-wash dark:from-circle-dark-warning/20 dark:to-circle-dark-wash border border-circle-warning/60 dark:border-white/10 transition-all"
                    >
                      <div className="flex flex-col min-w-0 pr-3">
                        <span className="text-[11px] font-bold text-circle-warning dark:text-circle-dark-warning uppercase tracking-wider truncate mb-0.5">
                          {item.wheelTitle}
                        </span>
                        <span className="text-base sm:text-lg font-black text-circle-slate dark:text-white truncate">
                          {item.result}
                        </span>
                      </div>
                      <button
                        onClick={() => handleRemoveResult(item.wheelId, item.resultIndex)}
                        className="p-2 rounded-xl text-circle-slate dark:text-circle-dark-muted hover:text-circle-danger dark:hover:text-circle-dark-danger hover:bg-circle-danger/10 dark:hover:bg-circle-dark-danger/15 border border-transparent hover:border-circle-danger/30 dark:hover:border-circle-dark-danger/35 transition-all shrink-0 active:scale-95 cursor-pointer"
                        title={t.luckyWheel.removeResult}
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  ))}
                </div>

                <div className="flex flex-col gap-2 mt-5">
                  <button
                    type="button"
                    onClick={() => setCombinedResultsModal(null)}
                    className="w-full py-3 px-6 rounded-2xl bg-circle-primary hover:bg-circle-sage text-circle-charcoal font-bold text-sm shadow-sm transition-all active:scale-[0.98] flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <Check className="w-4 h-4" />
                    <span>{t.luckyWheel.close}</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleRemoveAllBatchResults}
                    className="w-full py-2 px-4 rounded-xl text-xs font-semibold text-circle-danger dark:text-circle-dark-danger hover:bg-circle-danger/10 dark:hover:bg-circle-dark-danger/15 transition-all flex items-center justify-center gap-1.5 cursor-pointer active:scale-95"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>{t.luckyWheel.removeAllResults}</span>
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Unified Confirm Modal (Rule 9) */}
      <ConfirmModal
        isOpen={Boolean(confirmModal?.isOpen)}
        onClose={() => setConfirmModal(null)}
        onConfirm={async () => {
          if (confirmModal?.onConfirm) {
            await confirmModal.onConfirm();
            setConfirmModal(null);
          }
        }}
        title={confirmModal?.title || ''}
        description={confirmModal?.description}
        confirmLabel={confirmModal?.confirmLabel || t.common.confirm}
        variant={confirmModal?.variant || 'danger'}
        isLoading={deleteAllMutation.isPending || deleteWheelMutation.isPending}
      />
    </div>
  );
};
