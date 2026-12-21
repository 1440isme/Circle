import { useEventCallback } from '@/hooks/use-event-callback';
import { useEffectEvent } from 'react';
import { MobileReportDialog } from '../moderation/MobileReportDialog';
import React, { useState, useRef, useEffect, useMemo, useCallback } from 'react';
import {
  View,
  StyleSheet,
  TouchableOpacity,
  Pressable,
  ActivityIndicator,
  Platform,
  Image as RNImage,
  useWindowDimensions,
  FlatList,
  Modal,
  ScrollView,
  NativeSyntheticEvent,
  NativeScrollEvent,
  Animated,
  Easing,
  PanResponder,
  Keyboard,
} from 'react-native';
import { Avatar } from '../ui/Avatar';
import { Text, TextInput } from '../ui/UserTypography';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Reanimated, {
  runOnJS,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
} from 'react-native-reanimated';
import { usePagerLock } from '../../contexts/PagerLockContext';
import Svg, { Circle } from 'react-native-svg';
import { BlurView } from 'expo-blur';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Constants, { ExecutionEnvironment } from 'expo-constants';
import * as Haptics from 'expo-haptics';
import {
  triggerMediumHaptic,
  triggerSelectionHaptic,
  triggerSendHaptic,
} from '../../services/sound.service';
import { CameraView, CameraType, useCameraPermissions } from 'expo-camera';
import * as Location from 'expo-location';
import { File, Paths } from 'expo-file-system';
import { downloadAsync, EncodingType, readAsStringAsync } from 'expo-file-system/legacy';
import * as MediaLibrary from 'expo-media-library/legacy';
import { captureRef } from 'react-native-view-shot';

import {
  Flag,
  Camera,
  RefreshCw,
  Zap,
  ZapOff,
  Send,
  Image as ImageIcon,
  ChevronDown,
  X,
  History,
  Calendar,
  LayoutGrid,
  RotateCcw,
  MessageCircle,
  MoreHorizontal,
  Download,
  Users,
  Check,
  Layers,
  Maximize2,
  Trash2,
  Heart,
  Smile,
} from 'lucide-react-native';
import { useThemeStore } from '../../stores/theme.store';
import { useQueryClient, type InfiniteData } from '@tanstack/react-query';
import { getMobileSocket } from '../../services/socket';
import type { CircleEntity, MomentEntity } from '@circle/types';
import { getGlassTheme } from '../../constants/glass-theme';
import { useLanguageStore } from '../../stores/language.store';
import { getMobilePillNavigationClearance, MobilePillNavigation } from '../common/MobilePillNavigation';
import { useAuthStore } from '../../stores/auth.store';
import {
  useCircleMomentsQuery,
  useCircleMembersQuery,
  useReactMomentMutation,
  useCreateMomentMutation,
  useMyMomentsQuery,
  useRetryMomentProcessingMutation,
  useDeleteMomentMutation,
  useReplyMomentMutation,
} from '../../hooks/use-circle-queries';
import { getItem, setItem } from '../../services/storage';
import { uploadMobileMedia, type MomentUploadBreakdown } from '../../services/storage-upload.service';
import { resolveMobileMediaUrl } from '../../services/api';
import { Emoji } from '../ui/Emoji';
import { FullEmojiPickerModal } from '../ui/FullEmojiPickerModal';
import { MobileReactionListModal } from '../ui/MobileReactionListModal';
import { MobileConfirmModal } from '../ui/MobileConfirmModal';
import { Button } from '../common/Button';
import { MobileEmptyState } from '../common/MobileEmptyState';
import { MobileNoticeBanner } from '../common/MobileNoticeBanner';
import { captureDualMoment, composeDualMoment, createDualImageReadiness, createPendingDualStep, getMomentSaveResult } from './dual-moment-operations';
import { MomentHistoryView, type MomentImageSelection, type MomentSaveResult } from './MomentHistoryView';
import { SquareMomentPhoto, useSquareMomentPhotos } from './useSquareMomentPhotos';
import { buildMomentCaption, MOMENT_KEYS, PROMINENT_QUICK_EMOJIS, isMomentVideoUrl, updateMomentReaction, type MomentPage, parseMomentPhotoParts } from '@circle/shared';
import { SHUTTER_RING_SIZE, styles } from './moments.styles';
import { useMomentGridTransition, type MomentArtworkFrame, type MomentViewMode } from './useMomentGridTransition';
import { MomentVideoPlayer } from './MomentVideoPlayer';


import { MOBILE_PALETTE } from '../../constants/theme';

class DualMomentExportError extends Error {}

const AnimatedCircle = Animated.createAnimatedComponent(Circle);
const PROGRESS_STROKE_WIDTH = 3;
const PROGRESS_RADIUS = (SHUTTER_RING_SIZE - PROGRESS_STROKE_WIDTH) / 2;
const PROGRESS_CIRCUMFERENCE = 2 * Math.PI * PROGRESS_RADIUS;

const isExpoGo =
  Constants.executionEnvironment === ExecutionEnvironment.StoreClient ||
  (Constants as any).appOwnership === 'expo';

// Safe dynamic resolution for native MultiCam module (only active on Development Build)
const fallbackDualCameraReadyHook = () => ({
  isReady: false,
  error: null as string | null,
  onFrontCameraReady: () => {},
  onBackCameraReady: () => {},
  onFrontMountError: () => {},
  onBackMountError: () => {},
  reset: () => {},
});

let DualCameraFrontView: any = null;
let DualCameraBackView: any = null;
let takeDualPictureAsync: any = null;
let checkDualCameraHardwareSupportedAsync: (() => Promise<boolean>) | null = null;
let useSafeDualCameraReady: () => {
  isReady: boolean;
  error: string | null;
  onFrontCameraReady: () => void;
  onBackCameraReady: () => void;
  onFrontMountError: (e: unknown) => void;
  onBackMountError: (e: unknown) => void;
  reset: () => void;
} = fallbackDualCameraReadyHook;

if (!isExpoGo) {
  try {
    const dualCam = require('expo-dual-camera');
    DualCameraFrontView = dualCam?.DualCameraFrontView;
    DualCameraBackView = dualCam?.DualCameraBackView;
    takeDualPictureAsync = dualCam?.takePictureAsync;
    checkDualCameraHardwareSupportedAsync = dualCam?.isSupported;
    if (typeof dualCam?.useIsDualCameraReady === 'function') {
      useSafeDualCameraReady = dualCam.useIsDualCameraReady;
    }
  } catch {
    // Native module 'ExpoDualCamera' not present in this client
  }
}

const hasNativeDualCam = !isExpoGo && Boolean(DualCameraFrontView) && Boolean(DualCameraBackView);

export function resolveAuthorDisplayName(authorId?: string | null, authorObj?: any, membersList: any[] = []): string {
  if (authorId && Array.isArray(membersList) && membersList.length > 0) {
    const memberMatch = membersList.find(
      (m: any) => m.userId === authorId || m.id === authorId || m.user?.id === authorId
    );
    if (memberMatch?.nickname && memberMatch.nickname.trim().length > 0) {
      return memberMatch.nickname.trim();
    }
  }
  return (
    authorObj?.nickname ||
    authorObj?.profile?.displayName ||
    authorObj?.user?.profile?.displayName ||
    authorObj?.email?.split('@')[0] ||
    authorObj?.user?.email?.split('@')[0] ||
    (useLanguageStore.getState().t?.moments?.defaultAuthorName || '')
  );
}

export function getPipCornerStyle(cornerIndex: number = 0, margin: number = 5) {
  switch (cornerIndex % 4) {
    case 0:
      return { top: margin, left: margin };
    case 1:
      return { top: margin, right: margin };
    case 2:
      return { bottom: margin + 16, right: margin };
    case 3:
      return { bottom: margin + 16, left: margin };
    default:
      return { top: margin, right: margin };
  }
}

function getTransitionPipFrame(frame: MomentArtworkFrame, mode: MomentViewMode, corner: number): MomentArtworkFrame {
  const grid = mode === 'grid';
  const width = grid ? frame.width * 0.32 : 92;
  const height = grid ? frame.height * 0.32 : 92;
  const margin = grid ? 5 : 14;
  const right = corner === 1 || corner === 2;
  const bottom = corner === 2 || corner === 3;
  return {
    x: frame.x + (right ? Math.max(margin, frame.width - width - margin) : margin),
    y: frame.y + (bottom ? Math.max(margin, frame.height - height - margin - (grid ? 16 : 0)) : margin),
    width,
    height,
  };
}

function getArtworkTransform(progress: Animated.Value, from: MomentArtworkFrame, to: MomentArtworkFrame) {
  const translateX = to.x - from.x + (to.width - from.width) / 2;
  const translateY = to.y - from.y + (to.height - from.height) / 2;
  return [
    { translateX: progress.interpolate({ inputRange: [0, 1], outputRange: [0, translateX] }) },
    { translateY: progress.interpolate({ inputRange: [0, 1], outputRange: [0, translateY] }) },
    { scaleX: progress.interpolate({ inputRange: [0, 1], outputRange: [1, to.width / from.width] }) },
    { scaleY: progress.interpolate({ inputRange: [0, 1], outputRange: [1, to.height / from.height] }) },
  ];
}

export function getCompositePipPosition(cornerIdx: number = 1) {
  const margin = 14;
  switch (cornerIdx % 4) {
    case 0:
      return { top: margin, left: margin };
    case 1:
      return { top: margin, right: margin };
    case 2:
      return { bottom: margin, right: margin };
    case 3:
      return { bottom: margin, left: margin };
    default:
      return { top: margin, right: margin };
  }
}

export function getCompositeBrandingPosition(cornerIdx: number = 1) {
  return cornerIdx % 4 === 0 ? { top: 12, right: 12 } : { top: 12, left: 12 };
}

export function parseMomentPhotos(rawUrl?: string | null): { mainUrl: string; pipUrl: string | null; cornerIndex: number } {
  const { mainPart, pipPart, cornerIndex } = parseMomentPhotoParts(rawUrl);
  return {
    mainUrl: resolveMobileMediaUrl(mainPart),
    pipUrl: pipPart ? resolveMobileMediaUrl(pipPart) : null,
    cornerIndex,
  };
}

export function formatMomentRelativeTime(dateInput?: string | Date | null, locale: string = 'vi'): string {
  if (!dateInput) return '';
  const date = typeof dateInput === 'string' ? new Date(dateInput) : dateInput;
  if (Number.isNaN(date.getTime())) return '';

  const now = new Date();
  const diffMs = now.getTime() - date.getTime();
  const diffSec = Math.floor(diffMs / 1000);

  const tMoments = useLanguageStore.getState().t?.moments;

  // Vá»«a xong / just now
  if (diffSec < 60 && diffSec >= -10) {
    return tMoments?.justNow || '';
  }

  const diffMin = Math.floor(diffSec / 60);
  const diffHour = Math.floor(diffMin / 60);

  // CÃ¹ng ngÃ y hÃ´m nay
  const isSameDay = date.toDateString() === now.toDateString();

  if (isSameDay) {
    if (diffMin < 60) {
      return (tMoments?.minutesAgoShort || '{m}m').replace('{m}', String(Math.max(1, diffMin)));
    }
    return (tMoments?.hoursAgoShort || '{h}h').replace('{h}', String(diffHour));
  }

  // KhÃ¡c ngÃ y hÃ´m nay: format theo locale há»‡ thá»‘ng
  const dateLocale = locale === 'vi' ? 'vi-VN' : 'en-US';
  const isSameYear = date.toDateString() === now.toDateString() ? true : date.getFullYear() === now.getFullYear();
  if (isSameYear) {
    return date.toLocaleDateString(dateLocale, { month: 'short', day: 'numeric' });
  }
  return date.toLocaleDateString(dateLocale, { month: 'short', day: 'numeric', year: 'numeric' });
}

export interface MomentFeedPipViewProps {
  pipUrl: string;
  initialCornerIndex: number;
  momentSize: number;
  primaryColor: string;
  onDragStart?: () => void;
  onDragEnd?: () => void;
  onSwap: () => void;
  onCornerChange?: (newCornerIndex: number) => void;
  onImageLoad?: () => void;
}

export const MomentFeedPipView: React.FC<MomentFeedPipViewProps> = React.memo(({
  pipUrl,
  initialCornerIndex,
  momentSize,
  primaryColor,
  onDragStart,
  onDragEnd,
  onSwap,
  onCornerChange,
  onImageLoad,
}) => {
  const PIP_SIZE = 92;
  const margin = 14;

  const [actualSize, setActualSize] = useState(momentSize);
  const actualSizeRef = useRef(momentSize);
  actualSizeRef.current = actualSize;

  const getCornerCoords = (idx: number, size = actualSizeRef.current) => {
    const maxOffset = Math.max(size - PIP_SIZE - margin, margin);
    switch (idx % 4) {
      case 0:
        return { x: margin, y: margin }; // Top-Left
      case 1:
        return { x: maxOffset, y: margin }; // Top-Right
      case 2:
        return { x: maxOffset, y: maxOffset }; // Bottom-Right
      case 3:
        return { x: margin, y: maxOffset }; // Bottom-Left
      default:
        return { x: margin, y: margin };
    }
  };

  const { setPagerLocked } = usePagerLock();
  const currentCornerRef = useRef(initialCornerIndex % 4);
  const startCoords = getCornerCoords(initialCornerIndex, momentSize);
  const translateX = useSharedValue(startCoords.x);
  const translateY = useSharedValue(startCoords.y);
  const startX = useSharedValue(startCoords.x);
  const startY = useSharedValue(startCoords.y);
  const pipScale = useSharedValue(1);
  const containerSizeSv = useSharedValue(momentSize);

  useEffect(() => {
    if (momentSize > 0 && Math.abs(momentSize - actualSizeRef.current) > 1) {
      setActualSize(momentSize);
      actualSizeRef.current = momentSize;
      containerSizeSv.value = momentSize;
      const target = getCornerCoords(currentCornerRef.current, momentSize);
      translateX.value = target.x;
      translateY.value = target.y;
    }
  }, [momentSize, containerSizeSv, translateX, translateY]);

  const handleTapSwap = useCallback(() => {
    triggerSelectionHaptic();
    onSwap();
  }, [onSwap]);

  const notifyDragStart = useCallback(() => {
    setPagerLocked('moment-pip-drag', true);
    onDragStart?.();
    triggerMediumHaptic();
  }, [onDragStart, setPagerLocked]);

  const notifyDragEnd = useCallback(
    (cornerIdx?: number) => {
      setPagerLocked('moment-pip-drag', false);
      onDragEnd?.();
      if (typeof cornerIdx === 'number') {
        currentCornerRef.current = cornerIdx;
        onCornerChange?.(cornerIdx);
        triggerSendHaptic();
      }
    },
    [onCornerChange, onDragEnd, setPagerLocked],
  );

  const pipGesture = useMemo(() => {
    const pan = Gesture.Pan()
      .minDistance(4)
      .onStart(() => {
        'worklet';
        startX.value = translateX.value;
        startY.value = translateY.value;
        pipScale.value = withSpring(1.06, { damping: 14, stiffness: 180 });
        runOnJS(notifyDragStart)();
      })
      .onUpdate((e) => {
        'worklet';
        const maxOffset = Math.max(containerSizeSv.value - PIP_SIZE - margin, margin);
        translateX.value = Math.max(margin, Math.min(startX.value + e.translationX, maxOffset));
        translateY.value = Math.max(margin, Math.min(startY.value + e.translationY, maxOffset));
      })
      .onEnd((e) => {
        'worklet';
        const maxOffset = Math.max(containerSizeSv.value - PIP_SIZE - margin, margin);
        const curX = translateX.value;
        const curY = translateY.value;
        const mid = (margin + maxOffset) / 2;

        let closestCorner = 0;
        if (e.velocityX > 400) {
          closestCorner = curY > mid ? 2 : 1;
        } else if (e.velocityX < -400) {
          closestCorner = curY > mid ? 3 : 0;
        } else if (e.velocityY > 400) {
          closestCorner = curX > mid ? 2 : 3;
        } else if (e.velocityY < -400) {
          closestCorner = curX > mid ? 1 : 0;
        } else {
          const isRight = curX > mid;
          const isBottom = curY > mid;
          closestCorner = isBottom ? (isRight ? 2 : 3) : isRight ? 1 : 0;
        }

        const targetX = closestCorner === 1 || closestCorner === 2 ? maxOffset : margin;
        const targetY = closestCorner === 2 || closestCorner === 3 ? maxOffset : margin;

        translateX.value = withSpring(targetX, { damping: 16, stiffness: 150 });
        translateY.value = withSpring(targetY, { damping: 16, stiffness: 150 });
        pipScale.value = withSpring(1, { damping: 14, stiffness: 160 });
        runOnJS(notifyDragEnd)(closestCorner);
      })
      .onFinalize((_, success) => {
        'worklet';
        if (!success) {
          pipScale.value = withSpring(1, { damping: 14, stiffness: 160 });
          runOnJS(notifyDragEnd)(undefined);
        }
      });

    const tap = Gesture.Tap()
      .maxDistance(8)
      .onEnd(() => {
        'worklet';
        runOnJS(handleTapSwap)();
      });

    return Gesture.Exclusive(pan, tap);
  }, [containerSizeSv, handleTapSwap, margin, notifyDragEnd, notifyDragStart, pipScale, startX, startY, translateX, translateY]);

  const pipAnimatedStyle = useAnimatedStyle(() => ({
    transform: [
      { translateX: translateX.value },
      { translateY: translateY.value },
      { scale: pipScale.value },
    ],
  }));

  return (
    <View
      style={[StyleSheet.absoluteFill, { zIndex: 10 }]}
      pointerEvents="box-none"
      onLayout={(e) => {
        const { width } = e.nativeEvent.layout;
        if (width > 0 && Math.abs(width - actualSizeRef.current) > 2) {
          setActualSize(width);
          actualSizeRef.current = width;
          containerSizeSv.value = width;
          const target = getCornerCoords(currentCornerRef.current, width);
          translateX.value = target.x;
          translateY.value = target.y;
        }
      }}
    >
      <GestureDetector gesture={pipGesture}>
        <Reanimated.View
          style={[
            styles.pipFloatingBox,
            {
              zIndex: 10,
              elevation: 6,
              borderColor: primaryColor,
            },
            pipAnimatedStyle,
          ]}
        >
          <RNImage source={{ uri: pipUrl, cache: 'force-cache' }} style={styles.pipFloatingImage} resizeMode="cover" fadeDuration={0} onLoad={onImageLoad} />
          <View style={[styles.pipSwapOverlay, { backgroundColor: 'rgba(0,0,0,0.65)' }]} pointerEvents="none">
            <RefreshCw size={9} color={MOBILE_PALETTE.white} />
            <Text style={styles.pipBadgeText}>{useLanguageStore.getState().t?.moments?.tapToSwitchPip || ''}</Text>
          </View>
        </Reanimated.View>
      </GestureDetector>
    </View>
  );
});
MomentFeedPipView.displayName = 'MomentFeedPipView';

interface MomentFeedCardItemProps {
  moment: any;
  windowWidth: number;
  listHeight: number;
  momentCardWidth: number;
  colors: any;
  locale: string;
  currentUserId?: string;
  members: any[];
  isSwapped: boolean;
  viewerPipCorner?: number;
  isReplyingThisMoment: boolean;
  keyboardShiftAnim: Animated.Value;
  chatReplyText: string;
  isPendingReply: boolean;
  onOpenActionMenu: (moment: any) => void;
  actionsLabel: string;
  hideArtwork: boolean;
  onArtworkReady: (id: string, part: 'main' | 'pip') => void;
  revealArtwork?: Animated.AnimatedInterpolation<number>;
  registerArtwork: (id: string, node: React.ElementRef<typeof View> | null) => void;
  onSetScrollEnabled: (enabled: boolean) => void;
  onCornerChange: (momentId: string, newCorner: number) => void;
  onSwap: (momentId: string) => void;
  onOpenChatReply: (momentId: string) => void;
  onReplyWithPhoto: (authorName: string) => void;
  onSendChatReply: (momentId: string) => void;
  onChangeChatReplyText: (text: string) => void;
  onCancelChatReply: () => void;
  onSelectReactors: (moment: any) => void;
  onReactMoment: (momentId: string, emoji: string) => void;
  onOpenReactionPicker?: (momentId: string) => void;
}

