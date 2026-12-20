import React, { useState, useEffect, useRef, useMemo, useCallback } from 'react';
import {
  View,
  StyleSheet,
  TouchableOpacity,
  TouchableWithoutFeedback,
  Modal,
  Animated,
  Easing,
  useWindowDimensions,
  Platform,
  ActivityIndicator,
  ScrollView,
  DeviceEventEmitter,
  Alert,
} from 'react-native';
import { Text, TextInput } from '../ui/UserTypography';
import { Avatar } from '../ui/Avatar';
import { MobileOverlayHost } from '../../contexts/MobileSheetPortalContext';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Path, G, Circle, Rect, Text as SvgText } from 'react-native-svg';
import * as Haptics from 'expo-haptics';
import {
  Compass,
  X,
  Trophy,
  Sparkles,
  ArrowLeft,
  Users,
  Play,
  RotateCw,
  Trash2,
  MoreHorizontal,
  Volume2,
  VolumeX,
  Lock,
  LockOpen,
  Plus,
  Shuffle,
  ArrowDownAZ,
  Check,
  LogOut,
  BookmarkCheck,
  RotateCcw,
  Share2,
} from 'lucide-react-native';
import { LiveWheelSession, LiveWheelItem, LiveWheelParticipant } from '@circle/types';
import {
  getActiveLiveWheelApi,
  liveSpinWheelApi,
  liveRemoveResultApi,
  clearLiveWheelResultsApi,
  updateLiveWheelSettingsApi,
  closeLiveWheelStageApi,
  dismissLiveCelebrationApi,
  leaveLiveWheelStageApi,
  createWheelApi,
  updateWheelApi,
  deleteWheelApi,
  deleteAllWheelsApi,
  shareWheelResultsToChatApi,
} from '../../services/circle-tools.service';
import { getSocket } from '../../services/socket';
import { useLanguageStore } from '../../stores/language.store';
import { useThemeStore } from '../../stores/theme.store';
import { useAuthStore } from '../../stores/auth.store';
import { useCircleStore } from '../../stores/circle.store';

interface MobileLiveWheelOverlayProps {
  circleId: string;
}

import { PASTEL_WHEEL_COLORS } from '../../constants/wheel-palette';

import { MOBILE_PALETTE } from '../../constants/theme';

import { locales, getUiExt } from '@circle/shared';

