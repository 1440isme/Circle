import { useEffectEvent } from 'react';
import { MobileLoadingIndicator } from '../common/MobileLoadingIndicator';
import React, { useState, useEffect, useRef, useMemo, useCallback } from 'react';
import { webUserRadius } from '../ui/control-styles';
import {
  View,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  ActivityIndicator,
  Alert,
  Animated,
  Easing,
  useWindowDimensions,
} from 'react-native';
import { Text, TextInput } from '../ui/UserTypography';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Path, G, Circle, Rect, Text as SvgText } from 'react-native-svg';
import * as Haptics from 'expo-haptics';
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
  ArrowDownAZ,
  BookmarkCheck,
  Check,
  Share2,
  Sparkles,
} from 'lucide-react-native';
import {
  getWheelsApi,
  createWheelApi,
  updateWheelApi,
  spinWheelApi,
  spinAllWheelsApi,
  deleteWheelApi,
  deleteAllWheelsApi,
  shareWheelResultsToChatApi,
} from '../../services/circle-tools.service';
import { DecisionWheelEntity } from '@circle/types';
import { getSocket } from '../../services/socket';
import { subscribeWhenSocketReady } from '../../services/socket-subscription';
import { useAuthStore } from '../../stores/auth.store';
import { useLanguageStore } from '../../stores/language.store';
import { MobilePillGroup, MobilePillSegment } from '../common/MobilePill';
import { useThemeStore } from '../../stores/theme.store';
import { MobileUtilityHeader, MobileUtilityIconButton } from '../common/MobileUtilityHeader';
import { MobileUtilitySheetModal } from '../common/MobileUtilitySheetModal';

import { PASTEL_WHEEL_COLORS } from '../../constants/wheel-palette';

import { MOBILE_PALETTE } from '../../constants/theme';

import {  getUiExt } from '@circle/shared';

interface MobileWheelViewProps {
  circleId: string;
  onBack?: () => void;
  onRegisterBack?: (handler: (() => boolean) | null) => void;
}

interface WheelMobileState {
  optionsText: string;
  isSpinning: boolean;
}

