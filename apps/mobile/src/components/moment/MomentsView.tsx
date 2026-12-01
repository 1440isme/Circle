import { MobileReportDialog } from '../moderation/MobileReportDialog';
import React, { useState, useRef, useEffect, useMemo, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  TextInput,
  ActivityIndicator,
  Platform,
  Image as RNImage,
  useWindowDimensions,
  FlatList,
  Modal,
  ScrollView,
  Share as RNShare,
  NativeSyntheticEvent,
  NativeScrollEvent,
  Animated,
  Easing,
  PanResponder,
  KeyboardAvoidingView,
  Vibration,
  Keyboard,
  GestureResponderEvent,
} from 'react-native';
import Svg, { Circle } from 'react-native-svg';
import { BlurView } from 'expo-blur';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Constants, { ExecutionEnvironment } from 'expo-constants';
import * as Haptics from 'expo-haptics';
import { CameraView, CameraType, useCameraPermissions, useMicrophonePermissions } from 'expo-camera';
import * as Location from 'expo-location';
import { File, Paths, Directory } from 'expo-file-system';
import * as MediaLibrary from 'expo-media-library';
import * as Sharing from 'expo-sharing';
import { captureRef } from 'react-native-view-shot';

const AnimatedCircle = Animated.createAnimatedComponent(Circle);
const SHUTTER_SIZE = 92;
const PROGRESS_STROKE_WIDTH = 5;
const PROGRESS_RADIUS = (SHUTTER_SIZE - PROGRESS_STROKE_WIDTH) / 2;
const PROGRESS_CIRCUMFERENCE = 2 * Math.PI * PROGRESS_RADIUS;

import {
  Flag,
  Camera,
  Video as VideoIcon,
  RefreshCw,
  Zap,
  ZapOff,
  Home,
  Send,
  Heart,
  Image as ImageIcon,
  ChevronDown,
  ChevronUp,
  X,
  Sparkles,
  History,
  Calendar,
  LayoutGrid,
  RotateCcw,
  MessageCircle,
  Share2,
  Download,
  Users,
  Filter,
  Check,
  Layers,
  Maximize2,
  Minimize2,
  MapPin,
  Trash2,
  Smile,
} from 'lucide-react-native';
import { useThemeStore } from '../../stores/theme.store';
import { useQueryClient } from '@tanstack/react-query';
import { getMobileSocket } from '../../services/socket';
import { getGlassTheme } from '../../constants/glass-theme';
import { useLanguageStore } from '../../stores/language.store';
import { useAuthStore } from '../../stores/auth.store';
import {
  useCircleMomentsQuery,
  useCircleMembersQuery,
  useReactMomentMutation,
  useCreateMomentMutation,
  useDeleteMomentMutation,
  useReplyMomentMutation,
} from '../../hooks/use-circle-queries';
import { getItem, setItem } from '../../services/storage';
import { uploadMobileMedia } from '../../services/storage-upload.service';
import { resolveMobileMediaUrl } from '../../services/api';
import { Emoji } from '../ui/Emoji';
import { FullEmojiPickerModal } from '../ui/FullEmojiPickerModal';
import { MobileReactionListModal } from '../ui/MobileReactionListModal';
import { MomentHistoryView, resolveMomentLocation } from './MomentHistoryView';
import { PROMINENT_QUICK_EMOJIS, parseMomentPhotoParts } from '@circle/shared';
import { styles } from './moments.styles';
import { MomentVideoPlayer } from './MomentVideoPlayer';


const isExpoGo =
  Constants.executionEnvironment === ExecutionEnvironment.StoreClient ||
  (Constants as any).appOwnership === 'expo';

// Safe dynamic resolution for native MultiCam module (only active on Development Build)
let DualCameraFrontView: any = null;
let DualCameraBackView: any = null;
let takeDualPictureAsync: any = null;
let checkDualCameraHardwareSupportedAsync: (() => Promise<boolean>) | null = null;