const MomentFeedCardItem: React.FC<MomentFeedCardItemProps> = React.memo(({
  moment: m,
  windowWidth,
  listHeight,
  momentCardWidth,
  colors,
  locale,
  currentUserId,
  members,
  isSwapped,
  viewerPipCorner,
  isReplyingThisMoment,
  keyboardShiftAnim,
  chatReplyText,
  isPendingReply,
  onOpenActionMenu,
  actionsLabel,
  hideArtwork,
  onArtworkReady,
  revealArtwork,
  registerArtwork,
  onSetScrollEnabled,
  onCornerChange,
  onSwap,
  onOpenChatReply,
  onReplyWithPhoto,
  onSendChatReply,
  onChangeChatReplyText,
  onCancelChatReply,
  onSelectReactors,
  onReactMoment,
  onOpenReactionPicker,
}) => {
  const authorName = resolveAuthorDisplayName(
    m.authorId || m.author?.id || m.userId || m.user?.id,
    m.author || m.user,
    members
  );
  const authorAvatar = m.author?.profile?.avatarUrl || m.user?.profile?.avatarUrl;
  const rawPhotoSrc = m.photoUrl || m.imageUrl;
  const { mainUrl, pipUrl, cornerIndex } = parseMomentPhotos(rawPhotoSrc);
  const displayMain = isSwapped ? (pipUrl || mainUrl) : mainUrl;
  const displayPip = isSwapped ? mainUrl : pipUrl;
  const formattedDate = formatMomentRelativeTime(m.createdAt, locale);
  const isAuthor = (m.authorId || m.author?.id || m.userId || m.user?.id) === currentUserId;

  const tMoments = useLanguageStore.getState().t?.moments;
  const tEmoji = useLanguageStore.getState().t?.emoji;

  return (
    <View style={[styles.pageContainer, styles.feedPageUnderFilter, { width: windowWidth, height: listHeight }]}>
      <Animated.View
        style={[
          styles.momentFeedCard,
          {
            width: momentCardWidth,
            backgroundColor: colors.surface,
            borderColor: isReplyingThisMoment ? colors.sage : colors.hairline,
            transform: [{ translateY: isReplyingThisMoment ? keyboardShiftAnim : 0 }],
          },
        ]}
      >
        {/* Card Top: Author Info */}
        <View style={styles.momentFeedHeader}>
          <View style={styles.momentFeedAuthor}>
            <Avatar name={authorName} src={authorAvatar} size={34} variant="user" />
            <View>
              <Text style={[styles.authorDisplayName, { color: colors.text }]}>
                {authorName}
              </Text>
              <Text style={[styles.momentTimeText, { color: colors.subtle }]}>
                {formattedDate}
              </Text>
            </View>
          </View>
          <TouchableOpacity
            accessibilityRole="button"
            accessibilityLabel={actionsLabel}
            onPress={() => onOpenActionMenu(m)}
            style={[styles.actionCloseBtn, { backgroundColor: colors.wash }]}
            hitSlop={8}
          >
            <MoreHorizontal size={18} color={colors.text} />
          </TouchableOpacity>
        </View>

        {/* 1:1 Rounded Square Photo / Video with In-photo Caption Overlay & Dual View PiP (Nháº¥n giá»¯ Ä‘á»ƒ má»Ÿ tÃ¹y chá»n) */}
        <TouchableOpacity
          activeOpacity={1}
          delayLongPress={220}
          onLongPress={() => onOpenActionMenu(m)}
          style={[styles.momentPhotoFrame, { backgroundColor: colors.wash, opacity: hideArtwork ? 0 : 1 }]}
        >
          <View
            ref={(node) => registerArtwork(m.id, node)}
            collapsable={false}
            pointerEvents="none"
            style={StyleSheet.absoluteFill}
          />
          <Animated.View style={[StyleSheet.absoluteFill, { opacity: revealArtwork ?? 1 }]}>
            {displayMain ? (
              m.mediaType === 'VIDEO' || displayMain.includes('.mp4') || displayMain.includes('.webm') ? (
                <MomentVideoPlayer uri={displayMain} style={styles.momentPhotoImage} surfaceType="textureView" />
              ) : (
                <RNImage
                  source={{ uri: displayMain, cache: 'force-cache' }}
                  style={styles.momentPhotoImage}
                  resizeMode="cover"
                  fadeDuration={0}
                  onLoad={() => onArtworkReady(m.id, 'main')}
                />
              )
            ) : (
              <View style={styles.noPhotoPlaceholder}>
                <ImageIcon size={36} color={colors.subtle} />
              </View>
            )}

            {/* Khung ná»•i Dual View PiP trong Feed: Khá»Ÿi táº¡o Ä‘Ãºng gÃ³c khi chá»¥p vÃ  há»— trá»£ ngÆ°á»i xem vuá»‘t 4 gÃ³c & cháº¡m Ä‘á»•i trÆ°á»›c/sau */}
            {displayPip && (
              <MomentFeedPipView
                key={`${m.id}-${isSwapped ? 'swapped' : 'normal'}`}
                pipUrl={displayPip}
                onImageLoad={() => onArtworkReady(m.id, 'pip')}
                initialCornerIndex={viewerPipCorner ?? cornerIndex}
                momentSize={momentCardWidth - 16}
                primaryColor={colors.primary}
                onDragStart={() => onSetScrollEnabled(false)}
                onDragEnd={() => onSetScrollEnabled(true)}
                onCornerChange={(newCorner) => onCornerChange(m.id, newCorner)}
                onSwap={() => onSwap(m.id)}
              />
            )}

            {/* ChÃº thÃ­ch cá»§a khoáº£nh kháº¯c (co theo Ä‘á»™ dÃ i chá»¯, tá»‘i Ä‘a 2 dÃ²ng, ná»•i trÃªn PiP) */}
            {m.caption && !isReplyingThisMoment ? (
              <View style={styles.photoCaptionContainer} pointerEvents="none">
                <View style={styles.photoCaptionPill}>
                  <Text numberOfLines={2} ellipsizeMode="tail" style={styles.photoCaptionText}>
                    {m.caption}
                  </Text>
                </View>
              </View>
            ) : null}

            {/* Ã” nháº­p pháº£n há»“i trá»±c tiáº¿p trÃªn áº£nh */}
            {isReplyingThisMoment && (
              <View style={styles.feedReplyOverlay} pointerEvents="box-none">
                <View style={styles.feedReplyPill}>
                  <TextInput
                    value={chatReplyText}
                    onChangeText={onChangeChatReplyText}
                    placeholder={(tMoments?.replyToAuthorPlaceholder || '{author}').replace('{author}', authorName)}
                    placeholderTextColor="rgba(255,255,255,0.7)"
                    maxLength={2000}
                    autoFocus={true}
                    returnKeyType="send"
                    blurOnSubmit={true}
                    onSubmitEditing={() => onSendChatReply(m.id)}
                    style={styles.feedReplyTextInput}
                  />

                  <TouchableOpacity
                    disabled={!chatReplyText.trim() || isPendingReply}
                    onPress={() => onSendChatReply(m.id)}
                    style={[
                      styles.feedReplySendBtn,
                      {
                        backgroundColor: chatReplyText.trim() ? colors.primary : 'rgba(255,255,255,0.2)',
                      },
                    ]}
                  >
                    {isPendingReply ? (
                      <ActivityIndicator size="small" color={colors.onPrimary} />
                    ) : (
                      <Send size={15} color={chatReplyText.trim() ? colors.onPrimary : 'rgba(255,255,255,0.6)'} />
                    )}
                  </TouchableOpacity>

                  <TouchableOpacity
                    onPress={onCancelChatReply}
                    style={{ padding: 4 }}
                  >
                    <X size={16} color="rgba(255,255,255,0.7)" />
                  </TouchableOpacity>
                </View>
              </View>
            )}
          </Animated.View>
        </TouchableOpacity>

        {/* Card Bottom: Reply Into Chat + Reply With Photo + Quick Emoji Reactions */}
        <View style={[styles.momentFeedFooter, { borderTopColor: colors.hairline }]}>
          <View style={{ flexDirection: 'row', gap: 10, alignItems: 'center' }}>
            <TouchableOpacity
              activeOpacity={0.7}
              hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
              onPress={() => onOpenChatReply(m.id)}
              style={[
                styles.replyIconOnlyBtn,
                isReplyingThisMoment ? { backgroundColor: `${colors.sage}18`, borderRadius: 16 } : null,
              ]}
              accessibilityLabel={tMoments?.replyMomentTitle || ''}
            >
              <MessageCircle size={19} color={isReplyingThisMoment ? colors.sage : colors.text} />
            </TouchableOpacity>

            <TouchableOpacity
              activeOpacity={0.7}
              hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
              onPress={() => onReplyWithPhoto(authorName)}
              style={styles.replyIconOnlyBtn}
              accessibilityLabel={tMoments?.replyPhoto || ''}
            >
              <Camera size={19} color={colors.sage} />
            </TouchableOpacity>
          </View>

          {isAuthor ? (
            m.reactions && m.reactions.length > 0 ? (
              <TouchableOpacity
                activeOpacity={0.75}
                onPress={() => onSelectReactors(m)}
                style={styles.authorReactorsBtn}
              >
                <View style={styles.authorAvatarStack}>
                  {m.reactions.slice(0, 5).map((r: any, idx: number) => {
                    const reactorAvatar = r.user?.avatarUrl;
                    const reactorName = r.user?.displayName || tMoments?.defaultAuthorName || '';

                    return (
                      <View
                        key={r.id || idx}
                        style={[
                          styles.authorStackItem,
                          { marginLeft: idx === 0 ? 0 : -8, zIndex: 10 - idx },
                        ]}
                      >
                        <Avatar
                          name={reactorName}
                          src={reactorAvatar}
                          size={24}
                          variant="user"
                          style={{ borderWidth: 1.5, borderColor: colors.surface }}
                        />
                        {/* Small circular badge at bottom-right of avatar with emoji */}
                        <View style={[styles.authorStackEmojiBadge, { backgroundColor: colors.surface, borderColor: colors.hairline }]}>
                          <Emoji emoji={r.emoji} size={11} />
                        </View>
                      </View>
                    );
                  })}

                  {/* VÃ²ng trÃ²n +N náº¿u cÃ³ trÃªn 5 cáº£m xÃºc */}
                  {m.reactions.length > 5 && (
                    <View
                      style={[
                        styles.authorStackItem,
                        { marginLeft: -8, zIndex: 4 },
                      ]}
                    >
                      <View style={[styles.authorStackAvatar, { backgroundColor: colors.surface, borderColor: colors.hairline }]}>
                        <Text style={[styles.authorStackAvatarText, { color: colors.text, fontSize: 8.5 }]}>
                          +{m.reactions.length - 5}
                        </Text>
                      </View>
                    </View>
                  )}
                </View>
              </TouchableOpacity>
            ) : null
          ) : (
            <View style={styles.reactionEmojisBar}>
              <TouchableOpacity
                onPress={() => onReactMoment(m.id, m.userReaction || '❤️')}
                onLongPress={() => onOpenReactionPicker?.(m.id)}
                delayLongPress={250}
                activeOpacity={0.7}
                hitSlop={8}
                style={{ padding: 4 }}
                accessibilityRole="button"
                accessibilityState={{ selected: Boolean(m.userReaction) }}
                accessibilityLabel={
                  m.userReaction
                    ? tMoments.removeOwnReaction.replace('{emoji}', m.userReaction)
                    : tMoments.reactWithHeart
                }
                accessibilityActions={[{ name: 'longpress', label: tEmoji?.addOtherEmoji }]}
                onAccessibilityAction={(event) => {
                  if (event.nativeEvent.actionName === 'longpress') onOpenReactionPicker?.(m.id);
                }}
              >
                {m.userReaction
                  ? <Emoji emoji={m.userReaction} size={19} />
                  : <Heart size={19} color={colors.subtle} />}
              </TouchableOpacity>
            </View>
          )}
        </View>
      </Animated.View>
    </View>
  );
});
MomentFeedCardItem.displayName = 'MomentFeedCardItem';

interface MomentsViewProps {
  circleId: string;
  circleName: string;
  isActive?: boolean;
  quickCaptureOnly?: boolean;
  availableCircles?: CircleEntity[];
  onQuickMomentSent?: () => void;
  selectedMemberId?: string | 'all';
  onSelectMemberId?: (id: string | 'all') => void;
  isHistoryActive?: boolean;
  onHistoryActiveChange?: (active: boolean) => void;
  historyViewMode?: 'month' | 'map';
  onHistoryViewModeChange?: (mode: 'month' | 'map') => void;
  onHorizontalScrollLockChange?: (locked: boolean) => void;
  targetMomentId?: { id: string; request: number } | null;
}

type MomentDraftPreview = {
  id: string;
  circleId: string;
  mainUri: string;
  pipUri: string | null;
  corner: number;
  isVideo: boolean;
  serverId?: string;
  uploadFailed?: boolean;
};

type FeedItem =
  | { type: 'camera'; id: string }
  | { type: 'empty'; id: string }
  | { type: 'draft'; id: string; data: MomentDraftPreview }
  | { type: 'moment'; id: string; data: any; index: number };