export const MobileWheelView: React.FC<MobileWheelViewProps> = ({ circleId, onBack, onRegisterBack }) => {
  const insets = useSafeAreaInsets();
  const { colors, resolvedTheme } = useThemeStore();
  const isDark = resolvedTheme === 'dark';
  const { locale, t } = useLanguageStore();
  const styles = useMemo(() => createStyles(colors, isDark), [colors, isDark]);
  const user = useAuthStore((s) => s.user);

  // Khoảng cách an toàn cho Floating Header và nội dung cuộn bên dưới
  const floatingToolbarTop = Math.max(insets.top + 8, 16);
  const scrollPaddingTop = floatingToolbarTop + 48;
  const scrollPaddingBottom = Math.max(insets.bottom + 36, 60);

  // Wheels state
  const [wheels, setWheels] = useState<DecisionWheelEntity[]>([]);
  const wheelsRef = useRef<DecisionWheelEntity[]>(wheels);
  wheelsRef.current = wheels;
  const [isLoading, setIsLoading] = useState(true);

  // Active Tab: wheel ID or 'results'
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
  const [isSharingResults, setIsSharingResults] = useState(false);
  const [shareSuccess, setShareSuccess] = useState(false);

  // Local state per wheel
  const [wheelStates, setWheelStates] = useState<Record<string, WheelMobileState>>({});
  const rotateAnims = useRef<Record<string, Animated.Value>>({});
  const currentRotations = useRef<Record<string, number>>({});

  // Batch spinning tracking (gom kết quả chung khi quay nhiều vòng)
  const activeSpinningBatchRef = useRef<Set<string>>(new Set());
  const batchAccumulatorRef = useRef<
    { wheelId: string; wheelTitle: string; winner: string; winningIndex: number }[]
  >([]);

  // Combined Results Modal
  const [combinedWinnersModal, setCombinedWinnersModal] = useState<
    { wheelId: string; wheelTitle: string; winner: string; winningIndex: number }[] | null
  >(null);

  // ScrollView Ref để hỗ trợ tự động cuộn lên khi bàn phím mở
  const scrollViewRef = useRef<React.ElementRef<typeof ScrollView>>(null);

  useEffect(() => {
    if (onRegisterBack) {
      if (combinedWinnersModal && combinedWinnersModal.length > 0) {
        onRegisterBack(() => {
          setCombinedWinnersModal(null);
          return true;
        });
      } else {
        onRegisterBack(null);
      }
    }
    return () => onRegisterBack?.(null);
  }, [combinedWinnersModal, onRegisterBack]);

  // Sync wheel states when wheels load
  useEffect(() => {
    setWheelStates((prev) => {
      const next: Record<string, WheelMobileState> = {};
      const activeIds = new Set(wheels.map((w) => w.id));
      wheels.forEach((w) => {
        const serverText = (w.options || []).map((o) => o.optionLabel).join('\n');
        const existing = prev[w.id];
        if (!existing) {
          next[w.id] = {
            optionsText: serverText,
            isSpinning: false,
          };
          if (!rotateAnims.current[w.id]) {
            rotateAnims.current[w.id] = new Animated.Value(0);
            currentRotations.current[w.id] = 0;
          }
        } else {
          const isPendingLocalEdit = Boolean(autoSaveTimers.current[w.id]);
          next[w.id] = {
            ...existing,
            optionsText: isPendingLocalEdit || existing.isSpinning ? existing.optionsText : serverText,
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

    if (wheels.length > 0 && (!activeWheelId || !wheels.some((w) => w.id === activeWheelId))) {
      const fallbackId = wheels[0]?.id || null;
      setActiveWheelId(fallbackId);
      if (activeTab !== 'results' && fallbackId) {
        setActiveTab(fallbackId);
      }
    }
  }, [wheels, activeWheelId, activeTab]);

  // Audio settings
  const [soundEnabled, setSoundEnabled] = useState(true);

  // Parse lines to options helper
  const parseOptions = useCallback((text: string): string[] => {
    return text
      .split('\n')
      .map((l) => l.trim())
      .filter((l) => l.length > 0);
  }, []);

  // Is any wheel currently spinning
  const isAnySpinning = useMemo(
    () => Object.values(wheelStates).some((s) => s.isSpinning),
    [wheelStates],
  );

  // Auto-save debounce timers
  const autoSaveTimers = useRef<Record<string, NodeJS.Timeout | undefined>>({});

  const saveWheelChanges = useCallback(
    async (wheelId: string, updatedText?: string, titleOverride?: string) => {
      const currentWheel = wheels.find((w) => w.id === wheelId);
      const state = wheelStates[wheelId];
      if (!currentWheel || !state) return;

      const text = updatedText !== undefined ? updatedText : state.optionsText;
      const opts = parseOptions(text);
      if (opts.length < 1) return;

      try {
        const formatted = opts.map((label, idx) => ({
          optionLabel: label,
          color: PASTEL_WHEEL_COLORS[idx % PASTEL_WHEEL_COLORS.length],
        }));

        const updated = await updateWheelApi(circleId, wheelId, {
          title: titleOverride ?? currentWheel.title,
          options: formatted,
          soundEnabled,
        });

        setWheels((prev) => prev.map((w) => (w.id === updated.id ? updated : w)));
      } catch (err) {
        console.warn('Failed to update wheel:', err);
      }
    },
    [circleId, wheels, wheelStates, parseOptions, soundEnabled],
  );

  const handleTextChange = (wheelId: string, newText: string) => {
    if (isAnySpinning) return;
    setWheelStates((prev) => ({
      ...prev,
      [wheelId]: {
        ...prev[wheelId]!,
        optionsText: newText,
      },
    }));

    if (autoSaveTimers.current[wheelId]) {
      clearTimeout(autoSaveTimers.current[wheelId]);
      delete autoSaveTimers.current[wheelId];
    }

    const opts = parseOptions(newText);
    if (opts.length >= 1) {
      autoSaveTimers.current[wheelId] = setTimeout(() => {
        delete autoSaveTimers.current[wheelId];
        void saveWheelChanges(wheelId, newText);
      }, 900);
    }
  };

  // Load wheels: Luôn sắp xếp vòng 1, 2, 3, 4 theo thời gian tạo tăng dần
  const loadData = useCallback(async (silent = false) => {
    try {
      if (!silent) {
        setIsLoading(true);
      }
      const wheelsData = await getWheelsApi(circleId);
      const sorted = [...wheelsData].sort((a, b) => {
        const timeA = a.createdAt ? new Date(a.createdAt).getTime() : 0;
        const timeB = b.createdAt ? new Date(b.createdAt).getTime() : 0;
        if (timeA !== timeB) return timeA - timeB;
        return a.title.localeCompare(b.title, 'vi', { numeric: true });
      });
      setWheels(sorted);
    } catch (err: any) {
      if (!silent) {
        Alert.alert(t.common.unknownError, err.message || t.common.unknownError);
      }
    } finally {
      if (!silent) {
        setIsLoading(false);
      }
    }
  }, [circleId, t.common.unknownError]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  // Auto-seed: Khởi tạo 1 vòng mặc định mẫu pastel ngay khi mở nếu Circle chưa có vòng nào (mở ra là quay ngay)
  const autoSeedRef = useRef(false);
  const onHandleAddDefaultWheelRequested = useEffectEvent((...args: Parameters<typeof handleAddDefaultWheel>) => handleAddDefaultWheel(...args));

  useEffect(() => {
    if (!isLoading && wheels.length === 0 && !autoSeedRef.current) {
      autoSeedRef.current = true;
      void onHandleAddDefaultWheelRequested();
    }
  }, [isLoading, wheels.length]);

  // Animate a specific wheel to target
  const animateWheelTo = useCallback(
    (
      wheelId: string,
      targetIndex: number,
      targetLabel: string,
      wheelTitle: string,
    ) => {
      const state = wheelStates[wheelId];
      if (!state) return;

      const opts = parseOptions(state.optionsText);
      const count = opts.length;
      if (count < 1) return;

      setWheelStates((prev) => ({
        ...prev,
        [wheelId]: { ...prev[wheelId]!, isSpinning: true },
      }));

      const sliceDeg = 360 / count;
      const targetCenterDeg = targetIndex * sliceDeg + sliceDeg / 2;
      const stopAngle = (360 - (targetCenterDeg % 360)) % 360;

      const prevRotation = currentRotations.current[wheelId] || 0;
      const prevNorm = prevRotation % 360;
      const extraSpins = 6 * 360;
      let delta = stopAngle - prevNorm;
      if (delta < 0) delta += 360;
      const finalRotation = prevRotation + extraSpins + delta;

      if (!rotateAnims.current[wheelId]) {
        rotateAnims.current[wheelId] = new Animated.Value(prevRotation);
      }

      Animated.timing(rotateAnims.current[wheelId]!, {
        toValue: finalRotation,
        duration: 5200,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }).start(({ finished }) => {
        if (!finished) return;
        currentRotations.current[wheelId] = finalRotation;
        setWheelStates((prev) => ({
          ...prev,
          [wheelId]: { ...prev[wheelId]!, isSpinning: false },
        }));

        if (soundEnabled) {
          void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
        }

        // Add to batch accumulator
        batchAccumulatorRef.current.push({
          wheelId,
          wheelTitle,
          winner: targetLabel,
          winningIndex: targetIndex,
        });

        // Remove from active batch
        activeSpinningBatchRef.current.delete(wheelId);

        // When all active spinning wheels finish, show combined modal!
        if (activeSpinningBatchRef.current.size === 0) {
          const rawBatch = [...batchAccumulatorRef.current];
          const sortedBatch = [...rawBatch].sort((a, b) => {
            const idxA = wheelsRef.current.findIndex((w) => w.id === a.wheelId);
            const idxB = wheelsRef.current.findIndex((w) => w.id === b.wheelId);
            return idxA - idxB;
          });
          setCombinedWinnersModal(sortedBatch);
          const roundLine = sortedBatch.map((b) => b.winner).join(' - ');
          setResultsText((prev) => (prev ? `${prev}\n${roundLine}` : roundLine));
          batchAccumulatorRef.current = [];
        }
      });
    },
    [wheelStates, parseOptions, soundEnabled],
  );

  // Spin Single Wheel Action
  // Realtime: animate spins triggered by other members (parity with web, issue #249)
  useEffect(() => {
    const handleWheelSpun = (data: any) => {
      if (data?.spunBy?.userId === user?.id) return; // Own spin already animated locally

      if (data?.isSpinAll && Array.isArray(data.results)) {
        data.results.forEach((r: any) => {
          const w = wheels.find((item) => item.id === r.wheelId);
          if (!w) return;
          activeSpinningBatchRef.current.add(w.id);
          animateWheelTo(w.id, r.selectedOptionIndex ?? 0, r.selectedOption.optionLabel, w.title);
        });
      } else if (data?.wheelId) {
        const w = wheels.find((item) => item.id === data.wheelId);
        if (!w) return;
        activeSpinningBatchRef.current.add(w.id);
        animateWheelTo(w.id, data.selectedOptionIndex ?? 0, data.selectedOption.optionLabel, w.title);
      }
    };

    // Cancellation-safe subscription (PR #258 review): if this effect is
    // cleaned up before getSocket() resolves — e.g. switching Circle —
    // the late resolution must not register a listener that leaks.
    return subscribeWhenSocketReady(getSocket, 'circle:wheel-spun', handleWheelSpun);
  }, [wheels, user?.id, animateWheelTo]);

  useEffect(() => {
    const handleWheelsUpdated = (data: any) => {
      if (data?.circleId === circleId) {
        void loadData(true);
      }
    };
    return subscribeWhenSocketReady(getSocket, 'circle:wheels-updated', handleWheelsUpdated);
  }, [circleId, loadData]);

  const handleSpinSingle = async (wheelId: string) => {
    const wheel = wheels.find((w) => w.id === wheelId);
    const state = wheelStates[wheelId];
    if (!wheel || !state || state.isSpinning) return;

    const opts = parseOptions(state.optionsText);
    if (opts.length < 1) return;

    // Register to active batch
    activeSpinningBatchRef.current.add(wheelId);

    try {
      const res = await spinWheelApi(circleId, wheelId);
      let targetIdx = opts.indexOf(res.selectedOption.optionLabel);
      if (targetIdx === -1) {
        targetIdx =
          typeof res.selectedOptionIndex === 'number' && res.selectedOptionIndex < opts.length
            ? res.selectedOptionIndex
            : 0;
      }

      animateWheelTo(wheelId, targetIdx, res.selectedOption.optionLabel, wheel.title);
    } catch (err: any) {
      activeSpinningBatchRef.current.delete(wheelId);
      Alert.alert(t.common.unknownError, err.message || t.common.unknownError);
    }
  };

  // Spin All Wheels
  const handleSpinAll = async () => {
    if (wheels.length === 0 || isAnySpinning) return;

    wheels.forEach((w) => {
      const state = wheelStates[w.id];
      if (state && parseOptions(state.optionsText).length >= 1) {
        activeSpinningBatchRef.current.add(w.id);
      }
    });

    try {
      const results = await spinAllWheelsApi(circleId);
      results.forEach((r) => {
        const wheel = wheels.find((w) => w.id === r.wheelId);
        const state = wheelStates[r.wheelId];
        if (!wheel || !state) return;

        const opts = parseOptions(state.optionsText);
        if (opts.length < 1) return;

        let targetIdx = opts.indexOf(r.selectedOption.optionLabel);
        if (targetIdx === -1) {
          targetIdx =
            typeof r.selectedOptionIndex === 'number' && r.selectedOptionIndex < opts.length
              ? r.selectedOptionIndex
              : 0;
        }

        animateWheelTo(r.wheelId, targetIdx, r.selectedOption.optionLabel, wheel.title);
      });
    } catch (err: any) {
      activeSpinningBatchRef.current.clear();
      Alert.alert(t.common.unknownError, err.message || t.common.unknownError);
    }
  };

  // Remove Winning Option
  const handleRemoveWinningOption = (wheelId: string, winningIdx: number) => {
    const state = wheelStates[wheelId];
    if (!state) return;

    const opts = parseOptions(state.optionsText);
    const updated = opts.filter((_, idx) => idx !== winningIdx);
    const updatedText = updated.join('\n');

    setWheelStates((prev) => ({
      ...prev,
      [wheelId]: {
        ...prev[wheelId]!,
        optionsText: updatedText,
      },
    }));

    void saveWheelChanges(wheelId, updatedText);

    if (combinedWinnersModal) {
      setCombinedWinnersModal((prev) => {
        if (!prev) return null;
        const remaining = prev.filter(
          (r) => !(r.wheelId === wheelId && r.winningIndex === winningIdx),
        );
        return remaining.length > 0 ? remaining : null;
      });
    }
  };

  // Sort results: toggle between alphabetical (A-Z) and reverse order
  const handleSortResults = () => {
    if (resultLines.length < 2) return;
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    const isSortedAZ = resultLines.every(
      (line, idx, arr) => idx === 0 || line.localeCompare(arr[idx - 1]!, 'vi') >= 0,
    );
    const sorted = isSortedAZ
      ? [...resultLines].reverse()
      : [...resultLines].sort((a, b) => a.localeCompare(b, 'vi'));
    setResultsText(sorted.join('\n'));
  };

  // Share results board to circle chat channel
  const handleShareResultsToChat = async () => {
    if (resultLines.length === 0 || isSharingResults) return;
    setIsSharingResults(true);
    try {
      await shareWheelResultsToChatApi(
        circleId,
        resultLines.map((line, idx) => ({
          wheelTitle: (t.luckyWheel.turnNumber || (getUiExt(locale).turnNumber)).replace('{number}', String(idx + 1)),
          winner: line,
        })),
      );
      setShareSuccess(true);
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      setTimeout(() => setShareSuccess(false), 2500);
    } catch (err: any) {
      Alert.alert(t.common.unknownError, err?.message || t.common.unknownError);
    } finally {
      setIsSharingResults(false);
    }
  };

  // Clear all results history with confirmation alert
  const handleClearResults = () => {
    if (resultLines.length === 0) return;
    Alert.alert(
      t.luckyWheel.confirmClearResultsTitle,
      t.luckyWheel.confirmClearResultsDesc,
      [
        { text: t.common.cancel, style: 'cancel' },
        {
          text: t.common.delete,
          style: 'destructive',
          onPress: () => {
            void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
            setResultsText('');
          },
        },
      ],
    );
  };

  // Shuffle options
  const handleShuffle = (wheelId: string) => {
    if (isAnySpinning) return;
    const state = wheelStates[wheelId];
    if (!state) return;
    const opts = parseOptions(state.optionsText);
    if (opts.length < 2) return;

    const shuffled = [...opts];
    for (let i = shuffled.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      const temp = shuffled[i]!;
      shuffled[i] = shuffled[j]!;
      shuffled[j] = temp;
    }
    const text = shuffled.join('\n');
    setWheelStates((prev) => ({
      ...prev,
      [wheelId]: {
        ...prev[wheelId]!,
        optionsText: text,
      },
    }));
    void saveWheelChanges(wheelId, text);
  };

  // Sort options A-Z
  const handleSortAZ = (wheelId: string) => {
    if (isAnySpinning) return;
    const state = wheelStates[wheelId];
    if (!state) return;
    const opts = parseOptions(state.optionsText);
    if (opts.length < 2) return;

    const sorted = [...opts].sort((a, b) =>
      a.localeCompare(b, 'vi', { sensitivity: 'base' }),
    );
    const text = sorted.join('\n');
    setWheelStates((prev) => ({
      ...prev,
      [wheelId]: {
        ...prev[wheelId]!,
        optionsText: text,
      },
    }));
    void saveWheelChanges(wheelId, text);
  };

  // Save current options as initial baseline
  const handleSaveAsInitial = async (wheelId: string) => {
    if (isAnySpinning) return;
    const wheel = wheels.find((w) => w.id === wheelId);
    if (!wheel) return;

    const currentText = wheelStates[wheelId]?.optionsText || '';
    const parsed = parseOptions(currentText);
    if (parsed.length < 1) {
      Alert.alert(t.luckyWheel.emptyOptionsWarning, t.luckyWheel.minOptionsError);
      return;
    }

    try {
      const formatted = parsed.map((label, idx) => ({
        optionLabel: label,
        color: PASTEL_WHEEL_COLORS[idx % PASTEL_WHEEL_COLORS.length],
      }));

      const updated = await updateWheelApi(circleId, wheelId, {
        title: wheel.title,
        options: formatted,
        initialOptions: parsed,
      });

      setWheels((prev) => prev.map((w) => (w.id === wheelId ? updated : w)));
      Alert.alert(t.luckyWheel.saveAsInitial, t.luckyWheel.saveAsInitialSuccess);
    } catch (err: any) {
      Alert.alert(t.common.unknownError, err.message || t.common.unknownError);
    }
  };

  // Reset options to initial baseline
  const handleReset = (wheelId: string) => {
    if (isAnySpinning) return;
    const wheel = wheels.find((w) => w.id === wheelId);
    if (!wheel) return;
    const initial =
      wheel.initialOptions && wheel.initialOptions.length >= 2
        ? wheel.initialOptions
        : null;
    if (!initial) {
      Alert.alert(t.luckyWheel.resetOptions, t.luckyWheel.resetEmptyWarning);
      return;
    }

    Alert.alert(t.luckyWheel.resetOptions, t.luckyWheel.confirmReset, [
      { text: t.luckyWheel.cancel, style: 'cancel' },
      {
        text: t.luckyWheel.resetOptions,
        onPress: () => {
          const text = initial.join('\n');
          setWheelStates((prev) => ({
            ...prev,
            [wheelId]: {
              ...prev[wheelId]!,
              optionsText: text,
            },
          }));
          void saveWheelChanges(wheelId, text);
          Alert.alert(t.luckyWheel.resetOptions, t.luckyWheel.resetSuccess);
        },
      },
    ]);
  };

  // Add Wheel with Default Name immediately
  const handleAddDefaultWheel = async () => {
    if (wheels.length >= 4 || isAnySpinning) {
      if (wheels.length >= 4) {
        Alert.alert(t.luckyWheel.maxWheelsBadge, t.luckyWheel.maxWheelsReached);
      }
      return;
    }

    const nextNumber = wheels.length + 1;
    const defaultTitle = t.luckyWheel.wheelNumber.replace('{number}', String(nextNumber));
    const defaultChoices = locale === 'vi'
      ? ['Phở', 'Bún bò', 'Cơm tấm', 'Bánh mì']
      : ['Pizza', 'Burger', 'Sushi', 'Tacos'];

    try {
      const res = await createWheelApi(circleId, {
        title: defaultTitle,
        options: defaultChoices.map((label, idx) => ({
          optionLabel: label,
          color: PASTEL_WHEEL_COLORS[idx % PASTEL_WHEEL_COLORS.length],
        })),
        initialOptions: defaultChoices,
        soundEnabled: true,
        confettiEnabled: true,
      });

      setWheels((prev) => {
        const updated = [...prev, res];
        return updated.sort((a, b) => {
          const timeA = a.createdAt ? new Date(a.createdAt).getTime() : 0;
          const timeB = b.createdAt ? new Date(b.createdAt).getTime() : 0;
          if (timeA !== timeB) return timeA - timeB;
          return a.title.localeCompare(b.title, 'vi', { numeric: true });
        });
      });
      setActiveWheelId(res.id);
    } catch (err: any) {
      Alert.alert(t.common.unknownError, err.message || t.luckyWheel.maxWheelsReached);
    }
  };

  // Delete Wheel
  const handleDeleteWheel = (wheelId: string) => {
    if (isAnySpinning) return;
    Alert.alert(t.luckyWheel.confirmDeleteTitle, t.luckyWheel.confirmDeleteDesc, [
      { text: t.luckyWheel.cancel, style: 'cancel' },
      {
        text: t.common.delete,
        style: 'destructive',
        onPress: async () => {
          try {
            await deleteWheelApi(circleId, wheelId);
            setWheels((prev) => prev.filter((w) => w.id !== wheelId));
          } catch (err: any) {
            Alert.alert(t.common.unknownError, err.message || t.common.unknownError);
          }
        },
      },
    ]);
  };

  // Delete All Wheels (leaves 1 default wheel)
  const handleDeleteAllWheels = () => {
    if (isAnySpinning || wheels.length === 0) return;
    Alert.alert(t.luckyWheel.deleteAllWheels, t.luckyWheel.confirmDeleteAllWheels, [
      { text: t.luckyWheel.cancel, style: 'cancel' },
      {
        text: t.common.delete,
        style: 'destructive',
        onPress: async () => {
          try {
            const defaultTitle = t.luckyWheel.wheelNumber.replace('{number}', '1');
            await deleteAllWheelsApi(circleId, defaultTitle);
            await loadData();
          } catch (err: any) {
            Alert.alert(t.common.unknownError, err.message || t.common.unknownError);
          }
        },
      },
    ]);
  };

  // Render SVG slices for a specific wheel
  const renderWheelSvg = (options: string[], discSize: number) => {
    const count = options.length;
    if (count === 0) return null;

    const radius = discSize / 2;
    const centerX = discSize / 2;
    const centerY = discSize / 2;

    if (count === 1) {
      const label = options[0]!;
      const color = PASTEL_WHEEL_COLORS[0]!;
      const maxLen = discSize > 200 ? 12 : 7;
      const displayLabel = label.length > maxLen ? label.slice(0, maxLen - 1) + '…' : label;
      return (
        <G key="slice-single">
          <Circle cx={centerX} cy={centerY} r={radius} fill={color} />
          <SvgText
            x={centerX}
            y={centerY}
            fill={MOBILE_PALETTE.textHeading}
            fontSize={discSize > 200 ? 14 : 11}
            fontWeight="bold"
            textAnchor="middle"
            alignmentBaseline="central"
          >
            {displayLabel}
          </SvgText>
        </G>
      );
    }

    const arcAngle = (2 * Math.PI) / count;

    return options.map((label, idx) => {
      const angle1 = idx * arcAngle;
      const angle2 = (idx + 1) * arcAngle;
      const color = PASTEL_WHEEL_COLORS[idx % PASTEL_WHEEL_COLORS.length]!;

      const x1 = centerX + radius * Math.cos(angle1);
      const y1 = centerY + radius * Math.sin(angle1);
      const x2 = centerX + radius * Math.cos(angle2);
      const y2 = centerY + radius * Math.sin(angle2);

      const largeArcFlag = angle2 - angle1 > Math.PI ? 1 : 0;
      const pathD = `M ${centerX} ${centerY} L ${x1} ${y1} A ${radius} ${radius} 0 ${largeArcFlag} 1 ${x2} ${y2} Z`;

      const midAngle = angle1 + arcAngle / 2;
      const midAngleDeg = (midAngle * 180) / Math.PI;

      const textRadius = radius * 0.62;
      const tx = centerX + textRadius * Math.cos(midAngle);
      const ty = centerY + textRadius * Math.sin(midAngle);

      const maxLen = discSize > 200 ? 10 : 6;
      const displayLabel = label.length > maxLen ? label.slice(0, maxLen - 1) + '…' : label;

      return (
        <G key={`slice-${idx}`}>
          <Path d={pathD} fill={color} />
          <SvgText
            x={tx}
            y={ty}
            fill={MOBILE_PALETTE.textHeading}
            fontSize={discSize > 200 ? 11 : 9}
            fontWeight="600"
            textAnchor="middle"
            alignmentBaseline="middle"
            transform={`rotate(${midAngleDeg}, ${tx}, ${ty})`}
          >
            {displayLabel}
          </SvgText>
        </G>
      );
    });
  };

  const activeWheel = useMemo(
    () => wheels.find((w) => w.id === activeWheelId) || wheels[0] || null,
    [wheels, activeWheelId],
  );

  const activeState = useMemo(() => {
    if (!activeWheel) return null;
    return wheelStates[activeWheel.id];
  }, [activeWheel, wheelStates]);

  const activeParsed = useMemo(() => {
    if (!activeState) return [];
    return parseOptions(activeState.optionsText);
  }, [activeState, parseOptions]);

  // Dynamic Disc Size for Mobile
  const { width: windowWidth } = useWindowDimensions();
  const availableColWidth = Math.floor((windowWidth - 32) / 2);

  const singleDiscSize = Math.min(240, windowWidth - 64);
  const multiDiscSize = Math.max(120, Math.min(availableColWidth - 18, 145));
  const fourDiscSize = Math.max(110, Math.min(availableColWidth - 18, 130));

  // Render a single small wheel item (used in 2-wheel, 3-wheel, and 4-wheel layouts)
  const renderSmallWheelItem = (wheel: DecisionWheelEntity, discSize: number) => {
    const local = wheelStates[wheel.id];
    const opts = parseOptions(local?.optionsText || '');
    const isActive = activeWheelId === wheel.id;

    return (
      <View key={wheel.id} style={styles.smallWheelItemWrapper}>
        <TouchableOpacity
          activeOpacity={0.8}
          onPress={() => {
            setActiveWheelId(wheel.id);
            setActiveTab(wheel.id);
          }}
          style={[
            styles.mobileWheelTitleBadge,
            isActive && styles.mobileWheelTitleBadgeActive,
          ]}
        >
          <Compass
            size={12}
            color={isActive ? MOBILE_PALETTE.white : (isDark ? colors.primary : MOBILE_PALETTE.accent)}
          />
          <Text
            style={[
              styles.mobileWheelTitleText,
              isActive && styles.mobileWheelTitleTextActive,
            ]}
            numberOfLines={1}
            ellipsizeMode="tail"
          >
            {wheel.title}
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          activeOpacity={0.9}
          onPress={() => {
            void handleSpinSingle(wheel.id);
          }}
          style={styles.cleanSmallWheelCard}
        >
          <View style={{ width: discSize, height: discSize, position: 'relative' }}>
            <Animated.View
              style={{
                width: discSize,
                height: discSize,
                transform: [
                  {
                    rotate: (
                      rotateAnims.current[wheel.id] || new Animated.Value(0)
                    ).interpolate({
                      inputRange: [0, 360],
                      outputRange: ['0deg', '360deg'],
                    }),
                  },
                ],
              }}
            >
              <Svg width={discSize} height={discSize}>
                {renderWheelSvg(opts, discSize)}
                <Circle
                  cx={discSize / 2}
                  cy={discSize / 2}
                  r={12}
                  fill={isDark ? colors.elevated : MOBILE_PALETTE.white}
                  stroke={colors.primary}
                  strokeWidth={2}
                />
                <Circle
                  cx={discSize / 2}
                  cy={discSize / 2}
                  r={4}
                  fill={colors.primary}
                />
              </Svg>
            </Animated.View>
            <View style={styles.pointerRightSmall} pointerEvents="none">
              <Svg width={24} height={16} viewBox="0 0 24 16">
                <Path
                  d="M2 8L14 2C16 1 17 2 17 3.5V12.5C17 14 16 15 14 14L2 8Z"
                  fill={colors.primary}
                  stroke={isDark ? colors.elevated : MOBILE_PALETTE.white}
                  strokeWidth={1.5}
                  strokeLinejoin="round"
                />
                <Rect
                  x={15}
                  y={3}
                  width={7}
                  height={10}
                  rx={2}
                  fill={isDark ? colors.primaryDark : MOBILE_PALETTE.primaryDark}
                  stroke={isDark ? colors.elevated : MOBILE_PALETTE.white}
                  strokeWidth={1.5}
                />
                <Circle cx={18.5} cy={8} r={2} fill={isDark ? colors.elevated : MOBILE_PALETTE.white} />
                <Circle cx={18.5} cy={8} r={1} fill={colors.primary} />
              </Svg>
            </View>
          </View>
        </TouchableOpacity>
      </View>
    );
  };

  if (isLoading) {
    return (
      <View style={styles.loadingContainer}>
        <MobileLoadingIndicator label={t.common.loading} size="large" />
      </View>
    );
  }

  // Loại bỏ tất cả kết quả trúng thưởng vừa quay và đóng modal
  const handleRemoveAllWinningOptions = () => {
    if (!combinedWinnersModal) return;
    combinedWinnersModal.forEach((r) => {
      handleRemoveWinningOption(r.wheelId, r.winningIndex);
    });
    setCombinedWinnersModal(null);
  };

  return (
    <View style={styles.container}>
      <MobileUtilityHeader
        title={t.nav.luckyWheel}
        onBack={onBack}
        top={floatingToolbarTop}
      >
          {/* Nút Kết Quả Nhanh */}
          <MobileUtilityIconButton
            onPress={() => {
              setActiveTab((prev) => (prev === 'results' ? (activeWheelId || wheels[0]?.id || 'wheel') : 'results'));
            }}
            accessibilityLabel={t.luckyWheel.resultsTab}
            selected={activeTab === 'results'}
          >
            <Trophy size={16} color={activeTab === 'results' ? colors.onPrimary : colors.text} />
          </MobileUtilityIconButton>

          {/* Nút Thêm Vòng Quay */}
          <MobileUtilityIconButton
            disabled={wheels.length >= 4 || isAnySpinning}
            onPress={handleAddDefaultWheel}
            accessibilityLabel={t.luckyWheel.addWheel}
          >
            <Plus size={16} color={colors.text} />
          </MobileUtilityIconButton>

          {/* Nút Quay Tất Cả */}
          {wheels.length > 0 && (
            <MobileUtilityIconButton
              disabled={isAnySpinning}
              onPress={handleSpinAll}
              primary
              accessibilityLabel={t.luckyWheel.spinAll}
            >
              <RotateCw size={15} color={colors.onPrimary} />
            </MobileUtilityIconButton>
          )}
      </MobileUtilityHeader>

      <ScrollView
        ref={scrollViewRef}
        style={styles.scrollContainer}
        contentContainerStyle={[
          styles.scrollContent,
          {
            paddingTop: scrollPaddingTop,
            paddingBottom: scrollPaddingBottom + 200,
          },
        ]}
        automaticallyAdjustKeyboardInsets={true}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        {/* SÂN KHẤU VÒNG QUAY (VISUAL ARENA) */}
        <View style={styles.arenaContainer}>
        {wheels.length === 0 ? (
          <View style={styles.emptyContainer}>
            <Compass size={40} color={isDark ? MOBILE_PALETTE.token_4B5563 : MOBILE_PALETTE.textGrayLight} />
            <Text style={styles.emptyTitle}>{t.luckyWheel.emptyWheelsTitle}</Text>
            <Text style={styles.emptyDesc}>{t.luckyWheel.emptyWheelsDesc}</Text>
            <TouchableOpacity style={styles.createFirstBtn} onPress={handleAddDefaultWheel}>
              <Plus size={16} color={MOBILE_PALETTE.white} />
              <Text style={styles.createFirstBtnText}>{t.luckyWheel.createWheel}</Text>
            </TouchableOpacity>
          </View>
        ) : (
          <View style={styles.arenaStage}>
            {/* 1 VÒNG: Vòng to chính giữa */}
            {wheels.length === 1 && (
              <View style={styles.singleWheelWrapper}>
                <TouchableOpacity
                  activeOpacity={0.8}
                  onPress={() => {
                    setActiveWheelId(wheels[0]!.id);
                    setActiveTab(wheels[0]!.id);
                  }}
                  style={[
                    styles.mobileWheelTitleBadge,
                    activeWheelId === wheels[0]!.id && styles.mobileWheelTitleBadgeActive,
                  ]}
                >
                  <Compass size={13} color={activeWheelId === wheels[0]!.id ? MOBILE_PALETTE.white : (isDark ? colors.primary : MOBILE_PALETTE.accent)} />
                  <Text
                    style={[
                      styles.mobileWheelTitleText,
                      activeWheelId === wheels[0]!.id && styles.mobileWheelTitleTextActive,
                    ]}
                    numberOfLines={1}
                    ellipsizeMode="tail"
                  >
                    {wheels[0]!.title}
                  </Text>
                </TouchableOpacity>

                <TouchableOpacity
                  activeOpacity={0.9}
                  onPress={() => {
                    void handleSpinSingle(wheels[0]!.id);
                  }}
                  style={styles.cleanWheelCard}
                >
                  <View style={{ width: singleDiscSize, height: singleDiscSize, position: 'relative' }}>
                    <Animated.View
                      style={{
                        width: singleDiscSize,
                        height: singleDiscSize,
                        transform: [
                          {
                            rotate: (
                              rotateAnims.current[wheels[0]!.id] || new Animated.Value(0)
                            ).interpolate({
                              inputRange: [0, 360],
                              outputRange: ['0deg', '360deg'],
                            }),
                          },
                        ],
                      }}
                    >
                      <Svg width={singleDiscSize} height={singleDiscSize}>
                        {renderWheelSvg(
                          parseOptions(wheelStates[wheels[0]!.id]?.optionsText || ''),
                          singleDiscSize,
                        )}
                        <Circle
                          cx={singleDiscSize / 2}
                          cy={singleDiscSize / 2}
                          r={16}
                          fill={isDark ? colors.elevated : MOBILE_PALETTE.white}
                          stroke={colors.primary}
                          strokeWidth={3}
                        />
                        <Circle
                          cx={singleDiscSize / 2}
                          cy={singleDiscSize / 2}
                          r={6}
                          fill={colors.primary}
                        />
                      </Svg>
                    </Animated.View>
                    <View style={styles.pointerRight} pointerEvents="none">
                      <Svg width={30} height={20} viewBox="0 0 30 20">
                        <Path
                          d="M2 10L18 2C20 1 21 2 21 4V16C21 18 20 19 18 18L2 10Z"
                          fill={colors.primary}
                          stroke={isDark ? colors.elevated : MOBILE_PALETTE.white}
                          strokeWidth={1.5}
                          strokeLinejoin="round"
                        />
                        <Rect x={19} y={4} width={9} height={12} rx={3} fill={isDark ? colors.primaryDark : MOBILE_PALETTE.primaryDark} stroke={isDark ? colors.elevated : MOBILE_PALETTE.white} strokeWidth={1.5} />
                        <Circle cx={23.5} cy={10} r={2.5} fill={isDark ? colors.elevated : MOBILE_PALETTE.white} />
                        <Circle cx={23.5} cy={10} r={1.2} fill={colors.primary} />
                      </Svg>
                    </View>
                  </View>
                </TouchableOpacity>
              </View>
            )}

            {/* 2 VÒNG: Hàng trên 2 vòng đặt cạnh nhau */}
            {wheels.length === 2 && (
              <View style={styles.rowTwoWheels}>
                {wheels.map((wheel) => renderSmallWheelItem(wheel, multiDiscSize))}
              </View>
            )}

            {/* 3 VÒNG: Hàng trên 2 vòng, hàng dưới 1 vòng */}
            {wheels.length === 3 && (
              <View style={styles.gridThreeWheels}>
                <View style={styles.rowTwoWheels}>
                  {wheels.slice(0, 2).map((wheel) => renderSmallWheelItem(wheel, multiDiscSize))}
                </View>

                {wheels[2] && (
                  <View style={{ alignItems: 'center', marginTop: 10 }}>
                    {renderSmallWheelItem(wheels[2], multiDiscSize)}
                  </View>
                )}
              </View>
            )}

            {/* 4 VÒNG: CHÍNH XÁC 2 HÀNG (MỖI HÀNG 2 VÒNG) */}
            {wheels.length === 4 && (
              <View style={styles.gridFourWheelsContainer}>
                <View style={styles.rowTwoWheels}>
                  {wheels.slice(0, 2).map((wheel) => renderSmallWheelItem(wheel, fourDiscSize))}
                </View>
                <View style={[styles.rowTwoWheels, { marginTop: 12 }]}>
                  {wheels.slice(2, 4).map((wheel) => renderSmallWheelItem(wheel, fourDiscSize))}
                </View>
              </View>
            )}
          </View>
        )}
      </View>

      {/* "CÁI BẢNG" (TABBED OPTIONS BOARD BÊN DƯỚI) - LUÔN MỞ */}
      <View style={styles.tabbedBoard}>

          {/* Horizontal Tabs: Hiển thị thẳng tên của từng vòng + TAB KẾT QUẢ */}
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.tabsScroll}
          >
              <MobilePillGroup>
                {wheels.map((wheel) => (
                  <MobilePillSegment
                    key={wheel.id}
                    active={activeTab === wheel.id}
                    onPress={() => {
                      setActiveTab(wheel.id);
                      setActiveWheelId(wheel.id);
                    }}
                    accessibilityLabel={wheel.title}
                    style={{ maxWidth: 160 }}
                  >
                    {wheel.title}
                  </MobilePillSegment>
                ))}
                <MobilePillSegment
                  active={activeTab === 'results'}
                  onPress={() => setActiveTab('results')}
                >
                  <Trophy size={13} color={activeTab === 'results' ? colors.onPrimary : colors.subtle} />
                  {t.luckyWheel.resultsTab}
                  {resultLinesCount > 0 && resultLinesCount}
                </MobilePillSegment>
              </MobilePillGroup>
            </ScrollView>

          {/* TAB CONTENT: KẾT QUẢ (DẠNG TEXT CHỈ ĐỌC, GHI THEO LẦN) */}
          {activeTab === 'results' ? (
            <View style={styles.activeContentCard}>
              <View style={styles.resultsHeaderRow}>
                <View style={styles.resultsHeaderLeft}>
                  <Trophy size={16} color={MOBILE_PALETTE.warning} />
                  <Text style={styles.resultsHeaderTitle} numberOfLines={1}>
                    {t.luckyWheel.resultsHistoryTitle}
                  </Text>
                  <Text style={styles.resultsHeaderCount}>({resultLinesCount})</Text>
                </View>
              </View>

              {/* Textarea lớn chỉ đọc hiển thị kết quả */}
              <View style={{ flex: 1, minHeight: 180, marginBottom: 8 }}>
                <TextInput
                  style={[styles.boardTextarea, { minHeight: 180, opacity: 0.95 }]}
                  multiline
                  editable={false}
                  value={resultsText}
                  placeholder={t.luckyWheel.resultsPlaceholder}
                  placeholderTextColor={isDark ? MOBILE_PALETTE.textGray : MOBILE_PALETTE.textGrayLight}
                />
                <Text style={styles.resultsHintText} numberOfLines={1} ellipsizeMode="tail">
                  {t.luckyWheel.resultsHint}
                </Text>
              </View>

              {/* Action Buttons: Sort A-Z, Share to Chat, Clear All (Icons only) */}
              <View style={styles.boardActionsRow}>
                <TouchableOpacity
                  style={[
                    styles.boardActionBtnIconOnly,
                    resultLinesCount < 2 && { opacity: 0.4 },
                  ]}
                  disabled={resultLinesCount < 2}
                  onPress={handleSortResults}
                  accessibilityLabel={t.luckyWheel.sortAZ}
                >
                  <ArrowDownAZ size={18} color={MOBILE_PALETTE.token_6366F1} />
                </TouchableOpacity>

                <TouchableOpacity
                  style={[
                    styles.boardActionBtnIconOnly,
                    (resultLinesCount === 0 || isSharingResults) && { opacity: 0.4 },
                  ]}
                  disabled={resultLinesCount === 0 || isSharingResults}
                  onPress={handleShareResultsToChat}
                  accessibilityLabel={t.luckyWheel.shareResultsToChat}
                >
                  {isSharingResults ? (
                    <ActivityIndicator size="small" color={colors.primary} />
                  ) : shareSuccess ? (
                    <Check size={18} color={MOBILE_PALETTE.primary} />
                  ) : (
                    <Share2 size={18} color={isDark ? colors.primary : MOBILE_PALETTE.accent} />
                  )}
                </TouchableOpacity>

                <TouchableOpacity
                  style={[
                    styles.boardActionBtnIconOnly,
                    resultLinesCount === 0 && { opacity: 0.4 },
                  ]}
                  disabled={resultLinesCount === 0}
                  onPress={handleClearResults}
                  accessibilityLabel={t.luckyWheel.clearResults}
                >
                  <Trash2 size={18} color={MOBILE_PALETTE.danger} />
                </TouchableOpacity>
              </View>

              {/* Sound & Delete All Wheels (Đồng bộ với Tab Setup) */}
              <View style={styles.togglesRow}>
                <TouchableOpacity
                  style={[styles.toggleItem, isAnySpinning && { opacity: 0.4 }]}
                  disabled={isAnySpinning}
                  onPress={() => setSoundEnabled((prev) => !prev)}
                >
                  {soundEnabled ? (
                    <Volume2 size={16} color={isDark ? colors.primary : MOBILE_PALETTE.accent} />
                  ) : (
                    <VolumeX size={16} color={isDark ? MOBILE_PALETTE.textGray : MOBILE_PALETTE.textGrayLight} />
                  )}
                  <Text style={styles.toggleItemText} numberOfLines={1} ellipsizeMode="tail">{t.luckyWheel.soundSetting}</Text>
                </TouchableOpacity>

                {/* Delete All Wheels Button */}
                <TouchableOpacity
                  style={[styles.toggleItem, isAnySpinning && { opacity: 0.4 }]}
                  disabled={isAnySpinning || wheels.length === 0}
                  onPress={handleDeleteAllWheels}
                >
                  <Trash2 size={15} color={MOBILE_PALETTE.danger} />
                  <Text style={[styles.toggleItemText, { color: MOBILE_PALETTE.danger, fontWeight: '700' }]} numberOfLines={1} ellipsizeMode="tail">
                    {t.luckyWheel.deleteAllWheels}
                  </Text>
                </TouchableOpacity>
              </View>
            </View>
          ) : (
            /* TAB CONTENT: ACTIVE WHEEL (OPTIONS & SETTINGS) */
            activeWheel && (
              <View style={styles.activeContentCard}>
                {/* Title & Delete */}
                <View style={styles.activeTitleRow}>
                  <TextInput
                    style={styles.inlineTitleInput}
                    value={activeWheel.title}
                    maxLength={50}
                    editable={!isAnySpinning}
                    onChangeText={(val) => {
                      setWheels((prev) =>
                        prev.map((w) => (w.id === activeWheel.id ? { ...w, title: val } : w)),
                      );
                      void saveWheelChanges(activeWheel.id, undefined, val);
                    }}
                    onFocus={() => {
                      setTimeout(() => {
                        scrollViewRef.current?.scrollToEnd({ animated: true });
                      }, 200);
                    }}
                    placeholder={t.luckyWheel.wheelNamePlaceholder}
                    placeholderTextColor={isDark ? MOBILE_PALETTE.textGray : MOBILE_PALETTE.textGrayLight}
                  />
                  {wheels.length > 1 && (
                    <TouchableOpacity
                      onPress={() => handleDeleteWheel(activeWheel.id)}
                      disabled={isAnySpinning}
                      style={[styles.delWheelBtn, isAnySpinning && { opacity: 0.3 }]}
                      accessibilityLabel={t.luckyWheel.confirmDeleteTitle}
                    >
                      <Trash2 size={18} color={MOBILE_PALETTE.danger} />
                    </TouchableOpacity>
                  )}
                </View>

                {/* Counter */}
                <View style={styles.counterRow}>
                  <Text style={styles.counterLabel}>{t.luckyWheel.optionsListTitle}</Text>
                  <Text style={styles.counterValue}>
                    {t.luckyWheel.optionsCount.replace('{count}', String(activeParsed.length))}
                  </Text>
                </View>

                {/* Textarea */}
                <TextInput
                  style={styles.boardTextarea}
                  multiline
                  editable={!isAnySpinning}
                  value={activeState?.optionsText || ''}
                  onChangeText={(txt) => handleTextChange(activeWheel.id, txt)}
                  onFocus={() => {
                    setTimeout(() => {
                      scrollViewRef.current?.scrollToEnd({ animated: true });
                    }, 200);
                  }}
                  placeholder={t.luckyWheel.optionsPlaceholder}
                  placeholderTextColor={isDark ? MOBILE_PALETTE.textGray : MOBILE_PALETTE.textGrayLight}
                />

                {/* Action Buttons: Shuffle, Sort A-Z, Save Initial & Reset (Icons only, no text) */}
                <View style={styles.boardActionsRow}>
                  <TouchableOpacity
                    style={[styles.boardActionBtnIconOnly, isAnySpinning && { opacity: 0.4 }]}
                    disabled={isAnySpinning}
                    onPress={() => handleShuffle(activeWheel.id)}
                    accessibilityLabel={t.luckyWheel.shuffleOptions}
                  >
                    <Shuffle size={18} color={isDark ? colors.primary : MOBILE_PALETTE.accent} />
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={[styles.boardActionBtnIconOnly, isAnySpinning && { opacity: 0.4 }]}
                    disabled={isAnySpinning}
                    onPress={() => handleSortAZ(activeWheel.id)}
                    accessibilityLabel={t.luckyWheel.sortAZ}
                  >
                    <ArrowDownAZ size={18} color={MOBILE_PALETTE.token_6366F1} />
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={[styles.boardActionBtnIconOnly, isAnySpinning && { opacity: 0.4 }]}
                    disabled={isAnySpinning}
                    onPress={() => handleSaveAsInitial(activeWheel.id)}
                    accessibilityLabel={t.luckyWheel.saveAsInitial}
                  >
                    <BookmarkCheck size={18} color={isDark ? colors.primary : MOBILE_PALETTE.accent} />
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={[styles.boardActionBtnIconOnly, isAnySpinning && { opacity: 0.4 }]}
                    disabled={isAnySpinning}
                    onPress={() => handleReset(activeWheel.id)}
                    accessibilityLabel={t.luckyWheel.resetOptions}
                  >
                    <RotateCcw size={18} color={MOBILE_PALETTE.warningDark} />
                  </TouchableOpacity>
                </View>

                {/* Sound & Delete All Wheels */}
                <View style={styles.togglesRow}>
                  <TouchableOpacity
                    style={[styles.toggleItem, isAnySpinning && { opacity: 0.4 }]}
                    disabled={isAnySpinning}
                    onPress={() => setSoundEnabled((prev) => !prev)}
                  >
                    {soundEnabled ? (
                      <Volume2 size={16} color={isDark ? colors.primary : MOBILE_PALETTE.accent} />
                    ) : (
                      <VolumeX size={16} color={isDark ? MOBILE_PALETTE.textGray : MOBILE_PALETTE.textGrayLight} />
                    )}
                    <Text style={styles.toggleItemText} numberOfLines={1} ellipsizeMode="tail">{t.luckyWheel.soundSetting}</Text>
                  </TouchableOpacity>

                  {/* Delete All Wheels Button */}
                  <TouchableOpacity
                    style={[styles.toggleItem, isAnySpinning && { opacity: 0.4 }]}
                    disabled={isAnySpinning || wheels.length === 0}
                    onPress={handleDeleteAllWheels}
                  >
                    <Trash2 size={15} color={MOBILE_PALETTE.danger} />
                    <Text style={[styles.toggleItemText, { color: MOBILE_PALETTE.danger, fontWeight: '700' }]} numberOfLines={1} ellipsizeMode="tail">
                      {t.luckyWheel.deleteAllWheels}
                    </Text>
                  </TouchableOpacity>
                </View>
              </View>
            )
          )}
        </View>
      </ScrollView>

      {/* COMBINED / BATCH RESULTS MODAL - CELEBRATION WINNER SHOWCASE */}
      <MobileUtilitySheetModal
        visible={!!combinedWinnersModal && combinedWinnersModal.length > 0}
        onClose={() => setCombinedWinnersModal(null)}
        heightPreset="half"
        hideNavBar
        scrollable={false}
      >
        <View style={[styles.modalBox, { flex: 1, width: '100%', maxWidth: '100%', borderRadius: 0 }]}>
            {/* Nút X đóng ở góc trên bên phải */}
            <TouchableOpacity
              style={styles.modalCloseBtn}
              onPress={() => setCombinedWinnersModal(null)}
              hitSlop={{ top: 10, right: 10, bottom: 10, left: 10 }}
              accessibilityLabel={t.luckyWheel.close}
            >
              <X size={18} color={isDark ? colors.subtle : MOBILE_PALETTE.textSubtle} />
            </TouchableOpacity>

            {/* Glowing Golden Trophy Icon */}
            <View style={styles.trophyWrapper}>
              <View style={styles.trophyGlow} />
              <View style={styles.trophyIconBox}>
                <Trophy size={28} color={MOBILE_PALETTE.white} />
              </View>
            </View>

            {/* Title */}
            <Text style={styles.celebrationTitle}>
              🎉 {t.luckyWheel.winnerTitle}
            </Text>

            {/* Single Winner Layout */}
            {combinedWinnersModal?.length === 1 && (
              <>
                <View style={styles.singleWinnerCard}>
                  <View style={styles.winnerBadgePill}>
                    <Compass size={11} color={isDark ? MOBILE_PALETTE.warningSoft : MOBILE_PALETTE.token_B45309} />
                    <Text style={styles.singleWinnerWheelTitle} numberOfLines={1}>
                      {combinedWinnersModal[0]!.wheelTitle}
                    </Text>
                  </View>
                  <Text style={styles.singleWinnerName} numberOfLines={2}>
                    {combinedWinnersModal[0]!.winner}
                  </Text>
                  <View style={styles.sparkleRow}>
                    <Sparkles size={12} color={MOBILE_PALETTE.warning} />
                    <Text style={styles.sparkleSubtext}>{t.luckyWheel.luckyChoiceBadge}</Text>
                    <Sparkles size={12} color={MOBILE_PALETTE.warning} />
                  </View>
                </View>

                <View style={styles.modalButtonsCol}>
                  <TouchableOpacity
                    style={styles.primaryModalBtn}
                    onPress={() => setCombinedWinnersModal(null)}
                    activeOpacity={0.8}
                  >
                    <Text style={styles.primaryModalBtnText}>{t.luckyWheel.close}</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={styles.secondaryRemoveBtn}
                    onPress={() =>
                      handleRemoveWinningOption(
                        combinedWinnersModal[0]!.wheelId,
                        combinedWinnersModal[0]!.winningIndex,
                      )
                    }
                    activeOpacity={0.8}
                  >
                    <Trash2 size={14} color={isDark ? MOBILE_PALETTE.dangerSoft : MOBILE_PALETTE.dangerRose} />
                    <Text style={styles.secondaryRemoveBtnText}>{t.luckyWheel.removeResult}</Text>
                  </TouchableOpacity>
                </View>
              </>
            )}

            {/* Multiple Winners Layout */}
            {combinedWinnersModal && combinedWinnersModal.length > 1 && (
              <>
                <ScrollView style={styles.multiWinnersScroll} showsVerticalScrollIndicator={false}>
                  {combinedWinnersModal.map((r) => (
                    <View key={r.wheelId} style={styles.multiWinnerRow}>
                      <View style={{ flex: 1, marginRight: 10 }}>
                        <Text style={styles.multiWinnerWheelTitle} numberOfLines={1}>
                          {r.wheelTitle}
                        </Text>
                        <Text style={styles.multiWinnerName} numberOfLines={1}>
                          {r.winner}
                        </Text>
                      </View>
                      <TouchableOpacity
                        style={styles.multiWinnerRemoveIconBtn}
                        onPress={() => handleRemoveWinningOption(r.wheelId, r.winningIndex)}
                        hitSlop={{ top: 8, right: 8, bottom: 8, left: 8 }}
                        accessibilityLabel={t.luckyWheel.removeResult}
                      >
                        <Trash2 size={16} color={isDark ? MOBILE_PALETTE.dangerSoft : MOBILE_PALETTE.dangerRose} />
                      </TouchableOpacity>
                    </View>
                  ))}
                </ScrollView>

                <View style={styles.modalButtonsCol}>
                  <TouchableOpacity
                    style={styles.primaryModalBtn}
                    onPress={() => setCombinedWinnersModal(null)}
                    activeOpacity={0.8}
                  >
                    <Text style={styles.primaryModalBtnText}>{t.luckyWheel.close}</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={styles.secondaryRemoveBtn}
                    onPress={handleRemoveAllWinningOptions}
                    activeOpacity={0.8}
                  >
                    <Trash2 size={14} color={isDark ? MOBILE_PALETTE.dangerSoft : MOBILE_PALETTE.dangerRose} />
                    <Text style={styles.secondaryRemoveBtnText}>
                      {t.luckyWheel.removeAllResults}
                    </Text>
                  </TouchableOpacity>
                </View>
              </>
            )}
          </View>
      </MobileUtilitySheetModal>
    </View>
  );
};

function createStyles(colors: any, isDark: boolean) {
  return StyleSheet.create({
  trophyWrapper: {
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 8,
    position: 'relative',
  },
  trophyGlow: {
    position: 'absolute',
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: 'rgba(133, 77, 14, 0.3)',
  },
  trophyIconBox: {
    width: 52,
    height: 52,
    borderRadius: 16,
    backgroundColor: MOBILE_PALETTE.warning,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: MOBILE_PALETTE.warning,
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.35,
    shadowRadius: 6,
    elevation: 4,
  },
  celebrationTitle: {
    fontSize: 18,
    fontWeight: '900',
    color: colors.text,
    textAlign: 'center',
    marginBottom: 6,
  },
  winnerBadgePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: isDark ? 'rgba(133, 77, 14, 0.18)' : MOBILE_PALETTE.token_FEF3C7,
    borderWidth: 1,
    borderColor: isDark ? 'rgba(133, 77, 14, 0.35)' : MOBILE_PALETTE.warningBorder,
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderRadius: 100,
    marginBottom: 8,
  },
  sparkleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginTop: 8,
  },
  sparkleSubtext: {
    fontSize: 11,
    fontWeight: '600',
    color: isDark ? MOBILE_PALETTE.warningSoft : MOBILE_PALETTE.token_B45309,
  },

  container: {
    flex: 1,
    backgroundColor: colors.canvas,
    position: 'relative',
  },
  floatingPillBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: isDark ? colors.elevated : 'rgba(255, 255, 255, 0.94)',
    borderWidth: 1,
    borderColor: colors.hairline,
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: 100,
    shadowColor: '#000',
    shadowOpacity: isDark ? 0.3 : 0.08,
    shadowOffset: { width: 0, height: 2 },
    shadowRadius: 5,
    elevation: 3,
  },
  floatingPillText: {
    fontSize: 11,
    fontWeight: '600',
    color: colors.text,
  },
  floatingPillPrimaryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: colors.primary,
    paddingHorizontal: 11,
    paddingVertical: 7,
    borderRadius: 100,
    shadowColor: colors.primary,
    shadowOpacity: 0.25,
    shadowOffset: { width: 0, height: 2 },
    shadowRadius: 5,
    elevation: 3,
  },
  floatingPillPrimaryText: {
    fontSize: 11,
    fontWeight: '700',
    color: MOBILE_PALETTE.white,
  },
  scrollContainer: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: 16,
  },
  mobileBackBtn: {
    padding: 6,
    borderRadius: 10,
    backgroundColor: isDark ? colors.elevated : MOBILE_PALETTE.token_F3F4F6,
  },
  mobileEmptyWhiteContainer: {
    padding: 32,
    borderRadius: 24,
    borderWidth: 2,
    borderColor: colors.hairline,
    borderStyle: 'dashed',
    backgroundColor: isDark ? colors.surface : MOBILE_PALETTE.white,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 20,
  },
  emptyIconCircle: {
    width: 60,
    height: 60,
    borderRadius: 20,
    backgroundColor: isDark ? 'rgba(52, 211, 153, 0.12)' : MOBILE_PALETTE.accentWash,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 16,
  },
  mobileCreateFirstBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: colors.primary,
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderRadius: 14,
    marginTop: 18,
    shadowColor: colors.primary,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.2,
    shadowRadius: 4,
    elevation: 3,
  },
  mobileCreateFirstBtnText: {
    color: MOBILE_PALETTE.white,
    fontSize: 14,
    fontWeight: '700',
  },
  mobileWheelCardItem: {
    padding: 16,
    borderRadius: webUserRadius.surface,
    backgroundColor: isDark ? colors.surface : MOBILE_PALETTE.white,
    borderWidth: 1,
    borderColor: colors.hairline,
    shadowColor: MOBILE_PALETTE.black,
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 2,
    elevation: 1,
  },
  mobileWheelCardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  mobileWheelCardIcon: {
    width: 36,
    height: 36,
    borderRadius: 12,
    backgroundColor: isDark ? 'rgba(52, 211, 153, 0.12)' : MOBILE_PALETTE.accentWash,
    alignItems: 'center',
    justifyContent: 'center',
  },
  mobileWheelCardDelete: {
    padding: 6,
  },
  mobileWheelCardTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: colors.text,
    marginBottom: 4,
  },
  mobileWheelCardMeta: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 12,
  },
  mobileWheelCardMetaText: {
    fontSize: 12,
    color: colors.subtle,
  },
  mobileWheelCardFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: colors.hairline,
  },
  mobileWheelCardAuthor: {
    fontSize: 11,
    color: colors.subtle,
  },
  mobileWheelCardOpenText: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.primary,
  },
  mobileCreateModalCard: {
    width: '90%',
    maxWidth: 360,
    backgroundColor: isDark ? colors.elevated : MOBILE_PALETTE.white,
    borderRadius: webUserRadius.surface,
    padding: 20,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.15,
    shadowRadius: 12,
    elevation: 8,
  },
  mobileCreateModalTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: colors.text,
    marginBottom: 6,
  },
  mobileCreateModalDesc: {
    fontSize: 12,
    color: colors.subtle,
    marginBottom: 16,
    lineHeight: 18,
  },
  mobileCreateModalLabel: {
    fontSize: 12,
    fontWeight: '600',
    color: colors.text,
    marginBottom: 6,
  },
  mobileCreateModalInput: {
    borderWidth: 1,
    borderColor: colors.hairline,
    borderRadius: webUserRadius.button,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
    color: colors.text,
    backgroundColor: isDark ? colors.surface : MOBILE_PALETTE.token_F9FAFB,
    marginBottom: 18,
  },
  mobileCreateModalActions: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 10,
  },
  mobileCreateModalCancelBtn: {
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 10,
  },
  mobileCreateModalCancelText: {
    fontSize: 13,
    color: colors.subtle,
    fontWeight: '600',
  },
  mobileCreateModalSubmitBtn: {
    backgroundColor: colors.primary,
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 10,
  },
  mobileCreateModalSubmitText: {
    fontSize: 13,
    color: MOBILE_PALETTE.white,
    fontWeight: '700',
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    minHeight: 300,
    backgroundColor: colors.canvas,
  },
  arenaContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 8,
    marginBottom: 14,
  },
  arenaStage: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyContainer: {
    alignItems: 'center',
    paddingVertical: 32,
    gap: 6,
  },
  emptyTitle: {
    fontSize: 14,
    fontWeight: '600',
    color: colors.text,
  },
  emptyDesc: {
    fontSize: 12,
    color: colors.subtle,
    textAlign: 'center',
    maxWidth: 260,
  },
  createFirstBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: colors.primary,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 10,
    marginTop: 8,
  },
  createFirstBtnText: {
    fontSize: 12,
    fontWeight: '600',
    color: MOBILE_PALETTE.white,
  },
  singleWheelWrapper: {
    alignItems: 'center',
    paddingVertical: 8,
  },
  cleanWheelCard: {
    alignItems: 'center',
    paddingVertical: 6,
    paddingHorizontal: 20,
  },
  wheelCardTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: colors.text,
    marginBottom: 10,
  },
  pointerRight: {
    position: 'absolute',
    right: -24,
    top: '50%',
    marginTop: -10,
    zIndex: 20,
  },
  pointerRightSmall: {
    position: 'absolute',
    right: -19,
    top: '50%',
    marginTop: -8,
    zIndex: 20,
  },
  rowTwoWheels: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    alignItems: 'center',
    width: '100%',
  },
  gridThreeWheels: {
    width: '100%',
  },
  gridFourWheelsContainer: {
    width: '100%',
  },
  smallWheelItemWrapper: {
    flex: 1,
    alignItems: 'center',
    maxWidth: '50%',
  },
  cleanSmallWheelCard: {
    alignItems: 'center',
    paddingVertical: 6,
    paddingHorizontal: 4,
  },
  smallWheelTitle: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.text,
    marginBottom: 6,
    maxWidth: 130,
  },
  tabbedBoard: {
    backgroundColor: isDark ? colors.surface : MOBILE_PALETTE.white,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: colors.hairline,
    padding: 12,
  },
  boardHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingBottom: 8,
    borderBottomWidth: 1,
    borderBottomColor: colors.hairline,
  },
  collapseBoardBtn: {
    padding: 6,
    borderRadius: 10,
    backgroundColor: isDark ? colors.elevated : MOBILE_PALETTE.accentWash,
    borderWidth: 1,
    borderColor: colors.hairline,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tabsScroll: {
    flexDirection: 'row',
    gap: 6,
  },
  boardActionBtnIconOnly: {
    flex: 1,
    height: 38,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: colors.hairline,
    borderRadius: 10,
    backgroundColor: isDark ? colors.elevated : MOBILE_PALETTE.token_F9FAFB,
  },
  resultsHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingBottom: 8,
    borderBottomWidth: 1,
    borderBottomColor: colors.hairline,
    marginBottom: 8,
  },
  resultsHeaderLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    flex: 1,
  },
  resultsHeaderTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: colors.text,
    flexShrink: 1,
  },
  resultsHeaderCount: {
    fontSize: 12,
    color: colors.subtle,
    fontWeight: '600',
  },
  resultsClearBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 6,
    paddingVertical: 2,
  },
  resultsClearText: {
    fontSize: 11,
    color: MOBILE_PALETTE.danger,
    fontWeight: '600',
  },
  emptyResultsBox: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 24,
  },
  emptyResultsIconWrap: {
    width: 48,
    height: 48,
    borderRadius: 14,
    backgroundColor: 'rgba(133, 77, 14, 0.1)',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 8,
  },
  emptyResultsTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: colors.text,
    marginBottom: 4,
  },
  emptyResultsDesc: {
    fontSize: 11,
    color: colors.subtle,
    textAlign: 'center',
    maxWidth: 200,
  },
  mobileResultCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 10,
    borderRadius: 12,
    borderWidth: 1.5,
    marginBottom: 8,
  },
  mobileResultBadge: {
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
    alignSelf: 'flex-start',
    marginBottom: 3,
  },
  mobileResultBadgeText: {
    fontSize: 10,
    fontWeight: '700',
  },
  mobileResultWinner: {
    fontSize: 16,
    fontWeight: '800',
  },
  mobileResultRemoveBtn: {
    paddingHorizontal: 8,
    paddingVertical: 5,
    borderRadius: 8,
    borderWidth: 1,
  },
  mobileResultRemoveText: {
    fontSize: 11,
    fontWeight: '700',
  },
  activeContentCard: {
    paddingTop: 10,
    gap: 8,
  },
  activeTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  inlineTitleInput: {
    flex: 1,
    fontSize: 13,
    fontWeight: '700',
    color: colors.text,
    borderBottomWidth: 1,
    borderBottomColor: colors.primary,
    paddingVertical: 2,
  },
  delWheelBtn: {
    width: 38,
    height: 38,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: isDark ? 'rgba(185, 28, 28, 0.3)' : MOBILE_PALETTE.token_FECDD3,
    backgroundColor: isDark ? 'rgba(185, 28, 28, 0.15)' : MOBILE_PALETTE.token_FFF1F2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  counterRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  counterLabel: {
    fontSize: 11,
    fontWeight: '600',
    color: colors.subtle,
  },
  counterValue: {
    fontSize: 11,
    fontWeight: '700',
    color: colors.primary,
  },
  boardTextarea: {
    borderWidth: 1,
    borderColor: colors.hairline,
    borderRadius: 10,
    padding: 10,
    fontSize: 12,
    color: colors.text,
    minHeight: 120,
    textAlignVertical: 'top',
    backgroundColor: isDark ? colors.elevated : MOBILE_PALETTE.token_FAFAFA,
  },
  boardActionsRow: {
    flexDirection: 'row',
    gap: 8,
  },
  boardActionBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    borderWidth: 1,
    borderColor: colors.hairline,
    paddingVertical: 7,
    borderRadius: 8,
  },
  boardActionBtnText: {
    fontSize: 11,
    fontWeight: '600',
    color: colors.text,
  },
  togglesRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: colors.hairline,
  },
  toggleItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  toggleItemText: {
    fontSize: 11,
    color: colors.text,
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.65)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
  },
  modalBox: {
    width: '100%',
    maxWidth: 380,
    backgroundColor: isDark ? colors.elevated : MOBILE_PALETTE.white,
    borderRadius: 24,
    padding: 20,
    alignItems: 'center',
    position: 'relative',
    borderWidth: 1,
    borderColor: isDark ? colors.hairline : MOBILE_PALETTE.borderLight,
    shadowColor: '#000',
    shadowOpacity: isDark ? 0.35 : 0.12,
    shadowOffset: { width: 0, height: 8 },
    shadowRadius: 16,
    elevation: 6,
  },
  modalCloseBtn: {
    position: 'absolute',
    top: 14,
    right: 14,
    padding: 6,
    borderRadius: 20,
    zIndex: 1,
  },
  winnerHeaderBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: 'rgba(16, 185, 129, 0.1)',
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 100,
    marginBottom: 8,
  },
  winnerHeaderBadgeText: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.primary,
  },
  singleWinnerCard: {
    width: '100%',
    backgroundColor: isDark ? colors.surface : MOBILE_PALETTE.accentWash,
    borderWidth: 1,
    borderColor: isDark ? colors.hairline : MOBILE_PALETTE.token_99F6E4,
    borderRadius: 18,
    paddingVertical: 20,
    paddingHorizontal: 16,
    alignItems: 'center',
    justifyContent: 'center',
    marginVertical: 12,
  },
  singleWinnerWheelTitle: {
    fontSize: 11,
    fontWeight: '700',
    color: isDark ? MOBILE_PALETTE.warningSoft : MOBILE_PALETTE.primaryDark,
    textTransform: 'uppercase',
    letterSpacing: 0.8,
    marginBottom: 6,
  },
  singleWinnerName: {
    fontSize: 24,
    fontWeight: '900',
    color: colors.text,
    textAlign: 'center',
  },
  multiWinnersScroll: {
    width: '100%',
    maxHeight: 280,
    marginVertical: 12,
  },
  multiWinnerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: isDark ? colors.surface : MOBILE_PALETTE.accentWash,
    borderWidth: 1,
    borderColor: isDark ? colors.hairline : MOBILE_PALETTE.token_99F6E4,
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 12,
    marginBottom: 8,
  },
  multiWinnerWheelTitle: {
    fontSize: 11,
    fontWeight: '700',
    color: isDark ? MOBILE_PALETTE.warningSoft : MOBILE_PALETTE.primaryDark,
    textTransform: 'uppercase',
    letterSpacing: 0.6,
    marginBottom: 2,
  },
  multiWinnerName: {
    fontSize: 16,
    fontWeight: '800',
    color: colors.text,
  },
  multiWinnerRemoveIconBtn: {
    padding: 6,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: isDark ? 'rgba(185, 28, 28, 0.3)' : MOBILE_PALETTE.token_FFE4E6,
    backgroundColor: isDark ? 'rgba(185, 28, 28, 0.15)' : MOBILE_PALETTE.token_FFF1F2,
  },
  modalButtonsCol: {
    width: '100%',
    gap: 8,
    marginTop: 4,
  },
  modalButtonsRow: {
    flexDirection: 'row',
    width: '100%',
    gap: 10,
    marginTop: 6,
  },
  primaryModalBtn: {
    backgroundColor: colors.primary,
    width: '100%',
    paddingVertical: 11,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  primaryModalBtnText: {
    fontSize: 13,
    fontWeight: '700',
    color: MOBILE_PALETTE.white,
  },
  secondaryRemoveBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    borderWidth: 1,
    borderColor: isDark ? 'rgba(185, 28, 28, 0.35)' : MOBILE_PALETTE.token_FECDD3,
    backgroundColor: isDark ? 'rgba(185, 28, 28, 0.15)' : MOBILE_PALETTE.token_FFF1F2,
    paddingVertical: 10,
    borderRadius: 12,
    width: '100%',
  },
  secondaryRemoveBtnText: {
    fontSize: 13,
    fontWeight: '600',
    color: isDark ? MOBILE_PALETTE.dangerSoft : MOBILE_PALETTE.dangerRose,
  },
  folderModalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    width: '100%',
    paddingBottom: 10,
    borderBottomWidth: 1,
    borderBottomColor: colors.hairline,
  },
  folderModalTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: colors.text,
  },
  saveFolderCard: {
    width: '100%',
    backgroundColor: isDark ? colors.surface : MOBILE_PALETTE.token_F9FAFB,
    padding: 10,
    borderRadius: webUserRadius.surface,
    marginTop: 10,
  },
  saveFolderLabel: {
    fontSize: 11,
    fontWeight: '700',
    color: colors.text,
  },
  saveFolderInput: {
    flex: 1,
    borderWidth: 1,
    borderColor: colors.hairline,
    borderRadius: 8,
    backgroundColor: isDark ? colors.elevated : MOBILE_PALETTE.white,
    paddingHorizontal: 8,
    paddingVertical: 4,
    fontSize: 11,
    color: colors.text,
  },
  saveFolderBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: colors.primary,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
  },
  saveFolderBtnText: {
    fontSize: 11,
    fontWeight: '700',
    color: MOBILE_PALETTE.white,
  },
  savedFoldersListTitle: {
    fontSize: 11,
    fontWeight: '700',
    color: colors.subtle,
    marginBottom: 6,
    textTransform: 'uppercase',
  },
  emptyFolderBox: {
    padding: 16,
    alignItems: 'center',
  },
  emptyFolderText: {
    fontSize: 12,
    fontWeight: '600',
    color: colors.text,
  },
  emptyFolderSub: {
    fontSize: 10,
    color: colors.subtle,
    textAlign: 'center',
    marginTop: 2,
  },
  folderCard: {
    backgroundColor: isDark ? colors.surface : MOBILE_PALETTE.token_F9FAFB,
    borderRadius: webUserRadius.surface,
    padding: 10,
    marginBottom: 8,
    borderWidth: 1,
    borderColor: colors.hairline,
  },
  folderCardName: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.text,
    maxWidth: 100,
  },
  folderCardCount: {
    fontSize: 10,
    color: colors.subtle,
  },
  folderActionBtn: {
    padding: 4,
  },
  restoreBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
    backgroundColor: isDark ? 'rgba(52, 211, 153, 0.15)' : MOBILE_PALETTE.accentBorder,
    paddingHorizontal: 6,
    paddingVertical: 3,
    borderRadius: 6,
  },
  restoreBtnText: {
    fontSize: 10,
    fontWeight: '700',
    color: colors.primary,
  },
  previewBox: {
    marginTop: 8,
    paddingTop: 6,
    borderTopWidth: 1,
    borderTopColor: colors.hairline,
  },
  previewTitle: {
    fontSize: 10,
    fontWeight: '700',
    color: colors.subtle,
    marginBottom: 4,
  },
  previewItemText: {
    fontSize: 10,
    color: colors.subtle,
    lineHeight: 14,
  },
  mobileWheelTitleBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
    backgroundColor: isDark ? colors.elevated : MOBILE_PALETTE.white,
    borderWidth: 1,
    borderColor: colors.hairline,
    marginBottom: 6,
    width: 124,
  },
  mobileWheelTitleBadgeActive: {
    borderColor: colors.primary,
    backgroundColor: colors.primary,
  },
  mobileWheelTitleText: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.text,
  },
  mobileWheelTitleTextActive: {
    color: MOBILE_PALETTE.white,
  },
  resultsHintText: {
    fontSize: 11,
    color: colors.subtle,
    marginTop: 4,
  },
});
}