export const MobileLiveWheelOverlay: React.FC<MobileLiveWheelOverlayProps> = ({ circleId }) => {
  const insets = useSafeAreaInsets();
  const { width: windowWidth } = useWindowDimensions();
  const { colors, resolvedTheme } = useThemeStore();
  const isDark = resolvedTheme === 'dark';
  const { locale, t } = useLanguageStore();
  const user = useAuthStore((s) => s.user);
  const activeCircle = useCircleStore((s) => s.activeCircle);
  const styles = useMemo(() => createStyles(colors, isDark), [colors, isDark]);

  // Khoảng cách an toàn cho Floating Header và nội dung cuộn bên dưới
  const floatingToolbarTop = Math.max(insets.top + 8, 16);
  const scrollPaddingTop = floatingToolbarTop + 48;
  const scrollPaddingBottom = Math.max(insets.bottom + 36, 60);

  // Dynamic Disc Size for Mobile (y hệt MobileWheelView.tsx)
  const availableColWidth = Math.floor((windowWidth - 32) / 2);
  const singleDiscSize = Math.min(240, windowWidth - 64);
  const multiDiscSize = Math.max(120, Math.min(availableColWidth - 18, 145));
  const fourDiscSize = Math.max(110, Math.min(availableColWidth - 18, 130));

  const [session, setSession] = useState<LiveWheelSession | null>(null);
  const [isVisible, setIsVisible] = useState(false);
  const [dismissedSessionId, setDismissedSessionId] = useState<string | null>(null);

  // Active Tab: wheelId hoặc 'results' hoặc 'participants'
  const [activeTab, setActiveTab] = useState<string>('results');
  const [activeWheelId, setActiveWheelId] = useState<string | null>(null);

  // Lịch sử kết quả dạng text nhiều dòng (mỗi dòng 1 lần quay)
  const [resultsText, setResultsText] = useState<string>('');
  const resultLines = useMemo(() => {
    return resultsText
      .split('\n')
      .map((l) => l.trim())
      .filter((l) => l.length > 0);
  }, [resultsText]);
  const resultLinesCount = resultLines.length;

  // Celebration Modal (Popup chúc mừng người trúng giải khi quay xong)
  const [combinedWinnersModal, setCombinedWinnersModal] = useState<
    { wheelId: string; wheelTitle: string; winner: string; winningIndex: number }[] | null
  >(null);

  // Menu 3 chấm và settings
  const [isMoreMenuVisible, setIsMoreMenuVisible] = useState(false);
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [isUpdatingSettings, setIsUpdatingSettings] = useState(false);
  const [isAddingWheel, setIsAddingWheel] = useState(false);
  const [saveInitialFeedback, setSaveInitialFeedback] = useState<Record<string, boolean>>({});

  // Trạng thái quay theo từng vòng riêng biệt & accumulator
  const [spinningWheelIds, setSpinningWheelIds] = useState<Record<string, boolean>>({});
  const isAnySpinning = useMemo(
    () => Object.values(spinningWheelIds).some(Boolean),
    [spinningWheelIds],
  );
  const isSpinning = isAnySpinning;

  const activeSpinningBatchRef = useRef<Set<string>>(new Set());
  const batchResultsAccumulatorRef = useRef<
    { wheelId: string; wheelTitle: string; winner: string; winningIndex: number }[]
  >([]);
  const submittingSpinRef = useRef<Set<string>>(new Set());
  const [submittingWheelIds, setSubmittingWheelIds] = useState<Record<string, boolean>>({});
  const [isSubmittingSpinAll, setIsSubmittingSpinAll] = useState(false);

  // Local state chỉnh sửa options và title cho từng vòng khi có quyền
  const [wheelEditingState, setWheelEditingState] = useState<Record<string, string>>({});
  const [wheelTitleEditingState, setWheelTitleEditingState] = useState<Record<string, string>>({});
  const [isSharingResults, setIsSharingResults] = useState(false);
  const [shareSuccess, setShareSuccess] = useState(false);

  // ScrollView Ref
  const scrollViewRef = useRef<React.ElementRef<typeof ScrollView>>(null);

  // 4 Animated values cho tối đa 4 bánh xe
  const rotAnim0 = useRef(new Animated.Value(0)).current;
  const rotAnim1 = useRef(new Animated.Value(0)).current;
  const rotAnim2 = useRef(new Animated.Value(0)).current;
  const rotAnim3 = useRef(new Animated.Value(0)).current;
  const rotateAnims = useMemo(
    () => [rotAnim0, rotAnim1, rotAnim2, rotAnim3],
    [rotAnim0, rotAnim1, rotAnim2, rotAnim3],
  );
  const lastRotations = useRef<number[]>([0, 0, 0, 0]);

  // Stable Animated Interpolations để tránh re-attaching native driver animation gây nháy đĩa quay
  const rot0Interpolate = useRef(
    rotAnim0.interpolate({ inputRange: [0, 360], outputRange: ['0deg', '360deg'] }),
  ).current;
  const rot1Interpolate = useRef(
    rotAnim1.interpolate({ inputRange: [0, 360], outputRange: ['0deg', '360deg'] }),
  ).current;
  const rot2Interpolate = useRef(
    rotAnim2.interpolate({ inputRange: [0, 360], outputRange: ['0deg', '360deg'] }),
  ).current;
  const rot3Interpolate = useRef(
    rotAnim3.interpolate({ inputRange: [0, 360], outputRange: ['0deg', '360deg'] }),
  ).current;
  const rotateInterpolates = useMemo(
    () => [rot0Interpolate, rot1Interpolate, rot2Interpolate, rot3Interpolate],
    [rot0Interpolate, rot1Interpolate, rot2Interpolate, rot3Interpolate],
  );

  // Danh sách các vòng xoay (1 đến 4 vòng)
  const wheelsList: LiveWheelItem[] = useMemo(() => {
    if (session?.wheels && session.wheels.length > 0) {
      return session.wheels.slice(0, 4);
    }
    if (session?.options && session.options.length > 0) {
      return [
        {
          wheelId: session.wheelId || 'single-wheel',
          wheelTitle: session.wheelTitle || (getUiExt(locale).wheel1),
          options: session.options,
          winningIndex: session.winningIndex,
          winningOption: session.winningOption,
        },
      ];
    }
    return [];
  }, [session, locale]);

  // Đồng bộ editing state khi wheelsList thay đổi từ server/socket (giống Web LiveWheelOverlay)
  useEffect(() => {
    if (wheelsList.length > 0) {
      setWheelEditingState((prev) => {
        let changed = false;
        const next: Record<string, string> = {};
        wheelsList.forEach((w) => {
          const serverText = (w.options || []).map((o) => o.optionLabel).join('\n');
          next[w.wheelId] = serverText;
          if (prev[w.wheelId] !== serverText) {
            changed = true;
          }
        });
        if (Object.keys(prev).length !== wheelsList.length) {
          changed = true;
        }
        return changed ? next : prev;
      });

      setWheelTitleEditingState((prev) => {
        let changed = false;
        const next: Record<string, string> = {};
        wheelsList.forEach((w) => {
          const serverTitle = w.wheelTitle || '';
          next[w.wheelId] = serverTitle;
          if (prev[w.wheelId] !== serverTitle) {
            changed = true;
          }
        });
        if (Object.keys(prev).length !== wheelsList.length) {
          changed = true;
        }
        return changed ? next : prev;
      });

      setActiveWheelId((prevId) => {
        if (!prevId || !wheelsList.some((w) => w.wheelId === prevId)) {
          return wheelsList[0]?.wheelId || null;
        }
        return prevId;
      });
    }
  }, [wheelsList]);

  // Phân quyền: Host / Circle OWNER|ADMIN vs Spectator
  const isHost = Boolean(session && (!session.creatorId || session.creatorId === user?.id));
  const isCircleAdminOrOwner = Boolean(
    activeCircle && activeCircle.id === circleId && (activeCircle.role === 'OWNER' || activeCircle.role === 'ADMIN'),
  );
  const allowMembersToEdit = session?.allowMembersToEdit ?? false;
  const isParticipant = Boolean(
    session?.participants?.some((p) => p.userId === user?.id) || isHost,
  );
  const canEdit = isHost || isCircleAdminOrOwner || allowMembersToEdit;

  // Refs đồng bộ tránh stale closure
  const wheelsListRef = useRef<LiveWheelItem[]>(wheelsList);
  useEffect(() => {
    wheelsListRef.current = wheelsList;
  }, [wheelsList]);

  const soundEnabledRef = useRef(soundEnabled);
  useEffect(() => {
    soundEnabledRef.current = soundEnabled;
  }, [soundEnabled]);

  const sessionResultsHistoryRef = useRef<string[] | undefined>(session?.resultsHistory);
  useEffect(() => {
    sessionResultsHistoryRef.current = session?.resultsHistory;
  }, [session?.resultsHistory]);

  // Animation độc lập cho từng bánh xe (quay đồng thời hoặc nối tiếp mượt mà, không bị khóa)
  const animateWheelRotation = useCallback(
    (
      wheelId: string,
      targetIndex: number,
      totalCount: number,
      wheelTitle: string,
      resultLabel: string,
      customDuration?: number,
    ) => {
      const currentWheels = wheelsListRef.current;
      const idx = currentWheels.findIndex((w) => w.wheelId === wheelId);
      if (idx < 0) return;

      const anim = rotateAnims[idx];
      if (!anim) return;

      const sliceDeg = 360 / Math.max(totalCount, 1);
      const targetCenterDeg = targetIndex * sliceDeg + sliceDeg / 2;
      const stopAngle = (360 - (targetCenterDeg % 360)) % 360;

      const base = lastRotations.current[idx] || 0;
      const prevNorm = base % 360;
      let delta = stopAngle - prevNorm;
      if (delta < 0) delta += 360;
      const extraSpins = (6 + idx) * 360;
      const finalRot = base + extraSpins + delta;

      const duration = customDuration ?? 6000;

      activeSpinningBatchRef.current.add(wheelId);
      setSpinningWheelIds((prev) => ({ ...prev, [wheelId]: true }));

      Animated.timing(anim, {
        toValue: finalRot,
        duration,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }).start(() => {
        if (!activeSpinningBatchRef.current.has(wheelId)) {
          return;
        }
        lastRotations.current[idx] = finalRot;

        setSpinningWheelIds((prev) => {
          const next = { ...prev };
          delete next[wheelId];
          return next;
        });

        activeSpinningBatchRef.current.delete(wheelId);

        batchResultsAccumulatorRef.current.push({
          wheelId,
          wheelTitle,
          winner: resultLabel,
          winningIndex: targetIndex,
        });

        // Khi tất cả các vòng đang quay trong đợt này đã hoàn thành
        if (activeSpinningBatchRef.current.size === 0) {
          const finishedBatch = [...batchResultsAccumulatorRef.current];
          batchResultsAccumulatorRef.current = [];

          // Sắp xếp lại theo thứ tự hiển thị của các vòng
          const sortedBatch = finishedBatch.sort((a, b) => {
            const idxA = currentWheels.findIndex((w) => w.wheelId === a.wheelId);
            const idxB = currentWheels.findIndex((w) => w.wheelId === b.wheelId);
            return idxA - idxB;
          });

          // Ghi kết quả vào resultsText (ưu tiên đồng bộ từ session.resultsHistory nếu backend đã trả về)
          const backendHistory = sessionResultsHistoryRef.current;
          if (Array.isArray(backendHistory) && backendHistory.length > 0) {
            setResultsText(backendHistory.join('\n'));
          } else {
            const roundLine = sortedBatch.map((b) => b.winner).join(' - ');
            setResultsText((prev) => {
              const lines = prev.split('\n').filter(Boolean);
              if (lines[lines.length - 1] === roundLine) return prev;
              return prev ? `${prev}\n${roundLine}` : roundLine;
            });
          }

          // Hiển thị Celebration Modal
          setCombinedWinnersModal(sortedBatch);

          if (soundEnabledRef.current) {
            void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
          }
        }
      });
    },
    [rotateAnims],
  );

  const animateWheelRotationRef = useRef(animateWheelRotation);
  useEffect(() => {
    animateWheelRotationRef.current = animateWheelRotation;
  }, [animateWheelRotation]);

  // 1. Kiểm tra session đang hoạt động khi mount
  useEffect(() => {
    if (!circleId) return;
    getActiveLiveWheelApi(circleId)
      .then((active) => {
        if (active && active.id !== dismissedSessionId) {
          const elapsed = Date.now() - active.startedAt;
          if (elapsed < 4 * 60 * 60 * 1000) {
            setSession(active);
            wheelsListRef.current = active.wheels || [];
            sessionResultsHistoryRef.current = active.resultsHistory;
            if (Array.isArray(active.resultsHistory)) {
              setResultsText(active.resultsHistory.join('\n'));
            }
          }
        }
      })
      .catch(() => {});
  }, [circleId, dismissedSessionId]);

  // 2. Lắng nghe WebSocket realtime
  useEffect(() => {
    if (!circleId) return;
    let cleanupSocket: (() => void) | undefined;

    void getSocket().then((socket) => {
      if (!socket) return;

      const handleStageCreated = (incoming: LiveWheelSession) => {
        if (incoming.circleId === circleId) {
          setDismissedSessionId(null);
          setSession(incoming);
          wheelsListRef.current = incoming.wheels || [];
          sessionResultsHistoryRef.current = incoming.resultsHistory;
          setResultsText(Array.isArray(incoming.resultsHistory) ? incoming.resultsHistory.join('\n') : '');
          if (incoming.creatorId === user?.id) {
            setIsVisible(true);
          }
          rotateAnims.forEach((anim) => anim.setValue(0));
          lastRotations.current = [0, 0, 0, 0];
        }
      };

      const handleLiveWheelStarted = (incoming: LiveWheelSession) => {
        if (incoming.circleId === circleId) {
          hasResumedSessionRef.current = incoming.id;
          setDismissedSessionId(null);
          // Tự động đóng popup kết quả cũ trên cả 2 máy khi có lượt quay mới bắt đầu
          setCombinedWinnersModal(null);
          setSession(incoming);
          wheelsListRef.current = incoming.wheels || [];
          sessionResultsHistoryRef.current = incoming.resultsHistory;

          const isSingle = Boolean(incoming.wheelId);
          const incomingWheels = incoming.wheels || [];
          const wheelsToSpin = incomingWheels.filter((w) => {
            if (isSingle) return w.wheelId === incoming.wheelId;
            return w.winningIndex >= 0 && w.winningOption;
          });

          if (wheelsToSpin.length > 0) {
            const duration = incoming.durationMs || 6000;
            batchResultsAccumulatorRef.current = [];
            wheelsToSpin.forEach((w) => activeSpinningBatchRef.current.add(w.wheelId));
            wheelsToSpin.forEach((w) => {
              const count = Math.max(w.options.length, 1);
              const winIdx = w.winningIndex;
              const winLabel = w.winningOption?.optionLabel || w.options[winIdx]?.optionLabel || '';
              animateWheelRotationRef.current(
                w.wheelId,
                winIdx,
                count,
                w.wheelTitle || (getUiExt(useLanguageStore.getState().locale).wheel),
                winLabel,
                duration,
              );
            });
          }
        }
      };

      const handleParticipantsUpdated = (data: {
        sessionId: string;
        participants: LiveWheelParticipant[];
      }) => {
        setSession((prev) => {
          if (prev && prev.id === data.sessionId) {
            return {
              ...prev,
              participants: data.participants,
            };
          }
          return prev;
        });
      };

      const handleWheelUpdated = (incoming: LiveWheelSession) => {
        if (incoming.circleId === circleId) {
          setSession(incoming);
          wheelsListRef.current = incoming.wheels || [];
          sessionResultsHistoryRef.current = incoming.resultsHistory;

          // Đồng bộ danh sách kết quả (resultsText) từ session.resultsHistory (chỉ khi không đang quay)
          if (incoming.stageStatus !== 'spinning' && activeSpinningBatchRef.current.size === 0) {
            if (Array.isArray(incoming.resultsHistory)) {
              setResultsText(incoming.resultsHistory.join('\n'));
            } else {
              const hasAnyWinner =
                Boolean(incoming.winningOption) ||
                (incoming.wheels || []).some((w) => Boolean(w.winningOption));
              if (!hasAnyWinner) {
                setResultsText('');
              }
            }
          }

          // Đồng bộ loại bỏ kết quả khỏi Celebration Modal của tất cả mọi người trong phòng
          setCombinedWinnersModal((prev) => {
            if (!prev) return null;
            const remaining = prev.filter((item) => {
              const targetWheel = incoming.wheels?.find((w) => w.wheelId === item.wheelId);
              if (!targetWheel) return false;
              return targetWheel.options.some((o) => o.optionLabel === item.winner);
            });
            return remaining.length > 0 ? remaining : null;
          });
        }
      };

      const handleStageClosed = (data: { circleId: string }) => {
        if (data.circleId === circleId) {
          setIsVisible(false);
          setSession(null);
          setResultsText('');
          setCombinedWinnersModal(null);
        }
      };

      const handleCelebrationDismissed = (data: { circleId: string }) => {
        if (data.circleId === circleId) {
          setCombinedWinnersModal(null);
        }
      };

      socket.on('circle:live-wheel:stage-created', handleStageCreated);
      socket.on('circle:live-wheel:started', handleLiveWheelStarted);
      socket.on('circle:live-wheel:participants-updated', handleParticipantsUpdated);
      socket.on('circle:live-wheel:updated', handleWheelUpdated);
      socket.on('circle:live-wheel:celebration-dismissed', handleCelebrationDismissed);
      socket.on('circle:live-wheel:closed', handleStageClosed);
      socket.on('circle:live-wheel:stage-closed', handleStageClosed);

      cleanupSocket = () => {
        socket.off('circle:live-wheel:stage-created', handleStageCreated);
        socket.off('circle:live-wheel:started', handleLiveWheelStarted);
        socket.off('circle:live-wheel:participants-updated', handleParticipantsUpdated);
        socket.off('circle:live-wheel:updated', handleWheelUpdated);
        socket.off('circle:live-wheel:celebration-dismissed', handleCelebrationDismissed);
        socket.off('circle:live-wheel:closed', handleStageClosed);
        socket.off('circle:live-wheel:stage-closed', handleStageClosed);
      };
    });

    // Lắng nghe sự kiện mở trực tiếp từ Chat Card
    const sub = DeviceEventEmitter.addListener('circle:open-live-wheel', (data) => {
      if (data?.circleId === circleId) {
        setDismissedSessionId(null);
        setIsVisible(true);
        if (data?.session) {
          setSession(data.session);
          wheelsListRef.current = data.session.wheels || [];
          sessionResultsHistoryRef.current = data.session.resultsHistory;
          if (
            Array.isArray(data.session.resultsHistory) &&
            (data.session.stageStatus !== 'spinning' || Date.now() - data.session.startedAt >= (data.session.durationMs || 6000))
          ) {
            setResultsText(data.session.resultsHistory.join('\n'));
          }
        } else {
          getActiveLiveWheelApi(circleId)
            .then((act) => {
              if (act) {
                setSession(act);
                wheelsListRef.current = act.wheels || [];
                sessionResultsHistoryRef.current = act.resultsHistory;
                if (
                  Array.isArray(act.resultsHistory) &&
                  (act.stageStatus !== 'spinning' || Date.now() - act.startedAt >= (act.durationMs || 6000))
                ) {
                  setResultsText(act.resultsHistory.join('\n'));
                }
              }
            })
            .catch(() => {});
        }
      }
    });

    return () => {
      cleanupSocket?.();
      sub.remove();
    };
  }, [circleId, rotateAnims]);

  // 3. Resume animation khi mở overlay lên lúc phòng đang quay (chỉ kích hoạt 1 lần cho mỗi phiên)
  const hasResumedSessionRef = useRef<string | null>(null);
  useEffect(() => {
    if (!isVisible || !session) return;
    if (session.stageStatus === 'spinning' && hasResumedSessionRef.current !== session.id) {
      hasResumedSessionRef.current = session.id;
      const elapsed = Date.now() - session.startedAt;
      const duration = session.durationMs || 6000;
      if (elapsed < duration) {
        const remaining = duration - elapsed;
        const isSingle = Boolean(session.wheelId);
        const wheelsToSpin = (session.wheels || []).filter((w) => {
          if (isSingle) return w.wheelId === session.wheelId;
          return w.winningIndex >= 0 && w.winningOption;
        });
        wheelsToSpin.forEach((w) => {
          const count = Math.max(w.options.length, 1);
          const winIdx = w.winningIndex;
          const winLabel = w.winningOption?.optionLabel || w.options[winIdx]?.optionLabel || '';
          animateWheelRotation(
            w.wheelId,
            winIdx,
            count,
            w.wheelTitle || (getUiExt(useLanguageStore.getState().locale).wheel),
            winLabel,
            remaining,
          );
        });
      } else {
        (session.wheels || []).forEach((w, idx) => {
          if (w.winningIndex >= 0 && w.winningOption && rotateAnims[idx]) {
            const count = Math.max(w.options.length, 1);
            const sliceDeg = 360 / count;
            const targetCenterDeg = w.winningIndex * sliceDeg + sliceDeg / 2;
            const stopAngle = (360 - (targetCenterDeg % 360)) % 360;
            rotateAnims[idx]?.setValue(stopAngle);
            lastRotations.current[idx] = stopAngle;
          }
        });
      }
    }
  }, [isVisible, session, animateWheelRotation, rotateAnims]);

  // 4. Render SVG cho từng bánh xe
  const renderWheelSvg = (options: { optionLabel: string; color?: string }[], discSize: number) => {
    const totalOptions = options.length;
    const radius = discSize / 2;
    const centerX = discSize / 2;
    const centerY = discSize / 2;

    if (totalOptions === 0) {
      return (
        <G key="slice-empty">
          <Circle
            cx={centerX}
            cy={centerY}
            r={radius}
            fill={isDark ? MOBILE_PALETTE.textHeading : MOBILE_PALETTE.surfaceLight}
            stroke={isDark ? MOBILE_PALETTE.token_334155 : MOBILE_PALETTE.borderLight}
            strokeWidth={1.5}
          />
          <SvgText
            x={centerX}
            y={centerY}
            fill={isDark ? MOBILE_PALETTE.textMuted : MOBILE_PALETTE.textSubtle}
            fontSize={discSize > 200 ? 12 : 9}
            fontWeight="600"
            textAnchor="middle"
            alignmentBaseline="central"
          >
            {getUiExt(locale).empty}
          </SvgText>
        </G>
      );
    }

    if (totalOptions === 1) {
      const label = options[0]!.optionLabel;
      const color = options[0]!.color || PASTEL_WHEEL_COLORS[0]!;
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

    const arcAngle = (2 * Math.PI) / totalOptions;

    return options.map((opt, idx) => {
      const angle1 = idx * arcAngle;
      const angle2 = (idx + 1) * arcAngle;
      const color = opt.color || PASTEL_WHEEL_COLORS[idx % PASTEL_WHEEL_COLORS.length]!;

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

      let label = opt.optionLabel;
      const maxLen = discSize > 200 ? 10 : 6;
      if (label.length > maxLen) {
        label = label.substring(0, maxLen - 1) + '…';
      }

      return (
        <G key={`slice-${idx}`}>
          <Path d={pathD} fill={color} stroke={MOBILE_PALETTE.white} strokeWidth={1} />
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
            {label}
          </SvgText>
        </G>
      );
    });
  };

  // 5. Xử lý khi ấn nút Quay Tất Cả
  const handleSpinClick = async () => {
    if (!canEdit) return;
    const isAnySpinning = Object.values(spinningWheelIds).some(Boolean);
    if (isSubmittingSpinAll || isAnySpinning) return;

    const hasAnyOption = wheelsList.some((w) => w.options && w.options.length > 0);
    if (!hasAnyOption) {
      Alert.alert(t.common.notice, getUiExt(locale).allWheelsHaveNoOptions);
      return;
    }

    try {
      setIsSubmittingSpinAll(true);
      await liveSpinWheelApi(circleId, {
        isAll: true,
        channelId: session?.channelId,
      });
    } catch (err: any) {
      Alert.alert(t.common.error, err?.message || (getUiExt(locale).couldNotStartSpinning));
    } finally {
      setIsSubmittingSpinAll(false);
    }
  };

  // 6. Xử lý khi ấn nút Quay Riêng Vòng Đang Chọn (độc lập từng vòng)
  const handleSpinSingleWheel = async (wheelId: string) => {
    if (!canEdit) return;
    // CHỈ KIỂM TRA CHÍNH VÒNG NÀY CÓ ĐANG QUAY HOẶC ĐANG GỬI API KHÔNG - TUYỆT ĐỐI KHÔNG KHÓA VÒNG KHÁC!
    if (Boolean(spinningWheelIds[wheelId]) || submittingSpinRef.current.has(wheelId)) return;

    const target = wheelsList.find((w) => w.wheelId === wheelId);
    if (!target || !target.options || target.options.length === 0) {
      Alert.alert(t.common.notice, getUiExt(locale).thisWheelHasNoOptions);
      return;
    }

    try {
      submittingSpinRef.current.add(wheelId);
      setSubmittingWheelIds((prev) => ({ ...prev, [wheelId]: true }));
      await liveSpinWheelApi(circleId, {
        isAll: false,
        wheelId,
        channelId: session?.channelId,
      });
    } catch (err: any) {
      Alert.alert(t.common.error, err?.message || (getUiExt(locale).couldNotSpinThisWheel));
    } finally {
      submittingSpinRef.current.delete(wheelId);
      setSubmittingWheelIds((prev) => {
        const next = { ...prev };
        delete next[wheelId];
        return next;
      });
    }
  };

  // 7. Xử lý khi ấn nút "Loại bỏ kết quả"
  const handleRemoveLiveResult = async (
    wheelId?: string,
    optionLabel?: string,
    removeAll?: boolean,
  ) => {
    if (!canEdit) return;
    try {
      void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
      const updated = await liveRemoveResultApi(circleId, { wheelId, optionLabel, removeAll });
      if (updated) {
        setSession(updated);
      }
      if (removeAll) {
        setCombinedWinnersModal(null);
        setResultsText('');
        dismissLiveCelebrationApi(circleId).catch(() => {});
      } else if (wheelId) {
        setCombinedWinnersModal((prev) => {
          if (!prev) return null;
          const remaining = prev.filter((r) => !(r.wheelId === wheelId && r.winner === optionLabel));
          return remaining.length > 0 ? remaining : null;
        });
      }
    } catch (err: any) {
      Alert.alert(
        t.common.error,
        err?.response?.data?.message || err?.message || (getUiExt(locale).couldNotRemoveResult),
      );
    }
  };

  // 7b. Xử lý khi ấn nút "Xóa tất cả kết quả" trong tab Kết quả (chỉ xóa resultsHistory, giữ nguyên options)
  const handleClearLiveResults = async () => {
    if (!canEdit || isSpinning || resultLinesCount === 0) return;
    try {
      void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
      const updated = await clearLiveWheelResultsApi(circleId);
      if (updated) {
        setSession(updated);
        sessionResultsHistoryRef.current = updated.resultsHistory;
      }
      setResultsText('');
    } catch (err: any) {
      Alert.alert(
        t.common.error,
        err?.response?.data?.message || err?.message || (getUiExt(locale).couldNotRemoveResult),
      );
    }
  };

  // 7c. Gửi bảng kết quả vào nhóm chat và xóa danh sách hiện tại
  const handleShareResultsToChat = async () => {
    if (!canEdit || isSpinning || isSharingResults || resultLines.length === 0) return;
    try {
      setIsSharingResults(true);
      void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
      const turnOffset = session?.sentResultsCount || 0;
      await shareWheelResultsToChatApi(
        circleId,
        resultLines.map((line, idx) => ({
          wheelTitle: (t.luckyWheel.turnNumber || 'Lần {number}').replace(
            '{number}',
            String(turnOffset + idx + 1),
          ),
          winner: line,
        })),
      );
      sessionResultsHistoryRef.current = [];
      setResultsText('');
      setShareSuccess(true);
      setTimeout(() => setShareSuccess(false), 2500);
    } catch (err: any) {
      Alert.alert(
        t.common.error,
        err?.response?.data?.message || err?.message || t.common.error,
      );
    } finally {
      setIsSharingResults(false);
    }
  };

  // Đóng modal kết quả đồng bộ cho cả 2 bên (Mobile & Web)
  const handleDismissCombinedWinnersModal = () => {
    setCombinedWinnersModal(null);
    dismissLiveCelebrationApi(circleId).catch(() => {});
  };

  // 8. Thêm vòng quay (tối đa 4 vòng)
  const handleAddDefaultWheel = async () => {
    if (wheelsList.length >= 4 || isAddingWheel || !canEdit) return;
    try {
      setIsAddingWheel(true);
      const nextNumber = wheelsList.length + 1;
      const defaultTitle = t.luckyWheel.wheelNumber.replace('{number}', String(nextNumber));
      const sampleOptions = [
        { optionLabel: getUiExt(locale).option1 },
        { optionLabel: getUiExt(locale).option2 },
        { optionLabel: getUiExt(locale).option3 },
        { optionLabel: getUiExt(locale).option4 },
      ];

      await createWheelApi(circleId, {
        title: defaultTitle,
        options: sampleOptions,
        initialOptions: sampleOptions.map((o) => o.optionLabel),
        soundEnabled: true,
        confettiEnabled: true,
      });

      const updated = await getActiveLiveWheelApi(circleId);
      if (updated) setSession(updated);
    } catch (err: any) {
      Alert.alert(t.common.error, err?.message || (getUiExt(locale).couldNotAddWheel));
    } finally {
      setIsAddingWheel(false);
    }
  };

  // Xóa 1 vòng quay
  const handleDeleteWheel = async (wheelId: string) => {
    if (!canEdit || wheelsList.length <= 1) return;
    Alert.alert(t.luckyWheel.confirmDeleteTitle, t.luckyWheel.confirmDeleteDesc, [
      { text: t.luckyWheel.cancel, style: 'cancel' },
      {
        text: t.common.delete,
        style: 'destructive',
        onPress: async () => {
          try {
            await deleteWheelApi(circleId, wheelId);
            const updated = await getActiveLiveWheelApi(circleId);
            if (updated) setSession(updated);
          } catch (err: any) {
            Alert.alert(t.common.error, err?.message || (getUiExt(locale).couldNotDeleteWheel));
          }
        },
      },
    ]);
  };

  // 9. Đổi cài đặt: Bật/Tắt "Cho phép sửa"
  const handleToggleAllowEdit = async () => {
    if (!isHost || isUpdatingSettings) return;
    try {
      setIsUpdatingSettings(true);
      const nextVal = !allowMembersToEdit;
      const updated = await updateLiveWheelSettingsApi(circleId, { allowMembersToEdit: nextVal });
      if (updated) {
        setSession(updated);
      }
      void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    } catch (err: any) {
      Alert.alert(
        t.common.error,
        err?.response?.data?.message || err?.message || (getUiExt(locale).couldNotUpdatePermission),
      );
    } finally {
      setIsUpdatingSettings(false);
    }
  };

  // 10. Đổi cài đặt: Bật/Tắt âm thanh
  const handleToggleSound = () => {
    setSoundEnabled((prev) => !prev);
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
  };

  // 11. Đóng phòng quay hoàn toàn (Host xác nhận)
  const handleCloseStageConfirm = () => {
    const hasResults = resultsText.trim().length > 0;
    Alert.alert(
      getUiExt(locale).closeStage2,
      hasResults
        ? (getUiExt(locale).areYouSureYouWant7)
        : (getUiExt(locale).areYouSureYouWant8),
      [
        { text: t.common.cancel, style: 'cancel' },
        {
          text: getUiExt(locale).close2,
          style: 'destructive',
          onPress: async () => {
            try {
              if (session) {
                setDismissedSessionId(session.id);
              }
              const lines = resultsText
                .split('\n')
                .map((l) => l.trim())
                .filter((l) => l.length > 0);
              const turnOffset = session?.sentResultsCount || 0;
              const formattedResults =
                lines.length > 0
                  ? lines.map((line, idx) => {
                      const sep = line.indexOf(': ');
                      return sep > 0
                        ? { wheelTitle: line.slice(0, sep).trim(), winner: line.slice(sep + 2).trim() }
                        : {
                            wheelTitle: (t.luckyWheel.turnNumber || 'Lần {number}').replace(
                              '{number}',
                              String(turnOffset + idx + 1),
                            ),
                            winner: line,
                          };
                    })
                  : undefined;

              setIsVisible(false);
              setSession(null);
              setResultsText('');
              setCombinedWinnersModal(null);
              await closeLiveWheelStageApi(circleId, formattedResults);
            } catch (err: any) {
              Alert.alert(t.common.error, err?.message || (getUiExt(locale).couldNotCloseStage));
            }
          },
        },
      ],
    );
  };

  // Chuyển chủ phòng cho người khác và rời phòng
  const handleTransferHostAndLeave = async () => {
    const otherParticipants = (session?.participants || []).filter(
      (p) => p.userId !== user?.id,
    );

    if (otherParticipants.length === 0) {
      Alert.alert(
        getUiExt(locale).noOtherParticipants,
        getUiExt(locale).thereAreNoOtherParticipants,
        [
          { text: getUiExt(locale).cancel, style: 'cancel' },
          {
            text: getUiExt(locale).closeStage,
            style: 'destructive',
            onPress: handleCloseStageConfirm,
          },
        ],
      );
      return;
    }

    const nextHost = otherParticipants[0]!;
    try {
      await updateLiveWheelSettingsApi(circleId, { newHostUserId: nextHost.userId });
      await leaveLiveWheelStageApi(circleId);
      if (session) {
        setDismissedSessionId(session.id);
      }
      setIsVisible(false);
      setSession(null);
      Alert.alert(
        t.common.notice,
        locale === 'vi'
          ? `Đã chuyển quyền chủ phòng cho ${nextHost.displayName} và rời phòng.`
          : `Transferred host to ${nextHost.displayName} and left stage.`,
      );
    } catch (err: any) {
      Alert.alert(t.common.error, err?.message || (getUiExt(locale).couldNotTransferHost));
    }
  };

  // Nút Mũi tên Rời phòng (Arrow / Back button)
  const handleArrowLeaveStage = () => {
    if (isHost) {
      Alert.alert(
        getUiExt(locale).leaveStage,
        getUiExt(locale).doYouWantToClose2,
        [
          {
            text: getUiExt(locale).cancel,
            style: 'cancel',
          },
          {
            text: getUiExt(locale).closeStage,
            style: 'destructive',
            onPress: handleCloseStageConfirm,
          },
          {
            text: getUiExt(locale).transferHost,
            onPress: handleTransferHostAndLeave,
          },
        ],
      );
    } else {
      Alert.alert(
        getUiExt(locale).leaveStage,
        getUiExt(locale).areYouSureYouWant9,
        [
          { text: t.common.cancel, style: 'cancel' },
          {
            text: getUiExt(locale).leave,
            style: 'destructive',
            onPress: async () => {
              try {
                if (session) {
                  setDismissedSessionId(session.id);
                }
                setIsVisible(false);
                setSession(null);
                await leaveLiveWheelStageApi(circleId);
              } catch {}
            },
          },
        ],
      );
    }
  };

  const handleLeaveStage = () => {
    handleArrowLeaveStage();
  };

  // 12. Lưu sửa đổi cho tab lựa chọn của vòng
  const handleSaveWheelOptions = async (wheelId: string) => {
    if (!canEdit) return;
    const text = wheelEditingState[wheelId] || '';
    const title = wheelTitleEditingState[wheelId];
    const lines = text
      .split('\n')
      .map((l) => l.trim())
      .filter((l) => l.length > 0);

    if (lines.length < 2) {
      Alert.alert(t.common.notice, t.luckyWheel.minOptionsWarning);
      return;
    }

    try {
      await updateWheelApi(circleId, wheelId, {
        title: title || undefined,
        options: lines.map((l, idx) => ({
          optionLabel: l,
          color: PASTEL_WHEEL_COLORS[idx % PASTEL_WHEEL_COLORS.length]!,
        })),
      });
      const updated = await getActiveLiveWheelApi(circleId);
      if (updated) setSession(updated);
      Alert.alert(t.common.notice, getUiExt(locale).optionsSaved);
    } catch (err: any) {
      Alert.alert(t.common.error, err?.message || (getUiExt(locale).couldNotSaveOptions));
    }
  };

  const handleShuffleWheel = (wheelId: string) => {
    if (!canEdit || isSpinning) return;
    const text = wheelEditingState[wheelId] || '';
    const arr = text.split('\n').filter((l) => l.trim().length > 0);
    if (arr.length < 2) return;
    for (let i = arr.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [arr[i], arr[j]] = [arr[j]!, arr[i]!];
    }
    setWheelEditingState((prev) => ({ ...prev, [wheelId]: arr.join('\n') }));
  };

  const handleSortAZWheel = (wheelId: string) => {
    if (!canEdit || isSpinning) return;
    const text = wheelEditingState[wheelId] || '';
    const arr = text.split('\n').filter((l) => l.trim().length > 0);
    if (arr.length < 2) return;
    const sorted = [...arr].sort((a, b) =>
      a.localeCompare(b, 'vi', { numeric: true, sensitivity: 'base' }),
    );
    setWheelEditingState((prev) => ({ ...prev, [wheelId]: sorted.join('\n') }));
  };

  const handleSaveAsInitial = async (wheelId: string) => {
    if (!canEdit || isSpinning) return;
    const text = wheelEditingState[wheelId] || '';
    const lines = text
      .split('\n')
      .map((l) => l.trim())
      .filter((l) => l.length > 0);

    if (lines.length < 2) {
      Alert.alert(t.common.notice, t.luckyWheel.minOptionsWarning);
      return;
    }

    try {
      await updateWheelApi(circleId, wheelId, {
        initialOptions: lines,
        options: lines.map((l, idx) => ({
          optionLabel: l,
          color: PASTEL_WHEEL_COLORS[idx % PASTEL_WHEEL_COLORS.length]!,
        })),
      });
      setSession((prev) => {
        if (!prev || !prev.wheels) return prev;
        return {
          ...prev,
          wheels: prev.wheels.map((w) =>
            w.wheelId === wheelId ? { ...w, initialOptions: lines } : w
          ),
        };
      });
      setSaveInitialFeedback((prev) => ({ ...prev, [wheelId]: true }));
      setTimeout(() => {
        setSaveInitialFeedback((prev) => ({ ...prev, [wheelId]: false }));
      }, 2000);
      const updated = await getActiveLiveWheelApi(circleId);
      if (updated) setSession(updated);
      Alert.alert(t.common.notice, t.luckyWheel.saveAsInitialSuccess);
    } catch (err: any) {
      Alert.alert(t.common.error, err?.message || (getUiExt(locale).couldNotSaveOptions));
    }
  };

  const handleResetWheel = async (wheelId: string) => {
    if (!canEdit || isSpinning) return;
    const target = wheelsList.find((w) => w.wheelId === wheelId);
    if (!target) return;
    const initialList =
      Array.isArray((target as any).initialOptions) && (target as any).initialOptions.length > 0
        ? (target as any).initialOptions
        : target.options.map((o) => o.optionLabel);
    setWheelEditingState((prev) => ({ ...prev, [wheelId]: initialList.join('\n') }));
    try {
      await updateWheelApi(circleId, wheelId, {
        options: initialList.map((l: string, idx: number) => ({
          optionLabel: l,
          color: PASTEL_WHEEL_COLORS[idx % PASTEL_WHEEL_COLORS.length]!,
        })),
      });
      const updated = await getActiveLiveWheelApi(circleId);
      if (updated) setSession(updated);
    } catch (err: any) {
      Alert.alert(t.common.error, err?.message || (getUiExt(locale).couldNotSaveOptions));
    }
  };

  const handleDeleteAllWheels = () => {
    if (isSpinning || wheelsList.length === 0 || !canEdit) return;
    Alert.alert(t.luckyWheel.deleteAllWheels, t.luckyWheel.confirmDeleteAllWheels, [
      { text: t.luckyWheel.cancel || t.common.cancel, style: 'cancel' },
      {
        text: t.common.delete || t.common.confirm,
        style: 'destructive',
        onPress: async () => {
          try {
            const defaultTitle = t.luckyWheel.wheelNumber.replace('{number}', '1');
            const res: any = await deleteAllWheelsApi(circleId, defaultTitle);
            const updated = await getActiveLiveWheelApi(circleId);
            if (updated) setSession(updated);
            if (res?.defaultWheel?.id) {
              setActiveWheelId(res.defaultWheel.id);
              setActiveTab(res.defaultWheel.id);
            }
          } catch (err: any) {
            Alert.alert(t.common.error, err?.message || (getUiExt(locale).couldNotDeleteWheels));
          }
        },
      },
    ]);
  };

  const handleSortResults = () => {
    if (!canEdit || resultLines.length < 2) return;
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    const isSortedAZ = resultLines.every(
      (line, idx, arr) => idx === 0 || line.localeCompare(arr[idx - 1]!, 'vi') >= 0,
    );
    const sorted = isSortedAZ
      ? [...resultLines].reverse()
      : [...resultLines].sort((a, b) => a.localeCompare(b, 'vi'));
    setResultsText(sorted.join('\n'));
  };

  // Helper render 1 small wheel item (dùng cho 2-wheel, 3-wheel, 4-wheel)
  const renderSmallWheelItem = (wheel: LiveWheelItem, discSize: number, idx: number) => {
    const tabKey = wheel.wheelId || String(idx);
    const isSelected = activeTab === tabKey;
    const rotateInterpolate = rotateInterpolates[idx] || rot0Interpolate;
    const isThisWheelSpinning = Boolean(spinningWheelIds[wheel.wheelId]);
    const isThisWheelSubmitting = Boolean(submittingWheelIds[wheel.wheelId]);

    return (
      <View key={wheel.wheelId || `wheel-${idx}`} style={styles.smallWheelItemWrapper}>
        <TouchableOpacity
          activeOpacity={0.8}
          onPress={() => {
            setActiveWheelId(wheel.wheelId);
            setActiveTab(tabKey);
          }}
          style={[styles.mobileWheelTitleBadge, isSelected && styles.mobileWheelTitleBadgeActive]}
        >
          <Compass
            size={12}
            color={isSelected ? MOBILE_PALETTE.white : isDark ? colors.primary : MOBILE_PALETTE.accent}
          />
          <Text
            style={[styles.mobileWheelTitleText, isSelected && styles.mobileWheelTitleTextActive]}
            numberOfLines={1}
            ellipsizeMode="tail"
          >
            {wheel.wheelTitle || (locale === 'vi' ? `Vòng ${idx + 1}` : `Wheel ${idx + 1}`)}
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          activeOpacity={0.9}
          disabled={!canEdit || isThisWheelSpinning || isThisWheelSubmitting}
          onPress={() => handleSpinSingleWheel(wheel.wheelId)}
          style={[styles.cleanSmallWheelCard, isThisWheelSpinning && { opacity: 0.9 }]}
        >
          <View style={{ width: discSize, height: discSize, position: 'relative' }}>
            <Animated.View
              style={{
                width: discSize,
                height: discSize,
                transform: [{ rotate: rotateInterpolate }],
              }}
            >
              <Svg width={discSize} height={discSize}>
                {renderWheelSvg(wheel.options, discSize)}
                <Circle
                  cx={discSize / 2}
                  cy={discSize / 2}
                  r={12}
                  fill={isDark ? colors.elevated : MOBILE_PALETTE.white}
                  stroke={colors.primary}
                  strokeWidth={2}
                />
                <Circle cx={discSize / 2} cy={discSize / 2} r={4} fill={colors.primary} />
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

  if (!isVisible) return null;

  if (!session) {
    return (
      <Modal visible={isVisible} animationType="fade" transparent onRequestClose={handleLeaveStage}>
        <View style={styles.loadingBackdrop}>
          <View
            style={[
              styles.loadingBox,
              {
                backgroundColor: isDark ? colors.elevated : MOBILE_PALETTE.white,
                borderColor: colors.hairline,
              },
            ]}
          >
            <ActivityIndicator size="large" color={colors.primary} />
            <Text style={{ marginTop: 12, color: colors.text, fontWeight: '600' }}>
              {getUiExt(locale).connectingToWheel}
            </Text>
          </View>
        </View>
      </Modal>
    );
  }

  const participants = session.participants || [];

  // Wheel đang được chọn hiển thị trong Tabbed Board
  const activeWheel =
    wheelsList.find((w) => w.wheelId === activeTab) ||
    wheelsList.find((w) => w.wheelId === activeWheelId) ||
    wheelsList[0] ||
    null;

  const activeWheelOptionsText = activeWheel
    ? wheelEditingState[activeWheel.wheelId] !== undefined
      ? wheelEditingState[activeWheel.wheelId]!
      : activeWheel.options.map((o) => o.optionLabel).join('\n')
    : '';

  const activeWheelParsed = activeWheelOptionsText
    .split('\n')
    .map((l) => l.trim())
    .filter((l) => l.length > 0);

  return (
    <Modal
      visible={isVisible}
      animationType="slide"
      transparent={false}
      onRequestClose={handleLeaveStage}
    >
      <MobileOverlayHost isModal>
      <View style={styles.container}>
        {/* ============================================================== */}
        {/* FLOATING HEADER BAR: ICON-ONLY FLOATING PILL BUTTONS           */}
        {/* ============================================================== */}
        <View style={[styles.floatingHeaderArea, { top: floatingToolbarTop }]} pointerEvents="box-none">
          {/* Left: Nút Mũi Tên Rời Phòng (icon only) */}
          <View style={styles.headerLeftGroup} pointerEvents="box-none">
            <TouchableOpacity
              activeOpacity={0.7}
              hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
              onPress={handleArrowLeaveStage}
              style={styles.floatingPillIconBtn}
              accessibilityLabel={getUiExt(locale).leaveStage}
            >
              <ArrowLeft size={16} color={colors.text} />
            </TouchableOpacity>
          </View>

          {/* Right: Results, Viewers, Add Wheel (Host), Spin All, More (Host), Close (Host) */}
          <View style={styles.floatingRightActions}>
            {/* Nút Kết Quả Nhanh (Icon only) */}
            <TouchableOpacity
              style={[
                styles.floatingPillIconBtn,
                activeTab === 'results' && styles.floatingPillIconBtnActiveResults,
              ]}
              onPress={() => {
                setActiveTab((prev) =>
                  prev === 'results' ? activeWheelId || wheelsList[0]?.wheelId || 'wheel' : 'results',
                );
              }}
              activeOpacity={0.8}
              accessibilityLabel={t.luckyWheel.resultsTab}
            >
              <Trophy size={16} color={activeTab === 'results' ? colors.onPrimary : colors.primary} />
            </TouchableOpacity>

            {/* Nút Người Xem Nhanh (Icon only) */}
            <TouchableOpacity
              style={[
                styles.floatingPillIconBtn,
                activeTab === 'participants' && styles.floatingPillIconBtnActivePrimary,
              ]}
              onPress={() => {
                setActiveTab((prev) =>
                  prev === 'participants'
                    ? activeWheelId || wheelsList[0]?.wheelId || 'wheel'
                    : 'participants',
                );
              }}
              activeOpacity={0.8}
              accessibilityLabel={getUiExt(locale).viewers}
            >
              <Users
                size={16}
                color={activeTab === 'participants' ? MOBILE_PALETTE.white : colors.primary}
              />
            </TouchableOpacity>

            {/* Nút Thêm Vòng Quay (Icon only - khi có quyền) */}
            {canEdit && (
              <TouchableOpacity
                style={[
                  styles.floatingPillIconBtn,
                  (wheelsList.length >= 4 || isSpinning) && { opacity: 0.4 },
                ]}
                disabled={wheelsList.length >= 4 || isSpinning || isAddingWheel}
                onPress={handleAddDefaultWheel}
                activeOpacity={0.8}
                accessibilityLabel={t.luckyWheel.addWheel}
              >
                <Plus size={16} color={isDark ? colors.primary : MOBILE_PALETTE.accent} />
              </TouchableOpacity>
            )}

            {/* Nút Quay Tất Cả (Primary Pill Button ICON ONLY, ĐỔI CHỖ LÊN TRƯỚC NÚT 3 CHẤM) */}
            {wheelsList.length > 0 && canEdit && (
              <TouchableOpacity
                style={[
                  styles.floatingPillPrimaryIconBtn,
                  (isSpinning || isSubmittingSpinAll) && { opacity: 0.5 },
                ]}
                disabled={isSpinning || isSubmittingSpinAll}
                onPress={handleSpinClick}
                activeOpacity={0.8}
                accessibilityLabel={t.luckyWheel.spinAll}
              >
                <RotateCw size={16} color={MOBILE_PALETTE.white} />
              </TouchableOpacity>
            )}

            {/* Nút 3 Chấm Cài Đặt (CHỈ CHỦ PHÒNG MỚI CÓ - ĐỔI CHỖ RA SAU NÚT QUAY) */}
            {isHost && (
              <TouchableOpacity
                style={styles.floatingPillIconBtn}
                onPress={() => setIsMoreMenuVisible(true)}
                activeOpacity={0.8}
                accessibilityLabel={getUiExt(locale).stageSettings2}
              >
                <MoreHorizontal size={16} color={colors.text} />
              </TouchableOpacity>
            )}

            {/* Nút Đóng phòng (Dấu X) (CHỈ CHỦ PHÒNG MỚI CÓ) */}
            {isHost && (
              <TouchableOpacity
                style={styles.floatingPillIconBtn}
                onPress={handleCloseStageConfirm}
                activeOpacity={0.8}
                accessibilityLabel={getUiExt(locale).closeStage2}
              >
                <X size={16} color={MOBILE_PALETTE.danger} />
              </TouchableOpacity>
            )}
          </View>
        </View>

        {/* ============================================================== */}
        {/* NỘI DUNG CUỘN DUY NHẤT: SÂN KHẤU VÒNG QUAY & CÁI BẢNG THIẾT LẬP */}
        {/* ============================================================== */}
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
          {/* SÂN KHẤU VÒNG QUAY (VISUAL ARENA) - Y HỆT MOBILEWHEELVIEW.TSX */}
          <View style={styles.arenaContainer}>
            <View style={styles.arenaStage}>
              {/* 1 VÒNG: Vòng to chính giữa */}
              {wheelsList.length === 1 && (
                <View style={styles.singleWheelWrapper}>
                  <TouchableOpacity
                    activeOpacity={0.8}
                    onPress={() => {
                      setActiveWheelId(wheelsList[0]!.wheelId);
                      setActiveTab(wheelsList[0]!.wheelId);
                    }}
                    style={[
                      styles.mobileWheelTitleBadge,
                      activeTab === wheelsList[0]!.wheelId && styles.mobileWheelTitleBadgeActive,
                    ]}
                  >
                    <Compass
                      size={13}
                      color={
                        activeTab === wheelsList[0]!.wheelId
                          ? MOBILE_PALETTE.white
                          : isDark
                          ? colors.primary
                          : MOBILE_PALETTE.accent
                      }
                    />
                    <Text
                      style={[
                        styles.mobileWheelTitleText,
                        activeTab === wheelsList[0]!.wheelId && styles.mobileWheelTitleTextActive,
                      ]}
                      numberOfLines={1}
                      ellipsizeMode="tail"
                    >
                      {wheelsList[0]!.wheelTitle}
                    </Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    activeOpacity={0.9}
                    disabled={
                      !canEdit ||
                      Boolean(spinningWheelIds[wheelsList[0]!.wheelId]) ||
                      Boolean(submittingWheelIds[wheelsList[0]!.wheelId])
                    }
                    onPress={() => handleSpinSingleWheel(wheelsList[0]!.wheelId)}
                    style={styles.cleanWheelCard}
                  >
                    <View style={{ width: singleDiscSize, height: singleDiscSize, position: 'relative' }}>
                      <Animated.View
                        style={{
                          width: singleDiscSize,
                          height: singleDiscSize,
                          transform: [{ rotate: rot0Interpolate }],
                        }}
                      >
                        <Svg width={singleDiscSize} height={singleDiscSize}>
                          {renderWheelSvg(wheelsList[0]!.options, singleDiscSize)}
                          <Circle
                            cx={singleDiscSize / 2}
                            cy={singleDiscSize / 2}
                            r={16}
                            fill={isDark ? colors.elevated : MOBILE_PALETTE.white}
                            stroke={colors.primary}
                            strokeWidth={3}
                          />
                          <Circle cx={singleDiscSize / 2} cy={singleDiscSize / 2} r={6} fill={colors.primary} />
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
                          <Rect
                            x={19}
                            y={4}
                            width={9}
                            height={12}
                            rx={3}
                            fill={isDark ? colors.primaryDark : MOBILE_PALETTE.primaryDark}
                            stroke={isDark ? colors.elevated : MOBILE_PALETTE.white}
                            strokeWidth={1.5}
                          />
                          <Circle cx={23.5} cy={10} r={2.5} fill={isDark ? colors.elevated : MOBILE_PALETTE.white} />
                          <Circle cx={23.5} cy={10} r={1.2} fill={colors.primary} />
                        </Svg>
                      </View>
                    </View>
                  </TouchableOpacity>
                </View>
              )}

              {/* 2 VÒNG: Hàng trên 2 vòng đặt cạnh nhau */}
              {wheelsList.length === 2 && (
                <View style={styles.rowTwoWheels}>
                  {wheelsList.map((wheel, idx) => renderSmallWheelItem(wheel, multiDiscSize, idx))}
                </View>
              )}

              {/* 3 VÒNG: Hàng trên 2 vòng, hàng dưới 1 vòng */}
              {wheelsList.length === 3 && (
                <View style={styles.gridThreeWheels}>
                  <View style={styles.rowTwoWheels}>
                    {wheelsList.slice(0, 2).map((wheel, idx) => renderSmallWheelItem(wheel, multiDiscSize, idx))}
                  </View>
                  {wheelsList[2] && (
                    <View style={{ alignItems: 'center', marginTop: 10 }}>
                      {renderSmallWheelItem(wheelsList[2], multiDiscSize, 2)}
                    </View>
                  )}
                </View>
              )}

              {/* 4 VÒNG: CHÍNH XÁC 2 HÀNG (MỖI HÀNG 2 VÒNG) */}
              {wheelsList.length === 4 && (
                <View style={styles.gridFourWheelsContainer}>
                  <View style={styles.rowTwoWheels}>
                    {wheelsList.slice(0, 2).map((wheel, idx) => renderSmallWheelItem(wheel, fourDiscSize, idx))}
                  </View>
                  <View style={[styles.rowTwoWheels, { marginTop: 12 }]}>
                    {wheelsList.slice(2, 4).map((wheel, idx) => renderSmallWheelItem(wheel, fourDiscSize, idx + 2))}
                  </View>
                </View>
              )}
            </View>

            {/* Nút Quay trung tâm to rõ trên sân khấu (cho phép bấm quay đồng thời 2, 3 hoặc 4 vòng) */}
            {wheelsList.length > 0 && canEdit && (
              <View style={styles.arenaCenterSpinWrapper}>
                <TouchableOpacity
                  activeOpacity={0.85}
                  disabled={isSpinning || isSubmittingSpinAll}
                  onPress={handleSpinClick}
                  style={[
                    styles.arenaCenterSpinBtn,
                    { backgroundColor: colors.primary },
                    (isSpinning || isSubmittingSpinAll) && { opacity: 0.5 },
                  ]}
                >
                  <RotateCw size={18} color={MOBILE_PALETTE.white} />
                  <Text style={styles.arenaCenterSpinText}>
                    {wheelsList.length > 1
                      ? (t.luckyWheel.spinAll || (getUiExt(locale).spinAll))
                      : (getUiExt(locale).spinNow)}
                  </Text>
                </TouchableOpacity>
              </View>
            )}
          </View>

          {/* ============================================================== */}
          {/* "CÁI BẢNG" (TABBED OPTIONS BOARD BÊN DƯỚI) - Y HỆT TIỆN ÍCH     */}
          {/* ============================================================== */}
          <View style={styles.tabbedBoard}>
            {/* Horizontal Tabs: Tên từng vòng + [🏆 Kết quả] + [👥 Người xem] */}
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.tabsScroll}
            >
              {wheelsList.map((wheel, idx) => {
                const tabKey = wheel.wheelId || String(idx);
                const isSelected = activeTab === tabKey;
                return (
                  <TouchableOpacity
                    key={tabKey}
                    onPress={() => {
                      setActiveTab(tabKey);
                      setActiveWheelId(wheel.wheelId);
                    }}
                    style={[styles.tabPill, isSelected && styles.tabPillActive]}
                  >
                    <Text
                      style={[styles.tabPillText, isSelected && styles.tabPillTextActive]}
                      numberOfLines={1}
                      ellipsizeMode="tail"
                    >
                      {wheel.wheelTitle || (locale === 'en' ? `Wheel ${idx + 1}` : `Vòng ${idx + 1}`)}
                    </Text>
                  </TouchableOpacity>
                );
              })}

              {/* Tab Kết Quả */}
              <TouchableOpacity
                onPress={() => setActiveTab('results')}
                style={[
                  styles.tabPill,
                  styles.tabPillResults,
                  activeTab === 'results' && styles.tabPillActiveResults,
                ]}
              >
                <Trophy size={13} color={activeTab === 'results' ? colors.onPrimary : colors.primary} />
                <Text
                  style={[
                    styles.tabPillText,
                    activeTab === 'results' && styles.tabPillTextActive,
                  ]}
                  numberOfLines={1}
                  ellipsizeMode="tail"
                >
                  {t.luckyWheel.resultsTab}
                </Text>
                {resultLinesCount > 0 && (
                  <View
                    style={[
                      styles.tabBadge,
                      activeTab === 'results' && { backgroundColor: 'rgba(255,255,255,0.25)' },
                    ]}
                  >
                    <Text
                      style={[
                        styles.tabBadgeText,
                        activeTab === 'results' && { color: MOBILE_PALETTE.white },
                      ]}
                    >
                      {resultLinesCount}
                    </Text>
                  </View>
                )}
              </TouchableOpacity>

              {/* Tab Người xem */}
              <TouchableOpacity
                onPress={() => setActiveTab('participants')}
                style={[
                  styles.tabPill,
                  styles.tabPillResults,
                  activeTab === 'participants' && styles.tabPillActivePrimary,
                ]}
              >
                <Users
                  size={13}
                  color={activeTab === 'participants' ? MOBILE_PALETTE.white : colors.primary}
                />
                <Text
                  style={[
                    styles.tabPillText,
                    activeTab === 'participants' && styles.tabPillTextActive,
                  ]}
                  numberOfLines={1}
                  ellipsizeMode="tail"
                >
                  {getUiExt(locale).viewers}
                </Text>
                <View
                  style={[
                    styles.tabBadge,
                    activeTab === 'participants' && { backgroundColor: 'rgba(255,255,255,0.25)' },
                  ]}
                >
                  <Text
                    style={[
                      styles.tabBadgeText,
                      activeTab === 'participants' && { color: MOBILE_PALETTE.white },
                    ]}
                  >
                    {participants.length}
                  </Text>
                </View>
              </TouchableOpacity>
            </ScrollView>

            {/* TAB CONTENT: KẾT QUẢ (DẠNG TEXT CHỈ ĐỌC, GHI THEO LẦN) */}
            {activeTab === 'results' ? (
              <View style={styles.activeContentCard}>
                <View style={styles.resultsHeaderRow}>
                  <View style={styles.resultsHeaderLeft}>
                    <Trophy size={16} color={colors.primary} />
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

                {/* Action Buttons: Sort A-Z, Share Results to Chat, Clear Results (Icons only) */}
                <View style={styles.boardActionsRow}>
                  <TouchableOpacity
                    style={[
                      styles.boardActionBtnIconOnly,
                      (!canEdit || resultLinesCount < 2) && { opacity: 0.4 },
                    ]}
                    disabled={!canEdit || resultLinesCount < 2}
                    onPress={handleSortResults}
                    accessibilityLabel={t.luckyWheel.sortAZ}
                  >
                    <ArrowDownAZ size={18} color={colors.primary} />
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={[
                      styles.boardActionBtnIconOnly,
                      (resultLinesCount === 0 || !canEdit || isSpinning || isSharingResults) && { opacity: 0.4 },
                    ]}
                    disabled={resultLinesCount === 0 || !canEdit || isSpinning || isSharingResults}
                    onPress={handleShareResultsToChat}
                    accessibilityLabel={t.luckyWheel.shareResultsToChat}
                  >
                    {shareSuccess ? (
                      <Check size={18} color={MOBILE_PALETTE.accent} />
                    ) : (
                      <Share2 size={18} color={MOBILE_PALETTE.accent} />
                    )}
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={[
                      styles.boardActionBtnIconOnly,
                      (resultLinesCount === 0 || !canEdit || isSpinning) && { opacity: 0.4 },
                    ]}
                    disabled={resultLinesCount === 0 || !canEdit || isSpinning}
                    onPress={handleClearLiveResults}
                    accessibilityLabel={t.luckyWheel.clearResults}
                  >
                    <Trash2 size={18} color={MOBILE_PALETTE.danger} />
                  </TouchableOpacity>
                </View>

                {/* Hàng thiết lập: Xóa tất cả vòng (Căn phải, y hệt Web) */}
                <View style={[styles.togglesRow, { borderTopColor: colors.hairline, justifyContent: 'flex-end', paddingTop: 8 }]}>
                  <TouchableOpacity
                    style={[
                      styles.toggleItem,
                      (isSpinning || wheelsList.length === 0 || !canEdit) && { opacity: 0.4 },
                    ]}
                    onPress={handleDeleteAllWheels}
                    disabled={isSpinning || wheelsList.length === 0 || !canEdit}
                  >
                    <Trash2 size={15} color={MOBILE_PALETTE.danger} />
                    <Text style={[styles.toggleItemText, { color: MOBILE_PALETTE.danger, fontWeight: 'bold' }]}>
                      {t.luckyWheel.deleteAllWheels}
                    </Text>
                  </TouchableOpacity>
                </View>
              </View>
            ) : activeTab === 'participants' ? (
              /* TAB CONTENT: NGƯỜI XEM TRỰC TIẾP */
              <View style={styles.activeContentCard}>
                <View style={styles.resultsHeaderRow}>
                  <View style={styles.resultsHeaderLeft}>
                    <Users size={16} color={colors.primary} />
                    <Text style={styles.resultsHeaderTitle} numberOfLines={1}>
                      {getUiExt(locale).inStage}
                    </Text>
                    <Text style={styles.resultsHeaderCount}>({participants.length})</Text>
                  </View>
                  <View style={styles.liveIndicatorBadge}>
                    <View style={styles.liveGreenDot} />
                    <Text style={styles.liveIndicatorText}>
                      {getUiExt(locale).live}
                    </Text>
                  </View>
                </View>

                {/* Danh sách người xem dạng wrap như web */}
                <View
                  style={[
                    styles.participantsListScroll,
                    { flexWrap: 'wrap', flexDirection: 'row', gap: 8 },
                  ]}
                >
                  {participants.map((p) => (
                    <View
                      key={p.userId}
                      style={[
                        styles.participantCard,
                        {
                          backgroundColor: isDark ? colors.elevated : MOBILE_PALETTE.surfaceLight,
                          borderColor: colors.hairline,
                        },
                      ]}
                    >
                      <Avatar name={p.displayName} src={p.avatarUrl} size={22} />
                      <Text
                        style={[styles.participantDisplayName, { color: colors.text }]}
                        numberOfLines={1}
                      >
                        {p.displayName}
                      </Text>
                    </View>
                  ))}
                </View>
              </View>
            ) : (
              /* TAB CONTENT: ACTIVE WHEEL (OPTIONS & SETTINGS) */
              activeWheel && (
                <View style={styles.activeContentCard}>
                  {/* Title & Delete (Nếu có quyền sửa) */}
                  <View style={styles.activeTitleRow}>
                    <TextInput
                      style={styles.inlineTitleInput}
                      value={
                        wheelTitleEditingState[activeWheel.wheelId] !== undefined
                          ? wheelTitleEditingState[activeWheel.wheelId]
                          : activeWheel.wheelTitle
                      }
                      maxLength={50}
                      editable={canEdit && !isSpinning}
                      onChangeText={(val) => {
                        setWheelTitleEditingState((prev) => ({
                          ...prev,
                          [activeWheel.wheelId]: val,
                        }));
                      }}
                      onFocus={() => {
                        setTimeout(() => {
                          scrollViewRef.current?.scrollToEnd({ animated: true });
                        }, 200);
                      }}
                      placeholder={t.luckyWheel.wheelNamePlaceholder}
                      placeholderTextColor={isDark ? MOBILE_PALETTE.textGray : MOBILE_PALETTE.textGrayLight}
                    />
                    {wheelsList.length > 1 && canEdit && (
                      <TouchableOpacity
                        onPress={() => handleDeleteWheel(activeWheel.wheelId)}
                        disabled={isSpinning}
                        style={[styles.delWheelBtn, isSpinning && { opacity: 0.3 }]}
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
                      {t.luckyWheel.optionsCount.replace('{count}', String(activeWheelParsed.length))}
                    </Text>
                  </View>

                  {!canEdit && (
                    <Text style={{ fontSize: 12, color: colors.subtle, marginBottom: 6 }}>
                      {getUiExt(locale).hostOnly}
                    </Text>
                  )}

                  {/* Textarea */}
                  <TextInput
                    style={[styles.boardTextarea, (!canEdit || isSpinning) && { opacity: 0.55 }]}
                    multiline
                    editable={canEdit && !isSpinning}
                    value={activeWheelOptionsText}
                    onChangeText={(txt) =>
                      setWheelEditingState((prev) => ({
                        ...prev,
                        [activeWheel.wheelId]: txt,
                      }))
                    }
                    onFocus={() => {
                      setTimeout(() => {
                        scrollViewRef.current?.scrollToEnd({ animated: true });
                      }, 200);
                    }}
                    placeholder={t.luckyWheel.optionsPlaceholder}
                    placeholderTextColor={isDark ? MOBILE_PALETTE.textGray : MOBILE_PALETTE.textGrayLight}
                  />

                  {/* Action Buttons: Shuffle, Sort A-Z, BookmarkCheck, RotateCcw (Icons only, y hệt Web) */}
                  <View style={styles.boardActionsRow}>
                    <TouchableOpacity
                      style={[styles.boardActionBtnIconOnly, (isSpinning || !canEdit) && { opacity: 0.4 }]}
                      disabled={isSpinning || !canEdit}
                      onPress={() => handleShuffleWheel(activeWheel.wheelId)}
                      accessibilityLabel={t.luckyWheel.shuffleOptions}
                    >
                      <Shuffle size={18} color={isDark ? colors.primary : MOBILE_PALETTE.accent} />
                    </TouchableOpacity>

                    <TouchableOpacity
                      style={[styles.boardActionBtnIconOnly, (isSpinning || !canEdit) && { opacity: 0.4 }]}
                      disabled={isSpinning || !canEdit}
                      onPress={() => handleSortAZWheel(activeWheel.wheelId)}
                      accessibilityLabel={t.luckyWheel.sortAZ}
                    >
                      <ArrowDownAZ size={18} color={colors.primary} />
                    </TouchableOpacity>

                    <TouchableOpacity
                      style={[
                        styles.boardActionBtnIconOnly,
                        (isSpinning || !canEdit) && { opacity: 0.4 },
                        saveInitialFeedback[activeWheel.wheelId] && {
                          backgroundColor: `${colors.primary}20`,
                          borderColor: colors.primary,
                        },
                      ]}
                      disabled={isSpinning || !canEdit}
                      onPress={() => handleSaveAsInitial(activeWheel.wheelId)}
                      accessibilityLabel={t.luckyWheel.saveAsInitial}
                    >
                      <BookmarkCheck
                        size={18}
                        color={
                          saveInitialFeedback[activeWheel.wheelId]
                            ? colors.primary
                            : isDark
                            ? colors.primary
                            : MOBILE_PALETTE.accent
                        }
                      />
                    </TouchableOpacity>

                    <TouchableOpacity
                      style={[styles.boardActionBtnIconOnly, (isSpinning || !canEdit) && { opacity: 0.4 }]}
                      disabled={isSpinning || !canEdit}
                      onPress={() => handleResetWheel(activeWheel.wheelId)}
                      accessibilityLabel={t.luckyWheel.resetOptions}
                    >
                      <RotateCcw size={18} color={colors.primary} />
                    </TouchableOpacity>
                  </View>

                  {/* Hàng thiết lập: Xóa tất cả vòng (Căn phải, y hệt Web) */}
                  <View style={[styles.togglesRow, { borderTopColor: colors.hairline, justifyContent: 'flex-end', paddingTop: 8 }]}>
                    <TouchableOpacity
                      style={[
                        styles.toggleItem,
                        (isSpinning || wheelsList.length === 0 || !canEdit) && { opacity: 0.4 },
                      ]}
                      onPress={handleDeleteAllWheels}
                      disabled={isSpinning || wheelsList.length === 0 || !canEdit}
                    >
                      <Trash2 size={15} color={MOBILE_PALETTE.danger} />
                      <Text style={[styles.toggleItemText, { color: MOBILE_PALETTE.danger, fontWeight: 'bold' }]}>
                        {t.luckyWheel.deleteAllWheels}
                      </Text>
                    </TouchableOpacity>
                  </View>
                </View>
              )
            )}
          </View>
        </ScrollView>

        {/* ============================================================== */}
        {/* COMBINED RESULTS MODAL - CELEBRATION WINNER SHOWCASE           */}
        {/* ============================================================== */}
        <Modal
          visible={!!combinedWinnersModal && combinedWinnersModal.length > 0}
          transparent
          animationType="fade"
          onRequestClose={handleDismissCombinedWinnersModal}
        >
          <View style={styles.modalBackdrop}>
            <TouchableOpacity
              style={StyleSheet.absoluteFill}
              activeOpacity={1}
              onPress={handleDismissCombinedWinnersModal}
            />
              <View style={styles.modalBox}>
                {/* Nút X đóng ở góc trên bên phải */}
                <TouchableOpacity
                  style={styles.modalCloseBtn}
                  onPress={handleDismissCombinedWinnersModal}
                  hitSlop={{ top: 10, right: 10, bottom: 10, left: 10 }}
                  accessibilityLabel={t.luckyWheel.close}
                >
                  <X size={18} color={isDark ? colors.subtle : MOBILE_PALETTE.textSubtle} />
                </TouchableOpacity>

                {/* Clean Trophy Icon */}
                <View style={styles.trophyWrapper}>
                  <View style={styles.trophyIconBox}>
                    <Trophy size={26} color={colors.primary} />
                  </View>
                </View>

                {/* Title */}
                <Text style={styles.celebrationTitle}>
                  {t.luckyWheel.winnerTitle}
                </Text>

                {/* Single Winner Layout */}
                {combinedWinnersModal?.length === 1 && (
                  <>
                    <View style={styles.singleWinnerCard}>
                      <View style={styles.winnerBadgePill}>
                        <Compass size={11} color={colors.primary} />
                        <Text style={styles.singleWinnerWheelTitle} numberOfLines={1}>
                          {combinedWinnersModal[0]!.wheelTitle}
                        </Text>
                      </View>
                      <Text style={styles.singleWinnerName} numberOfLines={2}>
                        {combinedWinnersModal[0]!.winner}
                      </Text>
                      <View style={styles.sparkleRow}>
                        <Text style={styles.sparkleSubtext}>{t.luckyWheel.luckyChoiceBadge}</Text>
                      </View>
                    </View>

                    <View style={styles.modalButtonsCol}>
                      <TouchableOpacity
                        style={styles.primaryModalBtn}
                        onPress={handleDismissCombinedWinnersModal}
                        activeOpacity={0.8}
                      >
                        <Text style={styles.primaryModalBtnText}>{t.luckyWheel.close}</Text>
                      </TouchableOpacity>
                      {canEdit && (
                        <TouchableOpacity
                          style={styles.secondaryRemoveBtn}
                          onPress={() =>
                            handleRemoveLiveResult(
                              combinedWinnersModal[0]!.wheelId,
                              combinedWinnersModal[0]!.winner,
                            )
                          }
                          activeOpacity={0.8}
                        >
                          <Trash2 size={14} color={isDark ? MOBILE_PALETTE.dangerSoft : MOBILE_PALETTE.dangerRose} />
                          <Text style={styles.secondaryRemoveBtnText}>{t.luckyWheel.removeResult}</Text>
                        </TouchableOpacity>
                      )}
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
                          {canEdit && (
                            <TouchableOpacity
                              style={styles.multiWinnerRemoveIconBtn}
                              onPress={() => handleRemoveLiveResult(r.wheelId, r.winner)}
                              hitSlop={{ top: 8, right: 8, bottom: 8, left: 8 }}
                              accessibilityLabel={t.luckyWheel.removeResult}
                            >
                              <Trash2 size={16} color={isDark ? MOBILE_PALETTE.dangerSoft : MOBILE_PALETTE.dangerRose} />
                            </TouchableOpacity>
                          )}
                        </View>
                      ))}
                    </ScrollView>

                    <View style={styles.modalButtonsCol}>
                      <TouchableOpacity
                        style={styles.primaryModalBtn}
                        onPress={handleDismissCombinedWinnersModal}
                        activeOpacity={0.8}
                      >
                        <Text style={styles.primaryModalBtnText}>{t.luckyWheel.close}</Text>
                      </TouchableOpacity>
                      {canEdit && (
                        <TouchableOpacity
                          style={styles.secondaryRemoveBtn}
                          onPress={() => handleRemoveLiveResult(undefined, undefined, true)}
                          activeOpacity={0.8}
                        >
                          <Trash2 size={14} color={isDark ? MOBILE_PALETTE.dangerSoft : MOBILE_PALETTE.dangerRose} />
                          <Text style={styles.secondaryRemoveBtnText}>
                            {t.luckyWheel.removeAllResults}
                          </Text>
                        </TouchableOpacity>
                      )}
                    </View>
                  </>
                )}
              </View>
          </View>
        </Modal>

        {/* ============================================================== */}
        {/* MODAL / POPOVER MENU 3 CHẤM (ÂM THANH & QUYỀN SỬA)             */}
        {/* ============================================================== */}
        <Modal
          visible={isMoreMenuVisible}
          transparent
          animationType="fade"
          onRequestClose={() => setIsMoreMenuVisible(false)}
        >
          <TouchableOpacity
            style={styles.moreMenuBackdrop}
            activeOpacity={1}
            onPress={() => setIsMoreMenuVisible(false)}
          >
            <View
              style={[
                styles.moreMenuCard,
                {
                  backgroundColor: isDark ? colors.elevated : MOBILE_PALETTE.white,
                  borderColor: colors.hairline,
                },
              ]}
            >
              {/* Header Menu */}
              <View style={[styles.moreMenuHeader, { borderBottomColor: colors.hairline }]}>
                <Text style={[styles.moreMenuHeaderTitle, { color: colors.text }]}>
                  {getUiExt(locale).stageSettings2}
                </Text>
                <TouchableOpacity
                  onPress={() => setIsMoreMenuVisible(false)}
                  hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                >
                  <X size={18} color={colors.subtle} />
                </TouchableOpacity>
              </View>

              {/* 1. ÂM THANH */}
              <TouchableOpacity
                style={styles.moreMenuItemRow}
                onPress={handleToggleSound}
                activeOpacity={0.7}
              >
                <View style={styles.moreMenuItemLeft}>
                  <View
                    style={[
                      styles.moreMenuItemIconBox,
                      {
                        backgroundColor: soundEnabled
                          ? `${colors.primary}18`
                          : isDark
                          ? colors.surface
                          : MOBILE_PALETTE.surfaceSubtle,
                      },
                    ]}
                  >
                    {soundEnabled ? (
                      <Volume2 size={16} color={colors.primary} />
                    ) : (
                      <VolumeX size={16} color={colors.subtle} />
                    )}
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={[styles.moreMenuItemLabel, { color: colors.text }]}>
                      {t.luckyWheel.soundSetting}
                    </Text>
                    <Text style={[styles.moreMenuItemSub, { color: colors.subtle }]}>
                      {soundEnabled
                        ? getUiExt(locale).soundEnabled
                        : getUiExt(locale).muted}
                    </Text>
                  </View>
                </View>

                {/* Switch Toggle */}
                <View
                  style={[
                    styles.switchTrack,
                    {
                      backgroundColor: soundEnabled
                        ? colors.primary
                        : isDark
                        ? colors.surface
                        : MOBILE_PALETTE.token_CBD5E1,
                    },
                  ]}
                >
                  <View
                    style={[
                      styles.switchThumb,
                      soundEnabled && styles.switchThumbActive,
                    ]}
                  />
                </View>
              </TouchableOpacity>

              <View style={[styles.moreMenuDivider, { backgroundColor: colors.hairline }]} />

              {/* 2. QUYỀN CHỈNH SỬA */}
              {isHost ? (
                <TouchableOpacity
                  style={styles.moreMenuItemRow}
                  disabled={isUpdatingSettings}
                  onPress={handleToggleAllowEdit}
                  activeOpacity={0.7}
                >
                  <View style={styles.moreMenuItemLeft}>
                    <View
                      style={[
                        styles.moreMenuItemIconBox,
                        {
                          backgroundColor: allowMembersToEdit
                            ? 'rgba(16, 185, 129, 0.15)'
                            : 'rgba(133, 77, 14, 0.15)',
                        },
                      ]}
                    >
                      {allowMembersToEdit ? (
                        <LockOpen size={16} color={MOBILE_PALETTE.primary} />
                      ) : (
                        <Lock size={16} color={MOBILE_PALETTE.warningDark} />
                      )}
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={[styles.moreMenuItemLabel, { color: colors.text }]}>
                        {t.luckyWheel.allowEdit || (getUiExt(locale).allowEdit)}
                      </Text>
                      <Text style={[styles.moreMenuItemSub, { color: colors.subtle }]}>
                        {allowMembersToEdit
                          ? getUiExt(locale).allMembersCanEdit
                          : getUiExt(locale).hostOnly}
                      </Text>
                    </View>
                  </View>

                  {/* Switch Toggle */}
                  <View
                    style={[
                      styles.switchTrack,
                      {
                        backgroundColor: allowMembersToEdit
                          ? MOBILE_PALETTE.primary
                          : isDark
                          ? colors.surface
                          : MOBILE_PALETTE.token_CBD5E1,
                      },
                    ]}
                  >
                    <View
                      style={[
                        styles.switchThumb,
                        allowMembersToEdit && styles.switchThumbActive,
                      ]}
                    />
                  </View>
                </TouchableOpacity>
              ) : (
                <View style={styles.moreMenuItemRow}>
                  <View style={styles.moreMenuItemLeft}>
                    <View
                      style={[
                        styles.moreMenuItemIconBox,
                        {
                          backgroundColor: allowMembersToEdit
                            ? 'rgba(16, 185, 129, 0.15)'
                            : isDark
                            ? colors.surface
                            : MOBILE_PALETTE.surfaceSubtle,
                        },
                      ]}
                    >
                      {allowMembersToEdit ? (
                        <LockOpen size={16} color={MOBILE_PALETTE.primary} />
                      ) : (
                        <Lock size={16} color={colors.subtle} />
                      )}
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={[styles.moreMenuItemLabel, { color: colors.text }]}>
                        {t.luckyWheel.allowEdit || (getUiExt(locale).editPermission)}
                      </Text>
                      <Text style={[styles.moreMenuItemSub, { color: colors.subtle }]}>
                        {allowMembersToEdit
                          ? getUiExt(locale).canEditContent
                          : getUiExt(locale).viewOnlyMode}
                      </Text>
                    </View>
                  </View>

                  <View
                    style={[
                      styles.viewOnlyBadgePill,
                      {
                        backgroundColor: allowMembersToEdit
                          ? 'rgba(16, 185, 129, 0.15)'
                          : isDark
                          ? colors.surface
                          : MOBILE_PALETTE.surfaceSubtle,
                      },
                    ]}
                  >
                    <Text
                      style={[
                        styles.viewOnlyBadgePillText,
                        { color: allowMembersToEdit ? MOBILE_PALETTE.primary : colors.subtle },
                      ]}
                    >
                      {allowMembersToEdit
                        ? getUiExt(locale).canEdit
                        : getUiExt(locale).viewOnly}
                    </Text>
                  </View>
                </View>
              )}
            </View>
          </TouchableOpacity>
        </Modal>
      </View>
      </MobileOverlayHost>
    </Modal>
  );
};

function createStyles(colors: any, isDark: boolean) {
  return StyleSheet.create({
    container: {
      flex: 1,
      backgroundColor: colors.canvas,
      position: 'relative',
    },
    loadingBackdrop: {
      flex: 1,
      backgroundColor: 'rgba(0, 0, 0, 0.65)',
      justifyContent: 'center',
      alignItems: 'center',
      padding: 20,
    },
    loadingBox: {
      padding: 24,
      borderRadius: 24,
      alignItems: 'center',
      justifyContent: 'center',
      width: 220,
      borderWidth: 1,
    },
    floatingHeaderArea: {
      position: 'absolute',
      left: 16,
      right: 16,
      zIndex: 25,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
    },
    headerLeftGroup: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
      flex: 1,
      marginRight: 8,
    },
    headerTitleLabelText: {
      fontSize: 16,
      fontWeight: '700',
      color: colors.text,
      flexShrink: 1,
    },
    floatingRightActions: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
    },
    floatingPillIconBtn: {
      width: 36,
      height: 36,
      borderRadius: 18,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: isDark ? colors.elevated : 'rgba(255, 255, 255, 0.94)',
      borderWidth: 1,
      borderColor: colors.hairline,
      shadowColor: '#000',
      shadowOpacity: isDark ? 0.3 : 0.08,
      shadowOffset: { width: 0, height: 2 },
      shadowRadius: 5,
      elevation: 3,
    },
    floatingPillIconBtnActiveResults: {
      backgroundColor: colors.primary,
      borderColor: colors.primary,
    },
    floatingPillIconBtnActivePrimary: {
      backgroundColor: colors.primary,
      borderColor: colors.primary,
    },
    floatingPillPrimaryIconBtn: {
      width: 36,
      height: 36,
      borderRadius: 18,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: colors.primary,
      shadowColor: colors.primary,
      shadowOpacity: 0.25,
      shadowOffset: { width: 0, height: 2 },
      shadowRadius: 5,
      elevation: 3,
    },
    floatingPillSpinAllBtn: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 6,
      paddingHorizontal: 12,
      height: 36,
      borderRadius: 18,
      backgroundColor: colors.primary,
      shadowColor: colors.primary,
      shadowOpacity: 0.25,
      shadowOffset: { width: 0, height: 2 },
      shadowRadius: 5,
      elevation: 3,
    },
    floatingPillSpinAllText: {
      color: MOBILE_PALETTE.white,
      fontSize: 12,
      fontWeight: 'bold',
    },
    arenaCenterSpinWrapper: {
      alignItems: 'center',
      justifyContent: 'center',
      marginTop: 18,
      marginBottom: 6,
      width: '100%',
    },
    arenaCenterSpinBtn: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 8,
      paddingHorizontal: 26,
      height: 46,
      borderRadius: 23,
      shadowColor: '#000',
      shadowOffset: { width: 0, height: 3 },
      shadowOpacity: 0.2,
      shadowRadius: 6,
      elevation: 4,
    },
    arenaCenterSpinText: {
      color: MOBILE_PALETTE.white,
      fontSize: 14.5,
      fontWeight: 'bold',
    },
    scrollContainer: {
      flex: 1,
    },
    scrollContent: {
      paddingHorizontal: 16,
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
      width: '100%',
    },
    singleWheelWrapper: {
      alignItems: 'center',
      paddingVertical: 8,
    },
    mobileWheelTitleBadge: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 5,
      paddingHorizontal: 10,
      paddingVertical: 4,
      borderRadius: 12,
      backgroundColor: isDark ? colors.elevated : MOBILE_PALETTE.surfaceSubtle,
      borderWidth: 1,
      borderColor: colors.hairline,
      marginBottom: 8,
      maxWidth: 160,
    },
    mobileWheelTitleBadgeActive: {
      backgroundColor: colors.primary,
      borderColor: colors.primary,
    },
    mobileWheelTitleText: {
      fontSize: 11,
      fontWeight: '700',
      color: colors.text,
    },
    mobileWheelTitleTextActive: {
      color: MOBILE_PALETTE.white,
    },
    cleanWheelCard: {
      alignItems: 'center',
      paddingVertical: 6,
      paddingHorizontal: 20,
    },
    cleanSmallWheelCard: {
      alignItems: 'center',
      paddingVertical: 6,
      paddingHorizontal: 4,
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
    tabbedBoard: {
      backgroundColor: isDark ? colors.surface : MOBILE_PALETTE.white,
      borderRadius: 16,
      borderWidth: 1,
      borderColor: colors.hairline,
      padding: 12,
    },
    tabsScroll: {
      flexDirection: 'row',
      gap: 6,
    },
    tabPill: {
      width: 88,
      height: 32,
      alignItems: 'center',
      justifyContent: 'center',
      borderRadius: 10,
      backgroundColor: isDark ? colors.elevated : MOBILE_PALETTE.surfaceSubtle,
    },
    tabPillActive: {
      backgroundColor: colors.primary,
    },
    tabPillResults: {
      width: 'auto',
      minWidth: 88,
      height: 32,
      paddingHorizontal: 10,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 4,
    },
    tabPillActiveResults: {
      backgroundColor: colors.primary,
    },
    tabPillActivePrimary: {
      backgroundColor: colors.primary,
    },
    tabBadge: {
      marginLeft: 4,
      paddingHorizontal: 6,
      paddingVertical: 1,
      borderRadius: 8,
      backgroundColor: `${colors.primary}20`,
    },
    tabBadgeText: {
      fontSize: 10,
      fontWeight: '700',
      color: colors.primary,
    },
    tabPillText: {
      fontSize: 11,
      fontWeight: '600',
      color: colors.subtle,
    },
    tabPillTextActive: {
      color: colors.onPrimary,
      fontWeight: '700',
    },
    activeContentCard: {
      marginTop: 10,
      minHeight: 280,
    },
    activeTitleRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: 8,
      marginBottom: 8,
    },
    inlineTitleInput: {
      flex: 1,
      height: 38,
      borderWidth: 1,
      borderColor: colors.hairline,
      borderRadius: 10,
      paddingHorizontal: 10,
      fontSize: 13,
      fontWeight: '700',
      color: colors.text,
      backgroundColor: isDark ? colors.elevated : MOBILE_PALETTE.token_F9FAFB,
    },
    delWheelBtn: {
      width: 38,
      height: 38,
      alignItems: 'center',
      justifyContent: 'center',
      borderRadius: 10,
      borderWidth: 1,
      borderColor: colors.hairline,
      backgroundColor: isDark ? colors.elevated : MOBILE_PALETTE.dangerWash,
    },
    counterRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      marginBottom: 6,
    },
    counterLabel: {
      fontSize: 12,
      fontWeight: '600',
      color: colors.text,
    },
    counterValue: {
      fontSize: 11,
      color: colors.subtle,
    },
    boardTextarea: {
      height: 130,
      minHeight: 130,
      maxHeight: 130,
      borderWidth: 1,
      borderColor: colors.hairline,
      borderRadius: 12,
      padding: 10,
      fontSize: 13,
      lineHeight: 19,
      color: colors.text,
      backgroundColor: isDark ? colors.elevated : MOBILE_PALETTE.token_F9FAFB,
      textAlignVertical: 'top',
      marginBottom: 8,
    },
    boardActionsRow: {
      flexDirection: 'row',
      gap: 8,
      marginBottom: 10,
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
    togglesRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      paddingTop: 8,
      borderTopWidth: 1,
      borderTopColor: colors.hairline,
    },
    toggleItem: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
      paddingVertical: 4,
    },
    toggleItemText: {
      fontSize: 11.5,
      fontWeight: '600',
      color: colors.text,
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
    resultsHintText: {
      fontSize: 10.5,
      color: colors.subtle,
      marginTop: 4,
      fontStyle: 'italic',
    },
    liveIndicatorBadge: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 4,
    },
    liveGreenDot: {
      width: 6,
      height: 6,
      borderRadius: 3,
      backgroundColor: MOBILE_PALETTE.primary,
    },
    liveIndicatorText: {
      fontSize: 10,
      fontWeight: 'bold',
      color: MOBILE_PALETTE.primary,
    },
    participantsListScroll: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
      paddingVertical: 4,
    },
    participantCard: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
      paddingHorizontal: 8,
      paddingVertical: 5,
      borderRadius: 12,
      borderWidth: 1,
    },
    participantDisplayName: {
      fontSize: 11,
      fontWeight: '600',
      maxWidth: 80,
    },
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
      backgroundColor: `${colors.primary}18`,
      alignItems: 'center',
      justifyContent: 'center',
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
      backgroundColor: `${colors.primary}18`,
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
    modalBackdrop: {
      flex: 1,
      backgroundColor: 'rgba(0, 0, 0, 0.65)',
      justifyContent: 'center',
      alignItems: 'center',
      padding: 24,
    },
    modalBox: {
      width: '100%',
      maxWidth: 340,
      backgroundColor: isDark ? colors.elevated : MOBILE_PALETTE.white,
      borderRadius: 24,
      padding: 20,
      alignItems: 'center',
      position: 'relative',
      shadowColor: '#000',
      shadowOffset: { width: 0, height: 6 },
      shadowOpacity: 0.25,
      shadowRadius: 16,
      elevation: 10,
    },
    modalCloseBtn: {
      position: 'absolute',
      top: 14,
      right: 14,
      padding: 4,
      zIndex: 10,
    },
    singleWinnerCard: {
      width: '100%',
      alignItems: 'center',
      paddingVertical: 14,
      paddingHorizontal: 16,
      borderRadius: 18,
      backgroundColor: colors.canvas,
      borderWidth: 1,
      borderColor: colors.hairline,
      marginBottom: 16,
    },
    singleWinnerWheelTitle: {
      fontSize: 11,
      fontWeight: '700',
      color: colors.primary,
    },
    singleWinnerName: {
      fontSize: 20,
      fontWeight: '900',
      color: colors.text,
      textAlign: 'center',
    },
    modalButtonsCol: {
      width: '100%',
      gap: 8,
    },
    primaryModalBtn: {
      width: '100%',
      paddingVertical: 12,
      borderRadius: 999,
      backgroundColor: colors.primary,
      alignItems: 'center',
      justifyContent: 'center',
    },
    primaryModalBtnText: {
      fontSize: 14,
      fontWeight: '700',
      color: colors.onPrimary,
    },
    secondaryRemoveBtn: {
      width: '100%',
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 6,
      paddingVertical: 10,
      borderRadius: 14,
      backgroundColor: isDark ? 'rgba(185, 28, 28, 0.15)' : MOBILE_PALETTE.dangerBorder,
    },
    secondaryRemoveBtnText: {
      fontSize: 12.5,
      fontWeight: '700',
      color: isDark ? MOBILE_PALETTE.dangerSoft : MOBILE_PALETTE.dangerRose,
    },
    multiWinnersScroll: {
      width: '100%',
      maxHeight: 320,
      marginBottom: 14,
    },
    multiWinnerRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      paddingVertical: 10,
      paddingHorizontal: 12,
      borderRadius: 12,
      backgroundColor: colors.canvas,
      borderWidth: 1,
      borderColor: colors.hairline,
      marginBottom: 6,
    },
    multiWinnerWheelTitle: {
      fontSize: 11,
      fontWeight: '600',
      color: colors.primary,
    },
    multiWinnerName: {
      fontSize: 14,
      fontWeight: '800',
      color: colors.text,
    },
    multiWinnerRemoveIconBtn: {
      padding: 6,
    },
    moreMenuBackdrop: {
      flex: 1,
      backgroundColor: 'rgba(0, 0, 0, 0.45)',
      justifyContent: 'center',
      alignItems: 'center',
      padding: 20,
    },
    moreMenuCard: {
      width: '100%',
      maxWidth: 320,
      borderRadius: 22,
      borderWidth: 1,
      padding: 16,
      shadowColor: '#000',
      shadowOffset: { width: 0, height: 6 },
      shadowOpacity: 0.25,
      shadowRadius: 14,
      elevation: 8,
    },
    moreMenuHeader: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      paddingBottom: 10,
      borderBottomWidth: 1,
    },
    moreMenuHeaderTitle: {
      fontSize: 13.5,
      fontWeight: 'bold',
    },
    moreMenuItemRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      paddingVertical: 11,
    },
    moreMenuItemLeft: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 10,
      flex: 1,
      paddingRight: 8,
    },
    moreMenuItemIconBox: {
      width: 32,
      height: 32,
      borderRadius: 10,
      alignItems: 'center',
      justifyContent: 'center',
    },
    moreMenuItemLabel: {
      fontSize: 12.5,
      fontWeight: '600',
    },
    moreMenuItemSub: {
      fontSize: 10,
      marginTop: 1,
    },
    moreMenuDivider: {
      height: 1,
      marginVertical: 2,
    },
    switchTrack: {
      width: 38,
      height: 22,
      borderRadius: 11,
      padding: 2,
      justifyContent: 'center',
    },
    switchThumb: {
      width: 18,
      height: 18,
      borderRadius: 9,
      backgroundColor: MOBILE_PALETTE.white,
      shadowColor: '#000',
      shadowOffset: { width: 0, height: 1 },
      shadowOpacity: 0.2,
      shadowRadius: 2,
      elevation: 2,
    },
    switchThumbActive: {
      transform: [{ translateX: 16 }],
    },
    viewOnlyBadgePill: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 3,
      paddingHorizontal: 8,
      paddingVertical: 4,
      borderRadius: 8,
    },
    viewOnlyBadgePillText: {
      fontSize: 11,
      fontWeight: 'bold',
    },
  });
}