if (!isExpoGo) {
  try {
    // eslint-disable-next-line @typescript-eslint/no-var-requires
    const dualCam = require('expo-dual-camera');
    DualCameraFrontView = dualCam?.DualCameraFrontView;
    DualCameraBackView = dualCam?.DualCameraBackView;
    takeDualPictureAsync = dualCam?.takePictureAsync;
    checkDualCameraHardwareSupportedAsync = dualCam?.isSupported;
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
  if (isNaN(date.getTime())) return '';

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

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/);
  if (parts.length === 1) return parts[0].substring(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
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

  const currentCornerRef = useRef(initialCornerIndex % 4);
  const startCoords = getCornerCoords(initialCornerIndex, momentSize);
  const pan = useRef(new Animated.ValueXY(startCoords)).current;
  const scale = useRef(new Animated.Value(1)).current;
  const lastCoordRef = useRef(startCoords);
  const dragOriginRef = useRef({ x: 0, y: 0 });
  const isPickedUpRef = useRef(false);

  useEffect(() => {
    if (momentSize > 0 && Math.abs(momentSize - actualSizeRef.current) > 1) {
      setActualSize(momentSize);
      actualSizeRef.current = momentSize;
      const target = getCornerCoords(currentCornerRef.current, momentSize);
      lastCoordRef.current = target;
      pan.setValue(target);
    }
  }, [momentSize]);

  const animateToCorner = (targetIdx: number) => {
    const target = getCornerCoords(targetIdx, actualSizeRef.current);
    currentCornerRef.current = targetIdx;
    lastCoordRef.current = target;
    onCornerChange?.(targetIdx);
    Animated.parallel([
      Animated.spring(pan, {
        toValue: target,
        useNativeDriver: false,
        friction: 9,
        tension: 50,
        velocity: 0,
      }),
      Animated.spring(scale, {
        toValue: 1,
        useNativeDriver: false,
        friction: 7,
      }),
    ]).start();
  };

  const panResponder = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onStartShouldSetPanResponderCapture: () => true,
      onMoveShouldSetPanResponder: (_, gestureState) => {
        return Math.abs(gestureState.dx) > 2 || Math.abs(gestureState.dy) > 2;
      },
      onMoveShouldSetPanResponderCapture: (_, gestureState) => {
        return Math.abs(gestureState.dx) > 2 || Math.abs(gestureState.dy) > 2;
      },
      onPanResponderTerminationRequest: () => false,
      onPanResponderGrant: () => {
        onDragStart?.();
        isPickedUpRef.current = false;
        dragOriginRef.current = { x: 0, y: 0 };
      },
      onPanResponderMove: (_, gestureState) => {
        const maxOffset = Math.max(actualSizeRef.current - PIP_SIZE - margin, margin);
        if (!isPickedUpRef.current && (Math.abs(gestureState.dx) > 3 || Math.abs(gestureState.dy) > 3)) {
          isPickedUpRef.current = true;
          dragOriginRef.current = { x: gestureState.dx, y: gestureState.dy };
          try { Vibration.vibrate(20); } catch {}
          Animated.spring(scale, {
            toValue: 1.06,
            useNativeDriver: false,
            friction: 6,
          }).start();
        }
        if (isPickedUpRef.current) {
          const deltaX = gestureState.dx - dragOriginRef.current.x;
          const deltaY = gestureState.dy - dragOriginRef.current.y;
          const newX = Math.max(margin, Math.min(lastCoordRef.current.x + deltaX, maxOffset));
          const newY = Math.max(margin, Math.min(lastCoordRef.current.y + deltaY, maxOffset));
          pan.setValue({ x: newX, y: newY });
        }
      },
      onPanResponderRelease: (_, gestureState) => {
        onDragEnd?.();
        const maxOffset = Math.max(actualSizeRef.current - PIP_SIZE - margin, margin);
        const movedDistance = Math.hypot(gestureState.dx, gestureState.dy);
        if (!isPickedUpRef.current || movedDistance < 8) {
          // Tap -> swap
          isPickedUpRef.current = false;
          try { Vibration.vibrate(15); } catch {}
          onSwap();
          return;
        }

        // Snap to closest corner
        isPickedUpRef.current = false;
        const deltaX = gestureState.dx - dragOriginRef.current.x;
        const deltaY = gestureState.dy - dragOriginRef.current.y;
        const currentX = Math.max(margin, Math.min(lastCoordRef.current.x + deltaX, maxOffset));
        const currentY = Math.max(margin, Math.min(lastCoordRef.current.y + deltaY, maxOffset));

        const corners = [
          { idx: 0, x: margin, y: margin },
          { idx: 1, x: maxOffset, y: margin },
          { idx: 2, x: maxOffset, y: maxOffset },
          { idx: 3, x: margin, y: maxOffset },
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

        try { Vibration.vibrate(18); } catch {}
        animateToCorner(closestCorner);
      },
      onPanResponderTerminate: () => {
        onDragEnd?.();
        isPickedUpRef.current = false;
        animateToCorner(currentCornerRef.current);
      },
    })
  ).current;

  return (
    <View
      style={[StyleSheet.absoluteFill, { zIndex: 10 }]}
      pointerEvents="box-none"
      onLayout={(e) => {
        const { width } = e.nativeEvent.layout;
        if (width > 0 && Math.abs(width - actualSizeRef.current) > 2) {
          setActualSize(width);
          actualSizeRef.current = width;
          const target = getCornerCoords(currentCornerRef.current, width);
          lastCoordRef.current = target;
          pan.setValue(target);
        }
      }}
    >
      <Animated.View
        {...panResponder.panHandlers}
        style={[
          styles.pipFloatingBox,
          {
            zIndex: 10,
            elevation: 6,
            borderColor: primaryColor,
            transform: [
              ...pan.getTranslateTransform(),
              { scale },
            ],
          },
        ]}
      >
        <RNImage source={{ uri: pipUrl }} style={styles.pipFloatingImage} resizeMode="cover" />
        <View style={[styles.pipSwapOverlay, { backgroundColor: 'rgba(0,0,0,0.65)' }]} pointerEvents="none">
          <RefreshCw size={9} color="#FFFFFF" />
          <Text style={styles.pipBadgeText}>{useLanguageStore.getState().t?.moments?.tapToSwitchPip || ''}</Text>
        </View>
      </Animated.View>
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
  onReport: (id: string) => void;
  reportLabel: string;
  onSetScrollEnabled: (enabled: boolean) => void;
  onCornerChange: (momentId: string, newCorner: number) => void;
  onSwap: (momentId: string) => void;
  onOpenChatReply: (momentId: string, authorName: string) => void;
  onReplyWithPhoto: (authorName: string) => void;
  onSendChatReply: (momentId: string) => void;
  onChangeChatReplyText: (text: string) => void;
  onCancelChatReply: () => void;
  onSelectReactors: (moment: any) => void;
  onReactMoment: (momentId: string, emoji: string) => void;
  onOpenFullEmoji?: (momentId: string) => void;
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
  onReport,
  reportLabel,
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
  onOpenFullEmoji,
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
    <View style={[styles.pageContainer, { width: windowWidth, height: listHeight }]}>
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
            <View style={[styles.authorAvatar, { backgroundColor: `${colors.sage}18` }]}>
              {authorAvatar ? (
                <RNImage source={{ uri: resolveMobileMediaUrl(authorAvatar) }} style={styles.authorAvatarImg} />
              ) : (
                <Text style={[styles.authorAvatarText, { color: colors.sage }]}>
                  {getInitials(authorName)}
                </Text>
              )}
            </View>
            <View>
              <Text style={[styles.authorDisplayName, { color: colors.text }]}>
                {authorName}
              </Text>
              <Text style={[styles.momentTimeText, { color: colors.subtle }]}>
                {formattedDate}
              </Text>
            </View>
          </View>
          {currentUserId && !isAuthor && <TouchableOpacity accessibilityRole="button" accessibilityLabel={reportLabel} onPress={() => onReport(m.id)} style={[styles.actionCloseBtn, { backgroundColor: colors.wash }]} hitSlop={8}>
            <Flag size={16} color={colors.subtle} />
          </TouchableOpacity>}
        </View>

        {/* 1:1 Rounded Square Photo / Video with In-photo Caption Overlay & Dual View PiP (Nháº¥n giá»¯ Ä‘á»ƒ má»Ÿ tÃ¹y chá»n) */}
        <TouchableOpacity
          activeOpacity={1}
          delayLongPress={220}
          onLongPress={() => onOpenActionMenu(m)}
          style={[styles.momentPhotoFrame, { backgroundColor: colors.wash }]}
        >
          {displayMain ? (
            m.mediaType === 'VIDEO' || displayMain.includes('.mp4') || displayMain.includes('.webm') ? (
              <MomentVideoPlayer uri={displayMain} style={styles.momentPhotoImage} />
            ) : (
              <RNImage source={{ uri: displayMain }} style={styles.momentPhotoImage} resizeMode="cover" />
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
                  maxLength={500}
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
        </TouchableOpacity>

        {/* Card Bottom: Reply Into Chat + Reply With Photo + Quick Emoji Reactions */}
        <View style={[styles.momentFeedFooter, { borderTopColor: colors.hairline }]}>
          <View style={{ flexDirection: 'row', gap: 10, alignItems: 'center' }}>
            <TouchableOpacity
              activeOpacity={0.7}
              hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
              onPress={() => onOpenChatReply(m.id, authorName)}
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
                        <View style={[styles.authorStackAvatar, { backgroundColor: colors.primary, borderColor: colors.surface }]}>
                          {reactorAvatar ? (
                            <RNImage
                              source={{ uri: resolveMobileMediaUrl(reactorAvatar) }}
                              style={styles.authorStackAvatarImg}
                            />
                          ) : (
                            <Text style={[styles.authorStackAvatarText, { color: colors.onPrimary }]}>
                              {getInitials(reactorName)}
                            </Text>
                          )}
                        </View>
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
              {(m.userReaction && !PROMINENT_QUICK_EMOJIS.includes(m.userReaction)
                ? [...PROMINENT_QUICK_EMOJIS, m.userReaction]
                : PROMINENT_QUICK_EMOJIS
              ).map((emoji) => {
                const isSelected = m.userReaction === emoji;

                return (
                  <TouchableOpacity
                    key={emoji}
                    onPress={() => onReactMoment(m.id, emoji)}
                    activeOpacity={0.7}
                    style={{
                      padding: 4,
                      transform: [{ scale: isSelected ? 1.25 : 1 }],
                      opacity: isSelected ? 1 : 0.75,
                    }}
                  >
                    <Emoji emoji={emoji} size={19} />
                  </TouchableOpacity>
                );
              })}

              <TouchableOpacity
                onPress={() => onOpenFullEmoji?.(m.id)}
                activeOpacity={0.7}
                hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}
                style={{ padding: 4 }}
                accessibilityLabel={tEmoji?.addOtherEmoji || ''}
              >
                <Smile size={19} color={colors.subtle} />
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
  selectedMemberId?: string | 'all';
  onSelectMemberId?: (id: string | 'all') => void;
  isHistoryActive?: boolean;
  onHistoryActiveChange?: (active: boolean) => void;
  historyViewMode?: 'month' | 'map';
  onHistoryViewModeChange?: (mode: 'month' | 'map') => void;
}

type FeedItem =
  | { type: 'camera'; id: string }
  | { type: 'empty'; id: string }
  | { type: 'moment'; id: string; data: any; index: number };

export function MomentsView({
  circleId,
  circleName,
  isActive = true,
  selectedMemberId: controlledMemberId,
  onSelectMemberId,
  isHistoryActive: controlledHistoryActive,
  onHistoryActiveChange,
  historyViewMode: controlledHistoryViewMode,
  onHistoryViewModeChange,
}: MomentsViewProps) {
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
        queryClient.invalidateQueries({ queryKey: ['moments'] });
      }
    };

    getMobileSocket().then((sock) => {
      if (!isMounted || !sock) return;
      sockInstance = sock;
      sock.on('moment:new', handleMomentRealtime);
      sock.on('moment:deleted', handleMomentRealtime);
      sock.on('moment:reaction', handleMomentRealtime);
    });

    return () => {
      isMounted = false;
      if (sockInstance) {
        sockInstance.off('moment:new', handleMomentRealtime);
        sockInstance.off('moment:deleted', handleMomentRealtime);
        sockInstance.off('moment:reaction', handleMomentRealtime);
      }
    };
  }, [queryClient]);

  const flatListRef = useRef<FlatList<FeedItem>>(null);
  const cameraRef = useRef<CameraView>(null);
  const stableContainerHeightRef = useRef<number>(windowHeight - 170);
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
  const [micPermission, requestMicPermission] = useMicrophonePermissions();

  // Video recording & mode states
  const [captureMode, setCaptureMode] = useState<'picture' | 'video'>('picture');
  const [isRecordingVideo, setIsRecordingVideo] = useState<boolean>(false);
  const recordingProgressAnim = useRef(new Animated.Value(0)).current;
  const recordingTimerRef = useRef<NodeJS.Timeout | null>(null);
  const isRecordingRef = useRef<boolean>(false);
  const pressStartTimeRef = useRef<number>(0);
  const longPressTriggeredRef = useRef<boolean>(false);
  const [capturedMediaType, setCapturedMediaType] = useState<'IMAGE' | 'VIDEO'>('IMAGE');
  // Hybrid Dual-Photo Export State & Ref (dÃ¹ng ghÃ©p 1 áº£nh duy nháº¥t khi LÆ°u / Chia sáº»)
  const [exportingCompositeData, setExportingCompositeData] = useState<{
    mainUri: string;
    pipUri?: string | null;
    cornerIndex: number;
    caption?: string | null;
  } | null>(null);
  const compositeCaptureViewRef = useRef<React.ElementRef<typeof View>>(null);
  const compositeMainLoadedRef = useRef(false);
  const compositePipLoadedRef = useRef(false);
  const compositeResolveRef = useRef<(() => void) | null>(null);

  const handleMainImageLoaded = useCallback(() => {
    compositeMainLoadedRef.current = true;
    if (compositePipLoadedRef.current || !exportingCompositeData?.pipUri) {
      compositeResolveRef.current?.();
    }
  }, [exportingCompositeData?.pipUri]);

  const handlePipImageLoaded = useCallback(() => {
    compositePipLoadedRef.current = true;
    if (compositeMainLoadedRef.current) {
      compositeResolveRef.current?.();
    }
  }, []);

  const progressStrokeOffset = recordingProgressAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [PROGRESS_CIRCUMFERENCE, 0],
  });

  useEffect(() => {
    return () => {
      if (recordingTimerRef.current) {
        clearTimeout(recordingTimerRef.current);
      }
    };
  }, []);

  // Queries & Mutations
  const { data: moments = [], isLoading: isLoadingMoments } = useCircleMomentsQuery(circleId);
  const { data: members = [] } = useCircleMembersQuery(circleId);
  const createMomentMutation = useCreateMomentMutation(circleId);
  const deleteMomentMutation = useDeleteMomentMutation(circleId);
  const reactMomentMutation = useReactMomentMutation(circleId);
  const replyMomentMutation = useReplyMomentMutation(circleId);

  // Hidden moments state (for moments hidden/deleted by current user from their own view)
  const [hiddenMomentIds, setHiddenMomentIds] = useState<Set<string>>(new Set());

  useEffect(() => {
    (async () => {
      try {
        const stored = await getItem('circle_hidden_moments');
        if (stored) {
          const arr = JSON.parse(stored);
          if (Array.isArray(arr)) {
            setHiddenMomentIds(new Set(arr));
          }
        }
      } catch {}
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
  const [isGridViewActive, setIsGridViewActive] = useState<boolean>(false);
  const [reportMomentId, setReportMomentId] = useState<string>();
  const [selectedMomentForAction, setSelectedMomentForAction] = useState<any | null>(null);

  // History / Account Owner Moments Archive Modal & View Mode
  const [internalHistoryActive, setInternalHistoryActive] = useState<boolean>(false);
  const isHistoryViewActive = controlledHistoryActive !== undefined ? controlledHistoryActive : internalHistoryActive;
  const setIsHistoryViewActive = onHistoryActiveChange || setInternalHistoryActive;

  const [internalHistoryViewMode, setInternalHistoryViewMode] = useState<'month' | 'map'>('month');
  const historyViewMode = controlledHistoryViewMode !== undefined ? controlledHistoryViewMode : internalHistoryViewMode;
  const setHistoryViewMode = onHistoryViewModeChange || setInternalHistoryViewMode;

  // Reactors List Modal (Author only)
  const [selectedMomentForReactors, setSelectedMomentForReactors] = useState<any | null>(null);
  const [reactorEmojiFilter, setReactorEmojiFilter] = useState<string>('ALL');

  // Full Emoji Picker Modal
  const [fullEmojiTargetMomentId, setFullEmojiTargetMomentId] = useState<string | null>(null);

  // Real Camera Viewfinder States (Moment UI & Dual View)
  const [cameraFacing, setCameraFacing] = useState<CameraType>('front');
  const [flashMode, setFlashMode] = useState<boolean>(false);
  const [isDualMode, setIsDualMode] = useState<boolean>(false);
  const [isHardwareConcurrentSupported, setIsHardwareConcurrentSupported] = useState<boolean>(false);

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
        });
    }
    return () => {
      isMounted = false;
    };
  }, []);

  const canUseNativeConcurrent = hasNativeDualCam && isHardwareConcurrentSupported;
  // Zoom camera:
  // Cam trÆ°á»›c: DÆ°á»›i 1x (< 0.04) lÃ  gÃ³c rá»™ng toÃ n cáº£m biáº¿n (dáº¡ng khung icon), 0.06 tÆ°Æ¡ng á»©ng chuáº©n 1.0x (Ä‘á»¡ gáº§n, tá»± nhiÃªn), phÃ³ng Ä‘áº¡i lÃªn tá»›i 5x (0.85)
  // Cam sau: 0.00 tÆ°Æ¡ng á»©ng 0.5x (siÃªu rá»™ng), 0.12 tÆ°Æ¡ng á»©ng 1.0x, 0.95 tÆ°Æ¡ng á»©ng 5.0x
  const [cameraZoom, setCameraZoom] = useState<number>(0.06); // Máº·c Ä‘á»‹nh á»Ÿ 1x (0.06) cho cam trÆ°á»›c
  const [isPinchingCamera, setIsPinchingCamera] = useState<boolean>(false);
  const pinchStartDistanceRef = useRef<number | null>(null);
  const pinchStartZoomRef = useRef<number>(0.0);
  const [availableLenses, setAvailableLenses] = useState<string[]>([]);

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
      onStartShouldSetPanResponder: (evt) => evt.nativeEvent.touches.length === 2,
      onMoveShouldSetPanResponder: (evt) => evt.nativeEvent.touches.length === 2,
      onPanResponderTerminationRequest: () => true,
      onPanResponderGrant: (evt) => {
        const touches = evt.nativeEvent.touches;
        if (touches.length === 2) {
          setIsPinchingCamera(true);
          const dx = touches[0].pageX - touches[1].pageX;
          const dy = touches[0].pageY - touches[1].pageY;
          pinchStartDistanceRef.current = Math.sqrt(dx * dx + dy * dy);
          pinchStartZoomRef.current = cameraZoom;
        }
      },
      onPanResponderMove: (evt) => {
        const touches = evt.nativeEvent.touches;
        if (touches.length === 2 && pinchStartDistanceRef.current && pinchStartDistanceRef.current > 0) {
          const dx = touches[0].pageX - touches[1].pageX;
          const dy = touches[0].pageY - touches[1].pageY;
          const currentDistance = Math.sqrt(dx * dx + dy * dy);
          const ratio = currentDistance / pinchStartDistanceRef.current;
          // Khá»­ rung sai sá»‘ nhá» dÆ°á»›i 2% Ä‘á»ƒ chuyá»ƒn Ä‘á»™ng Ãªm Ã¡i
          if (Math.abs(ratio - 1) < 0.02) return;
          const delta = (ratio - 1) * 0.32;
          // Giá»›i háº¡n Ä‘á»™ zoom tá»‘i Ä‘a an toÃ n [0, 0.90] giÃºp phÃ³ng to thu nhá» mÆ°á»£t mÃ 
          const nextZoom = Math.max(0, Math.min(pinchStartZoomRef.current + delta, 0.90));
          setCameraZoom(nextZoom);
        }
      },
      onPanResponderRelease: () => {
        pinchStartDistanceRef.current = null;
        setIsPinchingCamera(false);
      },
      onPanResponderTerminate: () => {
        pinchStartDistanceRef.current = null;
        setIsPinchingCamera(false);
      },
    })
  ).current;

  // Layout calculations: full container height (synchronized with unified 2-layer parent header)
  const listHeight = Math.max(containerHeight, 300);

  // Bá»‘ cá»¥c khung áº£nh to trÃ n viá»n sÃ¡t lá» (chá»‰ chá»«a 6px má»—i mÃ©p)
  const momentCardWidth = windowWidth - 12;
  const momentFrameSize = Math.min(
    momentCardWidth,
    listHeight > 0 ? listHeight - 195 : 380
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
        capturedLocationRef.current = result;
        return result;
      } catch {
        return null;
      }
    })();

    locationPromiseRef.current = promise;
    return promise;
  };

  useEffect(() => {
    if (capturedPhotoUrl) {
      fetchCurrentLocationSilently();
    } else {
      capturedLocationRef.current = null;
      locationPromiseRef.current = null;
    }
  }, [capturedPhotoUrl]);

  // Track camera facing in ref to avoid stale closure
  const cameraFacingRef = useRef<CameraType>(cameraFacing);
  cameraFacingRef.current = cameraFacing;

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

  const animatePipToCorner = (targetIdx: number) => {
    const target = getPipCornerCoords(targetIdx);
    pipCornerIndexRef.current = targetIdx;
    setPipCornerIndex(targetIdx);
    currentPipCoordRef.current = target;
    Animated.parallel([
      Animated.spring(pipPan, {
        toValue: target,
        useNativeDriver: false,
        friction: 9,
        tension: 50,
        velocity: 0,
      }),
      Animated.spring(pipScale, {
        toValue: 1,
        useNativeDriver: false,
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
      onMoveShouldSetPanResponder: (_, gestureState) => {
        return Math.abs(gestureState.dx) > 2 || Math.abs(gestureState.dy) > 2;
      },
      onMoveShouldSetPanResponderCapture: (_, gestureState) => {
        return Math.abs(gestureState.dx) > 2 || Math.abs(gestureState.dy) > 2;
      },
      onPanResponderTerminationRequest: () => false,
      onPanResponderGrant: () => {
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
          try { Vibration.vibrate(25); } catch {}
          Animated.spring(pipScale, {
            toValue: 1.06,
            useNativeDriver: false,
            friction: 6,
          }).start();
        }, 180);
      },
      onPanResponderMove: (_, gestureState) => {
        // Nháº¥c khung áº£nh ná»•i lÃªn Ãªm Ã¡i khi phÃ¡t hiá»‡n vuá»‘t ngÃ³n tay
        if (!isPipPickedUpRef.current && (Math.abs(gestureState.dx) > 3 || Math.abs(gestureState.dy) > 3)) {
          isPipPickedUpRef.current = true;
          pipDragOriginRef.current = { x: gestureState.dx, y: gestureState.dy };
          if (pipLongPressTimerRef.current) {
            clearTimeout(pipLongPressTimerRef.current);
            pipLongPressTimerRef.current = null;
          }
          try { Vibration.vibrate(20); } catch {}
          Animated.spring(pipScale, {
            toValue: 1.06,
            useNativeDriver: false,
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
        (flatListRef.current as any)?.setNativeProps?.({ scrollEnabled: true });
        if (pipLongPressTimerRef.current) {
          clearTimeout(pipLongPressTimerRef.current);
          pipLongPressTimerRef.current = null;
        }

        const movedDistance = Math.hypot(gestureState.dx, gestureState.dy);
        if (!isPipPickedUpRef.current || movedDistance < 8) {
          // Cháº¡m nhanh: Ngay láº­p tá»©c Ä‘á»•i camera (live) hoáº·c hoÃ¡n Ä‘á»•i áº£nh trÆ°á»›c/sau (sau khi chá»¥p)
          isPipPickedUpRef.current = false;
          try { Vibration.vibrate(15); } catch {}
          Animated.spring(pipScale, {
            toValue: 1,
            useNativeDriver: false,
            friction: 7,
          }).start();

          const curMain = capturedPhotoUrlRef.current;
          const curPip = dualPipPhotoUrlRef.current;
          if (curMain && curPip) {
            setCapturedPhotoUrl(curPip);
            setDualPipPhotoUrl(curMain);
          } else {
            setCameraFacing((prev) => (prev === 'front' ? 'back' : 'front'));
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

        try { Vibration.vibrate(18); } catch {}
        animatePipToCorner(closestCorner);
      },
      onPanResponderTerminate: () => {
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

  const [captionText, setCaptionText] = useState<string>('');
  const [replyingToAuthor, setReplyingToAuthor] = useState<string | null>(null);

  // Giá»›i háº¡n cá»©ng ná»™i dung Ä‘á»™ dÃ i chá»¯ tá»‘i Ä‘a 2 dÃ²ng (80 kÃ½ tá»±)
  const maxCaptionLength = replyingToAuthor
    ? Math.max(30, 80 - (replyingToAuthor.length + 11))
    : 80;

  const handleCaptionChange = (val: string) => {
    let sanitized = val;
    const lines = val.split('\n');
    if (lines.length > 2) {
      sanitized = lines.slice(0, 2).join('\n');
    }
    if (sanitized.length > maxCaptionLength) {
      sanitized = sanitized.slice(0, maxCaptionLength);
    }
    setCaptionText(sanitized);
  };
  const [swappedMoments, setSwappedMoments] = useState<Record<string, boolean>>({});
  // LÆ°u gÃ³c PIP ngÆ°á»i xem Ä‘Ã£ tá»± chá»‰nh cho tá»«ng khoáº£nh kháº¯c (momentId -> cornerIndex)
  const [viewerPipCorners, setViewerPipCorners] = useState<Record<string, number>>({});

  // Chat Reply Inline State (thay tháº¿ popup cáº§u kÃ¬ báº±ng thanh nháº­p trá»±c tiáº¿p trÃªn áº£nh)
  const [activeReplyMomentId, setActiveReplyMomentId] = useState<string | null>(null);
  const [activeReplyAuthorName, setActiveReplyAuthorName] = useState<string>('');
  const [chatReplyText, setChatReplyText] = useState<string>('');

  // Page Tracking & Action Menu State
  const [currentPageIndex, setCurrentPageIndex] = useState<number>(0);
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
      : selectedMember?.nickname ||
        selectedMember?.user?.profile?.displayName ||
        selectedMember?.profile?.displayName ||
        selectedMember?.user?.email?.split('@')[0] ||
        t.moments.defaultAuthorName;

  // áº¢nh gáº§n nháº¥t cho nÃºt cuá»™n xuá»‘ng Lá»‹ch sá»­
  const latestMomentPhoto = moments[0]?.photoUrl || moments[0]?.imageUrl || null;

  // Real Camera Shutter Action (100% Realtime, Instant & KhÃ´ng bá»‹ giáº­t nháº£y cam)
  const handleSnapPhoto = async () => {
    if (!isActive) return;
    if (!permission?.granted) {
      const res = await requestPermission();
      if (!res.granted) {
        showStatusNotice(t.moments.cameraCapturePermissionMsg || t.moments.cameraPermissionDenied, 'error');
        return;
      }
    }

    try {
      setIsTakingPhoto(true);

      if (isDualMode && canUseNativeConcurrent && takeDualPictureAsync) {
        // Dual Mode trÃªn thiáº¿t bá»‹ cÃ³ há»— trá»£ concurrent camera tháº­t (MultiCam):
        try {
          if (flashMode && cameraFacing === 'front') {
            setIsScreenFlashing(true);
            await new Promise((r) => setTimeout(r, 350));
          }
          const dualResult = await takeDualPictureAsync({ quality: 0.78 });
          await new Promise((r) => setTimeout(r, 100));
          setIsScreenFlashing(false);
          if (dualResult?.frontUri && dualResult?.backUri) {
            const mainUrl = cameraFacing === 'back' ? dualResult.backUri : dualResult.frontUri;
            const counterpartUrl = cameraFacing === 'back' ? dualResult.frontUri : dualResult.backUri;
            setCapturedPhotoUrl(mainUrl);
            setDualPipPhotoUrl(counterpartUrl);
            setCapturedMediaType('IMAGE');
            return;
          }
        } catch (dualErr) {
          console.warn('Native concurrent dual camera failed, smoothly falling back to sequential shot:', dualErr);
          setIsScreenFlashing(false);
        }
      }

      if (isDualMode && cameraRef.current) {
        // Dual Mode (Fallback): Chá»¥p kÃ©p 2 camera tháº­t liÃªn tiáº¿p (Sequential Dual Shot)
        if (flashMode && cameraFacing === 'front') {
          setIsScreenFlashing(true);
          await new Promise((r) => setTimeout(r, 350));
        }
        // 1. Chá»¥p bá»©c áº£nh 1 tá»« camera chÃ­nh
        const shot1 = await cameraRef.current.takePictureAsync({
          quality: 0.78,
          exif: false,
          skipProcessing: false,
        });
        await new Promise((r) => setTimeout(r, 100));
        setIsScreenFlashing(false);
        const shot1Url = shot1?.uri || (shot1?.base64 ? `data:image/jpeg;base64,${shot1.base64}` : null);

        if (!shot1Url) {
          throw new Error(t.moments.cameraCaptureError);
        }

        // 2. Láº­t sang camera Ä‘á»‘i diá»‡n Ä‘á»ƒ chá»¥p bá»©c áº£nh 2
        const secondFacing: CameraType = cameraFacing === 'front' ? 'back' : 'front';
        setCameraFacing(secondFacing);

        // Äá»£i native camera session khá»Ÿi táº¡o gÃ³c thá»© 2
        await new Promise((resolve) => setTimeout(resolve, 500));

        let shot2Url = shot1Url;
        try {
          if (cameraRef.current) {
            const shot2 = await cameraRef.current.takePictureAsync({
              quality: 0.78,
              exif: false,
              skipProcessing: false,
            });
            if (shot2?.uri) {
              shot2Url = shot2.uri;
            } else if (shot2?.base64) {
              shot2Url = `data:image/jpeg;base64,${shot2.base64}`;
            }
          }
        } catch (e) {
          console.warn('Shot 2 capture error:', e);
        }

        // 3. KhÃ´i phá»¥c láº¡i hÆ°á»›ng camera ban Ä‘áº§u
        setCameraFacing(cameraFacing);

        // 4. LÆ°u cáº£ 2 áº£nh CHá»¤P THáº¬T tá»« 2 camera cá»§a mÃ¡y
        setCapturedPhotoUrl(shot1Url);
        setDualPipPhotoUrl(shot2Url);
        setCapturedMediaType('IMAGE');
      } else if (cameraRef.current) {
        // Normal Mode: Chá»¥p báº±ng expo-camera
        if (flashMode && cameraFacing === 'front') {
          // Báº­t Screen Flash (sÃ¡ng mÃ n hÃ¬nh) 350ms Ä‘á»ƒ cáº£m biáº¿n thu sÃ¡ng máº·t
          setIsScreenFlashing(true);
          await new Promise((r) => setTimeout(r, 350));
        }

        const photo = await cameraRef.current.takePictureAsync({
          quality: 0.78,
          exif: false,
          skipProcessing: false,
          base64: true,
        });

        await new Promise((r) => setTimeout(r, 100));
        setIsScreenFlashing(false);

        const mainUrl = photo?.base64
          ? `data:image/jpeg;base64,${photo.base64}`
          : photo?.uri || null;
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
      setIsTakingPhoto(false);
      setIsScreenFlashing(false);
    }
  };

  // Dá»«ng quay GIF
  const handleStopRecording = () => {
    if (!isRecordingRef.current) return;
    if (recordingTimerRef.current) {
      clearTimeout(recordingTimerRef.current);
      recordingTimerRef.current = null;
    }
    recordingProgressAnim.stopAnimation();
    recordingProgressAnim.setValue(0);
    try {
      cameraRef.current?.stopRecording();
    } catch (err) {
      console.warn('stopRecording error:', err);
    }
  };

  // Báº¯t Ä‘áº§u quay GIF 5s khi giá»¯ nÃºt trÃ²n (khoÃ¡ khi Ä‘ang báº­t Dual Cam)
  const handleStartRecording = async () => {
    if (isRecordingRef.current || isDualMode) return;

    if (!permission?.granted) {
      const res = await requestPermission();
      if (!res.granted) {
        showStatusNotice(t.moments.cameraVideoPermissionMsg || t.moments.cameraPermissionDenied, 'error');
        return;
      }
    }

    try {
      if (captureMode !== 'video') {
        setCaptureMode('video');
        await new Promise((r) => setTimeout(r, 200));
      }

      setIsRecordingVideo(true);
      isRecordingRef.current = true;

      // Animate circular progress ring smoothly over 5 seconds
      recordingProgressAnim.setValue(0);
      Animated.timing(recordingProgressAnim, {
        toValue: 1,
        duration: 5000,
        easing: Easing.linear,
        useNativeDriver: false,
      }).start();

      if (recordingTimerRef.current) clearTimeout(recordingTimerRef.current);
      recordingTimerRef.current = setTimeout(() => {
        handleStopRecording();
      }, 5000);

      const videoResult = await cameraRef.current?.recordAsync({ maxDuration: 5 });
      if (videoResult?.uri) {
        setCapturedPhotoUrl(videoResult.uri);
        setCapturedMediaType('VIDEO');
        setDualPipPhotoUrl(null);
      }
    } catch (err: any) {
      console.warn('GIF recording error:', err);
      showStatusNotice(t.moments.gifCreateError, 'error');
    } finally {
      setIsRecordingVideo(false);
      isRecordingRef.current = false;
      recordingProgressAnim.stopAnimation();
      recordingProgressAnim.setValue(0);
      if (recordingTimerRef.current) {
        clearTimeout(recordingTimerRef.current);
        recordingTimerRef.current = null;
      }
    }
  };

  const handleFlipCamera = () => {
    setCameraFacing((prev) => {
      const next = prev === 'front' ? 'back' : 'front';
      // Cam trÆ°á»›c: máº·c Ä‘á»‹nh á»Ÿ 1x (0.06)
      // Cam sau: máº·c Ä‘á»‹nh á»Ÿ 1x (0.12)
      setCameraZoom(next === 'front' ? 0.06 : 0.12);
      return next;
    });
  };

  const handleToggleFlash = () => {
    setFlashMode((prev) => !prev);
  };

  const handleToggleZoom = () => {
    try {
      Vibration.vibrate(15);
    } catch {}
    if (cameraFacing === 'front') {
      // Cam trÆ°á»›c:
      // - Náº¿u Ä‘ang á»Ÿ gÃ³c rá»™ng < 1x (dÆ°á»›i 1x lÃ  dáº¡ng khung): báº¥m chuyá»ƒn lÃªn 1x (0.06 - ghi sá»‘ '1x')
      // - Náº¿u Ä‘ang á»Ÿ 1x trá»Ÿ lÃªn: báº¥m chuyá»ƒn xuá»‘ng gÃ³c rá»™ng hÆ¡n (0.0 - dáº¡ng khung)
      setCameraZoom((prev) => (prev < 0.04 ? 0.06 : 0.0));
    } else {
      // Cam sau: toggle giá»¯a gÃ³c siÃªu rá»™ng 0.5x (0.0) vÃ  chuáº©n 1x (0.12)
      setCameraZoom((prev) => (prev <= 0.05 ? 0.12 : 0.0));
    }
  };

  const handleToggleDualMode = () => {
    setIsDualMode((prev) => !prev);
  };

  const handleRetake = () => {
    setCapturedPhotoUrl(null);
    setDualPipPhotoUrl(null);
    setCaptionText('');
    setReplyingToAuthor(null);
    setCapturedMediaType('IMAGE');
    setIsRecordingVideo(false);
    capturedLocationRef.current = null;
    locationPromiseRef.current = null;
  };

  const handleSendMoment = async () => {
    if (!capturedPhotoUrl || !circleId) return;

    try {
      setIsTakingPhoto(true);

      const isVideo = capturedMediaType === 'VIDEO';

      // Upload main photo or video to Cloudflare R2 / Storage
      const uploadedMain = await uploadMobileMedia({
        folder: 'moments',
        uri: capturedPhotoUrl,
        contentType: isVideo ? 'video/mp4' : 'image/jpeg',
      });

      let uploadedPipUrl: string | null = null;
      if (dualPipPhotoUrl && !isVideo) {
        const uploadedPip = await uploadMobileMedia({
          folder: 'moments',
          uri: dualPipPhotoUrl,
          contentType: 'image/jpeg',
        });
        uploadedPipUrl = uploadedPip.publicUrl;
      }

      const finalPhotoUrl = uploadedPipUrl
        ? `${uploadedMain.publicUrl}#pip=${encodeURIComponent(`${uploadedPipUrl}#corner=${pipCornerIndex}`)}`
        : uploadedMain.publicUrl;

      // Silently retrieve the background-fetched location (max 1.5s race to avoid blocking send)
      let locData = capturedLocationRef.current;
      if (!locData && locationPromiseRef.current) {
        try {
          locData = await Promise.race([
            locationPromiseRef.current,
            new Promise<{ locationName: string; address: string; latitude: number; longitude: number } | null>(
              (resolve) => setTimeout(() => resolve(null), 1500),
            ),
          ]);
        } catch {
          locData = null;
        }
      }

      await createMomentMutation.mutateAsync({
        photoUrl: finalPhotoUrl,
        mediaType: capturedMediaType,
        caption: replyingToAuthor
          ? t.moments.photoReplyPrefix
              .replace('{author}', replyingToAuthor)
              .replace('{caption}', captionText.trim())
          : captionText.trim() || undefined,
        locationName: locData?.locationName || null,
        address: locData?.address || null,
        latitude: locData?.latitude ?? null,
        longitude: locData?.longitude ?? null,
        circleIds: [circleId],
      });
      setCapturedPhotoUrl(null);
      setDualPipPhotoUrl(null);
      setCaptionText('');
      setReplyingToAuthor(null);
      setCapturedMediaType('IMAGE');
      capturedLocationRef.current = null;
      locationPromiseRef.current = null;
      // Snap down to the first moment page to see the newly posted moment
      setTimeout(() => {
        flatListRef.current?.scrollToIndex({ index: 1, animated: true });
        setCurrentPageIndex(1);
      }, 350);
    } catch (err: any) {
      showStatusNotice(err?.message || t.common.unknownError, 'error');
    } finally {
      setIsTakingPhoto(false);
    }
  };


  const handleSetScrollEnabled = useCallback((enabled: boolean) => {
    (flatListRef.current as any)?.setNativeProps?.({ scrollEnabled: enabled });
  }, []);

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
    setReactorEmojiFilter('ALL');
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

  const handleOpenChatReply = useCallback((momentId: string, authorName: string) => {
    setActiveReplyMomentId((prev) => {
      if (prev === momentId) {
        Keyboard.dismiss();
        return null;
      }
      return momentId;
    });
    setActiveReplyAuthorName(authorName);
    setChatReplyText('');
  }, []);

  const handleSendChatReply = useCallback(async (momentId: string) => {
    if (!momentId || !chatReplyText.trim() || replyMomentMutation.isPending) return;

    try {
      await replyMomentMutation.mutateAsync({
        momentId,
        message: chatReplyText.trim(),
        targetCircleId: circleId,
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

  const scrollToCamera = () => {
    setIsFilterDropdownOpen(false);
    flatListRef.current?.scrollToIndex({ index: 0, animated: true });
    setCurrentPageIndex(0);
  };

  const previewPhoto = capturedPhotoUrl || null;

  // Prepare full feed items (Page 0 = Camera, Page 1..N = Filtered Moments or Empty)
  const feedItems: FeedItem[] = useMemo(() => [
    { type: 'camera', id: 'camera-view' },
    ...(filteredMoments.length === 0
      ? [{ type: 'empty' as const, id: 'empty-view' }]
      : filteredMoments.map((m: any, idx: number) => ({
        type: 'moment' as const,
        id: m.id || `moment-${idx}`,
        data: m,
        index: idx,
      }))),
  ], [filteredMoments]);

  // Active Moment / Photo Resolution for Action Menu (Há»— trá»£ nháº¥n giá»¯ áº£nh báº¥t ká»³ hoáº·c áº£nh trang hiá»‡n táº¡i)
  const currentFeedItem = feedItems[currentPageIndex] || feedItems[0];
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

  const prepareExportImageUri = async (): Promise<string | null> => {
    let rawMainUrl: string | null = null;
    let rawPipUrl: string | null = null;
    let exportCorner = 1;
    let caption: string | null = null;

    if (targetActionMoment) {
      const rawSrc = targetActionMoment.photoUrl || targetActionMoment.imageUrl;
      if (!rawSrc) return null;
      const parsed = parseMomentPhotos(rawSrc);
      const isSwapped = Boolean(swappedMoments[targetActionMoment.id]);
      rawMainUrl = isSwapped ? (parsed.pipUrl || parsed.mainUrl) : parsed.mainUrl;
      rawPipUrl = isSwapped ? parsed.mainUrl : parsed.pipUrl;
      exportCorner = viewerPipCorners[targetActionMoment.id] ?? parsed.cornerIndex ?? 1;
      caption = targetActionMoment.caption || null;
    } else if (currentFeedItem.type === 'moment' && currentFeedItem.data) {
      const rawSrc = currentFeedItem.data.photoUrl || currentFeedItem.data.imageUrl;
      if (!rawSrc) return null;
      const parsed = parseMomentPhotos(rawSrc);
      const isSwapped = Boolean(swappedMoments[currentFeedItem.data.id]);
      rawMainUrl = isSwapped ? (parsed.pipUrl || parsed.mainUrl) : parsed.mainUrl;
      rawPipUrl = isSwapped ? parsed.mainUrl : parsed.pipUrl;
      exportCorner = viewerPipCorners[currentFeedItem.data.id] ?? parsed.cornerIndex ?? 1;
      caption = currentFeedItem.data.caption || null;
    } else if (previewPhoto) {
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
      const ext = url.includes('.mp4') ? 'mp4' : url.includes('.webm') ? 'webm' : url.includes('.png') ? 'png' : 'jpg';
      const targetFile = new File(Paths.cache, `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 6)}.${ext}`);
      const downloaded = await File.downloadFileAsync(url, targetFile, { idempotent: true });
      return downloaded.uri;
    };

    const isVideo = resolvedMainUrl.includes('.mp4') || resolvedMainUrl.includes('.webm');
    if (isVideo) {
      return await ensureLocalFileUri(resolvedMainUrl, 'moment_video');
    }

    // Náº¿u khÃ´ng cÃ³ áº£nh phá»¥ PiP (áº¢nh Ä‘Æ¡n): táº£i áº£nh chÃ­nh vá» lÆ°u/chia sáº» ngay
    if (!resolvedPipUrl || resolvedPipUrl === resolvedMainUrl) {
      return await ensureLocalFileUri(resolvedMainUrl, 'moment_single');
    }

    // Náº¿u lÃ  áº£nh Dual (cÃ³ cáº£ áº£nh trÆ°á»›c vÃ  sau): GhÃ©p thÃ nh 1 áº£nh duy nháº¥t (Hybrid export)
    const [localMainUri, localPipUri] = await Promise.all([
      ensureLocalFileUri(resolvedMainUrl, 'moment_main'),
      ensureLocalFileUri(resolvedPipUrl, 'moment_pip'),
    ]);

    compositeMainLoadedRef.current = false;
    compositePipLoadedRef.current = false;

    const waitForImagesPromise = new Promise<void>((resolve) => {
      compositeResolveRef.current = resolve;
      // Timeout an toÃ n phÃ²ng trÆ°á»ng há»£p máº¡ng hoáº·c render trá»… (tá»‘i Ä‘a 2.5s)
      setTimeout(resolve, 2500);
    });

    setExportingCompositeData({
      mainUri: localMainUri,
      pipUri: localPipUri,
      cornerIndex: exportCorner,
      caption,
    });

    // Äá»£i 2 áº£nh náº¡p vÃ  giáº£i mÃ£ hoÃ n toÃ n vÃ o GPU
    await waitForImagesPromise;
    // Chá» 1 nhá»‹p ngáº¯n (120ms) Ä‘á»ƒ buffer váº½ native cá»§a iOS/Android hoÃ n táº¥t
    await new Promise((r) => setTimeout(r, 120));

    try {
      if (compositeCaptureViewRef.current) {
        let capturedUri: string;
        try {
          capturedUri = await captureRef(compositeCaptureViewRef.current as any, {
            format: 'jpg',
            quality: 0.96,
            result: 'tmpfile',
            useRenderInContext: true,
          });
        } catch {
          capturedUri = await captureRef(compositeCaptureViewRef.current as any, {
            format: 'jpg',
            quality: 0.96,
            result: 'tmpfile',
          });
        }
        return capturedUri;
      }
    } catch (err) {
      console.warn('captureRef dual composite error, falling back to main photo:', err);
    } finally {
      setExportingCompositeData(null);
    }

    return localMainUri;
  };

  const handleSharePhoto = async () => {
    setIsActionMenuOpen(false);
    try {
      setIsActionProcessing(true);
      const exportUri = await prepareExportImageUri();
      if (!exportUri) return;

      const isVideo = exportUri.includes('.mp4') || exportUri.includes('.webm');

      const isSharingAvailable = await Sharing.isAvailableAsync();
      if (isSharingAvailable) {
        await Sharing.shareAsync(exportUri, {
          mimeType: isVideo ? 'video/mp4' : 'image/jpeg',
          dialogTitle: t.moments.shareMomentTitle,
        });
      } else {
        await RNShare.share({
          message: t.moments.momentFromCircleDesc.replace('{name}', circleName),
          url: exportUri,
        });
      }
    } catch (err: any) {
      console.warn('handleSharePhoto error:', err);
      showStatusNotice(t.moments.unableToShareMoment, 'error');
    } finally {
      setIsActionProcessing(false);
    }
  };

  const handleSaveImage = async () => {
    setIsActionMenuOpen(false);
    setActionConfirmMode(null);
    try {
      setIsActionProcessing(true);
      const exportUri = await prepareExportImageUri();
      if (!exportUri) return;

      // 1. Xin quyá»n truy cáº­p ThÆ° viá»‡n áº£nh náº¿u cáº§n
      const { status } = await MediaLibrary.requestPermissionsAsync(true);
      if (status !== 'granted') {
        showStatusNotice(t.moments.libraryPermissionMsg, 'error');
        return;
      }

      // 2. LÆ°u chÃ­nh thá»©c vÃ o ThÆ° viá»‡n áº£nh / Gallery cá»§a thiáº¿t bá»‹
      if (MediaLibrary.Asset && typeof MediaLibrary.Asset.create === 'function') {
        await MediaLibrary.Asset.create(exportUri);
      } else if (typeof (MediaLibrary as any).createAssetAsync === 'function') {
        await (MediaLibrary as any).createAssetAsync(exportUri);
      } else {
        await (MediaLibrary as any).saveToLibraryAsync(exportUri);
      }
      showStatusNotice(t.moments.saveToDeviceSuccess, 'success');
    } catch (err: any) {
      showStatusNotice(err?.message || t.moments.saveToDeviceError, 'error');
    } finally {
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
    try {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    } catch {}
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

  const handleScrollEnd = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    if (listHeight <= 0) return;
    const y = e.nativeEvent.contentOffset.y;
    const page = Math.round(y / listHeight);
    if (page !== currentPageIndex && page >= 0 && page < feedItems.length) {
      setCurrentPageIndex(page);
      setIsFilterDropdownOpen(false);
    }
  };

  const handleSelectFilter = (memberId: string | 'all') => {
    setSelectedMemberId(memberId);
    setIsFilterDropdownOpen(false);
    setTimeout(() => {
      flatListRef.current?.scrollToIndex({ index: 1, animated: true });
      setCurrentPageIndex(1);
    }, 200);
  };

  const renderFeedItem = useCallback(
    ({ item }: { item: FeedItem; index: number }) => {
    if (item.type === 'camera') {
      return (
        <View style={[styles.pageContainer, { width: windowWidth, height: listHeight }]}>
          <Animated.View
            style={[
              styles.cameraContent,
              { transform: [{ translateY: keyboardShiftAnim }] },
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
              style={[
                styles.momentWindow,
                {
                  width: momentFrameSize,
                  height: momentFrameSize,
                  backgroundColor: '#18181B',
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
                            ...pipPan.getTranslateTransform(),
                            { scale: pipScale },
                          ],
                        },
                      ]}
                    >
                      <RNImage source={{ uri: dualPipPhotoUrl }} style={styles.momentWindowImage} resizeMode="cover" />
                      <View style={[styles.pipFlipBtn, { backgroundColor: 'rgba(0,0,0,0.6)' }]} pointerEvents="none">
                        <RefreshCw size={10} color="#FFFFFF" />
                      </View>
                    </Animated.View>
                  )}
                </>
              ) : !isActive ? (
                <View
                  style={[
                    StyleSheet.absoluteFill,
                    {
                      backgroundColor: '#0f1713',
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
                  {isDualMode && canUseNativeConcurrent ? (
                    /* Dual Mode trÃªn Development Build cÃ³ há»— trá»£ hardware concurrent: Live tháº­t Ä‘á»“ng thá»i cáº£ 2 camera báº±ng expo-dual-camera */
                    <>
                      {cameraFacing === 'back' ? (
                        <>
                          {/* Khung lá»›n chÃ­nh: Camera sau Live */}
                          <DualCameraBackView
                            style={StyleSheet.absoluteFill}
                            lens={cameraZoom <= 0.05 ? 'ultraWide' : 'wide'}
                            zoom={cameraZoom}
                            flash={flashMode ? 'on' : 'off'}
                            enableTorch={false}
                          />
                          {/* Khung PiP ná»•i vuÃ´ng: Camera trÆ°á»›c Live, vuá»‘t Ä‘á»ƒ cháº¡y 4 gÃ³c, cháº¡m Ä‘á»ƒ Ä‘á»•i camera */}
                          <Animated.View
                            {...pipSwipePanResponder.panHandlers}
                            style={[
                              styles.pipFloatingBox,
                              {
                                borderColor: colors.primary,
                                transform: [
                                  ...pipPan.getTranslateTransform(),
                                  { scale: pipScale },
                                ],
                              },
                            ]}
                          >
                            <DualCameraFrontView style={styles.momentWindowImage} mirror={true} pointerEvents="none" />
                            <View style={[styles.pipFlipBtn, { backgroundColor: colors.primary }]} pointerEvents="none">
                              <RefreshCw size={11} color={colors.onPrimary} />
                            </View>
                          </Animated.View>
                        </>
                      ) : (
                        <>
                          {/* Khung lá»›n chÃ­nh: Camera trÆ°á»›c Live */}
                          <DualCameraFrontView
                            style={StyleSheet.absoluteFill}
                            mirror={true}
                            zoom={cameraZoom}
                          />
                          {/* Khung PiP ná»•i vuÃ´ng: Camera sau Live, vuá»‘t Ä‘á»ƒ cháº¡y 4 gÃ³c, cháº¡m Ä‘á»ƒ Ä‘á»•i camera */}
                          <Animated.View
                            {...pipSwipePanResponder.panHandlers}
                            style={[
                              styles.pipFloatingBox,
                              {
                                borderColor: colors.primary,
                                transform: [
                                  ...pipPan.getTranslateTransform(),
                                  { scale: pipScale },
                                ],
                              },
                            ]}
                          >
                            <DualCameraBackView
                              style={styles.momentWindowImage}
                              lens={cameraZoom <= 0.05 ? 'ultraWide' : 'wide'}
                              pointerEvents="none"
                            />
                            <View style={[styles.pipFlipBtn, { backgroundColor: colors.primary }]} pointerEvents="none">
                              <RefreshCw size={11} color={colors.onPrimary} />
                            </View>
                          </Animated.View>
                        </>
                      )}
                    </>
                  ) : (
                    /* Normal Mode HOáº¶C Dual Mode khi khÃ´ng cÃ³ native dual cam */
                    <>
                      <View style={StyleSheet.absoluteFill}>
                        <CameraView
                          key={`${cameraFacing}-${captureMode}`}
                          ref={cameraRef}
                          style={StyleSheet.absoluteFill}
                          facing={cameraFacing}
                          mirror={cameraFacing === 'front'}
                          flash={flashMode ? 'on' : 'off'}
                          enableTorch={false}
                          zoom={cameraZoom}
                          autofocus="on"
                          mode={captureMode === 'video' ? 'video' : 'picture'}
                          mute={captureMode === 'video'}
                          onAvailableLensesChanged={(event: any) => {
                            const list = event?.lenses || event?.nativeEvent?.lenses;
                            if (list && list.length > 0) {
                              setAvailableLenses(list);
                            }
                          }}
                          onCameraReady={async () => {
                            try {
                              const lenses = await cameraRef.current?.getAvailableLensesAsync();
                              if (lenses && lenses.length > 0) {
                                const lensNames = lenses.map((l: any) => typeof l === 'string' ? l : (l?.name || l?.type || String(l))); setAvailableLenses(lensNames);
                              }
                            } catch { }
                          }}
                        />
                      </View>

                      {/* In-viewfinder Screen Flash Whiteout */}
                      {isScreenFlashing && (
                        <View
                          pointerEvents="none"
                          style={[
                            StyleSheet.absoluteFill,
                            {
                              backgroundColor: '#FFFFFF',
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
                              alignItems: 'center',
                              justifyContent: 'center',
                              transform: [
                                ...pipPan.getTranslateTransform(),
                                { scale: pipScale },
                              ],
                            },
                          ]}
                        >
                          <Camera size={26} color={colors.primary} pointerEvents="none" />
                          <View style={[styles.pipFlipBtn, { backgroundColor: colors.primary }]} pointerEvents="none">
                            <RefreshCw size={11} color={colors.onPrimary} />
                          </View>
                        </Animated.View>
                      )}
                    </>
                  )}
                </>
              ) : (
                <View style={styles.cameraPermissionBox}>
                  <Camera size={40} color={colors.primary} />
                  <Text style={[styles.cameraPermissionTitle, { color: '#FFFFFF' }]}>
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

              {!capturedPhotoUrl && (
                <>
                  {/* Top Overlay Controls inside Camera: Flash (Left), Zoom (Right) */}
                  <View style={styles.cameraInnerTopBar} pointerEvents="box-none">
                    <TouchableOpacity
                      activeOpacity={0.8}
                      onPress={handleToggleFlash}
                      style={[styles.cameraMiniBtn, { backgroundColor: 'rgba(0,0,0,0.55)' }]}
                    >
                      {flashMode ? (
                        <Zap size={16} color="#FBBF24" fill="#FBBF24" />
                      ) : (
                        <ZapOff size={16} color="#FFFFFF" />
                      )}
                    </TouchableOpacity>

                    {/* NÃºt Zoom theo tiÃªu cá»±: Cam trÆ°á»›c dÆ°á»›i 1x lÃ  dáº¡ng khung (gÃ³c rá»™ng), tá»« 1x trá»Ÿ lÃªn ghi sá»‘ */}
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
                        <Maximize2 size={16} color="#FFFFFF" strokeWidth={2.2} />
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
                    onPress={handleRetake}
                    style={[styles.reviewActionBtn, { backgroundColor: colors.wash, borderColor: colors.hairline }]}
                  >
                    <RotateCcw size={20} color={colors.text} />
                    <Text style={[styles.reviewBtnText, { color: colors.text }]}>
                      {capturedMediaType === 'VIDEO' ? t.moments.retake : t.moments.retakePhoto}
                    </Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    activeOpacity={0.85}
                    disabled={createMomentMutation.isPending}
                    onPress={handleSendMoment}
                    style={[styles.sendMomentBtn, { backgroundColor: colors.primary }]}
                  >
                    {createMomentMutation.isPending ? (
                      <ActivityIndicator color={colors.onPrimary} size="small" />
                    ) : (
                      <>
                        <Send size={18} color={colors.onPrimary} />
                        <Text style={[styles.sendMomentBtnText, { color: colors.onPrimary }]}>
                          {t.moments.sendToCircle.replace('{name}', circleName)}
                        </Text>
                      </>
                    )}
                  </TouchableOpacity>
                </View>
              ) : (
                <View style={styles.shutterControlsBar}>
                  {/* Left Button: NÃºt báº­t/táº¯t Hiá»ƒn thá»‹ song song (Dual View) */}
                  <TouchableOpacity
                    activeOpacity={0.8}
                    onPress={handleToggleDualMode}
                    disabled={isRecordingVideo}
                    style={[
                      styles.sideControlBtn,
                      {
                        backgroundColor: isDualMode ? `${colors.sage}18` : colors.surface,
                        borderColor: isDualMode ? colors.sage : colors.hairline,
                        opacity: isRecordingVideo ? 0.3 : 1,
                      },
                    ]}
                  >
                    <Layers size={26} color={isDualMode ? colors.sage : colors.text} />
                  </TouchableOpacity>

                  {/* Center Button: Single Round Shutter Button with Circular Progress Ring Countdown */}
                  <TouchableOpacity
                    activeOpacity={0.85}
                    disabled={isTakingPhoto}
                    onPressIn={() => {
                      pressStartTimeRef.current = Date.now();
                    }}
                    delayLongPress={200}
                    onLongPress={() => {
                      if (isDualMode) return;
                      longPressTriggeredRef.current = true;
                      handleStartRecording();
                    }}
                    onPressOut={() => {
                      if (longPressTriggeredRef.current) {
                        longPressTriggeredRef.current = false;
                        handleStopRecording();
                      }
                    }}
                    onPress={() => {
                      if (longPressTriggeredRef.current || isRecordingVideo) return;
                      handleSnapPhoto();
                    }}
                    style={[
                      styles.momentMainShutterOuter,
                      {
                        borderColor: isRecordingVideo ? 'transparent' : colors.primary,
                        backgroundColor: isDark ? 'rgba(0,0,0,0.5)' : 'rgba(255,255,255,0.7)',
                        transform: [{ scale: isRecordingVideo ? 1.08 : 1 }],
                      },
                    ]}
                  >
                    {/* Circular Progress Ring when recording GIF (0 to 5s) */}
                    {isRecordingVideo && (
                      <View style={styles.svgProgressContainer} pointerEvents="none">
                        <Svg
                          width={SHUTTER_SIZE}
                          height={SHUTTER_SIZE}
                          style={{ transform: [{ rotate: '-90deg' }] }}
                        >
                          {/* Track circle */}
                          <Circle
                            cx={SHUTTER_SIZE / 2}
                            cy={SHUTTER_SIZE / 2}
                            r={PROGRESS_RADIUS}
                            stroke={isDark ? 'rgba(255,255,255,0.2)' : 'rgba(0,0,0,0.12)'}
                            strokeWidth={PROGRESS_STROKE_WIDTH}
                            fill="none"
                          />
                          {/* Animated countdown progress ring */}
                          <AnimatedCircle
                            cx={SHUTTER_SIZE / 2}
                            cy={SHUTTER_SIZE / 2}
                            r={PROGRESS_RADIUS}
                            stroke="#EF4444"
                            strokeWidth={PROGRESS_STROKE_WIDTH}
                            strokeDasharray={PROGRESS_CIRCUMFERENCE}
                            strokeDashoffset={progressStrokeOffset}
                            strokeLinecap="round"
                            fill="none"
                          />
                        </Svg>
                      </View>
                    )}

                    <View
                      style={[
                        styles.momentMainShutterInner,
                        {
                          backgroundColor: isRecordingVideo ? '#EF4444' : colors.primary,

                        },
                      ]}
                    >
                      {isTakingPhoto ? (
                        <ActivityIndicator color={colors.onPrimary} size="small" />
                      ) : isRecordingVideo ? (
                        <View style={styles.recordingStopSquare} />
                      ) : (
                        <Camera size={32} color={colors.onPrimary} />
                      )}
                    </View>
                  </TouchableOpacity>

                  {/* Right Button: NÃºt chuyá»ƒn Ä‘á»•i Camera TrÆ°á»›c / Sau (RefreshCw) */}
                  <TouchableOpacity
                    activeOpacity={0.8}
                    onPress={handleFlipCamera}
                    disabled={isRecordingVideo}
                    style={[
                      styles.sideControlBtn,
                      {
                        backgroundColor: colors.surface,
                        borderColor: colors.hairline,
                        opacity: isRecordingVideo ? 0.3 : 1,
                      },
                    ]}
                  >
                    <RefreshCw size={26} color={colors.text} />
                  </TouchableOpacity>
                </View>
              )}
            </View>

            {/* NÃºt xem Lá»‹ch sá»­ cÃ³ áº£nh mini + chá»¯ "Lá»‹ch sá»­" + mÅ©i tÃªn xuá»‘ng (ghi trá»±c tiáº¿p khÃ´ng khung viá»n) */}
            <TouchableOpacity
              activeOpacity={0.7}
              onPress={() => setIsHistoryViewActive(true)}
              style={styles.historyCueBtn}
            >
              {latestMomentPhoto ? (
                <RNImage source={{ uri: resolveMobileMediaUrl(latestMomentPhoto) }} style={styles.historyCueThumb} resizeMode="cover" />
              ) : (
                <View style={[styles.historyCueThumb, { backgroundColor: `${colors.sage}18`, alignItems: 'center', justifyContent: 'center' }]}>
                  <History size={14} color={colors.sage} />
                </View>
              )}
              <Text style={[styles.historyCueText, { color: colors.text }]}>{t.moments.historyTitle}</Text>
              <ChevronDown size={18} color={colors.subtle} />
            </TouchableOpacity>
          </Animated.View>
        </View>
      );
    }

    if (item.type === 'empty') {
      return (
        <View style={[styles.pageContainer, { width: windowWidth, height: listHeight }]}>
          <View style={[styles.emptyHistoryBox, { width: momentCardWidth, backgroundColor: colors.surface, borderColor: colors.hairline }]}>
            <ImageIcon size={44} color={colors.subtle} />
            <Text style={[styles.emptyHistoryTitle, { color: colors.text }]}>
              {selectedMemberId === 'all'
                ? t.moments.emptyCircleTitle
                : t.moments.noMomentsFromFilter.replace('{name}', selectedFilterName)}
            </Text>
            {selectedMemberId !== 'all' ? (
              <TouchableOpacity
                onPress={() => setSelectedMemberId('all')}
                style={[styles.firstSnapBtn, { backgroundColor: colors.primary }]}
              >
                <Users size={16} color={colors.onPrimary} />
                <Text style={[styles.firstSnapBtnText, { color: colors.onPrimary }]}>
                  {t.moments.allMoments}
                </Text>
              </TouchableOpacity>
            ) : (
              <TouchableOpacity
                onPress={scrollToCamera}
                style={[styles.firstSnapBtn, { backgroundColor: colors.primary }]}
              >
                <Camera size={16} color={colors.onPrimary} />
                <Text style={[styles.firstSnapBtnText, { color: colors.onPrimary }]}>
                  {t.moments.addMoment}
                </Text>
              </TouchableOpacity>
            )}
          </View>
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
        onReport={setReportMomentId}
        reportLabel={t.moderation.report}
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
        onOpenFullEmoji={setFullEmojiTargetMomentId}
      />
    );
  }, [
    windowWidth,
    listHeight,
    keyboardShiftAnim,
    replyingToAuthor,
    colors,
    isDark,
    momentFrameSize,
    capturedPhotoUrl,
    capturedMediaType,
    dualPipPhotoUrl,
    pipSwipePanResponder.panHandlers,
    pipPan,
    pipScale,
    isDualMode,
    canUseNativeConcurrent,
    cameraFacing,
    user?.id,
    members,
    user?.profile?.displayName,
    captionText,
    isActionProcessing,
    createMomentMutation.isPending,
    permission,
    requestPermission,
    cameraPinchPanResponder.panHandlers,
    cameraZoom,
    flashMode,
    displayZoomText,
    momentCardWidth,
    isRecordingVideo,
    selectedMemberId,
    selectedFilterName,
    circleName,
    t.moments.emptyCircleTitle,
    t.moments.noMomentsFromFilter,
    t.moments.switchToMomentsTabHint,
    locale,
    swappedMoments,
    viewerPipCorners,
    activeReplyMomentId,
    chatReplyText,
    replyMomentMutation.isPending,
    handleOpenActionMenuForMoment,
    t.moderation.report,
    handleSetScrollEnabled,
    handleCornerChange,
    handleSwap,
    handleOpenChatReply,
    handleReplyWithPhoto,
    handleSendChatReply,
    handleCancelChatReply,
    handleSelectReactors,
    handleReactMoment,
    setFullEmojiTargetMomentId,
  ]);

  return (
    <View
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
      {/* Inline Status Notice Pill Banner (zero Alert.alert) */}
      {statusNotice && (
        <View pointerEvents="box-none" style={styles.statusNoticeWrapper}>
          <View
            style={[
              styles.statusNoticeBanner,
              {
                backgroundColor: colors.surface,
                borderColor: statusNotice.type === 'success' ? colors.sage : '#DC2626',
              },
            ]}
          >
            {statusNotice.type === 'success' ? (
              <Check size={15} color={colors.sage} />
            ) : (
              <X size={15} color="#DC2626" />
            )}
            <Text style={[styles.statusNoticeText, { color: colors.text }]} numberOfLines={2}>
              {statusNotice.message}
            </Text>
            <TouchableOpacity
              onPress={() => setStatusNotice(null)}
              hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
              accessibilityLabel={t.common.close}
            >
              <X size={14} color={colors.subtle} />
            </TouchableOpacity>
          </View>
        </View>
      )}
      {/* Khung ghÃ©p áº£nh Dual cháº¡y ngáº§m hoÃ n toÃ n phÃ­a sau UI (100% silent, khÃ´ng hiá»ƒn thá»‹ báº¥t ká»³ Ä‘á»™ng tÃ¡c giáº£ hay popup nÃ o lÃªn mÃ n hÃ¬nh) */}
      {exportingCompositeData && (
        <View
          style={styles.silentCompositeWrapper}
          pointerEvents="none"
        >
          <View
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
              onLoad={handleMainImageLoaded}
            />
            {exportingCompositeData.pipUri && (
              <View
                style={[
                  styles.compositePipContainer,
                  getCompositePipPosition(exportingCompositeData.cornerIndex),
                ]}
              >
                <RNImage
                  source={{ uri: exportingCompositeData.pipUri }}
                  style={styles.compositePipImage}
                  onLoad={handlePipImageLoaded}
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
      {isHistoryViewActive ? (
        <MomentHistoryView
          onClose={() => setIsHistoryViewActive(false)}
          allCircleMoments={filteredMoments}
          capturedPhotoUrl={capturedPhotoUrl}
          containerHeight={containerHeight}
          viewMode={historyViewMode}
          onViewModeChange={setHistoryViewMode}
          hideInternalHeader={true}
        />
      ) : isGridViewActive ? (
        /* CHáº¾ Äá»˜ XEM LÆ¯á»šI Táº¤T Cáº¢ KHOáº¢NH KHáº®C TRONG NHÃ“M (CHUáº¨N 3 Cá»˜T Äá»€U NHAU) */
        <FlatList
          key="moments-grid-3-col"
          data={filteredMoments}
          numColumns={3}
          keyExtractor={(item, gIdx) => item.id || `grid-${gIdx}`}
          style={styles.gridContainer}
          contentContainerStyle={[styles.gridContentContainer, { paddingBottom: 110 }]}
          showsVerticalScrollIndicator={false}
          initialNumToRender={15}
          maxToRenderPerBatch={12}
          windowSize={5}
          ListEmptyComponent={
            <View style={styles.gridEmptyBox}>
              <ImageIcon size={36} color={colors.sage} />
              <Text style={[styles.gridEmptyTitle, { color: colors.text }]}>
                {selectedMemberId === 'all'
                  ? t.moments.emptyCircleTitle
                  : t.moments.noMomentsFromFilter.replace('{name}', selectedFilterName)}
              </Text>
              <TouchableOpacity
                activeOpacity={0.85}
                onPress={() => {
                  setIsGridViewActive(false);
                  scrollToCamera();
                }}
                style={[styles.gridEmptySnapBtn, { backgroundColor: colors.primary }]}
              >
                <Camera size={16} color={colors.onPrimary} />
                <Text style={[styles.gridEmptySnapBtnText, { color: colors.onPrimary }]}>
                  {t.moments.addMoment}
                </Text>
              </TouchableOpacity>
            </View>
          }
          renderItem={({ item, index: gIdx }) => {
            const { mainUrl, pipUrl, cornerIndex } = parseMomentPhotos(item.photoUrl || item.imageUrl);
            const displayPhoto = mainUrl || pipUrl;
            const authorDisplay = resolveAuthorDisplayName(item.authorId || item.author?.id || item.userId || item.user?.id, item.author || item.user, members);

            return (
              <TouchableOpacity
                key={item.id || `grid-${gIdx}`}
                activeOpacity={0.85}
                delayLongPress={220}
                onPress={() => {
                  // Nháº¥n Ä‘á»ƒ nháº£y tá»›i vá»‹ trÃ­ áº£nh trong Feed
                  const feedIdx = feedItems.findIndex((fi) => fi.type === 'moment' && fi.data?.id === item.id);
                  setIsGridViewActive(false);
                  if (feedIdx >= 0) {
                    setTimeout(() => {
                      flatListRef.current?.scrollToIndex({ index: feedIdx, animated: true });
                      setCurrentPageIndex(feedIdx);
                    }, 120);
                  }
                }}
                onLongPress={() => handleOpenActionMenuForMoment(item)}
                style={[
                  styles.gridItemCell,
                  {
                    backgroundColor: colors.surface,
                    borderColor: colors.hairline,
                  },
                ]}
              >
                {displayPhoto ? (
                  <RNImage
                    source={{ uri: displayPhoto }}
                    style={styles.gridItemPhoto}
                    resizeMode="cover"
                  />
                ) : (
                  <View style={[styles.gridItemPhoto, { backgroundColor: colors.wash, alignItems: 'center', justifyContent: 'center' }]}>
                    <ImageIcon size={22} color={colors.subtle} />
                  </View>
                )}

                {/* Khung PiP thu nhá» hiá»ƒn thá»‹ áº£nh gÃ³c chá»¥p thá»© 2 náº¿u lÃ  áº£nh chá»¥p kÃ©p Dual Cam */}
                {pipUrl && (
                  <View
                    style={[
                      styles.gridItemPipWindow,
                      getPipCornerStyle(cornerIndex, 5),
                      { borderColor: colors.primary },
                    ]}
                  >
                    <RNImage
                      source={{ uri: pipUrl }}
                      style={styles.gridItemPipPhoto}
                      resizeMode="cover"
                    />
                  </View>
                )}

                {/* TÃªn tÃ¡c giáº£ á»Ÿ gÃ³c dÆ°á»›i (Ä‘Ã£ bá» thá»i gian theo yÃªu cáº§u) */}
                <View style={styles.gridItemFooter}>
                  <Text numberOfLines={1} style={styles.gridItemAuthorText}>
                    {authorDisplay}
                  </Text>
                </View>
              </TouchableOpacity>
            );
          }}
        />
      ) : (
        <FlatList
          ref={flatListRef}
          data={feedItems}
          keyExtractor={(item) => item.id}
          renderItem={renderFeedItem}
          pagingEnabled={Platform.OS === 'ios'}
          snapToInterval={listHeight}
          snapToAlignment="start"
          decelerationRate="fast"
          disableIntervalMomentum={true}
          scrollEnabled={!isPinchingCamera}
          showsVerticalScrollIndicator={false}
          onMomentumScrollEnd={handleScrollEnd}
          onScrollEndDrag={handleScrollEnd}
          initialNumToRender={1}
          maxToRenderPerBatch={2}
          windowSize={3}
          updateCellsBatchingPeriod={50}
          removeClippedSubviews={Platform.OS === 'android'}
          getItemLayout={getItemLayout}
        />
      )}

      {/* =========================================================================
          Cá» Äá»ŠNH THANH ÄIá»€U KHIá»‚N DOCK PHÃA DÆ¯á»šI (FIXED BOTTOM DOCK)
          - NÃºt bÃªn trÃ¡i: "Lá»‹ch sá»­" (History)
          - NÃºt chÃ­nh giá»¯a: Cá»‘ Ä‘á»‹nh kÃ­ch thÆ°á»›c (Trang 0: Home, Trang >= 1: Camera)
          - NÃºt bÃªn pháº£i: "TÃ¹y chá»n chia sáº» & Quáº£n lÃ½ áº£nh" (Share / Action Button)
          - Tá»± Ä‘á»™ng áº©n khi má»Ÿ bÃ n phÃ­m Ä‘á»ƒ khÃ´ng bá»‹ Ä‘áº©y lÃªn trÃªn
         ========================================================================= */}
      {!isKeyboardVisible && (
        <View
          pointerEvents="box-none"
          style={[
            styles.floatingDockContainer,
            { bottom: Math.max(insets.bottom + 4, 12) },
          ]}
        >
          {(() => {
            const dockContent = (
              <>
                {/* NÃºt bÃªn trÃ¡i: Lá»‹ch sá»­ (Icon Calendar, khÃ´ng text) */}
                <TouchableOpacity
                  activeOpacity={0.8}
                  hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                  onPress={() => {
                    try {
                      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                    } catch {}
                    if (isGridViewActive) setIsGridViewActive(false);
                    setIsHistoryViewActive(!isHistoryViewActive);
                  }}
                  style={styles.dockIconBtn}
                  accessibilityLabel={t.moments.historyTitle}
                >
                  <Calendar
                    size={24}
                    color={isHistoryViewActive || currentPageIndex > 0 ? colors.sage : colors.text}
                  />
                </TouchableOpacity>

                {/* NÃºt chÃ­nh giá»¯a: Cá»‘ Ä‘á»‹nh kÃ­ch thÆ°á»›c. Náº¿u Ä‘ang xem Lá»‹ch sá»­ hoáº·c Xem LÆ°á»›i -> báº¥m Ä‘á»ƒ quay láº¡i Camera */}
                <TouchableOpacity
                  activeOpacity={0.85}
                  onPress={
                    isHistoryViewActive || isGridViewActive
                      ? () => {
                          try {
                            Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                          } catch {}
                          setIsHistoryViewActive(false);
                          setIsGridViewActive(false);
                          scrollToCamera();
                        }
                      : (currentPageIndex === 0 ? () => {} : scrollToCamera)
                  }
                  style={[styles.dockCenterBtnOuter, { borderColor: colors.primary }]}
                  accessibilityLabel={t.moments.cameraOrTopA11y}
                >
                  <View style={[styles.dockCenterBtnInner, { backgroundColor: colors.primary }]}>
                    {isHistoryViewActive || isGridViewActive ? (
                      <Camera size={22} color={colors.onPrimary} />
                    ) : currentPageIndex === 0 ? (
                      <Home size={22} color={colors.onPrimary} />
                    ) : (
                      <Camera size={22} color={colors.onPrimary} />
                    )}
                  </View>
                </TouchableOpacity>

                {/* NÃºt bÃªn pháº£i: Cháº¿ Ä‘á»™ xem lÆ°á»›i (LayoutGrid, khÃ´ng text) */}
                <TouchableOpacity
                  activeOpacity={0.8}
                  hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                  onPress={() => {
                    try {
                      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                    } catch {}
                    if (isHistoryViewActive) setIsHistoryViewActive(false);
                    setIsGridViewActive(!isGridViewActive);
                  }}
                  style={styles.dockIconBtn}
                  accessibilityLabel={t.moments.gridModeA11y}
                >
                  <LayoutGrid
                    size={24}
                    color={isGridViewActive ? colors.sage : colors.text}
                  />
                </TouchableOpacity>
              </>
            );

            if (isGlass) {
              return (
                <View
                  style={[
                    styles.floatingDockShell,
                    { borderColor: glassTheme.colors.glassBorder },
                  ]}
                >
                  <BlurView
                    intensity={glassTheme.blur.intensity}
                    tint={glassTheme.blur.tint}
                    style={[
                      styles.floatingDockBar,
                      {
                        backgroundColor: glassTheme.colors.glassBg,
                        borderWidth: 0,
                      },
                    ]}
                  >
                    {dockContent}
                  </BlurView>
                </View>
              );
            }

            return (
              <View
                style={[
                  styles.floatingDockBar,
                  {
                    backgroundColor: colors.surface,
                    borderColor: colors.hairline,
                  },
                ]}
              >
                {dockContent}
              </View>
            );
          })()}
        </View>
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
                    backgroundColor: isDark ? 'rgba(220, 38, 38, 0.14)' : 'rgba(220, 38, 38, 0.08)',
                    borderColor: isDark ? 'rgba(248, 113, 113, 0.4)' : 'rgba(220, 38, 38, 0.28)',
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
                    style={[styles.actionConfirmDangerBtn, { backgroundColor: '#DC2626' }]}
                  >
                    {isActionProcessing ? (
                      <ActivityIndicator size="small" color="#FFFFFF" />
                    ) : (
                      <Text style={styles.actionConfirmDangerText}>
                        {actionConfirmMode === 'delete'
                          ? t.moments.deleteMomentForeverAction
                          : t.moments.deleteForMeAction}
                      </Text>
                    )}
                  </TouchableOpacity>
                </View>
              </View>
            ) : (
              /* Action Items List: Chia sáº», LÆ°u, XoÃ¡ */
              <View style={styles.actionList}>
                {circleId && targetActionMoment && (targetActionMoment.authorId || targetActionMoment.author?.id || targetActionMoment.userId) !== user?.id && (
                  <TouchableOpacity accessibilityRole="button" style={[styles.actionItem, { backgroundColor: colors.surface, borderColor: colors.hairline }]} onPress={() => {
                    setReportMomentId(targetActionMoment.id);
                    setIsActionMenuOpen(false);
                    setSelectedMomentForAction(null);
                  }}>
                    <View style={[styles.actionIconBox, { backgroundColor: colors.wash }]}><Flag size={18} color={colors.text} /></View>
                        <Text style={{ color: colors.text }}>{t.moderation.report}</Text></TouchableOpacity>
                )}
                {/* Option 1: Chia sẻ */}
                <TouchableOpacity
                  activeOpacity={0.75}
                  disabled={isActionProcessing}
                  onPress={handleSharePhoto}
                  style={[styles.actionItem, { backgroundColor: colors.surface, borderColor: colors.hairline }]}
                >
                  {isActionProcessing ? (
                    <ActivityIndicator size="small" color={colors.sage} />
                  ) : (
                    <Share2 size={22} color={colors.sage} />
                  )}
                  <View style={styles.actionItemInfo}>
                    <Text style={[styles.actionItemTitle, { color: colors.text, fontWeight: '600' }]}>{t.common.share}</Text>
                  </View>
                </TouchableOpacity>

                {/* Option 2: LÆ°u */}
                <TouchableOpacity
                  activeOpacity={0.75}
                  disabled={isActionProcessing}
                  onPress={handleSaveImage}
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
                      backgroundColor: isDark ? 'rgba(220, 38, 38, 0.12)' : 'rgba(220, 38, 38, 0.08)',
                      borderColor: isDark ? 'rgba(248, 113, 113, 0.35)' : 'rgba(220, 38, 38, 0.25)',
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
              </View>
            )}
          </TouchableOpacity>
        </TouchableOpacity>
      </Modal>

      {/* Screen Flash: Chá»›p sÃ¡ng tráº¯ng toÃ n mÃ n hÃ¬nh khi chá»¥p camera trÆ°á»›c (dÃ¹ng Modal Ä‘á»ƒ vÆ°á»£t qua SurfaceView camera trÃªn Android) */}
      <Modal
        visible={isScreenFlashing}
        transparent={true}
        animationType="none"
        statusBarTranslucent={true}
        onRequestClose={() => {}}
      >
        <View style={{ flex: 1, backgroundColor: '#FFFFFF' }} />
      </Modal>

      {/* MOMENT REACTORS MODAL (Reusing unified MobileReactionListModal) */}
      {circleId && reportMomentId && <MobileReportDialog key={reportMomentId} target={{ kind: 'MOMENT', circleId, targetId: reportMomentId }} onClose={() => setReportMomentId(undefined)} />}
      <MobileReactionListModal
        visible={Boolean(selectedMomentForReactors)}
        onClose={() => setSelectedMomentForReactors(null)}
        title={t.moments.reactionsTitle}
        reactions={selectedMomentForReactors?.reactions || []}
        colors={colors}
        t={t}
        isDark={isDark}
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