export function MomentsView({
  circleId,
  circleName,
  isActive = true,
  quickCaptureOnly = false,
  availableCircles = [],
  onQuickMomentSent,
  selectedMemberId: controlledMemberId,
  onSelectMemberId,
  isHistoryActive: controlledHistoryActive,
  onHistoryActiveChange,
  historyViewMode: controlledHistoryViewMode,
  onHistoryViewModeChange,
  onHorizontalScrollLockChange,
  targetMomentId,
}: MomentsViewProps) {
  const onHorizontalScrollLockChangeRef = useRef(onHorizontalScrollLockChange);
  onHorizontalScrollLockChangeRef.current = onHorizontalScrollLockChange;
  useEffect(() => {
    return () => {
      onHorizontalScrollLockChangeRef.current?.(false);
    };
  }, []);
  const { colors, resolvedTheme, uiStyle } = useThemeStore();
  const { t, locale } = useLanguageStore();
  const user = useAuthStore((s) => s.user);
  const isDark = resolvedTheme === 'dark';
  const isGlass = uiStyle === 'glass';
  const glassTheme = useMemo(() => getGlassTheme(isDark, uiStyle), [isDark, uiStyle]);
  const { width: windowWidth, height: windowHeight } = useWindowDimensions();
  const insets = useSafeAreaInsets();

  const [statusNotice, setStatusNotice] = useState<{ type: 'success' | 'error'; message: string } | null>(null);
  const statusTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const showStatusNotice = useCallback((message: string, type: 'success' | 'error' = 'error') => {
    if (statusTimerRef.current) clearTimeout(statusTimerRef.current);
    setStatusNotice({ type, message });
    statusTimerRef.current = setTimeout(() => {
      setStatusNotice(null);
    }, 3200);
  }, []);

  useEffect(() => {
    return () => {
      if (statusTimerRef.current) clearTimeout(statusTimerRef.current);
    };
  }, []);

  const queryClient = useQueryClient();
  useEffect(() => {
    let isMounted = true;
    let sockInstance: any = null;
    const handleMomentRealtime = () => {
      if (isMounted) {
        void queryClient.invalidateQueries({ queryKey: MOMENT_KEYS.all });
      }
    };

    const handleMomentReaction = (event: { userId: string; momentId: string; emoji: string; reacted: boolean }) => {
      if (event.userId === user?.id) {
        queryClient.setQueriesData<InfiniteData<MomentPage<MomentEntity>>>({ queryKey: MOMENT_KEYS.all }, (data) =>
          updateMomentReaction(data, event.momentId, event.reacted ? event.emoji : null),
        );
        return;
      }

      void queryClient.invalidateQueries({
        queryKey: MOMENT_KEYS.all,
        predicate: ({ state }) => {
          const data = state.data as InfiniteData<MomentPage<MomentEntity>> | undefined;
          return data?.pages.some((page) => page.items.some(
            (moment) => moment.id === event.momentId && moment.authorId === user?.id,
          )) ?? false;
        },
      });
    };

    void getMobileSocket().then((sock) => {
      if (!isMounted || !sock) return;
      sockInstance = sock;
      sock.on('moment:new', handleMomentRealtime);
      sock.on('moment:deleted', handleMomentRealtime);
      sock.on('moment:reaction', handleMomentReaction);
    });

    return () => {
      isMounted = false;
      if (sockInstance) {
        sockInstance.off('moment:new', handleMomentRealtime);
        sockInstance.off('moment:deleted', handleMomentRealtime);
        sockInstance.off('moment:reaction', handleMomentReaction);
      }
    };
  }, [queryClient, user?.id]);

  const flatListRef = useRef<FlatList<FeedItem>>(null);
  const cameraRef = useRef<CameraView>(null);
  const [cameraSession, setCameraSession] = useState(0);
  const cameraSessionCounter = useRef(0);
  const readyPhotoCamera = useRef<CameraView | null>(null);
  const pendingCamera = useRef<{ session: number; step: ReturnType<typeof createPendingDualStep<CameraView>> } | null>(null);
  const photoCaptureInProgress = useRef(false);
  const momentSendInProgress = useRef(false);
  const momentDraftId = useRef<string | null>(null);
  const draftUploads = useRef<Partial<Record<"main" | "pip", Awaited<ReturnType<typeof uploadMobileMedia>>>>>({});
  const [isSendingMoment, setIsSendingMoment] = useState(false);
  const [outgoingDraft, setOutgoingDraft] = useState<MomentDraftPreview | null>(null);
  const saveInProgress = useRef(false);
  const [containerHeight, setContainerHeight] = useState<number>(windowHeight - 170);
  const isKeyboardOpenRef = useRef<boolean>(false);
  const [isKeyboardVisible, setIsKeyboardVisible] = useState<boolean>(false);
  const keyboardShiftAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    const showEvent = Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow';
    const hideEvent = Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide';

    const showSub = Keyboard.addListener(showEvent, (e) => {
      isKeyboardOpenRef.current = true;
      setIsKeyboardVisible(true);
      // NÃ¢ng nháº¹ áº£nh vÃ  khung chá»¥p lÃªn trÃªn khi bÃ n phÃ­m má»Ÿ Ä‘á»ƒ khÃ´ng bá»‹ che khuáº¥t Ã´ nháº­p tin nháº¯n
      Animated.timing(keyboardShiftAnim, {
        toValue: -90,
        duration: e?.duration || 250,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }).start();
    });
    const hideSub = Keyboard.addListener(hideEvent, (e) => {
      isKeyboardOpenRef.current = false;
      setIsKeyboardVisible(false);
      // Tráº£ áº£nh vÃ  khung chá»¥p vá» vá»‹ trÃ­ ban Ä‘áº§u
      Animated.timing(keyboardShiftAnim, {
        toValue: 0,
        duration: e?.duration || 200,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }).start();
    });
    return () => {
      showSub.remove();
      hideSub.remove();
    };
  }, [keyboardShiftAnim]);

  // Real Camera & Mic Permissions from expo-camera
  const [permission, requestPermission] = useCameraPermissions();

  // Video recording & mode states
  const [captureMode, setCaptureMode] = useState<'picture' | 'video'>('picture');
  const [isRecordingVideo, setIsRecordingVideo] = useState<boolean>(false);
  const recordingProgressAnim = useRef(new Animated.Value(0)).current;
  const recordingRef = useRef<{
    camera: CameraView;
    started: boolean;
    stopRequested: boolean;
    stopping: boolean;
  } | null>(null);
  const longPressTriggeredRef = useRef(false);
  const recordingStateRef = useRef<'idle' | 'recording' | 'stopping'>('idle');
  const recordingRequestRef = useRef(0);
  const [capturedMediaType, setCapturedMediaType] = useState<'IMAGE' | 'VIDEO'>('IMAGE');
  // Hybrid Dual-Photo Export State & Ref (dÃ¹ng ghÃ©p 1 áº£nh duy nháº¥t khi LÆ°u / Chia sáº»)
  const [exportingCompositeData, setExportingCompositeData] = useState<{
    id: number;
    mainUri: string;
    pipUri: string;
    cornerIndex: number;
    caption?: string | null;
  } | null>(null);
  const compositeCaptureViewRef = useRef<React.ElementRef<typeof View>>(null);
  const compositeSequence = useRef(0);
  const pendingComposite = useRef<{
    id: number;
    step: ReturnType<typeof createDualImageReadiness>;
  } | null>(null);

  const onCompositeImageFinished = (id: number, part: 'main' | 'pip', loaded: boolean) => {
    const pending = pendingComposite.current;
    if (pending?.id === id) pending.step.imageFinished(part, loaded);
  };

  useEffect(() => () => {
    pendingCamera.current?.step.reject();
    pendingComposite.current?.step.reject();
  }, []);

  const progressStrokeOffset = recordingProgressAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [PROGRESS_CIRCUMFERENCE, 0],
  });

  // Queries & Mutations
  const activeQueryCircleId = quickCaptureOnly ? null : circleId;
  const { data: moments = [], hasNextPage, fetchNextPage, isFetchingNextPage } = useCircleMomentsQuery(activeQueryCircleId);
  const loadMoreMoments = useCallback(() => {
    if (hasNextPage && !isFetchingNextPage) void fetchNextPage();
  }, [hasNextPage, isFetchingNextPage, fetchNextPage]);
  const renderLoadMoreMoments = useCallback(() => hasNextPage ? (
    <TouchableOpacity
      onPress={loadMoreMoments}
      disabled={isFetchingNextPage}
      accessibilityRole="button"
      style={{ alignSelf: 'center', padding: 12 }}
    >
      <Text style={{ color: colors.primary, fontWeight: '600' }}>
        {isFetchingNextPage ? t.common.loading : t.moments.loadMore}
      </Text>
    </TouchableOpacity>
  ) : null, [colors.primary, hasNextPage, isFetchingNextPage, loadMoreMoments, t.common.loading, t.moments.loadMore]);
  const { data: members = [] } = useCircleMembersQuery(activeQueryCircleId);
  const createMomentMutation = useCreateMomentMutation();
  const retryMomentProcessing = useRetryMomentProcessingMutation();
  const { data: ownMoments } = useMyMomentsQuery(!quickCaptureOnly && outgoingDraft?.serverId ? user?.id : undefined);

  // Quick-capture multi-circle audience state (default: All circles)
  const [selectAllCircles, setSelectAllCircles] = useState(true);
  const [selectedCircleIds, setSelectedCircleIds] = useState<string[]>([]);

  useEffect(() => {
    if (!quickCaptureOnly) return;
    const validIds = new Set(availableCircles.map((c) => c.id));
    setSelectedCircleIds((prev) => {
      const filtered = prev.filter((id) => validIds.has(id));
      if (filtered.length === prev.length) return prev;
      if (filtered.length === 0) setSelectAllCircles(true);
      return filtered;
    });
  }, [quickCaptureOnly, availableCircles]);

  const handleSelectAllCircles = useCallback(() => {
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    setSelectAllCircles(true);
    setSelectedCircleIds([]);
  }, []);

  const handleToggleCircleSelection = useCallback((id: string) => {
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    if (selectAllCircles) {
      setSelectAllCircles(false);
      setSelectedCircleIds([id]);
      return;
    }
    setSelectedCircleIds((prev) => {
      const exists = prev.includes(id);
      const next = exists ? prev.filter((cid) => cid !== id) : [...prev, id];
      if (next.length === 0 || (availableCircles.length > 0 && next.length >= availableCircles.length)) {
        setSelectAllCircles(true);
        return [];
      }
      return next;
    });
  }, [selectAllCircles, availableCircles.length]);

  const targetCircleIds = useMemo(() => {
    if (!quickCaptureOnly) return circleId ? [circleId] : [];
    return selectAllCircles ? availableCircles.map((c) => c.id) : selectedCircleIds;
  }, [quickCaptureOnly, circleId, selectAllCircles, availableCircles, selectedCircleIds]);
  const queuedMoment = ownMoments?.find((moment) => moment.id === outgoingDraft?.serverId);
  const readyDraftId = queuedMoment?.processingStatus === 'READY' ? queuedMoment.id : undefined;
  useEffect(() => {
    if (readyDraftId) void queryClient.invalidateQueries({ queryKey: MOMENT_KEYS.circle(circleId) });
  }, [circleId, queryClient, readyDraftId]);
  useEffect(() => {
    const serverId = outgoingDraft?.serverId;
    if (!serverId || !moments.some((moment) => moment.id === serverId)) return;
    setOutgoingDraft((draft) => draft?.serverId === serverId ? null : draft);
  }, [moments, outgoingDraft?.serverId]);
  const deleteMomentMutation = useDeleteMomentMutation();
  const reactMomentMutation = useReactMomentMutation();
  const replyMomentMutation = useReplyMomentMutation();

  // Hidden moments state (for moments hidden/deleted by current user from their own view)
  const [hiddenMomentIds, setHiddenMomentIds] = useState<Set<string>>(new Set());

  useEffect(() => {
    void (async () => {
      try {
        const stored = await getItem('circle_hidden_moments');
        if (stored) {
          const arr = JSON.parse(stored);
          if (Array.isArray(arr)) {
            setHiddenMomentIds(new Set(arr));
          }
        }
      } catch (err) {
        console.warn('Failed to parse hidden moments:', err);
      }
    })();
  }, []);

  const hideMomentLocally = async (momentId: string) => {
    setHiddenMomentIds((prev) => {
      const next = new Set(prev);
      next.add(momentId);
      setItem('circle_hidden_moments', JSON.stringify(Array.from(next))).catch(() => {});
      return next;
    });
  };

  // Member Filter State (Trang 1..N: Lá»c theo má»i ngÆ°á»i hoáº·c tá»«ng thÃ nh viÃªn)
  const [internalMemberId, setInternalMemberId] = useState<string | 'all'>('all');
  const selectedMemberId = controlledMemberId !== undefined ? controlledMemberId : internalMemberId;
  const setSelectedMemberId = onSelectMemberId || setInternalMemberId;
  const [isFilterDropdownOpen, setIsFilterDropdownOpen] = useState<boolean>(false);

  // Grid View Mode State (Cháº¿ Ä‘á»™ xem lÆ°á»›i táº¥t cáº£ khoáº£nh kháº¯c)
  const [isGridViewActive, setIsGridViewActive] = useState(false);
  const [initialGridRow, setInitialGridRow] = useState(0);
  const { rootRef, register, transition, progress, move, markArtworkLoaded, artworkLoaded, artworkFailed } = useMomentGridTransition();
  const swapping = Boolean(transition?.started);
  const hiddenArtworkId = swapping ? transition?.artwork?.id : undefined;
  const registerFeedArtwork = useCallback(
    (id: string, node: React.ElementRef<typeof View> | null) => register('feed', id, node),
    [register],
  );
  const markFeedArtworkLoaded = useCallback(
    (id: string, part: 'main' | 'pip') => markArtworkLoaded('feed', id, part),
    [markArtworkLoaded],
  );
  const artworkOpacity = useMemo(
    () => progress.interpolate({ inputRange: [0, 0.85, 1], outputRange: [1, 1, 0] }),
    [progress],
  );
  const targetArtworkOpacity = useMemo(
    () => progress.interpolate({ inputRange: [0, 0.85, 1], outputRange: [0, 0, 1] }),
    [progress],
  );
  const fallbackArtworkOpacity = useMemo(
    () => progress.interpolate({ inputRange: [0, 1], outputRange: [1, 0] }),
    [progress],
  );
  const artworkTransform = useMemo(() => {
    const from = transition?.from;
    const to = transition?.to;
    return from && to ? getArtworkTransform(progress, from, to) : undefined;
  }, [transition?.from, transition?.to, progress]);
  const pipArtwork = useMemo(() => {
    if (!transition?.artwork?.pipUri || !transition.from) return null;
    const { corner } = transition.artwork;
    const sourceMode = transition.destination === 'grid' ? 'feed' : 'grid';
    const from = getTransitionPipFrame(transition.from, sourceMode, corner);
    const to = transition.to ? getTransitionPipFrame(transition.to, transition.destination, corner) : null;
    return {
      frame: { left: from.x, top: from.y, width: from.width, height: from.height },
      transform: to ? getArtworkTransform(progress, from, to) : undefined,
    };
  }, [transition, progress]);
  const incomingGrid = swapping && transition?.destination === 'grid';
  const incomingFeed = swapping && transition?.destination === 'feed';
  const transitionOpacity = swapping ? (transition?.to ? artworkOpacity : fallbackArtworkOpacity) : 0;
  const gridCellWidth = Math.max(1, (windowWidth - 26) / 3);
  const gridRowHeight = gridCellWidth + 6;
  const [reportMomentId, setReportMomentId] = useState<string>();
  const [selectedMomentForAction, setSelectedMomentForAction] = useState<any | null>(null);

  // History / Account Owner Moments Archive Modal & View Mode
  const [internalHistoryActive, setInternalHistoryActive] = useState<boolean>(false);
  const isHistoryViewActive = controlledHistoryActive !== undefined ? controlledHistoryActive : internalHistoryActive;
  const [hasOpenedHistory, setHasOpenedHistory] = useState(false);
  useEffect(() => {
    if (isHistoryViewActive && !hasOpenedHistory) {
      setHasOpenedHistory(true);
    }
  }, [isHistoryViewActive, hasOpenedHistory]);
  const setIsHistoryViewActive = onHistoryActiveChange || setInternalHistoryActive;

  const [internalHistoryViewMode, setInternalHistoryViewMode] = useState<'month' | 'map'>('month');
  const historyViewMode = controlledHistoryViewMode !== undefined ? controlledHistoryViewMode : internalHistoryViewMode;
  const setHistoryViewMode = onHistoryViewModeChange || setInternalHistoryViewMode;

  // Reactors List Modal (Author only)
  const [selectedMomentForReactors, setSelectedMomentForReactors] = useState<any | null>(null);

  const [quickReactionTargetId, setQuickReactionTargetId] = useState<string | null>(null);

  // Full Emoji Picker Modal
  const [fullEmojiTargetMomentId, setFullEmojiTargetMomentId] = useState<string | null>(null);

  // Real Camera Viewfinder States (Moment UI & Dual View)
  // Default to normal single-camera mode for instant startup and thermal/session stability;
  // Dual Camera activates on demand when the user explicitly toggles Dual mode.
  const [cameraFacing, setCameraFacing] = useState<CameraType>('front');
  const [flashMode, setFlashMode] = useState<boolean>(false);
  const [isMainCameraReady, setIsMainCameraReady] = useState<boolean>(false);
  const [isTorchArmed, setIsTorchArmed] = useState<boolean>(false);
  const [isDualMode, setIsDualMode] = useState<boolean>(false);
  useEffect(() => {
    setIsMainCameraReady(false);
  }, [cameraFacing, cameraSession, isDualMode]);

  const shouldBackTorchBeOn =
    isMainCameraReady &&
    flashMode &&
    cameraFacing === 'back' &&
    (captureMode === 'video' || isRecordingVideo);

  useEffect(() => {
    if (!shouldBackTorchBeOn) {
      setIsTorchArmed(false);
      return;
    }
    setIsTorchArmed(false);
    const timer = setTimeout(() => {
      setIsTorchArmed(true);
    }, 80);
    return () => clearTimeout(timer);
  }, [shouldBackTorchBeOn, captureMode, cameraFacing, cameraSession]);
  const [isCameraHandoffPending, setIsCameraHandoffPending] = useState<boolean>(false);
  const cameraHandoffTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [isHardwareConcurrentSupported, setIsHardwareConcurrentSupported] = useState<boolean>(false);
  const [isCheckingDualSupport, setIsCheckingDualSupport] = useState<boolean>(() => Boolean(checkDualCameraHardwareSupportedAsync));
  const [useSequentialDual, setUseSequentialDual] = useState(false);
  const [isRetryingDual, setIsRetryingDual] = useState(false);
  const [dualCaptureFailure, setDualCaptureFailure] = useState<{ mainUri: string | null } | null>(null);
  const dualCameraReady = useSafeDualCameraReady();
  const dualSessionIdRef = useRef(0);
  const dualRetryCountRef = useRef(0);
  const dualRetryTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const MAX_DUAL_MOUNT_RETRIES = 2;

  useEffect(() => {
    let isMounted = true;
    if (checkDualCameraHardwareSupportedAsync) {
      checkDualCameraHardwareSupportedAsync()
        .then((supported) => {
          if (isMounted) {
            setIsHardwareConcurrentSupported(Boolean(supported));
          }
        })
        .catch(() => {
          if (isMounted) {
            setIsHardwareConcurrentSupported(false);
          }
        })
        .finally(() => {
          if (isMounted) {
            setIsCheckingDualSupport(false);
          }
        });
    } else {
      setIsCheckingDualSupport(false);
    }
    return () => {
      isMounted = false;
    };
  }, []);

  useEffect(() => {
    return () => {
      if (dualRetryTimerRef.current) {
        clearTimeout(dualRetryTimerRef.current);
        dualRetryTimerRef.current = null;
      }
      if (cameraHandoffTimerRef.current) {
        clearTimeout(cameraHandoffTimerRef.current);
        cameraHandoffTimerRef.current = null;
      }
    };
  }, []);

  const canUseNativeConcurrent = hasNativeDualCam && isHardwareConcurrentSupported && !useSequentialDual;
  // Zoom camera:
  // Cam trÆ°á»›c: DÆ°á»›i 1x (< 0.04) lÃ  gÃ³c rá»™ng toÃ n cáº£m biáº¿n (dáº¡ng khung icon), 0.06 tÆ°Æ¡ng á»©ng chuáº©n 1.0x (Ä‘á»¡ gáº§n, tá»± nhiÃªn), phÃ³ng Ä‘áº¡i lÃªn tá»›i 5x (0.85)
  // Cam sau: 0.00 tÆ°Æ¡ng á»©ng 0.5x (siÃªu rá»™ng), 0.12 tÆ°Æ¡ng á»©ng 1.0x, 0.95 tÆ°Æ¡ng á»©ng 5.0x
  const [cameraZoom, setCameraZoom] = useState<number>(0.06);
  const cameraZoomRef = useRef<number>(0.06);
  cameraZoomRef.current = cameraZoom;
  const cameraFacingRef = useRef<CameraType>(cameraFacing);
  cameraFacingRef.current = cameraFacing;
  const [isPinchingCamera, setIsPinchingCamera] = useState<boolean>(false);
  const [stableBackLens, setStableBackLens] = useState<'ultraWide' | 'wide'>('wide');
  const pinchStartDistanceRef = useRef<number | null>(null);
  const pinchStartZoomRef = useRef<number>(0.06);

  useEffect(() => {
    if (!isPinchingCamera && cameraFacing === 'back') {
      setStableBackLens(cameraZoom <= 0.02 ? 'ultraWide' : 'wide');
    }
  }, [cameraZoom, isPinchingCamera, cameraFacing]);

  const horizontalScrollLocksRef = useRef(new Set<string>());

  const acquireHorizontalLock = useCallback((source: string) => {
    horizontalScrollLocksRef.current.add(source);
    onHorizontalScrollLockChangeRef.current?.(true);
  }, []);

  const releaseHorizontalLock = useCallback((source: string) => {
    horizontalScrollLocksRef.current.delete(source);
    if (horizontalScrollLocksRef.current.size === 0) {
      onHorizontalScrollLockChangeRef.current?.(false);
    }
  }, []);

  const clearHorizontalLocks = useCallback(() => {
    if (horizontalScrollLocksRef.current.size === 0) return;
    horizontalScrollLocksRef.current.clear();
    onHorizontalScrollLockChangeRef.current?.(false);
  }, []);

  useEffect(() => {
    return () => {
      clearHorizontalLocks();
    };
  }, [clearHorizontalLocks]);

  // Hiá»ƒn thá»‹ giÃ¡ trá»‹ tiÃªu cá»± thá»±c táº¿ gÃ³c trÃªn bÃªn pháº£i cháº¡y theo Ä‘á»™ zoom cá»§a cam:
  // - Cam trÆ°á»›c: dÆ°á»›i 1x lÃ  dáº¡ng khung icon (gÃ³c rá»™ng hÆ¡n), tá»« 1x trá»Ÿ lÃªn ghi sá»‘ bÃ¬nh thÆ°á»ng (1x, 1.5x, 2x...)
  // - Cam sau: ghi sá»‘ bÃ¬nh thÆ°á»ng (0.5x, 1x, 2x...)
  const displayZoomText = (() => {
    if (cameraFacing === 'front') {
      // DÆ°á»›i 1x (< 0.04): lÃ  gÃ³c rá»™ng hÆ¡n (hiá»ƒn thá»‹ biá»ƒu tÆ°á»£ng khung)
      if (cameraZoom < 0.04) return '';
      // Tá»« 1x trá»Ÿ lÃªn:
      const factor = 1.0 + ((cameraZoom - 0.06) / (0.85 - 0.06)) * 4.0;
      if (Math.abs(factor - 1.0) < 0.08) return '1x';
      if (Math.abs(factor - 2.0) < 0.08) return '2x';
      return `${factor.toFixed(1)}x`;
    }

    // Cam sau: 0.00 tÆ°Æ¡ng á»©ng 0.5x (siÃªu rá»™ng), 0.12 tÆ°Æ¡ng á»©ng 1.0x, 0.95 tÆ°Æ¡ng á»©ng 5.0x
    if (cameraZoom <= 0.02) return '0.5x';
    let factor = 1.0;
    if (cameraZoom < 0.12) {
      factor = 0.5 + (cameraZoom / 0.12) * 0.5;
    } else {
      factor = 1.0 + ((cameraZoom - 0.12) / (0.95 - 0.12)) * 4.0;
    }
    if (Math.abs(factor - 0.5) < 0.05) return '0.5x';
    if (Math.abs(factor - 1.0) < 0.06) return '1x';
    return `${factor.toFixed(1)}x`;
  })();

  // PanResponder báº¯t cá»­ chá»‰ 2 ngÃ³n tay (Pinch to zoom) trÃªn toÃ n bá»™ khung ngáº¯m camera
  // Khá»­ rung sai sá»‘ (deadband/smoothing) vÃ  giá»›i háº¡n Ä‘á»™ zoom tá»‘i Ä‘a an toÃ n [0, 0.90]
  const cameraPinchPanResponder = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: (evt) => (evt.nativeEvent?.touches?.length ?? 0) === 2,
      onStartShouldSetPanResponderCapture: (evt) => (evt.nativeEvent?.touches?.length ?? 0) === 2,
      onMoveShouldSetPanResponder: (evt, gestureState) => {
        const touchCount = evt.nativeEvent?.touches?.length ?? 0;
        return (
          touchCount === 2 ||
          (touchCount === 1 &&
            Math.abs(gestureState.dx) > 4 &&
            Math.abs(gestureState.dx) > Math.abs(gestureState.dy))
        );
      },
      onMoveShouldSetPanResponderCapture: (evt) => (evt.nativeEvent?.touches?.length ?? 0) === 2,
      onPanResponderTerminationRequest: () => false,
      onPanResponderGrant: (evt) => {
        acquireHorizontalLock('pinch');
        const touches = evt.nativeEvent?.touches ?? [];
        if (touches.length === 2) {
          (flatListRef.current as any)?.setNativeProps?.({ scrollEnabled: false });
          setIsPinchingCamera(true);
          const dx = touches[0].pageX - touches[1].pageX;
          const dy = touches[0].pageY - touches[1].pageY;
          pinchStartDistanceRef.current = Math.sqrt(dx * dx + dy * dy);
          pinchStartZoomRef.current = cameraZoomRef.current;
        }
      },
      onPanResponderMove: (evt) => {
        const touches = evt.nativeEvent?.touches ?? [];
        if (touches.length === 2) {
          const dx = touches[0].pageX - touches[1].pageX;
          const dy = touches[0].pageY - touches[1].pageY;
          const currentDistance = Math.sqrt(dx * dx + dy * dy);
          if (!pinchStartDistanceRef.current || pinchStartDistanceRef.current <= 0) {
            (flatListRef.current as any)?.setNativeProps?.({ scrollEnabled: false });
            setIsPinchingCamera(true);
            pinchStartDistanceRef.current = currentDistance;
            pinchStartZoomRef.current = cameraZoomRef.current;
            return;
          }
          const ratio = currentDistance / pinchStartDistanceRef.current;
          // Khá»­ rung sai sá»‘ nhá» dÆ°á»›i 2% Ä‘á»ƒ chuyá»ƒn Ä‘á»™ng Ãªm Ã¡i
          if (Math.abs(ratio - 1) < 0.02) return;
          const delta = (ratio - 1) * 0.32;
          // Giá»›i háº¡n Ä‘á»™ zoom tá»‘i Ä‘a an toÃ n [0, 0.90] giÃºp phÃ³ng to thu nhá» mÆ°á»£t mÃ 
          const maxZoom = cameraFacingRef.current === 'front' ? 0.85 : 0.95;
          const nextZoom = Math.max(0, Math.min(pinchStartZoomRef.current + delta, maxZoom));
          cameraZoomRef.current = nextZoom;
          setCameraZoom(nextZoom);
        }
      },
      onPanResponderRelease: () => {
        pinchStartDistanceRef.current = null;
        pinchStartZoomRef.current = cameraZoomRef.current;
        setIsPinchingCamera(false);
        (flatListRef.current as any)?.setNativeProps?.({ scrollEnabled: !quickCaptureOnly });
        releaseHorizontalLock('pinch');
      },
      onPanResponderTerminate: () => {
        pinchStartDistanceRef.current = null;
        pinchStartZoomRef.current = cameraZoomRef.current;
        setIsPinchingCamera(false);
        (flatListRef.current as any)?.setNativeProps?.({ scrollEnabled: !quickCaptureOnly });
        releaseHorizontalLock('pinch');
      },
    })
  ).current;

  // Layout calculations: full container height (synchronized with unified 2-layer parent header)
  const listHeight = Math.max(containerHeight, 300);

  // Bá»‘ cá»¥c khung áº£nh to trÃ n viá»n sÃ¡t lá» (chá»‰ chá»«a 6px má»—i mÃ©p)
  const momentCardWidth = windowWidth - 12;
  const momentFrameSize = Math.min(
    momentCardWidth,
    listHeight > 0 ? listHeight - (quickCaptureOnly ? 255 : 235) : 360
  );

  // Dual Camera PIP position state (4 corners: top-left -> top-right -> bottom-right -> bottom-left)
  const PIP_SIZE = 92;
  const [pipCornerIndex, setPipCornerIndex] = useState<number>(0);
  const pipCornerIndexRef = useRef<number>(0);
  const pipPan = useRef(new Animated.ValueXY({ x: 14, y: 14 })).current;
  const pipScale = useRef(new Animated.Value(1)).current;
  const currentPipCoordRef = useRef({ x: 14, y: 14 });
  const isPipPickedUpRef = useRef<boolean>(false);
  const pipLongPressTimerRef = useRef<NodeJS.Timeout | null>(null);

  // Captured Photo State for review & sending (Declared early so refs can track them)
  const [capturedPhotoUrl, setCapturedPhotoUrl] = useState<string | null>(null);
  const { preparePhoto: prepareSquarePhoto, renders: squarePhotoRenders, reset: resetSquarePhotos } = useSquareMomentPhotos();
  const [dualPipPhotoUrl, setDualPipPhotoUrl] = useState<string | null>(null);
  const capturedPhotoUrlRef = useRef<string | null>(null);
  const dualPipPhotoUrlRef = useRef<string | null>(null);
  capturedPhotoUrlRef.current = capturedPhotoUrl;
  dualPipPhotoUrlRef.current = dualPipPhotoUrl;

  // Silent background GPS location tracking for places map archive
  const capturedLocationRef = useRef<{
    locationName: string;
    address: string;
    latitude: number;
    longitude: number;
  } | null>(null);
  const locationPromiseRef = useRef<Promise<{
    locationName: string;
    address: string;
    latitude: number;
    longitude: number;
  } | null> | null>(null);

  const fetchCurrentLocationSilently = () => {
    const promise = (async () => {
      try {
        const { status } = await Location.requestForegroundPermissionsAsync();
        if (status !== 'granted') return null;

        const loc = await Location.getCurrentPositionAsync({
          accuracy: Location.Accuracy.Balanced,
        });
        const lat = loc.coords.latitude;
        const lng = loc.coords.longitude;

        let locationName = t.moments.capturedLocation;
        let address = `${lat.toFixed(4)}, ${lng.toFixed(4)}`;

        try {
          const rev = await Location.reverseGeocodeAsync({ latitude: lat, longitude: lng });
          if (rev && rev.length > 0) {
            const r = rev[0];
            const street = [r?.streetNumber, r?.street].filter(Boolean).join(' ');
            const sub = r?.district || r?.subregion || '';
            const city = r?.city || r?.region || '';
            const namePart = r?.name || street || sub || city;

            locationName = namePart || t.moments.capturedLocation;
            address = [street, sub, city].filter(Boolean).join(', ') || `${lat.toFixed(4)}, ${lng.toFixed(4)}`;
          }
        } catch {
          // Reverse geocoding optional fallback
        }

        const result = { locationName, address, latitude: lat, longitude: lng };
        return result;
      } catch {
        return null;
      }
    })();

    locationPromiseRef.current = promise;
    void promise.then((result) => {
      if (locationPromiseRef.current === promise) capturedLocationRef.current = result;
    });
    return promise;
  };

  const onFetchCurrentLocationSilentlyRequested = useEffectEvent((...args: Parameters<typeof fetchCurrentLocationSilently>) => fetchCurrentLocationSilently(...args));

  useEffect(() => {
    if (capturedPhotoUrl) {
      capturedLocationRef.current = null;
      void onFetchCurrentLocationSilentlyRequested();
    } else {
      momentSendInProgress.current = false;
      momentDraftId.current = null;
      draftUploads.current = {};
      capturedLocationRef.current = null;
      locationPromiseRef.current = null;
    }
  }, [capturedPhotoUrl]);

  useEffect(() => {
    if (!capturedPhotoUrl) {
      resetSquarePhotos();
      return;
    }
    if (capturedMediaType !== 'IMAGE') return;
    void prepareSquarePhoto(capturedPhotoUrl);
    if (dualPipPhotoUrl) void prepareSquarePhoto(dualPipPhotoUrl);
  }, [capturedPhotoUrl, capturedMediaType, dualPipPhotoUrl, prepareSquarePhoto, resetSquarePhotos]);

  // TÃ­nh toÃ¡n 4 gÃ³c trong pháº¡m vi khung áº£nh momentFrameSize
  const getPipCornerCoords = (cornerIdx: number) => {
    const margin = 14;
    const maxOffset = Math.max(momentFrameSize - PIP_SIZE - margin, margin);
    switch (cornerIdx % 4) {
      case 0:
        return { x: margin, y: margin }; // GÃ³c trÃªn - trÃ¡i
      case 1:
        return { x: maxOffset, y: margin }; // GÃ³c trÃªn - pháº£i
      case 2:
        return { x: maxOffset, y: maxOffset }; // GÃ³c dÆ°á»›i - pháº£i
      case 3:
        return { x: margin, y: maxOffset }; // GÃ³c dÆ°á»›i - trÃ¡i
      default:
        return { x: margin, y: margin };
    }
  };

  const handlePipTapSwap = useCallback(() => {
    triggerSelectionHaptic();
    const curMain = capturedPhotoUrlRef.current;
    const curPip = dualPipPhotoUrlRef.current;
    if (curMain && curPip) {
      if (momentDraftId.current) return;
      setCapturedPhotoUrl(curPip);
      setDualPipPhotoUrl(curMain);
    } else {
      setCameraFacing((prev) => {
        const next = prev === 'front' ? 'back' : 'front';
        const nextZoom = next === 'front' ? 0.06 : 0.12;
        cameraZoomRef.current = nextZoom;
        pinchStartZoomRef.current = nextZoom;
        setCameraZoom(nextZoom);
        return next;
      });
    }
  }, []);

  const animatePipToCorner = (targetIdx: number) => {
    const target = getPipCornerCoords(targetIdx);
    pipCornerIndexRef.current = targetIdx;
    setPipCornerIndex(targetIdx);
    currentPipCoordRef.current = target;
    Animated.parallel([
      Animated.spring(pipPan, {
        toValue: target,
        useNativeDriver: true,
        friction: 9,
        tension: 50,
        velocity: 0,
      }),
      Animated.spring(pipScale, {
        toValue: 1,
        useNativeDriver: true,
        friction: 7,
      }),
    ]).start();
  };

  const pipDragOriginRef = useRef({ x: 0, y: 0 });

  // PanResponder cho khung PIP (Cháº¡m nhanh: hoÃ¡n Ä‘á»•i trÆ°á»›c/sau; Nháº¥n giá»¯ 180ms hoáº·c vuá»‘t ngÃ³n tay: nháº¥c lÃªn kÃ©o tháº£ 4 gÃ³c)
  const pipSwipePanResponder = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onStartShouldSetPanResponderCapture: () => true,
      onMoveShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponderCapture: () => true,
      onPanResponderTerminationRequest: () => false,
      onPanResponderGrant: () => {
        acquireHorizontalLock('pip');
        (flatListRef.current as any)?.setNativeProps?.({ scrollEnabled: false });
        isPipPickedUpRef.current = false;
        pipDragOriginRef.current = { x: 0, y: 0 };
        // Láº¥y toáº¡ Ä‘á»™ xuáº¥t phÃ¡t chÃ­nh xÃ¡c tá»« gÃ³c hiá»‡n táº¡i
        const startPos = getPipCornerCoords(pipCornerIndexRef.current);
        currentPipCoordRef.current = startPos;
        pipPan.stopAnimation((value) => {
          if (value && typeof value.x === 'number' && typeof value.y === 'number') {
            currentPipCoordRef.current = value;
          }
        });

        if (pipLongPressTimerRef.current) clearTimeout(pipLongPressTimerRef.current);
        pipLongPressTimerRef.current = setTimeout(() => {
          isPipPickedUpRef.current = true;
          triggerMediumHaptic();
          Animated.spring(pipScale, {
            toValue: 1.06,
            useNativeDriver: true,
            friction: 6,
          }).start();
        }, 180);
      },
      onPanResponderMove: (_, gestureState) => {
        // Nháº¥c khung áº£nh ná»•i lÃªn Ãªm Ã¡i khi phÃ¡t hiá»‡n vuá»‘t ngÃ³n tay
        if (!isPipPickedUpRef.current && (Math.abs(gestureState.dx) > 4 || Math.abs(gestureState.dy) > 4)) {
          isPipPickedUpRef.current = true;
          pipDragOriginRef.current = { x: gestureState.dx, y: gestureState.dy };
          if (pipLongPressTimerRef.current) {
            clearTimeout(pipLongPressTimerRef.current);
            pipLongPressTimerRef.current = null;
          }
          triggerMediumHaptic();
          Animated.spring(pipScale, {
            toValue: 1.06,
            useNativeDriver: true,
            friction: 6,
          }).start();
        }

        if (isPipPickedUpRef.current) {
          const margin = 14;
          const maxOffset = Math.max(momentFrameSize - PIP_SIZE - margin, margin);
          const deltaX = gestureState.dx - pipDragOriginRef.current.x;
          const deltaY = gestureState.dy - pipDragOriginRef.current.y;
          const newX = Math.max(margin, Math.min(currentPipCoordRef.current.x + deltaX, maxOffset));
          const newY = Math.max(margin, Math.min(currentPipCoordRef.current.y + deltaY, maxOffset));
          pipPan.setValue({ x: newX, y: newY });
        }
      },
      onPanResponderRelease: (_, gestureState) => {
        releaseHorizontalLock('pip');
        (flatListRef.current as any)?.setNativeProps?.({ scrollEnabled: true });
        if (pipLongPressTimerRef.current) {
          clearTimeout(pipLongPressTimerRef.current);
          pipLongPressTimerRef.current = null;
        }

        const movedDistance = Math.hypot(gestureState.dx, gestureState.dy);
        if (!isPipPickedUpRef.current || movedDistance < 8) {
          isPipPickedUpRef.current = false;
          triggerSelectionHaptic();
          Animated.spring(pipScale, {
            toValue: 1,
            useNativeDriver: true,
            friction: 7,
          }).start();

          const curMain = capturedPhotoUrlRef.current;
          const curPip = dualPipPhotoUrlRef.current;
          if (curMain && curPip) {
            if (momentDraftId.current) return;
            setCapturedPhotoUrl(curPip);
            setDualPipPhotoUrl(curMain);
          } else {
            setCameraFacing((prev) => {
              const next = prev === 'front' ? 'back' : 'front';
              const nextZoom = next === 'front' ? 0.06 : 0.12;
              cameraZoomRef.current = nextZoom;
              pinchStartZoomRef.current = nextZoom;
              setCameraZoom(nextZoom);
              return next;
            });
          }
          return;
        }

        // ÄÃ£ kÃ©o tháº£ nháº¥c lÃªn: Snap Ãªm Ã¡i vÃ o gÃ³c gáº§n nháº¥t trong cáº£ 4 gÃ³c (khoáº£ng cÃ¡ch Euclidean)
        isPipPickedUpRef.current = false;
        const margin = 14;
        const maxOffset = Math.max(momentFrameSize - PIP_SIZE - margin, margin);
        const deltaX = gestureState.dx - pipDragOriginRef.current.x;
        const deltaY = gestureState.dy - pipDragOriginRef.current.y;
        const currentX = Math.max(margin, Math.min(currentPipCoordRef.current.x + deltaX, maxOffset));
        const currentY = Math.max(margin, Math.min(currentPipCoordRef.current.y + deltaY, maxOffset));

        const corners = [
          { idx: 0, x: margin, y: margin },       // Top-Left
          { idx: 1, x: maxOffset, y: margin },    // Top-Right
          { idx: 2, x: maxOffset, y: maxOffset }, // Bottom-Right
          { idx: 3, x: margin, y: maxOffset },    // Bottom-Left
        ];

        let closestCorner = 0;
        let minDistance = Infinity;
        corners.forEach((c) => {
          const d = Math.hypot(currentX - c.x, currentY - c.y);
          if (d < minDistance) {
            minDistance = d;
            closestCorner = c.idx;
          }
        });

        // Náº¿u cÃ³ lá»±c váº©y máº¡nh (velocity) theo phÆ°Æ¡ng X hoáº·c Y, Æ°u tiÃªn háº¥t theo hÆ°á»›ng Ä‘Ã³
        const mid = (margin + maxOffset) / 2;
        if (gestureState.vx > 0.4) {
          closestCorner = currentY > mid ? 2 : 1;
        } else if (gestureState.vx < -0.4) {
          closestCorner = currentY > mid ? 3 : 0;
        } else if (gestureState.vy > 0.4) {
          closestCorner = currentX > mid ? 2 : 3;
        } else if (gestureState.vy < -0.4) {
          closestCorner = currentX > mid ? 1 : 0;
        }

        triggerSendHaptic();
        animatePipToCorner(closestCorner);
      },
      onPanResponderTerminate: () => {
        releaseHorizontalLock('pip');
        (flatListRef.current as any)?.setNativeProps?.({ scrollEnabled: true });
        if (pipLongPressTimerRef.current) {
          clearTimeout(pipLongPressTimerRef.current);
          pipLongPressTimerRef.current = null;
        }
        isPipPickedUpRef.current = false;
        animatePipToCorner(pipCornerIndexRef.current);
      },
    })
  ).current;

  const [isTakingPhoto, setIsTakingPhoto] = useState<boolean>(false);
  const [isScreenFlashing, setIsScreenFlashing] = useState<boolean>(false);

  useEffect(() => {
    if (!isActive) {
      clearHorizontalLocks();
      setIsPinchingCamera(false);
      (flatListRef.current as any)?.setNativeProps?.({ scrollEnabled: !quickCaptureOnly });
      setIsActionMenuOpen(false);
      setIsScreenFlashing(false);
      setSelectedMomentForReactors(null);
      setDualCaptureFailure(null);
      setFullEmojiTargetMomentId(null);
      setReportMomentId(undefined);
    }
  }, [isActive, clearHorizontalLocks, quickCaptureOnly]);

  const [captionText, setCaptionText] = useState<string>('');
  const [replyingToAuthor, setReplyingToAuthor] = useState<string | null>(null);

  // Giá»›i háº¡n cá»©ng ná»™i dung Ä‘á»™ dÃ i chá»¯ tá»‘i Ä‘a 2 dÃ²ng (80 kÃ½ tá»±)
  const maxCaptionLength = replyingToAuthor
    ? Math.max(30, 80 - (replyingToAuthor.length + 11))
    : 80;

  const handleCaptionChange = useEventCallback((val: string) => {
    let sanitized = val;
    const lines = val.split('\n');
    if (lines.length > 2) {
      sanitized = lines.slice(0, 2).join('\n');
    }
    if (sanitized.length > maxCaptionLength) {
      sanitized = sanitized.slice(0, maxCaptionLength);
    }
    setCaptionText(sanitized);
  });
  const [swappedMoments, setSwappedMoments] = useState<Record<string, boolean>>({});
  // LÆ°u gÃ³c PIP ngÆ°á»i xem Ä‘Ã£ tá»± chá»‰nh cho tá»«ng khoáº£nh kháº¯c (momentId -> cornerIndex)
  const [viewerPipCorners, setViewerPipCorners] = useState<Record<string, number>>({});

  // Chat Reply Inline State (thay tháº¿ popup cáº§u kÃ¬ báº±ng thanh nháº­p trá»±c tiáº¿p trÃªn áº£nh)
  const [activeReplyMomentId, setActiveReplyMomentId] = useState<string | null>(null);
  const [chatReplyText, setChatReplyText] = useState<string>('');

  // Page Tracking & Action Menu State
  const [currentPageIndex, setCurrentPageIndex] = useState<number>(0);

  const shouldMountCamera = Boolean(
    isActive &&
    currentPageIndex === 0 &&
    !isHistoryViewActive &&
    !isGridViewActive &&
    !swapping &&
    !capturedPhotoUrl &&
    !isCameraHandoffPending &&
    permission?.granted
  );
  const shouldMountNativeDual =
    shouldMountCamera &&
    isDualMode &&
    canUseNativeConcurrent &&
    !isCheckingDualSupport &&
    !isRetryingDual;
  const shouldMountNativeDualRef = useRef(shouldMountNativeDual);
  shouldMountNativeDualRef.current = shouldMountNativeDual;

  useEffect(() => {
    dualSessionIdRef.current += 1;
    dualCameraReady.reset();
    if (!shouldMountNativeDual && dualRetryTimerRef.current) {
      clearTimeout(dualRetryTimerRef.current);
      dualRetryTimerRef.current = null;
      setIsRetryingDual(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [shouldMountNativeDual, cameraFacing]);

  useEffect(() => {
    if (dualCameraReady.isReady && shouldMountNativeDual) {
      dualRetryCountRef.current = 0;
    }
  }, [dualCameraReady.isReady, shouldMountNativeDual]);

  useEffect(() => {
    if (!dualCameraReady.error || !shouldMountNativeDual) return;
    if (dualRetryCountRef.current < MAX_DUAL_MOUNT_RETRIES) {
      dualRetryCountRef.current += 1;
      setIsRetryingDual(true);
      if (dualRetryTimerRef.current) clearTimeout(dualRetryTimerRef.current);
      dualRetryTimerRef.current = setTimeout(() => {
        dualRetryTimerRef.current = null;
        dualCameraReady.reset();
        setIsRetryingDual(false);
      }, 400);
    } else {
      setUseSequentialDual(true);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dualCameraReady.error, shouldMountNativeDual]);

  const handleDualFrontReady = useCallback(() => {
    if (!shouldMountNativeDualRef.current) return;
    dualCameraReady.onFrontCameraReady();
  }, [dualCameraReady]);

  const handleDualBackReady = useCallback(() => {
    if (!shouldMountNativeDualRef.current) return;
    dualCameraReady.onBackCameraReady();
  }, [dualCameraReady]);

  const handleDualFrontError = useCallback((e: unknown) => {
    if (!shouldMountNativeDualRef.current) return;
    dualCameraReady.onFrontMountError(e);
  }, [dualCameraReady]);

  const handleDualBackError = useCallback((e: unknown) => {
    if (!shouldMountNativeDualRef.current) return;
    dualCameraReady.onBackMountError(e);
  }, [dualCameraReady]);
  const [isFeedFilterVisible, setIsFeedFilterVisible] = useState(false);
  const feedFilterVisibleRef = useRef(false);
  const updateFeedFilterVisibility = useCallback((visible: boolean) => {
    if (feedFilterVisibleRef.current === visible) return;
    feedFilterVisibleRef.current = visible;
    setIsFeedFilterVisible(visible);
    if (!visible) setIsFilterDropdownOpen(false);
  }, []);
  const showMemberFilter = !quickCaptureOnly && !isHistoryViewActive && (isGridViewActive || isFeedFilterVisible);
  const [isActionMenuOpen, setIsActionMenuOpen] = useState<boolean>(false);
  const [actionConfirmMode, setActionConfirmMode] = useState<'delete' | 'hide' | null>(null);
  const [isActionProcessing, setIsActionProcessing] = useState<boolean>(false);



  // Lá»c moments theo thÃ nh viÃªn Ä‘Æ°á»£c chá»n vÃ  loáº¡i bá» cÃ¡c khoáº£nh kháº¯c ngÆ°á»i dÃ¹ng Ä‘Ã£ xÃ³a/áº©n khá»i bÃªn mÃ¬nh
  const filteredMoments = useMemo(() => {
    const list = selectedMemberId === 'all'
      ? moments
      : moments.filter(
        (m: any) =>
          m.authorId === selectedMemberId ||
          m.author?.id === selectedMemberId ||
          m.userId === selectedMemberId ||
          m.user?.id === selectedMemberId
      );
    return list.filter((m: any) => !hiddenMomentIds.has(m.id));
  }, [moments, selectedMemberId, hiddenMomentIds]);

  // TÃªn thÃ nh viÃªn Ä‘ang Ä‘Æ°á»£c lá»c
  const selectedMember: any = members.find(
    (mb: any) =>
      mb.userId === selectedMemberId ||
      mb.id === selectedMemberId ||
      mb.user?.id === selectedMemberId
  );
  const selectedFilterName =
    selectedMemberId === 'all'
      ? t.chat.mentionAll
      : selectedMemberId === user?.id
        ? t.common.you
        : selectedMember?.nickname ||
          selectedMember?.user?.profile?.displayName ||
          selectedMember?.profile?.displayName ||
          selectedMember?.user?.email?.split('@')[0] ||
          t.moments.defaultAuthorName;

  // áº¢nh gáº§n nháº¥t cho nÃºt cuá»™n xuá»‘ng Lá»‹ch sá»­
  const latestFeedMoment = moments[0];
  const latestMomentPhoto = parseMomentPhotos(latestFeedMoment?.photoUrl).mainUrl;
  const latestMomentIsVideo = isMomentVideoUrl(latestMomentPhoto, latestFeedMoment?.mediaType);

  // Real Camera Shutter Action (100% Realtime, Instant & KhÃ´ng bá»‹ giáº­t nháº£y cam)
  const handleSnapPhoto = useEventCallback(async () => {
    if (!isActive || photoCaptureInProgress.current) return;
    photoCaptureInProgress.current = true;
    triggerMediumHaptic();

    try {
      if (!permission?.granted) {
        const res = await requestPermission();
        if (!res.granted) {
          showStatusNotice(t.moments.cameraCapturePermissionMsg || t.moments.cameraPermissionDenied, 'error');
          return;
        }
      }
      setIsTakingPhoto(true);

      if (isDualMode) {
        if (canUseNativeConcurrent && (!dualCameraReady.isReady || isRetryingDual || isCheckingDualSupport)) {
          return;
        }
        const nativeCapture = canUseNativeConcurrent && dualCameraReady.isReady ? takeDualPictureAsync : undefined;
        const captureNative = nativeCapture
          ? async () => {
              try {
                if (flashMode && cameraFacing === 'front') {
                  setIsScreenFlashing(true);
                  await new Promise((resolve) => setTimeout(resolve, 350));
                }
                const pair = await nativeCapture({ quality: 0.78 });
                if (!pair?.frontUri || !pair.backUri) return null;
                return cameraFacing === 'back'
                  ? { mainUri: pair.backUri, pipUri: pair.frontUri }
                  : { mainUri: pair.frontUri, pipUri: pair.backUri };
              } finally {
                setIsScreenFlashing(false);
              }
            }
          : undefined;

        const initialFacing = cameraFacing;
        const pair = await captureDualMoment(captureNative, async (part) => {
          const facing = part === 'main' ? initialFacing : initialFacing === 'front' ? 'back' : 'front';
          let camera = part === 'main' && cameraRef.current === readyPhotoCamera.current
            ? cameraRef.current
            : null;

          try {
            if (!camera) {
              const session = ++cameraSessionCounter.current;
              const step = createPendingDualStep<CameraView>(6000);
              pendingCamera.current = { session, step };
              setUseSequentialDual(true);
              setCameraFacing(facing);
              setCameraSession(session);
              camera = await step.promise;
            }
            if (flashMode && facing === 'front') {
              setIsScreenFlashing(true);
              await new Promise((resolve) => setTimeout(resolve, 350));
            }
            const photo = await camera.takePictureAsync({ quality: 0.78, exif: false, skipProcessing: false });
            if (!photo?.uri) throw new Error('Dual capture returned no photo');
            return photo.uri;
          } finally {
            pendingCamera.current = null;
            setIsScreenFlashing(false);
          }
        });

        setCameraFacing(initialFacing);
        if (!pair.mainUri || !pair.pipUri) {
          setDualCaptureFailure({ mainUri: pair.mainUri });
          return;
        }
        setCapturedPhotoUrl(pair.mainUri);
        setDualPipPhotoUrl(pair.pipUri);
        setCapturedMediaType('IMAGE');
      } else if (cameraRef.current) {
        // Normal Mode: Chụp bằng expo-camera
        if (flashMode && cameraFacing === 'front') {
          // Bật Screen Flash (sáng màn hình) 350ms để cảm biến thu sáng mặt
          setIsScreenFlashing(true);
          await new Promise((r) => setTimeout(r, 350));
        }

        const photo = await cameraRef.current.takePictureAsync({
          quality: 0.78,
          exif: false,
          skipProcessing: false,
        });

        await new Promise((r) => setTimeout(r, 100));
        setIsScreenFlashing(false);

        const mainUrl = photo?.uri;
        if (mainUrl) {
          setCapturedPhotoUrl(mainUrl);
          setDualPipPhotoUrl(null);
          setCapturedMediaType('IMAGE');
        }
      }
    } catch (err: any) {
      setIsScreenFlashing(false);
      console.warn('Real camera capture error:', err);
      showStatusNotice(t.moments.cameraCaptureError, 'error');
    } finally {
      photoCaptureInProgress.current = false;
      setIsTakingPhoto(false);
      setIsScreenFlashing(false);
    }
  });

  const handleStopRecording = useEventCallback(() => {
    const recording = recordingRef.current;
    if (!recording || recording.stopping) return;
    recording.stopRequested = true;
    recording.stopping = true;
    recordingStateRef.current = 'stopping';
    recordingProgressAnim.stopAnimation();
    recordingProgressAnim.setValue(0);
    try {
      recording.camera.stopRecording();
    } catch (err) {
      console.warn('stopRecording error:', err);
      recordingStateRef.current = 'idle';
      recordingRef.current = null;
      setIsRecordingVideo(false);
    }
  });

  const switchToVideoMode = useEventCallback(async () => {
    if (recordingStateRef.current !== 'idle' || recordingRef.current || isDualMode) return;
    const request = ++recordingRequestRef.current;
    if (!permission?.granted) {
      const result = await requestPermission();
      if (request !== recordingRequestRef.current) return;
      if (!result.granted) {
        showStatusNotice(t.moments.cameraVideoPermissionMsg);
        return;
      }
    }
    if (request === recordingRequestRef.current && recordingStateRef.current === 'idle') {
      triggerMediumHaptic();
      setCaptureMode('video');
    }
  });

  const startVideoRecording = useEventCallback(async () => {
    const camera = cameraRef.current;
    if (
      !camera ||
      !isActive ||
      isDualMode ||
      captureMode !== 'video' ||
      recordingStateRef.current !== 'idle' ||
      recordingRef.current
    ) {
      return;
    }
    if (Platform.OS === 'android' && readyPhotoCamera.current !== camera) {
      return;
    }

    recordingStateRef.current = 'recording';
    recordingRef.current = { camera, started: false, stopRequested: false, stopping: false };
    try {
      setIsRecordingVideo(true);

      // Animate circular progress ring smoothly over 5 seconds
      recordingProgressAnim.setValue(0);
      Animated.timing(recordingProgressAnim, {
        toValue: 1,
        duration: 5000,
        easing: Easing.linear,
        useNativeDriver: false,
      }).start();

      const videoResult = await camera.recordAsync({
        maxDuration: 5,
        progressUpdateInterval: 0.1,
        ...(Platform.OS === 'ios' ? { codec: 'avc1' } : {}),
      });
      if (cameraRef.current !== camera) return;
      if (videoResult?.uri) {
        setCapturedPhotoUrl(videoResult.uri);
        setCapturedMediaType('VIDEO');
        setDualPipPhotoUrl(null);
      } else {
        showStatusNotice(t.moments.videoRecordingError, 'error');
      }
    } catch (error) {
      if (cameraRef.current === camera) {
        console.warn('Moment video recording failed:', error);
        showStatusNotice(t.moments.videoRecordingError, 'error');
      }
    } finally {
      recordingStateRef.current = 'idle';
      recordingRef.current = null;
      setIsRecordingVideo(false);
      recordingProgressAnim.stopAnimation();
      recordingProgressAnim.setValue(0);
    }
  });

  const handleFlipCamera = () => {
    setCameraFacing((prev) => {
      const next = prev === 'front' ? 'back' : 'front';
      const nextZoom = next === 'front' ? 0.06 : 0.12;
      cameraZoomRef.current = nextZoom;
      pinchStartZoomRef.current = nextZoom;
      setCameraZoom(nextZoom);
      return next;
    });
  };

  const handleToggleFlash = () => {
    setFlashMode((prev) => !prev);
  };

  const handleToggleZoom = useEventCallback(() => {
    triggerSelectionHaptic();
    if (cameraFacing === 'front') {
      // Cam trÆ°á»›c:
      // - Náº¿u Ä‘ang á»Ÿ gÃ³c rá»™ng < 1x (dÆ°á»›i 1x lÃ  dáº¡ng khung): báº¥m chuyá»ƒn lÃªn 1x (0.06 - ghi sá»‘ '1x')
      // - Náº¿u Ä‘ang á»Ÿ 1x trá»Ÿ lÃªn: báº¥m chuyá»ƒn xuá»‘ng gÃ³c rá»™ng hÆ¡n (0.0 - dáº¡ng khung)
      setCameraZoom((prev) => {
        const nextZoom = prev < 0.04 ? 0.06 : 0.0;
        cameraZoomRef.current = nextZoom;
        return nextZoom;
      });
    } else {
      setCameraZoom((prev) => {
        const nextZoom = prev <= 0.05 ? 0.12 : 0.0;
        cameraZoomRef.current = nextZoom;
        return nextZoom;
      });
    }
  });

  const handleToggleDualMode = useEventCallback(() => {
    triggerSelectionHaptic();
    if (cameraHandoffTimerRef.current) {
      clearTimeout(cameraHandoffTimerRef.current);
      cameraHandoffTimerRef.current = null;
    }
    // Pause camera mount briefly so AVCaptureSession / AVCaptureMultiCamSession
    // releases hardware cleanly before the target camera mode claims the sensors.
    setIsCameraHandoffPending(true);
    setIsDualMode((prev) => {
      const next = !prev;
      if (next) {
        if (dualRetryTimerRef.current) {
          clearTimeout(dualRetryTimerRef.current);
          dualRetryTimerRef.current = null;
        }
        dualRetryCountRef.current = 0;
        setIsRetryingDual(false);
        setUseSequentialDual(false);
        dualCameraReady.reset();
      }
      return next;
    });
    cameraHandoffTimerRef.current = setTimeout(() => {
      cameraHandoffTimerRef.current = null;
      setIsCameraHandoffPending(false);
    }, 180);
  });

  const handleRetake = () => {
    if (momentSendInProgress.current) return;
    setOutgoingDraft((draft) => draft?.uploadFailed ? null : draft);
    momentDraftId.current = null;
    draftUploads.current = {};
    setCapturedPhotoUrl(null);
    setDualPipPhotoUrl(null);
    setCaptionText('');
    setReplyingToAuthor(null);
    setCapturedMediaType('IMAGE');
    setIsRecordingVideo(false);
    capturedLocationRef.current = null;
    locationPromiseRef.current = null;
  };

  const handleSendMoment = useEventCallback(async () => {
    if (!capturedPhotoUrl || targetCircleIds.length === 0 || momentSendInProgress.current) return;
    momentSendInProgress.current = true;
    setIsSendingMoment(true);
    const startedAt = performance.now();
    const isVideo = capturedMediaType === 'VIDEO';
    let locationTimeout: ReturnType<typeof setTimeout> | undefined;

    try {
      const draftId = momentDraftId.current ?? 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (part) => {
        const random = Math.floor(Math.random() * 16);
        return (part === 'x' ? random : (random & 3) | 8).toString(16);
      });
      momentDraftId.current = draftId;
      const pip = !isVideo ? dualPipPhotoUrl : null;
      let preparedParts = 0;
      const uploadBreakdown: Partial<Record<'main' | 'pip', MomentUploadBreakdown & { prepareWaitMs: number } | { cached: true }>> = {};
      if (!quickCaptureOnly) {
        setOutgoingDraft({ id: draftId, circleId, mainUri: capturedPhotoUrl, pipUri: pip, corner: pipCornerIndex, isVideo });
        setSelectedMemberId('all');
        await new Promise<void>((resolve) => requestAnimationFrame(() => {
          scrollToFirstMoment();
          resolve();
        }));
      }
      const locationAtSend = capturedLocationRef.current;
      const pendingLocation = locationPromiseRef.current;
      const sendLocation = !locationAtSend && pendingLocation ? Promise.race([
        pendingLocation,
        new Promise<null>((resolve) => {
          locationTimeout = setTimeout(() => resolve(null), 1500);
        }),
      ]) : Promise.resolve(locationAtSend);
      const uploadPart = async (part: 'main' | 'pip', uri: string, contentType: string, fileName?: string) => {
        const cached = draftUploads.current[part];
        if (cached) {
          if (__DEV__) uploadBreakdown[part] = { cached: true };
          return cached;
        }
        const prepareStartedAt = performance.now();
        const uploadUri = isVideo ? uri : await prepareSquarePhoto(uri);
        const prepareWaitMs = Math.round(performance.now() - prepareStartedAt);
        if (uploadUri !== uri) preparedParts += 1;
        const onTiming = __DEV__ ? (timing: MomentUploadBreakdown) => {
          uploadBreakdown[part] = { prepareWaitMs, ...timing };
        } : undefined;
        const uploaded = await uploadMobileMedia({
          folder: 'moments',
          uri: uploadUri,
          contentType,
          fileName,
          momentDraftId: isVideo ? undefined : draftId,
          momentPart: isVideo ? undefined : part,
          onTiming,
        });
        draftUploads.current[part] = uploaded;
        return uploaded;
      };
      const isQuickTime = isVideo && /[.]mov(?:[?#]|$)/i.test(capturedPhotoUrl);
      const isWebM = isVideo && /[.]webm(?:[?#]|$)/i.test(capturedPhotoUrl);
      const uploads = await Promise.allSettled([
        uploadPart('main', capturedPhotoUrl, isQuickTime ? 'video/quicktime' : isWebM ? 'video/webm' : isVideo ? 'video/mp4' : 'image/jpeg',
          isQuickTime ? 'moment.mov' : undefined),
        pip ? uploadPart('pip', pip, 'image/jpeg') : null,
      ]);
      const [mainUpload, pipUpload] = uploads;
      if (mainUpload.status === 'rejected') throw mainUpload.reason;
      if (pipUpload.status === 'rejected') throw pipUpload.reason;
      const uploadedMain = mainUpload.value;
      const uploadedPipUrl = pipUpload.value?.publicUrl;
      const mediaUploadedAt = performance.now();

      const finalPhotoUrl = uploadedPipUrl
        ? `${uploadedMain.publicUrl}#pip=${encodeURIComponent(`${uploadedPipUrl}#corner=${pipCornerIndex}`)}`
        : uploadedMain.publicUrl;

      // The location lookup and its deadline run concurrently with the media uploads.
      const locData = locationPromiseRef.current === pendingLocation
        ? capturedLocationRef.current ?? await sendLocation
        : locationAtSend;

      const createStartedAt = performance.now();
      const created = await createMomentMutation.mutateAsync({
        clientDraftId: draftId,
        photoUrl: finalPhotoUrl,
        mediaType: capturedMediaType,
        caption: buildMomentCaption(captionText, replyingToAuthor, t.moments),
        locationName: locData?.locationName || null,
        address: locData?.address || null,
        latitude: locData?.latitude ?? null,
        longitude: locData?.longitude ?? null,
        circleIds: targetCircleIds,
      });
      if (__DEV__) {
        console.debug('[Moments] Post timing (ms)', {
          draft: draftId.slice(0, 8),
          media: pip ? 'dual' : isVideo ? 'video' : 'image',
          preparedParts,
          upload: Math.round(mediaUploadedAt - startedAt),
          create: Math.round(performance.now() - createStartedAt),
          total: Math.round(performance.now() - startedAt),
          status: created.processingStatus,
          parts: uploadBreakdown,
        });
      }
      setCapturedPhotoUrl(null);
      setDualPipPhotoUrl(null);
      setCaptionText('');
      setReplyingToAuthor(null);
      setCapturedMediaType('IMAGE');
      capturedLocationRef.current = null;
      locationPromiseRef.current = null;
      if (quickCaptureOnly) {
        momentSendInProgress.current = false;
        momentDraftId.current = null;
        draftUploads.current = {};
        setSelectAllCircles(true);
        setSelectedCircleIds([]);
        void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
        onQuickMomentSent?.();
      } else {
        setOutgoingDraft((draft) => draft?.id === draftId ? { ...draft, serverId: created.id } : draft);
      }
    } catch (err: any) {
      momentSendInProgress.current = false;
      setOutgoingDraft((draft) => draft?.id === momentDraftId.current ? { ...draft, uploadFailed: true } : draft);
      showStatusNotice(err?.message || t.common.unknownError, 'error');
    } finally {
      clearTimeout(locationTimeout);
      setIsSendingMoment(false);
    }
  });


  const handleSetScrollEnabled = useCallback((enabled: boolean) => {
    if (enabled) {
      releaseHorizontalLock('feed-pip');
    } else {
      acquireHorizontalLock('feed-pip');
    }
    (flatListRef.current as any)?.setNativeProps?.({ scrollEnabled: enabled });
  }, [acquireHorizontalLock, releaseHorizontalLock]);

  const handleCornerChange = useCallback((momentId: string, newCorner: number) => {
    setViewerPipCorners((prev) => ({
      ...prev,
      [momentId]: newCorner,
    }));
  }, []);

  const handleSwap = useCallback((momentId: string) => {
    setSwappedMoments((prev) => ({
      ...prev,
      [momentId]: !prev[momentId],
    }));
  }, []);

  const handleSelectReactors = useCallback((moment: any) => {
    setSelectedMomentForReactors(moment);
  }, []);

  const handleCancelChatReply = useCallback(() => {
    setActiveReplyMomentId(null);
    setChatReplyText('');
    Keyboard.dismiss();
  }, []);

  const handleReplyWithPhoto = useCallback((authorName: string) => {
    setReplyingToAuthor(authorName);
    flatListRef.current?.scrollToIndex({ index: 0, animated: true });
    setCurrentPageIndex(0);
  }, []);

  const handleOpenChatReply = useCallback((momentId: string) => {
    setActiveReplyMomentId((prev) => {
      if (prev === momentId) {
        Keyboard.dismiss();
        return null;
      }
      return momentId;
    });
    setChatReplyText('');
  }, []);

  const handleSendChatReply = useCallback(async (momentId: string) => {
    if (!circleId || !momentId || !chatReplyText.trim() || replyMomentMutation.isPending) return;

    try {
      await replyMomentMutation.mutateAsync({
        momentId,
        message: chatReplyText.trim(),
        circleId,
      });
      setActiveReplyMomentId(null);
      setChatReplyText('');
      Keyboard.dismiss();
      showStatusNotice(t.moments.replySuccess, 'success');
    } catch (err: any) {
      showStatusNotice(err?.message || t.common.unknownError, 'error');
    }
  }, [chatReplyText, replyMomentMutation, circleId, showStatusNotice, t.moments.replySuccess, t.common.unknownError]);

  const handleReactMoment = useCallback((momentId: string, emoji: string) => {
    const target = moments.find((it: any) => it.id === momentId);
    if (target && (target.authorId === user?.id || (target as any).userId === user?.id)) {
      return;
    }
    reactMomentMutation.mutate({ momentId, emoji });
  }, [moments, user?.id, reactMomentMutation]);

  const scrollToFirstMoment = () => {
    setIsFilterDropdownOpen(false);
    flatListRef.current?.scrollToIndex({ index: 1, animated: true });
    setCurrentPageIndex(1);
  };

  const scrollToCamera = useEventCallback(() => {
    setIsFilterDropdownOpen(false);
    flatListRef.current?.scrollToIndex({ index: 0, animated: true });
    setCurrentPageIndex(0);
    if (!flatListRef.current) updateFeedFilterVisibility(false);
  });

  const previewPhoto = capturedPhotoUrl || null;
  const visibleDraft = outgoingDraft?.circleId === circleId ? outgoingDraft : null;

  // Prepare full feed items (Page 0 = Camera, Page 1..N = Filtered Moments or Empty)
  const feedItems: FeedItem[] = useMemo(() => {
    if (quickCaptureOnly) {
      return [{ type: 'camera', id: 'camera-view' }];
    }
    return [
      { type: 'camera', id: 'camera-view' },
      ...(visibleDraft ? [{ type: 'draft' as const, id: visibleDraft.id, data: visibleDraft }] : []),
      ...(filteredMoments.length === 0
        ? visibleDraft ? [] : [{ type: 'empty' as const, id: 'empty-view' }]
        : filteredMoments.map((m: any, idx: number) => ({
          type: 'moment' as const,
          id: m.id || `moment-${idx}`,
          data: m,
          index: idx,
        }))),
    ];
  }, [quickCaptureOnly, filteredMoments, visibleDraft]);

  useEffect(() => {
    if (!targetMomentId?.id) return;
    if (controlledHistoryActive && onHistoryActiveChange) {
      onHistoryActiveChange(false);
    }
    const idx = feedItems.findIndex(
      (item) => item.type === 'moment' && item.data?.id === targetMomentId.id,
    );
    if (idx < 0) return;
    setCurrentPageIndex(idx);
    const frame = requestAnimationFrame(() => {
      flatListRef.current?.scrollToIndex({ index: idx, animated: false });
    });
    return () => cancelAnimationFrame(frame);
  }, [targetMomentId?.id, targetMomentId?.request, feedItems, controlledHistoryActive, onHistoryActiveChange]);

  // Active Moment / Photo Resolution for Action Menu (Há»— trá»£ nháº¥n giá»¯ áº£nh báº¥t ká»³ hoáº·c áº£nh trang hiá»‡n táº¡i)
  const currentFeedItem = feedItems[currentPageIndex] || feedItems[0];
  const getArtwork = (moment: MomentEntity | undefined) => {
    if (!moment?.id) return null;
    const { mainUrl, pipUrl, cornerIndex } = parseMomentPhotos(moment.photoUrl);
    const swapped = Boolean(swappedMoments[moment.id] && pipUrl);
    const uri = swapped ? pipUrl! : mainUrl;
    if (!uri || isMomentVideoUrl(uri, swapped ? undefined : moment.mediaType)) return null;
    return { id: moment.id, uri, pipUri: swapped ? mainUrl : pipUrl, corner: viewerPipCorners[moment.id] ?? cornerIndex };
  };

  const openFeedMoment = (moment: MomentEntity | undefined) => {
    const index = moment
      ? feedItems.findIndex((item) => item.type === 'moment' && item.data?.id === moment.id)
      : -1;
    void move('feed', index > 0 ? getArtwork(moment) : null, () => {
      const page = index > 0 ? index : Math.min(currentPageIndex, feedItems.length - 1);
      setCurrentPageIndex(page);
      updateFeedFilterVisibility(page > 0);
      setIsGridViewActive(false);
    });
  };

  const toggleGrid = () => {
    if (isHistoryViewActive) {
      setIsHistoryViewActive(false);
      setInitialGridRow(0);
      setIsGridViewActive(true);
      return;
    }

    const currentMoment = currentFeedItem.type === 'moment' ? currentFeedItem.data : undefined;
    if (isGridViewActive) {
      openFeedMoment(currentMoment);
      return;
    }

    const gridIndex = filteredMoments.findIndex((moment: MomentEntity) => moment.id === currentMoment?.id);
    void move('grid', getArtwork(currentMoment), () => {
      setInitialGridRow(Math.floor(Math.max(gridIndex, 0) / 3));
      setIsGridViewActive(true);
    });
  };

  const targetActionMoment = selectedMomentForAction || (currentFeedItem.type === 'moment' ? currentFeedItem.data : null);

  const currentActivePhotoUrl = targetActionMoment
    ? targetActionMoment.photoUrl || targetActionMoment.imageUrl
    : (currentFeedItem.type === 'moment'
      ? currentFeedItem.data?.photoUrl || currentFeedItem.data?.imageUrl
      : previewPhoto);

  const currentAuthorName = targetActionMoment
    ? resolveAuthorDisplayName(targetActionMoment.authorId || targetActionMoment.author?.id || targetActionMoment.user?.id, targetActionMoment.author || targetActionMoment.user, members)
    : (currentFeedItem.type === 'moment'
      ? resolveAuthorDisplayName(currentFeedItem.data?.authorId || currentFeedItem.data?.author?.id || currentFeedItem.data?.user?.id, currentFeedItem.data?.author || currentFeedItem.data?.user, members)
      : user?.profile?.displayName || t.common.you);

  const prepareExportImageUri = async (
    selection?: MomentImageSelection,
    compatibleVideoUrl?: string,
  ): Promise<{ uri: string; kind: 'single' | 'dual' | 'video' } | null> => {
    let rawMainUrl: string | null = null;
    let rawPipUrl: string | null = null;
    let exportCorner = 1;
    let caption: string | null = null;
    let mediaType = selection?.mediaType;

    if (compatibleVideoUrl) {
      rawMainUrl = compatibleVideoUrl;
      mediaType = 'VIDEO';
    } else if (selection) {
      rawMainUrl = selection.mainUrl;
      rawPipUrl = selection.pipUrl;
      exportCorner = selection.cornerIndex;
      caption = selection.caption;
    } else if (targetActionMoment) {
      mediaType = targetActionMoment.mediaType;
      const rawSrc = targetActionMoment.photoUrl || targetActionMoment.imageUrl;
      if (!rawSrc) return null;
      const parsed = parseMomentPhotos(rawSrc);
      const isSwapped = Boolean(swappedMoments[targetActionMoment.id]);
      rawMainUrl = isSwapped ? (parsed.pipUrl || parsed.mainUrl) : parsed.mainUrl;
      rawPipUrl = isSwapped ? parsed.mainUrl : parsed.pipUrl;
      exportCorner = viewerPipCorners[targetActionMoment.id] ?? parsed.cornerIndex ?? 1;
      caption = targetActionMoment.caption || null;
    } else if (currentFeedItem.type === 'moment' && currentFeedItem.data) {
      mediaType = currentFeedItem.data.mediaType;
      const rawSrc = currentFeedItem.data.photoUrl || currentFeedItem.data.imageUrl;
      if (!rawSrc) return null;
      const parsed = parseMomentPhotos(rawSrc);
      const isSwapped = Boolean(swappedMoments[currentFeedItem.data.id]);
      rawMainUrl = isSwapped ? (parsed.pipUrl || parsed.mainUrl) : parsed.mainUrl;
      rawPipUrl = isSwapped ? parsed.mainUrl : parsed.pipUrl;
      exportCorner = viewerPipCorners[currentFeedItem.data.id] ?? parsed.cornerIndex ?? 1;
      caption = currentFeedItem.data.caption || null;
    } else if (previewPhoto) {
      mediaType = capturedMediaType;
      rawMainUrl = previewPhoto;
      rawPipUrl = dualPipPhotoUrl || null;
      exportCorner = pipCornerIndex ?? 1;
      caption = captionText.trim() || null;
    }

    if (!rawMainUrl) return null;

    const resolvedMainUrl = resolveMobileMediaUrl(rawMainUrl);
    const resolvedPipUrl = rawPipUrl ? resolveMobileMediaUrl(rawPipUrl) : null;

    // Helper an toÃ n: Náº¿u Ä‘Ã£ lÃ  URI cá»¥c bá»™ file:// thÃ¬ dÃ¹ng luÃ´n; náº¿u lÃ  URL máº¡ng thÃ¬ táº£i vá» vá»›i idempotent: true
    const ensureLocalFileUri = async (url: string, prefix: string): Promise<string> => {
      if (!url) return '';
      if (url.startsWith('file://')) {
        return url;
      }
      const pathname = url.split(/[?#]/, 1)[0] ?? '';
      const extension = /[.](mp4|m4v|mov|webm|gif|png|heic|webp|jpe?g)$/i.exec(pathname)?.[1]?.toLowerCase();
      const expected = extension ?? (prefix === 'moment_video' ? 'mp4' : 'jpg');
      const name = `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
      const target = new File(Paths.cache, `${name}.${expected}`);
      let response = await downloadAsync(url, target.uri);
      const isPreparing = () => response.status === 202 || Object.entries(response.headers ?? {}).some(
        ([name, value]) => name.toLowerCase() === 'is-intermediate-response' && value === 'true',
      );
      for (let retry = 0; compatibleVideoUrl && isPreparing() && retry < 8; retry++) {
        await new Promise((resolve) => setTimeout(resolve, 1500));
        response = await downloadAsync(url, target.uri);
      }
      if (isPreparing() || response.status < 200 || response.status >= 300 || !target.size) {
        throw new Error('Moment media download failed');
      }

      // Older Moment URLs can describe a QuickTime or WebM clip as MP4.
      const header = await readAsStringAsync(target.uri, {
        encoding: EncodingType.Base64,
        position: 0,
        length: Math.min(6, target.size),
      });
      let actual = expected;
      let hasMp4Header = false;
      if (header === 'R0lGODdh' || header === 'R0lGODlh') {
        actual = 'gif';
      } else if (/^GkXfo[w-z0-9+/]/.test(header)) {
        actual = 'webm'; // EBML signature: 1a 45 df a3.
      } else if (prefix === 'moment_video' && target.size >= 12) {
        const fileTypeBox = await readAsStringAsync(target.uri, {
          encoding: EncodingType.Base64,
          position: 4,
          length: 8,
        });
        if (fileTypeBox === 'ZnR5cHF0ICA=') actual = 'mov'; // ftypqt .
        else if (/^ZnR5c[A-P]/.test(fileTypeBox)) {
          actual = 'mp4'; // ftyp.
          hasMp4Header = true;
        }
      }

      if (compatibleVideoUrl && !hasMp4Header) throw new Error('MP4 rendition is unavailable');
      if (actual === expected) return target.uri;
      const renamed = new File(Paths.cache, `${name}.${actual}`);
      await target.move(renamed);
      return renamed.uri;
    };

    if (isMomentVideoUrl(resolvedMainUrl, mediaType)) {
      return { uri: await ensureLocalFileUri(resolvedMainUrl, 'moment_video'), kind: 'video' };
    }

    // Náº¿u khÃ´ng cÃ³ áº£nh phá»¥ PiP (áº¢nh Ä‘Æ¡n): táº£i áº£nh chÃ­nh vá» lÆ°u/chia sáº» ngay
    if (!resolvedPipUrl) {
      return { uri: await ensureLocalFileUri(resolvedMainUrl, 'moment_single'), kind: 'single' };
    }

    // Náº¿u lÃ  áº£nh Dual (cÃ³ cáº£ áº£nh trÆ°á»›c vÃ  sau): GhÃ©p thÃ nh 1 áº£nh duy nháº¥t (Hybrid export)
    try {
      const uri = await composeDualMoment(
        { mainUri: resolvedMainUrl, pipUri: resolvedPipUrl },
        (uri, part) => ensureLocalFileUri(uri, 'moment_' + part),
        async ({ mainUri, pipUri }) => {
          const id = ++compositeSequence.current;
          const step = createDualImageReadiness(2500);
          pendingComposite.current = { id, step };
          setExportingCompositeData({ id, mainUri, pipUri, cornerIndex: exportCorner, caption });
          await step.promise;
        },
        async () => {
          await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));
          if (!compositeCaptureViewRef.current) throw new Error('Dual composite view is unavailable');
          const options = { format: 'jpg', quality: 0.96, result: 'tmpfile' } as const;
          try {
            return await captureRef(compositeCaptureViewRef, { ...options, useRenderInContext: true });
          } catch {
            return captureRef(compositeCaptureViewRef, options);
          }
        },
      );
      if (!uri) throw new Error('Dual composite capture returned no file');
      return { uri, kind: 'dual' };
    } catch {
      throw new DualMomentExportError();
    } finally {
      pendingComposite.current = null;
      setExportingCompositeData(null);
    }
  };

  const handleSaveImage = async (selection?: MomentImageSelection): Promise<MomentSaveResult> => {
    if (saveInProgress.current) return 'failed';
    saveInProgress.current = true;
    setIsActionMenuOpen(false);
    setActionConfirmMode(null);
    setIsActionProcessing(true);

    try {
      const requiresWritePermission = Platform.OS === 'ios' ||
        (Platform.OS === 'android' && Number(Platform.Version) < 33);
      if (requiresWritePermission && !(await MediaLibrary.requestPermissionsAsync(true)).granted) {
        if (!selection) showStatusNotice(t.moments.libraryPermissionMsg, 'error');
        return 'permissionDenied';
      }

      const compatibleVideoUrl = selection?.photoLibraryVideoUrl ?? targetActionMoment?.photoLibraryVideoUrl;
      const rawUrl = selection?.mainUrl ?? targetActionMoment?.photoUrl;
      const shouldConvertFirst = Boolean(compatibleVideoUrl && Platform.OS === 'ios' && /[.]webm(?:[?#]|$)/i.test(rawUrl ?? ''));
      const exported = shouldConvertFirst ? null : await prepareExportImageUri(selection).catch((error) => {
        if (error instanceof DualMomentExportError) throw error;
        return null;
      });

      if (exported && !(Platform.OS === 'ios' && /[.]webm$/i.test(exported.uri))) {
        try {
          await MediaLibrary.saveToLibraryAsync(exported.uri);
          const result = getMomentSaveResult(exported.kind);
          if (!selection) {
            const label = result === 'savedDual' ? t.moments.dualSaveSuccess
              : result === 'savedSingle' ? t.moments.singleSaveSuccess
                : t.moments.saveToDeviceSuccess;
            showStatusNotice(label, 'success');
          }
          return result;
        } catch (error) {
          if (exported.kind === 'dual') throw new DualMomentExportError();
          if (!compatibleVideoUrl) throw error;
        }
      }

      if (compatibleVideoUrl) {
        const converted = await prepareExportImageUri(selection, compatibleVideoUrl).catch(() => null);
        if (converted) {
          await MediaLibrary.saveToLibraryAsync(converted.uri);
          if (!selection) showStatusNotice(t.moments.saveToDeviceSuccess, 'success');
          return 'saved';
        }
      }

      if (compatibleVideoUrl || exported) {
        if (!selection) showStatusNotice(t.moments.saveVideoNotReady, 'error');
        return 'videoNotReady';
      }

      if (!selection) showStatusNotice(t.moments.saveDownloadError, 'error');
      return 'downloadFailed';
    } catch (error) {
      if (error instanceof DualMomentExportError) {
        if (!selection) showStatusNotice(t.moments.dualSaveFailed);
        return 'dualFailed';
      }
      if (!selection) showStatusNotice(t.moments.saveToDeviceError, 'error');
      return 'failed';
    } finally {
      saveInProgress.current = false;
      setIsActionProcessing(false);
    }
  };

  const handleRequestDeleteMoment = () => {
    if (!targetActionMoment) return;
    const isOwn =
      targetActionMoment.authorId === user?.id ||
      targetActionMoment.author?.id === user?.id ||
      targetActionMoment.userId === user?.id;
    setActionConfirmMode(isOwn ? 'delete' : 'hide');
  };

  const handleConfirmDeleteMoment = async () => {
    if (!targetActionMoment || isActionProcessing) return;
    const momentId = targetActionMoment.id;
    if (actionConfirmMode === 'delete') {
      try {
        setIsActionProcessing(true);
        await deleteMomentMutation.mutateAsync(momentId);
        setIsActionMenuOpen(false);
        setSelectedMomentForAction(null);
        setActionConfirmMode(null);
        showStatusNotice(t.moments.deleteSuccess, 'success');
        setTimeout(() => {
          flatListRef.current?.scrollToIndex({ index: 0, animated: true });
          setCurrentPageIndex(0);
        }, 200);
      } catch (err: any) {
        showStatusNotice(err?.message || t.moments.deleteMomentError, 'error');
      } finally {
        setIsActionProcessing(false);
      }
    } else if (actionConfirmMode === 'hide') {
      await hideMomentLocally(momentId);
      setIsActionMenuOpen(false);
      setSelectedMomentForAction(null);
      setActionConfirmMode(null);
      showStatusNotice(t.moments.momentDeletedForMe, 'success');
      setTimeout(() => {
        flatListRef.current?.scrollToIndex({ index: 0, animated: true });
        setCurrentPageIndex(0);
      }, 200);
    }
  };

  const handleOpenActionMenuForMoment = useCallback((momentItem?: any) => {
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
    if (momentItem) {
      setSelectedMomentForAction(momentItem);
    }
    setActionConfirmMode(null);
    setIsActionMenuOpen(true);
  }, []);

  const getItemLayout = useCallback(
    (_: any, index: number) => ({
      length: listHeight,
      offset: listHeight * index,
      index,
    }),
    [listHeight]
  );

  const handleFeedScroll = useCallback((event: NativeSyntheticEvent<NativeScrollEvent>) => {
    if (listHeight > 0) {
      updateFeedFilterVisibility(event.nativeEvent.contentOffset.y >= listHeight / 2);
    }
  }, [listHeight, updateFeedFilterVisibility]);

  const handleScrollEnd = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    if (listHeight <= 0) return;
    const y = e.nativeEvent.contentOffset.y;
    const page = Math.round(y / listHeight);
    updateFeedFilterVisibility(page > 0);
    if (page !== currentPageIndex && page >= 0 && page < feedItems.length) {
      setCurrentPageIndex(page);
      setIsFilterDropdownOpen(false);
    }
  };

  const handleSelectFilter = (memberId: string | 'all') => {
    setSelectedMemberId(memberId);
    setIsFilterDropdownOpen(false);
    if (!isGridViewActive) {
      requestAnimationFrame(scrollToFirstMoment);
    }
  };

  const renderFeedItem = useCallback(
    ({ item }: { item: FeedItem; index: number }) => {
    if (item.type === 'camera') {
      return (
        <View style={[styles.pageContainer, { width: windowWidth, height: listHeight }]}>
          <Animated.View
            style={[
              styles.cameraContent,
              { zIndex: 1, transform: [{ translateY: keyboardShiftAnim }] },
            ]}
          >
            {/* Replying Badge when user is replying to a moment */}
            {replyingToAuthor && (
              <View
                style={[
                  styles.replyingBadge,
                  {
                    backgroundColor: isDark ? 'rgba(255,255,255,0.08)' : colors.wash,
                    borderWidth: 1,
                    borderColor: colors.hairline,
                    marginBottom: 8,
                  },
                ]}
              >
                <MessageCircle size={13} color={colors.sage} />
                <Text style={[styles.replyingBadgeText, { color: colors.text }]}>
                  {t.moments.replyToAuthorPrefix.replace('{author}', replyingToAuthor)}
                </Text>
                <TouchableOpacity onPress={() => setReplyingToAuthor(null)} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
                  <X size={13} color={colors.subtle} />
                </TouchableOpacity>
              </View>
            )}

            {/* Moment 1:1 Viewfinder Window (To sÃ¡t viá»n, há»— trá»£ zoom báº±ng 2 ngÃ³n tay) */}
            <View
              {...cameraPinchPanResponder.panHandlers}
              onTouchStart={(evt) => {
                acquireHorizontalLock('window');
                if ((evt.nativeEvent?.touches?.length ?? 0) >= 2) {
                  (flatListRef.current as any)?.setNativeProps?.({ scrollEnabled: false });
                  setIsPinchingCamera(true);
                }
              }}
              onTouchMove={(evt) => {
                if ((evt.nativeEvent?.touches?.length ?? 0) >= 2) {
                  (flatListRef.current as any)?.setNativeProps?.({ scrollEnabled: false });
                }
              }}
              onTouchEnd={(evt) => {
                const touchCount = evt.nativeEvent?.touches?.length ?? 0;
                if (touchCount < 2) {
                  (flatListRef.current as any)?.setNativeProps?.({ scrollEnabled: !quickCaptureOnly });
                  setIsPinchingCamera(false);
                }
                if (touchCount === 0) {
                  releaseHorizontalLock('window');
                }
              }}
              onTouchCancel={() => {
                (flatListRef.current as any)?.setNativeProps?.({ scrollEnabled: !quickCaptureOnly });
                setIsPinchingCamera(false);
                releaseHorizontalLock('window');
              }}
              style={[
                styles.momentWindow,
                {
                  width: momentFrameSize,
                  height: momentFrameSize,
                  backgroundColor: MOBILE_PALETTE.token_18181B,
                  borderColor: colors.hairline,
                },
              ]}
            >
              {capturedPhotoUrl ? (
                <>
                  {capturedMediaType === 'VIDEO' ? (
                    <MomentVideoPlayer uri={capturedPhotoUrl} style={styles.momentWindowImage} />
                  ) : (
                    <RNImage source={{ uri: capturedPhotoUrl }} style={styles.momentWindowImage} resizeMode="cover" />
                  )}
                  {/* Náº¿u chá»¥p á»Ÿ cháº¿ Ä‘á»™ Dual Cam, hiá»ƒn thá»‹ áº£nh PiP táº¡i Ä‘Ãºng gÃ³c Ä‘Ã£ chá»n lÃºc chá»¥p, há»— trá»£ vuá»‘t Ä‘á»•i gÃ³c vÃ  cháº¡m Ä‘á»•i trÆ°á»›c/sau */}
                  {dualPipPhotoUrl && capturedMediaType !== 'VIDEO' && (
                    <Animated.View
                      {...pipSwipePanResponder.panHandlers}
                      style={[
                        styles.pipFloatingBox,
                        {
                          borderColor: colors.primary,
                          transform: [
                            { translateX: pipPan.x },
                            { translateY: pipPan.y },
                            { scale: pipScale },
                          ],
                        },
                      ]}
                    >
                      <TouchableOpacity
                        activeOpacity={0.92}
                        onPress={handlePipTapSwap}
                        style={StyleSheet.absoluteFill}
                      >
                        <RNImage source={{ uri: dualPipPhotoUrl }} style={styles.momentWindowImage} resizeMode="cover" />
                        <View style={[styles.pipFlipBtn, { backgroundColor: 'rgba(0,0,0,0.6)' }]} pointerEvents="none">
                          <RefreshCw size={10} color={MOBILE_PALETTE.white} />
                        </View>
                      </TouchableOpacity>
                    </Animated.View>
                  )}
                </>
              ) : !isActive || currentPageIndex !== 0 || isGridViewActive || swapping ? (
                <View
                  style={[
                    StyleSheet.absoluteFill,
                    {
                      backgroundColor: MOBILE_PALETTE.token_0F1713,
                      alignItems: 'center',
                      justifyContent: 'center',
                      gap: 12,
                    },
                  ]}
                >
                  <Camera size={36} color="rgba(255, 255, 255, 0.4)" />
                  <Text
                    style={{
                      color: 'rgba(255, 255, 255, 0.72)',
                      fontSize: 13,
                      fontWeight: '600',
                      textAlign: 'center',
                      paddingHorizontal: 24,
                    }}
                  >
                    {t.moments.switchToMomentsTabHint}
                  </Text>
                </View>
              ) : permission?.granted ? (
                <>
                  {isDualMode && !useSequentialDual && (isCheckingDualSupport || isRetryingDual) ? (
                    <View
                      style={[
                        StyleSheet.absoluteFill,
                        { backgroundColor: MOBILE_PALETTE.token_0F1713 },
                      ]}
                    />
                  ) : isDualMode && canUseNativeConcurrent ? (
                    /* Dual Mode trÃªn Development Build cÃ³ há»— trá»£ hardware concurrent: Live tháº­t Ä‘á»“ng thá»i cáº£ 2 camera báº±ng expo-dual-camera */
                    <>
                      {cameraFacing === 'back' ? (
                        <>
                          {/* Khung lớn chính: Camera sau Live */}
                          <DualCameraBackView
                            style={StyleSheet.absoluteFill}
                            lens={stableBackLens}
                            zoom={cameraZoom}
                            flash={flashMode ? 'on' : 'off'}
                            enableTorch={false}
                            onCameraReady={handleDualBackReady}
                            onMountError={handleDualBackError}
                          />
                          {/* Khung PiP nổi vuông: Camera trước Live, vuốt để chạy 4 góc, chạm để đổi camera */}
                          <Animated.View
                            {...pipSwipePanResponder.panHandlers}
                            style={[
                              styles.pipFloatingBox,
                              {
                                borderColor: colors.primary,
                                transform: [
                                  { translateX: pipPan.x },
                                  { translateY: pipPan.y },
                                  { scale: pipScale },
                                ],
                              },
                            ]}
                          >
                            <TouchableOpacity
                              activeOpacity={0.92}
                              onPress={handlePipTapSwap}
                              style={StyleSheet.absoluteFill}
                            >
                              <DualCameraFrontView
                                style={styles.momentWindowImage}
                                mirror={true}
                                zoom={0.06}
                                pointerEvents="none"
                                onCameraReady={handleDualFrontReady}
                                onMountError={handleDualFrontError}
                              />
                              <View style={[styles.pipFlipBtn, { backgroundColor: colors.primary }]} pointerEvents="none">
                                <RefreshCw size={11} color={colors.onPrimary} />
                              </View>
                            </TouchableOpacity>
                          </Animated.View>
                        </>
                      ) : (
                        <>
                          {/* Khung lớn chính: Camera trước Live */}
                          <DualCameraFrontView
                            style={StyleSheet.absoluteFill}
                            mirror={true}
                            zoom={cameraZoom}
                            onCameraReady={handleDualFrontReady}
                            onMountError={handleDualFrontError}
                          />
                          {/* Khung PiP ná»•i vuÃ´ng: Camera sau Live, vuá»‘t Ä‘á»ƒ cháº¡y 4 gÃ³c, cháº¡m Ä‘á»ƒ Ä‘á»•i camera */}
                          <Animated.View
                            {...pipSwipePanResponder.panHandlers}
                            style={[
                              styles.pipFloatingBox,
                              {
                                borderColor: colors.primary,
                                transform: [
                                  { translateX: pipPan.x },
                                  { translateY: pipPan.y },
                                  { scale: pipScale },
                                ],
                              },
                            ]}
                          >
                            <TouchableOpacity
                              activeOpacity={0.92}
                              onPress={handlePipTapSwap}
                              style={StyleSheet.absoluteFill}
                            >
                              <DualCameraBackView
                                style={styles.momentWindowImage}
                                lens="wide"
                                zoom={0.12}
                                pointerEvents="none"
                                onCameraReady={handleDualBackReady}
                                onMountError={handleDualBackError}
                              />
                              <View style={[styles.pipFlipBtn, { backgroundColor: colors.primary }]} pointerEvents="none">
                                <RefreshCw size={11} color={colors.onPrimary} />
                              </View>
                            </TouchableOpacity>
                          </Animated.View>
                        </>
                      )}
                    </>
                  ) : (
                    /* Normal Mode HOáº¶C Dual Mode khi khÃ´ng cÃ³ native dual cam */
                    <>
                      <View style={StyleSheet.absoluteFill}>
                        <CameraView
                          key={cameraFacing + cameraSession}
                          ref={cameraRef}
                          style={StyleSheet.absoluteFill}
                          facing={cameraFacing}
                          mirror={cameraFacing === 'front'}
                          flash={flashMode ? 'on' : 'off'}
                          enableTorch={isTorchArmed}
                          zoom={cameraZoom}
                          autofocus="on"
                          videoStabilizationMode="off"
                          pictureSize={Platform.OS === 'ios' ? '1920x1080' : undefined}
                          videoQuality="1080p"
                          mode={captureMode === 'video' ? 'video' : 'picture'}
                          onCameraReady={() => {
                            setIsMainCameraReady(true);
                            readyPhotoCamera.current = cameraRef.current;
                            const pending = pendingCamera.current;
                            if (pending?.session === cameraSession && cameraRef.current) {
                              pending.step.resolve(cameraRef.current);
                              return;
                            }
                          }}
                          onRecordingProgress={({ duration }) => {
                            const recording = recordingRef.current;
                            if (!recording || recording.camera !== cameraRef.current || recording.started || duration <= 0) return;
                            recording.started = true;
                            if (recording.stopRequested) handleStopRecording();
                          }}
                          onMountError={() => {
                            const pending = pendingCamera.current;
                            if (pending?.session === cameraSession) {
                              pending.step.reject();
                              return;
                            }
                            if (captureMode === 'video') {
                              recordingRequestRef.current += 1;
                              setCaptureMode('picture');
                              showStatusNotice(t.moments.videoRecordingError, 'error');
                            }
                          }}
                          mute={captureMode === 'video'}
                        />
                      </View>

                      {/* In-viewfinder Screen Flash Whiteout (Photo) */}
                      {isScreenFlashing && (
                        <View
                          pointerEvents="none"
                          style={[
                            StyleSheet.absoluteFill,
                            {
                              backgroundColor: MOBILE_PALETTE.white,
                              zIndex: 99,
                            },
                          ]}
                        />
                      )}

                      {/* Khi báº­t Dual Mode: Hiá»ƒn thá»‹ khung PiP vuÃ´ng, vuá»‘t Ä‘á»ƒ cháº¡y 4 gÃ³c, cháº¡m Ä‘á»ƒ Ä‘á»•i camera */}
                      {isDualMode && (
                        <Animated.View
                          {...pipSwipePanResponder.panHandlers}
                          style={[
                            styles.pipFloatingBox,
                            {
                              borderColor: colors.primary,
                              backgroundColor: 'rgba(20,20,20,0.85)',
                              transform: [
                                { translateX: pipPan.x },
                                { translateY: pipPan.y },
                                { scale: pipScale },
                              ],
                            },
                          ]}
                        >
                          <TouchableOpacity
                            activeOpacity={0.92}
                            onPress={handlePipTapSwap}
                            style={[StyleSheet.absoluteFill, { alignItems: 'center', justifyContent: 'center' }]}
                          >
                            <Camera size={26} color={colors.primary} pointerEvents="none" />
                            <View style={[styles.pipFlipBtn, { backgroundColor: colors.primary }]} pointerEvents="none">
                              <RefreshCw size={11} color={colors.onPrimary} />
                            </View>
                          </TouchableOpacity>
                        </Animated.View>
                      )}
                    </>
                  )}
                </>
              ) : (
                <View style={styles.cameraPermissionBox}>
                  <Camera size={40} color={colors.primary} />
                  <Text style={[styles.cameraPermissionTitle, { color: MOBILE_PALETTE.white }]}>
                    {t.moments.cameraPermissionTitle}
                  </Text>
                  <Text style={[styles.cameraPermissionSub, { color: 'rgba(255,255,255,0.7)' }]}>
                    {t.moments.cameraPermissionDesc}
                  </Text>
                  <TouchableOpacity
                    activeOpacity={0.8}
                    onPress={requestPermission}
                    style={[styles.cameraPermissionBtn, { backgroundColor: colors.primary }]}
                  >
                    <Text style={[styles.cameraPermissionBtnText, { color: colors.onPrimary }]}>
                      {t.moments.grantCameraBtn}
                    </Text>
                  </TouchableOpacity>
                </View>
              )}

              {!capturedPhotoUrl && !isTakingPhoto && !isRecordingVideo && (
                <>
                  {/* Top Overlay Controls inside Camera: Flash (Left), Zoom (Right) */}
                  <View style={styles.cameraInnerTopBar} pointerEvents="box-none">
                    {!(captureMode === 'video' && cameraFacing === 'front') ? (
                      <TouchableOpacity
                        activeOpacity={0.8}
                        onPress={handleToggleFlash}
                        style={[styles.cameraMiniBtn, { backgroundColor: 'rgba(0,0,0,0.55)' }]}
                      >
                        {flashMode ? (
                          <Zap size={16} color={MOBILE_PALETTE.warningSoft} fill={MOBILE_PALETTE.warningSoft} />
                        ) : (
                          <ZapOff size={16} color={MOBILE_PALETTE.white} />
                        )}
                      </TouchableOpacity>
                    ) : (
                      <View />
                    )}

                    {/* Nút Zoom theo tiêu cự: Cam trước dưới 1x là dạng khung (góc rộng), từ 1x trở lên ghi số */}
                    <TouchableOpacity
                      activeOpacity={0.8}
                      onPress={handleToggleZoom}
                      style={[
                        styles.cameraMiniBtn,
                        {
                          backgroundColor: 'rgba(0,0,0,0.55)',
                          minWidth: 36,
                          paddingHorizontal: 4,
                        },
                      ]}
                    >
                      {cameraFacing === 'front' && cameraZoom < 0.04 ? (
                        <Maximize2 size={16} color={MOBILE_PALETTE.white} strokeWidth={2.2} />
                      ) : (
                        <Text style={styles.zoomBtnText}>{displayZoomText}</Text>
                      )}
                    </TouchableOpacity>
                  </View>
                </>
              )}

              {/* Caption Overlay on Captured Photo (Giá»›i háº¡n cá»©ng tá»‘i Ä‘a 2 dÃ²ng / 80 kÃ½ tá»±) */}
              {capturedPhotoUrl && (
                <View style={styles.capturedCaptionOverlay} pointerEvents="box-none">
                  <View style={styles.captionInputPill}>
                    <TextInput
                      value={captionText}
                      onChangeText={handleCaptionChange}
                      placeholder={t.moments.addMessagePlaceholder}
                      placeholderTextColor="rgba(255,255,255,0.7)"
                      maxLength={maxCaptionLength}
                      multiline={true}
                      numberOfLines={2}
                      autoFocus={false}
                      returnKeyType="done"
                      blurOnSubmit={true}
                      onSubmitEditing={() => Keyboard.dismiss()}
                      style={styles.captionTextInput}
                    />
                    {captionText.length >= 50 && (
                      <Text style={styles.captionLimitCounter}>
                        {captionText.length}/{maxCaptionLength}
                      </Text>
                    )}
                  </View>
                </View>
              )}
            </View>

            {/* Fixed Height Controls Area Below Viewfinder */}
            <View style={styles.fixedControlsArea}>
              {capturedPhotoUrl ? (
                /* Review actions when photo or video is captured */
                <View style={[styles.reviewActionsBar, { width: momentFrameSize }]}>
                  <TouchableOpacity
                    activeOpacity={0.8}
                    accessibilityRole="button"
                    accessibilityLabel={capturedMediaType === 'VIDEO' ? t.moments.retake : t.moments.retakePhoto}
                    disabled={isSendingMoment}
                    onPress={handleRetake}
                    style={[styles.reviewActionBtn, { backgroundColor: colors.wash, borderColor: colors.hairline }]}
                  >
                    <RotateCcw size={22} color={colors.text} />
                  </TouchableOpacity>

                  <TouchableOpacity
                    activeOpacity={0.85}
                    disabled={isSendingMoment || targetCircleIds.length === 0}
                    accessibilityRole="button"
                    accessibilityState={{ disabled: isSendingMoment || targetCircleIds.length === 0, busy: isSendingMoment }}
                    accessibilityLabel={
                      quickCaptureOnly
                        ? selectAllCircles
                          ? t.moments.sendToAllCircles
                          : t.moments.sendToCircles.replace('{count}', String(targetCircleIds.length))
                        : t.moments.sendToCircle.replace('{name}', circleName)
                    }
                    onPress={handleSendMoment}
                    style={[
                      styles.sendMomentBtn,
                      {
                        backgroundColor: colors.primary,
                        opacity: targetCircleIds.length === 0 ? 0.45 : 1,
                      },
                    ]}
                  >
                    {isSendingMoment ? (
                      <ActivityIndicator color={colors.onPrimary} size="small" />
                    ) : (
                      <Send size={28} color={colors.onPrimary} />
                    )}
                  </TouchableOpacity>

                  <View style={styles.reviewActionSpacer} />
                </View>
              ) : (
                <View style={styles.shutterControlsBar}>
                  {/* Left Button: NÃºt báº­t/táº¯t Hiá»ƒn thá»‹ song song (Dual View) */}
                  <TouchableOpacity
                    activeOpacity={0.8}
                    disabled={isTakingPhoto || isRecordingVideo}
                    onPress={handleToggleDualMode}
                    style={[
                      styles.sideControlBtn,
                      {
                        backgroundColor: isDualMode ? `${colors.sage}18` : colors.surface,
                        borderColor: isDualMode ? colors.sage : colors.hairline,
                        opacity: isTakingPhoto || isRecordingVideo ? 0 : 1,
                      },
                    ]}
                  >
                    <Layers size={22} color={isDualMode ? colors.sage : colors.text} />
                  </TouchableOpacity>

                  {/* Center Button: Picture mode (tap = snap, hold 500ms = video mode); Video mode (tap = record/stop, hold 500ms when idle = picture mode) */}
                  <Pressable
                    disabled={isTakingPhoto}
                    delayLongPress={500}
                    onPressIn={() => {
                      longPressTriggeredRef.current = false;
                    }}
                    onLongPress={() => {
                      if (recordingStateRef.current !== 'idle' || isRecordingVideo || recordingRef.current) {
                        return;
                      }
                      if (isDualMode) {
                        showStatusNotice(t.moments.dualRecordingUnavailable);
                        return;
                      }
                      longPressTriggeredRef.current = true;
                      if (captureMode === 'video') {
                        triggerMediumHaptic();
                        setCaptureMode('picture');
                      } else {
                        void switchToVideoMode();
                      }
                    }}
                    onPress={() => {
                      if (longPressTriggeredRef.current) {
                        longPressTriggeredRef.current = false;
                        return;
                      }
                      if (captureMode === 'video') {
                        if (recordingRef.current || isRecordingVideo) {
                          handleStopRecording();
                        } else {
                          void startVideoRecording();
                        }
                        return;
                      }
                      void handleSnapPhoto();
                    }}
                    style={({ pressed }) => [
                      styles.momentMainShutterOuter,
                      {
                        backgroundColor: 'transparent',
                        opacity: pressed ? 0.85 : 1,
                        transform: [{ scale: isRecordingVideo ? 1.08 : 1 }],
                      },
                    ]}
                  >
                    <View
                      pointerEvents="none"
                      style={[styles.momentShutterRing, { opacity: isRecordingVideo ? 0 : 1 }]}
                    />
                    <View style={styles.svgProgressContainer} pointerEvents="none">
                      <Svg width={SHUTTER_RING_SIZE} height={SHUTTER_RING_SIZE} rotation={-90} origin={SHUTTER_RING_SIZE / 2}>
                        <Circle
                          cx={SHUTTER_RING_SIZE / 2}
                          cy={SHUTTER_RING_SIZE / 2}
                          r={PROGRESS_RADIUS}
                          stroke={
                            isRecordingVideo
                              ? !isDark
                                ? 'rgba(15,23,42,0.16)'
                                : 'rgba(255,255,255,0.45)'
                              : colors.primary
                          }
                          strokeWidth={PROGRESS_STROKE_WIDTH}
                          fill="none"
                        />
                        {isRecordingVideo && (
                          <AnimatedCircle
                            cx={SHUTTER_RING_SIZE / 2}
                            cy={SHUTTER_RING_SIZE / 2}
                            r={PROGRESS_RADIUS}
                            stroke={colors.danger}
                            strokeWidth={PROGRESS_STROKE_WIDTH}
                            strokeDasharray={PROGRESS_CIRCUMFERENCE}
                            strokeDashoffset={progressStrokeOffset}
                            strokeLinecap="round"
                            fill="none"
                          />
                        )}
                      </Svg>
                    </View>

                    <View
                      style={[
                        styles.momentMainShutterInner,
                        {
                          backgroundColor: isRecordingVideo || captureMode === 'video' ? colors.danger : colors.primary,
                        },
                      ]}
                    >
                      {isTakingPhoto ? (
                        <ActivityIndicator color={colors.onPrimary} size="small" />
                      ) : isRecordingVideo ? (
                        <View style={styles.recordingStopSquare} />
                      ) : null}
                    </View>
                  </Pressable>

                  {/* Right Button: NÃºt chuyá»ƒn Ä‘á»•i Camera TrÆ°á»›c / Sau (RefreshCw) */}
                  <TouchableOpacity
                    activeOpacity={0.8}
                    disabled={isTakingPhoto || isRecordingVideo}
                    onPress={handleFlipCamera}
                    style={[
                      styles.sideControlBtn,
                      {
                        backgroundColor: colors.surface,
                        borderColor: colors.hairline,
                        opacity: isTakingPhoto || isRecordingVideo ? 0 : 1,
                      },
                    ]}
                  >
                    <RefreshCw size={22} color={colors.text} />
                  </TouchableOpacity>
                </View>
              )}
            </View>

            {/* NÃºt xem Lá»‹ch sá»­ cÃ³ áº£nh mini + chá»¯ "Lá»‹ch sá»­" + mÅ©i tÃªn xuá»‘ng (ghi trá»±c tiáº¿p khÃ´ng khung viá»n) */}
            {quickCaptureOnly ? (
              capturedPhotoUrl && availableCircles.length > 0 ? (
                <View style={styles.quickAudienceStrip}>
                  <ScrollView
                    horizontal
                    showsHorizontalScrollIndicator={false}
                    keyboardShouldPersistTaps="handled"
                    contentContainerStyle={styles.quickAudienceList}
                  >
                    <TouchableOpacity
                      activeOpacity={0.8}
                      disabled={isSendingMoment}
                      onPress={handleSelectAllCircles}
                      style={styles.quickAudienceItem}
                      accessibilityRole="button"
                      accessibilityLabel={t.moments.allCirclesShort}
                      accessibilityState={{ selected: selectAllCircles }}
                    >
                      <View
                        style={[
                          styles.quickAudienceAvatarWrap,
                          {
                            borderColor: selectAllCircles ? colors.primary : colors.hairline,
                            backgroundColor: selectAllCircles ? `${colors.primary}18` : colors.surface,
                          },
                        ]}
                      >
                        <Users size={20} color={selectAllCircles ? colors.primary : colors.subtle} />
                        {selectAllCircles && (
                          <View
                            style={[
                              styles.quickAudienceCheckBadge,
                              { backgroundColor: colors.primary, borderColor: colors.canvas },
                            ]}
                          >
                            <Check size={10} color={colors.onPrimary} strokeWidth={3} />
                          </View>
                        )}
                      </View>
                      <Text
                        numberOfLines={1}
                        ellipsizeMode="tail"
                        style={[
                          styles.quickAudienceLabel,
                          {
                            color: selectAllCircles ? colors.primary : colors.subtle,
                            fontWeight: selectAllCircles ? '700' : '500',
                          },
                        ]}
                      >
                        {t.moments.allCirclesShort}
                      </Text>
                    </TouchableOpacity>

                    {availableCircles.map((circle) => {
                      const isSelected = !selectAllCircles && selectedCircleIds.includes(circle.id);
                      return (
                        <TouchableOpacity
                          key={circle.id}
                          activeOpacity={0.8}
                          disabled={isSendingMoment}
                          onPress={() => handleToggleCircleSelection(circle.id)}
                          style={styles.quickAudienceItem}
                          accessibilityRole="button"
                          accessibilityLabel={circle.name}
                          accessibilityState={{ selected: selectAllCircles || isSelected }}
                        >
                          <View
                            style={[
                              styles.quickAudienceAvatarWrap,
                              {
                                borderColor: isSelected ? colors.primary : colors.hairline,
                                backgroundColor: isSelected ? `${colors.primary}14` : colors.surface,
                                opacity: selectAllCircles ? 0.72 : isSelected ? 1 : 0.65,
                              },
                            ]}
                          >
                            <Avatar
                              name={circle.name}
                              src={circle.avatarUrl}
                              size={46}
                              variant="circle"
                            />
                            {isSelected && (
                              <View
                                style={[
                                  styles.quickAudienceCheckBadge,
                                  { backgroundColor: colors.primary, borderColor: colors.canvas },
                                ]}
                              >
                                <Check size={10} color={colors.onPrimary} strokeWidth={3} />
                              </View>
                            )}
                          </View>
                          <Text
                            numberOfLines={1}
                            ellipsizeMode="tail"
                            style={[
                              styles.quickAudienceLabel,
                              {
                                color: isSelected ? colors.text : colors.subtle,
                                fontWeight: isSelected ? '700' : '500',
                              },
                            ]}
                          >
                            {circle.name}
                          </Text>
                        </TouchableOpacity>
                      );
                    })}
                  </ScrollView>
                </View>
              ) : null
            ) : (
              <TouchableOpacity
                activeOpacity={0.7}
                disabled={isTakingPhoto || isRecordingVideo}
                accessibilityRole="button"
                accessibilityLabel={t.moments.historyTitle}
                onPress={scrollToFirstMoment}
                style={[
                  styles.historyCueBtn,
                  (isTakingPhoto || isRecordingVideo) && { opacity: 0 },
                ]}
              >
                {latestMomentPhoto ? (
                  <View style={[styles.historyCueThumb, { backgroundColor: colors.wash }]} pointerEvents="none">
                    {latestMomentIsVideo ? (
                      <MomentVideoPlayer
                        key={latestMomentPhoto}
                        uri={latestMomentPhoto}
                        style={StyleSheet.absoluteFill}
                        surfaceType="textureView"
                        firstFrameOnly
                      />
                    ) : (
                      <RNImage source={{ uri: latestMomentPhoto }} style={StyleSheet.absoluteFill} resizeMode="cover" />
                    )}
                  </View>
                ) : (
                  <View style={[styles.historyCueThumb, { backgroundColor: `${colors.sage}18`, alignItems: 'center', justifyContent: 'center' }]}>
                    <History size={14} color={colors.sage} />
                  </View>
                )}
                <Text style={[styles.historyCueText, { color: colors.text }]}>{t.moments.historyTitle}</Text>
                <ChevronDown size={18} color={colors.subtle} />
              </TouchableOpacity>
            )}
          </Animated.View>
        </View>
      );
    }

    if (item.type === 'draft') {
      const draft = item.data;
      const processingFailed = queuedMoment?.processingStatus === 'FAILED';
      const failed = draft.uploadFailed || processingFailed;
      return (
        <View style={[styles.pageContainer, styles.feedPageUnderFilter, { width: windowWidth, height: listHeight }]}>
          <View style={{ width: momentCardWidth, height: momentCardWidth, borderRadius: 24, overflow: 'hidden', backgroundColor: colors.wash }}>
            {draft.isVideo ? (
              <MomentVideoPlayer uri={draft.mainUri} style={StyleSheet.absoluteFill} firstFrameOnly surfaceType="textureView" />
            ) : (
              <RNImage source={{ uri: draft.mainUri }} style={StyleSheet.absoluteFill} resizeMode="cover" />
            )}
            {draft.pipUri && (
              <RNImage
                source={{ uri: draft.pipUri }}
                style={[styles.compositePipContainer, getCompositePipPosition(draft.corner)]}
                resizeMode="cover"
              />
            )}
          </View>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 12 }}>
            {!failed && <ActivityIndicator color={colors.primary} size="small" />}
            <Text style={{ color: failed ? colors.danger : colors.text }} accessibilityLiveRegion="polite">
              {draft.uploadFailed ? t.storage.uploadFailed : processingFailed ? t.moments.processingFailed
                : draft.serverId ? t.moments.processing : t.common.sending}
            </Text>
          </View>
          {failed && (
            <TouchableOpacity
              accessibilityRole="button"
              disabled={isSendingMoment || retryMomentProcessing.isPending}
              onPress={() => {
                if (draft.uploadFailed) void handleSendMoment();
                else if (draft.serverId) retryMomentProcessing.mutate(draft.serverId);
              }}
              style={[styles.firstSnapBtn, { backgroundColor: colors.primary }]}
            >
              <Text style={[styles.firstSnapBtnText, { color: colors.onPrimary }]}>{t.common.retry}</Text>
            </TouchableOpacity>
          )}
        </View>
      );
    }

    if (item.type === 'empty') {
      return (
        <View style={[styles.pageContainer, { width: windowWidth, height: listHeight }]}>
          <MobileEmptyState
            icon={<ImageIcon size={44} color={colors.subtle} />}
            title={
              selectedMemberId === 'all'
                ? t.moments.emptyCircleTitle
                : t.moments.noMomentsFromFilter.replace('{name}', selectedFilterName)
            }
            style={{ width: momentCardWidth, paddingVertical: 32 }}
          >
            {renderLoadMoreMoments()}
            {selectedMemberId !== 'all' ? (
              <Button
                title={t.moments.allMoments}
                onPress={() => setSelectedMemberId('all')}
                variant="primary"
                size="sm"
                icon={<Users size={16} color={colors.onPrimary} />}
                style={[styles.firstSnapBtn, { backgroundColor: colors.primary }]}
              />
            ) : (
              <Button
                title={t.moments.addMoment}
                onPress={scrollToCamera}
                variant="primary"
                size="sm"
                icon={<Camera size={16} color={colors.onPrimary} />}
                style={[styles.firstSnapBtn, { backgroundColor: colors.primary }]}
              />
            )}
          </MobileEmptyState>
        </View>
      );
    }

    // Single Moment Snap Card (1 card per page, To sÃ¡t viá»n)
    const m = item.data;
    return (
      <MomentFeedCardItem
        key={m.id}
        moment={m}
        windowWidth={windowWidth}
        listHeight={listHeight}
        momentCardWidth={momentCardWidth}
        colors={colors}
        locale={locale}
        currentUserId={user?.id}
        members={members}
        isSwapped={Boolean(swappedMoments[m.id])}
        viewerPipCorner={viewerPipCorners[m.id]}
        isReplyingThisMoment={activeReplyMomentId === m.id}
        keyboardShiftAnim={keyboardShiftAnim}
        chatReplyText={chatReplyText}
        isPendingReply={replyMomentMutation.isPending}
        onOpenActionMenu={handleOpenActionMenuForMoment}
        actionsLabel={t.chat.moreActions}
        hideArtwork={hiddenArtworkId === m.id && !incomingFeed}
        onArtworkReady={markFeedArtworkLoaded}
        revealArtwork={hiddenArtworkId === m.id && incomingFeed && transition?.to ? targetArtworkOpacity : undefined}
        registerArtwork={registerFeedArtwork}
        onSetScrollEnabled={handleSetScrollEnabled}
        onCornerChange={handleCornerChange}
        onSwap={handleSwap}
        onOpenChatReply={handleOpenChatReply}
        onReplyWithPhoto={handleReplyWithPhoto}
        onSendChatReply={handleSendChatReply}
        onChangeChatReplyText={setChatReplyText}
        onCancelChatReply={handleCancelChatReply}
        onSelectReactors={handleSelectReactors}
        onReactMoment={handleReactMoment}
        onOpenReactionPicker={setQuickReactionTargetId}
      />
    );
  }, [windowWidth, listHeight, momentCardWidth, colors, locale, user?.id, members, swappedMoments, viewerPipCorners, activeReplyMomentId, keyboardShiftAnim, chatReplyText, replyMomentMutation.isPending, handleOpenActionMenuForMoment, t.chat.moreActions, t.moments.replyToAuthorPrefix, t.moments.switchToMomentsTabHint, t.moments.cameraPermissionTitle, t.moments.cameraPermissionDesc, t.moments.grantCameraBtn, t.moments.addMessagePlaceholder, t.moments.retake, t.moments.retakePhoto, t.moments.sendToAllCircles, t.moments.sendToCircles, t.moments.sendToCircle, t.moments.allCirclesShort, t.moments.historyTitle, t.moments.videoRecordingError, t.moments.dualRecordingUnavailable, t.moments.processingFailed, t.moments.processing, t.moments.emptyCircleTitle, t.moments.noMomentsFromFilter, t.moments.allMoments, t.moments.addMoment, t.storage.uploadFailed, t.common.sending, t.common.retry, hiddenArtworkId, incomingFeed, markFeedArtworkLoaded, transition?.to, targetArtworkOpacity, registerFeedArtwork, handleSetScrollEnabled, handleCornerChange, handleSwap, handleOpenChatReply, handleReplyWithPhoto, handleSendChatReply, handleCancelChatReply, handleSelectReactors, handleReactMoment, replyingToAuthor, isDark, cameraPinchPanResponder.panHandlers, momentFrameSize, capturedPhotoUrl, capturedMediaType, dualPipPhotoUrl, pipSwipePanResponder.panHandlers, pipPan.x, pipPan.y, pipScale, handlePipTapSwap, isActive, currentPageIndex, isGridViewActive, swapping, permission?.granted, isDualMode, useSequentialDual, isCheckingDualSupport, isRetryingDual, canUseNativeConcurrent, cameraFacing, stableBackLens, cameraZoom, flashMode, handleDualBackReady, handleDualBackError, handleDualFrontReady, handleDualFrontError, cameraSession, isTorchArmed, captureMode, isScreenFlashing, requestPermission, isTakingPhoto, isRecordingVideo, handleToggleZoom, displayZoomText, captionText, handleCaptionChange, maxCaptionLength, isSendingMoment, targetCircleIds.length, quickCaptureOnly, selectAllCircles, circleName, handleSendMoment, handleToggleDualMode, progressStrokeOffset, availableCircles, handleSelectAllCircles, latestMomentPhoto, latestMomentIsVideo, acquireHorizontalLock, releaseHorizontalLock, handleStopRecording, showStatusNotice, switchToVideoMode, handleSnapPhoto, startVideoRecording, selectedCircleIds, handleToggleCircleSelection, queuedMoment?.processingStatus, retryMomentProcessing, selectedMemberId, selectedFilterName, renderLoadMoreMoments, scrollToCamera, setSelectedMemberId]);

  return (
    <View
      ref={rootRef}
      collapsable={false}
      style={styles.container}
      onLayout={(e) => {
        const h = Math.round(e.nativeEvent.layout.height);
        if (h > 200 && !isKeyboardOpenRef.current) {
          if (Math.abs(h - containerHeight) > 1) {
            setContainerHeight(h);
          }
        }
      }}
    >
      {squarePhotoRenders.map((job) => <SquareMomentPhoto key={job.uri} job={job} />)}
      {/* Inline Status Notice Pill Banner (zero Alert.alert) */}
      {statusNotice && (
        <View pointerEvents="box-none" style={styles.statusNoticeWrapper}>
          <MobileNoticeBanner
            variant={statusNotice.type}
            message={statusNotice.message}
            closeLabel={t.common.close}
            onClose={() => setStatusNotice(null)}
            style={{ maxWidth: 400, width: '100%' }}
          />
        </View>
      )}
      {/* Khung ghÃ©p áº£nh Dual cháº¡y ngáº§m hoÃ n toÃ n phÃ­a sau UI (100% silent, khÃ´ng hiá»ƒn thá»‹ báº¥t ká»³ Ä‘á»™ng tÃ¡c giáº£ hay popup nÃ o lÃªn mÃ n hÃ¬nh) */}
      {exportingCompositeData && (
        <View
          style={styles.silentCompositeWrapper}
          pointerEvents="none"
        >
          <View
            key={exportingCompositeData.id}
            ref={compositeCaptureViewRef}
            collapsable={false}
            style={[
              styles.compositeCaptureFrame,
              { width: momentFrameSize, height: momentFrameSize },
            ]}
          >
            <RNImage
              source={{ uri: exportingCompositeData.mainUri }}
              style={[
                styles.compositeMainImage,
                { width: momentFrameSize, height: momentFrameSize },
              ]}
              onLoad={() => onCompositeImageFinished(exportingCompositeData.id, 'main', true)}
              onError={() => onCompositeImageFinished(exportingCompositeData.id, 'main', false)}
            />
            {Boolean(exportingCompositeData.pipUri) && (
              <View
                style={[
                  styles.compositePipContainer,
                  getCompositePipPosition(exportingCompositeData.cornerIndex),
                ]}
              >
                <RNImage
                  source={{ uri: exportingCompositeData.pipUri }}
                  style={styles.compositePipImage}
                  onLoad={() => onCompositeImageFinished(exportingCompositeData.id, 'pip', true)}
                  onError={() => onCompositeImageFinished(exportingCompositeData.id, 'pip', false)}
                />
              </View>
            )}

            {exportingCompositeData.caption && (
              <View style={styles.compositeCaptionWrapper}>
                <View style={styles.compositeCaptionPill}>
                  <Text style={styles.compositeCaptionText} numberOfLines={2}>
                    {exportingCompositeData.caption}
                  </Text>
                </View>
              </View>
            )}
          </View>
        </View>
      )}

      {/* =========================================================================
          Ná»˜I DUNG CHÃNH: Lá»ŠCH Sá»¬ KHOáº¢NH KHáº®C (INLINE) HOáº¶C CHáº¾ Äá»˜ XEM LÆ¯á»šI HOáº¶C SNAP PAGING FEED
         ========================================================================= */}
      {showMemberFilter && (
        <View
          pointerEvents="box-none"
          style={{
            position: 'absolute',
            top: 8,
            left: 0,
            right: 0,
            zIndex: 45,
            alignItems: 'center',
          }}
        >
          <View
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              gap: 6,
              paddingHorizontal: 12,
              paddingVertical: 6,
              borderRadius: 999,
              borderWidth: 1,
              backgroundColor:
                selectedMemberId !== 'all'
                  ? colors.primary
                  : isGlass
                    ? glassTheme.colors.glassBgSheet
                    : colors.surface,
              borderColor:
                selectedMemberId !== 'all'
                  ? colors.primary
                  : isGlass
                    ? glassTheme.colors.glassBorder
                    : colors.hairline,
            }}
          >
            <TouchableOpacity
              activeOpacity={0.8}
              onPress={() => setIsFilterDropdownOpen((prev) => !prev)}
              style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}
              accessibilityRole="button"
              accessibilityLabel={t.moments.allMoments}
            >
              <Users
                size={14}
                color={selectedMemberId !== 'all' ? colors.onPrimary : colors.text}
              />
              <Text
                numberOfLines={1}
                style={{
                  fontSize: 12,
                  fontWeight: '700',
                  maxWidth: 160,
                  color: selectedMemberId !== 'all' ? colors.onPrimary : colors.text,
                }}
              >
                {selectedMemberId === 'all' ? t.moments.allMoments : selectedFilterName}
              </Text>
              <ChevronDown
                size={14}
                color={selectedMemberId !== 'all' ? colors.onPrimary : colors.subtle}
                style={isFilterDropdownOpen ? { transform: [{ rotate: '180deg' }] } : undefined}
              />
            </TouchableOpacity>
            {selectedMemberId !== 'all' && (
              <TouchableOpacity
                activeOpacity={0.75}
                onPress={() => handleSelectFilter('all')}
                hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}
                accessibilityRole="button"
                accessibilityLabel={t.moments.allMoments}
              >
                <X size={13} color={colors.onPrimary} />
              </TouchableOpacity>
            )}
          </View>
        </View>
      )}

      {isFilterDropdownOpen && showMemberFilter && (
        <View style={[styles.inlineDropdownWrapper, { top: 46 }]}>
          <TouchableOpacity
            activeOpacity={1}
            onPress={() => setIsFilterDropdownOpen(false)}
            style={StyleSheet.absoluteFill}
          />
          <View
            style={[
              styles.inlineDropdownMenu,
              {
                backgroundColor: isGlass ? glassTheme.colors.glassBgSheet : colors.surface,
                borderColor: isGlass ? glassTheme.colors.glassBorder : colors.hairline,
              },
            ]}
          >
            <ScrollView showsVerticalScrollIndicator={false} style={{ maxHeight: 240 }}>
              <TouchableOpacity
                activeOpacity={0.75}
                onPress={() => handleSelectFilter('all')}
                style={[
                  styles.dropdownItem,
                  {
                    backgroundColor: selectedMemberId === 'all' ? `${colors.primary}15` : 'transparent',
                    borderBottomColor: colors.hairline,
                  },
                ]}
              >
                <View style={[styles.dropdownAvatar, { backgroundColor: `${colors.primary}20` }]}>
                  <Users size={15} color={colors.primary} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={[styles.dropdownItemTitle, { color: colors.text }]}>
                    {t.moments.allMoments}
                  </Text>
                </View>
                {selectedMemberId === 'all' && <Check size={16} color={colors.primary} />}
              </TouchableOpacity>

              {members.map((mb: any) => {
                const memberId = mb.userId || mb.id || mb.user?.id;
                if (!memberId) return null;
                const displayName = resolveAuthorDisplayName(memberId, mb, members);
                const avatarUrl = mb.profile?.avatarUrl || mb.user?.profile?.avatarUrl;
                const isSelected = selectedMemberId === memberId;

                return (
                  <TouchableOpacity
                    key={memberId}
                    activeOpacity={0.75}
                    onPress={() => handleSelectFilter(memberId)}
                    style={[
                      styles.dropdownItem,
                      {
                        backgroundColor: isSelected ? `${colors.primary}15` : 'transparent',
                        borderBottomColor: colors.hairline,
                      },
                    ]}
                  >
                    <Avatar name={displayName} src={avatarUrl} size={32} variant="user" />
                    <View style={{ flex: 1 }}>
                      <Text style={[styles.dropdownItemTitle, { color: colors.text }]} numberOfLines={1}>
                        {memberId === user?.id ? t.common.you : displayName}
                      </Text>
                    </View>
                    {isSelected && <Check size={16} color={colors.primary} />}
                  </TouchableOpacity>
                );
              })}
            </ScrollView>
          </View>
        </View>
      )}

      {!quickCaptureOnly && hasOpenedHistory && (
        <View
          pointerEvents={isHistoryViewActive ? 'auto' : 'none'}
          accessibilityElementsHidden={!isHistoryViewActive}
          importantForAccessibility={isHistoryViewActive ? 'auto' : 'no-hide-descendants'}
          style={[
            StyleSheet.absoluteFill,
            {
              display: isHistoryViewActive ? 'flex' : 'none',
              zIndex: isHistoryViewActive ? 1 : -1,
            },
          ]}
        >
          <MomentHistoryView
            key={`${user?.id}:${circleId}`}
            circleId={circleId}
            joinedAt={members.find((member) => member.userId === user?.id)?.joinedAt}
            bottomClearance={isKeyboardVisible ? insets.bottom : getMobilePillNavigationClearance(insets.bottom, 4)}
            viewMode={historyViewMode}
            onViewModeChange={setHistoryViewMode}
            onSaveImage={handleSaveImage}
          />
        </View>
      )}
      {!quickCaptureOnly && !isHistoryViewActive && (isGridViewActive || incomingFeed) && (
        <Animated.View
          pointerEvents={swapping ? 'none' : 'auto'}
          needsOffscreenAlphaCompositing={incomingGrid}
          accessibilityElementsHidden={incomingFeed}
          importantForAccessibility={incomingFeed ? 'no-hide-descendants' : 'auto'}
          style={[StyleSheet.absoluteFill, { backgroundColor: colors.canvas, zIndex: incomingGrid ? 1 : 0, opacity: incomingGrid ? progress : 1 }]}
        >
          <FlatList
            key="moments-grid-3-col"
            onEndReached={loadMoreMoments}
            onEndReachedThreshold={0.5}
            data={filteredMoments}
            numColumns={3}
            initialScrollIndex={Math.min(initialGridRow, Math.max(0, Math.ceil(filteredMoments.length / 3) - 1))}
            getItemLayout={(_, index) => ({ length: gridRowHeight, offset: gridRowHeight * index, index })}
            keyExtractor={(item, gIdx) => item.id || `grid-${gIdx}`}
            style={styles.gridContainer}
            contentContainerStyle={[styles.gridContentContainer, { paddingBottom: 110 }]}
            showsVerticalScrollIndicator={false}
            initialNumToRender={4}
            maxToRenderPerBatch={4}
            windowSize={5}
            ListEmptyComponent={
              <MobileEmptyState
                icon={<ImageIcon size={36} color={colors.subtle} />}
                title={
                  selectedMemberId === 'all'
                    ? t.moments.emptyCircleTitle
                    : t.moments.noMomentsFromFilter.replace('{name}', selectedFilterName)
                }
                style={styles.gridEmptyBox}
              >
                {renderLoadMoreMoments()}
                <Button
                  title={t.moments.addMoment}
                  onPress={() => {
                    setIsGridViewActive(false);
                    scrollToCamera();
                  }}
                  variant="primary"
                  size="sm"
                  icon={<Camera size={16} color={colors.onPrimary} />}
                  style={[styles.gridEmptySnapBtn, { backgroundColor: colors.primary }]}
                />
              </MobileEmptyState>
            }
            renderItem={({ item, index: gIdx }) => {
              const { mainUrl, pipUrl, cornerIndex } = parseMomentPhotos(item.photoUrl);
              const swapped = Boolean(swappedMoments[item.id] && pipUrl);
              const displayPhoto = (swapped ? pipUrl : mainUrl) || pipUrl;
              const displayPip = swapped ? mainUrl : pipUrl;
              const activeCorner = viewerPipCorners[item.id] ?? cornerIndex;
              const authorDisplay = resolveAuthorDisplayName(item.authorId, item.author, members);

              return (
                <TouchableOpacity
                  key={item.id || `grid-${gIdx}`}
                  activeOpacity={0.85}
                  delayLongPress={220}
                  onPress={() => openFeedMoment(item)}
                  onLongPress={() => handleOpenActionMenuForMoment(item)}
                  style={[
                    styles.gridItemCell,
                    {
                      width: gridCellWidth,
                      opacity: hiddenArtworkId === item.id && !incomingGrid ? 0 : 1,
                      backgroundColor: colors.surface,
                      borderColor: colors.hairline,
                    },
                  ]}
                >
                  <View
                    ref={(node) => register('grid', item.id, node)}
                    collapsable={false}
                    pointerEvents="none"
                    style={StyleSheet.absoluteFill}
                  />
                  <Animated.View style={[StyleSheet.absoluteFill, {
                    opacity: hiddenArtworkId === item.id && incomingGrid && transition?.to ? targetArtworkOpacity : 1,
                  }]}>
                    {displayPhoto ? (
                      <RNImage
                        source={{ uri: displayPhoto, cache: 'force-cache' }}
                        style={styles.gridItemPhoto}
                        resizeMode="cover"
                        fadeDuration={0}
                        onLoad={() => markArtworkLoaded('grid', item.id, 'main')}
                      />
                    ) : (
                      <View style={[styles.gridItemPhoto, { backgroundColor: colors.wash, alignItems: 'center', justifyContent: 'center' }]}>
                        <ImageIcon size={22} color={colors.subtle} />
                      </View>
                    )}

                    {/* Khung PiP thu nhá» hiá»ƒn thá»‹ áº£nh gÃ³c chá»¥p thá»© 2 náº¿u lÃ  áº£nh chá»¥p kÃ©p Dual Cam */}
                    {displayPip && (
                      <View
                        style={[
                          styles.gridItemPipWindow,
                          getPipCornerStyle(activeCorner, 5),
                          { borderColor: colors.primary },
                        ]}
                      >
                        <RNImage
                          source={{ uri: displayPip, cache: 'force-cache' }}
                          style={styles.gridItemPipPhoto}
                          resizeMode="cover"
                          fadeDuration={0}
                          onLoad={() => markArtworkLoaded('grid', item.id, 'pip')}
                        />
                      </View>
                    )}

                    {/* TÃªn tÃ¡c giáº£ á»Ÿ gÃ³c dÆ°á»›i (Ä‘Ã£ bá» thá»i gian theo yÃªu cáº§u) */}
                    <View style={styles.gridItemFooter}>
                      <Text numberOfLines={1} style={styles.gridItemAuthorText}>
                        {authorDisplay}
                      </Text>
                    </View>
                  </Animated.View>
                </TouchableOpacity>
              );
            }}
          />
        </Animated.View>
      )}
      {!isHistoryViewActive && (!isGridViewActive || incomingGrid) && (
        <Animated.View
          pointerEvents={swapping ? 'none' : 'auto'}
          needsOffscreenAlphaCompositing={incomingFeed}
          accessibilityElementsHidden={incomingGrid}
          importantForAccessibility={incomingGrid ? 'no-hide-descendants' : 'auto'}
          style={[StyleSheet.absoluteFill, { backgroundColor: colors.canvas, zIndex: incomingFeed ? 1 : 0, opacity: incomingFeed ? progress : 1 }]}
        >
          <FlatList
            ref={flatListRef}
            data={feedItems}
            onEndReached={currentPageIndex > 0 ? loadMoreMoments : undefined}
            onEndReachedThreshold={0.5}
            initialScrollIndex={Math.min(currentPageIndex, feedItems.length - 1)}
            keyExtractor={(item) => item.id}
            renderItem={renderFeedItem}
            pagingEnabled={Platform.OS === 'ios'}
            snapToInterval={listHeight}
            snapToAlignment="start"
            decelerationRate="fast"
            disableIntervalMomentum={true}
            nestedScrollEnabled={true}
            onScrollBeginDrag={() => {
              if (Platform.OS === 'android') onHorizontalScrollLockChangeRef.current?.(true);
            }}
            scrollEnabled={!quickCaptureOnly && !isPinchingCamera}
            showsVerticalScrollIndicator={false}
            onScroll={handleFeedScroll}
            scrollEventThrottle={16}
            onMomentumScrollEnd={(e) => {
              if (Platform.OS === 'android') onHorizontalScrollLockChangeRef.current?.(false);
              handleScrollEnd(e);
            }}
            onScrollEndDrag={(e) => {
              if (Platform.OS === 'android') onHorizontalScrollLockChangeRef.current?.(false);
              handleScrollEnd(e);
            }}
            initialNumToRender={1}
            maxToRenderPerBatch={2}
            windowSize={3}
            updateCellsBatchingPeriod={50}
            removeClippedSubviews={Platform.OS === 'android'}
            getItemLayout={getItemLayout}
          />
        </Animated.View>
      )}

      {/* =========================================================================
          Cá» Äá»ŠNH THANH ÄIá»€U KHIá»‚N DOCK PHÃA DÆ¯á»šI (FIXED BOTTOM DOCK)
          - NÃºt bÃªn trÃ¡i: "Lá»‹ch sá»­" (History)
          - NÃºt chÃ­nh giá»¯a: Cá»‘ Ä‘á»‹nh kÃ­ch thÆ°á»›c (Trang 0: Home, Trang >= 1: Camera)
          - NÃºt bÃªn pháº£i: "TÃ¹y chá»n chia sáº» & Quáº£n lÃ½ áº£nh" (Share / Action Button)
          - Tá»± Ä‘á»™ng áº©n khi má»Ÿ bÃ n phÃ­m Ä‘á»ƒ khÃ´ng bá»‹ Ä‘áº©y lÃªn trÃªn
         ========================================================================= */}
      {!quickCaptureOnly && !isKeyboardVisible && (
        <MobilePillNavigation
          bottomInset={insets.bottom}
          bottomOffset={4}
          items={[
            {
              key: 'history',
              accessibilityLabel: isHistoryViewActive ? t.moments.backToFeed : t.moments.myMomentsTitle,
              Icon: Calendar,
              sfSymbol: 'calendar',
              sfSelectedSymbol: 'calendar',
              active: isHistoryViewActive,
              onPress: () => {
                if (transition || isHistoryViewActive) return;
                if (isGridViewActive) setIsGridViewActive(false);
                setIsHistoryViewActive(true);
              },
            },
            {
              key: 'moment-camera',
              accessibilityLabel: t.moments.cameraOrTopA11y,
              Icon: Camera,
              sfSymbol: 'camera',
              sfSelectedSymbol: 'camera.fill',
              active: !isHistoryViewActive && !isGridViewActive,
              onPress: () => {
                if (transition) return;
                if (isHistoryViewActive || isGridViewActive) {
                  setIsHistoryViewActive(false);
                  setIsGridViewActive(false);
                }
                if (currentPageIndex !== 0 || isHistoryViewActive || isGridViewActive) {
                  scrollToCamera();
                }
              },
            },
            {
              key: 'grid',
              accessibilityLabel: t.moments.gridModeA11y,
              Icon: LayoutGrid,
              sfSymbol: 'square.grid.2x2',
              sfSelectedSymbol: 'square.grid.2x2.fill',
              active: isGridViewActive,
              onPress: () => {
                if (transition || isGridViewActive) return;
                toggleGrid();
              },
            },
          ]}
        />
      )}

      {!isHistoryViewActive && transition?.artwork && transition.from && (
        <Animated.View
          pointerEvents="none"
          importantForAccessibility="no-hide-descendants"
          style={[
            styles.gridTransitionArtwork,
            {
              left: transition.from.x,
              top: transition.from.y,
              width: transition.from.width,
              height: transition.from.height,
              opacity: transitionOpacity,
              transform: artworkTransform,
            },
          ]}
        >
          <RNImage
            source={{ uri: transition.artwork.uri }}
            style={styles.gridItemPhoto}
            resizeMode="cover"
            fadeDuration={0}
            onLoad={() => artworkLoaded('main')}
            onError={artworkFailed}
          />
        </Animated.View>
      )}
      {!isHistoryViewActive && transition?.artwork?.pipUri && pipArtwork && (
        <Animated.View
          pointerEvents="none"
          importantForAccessibility="no-hide-descendants"
          style={[
            styles.gridTransitionPipArtwork,
            pipArtwork.frame,
            { borderColor: colors.primary, opacity: transitionOpacity, transform: pipArtwork.transform },
          ]}
        >
          <RNImage
            source={{ uri: transition.artwork.pipUri }}
            style={styles.gridItemPipPhoto}
            resizeMode="cover"
            fadeDuration={0}
            onLoad={() => artworkLoaded('pip')}
            onError={artworkFailed}
          />
        </Animated.View>
      )}

      {/* =========================================================================
          ACTION MENU MODAL (POPOVER / BOTTOM SHEET) Gáº®N LIá»€N Vá»šI áº¢NH ÄANG HIá»‚N THá»Š
         ========================================================================= */}
      <Modal
        visible={isActionMenuOpen}
        transparent
        animationType="fade"
        onRequestClose={() => {
          setIsActionMenuOpen(false);
          setSelectedMomentForAction(null);
          setActionConfirmMode(null);
        }}
      >
        <TouchableOpacity
          activeOpacity={1}
          onPress={() => {
            setIsActionMenuOpen(false);
            setSelectedMomentForAction(null);
            setActionConfirmMode(null);
          }}
          style={styles.actionModalOverlay}
        >
          {isGlass ? (
            <BlurView
              intensity={glassTheme.blur.intensity}
              tint={glassTheme.blur.tint}
              style={StyleSheet.absoluteFill}
            />
          ) : (
            <View
              style={[
                StyleSheet.absoluteFill,
                { backgroundColor: isDark ? 'rgba(0, 0, 0, 0.72)' : 'rgba(0, 0, 0, 0.45)' },
              ]}
            />
          )}

          <TouchableOpacity
            activeOpacity={1}
            style={[
              styles.actionModalSheet,
              {
                backgroundColor: isGlass ? glassTheme.colors.glassBgSheet : colors.surface,
                borderColor: isGlass ? glassTheme.colors.glassBorder : colors.hairline,
                paddingBottom: Math.max(insets.bottom + 16, Platform.OS === 'ios' ? 36 : 24),
              },
            ]}
          >
            {/* Sheet Drag Handle */}
            <View style={[styles.actionSheetHandle, { backgroundColor: colors.hairline }]} />

            {/* Header with Photo Preview Thumbnail */}
            <View style={[styles.actionSheetHeader, { borderBottomColor: colors.hairline }]}>
              <View style={styles.actionHeaderLeft}>
                {currentActivePhotoUrl ? (
                  <RNImage source={{ uri: resolveMobileMediaUrl(currentActivePhotoUrl) }} style={styles.actionHeaderThumb} resizeMode="cover" />
                ) : (
                  <View style={[styles.actionHeaderThumb, { backgroundColor: colors.wash, alignItems: 'center', justifyContent: 'center' }]}>
                    <ImageIcon size={20} color={colors.subtle} />
                  </View>
                )}
                <View style={{ flex: 1 }}>
                  <Text style={[styles.actionSheetTitle, { color: colors.text }]}>
                    {t.chat.momentOf.replace('{author}', currentAuthorName)}
                  </Text>
                  <Text style={[styles.actionSheetSub, { color: colors.subtle }]}>
                    {circleName}
                  </Text>
                </View>
              </View>

              <TouchableOpacity
                hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                onPress={() => {
                  setIsActionMenuOpen(false);
                  setSelectedMomentForAction(null);
                  setActionConfirmMode(null);
                }}
                style={[styles.actionCloseBtn, { backgroundColor: colors.wash }]}
                accessibilityLabel={t.common.close}
              >
                <X size={16} color={colors.subtle} />
              </TouchableOpacity>
            </View>

            {actionConfirmMode ? (
              <View
                style={[
                  styles.actionConfirmCard,
                  {
                    backgroundColor: isDark ? 'rgba(185, 28, 28, 0.14)' : 'rgba(185, 28, 28, 0.08)',
                    borderColor: isDark ? 'rgba(248, 113, 113, 0.4)' : 'rgba(185, 28, 28, 0.28)',
                  },
                ]}
              >
                <Text style={[styles.actionConfirmTitle, { color: colors.text }]}>
                  {actionConfirmMode === 'delete'
                    ? t.moments.deleteMomentForeverTitle
                    : t.moments.deleteForMeTitle}
                </Text>
                <Text style={[styles.actionConfirmDesc, { color: colors.subtle }]}>
                  {actionConfirmMode === 'delete'
                    ? t.moments.deleteMomentForeverDesc
                    : t.moments.hideMomentConfirm}
                </Text>
                <View style={styles.actionConfirmBtnsRow}>
                  <TouchableOpacity
                    activeOpacity={0.8}
                    disabled={isActionProcessing}
                    onPress={() => setActionConfirmMode(null)}
                    style={[
                      styles.actionConfirmCancelBtn,
                      { backgroundColor: colors.wash, borderColor: colors.hairline },
                    ]}
                  >
                    <Text style={[styles.actionConfirmCancelText, { color: colors.text }]}>
                      {t.common.cancel}
                    </Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    activeOpacity={0.85}
                    disabled={isActionProcessing}
                    onPress={handleConfirmDeleteMoment}
                    style={[styles.actionConfirmDangerBtn, { backgroundColor: MOBILE_PALETTE.dangerDark }]}
                  >
                    {isActionProcessing ? (
                      <ActivityIndicator size="small" color={MOBILE_PALETTE.white} />
                    ) : (
                      <Text style={styles.actionConfirmDangerText}>
                        {t.common.delete}
                      </Text>
                    )}
                  </TouchableOpacity>
                </View>
              </View>
            ) : (
              /* Action Items List: Chia sáº», LÆ°u, XoÃ¡ */
              <View style={styles.actionList}>
                {/* Option 2: LÆ°u */}
                <TouchableOpacity
                  activeOpacity={0.75}
                  disabled={isActionProcessing}
                  onPress={() => void handleSaveImage()}
                  style={[styles.actionItem, { backgroundColor: colors.surface, borderColor: colors.hairline }]}
                >
                  {isActionProcessing ? (
                    <ActivityIndicator size="small" color={colors.sage} />
                  ) : (
                    <Download size={22} color={colors.sage} />
                  )}
                  <View style={styles.actionItemInfo}>
                    <Text style={[styles.actionItemTitle, { color: colors.text, fontWeight: '600' }]}>{t.common.save}</Text>
                  </View>
                </TouchableOpacity>

                {/* Option 3: XoÃ¡ */}
                <TouchableOpacity
                  activeOpacity={0.75}
                  disabled={isActionProcessing}
                  onPress={handleRequestDeleteMoment}
                  style={[
                    styles.actionItem,
                    {
                      backgroundColor: isDark ? 'rgba(185, 28, 28, 0.12)' : 'rgba(185, 28, 28, 0.08)',
                      borderColor: isDark ? 'rgba(248, 113, 113, 0.35)' : 'rgba(185, 28, 28, 0.25)',
                    },
                  ]}
                >
                  <Trash2 size={22} color={colors.danger} />
                  <View style={styles.actionItemInfo}>
                    <Text style={[styles.actionItemTitle, { color: colors.danger, fontWeight: '700' }]}>
                      {t.common.delete}
                    </Text>
                  </View>
                </TouchableOpacity>
                {Boolean(circleId) && targetActionMoment && (targetActionMoment.authorId || targetActionMoment.author?.id || targetActionMoment.userId) !== user?.id && (
                  <TouchableOpacity accessibilityRole="button" style={[styles.actionItem, { backgroundColor: colors.surface, borderColor: colors.hairline }]} onPress={() => {
                    setReportMomentId(targetActionMoment.id);
                    setIsActionMenuOpen(false);
                    setSelectedMomentForAction(null);
                  }}>
                    <View style={[styles.actionIconBox, { backgroundColor: colors.wash }]}><Flag size={18} color={colors.text} /></View>
                        <Text style={{ color: colors.text }}>{t.moderation.report}</Text></TouchableOpacity>
                )}
              </View>
            )}
          </TouchableOpacity>
        </TouchableOpacity>
      </Modal>

      {/* Screen Flash: dùng Modal chỉ trên Android để vượt qua SurfaceView camera; iOS dùng View thường để tránh kẹt RCTModalHostView khi back */}
      {Platform.OS === 'android' ? (
        <Modal
          visible={isScreenFlashing}
          transparent={true}
          animationType="none"
          statusBarTranslucent={true}
          onRequestClose={() => {}}
        >
          <View style={{ flex: 1, backgroundColor: MOBILE_PALETTE.white }} />
        </Modal>
      ) : isScreenFlashing ? (
        <View pointerEvents="none" style={[StyleSheet.absoluteFill, { backgroundColor: MOBILE_PALETTE.white, zIndex: 999 }]} />
      ) : null}

      {/* MOMENT REACTORS MODAL (Reusing unified MobileReactionListModal) */}
      {Boolean(circleId && reportMomentId) && <MobileReportDialog key={reportMomentId} target={{ kind: 'MOMENT', circleId: circleId!, targetId: reportMomentId! }} onClose={() => setReportMomentId(undefined)} onReported={() => { void hideMomentLocally(reportMomentId!); }} />}
      <MobileReactionListModal
        visible={Boolean(selectedMomentForReactors)}
        onClose={() => setSelectedMomentForReactors(null)}
        title={t.moments.reactionsTitle}
        reactions={selectedMomentForReactors?.reactions || []}
        colors={colors}
        t={t}
        isDark={isDark}
      />

      {quickReactionTargetId && (
        <View
          style={[StyleSheet.absoluteFill, styles.quickReactionOverlay]}
          accessibilityViewIsModal
          onAccessibilityEscape={() => setQuickReactionTargetId(null)}
        >
          <TouchableOpacity
            style={StyleSheet.absoluteFill}
            activeOpacity={1}
            onPress={() => setQuickReactionTargetId(null)}
            accessibilityLabel={t.common.close}
          />
          <View style={[styles.quickReactionPicker, { backgroundColor: colors.surface, borderColor: colors.hairline }]}>
            {PROMINENT_QUICK_EMOJIS.map((emoji) => (
              <TouchableOpacity
                key={emoji}
                style={styles.quickReactionOption}
                accessibilityRole="button"
                accessibilityLabel={emoji}
                onPress={() => {
                  handleReactMoment(quickReactionTargetId, emoji);
                  setQuickReactionTargetId(null);
                }}
              >
                <Emoji emoji={emoji} size={22} />
              </TouchableOpacity>
            ))}
            <TouchableOpacity
              style={styles.quickReactionOption}
              accessibilityRole="button"
              accessibilityLabel={t.emoji.addOtherEmoji}
              onPress={() => {
                setFullEmojiTargetMomentId(quickReactionTargetId);
                setQuickReactionTargetId(null);
              }}
            >
              <Smile size={22} color={colors.subtle} />
            </TouchableOpacity>
          </View>
        </View>
      )}

      <MobileConfirmModal
        visible={Boolean(dualCaptureFailure)}
        title={t.moments.dualCaptureFailed}
        description={t.moments.dualCaptureChoice}
        cancelLabel={t.moments.retakePhoto}
        confirmLabel={t.moments.useSinglePhoto}
        variant="primary"
        onClose={() => setDualCaptureFailure(null)}
        onConfirm={() => {
          setIsDualMode(false);
          setCapturedPhotoUrl(dualCaptureFailure?.mainUri ?? null);
          setDualPipPhotoUrl(null);
          setCapturedMediaType('IMAGE');
          setDualCaptureFailure(null);
        }}
      />

      {/* Full Emoji Picker for Moments */}
      <FullEmojiPickerModal
        visible={Boolean(fullEmojiTargetMomentId)}
        onClose={() => setFullEmojiTargetMomentId(null)}
        onSelectEmoji={(emoji) => {
          if (fullEmojiTargetMomentId) {
            handleReactMoment(fullEmojiTargetMomentId, emoji);
            setFullEmojiTargetMomentId(null);
          }
        }}
        title={t.chat.reactAction}
      />

    </View>
  );
}

