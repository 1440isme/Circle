import { MobileReportDialog } from '../moderation/MobileReportDialog';
import React, { useState, useRef, useEffect, useMemo, useCallback } from 'react';
import {
  View,
  Image as RNImage,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  ActivityIndicator,
  Platform,
  Share,
  KeyboardAvoidingView,
  Linking,
  Modal,
  PanResponder,
  Animated,
  Keyboard,
  useWindowDimensions,
  NativeSyntheticEvent,
  NativeScrollEvent,
  BackHandler,
} from 'react-native';
import { Text, TextInput } from '../ui/UserTypography';
import { BlurView } from 'expo-blur';
import { getDocumentAsync } from 'expo-document-picker';
import * as Haptics from 'expo-haptics';
import { useLocalSearchParams, useRouter, Stack } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  Flag,
  BarChart3,
  Compass,
  Phone,
  Video,
  Users,
  MessageSquare,
  Camera,
  Crown,
  ShieldCheck,
  Globe,
  Lock,
  Share2,
  Send,
  Radio,
  Image as ImageIcon,
  Calendar,
  Map as MapIcon,
  MapPin,
  Vote,
  Sparkles,
  Heart,
  Flame,
  ThumbsUp,
  Smile,
  Navigation,
  Maximize2,
  Edit2,
  KeyRound,
  FileSpreadsheet,
  FileText,
  Plus,
  UserPlus,
  X,
  Pin,
  Reply,
  Check,
  Clock,
  AlertCircle,
  WifiOff,
  ArrowUpCircle,
  RefreshCw,
  ChevronRight,
  Mic,
  PhoneCall,
  PhoneOff,
  Pencil,
  Trash2,
  Ban,
  EyeOff,
  Volume2,
  VolumeX,
  Copy,
  Search,
  Hash,
  Download,
  Play,
  Square,
} from 'lucide-react-native';
import {
  useAudioRecorder,
  useAudioRecorderState,
  RecordingPresets,
  requestRecordingPermissionsAsync,
  setAudioModeAsync,
} from 'expo-audio';
import * as ImagePicker from 'expo-image-picker';
import { File, Paths } from 'expo-file-system';
import * as MediaLibrary from 'expo-media-library';
import { hiddenMessagesStorageKey, useLocallyHiddenItems } from '../../hooks/use-locally-hidden-items';
import { editMessageApi, clearChannelHistoryApi } from '../../services/chat.service';
import { respondEventRsvpApi } from '../../services/circle-tools.service';
import { copyTextSafe } from '../../utils/clipboard';
import { webUserRadius } from '../ui/control-styles';
import { useThemeStore, MessageBubbleThemes, MessageTheme } from '../../stores/theme.store';
import { useMobileSoundStore } from '../../stores/sound.store';
import {
  triggerSendHaptic,
  triggerSelectionHaptic,
  triggerSuccessHaptic,
  triggerMediumHaptic,
} from '../../services/sound.service';

const triggerLightHaptic = triggerSendHaptic;
const triggerHapticFeedback = triggerSendHaptic;
import { getGlassTheme } from '../../constants/glass-theme';
import { useLanguageStore } from '../../stores/language.store';
import { useAuthStore } from '../../stores/auth.store';
import { useCircleStore } from '../../stores/circle.store';
import {
  useCircleDetailQuery,
  useCircleMembersQuery,
  useChannelMessagesQuery,
  useRecallCircleMessage,
  useSendMessageMutation,
  useReactMessageMutation,
  usePinMessageMutation,
  usePinnedMessagesQuery,
  useMobileChannelTyping,
  useMyCirclesQuery,
} from '../../hooks/use-circle-queries';
import {
  useActiveCallQuery,
  useInitiateCallMutation,
  useJoinCallMutation,
} from '../../hooks/use-call-queries';
import { useEdgeSwipeDismiss } from '../../hooks/use-edge-swipe';
import { MobileMediaPreview, mobilePreviewActionStyle } from '../ui/MobileMediaPreview';
import { useCircleAttachment } from '../../services/circle-attachment.service';
import { uploadMobileMedia } from '../../services/storage-upload.service';
import { subscribeSocketConnection, sendMobileMessageRead, getMobileSocket } from '../../services/socket';
import { getStorageItem, setStorageItem } from '../../services/storage';
import { mobileApiRequest } from '../../services/api';
import { useQuery, useQueryClient, InfiniteData } from '@tanstack/react-query';
import { MessageType, CursorPaginatedMessages, CallType, CallSessionDetailEntity, ClearChatMode, EventRsvpStatus } from '@circle/types';
import { CircleManagementModal } from '../../components/circle/CircleManagementModal';
import { parseMomentPhotos, MomentFeedPipView, formatMomentRelativeTime } from '../../components/moment/MomentsView';
import { MomentVideoPlayer } from '../../components/moment/MomentVideoPlayer';
import { CreateCircleModal } from '../../components/circle/CreateCircleModal';
import { JoinCircleModal } from '../../components/circle/JoinCircleModal';
import { PinnedMessagesModal } from './PinnedMessagesModal';
import { MobileCalendarEventChatEmbed } from './MobileCalendarEventChatEmbed';
import { SearchMessagesModal } from './SearchMessagesModal';
import { Emoji } from '../../components/ui/Emoji';
import { FullEmojiPickerModal } from '../../components/ui/FullEmojiPickerModal';
import { PROMINENT_QUICK_EMOJIS, isSpecialSystemMessage, getPinnedMessagePreview, getRichReplyPreviewData, MAX_STORAGE_FILE_BYTES, isMomentVideoUrl, locales, getUiExt } from '@circle/shared';
import { MobileDeleteMessageModal } from './MobileDeleteMessageModal';
import { MobileReactionListModal } from './MobileReactionListModal';
import { MobileConfirmModal } from '../../components/ui/MobileConfirmModal';
import { MobileVoiceMessagePlayer, formatMobileVoiceDuration } from './MobileVoiceMessagePlayer';
import { MobileAlbumsView } from '../../components/tools/MobileAlbumsView';
import { MobileCalendarView } from '../../components/tools/MobileCalendarView';
import { MobileWheelView } from '../../components/tools/MobileWheelView';
import { MobileAnonymousView } from '../../components/tools/MobileAnonymousView';
import { MobilePlanningView } from '../../components/tools/MobilePlanningView';
import { MobileLocationView } from '../../components/tools/MobileLocationView';
import { MobilePollView } from '../../components/tools/MobilePollView';
import { MobileChatPollCard } from './MobileChatPollCard';
import { MobileChatLocationCard } from './MobileChatLocationCard';
import { MobileChatPlanningCard } from './MobileChatPlanningCard';
import { MobileCreatePollModal } from './MobileCreatePollModal';
import { MobileLiveWheelPickerModal } from './MobileLiveWheelPickerModal';
import { MobileLiveWheelOverlay } from './MobileLiveWheelOverlay';
import { MobileLiveWheelChatEmbed } from './MobileLiveWheelChatEmbed';
import { MobileCreateEventModal } from './MobileCreateEventModal';
import * as Location from 'expo-location';
import { MOBILE_PALETTE } from '../../constants/theme';

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/);
  if (parts.length === 1) return parts[0].substring(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

type ComposerAttachment = {
  uri: string;
  fileName?: string;
  fileSize?: number;
  contentType: string;
  durationMs?: number;
};

function isDocumentAttachment(url?: string | null, fileName?: string | null): boolean {
  return [fileName, url].some((value) =>
    /\.(pdf|doc|docx|xls|xlsx|ppt|pptx|txt|csv|zip|rar|7z|mp3|wav|m4a|json)$/i.test(
      value?.split(/[?#]/, 1)[0] ?? '',
    ),
  );
}

function formatAttachmentDuration(durationMs?: number): string | null {
  if (!durationMs || !Number.isFinite(durationMs) || durationMs <= 0) return null;
  const totalSeconds = Math.round(durationMs / 1000);
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${minutes}:${String(seconds).padStart(2, '0')}`;
}

function formatAttachmentSize(bytes?: number): string | null {
  if (!bytes || !Number.isFinite(bytes) || bytes <= 0) return null;
  if (bytes >= 1_000_000) return `${(bytes / 1_000_000).toFixed(1)} MB`;
  if (bytes >= 1_000) return `${(bytes / 1_000).toFixed(1)} KB`;
  return `${bytes} B`;
}

type WorkspaceTab = 'chat' | 'moments' | 'tools';

interface MobileMessageCluster {
  senderUserId: string;
  senderName: string;
  senderAvatarUrl?: string | null;
  senderRole?: string;
  isSenderMe: boolean;
  messages: any[];
}

function isCenteredChatActivityMessage(message: any): boolean {
  const content = message?.content;
  return (
    typeof content === 'string' &&
    (content.startsWith('[CALENDAR_EVENT]:') ||
      content.startsWith('[GROUP_POLL]:') ||
      content.startsWith('[LIVE_WHEEL]:'))
  );
}

function buildMobileClusters(
  items: any[],
  currentUserId?: string,
  currentUserEmail?: string,
  defaultMemberLabel = '',
): MobileMessageCluster[] {
  const clusters: MobileMessageCluster[] = [];
  let currentCluster: MobileMessageCluster | null = null;

  items.forEach((msg) => {
    const senderUserId =
      msg.sender?.user?.id || msg.sender?.userId || msg.memberId || msg.senderId || '';
    const isSenderMe = Boolean(
      (currentUserId &&
        (senderUserId === currentUserId ||
          msg.memberId === currentUserId ||
          msg.sender?.userId === currentUserId ||
          msg.senderId === currentUserId)) ||
        (currentUserEmail &&
          (msg.sender?.user?.email === currentUserEmail ||
            msg.sender?.email === currentUserEmail)) ||
        msg.memberId === 'optimistic_me' ||
        msg.status === 'SENDING' ||
        msg.tempId,
    );
    const senderName =
      msg.sender?.nickname ||
      msg.sender?.user?.profile?.displayName ||
      msg.sender?.profile?.displayName ||
      msg.sender?.user?.email?.split('@')[0] ||
      msg.sender?.email?.split('@')[0] ||
      defaultMemberLabel;
    const senderAvatarUrl = msg.sender?.user?.profile?.avatarUrl;
    const senderRole = msg.sender?.role;

    const msgTime = new Date(msg.sentAt || msg.createdAt || Date.now()).getTime();
    const lastMsg = currentCluster?.messages[currentCluster.messages.length - 1];
    const isActivityMessage = isCenteredChatActivityMessage(msg);
    const lastIsActivityMessage = lastMsg
      ? isCenteredChatActivityMessage(lastMsg)
      : false;
    const lastMsgTime = lastMsg
      ? new Date(lastMsg.sentAt || lastMsg.createdAt || Date.now()).getTime()
      : 0;
    const isWithin3Min = msgTime - lastMsgTime < 3 * 60 * 1000;

    if (
      currentCluster &&
      !isActivityMessage &&
      !lastIsActivityMessage &&
      currentCluster.senderUserId === senderUserId &&
      currentCluster.isSenderMe === isSenderMe &&
      isWithin3Min
    ) {
      currentCluster.messages.push(msg);
    } else {
      if (currentCluster) {
        clusters.push(currentCluster);
      }
      currentCluster = {
        senderUserId,
        senderName,
        senderAvatarUrl,
        senderRole,
        isSenderMe,
        messages: [msg],
      };
      if (isActivityMessage) {
        clusters.push(currentCluster);
        currentCluster = null;
      }
    }
  });

  if (currentCluster) {
    clusters.push(currentCluster);
  }

  return clusters;
}

const QUICK_EMOJIS = ['👍', '❤️', '😂', '🔥', '🎉'];

interface MomentReplyMetadata {
  type: string;
  momentId?: string;
  authorName?: string;
  authorAvatar?: string | null;
  caption?: string | null;
  createdAt?: string;
  fallbackTitle?: string;
}

function parseMomentReplyMetadata(
  fileName?: string | null,
  fallbackMemberName = '',
): MomentReplyMetadata | null {
  if (!fileName) return null;
  if (fileName.startsWith('{') && fileName.includes('"MOMENT_REPLY"')) {
    try {
      const parsed = JSON.parse(fileName);
      if (parsed.type === 'MOMENT_REPLY') {
        return parsed;
      }
    } catch {}
  }
  if (fileName.startsWith('Khoảnh khắc: ') || fileName.startsWith('Khoảnh khắc của ')) {
    let caption: string | null = null;
    let authorName: string | null = null;
    if (fileName.startsWith('Khoảnh khắc: "')) {
      const match = fileName.match(/Khoảnh khắc: "(.*)"/);
      caption = match ? match[1] : null;
    } else {
      authorName = fileName.replace('Khoảnh khắc của ', '').trim();
    }
    return {
      type: 'MOMENT_REPLY',
      authorName: authorName || fallbackMemberName,
      caption,
      fallbackTitle: fileName,
    };
  }
  return null;
}

function MomentCardChatEmbed({
  fileUrl,
  metadata,
  fallbackCreatedAt,
  onPress,
  onLongPress,
  colors,
  defaultMemberLabel,
}: {
  fileUrl: string;
  metadata: MomentReplyMetadata | null;
  fallbackCreatedAt?: string | null;
  onPress?: () => void;
  onLongPress?: (pageY?: number) => void;
  colors: any;
  defaultMemberLabel: string;
}) {
  const { mainUrl, pipUrl, cornerIndex } = parseMomentPhotos(fileUrl);
  const [isSwapped, setIsSwapped] = useState(false);
  const locale = useLanguageStore((s) => s.locale);

  const displayMain = isSwapped ? (pipUrl || mainUrl) : mainUrl;
  const displayPip = isSwapped ? mainUrl : pipUrl;

  const authorName = metadata?.authorName || defaultMemberLabel;
  const authorAvatar = metadata?.authorAvatar;
  const caption = metadata?.caption;
  const targetDate = metadata?.createdAt || fallbackCreatedAt;
  const timeFormatted = targetDate ? formatMomentRelativeTime(targetDate, locale) : null;

  // PIP offset positioning in 220x220 square card
  const pipCoords = useMemo(() => {
    const margin = 8;
    switch (cornerIndex % 4) {
      case 0:
        return { top: margin, left: margin };
      case 1:
        return { top: margin, right: margin };
      case 2:
        return { bottom: margin, right: margin };
      case 3:
        return { bottom: margin, left: margin };
      default:
        return { top: margin, left: margin };
    }
  }, [cornerIndex]);

  return (
    <TouchableOpacity
      activeOpacity={0.9}
      onPress={onPress}
      onLongPress={(e) => {
        triggerSelectionHaptic();
        const pageY = e?.nativeEvent?.pageY;
        onLongPress?.(pageY);
      }}
      delayLongPress={280}
      style={styles.momentCardPhotoFrame}
    >
      {displayMain ? (
        isMomentVideoUrl(displayMain) ? (
          <MomentVideoPlayer uri={displayMain} style={styles.momentCardPhotoMain} />
        ) : (
          <RNImage
            source={{ uri: displayMain }}
            style={styles.momentCardPhotoMain}
            resizeMode="cover"
          />
        )
      ) : (
        <View style={styles.momentCardPhotoEmpty}>
          <ImageIcon size={32} color="rgba(255, 255, 255, 0.5)" />
        </View>
      )}

      {/* Author Name & Time Overlay directly on top of photo */}
      <View style={styles.momentCardTopOverlay} pointerEvents="none">
        {authorAvatar ? (
          <RNImage source={{ uri: authorAvatar }} style={styles.momentCardOverlayAvatar} />
        ) : (
          <View style={[styles.momentCardOverlayAvatarPlaceholder, { backgroundColor: colors.primary }]}>
            <Text style={[styles.momentCardOverlayAvatarText, { color: colors.onPrimary }]}>
              {getInitials(authorName)}
            </Text>
          </View>
        )}
        <View style={{ maxWidth: 110 }}>
          <Text numberOfLines={1} style={styles.momentCardOverlayAuthorName}>
            {authorName}
          </Text>
          {timeFormatted ? (
            <Text style={styles.momentCardOverlayTimeText}>
              {timeFormatted}
            </Text>
          ) : null}
        </View>
      </View>

      {/* PIP Floating Mini Thumbnail */}
      {displayPip ? (
        <TouchableOpacity
          activeOpacity={0.85}
          onPress={() => {
            triggerHapticFeedback();
            setIsSwapped((prev) => !prev);
          }}
          style={[
            styles.momentCardPipBox,
            pipCoords,
            { borderColor: colors.primary },
          ]}
        >
          <RNImage
            source={{ uri: displayPip }}
            style={styles.momentCardPipImage}
            resizeMode="cover"
          />
        </TouchableOpacity>
      ) : null}

      {/* Moment Caption Overlay */}
      {caption ? (
        <View style={styles.momentCardCaptionContainer} pointerEvents="none">
          <View style={styles.momentCardCaptionPill}>
            <Text numberOfLines={2} ellipsizeMode="tail" style={styles.momentCardCaptionText}>
              {caption}
            </Text>
          </View>
        </View>
      ) : null}
    </TouchableOpacity>
  );
}

interface MobileChatCalendarCardProps {
  circleId: string;
  data: any;
  colors: any;
  t?: any;
  locale?: string;
  senderDisplayName?: string;
  senderAvatarUrl?: string | null;
  sentAt?: string;
  onViewOnCalendar?: (eventId?: string) => void;
}

function MobileChatCalendarCard({
  circleId,
  data,
  colors,
  senderDisplayName,
  senderAvatarUrl,
  sentAt,
  onViewOnCalendar,
}: MobileChatCalendarCardProps) {
  return (
    <MobileCalendarEventChatEmbed
      circleId={circleId}
      data={data}
      colors={colors}
      senderDisplayName={senderDisplayName}
      senderAvatarUrl={senderAvatarUrl}
      sentAt={sentAt}
      onViewOnCalendar={onViewOnCalendar}
    />
  );
}

interface MobileSwipeMessageBubbleProps {
  circleId?: string;
  msg: any;
  allMessages?: any[];
  isSenderMe: boolean;
  isFirst: boolean;
  isLast: boolean;
  isSingle: boolean;
  isLatestSentByMe?: boolean;
  isLatestMessage?: boolean;
  showTimestamp: boolean;
  hasReactions: boolean;
  isHighlighted?: boolean;
  colors: any;
  t: any;
  locale: string;
  circleTheme?: string | null;
  onToggleTimestamp: () => void;
  onLongPress: (pageY?: number) => void;
  onSwipeReply: () => void;
  onOpenReactions?: (msg: any) => void;
  onOpenPinnedModal?: () => void;
  onRetry?: (msg: any) => void;
  onPreviewImage?: (url: string, fileName?: string) => void;
  onJumpToMessage?: (messageId: string) => void;
  onStartCall?: (type: 'audio' | 'video') => void;
  onViewOnCalendar?: (eventId?: string) => void;
  onOpenPlanningSheet?: (sheetId?: string) => void;
  onNotice?: (message: string, variant?: 'info' | 'error') => void;
}

const MobileSwipeMessageBubble = React.memo(function MobileSwipeMessageBubble({
  circleId,
  msg,
  allMessages,
  isSenderMe,
  isFirst,
  isLast,
  isSingle,
  isLatestSentByMe = false,
  isLatestMessage = false,
  isHighlighted = false,
  showTimestamp,
  hasReactions,
  colors,
  t,
  locale,
  circleTheme,
  onToggleTimestamp,
  onLongPress,
  onSwipeReply,
  onOpenReactions,
  onOpenPinnedModal,
  onRetry,
  onPreviewImage,
  onJumpToMessage,
  onStartCall,
  onViewOnCalendar,
  onOpenPlanningSheet,
  onNotice,
}: MobileSwipeMessageBubbleProps) {
  const attachment = useCircleAttachment(msg.fileUrl, circleId);
  const [showOriginal, setShowOriginal] = useState(false);
  const translateX = useRef(new Animated.Value(0)).current;
  const hasVibratedOnSwipe = useRef(false);

  const resolvedTheme = useThemeStore((s) => s.resolvedTheme);
  const isDark = resolvedTheme === 'dark';
  const themeKey = ((circleTheme as MessageTheme) || 'sage') as MessageTheme;
  const bubbleThemeConfig = MessageBubbleThemes[themeKey] || MessageBubbleThemes.sage;
  const activeBubbleTheme = isDark ? bubbleThemeConfig.dark : bubbleThemeConfig.light;
  const senderBubbleBg = activeBubbleTheme.bg;
  const senderTextColor = activeBubbleTheme.text;
  const otherBubbleBg = activeBubbleTheme.otherBg || colors.surface;
  const otherBorderColor = activeBubbleTheme.otherBorder || colors.hairline;
  const otherTextColor = activeBubbleTheme.otherText || colors.text;
  const otherAccentColor = activeBubbleTheme.otherAccent || colors.sage;
  const otherReplyBg = activeBubbleTheme.otherReplyBg || colors.wash;

  const firstLinkUrl = useMemo(() => {
    if (
      msg.deletedAt ||
      msg.fileUrl ||
      !msg.content ||
      typeof msg.content !== 'string' ||
      msg.content.startsWith('[')
    ) {
      return null;
    }
    const match = msg.content.match(/(?:https?:\/\/|www\.)[^\s<]+/i);
    if (!match?.[0]) return null;
    const cleaned = match[0].replace(/[.,;:!?'"\]]+$/, '');
    return cleaned.startsWith('http') ? cleaned : `https://${cleaned}`;
  }, [msg.deletedAt, msg.fileUrl, msg.content]);

  const { data: linkPreview } = useQuery<{
    url: string;
    domain: string;
    title?: string;
    description?: string;
    image?: string;
    siteName?: string;
  } | null>({
    queryKey: ['link-preview', firstLinkUrl],
    queryFn: async () => {
      if (!firstLinkUrl) return null;
      const res = await mobileApiRequest<{
        url: string;
        domain: string;
        title?: string;
        description?: string;
        image?: string;
        siteName?: string;
      } | null>(`/chat/link-preview?url=${encodeURIComponent(firstLinkUrl)}`);
      return res.data ?? null;
    },
    enabled: Boolean(firstLinkUrl),
    staleTime: 15 * 60 * 1000,
    gcTime: 30 * 60 * 1000,
    retry: false,
  });

  const renderMobileContentWithMentions = (content: string) => {
    const tokenRegex = /((?:https?:\/\/|www\.)[^\s<]+|@[a-zA-Z0-9_\.\u00C0-\u024F\u1EA0-\u1EF9]+)/g;
    const parts = content.split(tokenRegex);
    return parts.map((part, index) => {
      if (!part) return null;
      if (/^(?:https?:\/\/|www\.)/i.test(part)) {
        const cleanUrl = part.replace(/[.,;:!?'"\]]+$/, '');
        const trailing = part.slice(cleanUrl.length);
        const href = cleanUrl.startsWith('http') ? cleanUrl : `https://${cleanUrl}`;
        return (
          <React.Fragment key={index}>
            <Text
              onPress={() => {
                Linking.openURL(href).catch(() => onNotice?.(t.chat.openLinkError, 'error'));
              }}
              style={{
                textDecorationLine: 'underline',
                fontWeight: '600',
                color: isSenderMe ? senderTextColor : otherAccentColor,
              }}
            >
              {cleanUrl}
            </Text>
            {trailing ? <Text>{trailing}</Text> : null}
          </React.Fragment>
        );
      }
      if (part.startsWith('@') && part.length > 1) {
        return (
          <Text
            key={index}
            style={{
              fontWeight: '700',
              color: isSenderMe ? senderTextColor : otherAccentColor,
              textDecorationLine: isSenderMe ? 'underline' : 'none',
            }}
          >
            {part}
          </Text>
        );
      }
      return <Text key={index}>{part}</Text>;
    });
  };

  const isMentioned = !isSenderMe && Boolean(msg.content && (
    msg.content.includes('@all') ||
    msg.content.includes('@mọi người')
  ));

  const rawReplyId = typeof msg.replyTo === 'string' ? msg.replyTo : (msg.replyTo?.id || msg.replyToId);
  const replyTarget =
    (typeof msg.replyTo === 'object' &&
    msg.replyTo !== null &&
    (msg.replyTo.content || msg.replyTo.text || msg.replyTo.fileName || msg.replyTo.fileUrl)
      ? msg.replyTo
      : null) ||
    (allMessages && rawReplyId ? allMessages.find((m: any) => m.id === rawReplyId) : null);

  const replyAttachment = useCircleAttachment(getRichReplyPreviewData(replyTarget, t).thumbnailUrl, circleId);
  const hasValidReply = Boolean(
    replyTarget &&
      (replyTarget.content ||
        replyTarget.text ||
        replyTarget.message ||
        replyTarget.fileName ||
        replyTarget.fileUrl),
  );

  const hasText = Boolean(msg.content && msg.content.trim());
  const hasImage = Boolean(msg.fileUrl);
  const isMediaOnly = hasImage && !hasText && !hasValidReply;

  let calendarEventData: any = null;
  const isCalendarEvent = Boolean(
    msg.content &&
      typeof msg.content === 'string' &&
      msg.content.startsWith('[CALENDAR_EVENT]:'),
  );

  if (isCalendarEvent && msg.content) {
    try {
      const rawJson = typeof msg.content === 'string'
        ? msg.content.replace('[CALENDAR_EVENT]:', '').trim()
        : msg.content;
      calendarEventData = typeof rawJson === 'string' ? JSON.parse(rawJson) : rawJson;
    } catch {
      calendarEventData = null;
    }
  }

  let groupPollData: any = null;
  const isGroupPoll = Boolean(
    msg.content &&
      typeof msg.content === 'string' &&
      msg.content.startsWith('[GROUP_POLL]:'),
  );

  if (isGroupPoll && msg.content) {
    try {
      const rawJson = typeof msg.content === 'string'
        ? msg.content.replace('[GROUP_POLL]:', '').trim()
        : msg.content;
      groupPollData = typeof rawJson === 'string' ? JSON.parse(rawJson) : rawJson;
    } catch {
      groupPollData = null;
    }
  }

  const isLiveWheel = Boolean(
    msg.content &&
      typeof msg.content === 'string' &&
      msg.content.startsWith('[LIVE_WHEEL]:'),
  );

  let planningSheetData: any = null;
  const isPlanningSheet = Boolean(
    msg.content &&
      typeof msg.content === 'string' &&
      msg.content.startsWith('[PLANNING_SHEET]:'),
  );

  if (isPlanningSheet && msg.content) {
    try {
      const rawJson = typeof msg.content === 'string'
        ? msg.content.replace('[PLANNING_SHEET]:', '').trim()
        : msg.content;
      planningSheetData = typeof rawJson === 'string' ? JSON.parse(rawJson) : rawJson;
    } catch {
      planningSheetData = null;
    }
  }

  let callSummaryData: { callType?: 'AUDIO' | 'VIDEO'; durationSeconds?: number } | null = null;
  const isCallSummary = Boolean(
    msg.content &&
      (typeof msg.content === 'string' &&
        (msg.content.startsWith('[CALL_SUMMARY]:') || msg.content.includes('"callType"'))),
  );

  if (isCallSummary && msg.content) {
    try {
      const rawJson = typeof msg.content === 'string'
        ? msg.content.replace('[CALL_SUMMARY]:', '').trim()
        : msg.content;
      callSummaryData = typeof rawJson === 'string' ? JSON.parse(rawJson) : rawJson;
    } catch {
      callSummaryData = null;
    }
  }

  const formatDurationText = (sec = 0) => {
    if (sec <= 0) return t.calls.callEndedShort;
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    if (m === 0) return `${s} ${t.chat.secondUnit}`;
    return `${m}:${s < 10 ? '0' : ''}${s}`;
  };

  const panResponder = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => false,
      onStartShouldSetPanResponderCapture: () => false,
      onMoveShouldSetPanResponder: (_, gestureState) => {
        return gestureState.dx > 25 && Math.abs(gestureState.dx) > Math.abs(gestureState.dy) * 2;
      },
      onMoveShouldSetPanResponderCapture: () => false,
      onPanResponderTerminationRequest: () => true,
      onPanResponderMove: (_, gestureState) => {
        if (gestureState.dx > 0) {
          const cappedDx = Math.min(gestureState.dx, 65);
          translateX.setValue(cappedDx);
          if (gestureState.dx > 35 && !hasVibratedOnSwipe.current) {
            hasVibratedOnSwipe.current = true;
            triggerSelectionHaptic();
          } else if (gestureState.dx <= 35) {
            hasVibratedOnSwipe.current = false;
          }
        }
      },
      onPanResponderRelease: (_, gestureState) => {
        hasVibratedOnSwipe.current = false;
        if (gestureState.dx > 35) {
          onSwipeReply();
        }
        Animated.spring(translateX, {
          toValue: 0,
          useNativeDriver: true,
          bounciness: 6,
        }).start();
      },
      onPanResponderTerminate: () => {
        hasVibratedOnSwipe.current = false;
        Animated.spring(translateX, {
          toValue: 0,
          useNativeDriver: true,
        }).start();
      },
    }),
  ).current;

  const swipeIconOpacity = translateX.interpolate({
    inputRange: [0, 15, 35],
    outputRange: [0, 0.4, 1],
    extrapolate: 'clamp',
  });
  const swipeIconScale = translateX.interpolate({
    inputRange: [0, 20, 35],
    outputRange: [0.6, 0.9, 1.1],
    extrapolate: 'clamp',
  });

  if (isCalendarEvent && calendarEventData) {
    const senderName =
      msg.sender?.nickname ||
      msg.sender?.user?.profile?.displayName ||
      msg.sender?.profile?.displayName ||
      msg.sender?.displayName ||
      msg.sender?.name ||
      msg.sender?.user?.email?.split('@')[0] ||
      calendarEventData.creatorName ||
      (getUiExt(locale).member);
    const senderAvatar =
      msg.sender?.user?.profile?.avatarUrl ||
      msg.sender?.profile?.avatarUrl ||
      msg.sender?.avatarUrl ||
      null;

    return (
      <View style={{ width: '100%', alignItems: 'center', marginVertical: 4, paddingHorizontal: 12 }}>
        <MobileCalendarEventChatEmbed
          circleId={circleId || ''}
          data={calendarEventData}
          content={msg.content}
          isSenderMe={isSenderMe}
          senderDisplayName={senderName}
          senderAvatarUrl={senderAvatar}
          sentAt={msg.sentAt || msg.createdAt}
          senderTextColor={senderTextColor}
          colors={colors}
          onViewOnCalendar={onViewOnCalendar}
        />
      </View>
    );
  }

  if (isGroupPoll && groupPollData) {
    return (
      <View style={{ width: '100%', alignItems: 'center', marginVertical: 8, paddingHorizontal: 12 }}>
        <MobileChatPollCard
          circleId={circleId || ''}
          pollId={groupPollData.pollId}
          initialQuestion={groupPollData.question}
          initialOptions={groupPollData.options}
          isSenderMe={false}
          senderTextColor={colors.text}
        />
      </View>
    );
  }

  if (isLiveWheel) {
    return (
      <View style={{ width: '100%', alignItems: 'center', marginVertical: 8, paddingHorizontal: 12 }}>
        <MobileLiveWheelChatEmbed
          content={msg.content || ''}
          circleId={msg.circleId || circleId || ''}
          isSenderMe={isSenderMe}
        />
      </View>
    );
  }

  if (isPlanningSheet && planningSheetData) {
    return (
      <View style={{ width: '100%', alignItems: 'center', marginVertical: 8, paddingHorizontal: 12 }}>
        <MobileChatPlanningCard
          payload={planningSheetData}
          circleId={msg.circleId || circleId || ''}
          colors={colors}
          isDark={isDark}
          onPressSheet={(sheetId) => {
            onOpenPlanningSheet?.(sheetId);
          }}
        />
      </View>
    );
  }

  const isRecalled = Boolean(msg.deletedAt);
  const isLocationPin = Boolean(
    msg.content &&
      typeof msg.content === 'string' &&
      msg.content.startsWith('[LOCATION_PIN]:'),
  );
  const isVoiceMessage = Boolean(
    msg.type === MessageType.VOICE && Boolean(msg.fileUrl),
  );
  const isImageMessage = Boolean(
    msg.fileUrl &&
      !isVoiceMessage &&
      !isCalendarEvent &&
      !isGroupPoll &&
      !isDocumentAttachment(msg.fileUrl, msg.fileName),
  );
  const isBorderlessMessage = isImageMessage || isLocationPin;
  const previousContentText: string | null =
    (msg as any).previousContent || (msg as any).originalContent || null;
  const hasPreviousContent = Boolean(previousContentText);
  const isEdited = Boolean(
    !isRecalled &&
      !isCallSummary &&
      !isCalendarEvent &&
      !isGroupPoll &&
      !isLocationPin &&
      (hasPreviousContent ||
        (msg.updatedAt &&
          msg.sentAt &&
          new Date(msg.updatedAt).getTime() - new Date(msg.sentAt).getTime() > 1000)),
  );

  const bubbleShapeStyle = isSenderMe
    ? isSingle
      ? styles.singleBubbleMe
      : isFirst
      ? styles.firstBubbleMe
      : isLast
      ? styles.lastBubbleMe
      : styles.middleBubbleMe
    : isSingle
    ? styles.singleBubbleOther
    : isFirst
    ? styles.firstBubbleOther
    : isLast
    ? styles.lastBubbleOther
    : styles.middleBubbleOther;

  const bubbleColorStyle = isSenderMe
    ? { backgroundColor: senderBubbleBg, alignSelf: 'flex-end' as const }
    : {
        backgroundColor: otherBubbleBg,
        borderColor: otherBorderColor,
        borderWidth: 1,
        alignSelf: 'flex-start' as const,
      };

  return (
    <View style={{ width: '100%', alignItems: isSenderMe ? 'flex-end' : 'flex-start' }}>
      {/* Timestamp ON TOP (ONLY on tap) */}
      {showTimestamp && (
        <Text
          style={[
            styles.timestampTopText,
            {
              color: colors.subtle,
              alignSelf: isSenderMe ? 'flex-end' : 'flex-start',
              marginBottom: 3,
              marginHorizontal: 6,
            },
          ]}
        >
          {new Date(msg.sentAt || msg.createdAt || Date.now()).toLocaleTimeString([], {
            hour: '2-digit',
            minute: '2-digit',
          })}
        </Text>
      )}

      <View
        style={[styles.swipeContainer, { alignItems: isSenderMe ? 'flex-end' : 'flex-start' }]}
        {...panResponder.panHandlers}
      >
        {/* Animated Swipe Reply Indicator Icon */}
        <Animated.View
          style={[
            styles.swipeReplyIconBox,
            {
              opacity: swipeIconOpacity,
              transform: [{ scale: swipeIconScale }],
            },
          ]}
          pointerEvents="none"
        >
          <View style={{ transform: [{ scaleX: -1 }] }}>
            <Reply size={15} color={colors.subtle} />
          </View>
        </Animated.View>

        <Animated.View
          style={{
            transform: [{ translateX }],
            maxWidth: '100%',
            alignSelf: isSenderMe ? 'flex-end' : 'flex-start',
          }}
        >
          {/* Mentioned indicator badge (CHT-22) */}
          {isMentioned && (
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4, marginBottom: 2, paddingHorizontal: 4 }}>
              <View style={{ width: 6, height: 6, borderRadius: 3, backgroundColor: colors.sage }} />
              <Text style={{ fontSize: 10, fontWeight: '700', color: colors.sage }}>
                {t.chat.mentionedYou}
              </Text>
            </View>
          )}

          {/* Pinned badge */}
          {Boolean(msg.isPinned) && (
            <TouchableOpacity
              activeOpacity={0.7}
              hitSlop={{ top: 6, bottom: 4, left: 6, right: 6 }}
              onPress={() => onOpenPinnedModal?.()}
              style={{ marginBottom: 2, paddingHorizontal: 4 }}
            >
              <Text style={{ fontSize: 10, color: colors.subtle }}>{t.chat.pinnedBadge}</Text>
            </TouchableOpacity>
          )}

          {/* Messenger-style Edited label ABOVE message bubble */}
          {isEdited && (
            hasPreviousContent ? (
              <TouchableOpacity
                activeOpacity={0.7}
                hitSlop={{ top: 6, bottom: 4, left: 6, right: 6 }}
                onPress={() => {
                  try {
                    Haptics.selectionAsync();
                  } catch {}
                  setShowOriginal((prev) => !prev);
                }}
                style={{
                  alignSelf: isSenderMe ? 'flex-end' : 'flex-start',
                  marginBottom: 4,
                  paddingHorizontal: 4,
                }}
              >
                <Text
                  style={{
                    fontSize: 11,
                    fontWeight: '500',
                    color: showOriginal ? colors.sage : colors.subtle,
                  }}
                >
                  {t.chat.editedLabel}
                </Text>
              </TouchableOpacity>
            ) : (
              <Text
                style={{
                  alignSelf: isSenderMe ? 'flex-end' : 'flex-start',
                  fontSize: 11,
                  fontWeight: '500',
                  color: colors.subtle,
                  opacity: 0.75,
                  marginBottom: 4,
                  paddingHorizontal: 4,
                }}
              >
                {t.chat.editedLabel}
              </Text>
            )
          )}

          {/* Messenger-style faded previous message box stacked ABOVE current bubble */}
          {isEdited && showOriginal && previousContentText && (
            <TouchableOpacity
              activeOpacity={0.7}
              onPress={() => {
                try {
                  Haptics.selectionAsync();
                } catch {}
                setShowOriginal(false);
              }}
              style={[
                styles.messageBubble,
                bubbleShapeStyle,
                bubbleColorStyle,
                { opacity: 0.52, marginBottom: 4 },
              ]}
            >
              <Text
                style={[
                  styles.messageText,
                  { color: isSenderMe ? senderTextColor : otherTextColor },
                ]}
              >
                {renderMobileContentWithMentions(previousContentText)}
              </Text>
            </TouchableOpacity>
          )}

          <View
            style={[
              styles.messageBubble,
              bubbleShapeStyle,
              bubbleColorStyle,
              isBorderlessMessage && {
                backgroundColor: 'transparent',
                borderColor: 'transparent',
                borderWidth: 0,
                paddingHorizontal: 0,
                paddingVertical: 0,
                shadowOpacity: 0,
                elevation: 0,
              },
              isMediaOnly && {
                backgroundColor: 'transparent',
                borderColor: 'transparent',
                borderWidth: 0,
                paddingHorizontal: 0,
                paddingVertical: 0,
              },
              hasImage && hasText && {
                paddingHorizontal: 6,
                paddingTop: 6,
                paddingBottom: 8,
              },
              isHighlighted && {
                borderWidth: 2,
                borderColor: colors.sage,
                transform: [{ scale: 1.02 }],
              },
              hasReactions && {
                marginBottom: 10,
              },
            ]}
          >
            {/* Reply Quote Banner - Separate Touchable to prevent double-tap gesture collision */}
            {hasValidReply && replyTarget && (() => {
              const preview = getRichReplyPreviewData(replyTarget, t);
              return (
                <TouchableOpacity
                  activeOpacity={0.7}
                  hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                  onPress={() => {
                    const targetId =
                      rawReplyId ||
                      (replyTarget as any)?.id ||
                      msg.replyToId ||
                      (typeof msg.replyTo === 'object' ? (msg.replyTo as any)?.id : msg.replyTo);
                    if (targetId && onJumpToMessage) {
                      onJumpToMessage(targetId);
                    }
                  }}
                  style={[
                    styles.replyQuoteBox,
                    {
                      backgroundColor: isSenderMe
                        ? (activeBubbleTheme.replyBg || 'rgba(0, 0, 0, 0.15)')
                        : otherReplyBg,
                    },
                  ]}
                >
                  <View style={{ transform: [{ scaleX: -1 }], marginRight: 4 }}>
                    <Reply
                      size={11}
                      color={isSenderMe ? senderTextColor : otherAccentColor}
                      style={{ opacity: 0.85 }}
                    />
                  </View>
                  {preview.thumbnailUrl && replyAttachment.url ? (
                    <RNImage
                      source={{ uri: replyAttachment.url }}
                      style={{ width: 14, height: 14, borderRadius: 3, marginRight: 4 }}
                    />
                  ) : preview.kind === 'location' ? (
                    <MapPin size={11} color={MOBILE_PALETTE.danger} style={{ marginRight: 3 }} />
                  ) : preview.kind === 'poll' ? (
                    <BarChart3 size={11} color={isSenderMe ? senderTextColor : otherAccentColor} style={{ marginRight: 3 }} />
                  ) : preview.kind === 'calendar' ? (
                    <Calendar size={11} color={isSenderMe ? senderTextColor : otherAccentColor} style={{ marginRight: 3 }} />
                  ) : preview.kind === 'planning' ? (
                    <FileSpreadsheet size={11} color={MOBILE_PALETTE.primary} style={{ marginRight: 3 }} />
                  ) : preview.kind === 'moment' ? (
                    <Camera size={11} color={isSenderMe ? senderTextColor : otherAccentColor} style={{ marginRight: 3 }} />
                  ) : preview.kind === 'image' ? (
                    <ImageIcon size={11} color={isSenderMe ? senderTextColor : otherAccentColor} style={{ marginRight: 3 }} />
                  ) : preview.kind === 'file' ? (
                    <FileText size={11} color={isSenderMe ? senderTextColor : otherAccentColor} style={{ marginRight: 3 }} />
                  ) : null}
                  <Text
                    numberOfLines={1}
                    style={[
                      styles.replyQuoteAuthor,
                      { color: isSenderMe ? senderTextColor : otherAccentColor },
                    ]}
                  >
                    {(
                      replyTarget.sender?.nickname ||
                      replyTarget.sender?.user?.profile?.displayName ||
                      replyTarget.sender?.profile?.displayName ||
                      replyTarget.sender?.displayName ||
                      replyTarget.sender?.name ||
                      replyTarget.sender?.user?.email?.split('@')[0] ||
                      replyTarget.sender?.email?.split('@')[0] ||
                      t.chat.defaultMemberName
                    ) + ':'}
                  </Text>
                  <Text
                    numberOfLines={1}
                    style={[
                      styles.replyQuoteText,
                      { color: isSenderMe ? senderTextColor : colors.subtle, opacity: isSenderMe ? 0.85 : 1 },
                    ]}
                  >
                    {preview.title}
                  </Text>
                </TouchableOpacity>
              );
            })()}

            <TouchableOpacity
              activeOpacity={0.88}
              onPress={onToggleTimestamp}
              onLongPress={(e) => {
                triggerSelectionHaptic();
                const pageY = e?.nativeEvent?.pageY;
                onLongPress(pageY);
              }}
              delayLongPress={280}
            >
              {/* Image / Document / Voice / Moment Card Attachment */}
              {Boolean(msg.fileUrl) && (() => {
                if (isVoiceMessage) {
                  return (
                    <MobileVoiceMessagePlayer
                      messageId={msg.id}
                      src={attachment.url}
                      resolveSrc={attachment.resolve}
                      durationSeconds={msg.audioDuration}
                      isSenderMe={isSenderMe}
                      senderTextColor={senderTextColor}
                    />
                  );
                }
                const momentMeta = parseMomentReplyMetadata(
                  msg.fileName,
                  t.chat.defaultMemberName,
                );
                const isMomentReply = Boolean(momentMeta || (msg.fileUrl && msg.fileUrl.includes('#pip=')));
                if (isMomentReply) {
                  if (!attachment.url) return (
                    <Text style={{ color: colors.subtle, padding: 8 }}>
                      {attachment.error ? t.chat.fileLoadError : t.common.loading}
                    </Text>
                  );
                  return (
                    <MomentCardChatEmbed
                      fileUrl={attachment.url}
                      metadata={momentMeta}
                      fallbackCreatedAt={msg.sentAt || msg.createdAt}
                      onPress={() => onPreviewImage?.(attachment.url!)}
                      onLongPress={(pageY) => onLongPress(pageY)}
                      colors={colors}
                      defaultMemberLabel={t.chat.defaultMemberName}
                    />
                  );
                }
                if (isDocumentAttachment(msg.fileUrl, msg.fileName)) {
                  const docName =
                    msg.fileName ||
                    decodeURIComponent(String(msg.fileUrl).split('?')[0].split('/').pop() || '') ||
                    t.chat.attachDocument;
                  return (
                    <TouchableOpacity
                      activeOpacity={0.8}
                      onPress={() => {
                        triggerSelectionHaptic();
                        attachment.resolve().then((url) => {
                          if (url && onPreviewImage) return onPreviewImage(url, docName);
                          onNotice?.(t.chat.fileLoadError, 'error');
                        }).catch(() => onNotice?.(t.chat.fileLoadError, 'error'));
                      }}
                      onLongPress={(e) => {
                        triggerSelectionHaptic();
                        const pageY = e?.nativeEvent?.pageY;
                        onLongPress(pageY);
                      }}
                      delayLongPress={280}
                      style={{
                        flexDirection: 'row',
                        alignItems: 'center',
                        gap: 10,
                        paddingVertical: 10,
                        paddingHorizontal: 12,
                        borderRadius: 14,
                        backgroundColor: isSenderMe
                          ? 'rgba(0,0,0,0.12)'
                          : colors.wash,
                        borderWidth: StyleSheet.hairlineWidth,
                        borderColor: isSenderMe ? 'rgba(255,255,255,0.18)' : colors.hairline,
                        marginBottom: hasText ? 6 : 0,
                        minWidth: 200,
                        maxWidth: 250,
                      }}
                    >
                      <FileText size={22} color={isSenderMe ? senderTextColor : colors.sage} />
                      <View style={{ flex: 1, minWidth: 0 }}>
                        <Text
                          numberOfLines={1}
                          style={{
                            fontSize: 13,
                            fontWeight: '700',
                            color: isSenderMe ? senderTextColor : colors.text,
                          }}
                        >
                          {docName}
                        </Text>
                        <Text
                          numberOfLines={1}
                          style={{
                            fontSize: 11,
                            color: isSenderMe ? senderTextColor : colors.sage,
                            opacity: 0.85,
                            marginTop: 2,
                          }}
                        >
                          {t.chat.openDocument}
                        </Text>
                      </View>
                    </TouchableOpacity>
                  );
                }
                if (!attachment.url) {
                  return (
                    <Text accessibilityRole="text" style={{ color: colors.subtle, padding: 8 }}>
                      {attachment.error ? t.chat.fileLoadError : t.common.loading}
                    </Text>
                  );
                }
                return (
                  <TouchableOpacity
                    activeOpacity={0.9}
                    onPress={() => {
                      attachment.resolve().then((url) => {
                        if (url) onPreviewImage?.(url);
                      }).catch(() => onNotice?.(t.chat.fileLoadError, 'error'));
                    }}
                    onLongPress={(e) => {
                      triggerSelectionHaptic();
                      const pageY = e?.nativeEvent?.pageY;
                      onLongPress(pageY);
                    }}
                    delayLongPress={280}
                    style={styles.bubbleImageWrapper}
                  >
                    {isMomentVideoUrl(attachment.url) || isMomentVideoUrl(msg.fileName) ? (
                      <View style={styles.bubbleImageContent}>
                        <MomentVideoPlayer uri={attachment.url} firstFrameOnly style={styles.bubbleImageContent} />
                        <View pointerEvents="none" style={styles.bubbleVideoPlayOverlay}>
                          <View style={styles.bubbleVideoPlayBadge}>
                            <Play size={18} color={MOBILE_PALETTE.white} fill={MOBILE_PALETTE.white} />
                          </View>
                        </View>
                      </View>
                    ) : (
                      <RNImage
                        source={{ uri: attachment.url }}
                        style={styles.bubbleImageContent}
                        resizeMode="cover"
                      />
                    )}
                  </TouchableOpacity>
                );
              })()}

              {/* Message Content: Recalled vs Location Pin vs Call Summary vs Standard Text */}
              {Boolean(msg.deletedAt) ? (
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, paddingVertical: 2, paddingHorizontal: 4 }}>
                  <Ban size={14} color={isSenderMe ? senderTextColor : colors.subtle} style={{ opacity: 0.7 }} />
                  <Text
                    style={{
                      fontSize: 13,
                      fontStyle: 'italic',
                      color: isSenderMe ? senderTextColor : colors.subtle,
                      opacity: 0.8,
                    }}
                  >
                    {t.chat.messageRecalled}
                  </Text>
                </View>
              ) : Boolean(msg.content?.startsWith('[LOCATION_PIN]:')) ? (() => {
                let locData: any = null;
                try {
                  locData = JSON.parse(msg.content.replace('[LOCATION_PIN]:', ''));
                } catch {}
                if (!locData) return null;
                return (
                  <MobileChatLocationCard
                    lat={locData.lat}
                    lng={locData.lng}
                    title={locData.title}
                    address={locData.address}
                    isSenderMe={isSenderMe}
                    senderTextColor={senderTextColor}
                    onLongPress={() => {
                      triggerSelectionHaptic();
                      onLongPress();
                    }}
                  />
                );
              })() : Boolean(msg.content?.startsWith('[CALENDAR_EVENT]:')) ? (
                <MobileCalendarEventChatEmbed
                  content={msg.content}
                  circleId={msg.circleId || circleId || ''}
                  isSenderMe={isSenderMe}
                  senderTextColor={senderTextColor}
                  senderDisplayName={
                    msg.sender?.nickname ||
                    msg.sender?.user?.profile?.displayName ||
                    msg.sender?.profile?.displayName ||
                    msg.sender?.displayName ||
                    msg.sender?.name ||
                    msg.sender?.user?.email?.split('@')[0] ||
                    (getUiExt(locale).member)
                  }
                  senderAvatarUrl={
                    msg.sender?.user?.profile?.avatarUrl ||
                    msg.sender?.profile?.avatarUrl ||
                    msg.sender?.avatarUrl ||
                    null
                  }
                  sentAt={msg.sentAt || msg.createdAt}
                  colors={colors}
                  onViewOnCalendar={onViewOnCalendar}
                />
              ) : Boolean(msg.content?.startsWith('[LIVE_WHEEL]:')) ? (
                <MobileLiveWheelChatEmbed
                  content={msg.content}
                  circleId={msg.circleId || circleId || ''}
                  isSenderMe={isSenderMe}
                />
              ) : callSummaryData ? (
                <View style={styles.callSummaryCard}>
                  <View style={styles.callSummaryHeader}>
                    <View
                      style={[
                        styles.callSummaryIconWrap,
                        {
                          backgroundColor:
                            callSummaryData.durationSeconds && callSummaryData.durationSeconds > 0
                              ? isSenderMe
                                ? 'rgba(0, 0, 0, 0.12)'
                                : colors.wash
                              : isSenderMe
                              ? 'rgba(0, 0, 0, 0.12)'
                              : 'rgba(245, 158, 11, 0.15)',
                        },
                      ]}
                    >
                      {callSummaryData.callType === 'VIDEO' ? (
                        <Video
                          size={18}
                          color={
                            callSummaryData.durationSeconds && callSummaryData.durationSeconds > 0
                              ? isSenderMe
                                ? senderTextColor
                                : colors.sage
                              : isSenderMe
                              ? senderTextColor
                              : MOBILE_PALETTE.warning
                          }
                        />
                      ) : (
                        <Phone
                          size={18}
                          color={
                            callSummaryData.durationSeconds && callSummaryData.durationSeconds > 0
                              ? isSenderMe
                                ? senderTextColor
                                : colors.sage
                              : isSenderMe
                              ? senderTextColor
                              : MOBILE_PALETTE.warning
                          }
                        />
                      )}
                    </View>

                    <View style={styles.callSummaryInfo}>
                      <Text
                        numberOfLines={1}
                        style={[
                          styles.callNotificationTitle,
                          { color: isSenderMe ? senderTextColor : colors.text },
                        ]}
                      >
                        {callSummaryData.durationSeconds && callSummaryData.durationSeconds > 0
                          ? callSummaryData.callType === 'VIDEO'
                            ? t.calls.videoCallEnded
                            : t.calls.audioCallEnded
                          : callSummaryData.callType === 'VIDEO'
                          ? t.calls.missedVideoCall
                          : t.calls.missedAudioCall}
                      </Text>
                      <Text
                        style={[
                          styles.callNotificationDuration,
                          {
                            color: isSenderMe ? senderTextColor : colors.subtle,
                            opacity: isSenderMe ? 0.85 : 1,
                          },
                        ]}
                      >
                        {callSummaryData.durationSeconds && callSummaryData.durationSeconds > 0
                          ? formatDurationText(callSummaryData.durationSeconds)
                          : t.calls.callEndedShort}
                      </Text>
                    </View>
                  </View>

                  {onStartCall && (
                    <View
                      style={[
                        styles.callSummaryActionWrap,
                        {
                          borderTopColor: isSenderMe
                            ? 'rgba(0, 0, 0, 0.08)'
                            : colors.hairline,
                        },
                      ]}
                    >
                      <TouchableOpacity
                        activeOpacity={0.7}
                        onPress={() => {
                          try {
                            Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
                          } catch {}
                          onStartCall(callSummaryData?.callType === 'VIDEO' ? 'video' : 'audio');
                        }}
                        style={[
                          styles.callSummaryBtn,
                          {
                            backgroundColor: isSenderMe
                              ? 'rgba(0, 0, 0, 0.12)'
                              : colors.primary,
                          },
                        ]}
                      >
                        {callSummaryData.callType === 'VIDEO' ? (
                          <Video
                            size={12}
                            color={isSenderMe ? senderTextColor : colors.onPrimary}
                          />
                        ) : (
                          <PhoneCall
                            size={12}
                            color={isSenderMe ? senderTextColor : colors.onPrimary}
                          />
                        )}
                        <Text
                          style={[
                            styles.callSummaryBtnText,
                            { color: isSenderMe ? senderTextColor : colors.onPrimary },
                          ]}
                        >
                          {t.calls.callbackAction}
                        </Text>
                      </TouchableOpacity>
                    </View>
                  )}
                </View>
              ) : Boolean(msg.content && msg.content.trim()) ? (
                <View>
                  <Text
                    style={[
                      styles.messageText,
                      { color: isSenderMe ? senderTextColor : otherTextColor },
                      hasImage && { paddingHorizontal: 6, paddingTop: 4 },
                    ]}
                  >
                    {renderMobileContentWithMentions(msg.content)}
                  </Text>
                  {linkPreview && (linkPreview.title || linkPreview.description || linkPreview.image) && (
                    <TouchableOpacity
                      activeOpacity={0.8}
                      onPress={() => {
                        if (firstLinkUrl) Linking.openURL(firstLinkUrl).catch(() => onNotice?.(t.chat.openLinkError, 'error'));
                      }}
                      style={{
                        marginTop: 8,
                        borderRadius: 12,
                        overflow: 'hidden',
                        borderWidth: StyleSheet.hairlineWidth,
                        borderColor: isSenderMe ? 'rgba(255,255,255,0.22)' : colors.hairline,
                        backgroundColor: isSenderMe ? 'rgba(0,0,0,0.12)' : colors.canvas,
                      }}
                    >
                      {linkPreview.image ? (
                        <RNImage
                          source={{ uri: linkPreview.image }}
                          style={{ width: '100%', height: 110 }}
                          resizeMode="cover"
                        />
                      ) : null}
                      <View style={{ padding: 9, gap: 2 }}>
                        <Text
                          numberOfLines={1}
                          style={{
                            fontSize: 10,
                            fontWeight: '600',
                            textTransform: 'uppercase',
                            color: isSenderMe ? senderTextColor : colors.subtle,
                            opacity: 0.8,
                          }}
                        >
                          {linkPreview.siteName || linkPreview.domain}
                        </Text>
                        {linkPreview.title ? (
                          <Text
                            numberOfLines={2}
                            style={{
                              fontSize: 12.5,
                              fontWeight: '700',
                              color: isSenderMe ? senderTextColor : colors.text,
                            }}
                          >
                            {linkPreview.title}
                          </Text>
                        ) : null}
                        {linkPreview.description ? (
                          <Text
                            numberOfLines={2}
                            style={{
                              fontSize: 11,
                              color: isSenderMe ? senderTextColor : colors.subtle,
                              opacity: 0.85,
                            }}
                          >
                            {linkPreview.description}
                          </Text>
                        ) : null}
                      </View>
                    </TouchableOpacity>
                  )}
                </View>
              ) : null}


            </TouchableOpacity>

            {/* Overlapping Reaction Badge: Anchored cleanly to bubble bottom-right corner (synchronized with Web) */}
            {hasReactions && (
              <TouchableOpacity
                activeOpacity={0.75}
                hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}
                onPress={() => {
                  triggerSelectionHaptic();
                  onOpenReactions?.(msg);
                }}
                style={[
                  styles.reactionsBadgePill,
                  {
                    backgroundColor: colors.surface,
                    borderColor: colors.hairline,
                    right: 6,
                  },
                ]}
              >
                {Object.keys(msg.reactionCounts).map((emoji: string) => (
                  <Emoji key={emoji} emoji={emoji} size={14} />
                ))}
              </TouchableOpacity>
            )}
          </View>
        </Animated.View>
      </View>

      {/* Sibling Below Bubble: Seen info & status */}
      {isLatestMessage ? (
        isSenderMe ? (
          /* Latest Message sent by ME: ALWAYS show who has seen with mini avatar stack on the RIGHT */
          <View
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'flex-end',
              alignSelf: 'flex-end',
              marginTop: 3,
              marginRight: 4,
              gap: 4,
            }}
          >
            {/* Status if sender is me and sending/failed */}
            {(msg.status === 'SENDING' || msg.status === 'FAILED') && (
              <View style={styles.statusBox}>
                {msg.status === 'SENDING' ? (
                  <ActivityIndicator
                    size="small"
                    color={colors.sage}
                    style={{ transform: [{ scale: 0.6 }], marginRight: 1 }}
                  />
                ) : (
                  <TouchableOpacity
                    activeOpacity={0.7}
                    onPress={() => onRetry?.(msg)}
                    hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                    style={styles.retryBtnRow}
                  >
                    <AlertCircle size={12} color={colors.danger} />
                  </TouchableOpacity>
                )}
              </View>
            )}

            {/* Mini avatar stack of readers on the right */}
            {msg.readers && msg.readers.length > 0 ? (
              <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                {msg.readers.slice(0, 5).map((reader: any, rIdx: number) => (
                  <View
                    key={reader.userId || rIdx}
                    style={[
                      styles.miniReaderAvatar,
                      {
                        borderColor: colors.surface,
                        backgroundColor: colors.wash,
                        marginLeft: rIdx > 0 ? -5 : 0,
                      },
                    ]}
                  >
                    {reader.avatarUrl ? (
                      <RNImage source={{ uri: reader.avatarUrl }} style={styles.miniReaderAvatarImg} />
                    ) : (
                      <Text style={[styles.miniReaderAvatarText, { color: colors.text }]}>
                        {((reader.displayName || reader.nickname || t.chat.defaultMemberName)).charAt(0).toUpperCase()}
                      </Text>
                    )}
                  </View>
                ))}
              </View>
            ) : (
              msg.status !== 'SENDING' && msg.status !== 'FAILED' && (
                <Check size={12} color={colors.sage} />
              )
            )}
          </View>
        ) : null
      ) : (
        /* Older messages: Seen by info as TEXT below ONLY when tapped, NO eye icon */
        showTimestamp && msg.readers && msg.readers.length > 0 ? (
          <Text
            numberOfLines={1}
            style={[
              styles.seenByTextBelow,
              {
                color: colors.subtle,
                alignSelf: isSenderMe ? 'flex-end' : 'flex-start',
                marginTop: 2,
                marginHorizontal: 6,
              },
            ]}
          >
            {(() => {
              const names = msg.readers
                .map((r: any) => r.displayName || r.nickname || r.name || t.chat.defaultMemberName)
                .join(', ');
              if (msg.readers.length <= 2) {
                const tmpl = t.chat.seenBy;
                return tmpl.includes('{names}') ? tmpl.replace('{names}', names) : `${tmpl} ${names}`;
              }
              const countTmpl = t.chat.seenByCount;
              return countTmpl.includes('{count}')
                ? countTmpl.replace('{count}', String(msg.readers.length))
                : `${countTmpl}: ${msg.readers.length}`;
            })()}
          </Text>
        ) : isSenderMe && (msg.status === 'SENDING' || msg.status === 'FAILED') ? (
          <View
            style={[
              styles.statusBox,
              { alignSelf: 'flex-end', marginTop: 2, marginHorizontal: 4 },
            ]}
          >
            {msg.status === 'SENDING' ? (
              <ActivityIndicator
                size="small"
                color={colors.sage}
                style={{ transform: [{ scale: 0.6 }], marginRight: 1 }}
              />
            ) : (
              <TouchableOpacity
                activeOpacity={0.7}
                onPress={() => onRetry?.(msg)}
                hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                style={styles.retryBtnRow}
              >
                <AlertCircle size={12} color={colors.danger} />
              </TouchableOpacity>
            )}
          </View>
        ) : null
      )}
    </View>
  );
});


export interface CircleChatFullscreenViewProps {
  circleId: string;
  circle: any;
  channelId?: string | null;
  channelName?: string;
  notificationMessageId?: string;
  messageJumpRequest?: number;
  members?: any[];
  currentCircleMember?: any;
  currentCircleTheme?: string;
  headerHeight: number;
  isHeaderMenuOpen: boolean;
  onHeaderMenuOpenChange: (open: boolean) => void;
  openPinnedSignal?: number;
  onClose: () => void;
  onStartCall?: (type: 'audio' | 'video') => void;
  onOpenTool?: (tool: string) => void;
  onViewOnCalendar?: (eventId?: string) => void;
}

export const CircleChatFullscreenView: React.FC<CircleChatFullscreenViewProps> = ({
  circleId,
  circle,
  channelId,
  channelName,
  notificationMessageId,
  messageJumpRequest,
  members = [],
  currentCircleMember,
  currentCircleTheme = 'sage',
  headerHeight,
  isHeaderMenuOpen,
  onHeaderMenuOpenChange,
  openPinnedSignal,
  onClose,
  onStartCall,
  onOpenTool,
  onViewOnCalendar,
}) => {
  const queryClient = useQueryClient();
  const recallMessage = useRecallCircleMessage(circleId);
  const insets = useSafeAreaInsets();
  const { colors, resolvedTheme, uiStyle } = useThemeStore();
  const { t, locale } = useLanguageStore();
  const user = useAuthStore((s) => s.user);
  const isDark = resolvedTheme === 'dark';
  const isGlass = uiStyle === 'glass';
  const glassTheme = getGlassTheme(isDark, uiStyle);
  const { width: screenWidth, height: screenHeight } = useWindowDimensions();

  const themeKey = ((currentCircleTheme as MessageTheme) || 'sage') as MessageTheme;
  const themeConfig = MessageBubbleThemes[themeKey] || MessageBubbleThemes.sage;
  const activeCircleBubbleTheme = isDark ? themeConfig.dark : themeConfig.light;

  const currentChannelId = channelId || circle?.channels?.[0]?.id || null;
  const clearChatRequested = useCircleStore((s) => s.clearChatRequested);
  const setClearChatRequested = useCircleStore((s) => s.setClearChatRequested);
  const openClearChat = undefined;
  const currentChannel = circle?.channels?.find((c: any) => c.id === currentChannelId) || { name: channelName || t.chat.title };

  const handleStartCall = (type: 'audio' | 'video') => {
    onStartCall?.(type);
  };
  const handleTabSelect = (tab: string) => {
    onOpenTool?.(tab);
  };
  const setSelectedTool = (tool: string) => {
    onOpenTool?.(tool);
  };

  const [messageInput, setMessageInput] = useState('');
  const [selectedAttachment, setSelectedAttachment] = useState<ComposerAttachment | null>(null);
  const [isUploadingMedia, setIsUploadingMedia] = useState(false);
  const [isEditingSubmitting, setIsEditingSubmitting] = useState(false);

  // Voice message recording state (CHT-07)
  const MAX_MOBILE_VOICE_SECONDS = 300;
  const DEFAULT_MOBILE_WAVE = [10, 16, 12, 18, 14, 16, 11, 20, 14, 17, 12, 16, 10, 15, 13, 14];
  const audioRecorder = useAudioRecorder({
    ...RecordingPresets.HIGH_QUALITY,
    isMeteringEnabled: true,
  });
  const recorderState = useAudioRecorderState(audioRecorder, 150);
  const [voiceMode, setVoiceMode] = useState<'idle' | 'recording' | 'preview'>('idle');
  const [recordingBars, setRecordingBars] = useState<number[]>(DEFAULT_MOBILE_WAVE);
  const [recordedVoice, setRecordedVoice] = useState<{
    uri: string;
    durationSec: number;
  } | null>(null);
  const voiceStartTimeRef = useRef<number>(0);
  const voiceStoppingRef = useRef<boolean>(false);
  const [previewingImageUrl, setPreviewingImageUrl] = useState<string | null>(null);
  const [previewFileName, setPreviewFileName] = useState<string>();
  const [previewFileError, setPreviewFileError] = useState<string | null>(null);
  const [previewSwapped, setPreviewSwapped] = useState(false);
  const [previewCorner, setPreviewCorner] = useState<number>(0);
  const [chatNotice, setChatNotice] = useState<{ message: string; variant: 'info' | 'error' } | null>(null);
  const noticeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [isPlusMenuOpen, setIsPlusMenuOpen] = useState(false);
  const [confirmRecallId, setConfirmRecallId] = useState<string | null>(null);
  const [clearChatError, setClearChatError] = useState<string | null>(null);

  const showChatNotice = (message: string, variant: 'info' | 'error' = 'info') => {
    setChatNotice({ message, variant });
    if (noticeTimerRef.current) clearTimeout(noticeTimerRef.current);
    noticeTimerRef.current = setTimeout(() => {
      setChatNotice(null);
    }, 3200);
  };

  useEffect(() => {
    return () => {
      if (noticeTimerRef.current) clearTimeout(noticeTimerRef.current);
    };
  }, []);

  // Update live metering bars and enforce 5-minute voice cap while recording
  useEffect(() => {
    if (voiceMode !== 'recording') return;
    const elapsedSec = Math.floor((recorderState.durationMillis || 0) / 1000);
    if (elapsedSec >= MAX_MOBILE_VOICE_SECONDS && !voiceStoppingRef.current) {
      showChatNotice(t.chat.voiceMaxDurationReached, 'info');
      void handleStopVoiceRecording('preview');
      return;
    }
    if (typeof recorderState.metering === 'number') {
      // Metering is typically in [-60, 0] dB
      const norm = Math.max(0, Math.min(1, (recorderState.metering + 55) / 55));
      const heightPx = Math.max(5, Math.min(22, Math.round(5 + norm * 17)));
      setRecordingBars((prev) => [...prev.slice(1), heightPx]);
    }
  }, [voiceMode, recorderState.durationMillis, recorderState.metering]);

  // Clean up active voice recording when switching channel or unmounting
  useEffect(() => {
    return () => {
      if (audioRecorder.isRecording) {
        audioRecorder.stop().catch(() => {});
      }
      setAudioModeAsync({ allowsRecording: false, playsInSilentMode: true }).catch(() => {});
      setVoiceMode('idle');
      setRecordedVoice(null);
    };
  }, [currentChannelId]);

  const handleUploadAndSendVoice = async (uri: string, durationSec: number) => {
    if (!currentChannelId || isUploadingMedia || sendMessageMutation.isPending) return;
    const replyToId = replyingMessage?.id;
    setIsUploadingMedia(true);
    setReplyingMessage(null);
    triggerSendHaptic();
    try {
      const fileName = `voice_${Date.now()}.m4a`;
      const uploaded = await uploadMobileMedia({
        folder: 'attachments',
        circleId,
        uri,
        fileName,
        contentType: 'audio/mp4',
      });
      setIsUploadingMedia(false);
      await sendMessageMutation.mutateAsync({
        type: MessageType.VOICE,
        fileUrl: uploaded.publicUrl,
        fileName,
        audioDuration: Math.max(1, Math.round(durationSec)),
        replyToId,
      });
      setRecordedVoice(null);
      setVoiceMode('idle');
      setRecordingBars(DEFAULT_MOBILE_WAVE);
      isNearBottomRef.current = true;
      setTimeout(() => {
        scrollViewRef.current?.scrollToEnd({ animated: true });
      }, 50);
    } catch (error) {
      setIsUploadingMedia(false);
      showChatNotice(error instanceof Error ? error.message : t.chat.sendFailedAlert, 'error');
    }
  };

  const handleStartVoiceRecording = async () => {
    if (voiceMode !== 'idle' || isUploadingMedia || sendMessageMutation.isPending) return;
    triggerLightHaptic();
    setIsPlusMenuOpen(false);
    try {
      const permission = await requestRecordingPermissionsAsync();
      if (!permission.granted) {
        showChatNotice(t.chat.voicePermissionDenied, 'error');
        return;
      }
      await setAudioModeAsync({
        allowsRecording: true,
        playsInSilentMode: true,
      });
      await audioRecorder.prepareToRecordAsync();
      voiceStartTimeRef.current = Date.now();
      voiceStoppingRef.current = false;
      setRecordingBars(DEFAULT_MOBILE_WAVE);
      audioRecorder.record();
      setVoiceMode('recording');
    } catch {
      await setAudioModeAsync({ allowsRecording: false, playsInSilentMode: true }).catch(() => {});
      setVoiceMode('idle');
      showChatNotice(t.chat.voiceRecordError, 'error');
    }
  };

  const handleStopVoiceRecording = async (action: 'preview' | 'send' | 'cancel' = 'preview') => {
    if (voiceStoppingRef.current) return;
    voiceStoppingRef.current = true;
    try {
      const elapsedMs = Math.max(
        recorderState.durationMillis || 0,
        Date.now() - voiceStartTimeRef.current,
      );
      if (audioRecorder.isRecording) {
        await audioRecorder.stop();
      }
      await setAudioModeAsync({
        allowsRecording: false,
        playsInSilentMode: true,
      }).catch(() => {});

      const recordedUri = audioRecorder.uri;

      if (action === 'cancel') {
        setVoiceMode('idle');
        setRecordedVoice(null);
        setRecordingBars(DEFAULT_MOBILE_WAVE);
        return;
      }

      if (elapsedMs < 1000 || !recordedUri) {
        setVoiceMode('idle');
        setRecordedVoice(null);
        setRecordingBars(DEFAULT_MOBILE_WAVE);
        showChatNotice(t.chat.voiceTooShort, 'info');
        return;
      }

      const durationSec = Math.max(1, Math.round(elapsedMs / 1000));
      if (action === 'send') {
        setVoiceMode('idle');
        await handleUploadAndSendVoice(recordedUri, durationSec);
        return;
      }

      setRecordedVoice({ uri: recordedUri, durationSec });
      setVoiceMode('preview');
    } catch {
      setVoiceMode('idle');
      setRecordedVoice(null);
      showChatNotice(t.chat.voiceRecordError, 'error');
    } finally {
      voiceStoppingRef.current = false;
    }
  };

  const handleDiscardRecordedVoice = () => {
    triggerLightHaptic();
    setRecordedVoice(null);
    setVoiceMode('idle');
    setRecordingBars(DEFAULT_MOBILE_WAVE);
  };

  const previewParsed = useMemo(() => {
    if (!previewingImageUrl || previewFileName) return null;
    return parseMomentPhotos(previewingImageUrl);
  }, [previewingImageUrl, previewFileName]);

  const handleOpenImagePreview = (url: string, fileName?: string) => {
    setPreviewFileName(fileName);
    setPreviewFileError(null);
    const parsed = parseMomentPhotos(url);
    setPreviewCorner(parsed.cornerIndex || 0);
    setPreviewSwapped(false);
    setPreviewingImageUrl(url);
  };

  const handleDownloadImage = async (url: string) => {
    if (!url) return;
    triggerSelectionHaptic();
    try {
      const { status } = await MediaLibrary.requestPermissionsAsync(true);
      if (status === 'granted') {
        const ext = url.includes('.png') ? 'png' : 'jpg';
        const targetFile = new File(Paths.cache, `circle_img_${Date.now()}.${ext}`);
        const downloaded = await File.downloadFileAsync(url, targetFile, { idempotent: true });
        const localUri = downloaded.uri;
        if (localUri) {
          if (MediaLibrary.Asset && typeof MediaLibrary.Asset.create === 'function') {
            await MediaLibrary.Asset.create(localUri);
          } else if (typeof (MediaLibrary as any).createAssetAsync === 'function') {
            await (MediaLibrary as any).createAssetAsync(localUri);
          } else {
            await (MediaLibrary as any).saveToLibraryAsync(localUri);
          }
          triggerSuccessHaptic();
          showChatNotice(t.chat.downloadImageSuccess, 'info');
          return;
        }
      }
      Linking.openURL(url).catch(() => showChatNotice(t.chat.fileLoadError, 'error'));
    } catch {
      Linking.openURL(url).catch(() => showChatNotice(t.chat.fileLoadError, 'error'));
    }
  };
  const [isSocketConnected, setIsSocketConnected] = useState(true);
  const [replyingMessage, setReplyingMessage] = useState<any | null>(null);
  const [editingMessage, setEditingMessage] = useState<any | null>(null);
  const [reportMessageId, setReportMessageId] = useState<string>();
  const [activeActionMessage, setActiveActionMessage] = useState<any | null>(null);
  const composerReplyAttachment = useCircleAttachment(getRichReplyPreviewData(replyingMessage, t).thumbnailUrl, circleId);
  const actionAttachment = useCircleAttachment(activeActionMessage?.fileUrl, circleId);
  const [activeActionLayout, setActiveActionLayout] = useState<{ pageY: number; isSenderMe: boolean } | null>(null);
  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);
  const [targetDeleteMessage, setTargetDeleteMessage] = useState<any | null>(null);
  const [isReactionListOpen, setIsReactionListOpen] = useState(false);
  const [targetReactionMessage, setTargetReactionMessage] = useState<any | null>(null);

  const handleOpenActionMenu = (msg: any, pageY?: number, isSenderMe?: boolean) => {
    if (isSpecialSystemMessage(msg)) return;
    setConfirmRecallId(null);
    setActiveActionMessage(msg);
    setActiveActionLayout({
      pageY: typeof pageY === 'number' && !isNaN(pageY) ? pageY : 300,
      isSenderMe: Boolean(isSenderMe),
    });
  };
  const [activeTimestampMessageId, setActiveTimestampMessageId] = useState<string | null>(null);
  const pendingHeaderAction = useRef<(() => void) | null>(null);
  const openAfterHeaderMenu = (open: () => void) => {
    onHeaderMenuOpenChange(false);
    if (Platform.OS === 'ios') {
      pendingHeaderAction.current = open;
    } else {
      open();
    }
  };
  const [isPinnedModalVisible, setIsPinnedModalVisible] = useState(false);

  useEffect(() => {
    if (openPinnedSignal && openPinnedSignal > 0) {
      setIsPinnedModalVisible(true);
    }
  }, [openPinnedSignal]);
  const [isSearchModalVisible, setIsSearchModalVisible] = useState(false);
  const [isFullEmojiModalVisible, setIsFullEmojiModalVisible] = useState(false);
  const [targetReactMessageId, setTargetReactMessageId] = useState<string | null>(null);
  const [isCreatePollModalVisible, setIsCreatePollModalVisible] = useState(false);
  const [isCreateEventModalVisible, setIsCreateEventModalVisible] = useState(false);
  const [isLiveWheelPickerVisible, setIsLiveWheelPickerVisible] = useState(false);
  const [isLocatingChat, setIsLocatingChat] = useState(false);

  const scrollViewRef = useRef<React.ElementRef<typeof ScrollView>>(null);

  const initiateCallMutation = useInitiateCallMutation();
  const joinCallMutation = useJoinCallMutation();
  const initSoundSettings = useMobileSoundStore((s) => s.initSoundSettings);

  useEffect(() => {
    initSoundSettings();
  }, [initSoundSettings]);

  useEffect(() => {
    let isMounted = true;
    const unsub = subscribeSocketConnection((connected) => {
      if (isMounted) setIsSocketConnected(connected);
    });

    let sockRef: any = null;
    const handleChannelCleared = (payload: any) => {
      if (payload.channelId === currentChannelId) {
        queryClient.setQueryData(
          ['messages', 'channel', currentChannelId],
          () => ({
            pages: [{ messages: [], nextCursor: null }],
            pageParams: [undefined],
          }),
        );
        queryClient.invalidateQueries({ queryKey: ['messages', 'channel', currentChannelId] });
      }
    };

    const handlePollVoted = (poll: any) => {
      if (!poll?.id || !currentChannelId) return;
      queryClient.setQueryData(['messages', 'channel', currentChannelId], (oldData: any) => {
        if (!oldData?.pages) return oldData;
        let targetMsg: any = null;
        const newPages = oldData.pages.map((page: any) => {
          const filtered = page.messages.filter((m: any) => {
            if (m.content?.startsWith('[GROUP_POLL]:')) {
              try {
                const data = JSON.parse(m.content.replace('[GROUP_POLL]:', ''));
                if (data?.pollId === poll.id) {
                  targetMsg = {
                    ...m,
                    sentAt: new Date().toISOString(),
                    createdAt: new Date().toISOString(),
                  };
                  return false;
                }
              } catch {}
            }
            return true;
          });
          return { ...page, messages: filtered };
        });
        if (targetMsg && newPages.length > 0) {
          newPages[newPages.length - 1].messages.push(targetMsg);
        }
        return { ...oldData, pages: newPages };
      });
    };

    const handlePollStateChanged = () => {
      queryClient.invalidateQueries({ queryKey: ['circle-polls', circleId] });
      if (currentChannelId) {
        queryClient.invalidateQueries({ queryKey: ['messages', 'channel', currentChannelId] });
      }
    };

    const handleCalendarChanged = (payload: any) => {
      queryClient.invalidateQueries({ queryKey: ['circle-calendar', circleId] });
      if (currentChannelId && payload?.eventId && payload?.rsvps) {
        queryClient.setQueryData(['messages', 'channel', currentChannelId], (oldData: any) => {
          if (!oldData?.pages) return oldData;
          return {
            ...oldData,
            pages: oldData.pages.map((page: any) => ({
              ...page,
              messages: page.messages.map((m: any) => {
                if (m.content?.startsWith('[CALENDAR_EVENT]:')) {
                  try {
                    const parsed = JSON.parse(m.content.replace('[CALENDAR_EVENT]:', '').trim());
                    if ((parsed?.eventId || parsed?.id) === payload.eventId) {
                      return {
                        ...m,
                        content: `[CALENDAR_EVENT]:${JSON.stringify({ ...parsed, rsvps: payload.rsvps })}`,
                      };
                    }
                  } catch {}
                }
                return m;
              }),
            })),
          };
        });
      }
    };

    const handleThemeUpdated = () => {
      queryClient.invalidateQueries({ queryKey: ['circle', circleId] });
    };

    getMobileSocket().then((socket) => {
      if (!isMounted || !socket) return;
      sockRef = socket;
      socket.on('chat:channel-cleared', handleChannelCleared);
      socket.on('circle:poll-voted', handlePollVoted);
      socket.on('circle:poll-closed', handlePollStateChanged);
      socket.on('circle:poll-deleted', handlePollStateChanged);
      socket.on('circle:calendar-event-updated', handleCalendarChanged);
      socket.on('circle:calendar-event-rsvp-updated', handleCalendarChanged);
      socket.on('circle:theme-updated', handleThemeUpdated);
    });

    return () => {
      isMounted = false;
      unsub();
      if (sockRef) {
        sockRef.off('chat:channel-cleared', handleChannelCleared);
        sockRef.off('circle:poll-voted', handlePollVoted);
        sockRef.off('circle:poll-closed', handlePollStateChanged);
        sockRef.off('circle:poll-deleted', handlePollStateChanged);
        sockRef.off('circle:calendar-event-updated', handleCalendarChanged);
        sockRef.off('circle:calendar-event-rsvp-updated', handleCalendarChanged);
        sockRef.off('circle:theme-updated', handleThemeUpdated);
      }
    };
  }, [circleId, currentChannelId, user?.id, queryClient]);

  // Mention State & Candidates
  const [mentionQuery, setMentionQuery] = useState<string | null>(null);
  const [mentionStartIndex, setMentionStartIndex] = useState<number | null>(null);

  const mentionCandidates = useMemo(() => {
    if (mentionQuery === null) return [];
    const q = mentionQuery.toLowerCase();
    const list: string[] = [];
    if ('all'.includes(q) || 'mọi người'.includes(q)) {
      list.push('all');
    }
    const memberNames: string[] = [];
    members.forEach((m: any) => {
      const name = m.nickname || m.user?.profile?.displayName || m.user?.email?.split('@')[0];
      if (name && !memberNames.includes(name)) {
        memberNames.push(name);
      }
    });
    const filtered = memberNames.filter((name) => name.toLowerCase().includes(q));
    return [...list, ...filtered].slice(0, 8);
  }, [mentionQuery, members]);

  const handleSelectMention = (name: string) => {
    if (mentionStartIndex === null) return;
    const before = messageInput.slice(0, mentionStartIndex);
    const after = messageInput.slice(mentionStartIndex + 1 + (mentionQuery?.length || 0));
    const newText = `${before}@${name} ${after}`;
    setMessageInput(newText);
    setMentionQuery(null);
    setMentionStartIndex(null);
  };

  const [isClearChatModalOpen, setIsClearChatModalOpen] = useState(false);
  const [clearChatMode, setClearChatMode] = useState<ClearChatMode>('FOR_ME');
  const [isClearingChat, setIsClearingChat] = useState(false);

  useEffect(() => {
    if (openClearChat === '1' || clearChatRequested) {
      if (currentChannelId) {
        setClearChatError(null);
        setIsClearChatModalOpen(true);
        setClearChatRequested(false);
      }
    }
  }, [openClearChat, clearChatRequested, currentChannelId, setClearChatRequested]);

  const handleConfirmClearChat = async (targetMode?: ClearChatMode) => {
    if (!currentChannelId) return;
    setClearChatError(null);
    const modeToUse = targetMode || clearChatMode;
    try {
      setIsClearingChat(true);
      await clearChannelHistoryApi(currentChannelId, { mode: modeToUse });
      setIsClearChatModalOpen(false);
      queryClient.setQueryData(
        ['messages', 'channel', currentChannelId],
        () => ({
          pages: [{ messages: [], nextCursor: null }],
          pageParams: [undefined],
        }),
      );
      queryClient.invalidateQueries({ queryKey: ['messages', 'channel', currentChannelId] });
      showChatNotice(t.chat.clearChatSuccess, 'info');
    } catch (err: any) {
      setClearChatError(err?.message || t.chat.clearChatError);
    } finally {
      setIsClearingChat(false);
    }
  };

  const {
    messages = [],
    isLoading: isLoadingMessages,
    hasNextPage,
    isFetchingNextPage,
    fetchNextPage,
  } = useChannelMessagesQuery(currentChannelId, circleId);
  const [dismissedNotificationTarget, setDismissedNotificationTarget] = useState<string>();
  useEffect(() => setDismissedNotificationTarget(undefined), [notificationMessageId, currentChannelId, messageJumpRequest]);
  const jumpTarget = notificationMessageId === dismissedNotificationTarget ? undefined : notificationMessageId;
  const needsHistory = Boolean(currentChannelId && jumpTarget && !messages.some((message) => message.id === jumpTarget));
  const history = useQuery({
    queryKey: ['chat', 'message-context', currentChannelId, jumpTarget],
    enabled: needsHistory,
    retry: false,
    queryFn: async () => (await mobileApiRequest<{ messages: typeof messages }>(
      `/channels/${currentChannelId}/messages?limit=15&around=${encodeURIComponent(jumpTarget!)}`,
    )).data,
  });
  const displayedMessages = needsHistory && history.data ? history.data.messages : messages;
  const sendMessageMutation = useSendMessageMutation(currentChannelId);
  const reactMessageMutation = useReactMessageMutation(currentChannelId);
  const pinMessageMutation = usePinMessageMutation(currentChannelId);
  const { data: pinnedMessages = [] } = usePinnedMessagesQuery(currentChannelId);
  const latestPinnedMessage = pinnedMessages[0];
  const pinnedCount = pinnedMessages.length.toLocaleString(locale);
  const edgePan = useEdgeSwipeDismiss({ onDismiss: onClose });
  const { typingUsers, reportTyping } = useMobileChannelTyping(currentChannelId);

  // Mark message as read when channel is viewed or new messages arrive
  useEffect(() => {
    if (!currentChannelId || !circleId || messages.length === 0 || !user?.id) return;

    (async () => {
      try {
        const stored = await getStorageItem(`circle_${circleId}_read_receipts`);
        if (stored === 'false') return;
      } catch {}

      const unreadMessages = messages.filter((m: any) => {
        const senderUserId = m.sender?.user?.id || m.sender?.userId;
        if (senderUserId === user.id || m.memberId === 'optimistic_me') return false;
        const alreadyRead = (m.readers || []).some((r: any) => r.userId === user.id);
        return !alreadyRead;
      });

      if (unreadMessages.length > 0) {
        const latestUnread = unreadMessages[unreadMessages.length - 1];
        sendMobileMessageRead(currentChannelId, latestUnread.id);

        const currentReader = {
          userId: user.id,
          displayName: (user as any).displayName || (user as any).profile?.displayName || user.email?.split('@')[0] || 'Me',
          avatarUrl: (user as any).avatarUrl || (user as any).profile?.avatarUrl || null,
          readAt: new Date().toISOString(),
        };

        queryClient.setQueryData<InfiniteData<CursorPaginatedMessages>>(
          ['messages', 'channel', currentChannelId],
          (oldData) => {
            if (!oldData) return oldData;
            return {
              ...oldData,
              pages: oldData.pages.map((page) => ({
                ...page,
                messages: page.messages.map((m: any) => {
                  if (m.id !== latestUnread.id) return m;
                  const existing = m.readers || [];
                  if (existing.some((r: any) => r.userId === user.id)) return m;
                  return {
                    ...m,
                    readers: [...existing, currentReader],
                  };
                }),
              })),
            };
          },
        );
      }
    })();
  }, [currentChannelId, circleId, messages, user?.id, queryClient]);

  const handleToggleTimestamp = (msgId: string) => {
    setActiveTimestampMessageId((prev) => (prev === msgId ? null : msgId));
    if (currentChannelId && circleId && user?.id) {
      (async () => {
        try {
          const stored = await getStorageItem(`circle_${circleId}_read_receipts`);
          if (stored === 'false') return;
        } catch {}
        sendMobileMessageRead(currentChannelId, msgId);
      })();
    }
  };

  // Format date separator label matching Web exactly
  const getDateLabel = (dateStr: string) => {
    const msgDate = new Date(dateStr);
    const today = new Date();
    const yesterday = new Date(today);
    yesterday.setDate(yesterday.getDate() - 1);

    if (msgDate.toDateString() === today.toDateString()) {
      return t.chat.today;
    }
    if (msgDate.toDateString() === yesterday.toDateString()) {
      return t.chat.yesterday;
    }

    return msgDate.toLocaleDateString(locale === 'vi' ? 'vi-VN' : 'en-US', {
      weekday: 'short',
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    });
  };

  interface MobileDateSection {
    date: string;
    clusters: MobileMessageCluster[];
  }

  // Locally hidden messages ("Xóa phía tôi" - CHT-11)
  const hiddenMessagesKey = currentChannelId && user?.id ? hiddenMessagesStorageKey(currentChannelId, user.id) : null;
  const legacyMessagesKey = currentChannelId && user?.id ? hiddenMessagesStorageKey(currentChannelId) : null;
  const legacyMediaHiddenKey = user?.id ? `circle_media_hidden_${user.id}_${circleId}` : null;
  const { ids: hiddenMessageIds, hide: hideLocally } = useLocallyHiddenItems(
    [hiddenMessagesKey, legacyMessagesKey, legacyMediaHiddenKey].filter((key): key is string => Boolean(key)),
  );

  const pinnedPreview = latestPinnedMessage
    ? getPinnedMessagePreview(latestPinnedMessage, t, hiddenMessageIds.includes(latestPinnedMessage.id))
    : '';
  const visibleMessages = useMemo(() => {
    const unhidden = hiddenMessageIds.length === 0
      ? displayedMessages
      : (() => {
          const hiddenSet = new Set(hiddenMessageIds);
          return displayedMessages.filter((m) => !hiddenSet.has(m.id));
        })();

    // Preserve only the latest occurrence for any pollId
    const seenPollIds = new Set<string>();
    const result: typeof displayedMessages = [];
    for (let i = unhidden.length - 1; i >= 0; i--) {
      const msg = unhidden[i];
      if (msg.content?.startsWith('[GROUP_POLL]:')) {
        try {
          const data = JSON.parse(msg.content.replace('[GROUP_POLL]:', ''));
          if (data?.pollId) {
            if (seenPollIds.has(data.pollId)) {
              continue; // Drop older duplicate
            }
            seenPollIds.add(data.pollId);
          }
        } catch {}
      }
      result.unshift(msg);
    }
    return result;
  }, [displayedMessages, hiddenMessageIds]);

  const handleDeleteForMe = async (msgId: string) => {
    if (!hiddenMessagesKey) return;
    try {
      await hideLocally(hiddenMessagesKey, msgId);
    } catch {
      showChatNotice(t.common.error, 'error');
    }
  };

  // Restore draft when currentChannelId changes (CHT-18)
  useEffect(() => {
    if (!currentChannelId) return;
    getStorageItem(`circle_draft_${currentChannelId}`).then((draft) => {
      if (draft && draft.trim()) {
        setMessageInput(draft);
      }
    }).catch(() => {});
  }, [currentChannelId]);

  // Group messages by date first, then cluster consecutive messages within each date
  const dateMap = new Map<string, any[]>();
  visibleMessages.forEach((msg) => {
    const dateLabel = getDateLabel(msg.sentAt || new Date().toISOString());
    if (!dateMap.has(dateLabel)) {
      dateMap.set(dateLabel, []);
    }
    dateMap.get(dateLabel)!.push(msg);
  });

  const dateSections: MobileDateSection[] = [];
  dateMap.forEach((msgsInDate, dateLabel) => {
    dateSections.push({
      date: dateLabel,
      clusters: buildMobileClusters(msgsInDate, user?.id, user?.email, t.chat.defaultMemberName),
    });
  });

  const [isKeyboardVisible, setIsKeyboardVisible] = useState(false);

  useEffect(() => {
    const showEvent = Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow';
    const hideEvent = Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide';

    const showSub = Keyboard.addListener(showEvent, () => {
      setIsKeyboardVisible(true);
      setTimeout(() => {
        scrollViewRef.current?.scrollToEnd({ animated: true });
      }, 60);
    });

    const hideSub = Keyboard.addListener(hideEvent, () => {
      setIsKeyboardVisible(false);
    });

    return () => {
      showSub.remove();
      hideSub.remove();
    };
  }, []);

  const lastMessageId = messages.length > 0 ? messages[messages.length - 1].id : null;
  const lastMessageByMeId = useMemo(() => {
    return [...messages]
      .reverse()
      .find((m) => {
        const senderUserId =
          m.sender?.user?.id || m.sender?.userId || m.memberId || '';
        return Boolean(
          (user?.id &&
            (senderUserId === user.id ||
              m.memberId === user.id ||
              m.sender?.userId === user.id)) ||
            (user?.email && m.sender?.user?.email === user.email) ||
            m.memberId === 'optimistic_me' ||
            m.status === 'SENDING' ||
            m.tempId,
        );
      })?.id;
  }, [messages, user?.id, user?.email]);
  const prevLastMessageIdRef = useRef<string | null>(null);
  const isFirstLoadRef = useRef(true);
  const isNearBottomRef = useRef(true);
  const messageRefs = useRef<Record<string, React.ElementRef<typeof View> | null>>({});
  const chatContainerRef = useRef<React.ElementRef<typeof View> | null>(null);
  const messagesContentRef = useRef<React.ElementRef<typeof View> | null>(null);
  const currentScrollYRef = useRef(0);
  const scrollViewPageYRef = useRef<number | undefined>(undefined);
  const [highlightedMessageId, setHighlightedMessageId] = useState<string | null>(null);

  const handleScroll = (event: any) => {
    const { layoutMeasurement, contentOffset, contentSize } = event.nativeEvent;
    currentScrollYRef.current = contentOffset.y;
    const paddingToBottom = 160;
    isNearBottomRef.current =
      layoutMeasurement.height + contentOffset.y >= contentSize.height - paddingToBottom;
  };

  const handleJumpToMessage = (targetMessageId: string) => {
    if (!targetMessageId) return;
    const targetNode = messageRefs.current[targetMessageId];
    if (!targetNode || !scrollViewRef.current) return;

    Keyboard.dismiss();

    const triggerHighlight = () => {
      setHighlightedMessageId(targetMessageId);
      setTimeout(() => {
        setHighlightedMessageId((curr) => (curr === targetMessageId ? null : curr));
      }, 1800);
    };

    const performScroll = (targetY: number) => {
      if (!Number.isFinite(targetY) || messageRefs.current[targetMessageId] !== targetNode) return;
      const scrollTarget = Math.max(0, targetY - 60);
      scrollViewRef.current?.scrollTo({ y: scrollTarget, animated: true });
      triggerHighlight();
      // Second attempt ensures position settles after keyboard dismissal or layout adjustments
      setTimeout(() => {
        scrollViewRef.current?.scrollTo({ y: scrollTarget, animated: true });
      }, 120);
    };

    const fallbackMeasure = () => {
      if (chatContainerRef.current?.measureInWindow && (targetNode as any)?.measureInWindow) {
        chatContainerRef.current.measureInWindow((_cx: number, containerY: number) => {
          (targetNode as any).measureInWindow((_tx: number, targetNodeY: number) => {
            const messageContentY = currentScrollYRef.current + (targetNodeY - containerY);
            performScroll(messageContentY);
          });
        });
      } else {
        triggerHighlight();
      }
    };

    try {
      if (messagesContentRef.current && (targetNode as any)?.measureLayout) {
        (targetNode as any).measureLayout(
          messagesContentRef.current,
          (_left: number, top: number) => {
            performScroll(top);
          },
          () => {
            fallbackMeasure();
          }
        );
      } else {
        fallbackMeasure();
      }
    } catch {
      fallbackMeasure();
    }
  };

  const hasJumpTarget = visibleMessages.some((message) => message.id === jumpTarget);
  useEffect(() => {
    if (!jumpTarget || !hasJumpTarget) return;
    const timer = setTimeout(() => handleJumpToMessage(jumpTarget), 100);
    return () => clearTimeout(timer);
  }, [jumpTarget, hasJumpTarget, messageJumpRequest]);


  useEffect(() => {
    isFirstLoadRef.current = true;
    prevLastMessageIdRef.current = null;
  }, [currentChannelId]);

  useEffect(() => {
    if (messages.length === 0) return;

    const lastMsg = messages[messages.length - 1];
    const isSenderMe = Boolean(
      (user?.id &&
        (lastMsg?.sender?.user?.id === user.id ||
          lastMsg?.sender?.userId === user.id ||
          lastMsg?.memberId === user.id)) ||
        lastMsg?.memberId === 'optimistic_me' ||
        lastMsg?.status === 'SENDING' ||
        lastMsg?.tempId,
    );

    if (isFirstLoadRef.current) {
      isFirstLoadRef.current = false;
      prevLastMessageIdRef.current = lastMessageId;
      setTimeout(() => {
        scrollViewRef.current?.scrollToEnd({ animated: false });
      }, 60);
    } else if (lastMessageId && lastMessageId !== prevLastMessageIdRef.current) {
      prevLastMessageIdRef.current = lastMessageId;
      if (isSenderMe || isNearBottomRef.current) {
        setTimeout(() => {
          scrollViewRef.current?.scrollToEnd({ animated: true });
        }, 50);
      }
    }
  }, [messages.length, lastMessageId, currentChannelId, user?.id]);

  const handlePickImage = async () => {
    try {
      const res = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images', 'videos'],
        allowsEditing: false,
        quality: 0.8,
        videoExportPreset: ImagePicker.VideoExportPreset.H264_1280x720,
      });

      if (res.canceled) return;
      const asset = res.assets[0];
      if (asset.fileSize && asset.fileSize > MAX_STORAGE_FILE_BYTES) {
        showChatNotice(t.storage.fileTooLarge, 'error');
        return;
      }
      setSelectedAttachment({
        uri: asset.uri,
        fileName: asset.fileName ?? undefined,
        fileSize: asset.fileSize,
        contentType: asset.mimeType ?? (asset.type === 'video' ? 'video/mp4' : 'image/jpeg'),
        durationMs: asset.type === 'video' ? (asset.duration ?? undefined) : undefined,
      });
    } catch (err: any) {
      showChatNotice(err?.message || t.storage.uploadFailed, 'error');
    }
  };

  const handlePickDocument = async () => {
    try {
      const result = await getDocumentAsync({ copyToCacheDirectory: true, multiple: false });
      if (result.canceled) return;
      const asset = result.assets[0];
      if (asset.size && asset.size > MAX_STORAGE_FILE_BYTES) {
        showChatNotice(t.storage.fileTooLarge, 'error');
        return;
      }
      setSelectedAttachment({
        uri: asset.uri,
        fileName: asset.name,
        fileSize: asset.size,
        contentType: asset.mimeType ?? 'application/octet-stream',
      });
    } catch {
      showChatNotice(t.storage.uploadFailed, 'error');
    }
  };

  const handleSendMobileLocation = async () => {
    try {
      setIsLocatingChat(true);
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== 'granted') {
        showChatNotice(t.collab.locationPermissionDenied, 'error');
        return;
      }

      const loc = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
      const lat = loc.coords.latitude;
      const lng = loc.coords.longitude;
      const address = t.collab.locationCurrentLabel;

      const payload = {
        lat,
        lng,
        title: t.collab.locationCardTitle,
        address,
      };

      await sendMessageMutation.mutateAsync({
        content: `[LOCATION_PIN]:${JSON.stringify(payload)}`,
        type: MessageType.TEXT,
      });
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      showChatNotice(t.collab.locationSentSuccess, 'info');
    } catch (err: any) {
      showChatNotice(err?.message || t.chat.locationShareError, 'error');
    } finally {
      setIsLocatingChat(false);
    }
  };

  const handleMobilePlusAction = () => {
    triggerSelectionHaptic();
    Keyboard.dismiss();
    setIsPlusMenuOpen((prev) => !prev);
  };

  const handleRecallMessage = async (msgId: string) => {
    setActiveActionMessage(null);
    setActiveActionLayout(null);
    setConfirmRecallId(null);
    try {
      await recallMessage.mutateAsync(msgId);
      showChatNotice(t.chat.recallMessageSuccess, 'info');
    } catch (err: any) {
      showChatNotice(err?.message || t.chat.recallError, 'error');
    }
  };

  const handleSendMessage = async () => {
    if (editingMessage) {
      if (isEditingSubmitting) return;
      const msgId = editingMessage.id;
      const newContent = messageInput.trim();
      const origContent = (editingMessage.content || '').trim();
      if (!newContent || newContent === origContent) {
        showChatNotice(t.chat.editSaveEmptyHint, 'error');
        return;
      }
      try {
        setIsEditingSubmitting(true);
        const updated = await editMessageApi(msgId, newContent);
        if (currentChannelId && updated) {
          if (updated.isPinned) {
            void queryClient.invalidateQueries({ queryKey: ['messages', 'channel', currentChannelId, 'pins'] });
          }
          queryClient.setQueryData<InfiniteData<CursorPaginatedMessages>>(
            ['messages', 'channel', currentChannelId],
            (oldData) => {
              if (!oldData) return oldData;
              return {
                ...oldData,
                pages: oldData.pages.map((page) => ({
                  ...page,
                  messages: page.messages.map((m) =>
                    m.id === updated.id
                      ? {
                          ...m,
                          ...updated,
                          previousContent: updated.previousContent ?? m.previousContent ?? m.content ?? null,
                        }
                      : m,
                  ),
                })),
              };
            },
          );
        }
        setEditingMessage(null);
        setMessageInput('');
        if (currentChannelId) {
          setStorageItem(`circle_draft_${currentChannelId}`, '').catch(() => {});
        }
        showChatNotice(t.chat.editMessageSuccess, 'info');
      } catch (err: any) {
        showChatNotice(err?.message || t.chat.editMessageError, 'error');
      } finally {
        setIsEditingSubmitting(false);
      }
      return;
    }

    if ((!messageInput.trim() && !selectedAttachment) || !currentChannelId) return;
    const content = messageInput.trim();
    const replyToId = replyingMessage?.id;
    const attachmentToUpload = selectedAttachment;

    setMessageInput('');
    setSelectedAttachment(null);
    setReplyingMessage(null);
    setMentionQuery(null);
    setMentionStartIndex(null);
    reportTyping(false, user?.profile?.displayName || user?.email);
    isNearBottomRef.current = true;
    triggerSendHaptic();

    // Clear saved draft on send (CHT-18)
    if (currentChannelId) {
      setStorageItem(`circle_draft_${currentChannelId}`, '').catch(() => {});
    }

    setTimeout(() => {
      scrollViewRef.current?.scrollToEnd({ animated: true });
    }, 50);

    try {
      if (attachmentToUpload) {
        setIsUploadingMedia(true);
        const uploaded = await uploadMobileMedia({
          folder: 'attachments',
          circleId,
          ...attachmentToUpload,
        });
        setIsUploadingMedia(false);

        await sendMessageMutation.mutateAsync({
          content: content || undefined,
          type: MessageType.FILE,
          fileUrl: uploaded.publicUrl,
          fileName: attachmentToUpload.fileName,
          fileSize: attachmentToUpload.fileSize,
          replyToId,
        });
      } else {
        await sendMessageMutation.mutateAsync({
          content,
          type: MessageType.TEXT,
          replyToId,
        });
      }
    } catch (error) {
      setIsUploadingMedia(false);
      setSelectedAttachment((current) => current ?? attachmentToUpload);
      setMessageInput((current) => current || content);
      showChatNotice(error instanceof Error ? error.message : t.chat.sendFailedAlert, 'error');
    }
  };

  const handleRetry = async (msg: any) => {
    try {
      await sendMessageMutation.mutateAsync({
        content: msg.content,
        type: msg.type || MessageType.TEXT,
        fileUrl: msg.fileUrl,
        replyToId: msg.replyToId,
        tempId: msg.tempId || msg.id,
      });
    } catch {
      showChatNotice(t.chat.sendFailedAlert, 'error');
    }
  };

  const handleReact = (messageId: string, emoji: string) => {
    triggerSelectionHaptic();
    reactMessageMutation.mutate({ messageId, emoji });
    setActiveActionMessage(null);
  };

  const handleTogglePin = (messageId: string, isPinned: boolean) => {
    const target = messages.find((m: any) => m.id === messageId);
    const isCall = Boolean(
      target?.content &&
        (typeof target.content === 'string' &&
          (target.content.startsWith('[CALL_SUMMARY]:') || target.content.includes('"callType"'))),
    );
    if (isCall) {
      setActiveActionMessage(null);
      return;
    }
    pinMessageMutation.mutate({ messageId, isPinned });
    setActiveActionMessage(null);
  };


  return (
    <KeyboardAvoidingView
      style={[
        StyleSheet.absoluteFill,
        { backgroundColor: colors.canvas, zIndex: 0 },
      ]}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      {...edgePan.panHandlers}
    >
      {!isSocketConnected && (
        <View
          style={[
            styles.reconnectBanner,
            {
              position: 'absolute',
              top: headerHeight,
              left: 0,
              right: 0,
              zIndex: 50,
              backgroundColor: colors.surface,
              borderColor: colors.hairline,
            },
          ]}
        >
          <ActivityIndicator size="small" color={colors.danger} />
          <Text style={[styles.reconnectText, { color: colors.danger }]}>
            {t.chat.reconnecting}
          </Text>
        </View>
      )}

      {/* Floating Chat Notice Pill */}
      {chatNotice && (
        <View
          style={{
            position: 'absolute',
            top: headerHeight + 8,
            left: 16,
            right: 16,
            zIndex: 80,
            alignItems: 'center',
          }}
        >
          <View
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              gap: 8,
              paddingVertical: 9,
              paddingHorizontal: 14,
              borderRadius: 20,
              backgroundColor:
                chatNotice.variant === 'error'
                  ? (isDark ? 'rgba(239, 68, 68, 0.2)' : MOBILE_PALETTE.dangerBorder)
                  : (isDark ? 'rgba(84, 180, 166, 0.2)' : MOBILE_PALETTE.token_E6F4F1),
              borderWidth: 1,
              borderColor: chatNotice.variant === 'error' ? colors.danger : colors.sage,
              shadowColor: '#000',
              shadowOffset: { width: 0, height: 3 },
              shadowOpacity: isDark ? 0.35 : 0.1,
              shadowRadius: 8,
              elevation: 5,
            }}
          >
            <AlertCircle
              size={15}
              color={chatNotice.variant === 'error' ? colors.danger : colors.sage}
            />
            <Text
              numberOfLines={2}
              style={{
                flex: 1,
                fontSize: 12.5,
                fontWeight: '600',
                color: chatNotice.variant === 'error' ? colors.danger : colors.text,
              }}
            >
              {chatNotice.message}
            </Text>
            <TouchableOpacity
              activeOpacity={0.7}
              hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
              onPress={() => setChatNotice(null)}
              accessibilityLabel={t.common.dismiss}
            >
              <X size={14} color={colors.subtle} />
            </TouchableOpacity>
          </View>
        </View>
      )}

      {latestPinnedMessage && (
        <View
          pointerEvents="box-none"
          style={[styles.floatingPinnedBannerWrapper, { top: headerHeight + 6 }]}
        >
          <TouchableOpacity
            activeOpacity={0.75}
            onPress={() => setIsPinnedModalVisible(true)}
            accessibilityRole="button"
            accessibilityLabel={`${t.chat.pinnedMessagesTitle.replace('{count}', pinnedCount)}. ${pinnedPreview}`}
            style={[
              styles.pinnedBanner,
              {
                backgroundColor: isGlass ? glassTheme.colors.glassBg : colors.surface,
                borderColor: isGlass ? glassTheme.colors.glassBorder : colors.hairline,
              },
            ]}
          >
            <Pin size={14} color={colors.primary} />
            <Text numberOfLines={1} style={[styles.pinnedBannerText, { color: colors.text }]}>
              {pinnedPreview}
            </Text>
            {pinnedMessages.length > 1 && (
              <Text style={[styles.pinnedCountText, { color: colors.subtle }]}>{pinnedCount}</Text>
            )}
            <ChevronRight size={14} color={colors.subtle} />
          </TouchableOpacity>
        </View>
      )}

      {/* Chat Messages and Composer Area */}
      <View style={{ flex: 1 }}>

          <View
            ref={chatContainerRef}
            collapsable={false}
            style={styles.chatContainer}
            onLayout={() => {
              chatContainerRef.current?.measureInWindow((_x: number, y: number) => {
                if (typeof y === 'number' && !isNaN(y)) {
                  scrollViewPageYRef.current = y;
                }
              });
            }}
          >
          {/* Messages list with top padding clearing the floating header */}
          <ScrollView
            ref={scrollViewRef}
            style={styles.messagesList}
            contentContainerStyle={[
              styles.messagesScrollContent,
              {
                paddingTop: headerHeight + (latestPinnedMessage ? 60 : 8),
                paddingBottom: isKeyboardVisible ? 70 : (insets.bottom > 0 ? insets.bottom + 75 : 85),
              },
            ]}
            showsVerticalScrollIndicator={false}
            onScroll={handleScroll}
            scrollEventThrottle={32}
            removeClippedSubviews={Platform.OS === 'android' && !jumpTarget}
            keyboardDismissMode="on-drag"
            keyboardShouldPersistTaps="always"
            nestedScrollEnabled={true}
            onContentSizeChange={() => {
              if (!jumpTarget && (isFirstLoadRef.current || isNearBottomRef.current)) {
                scrollViewRef.current?.scrollToEnd({ animated: !isFirstLoadRef.current });
              }
            }}
          >
            <View ref={messagesContentRef} collapsable={false} style={{ width: '100%' }}>
            {jumpTarget && (needsHistory || hiddenMessageIds.includes(jumpTarget)) && (
              <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 12 }}>
                {history.isLoading && <ActivityIndicator color={colors.sage} />}
                {(history.isError || hiddenMessageIds.includes(jumpTarget)) && (
                  <Text accessibilityRole="alert" style={{ color: colors.subtle, flexShrink: 1 }}>{t.chat.messageNotFound}</Text>
                )}
                <TouchableOpacity accessibilityRole="button" onPress={() => setDismissedNotificationTarget(jumpTarget)}
                  style={{ minHeight: 44, justifyContent: 'center', marginLeft: 'auto' }}>
                  <Text style={{ color: colors.sage, fontWeight: '700' }}>{t.chat.backToLatestMessages}</Text>
                </TouchableOpacity>
              </View>
            )}
            {/* Load Earlier Messages Button */}
            {hasNextPage && !needsHistory && (
              <View style={styles.loadEarlierContainer}>
                <TouchableOpacity
                  activeOpacity={0.7}
                  onPress={() => fetchNextPage()}
                  disabled={isFetchingNextPage}
                  style={[
                    styles.loadEarlierBtn,
                    { backgroundColor: colors.surface, borderColor: colors.hairline },
                  ]}
                >
                  {isFetchingNextPage ? (
                    <ActivityIndicator size="small" color={colors.sage} />
                  ) : (
                    <>
                      <ArrowUpCircle size={15} color={colors.subtle} style={{ marginRight: 6 }} />
                      <Text style={[styles.loadEarlierText, { color: colors.subtle }]}>
                        {t.chat.loadEarlierMessages}
                      </Text>
                    </>
                  )}
                </TouchableOpacity>
              </View>
            )}

            {isLoadingMessages && messages.length === 0 ? (
              <ActivityIndicator color={colors.sage} style={{ marginVertical: 20 }} />
            ) : messages.length === 0 ? (
              <View style={[styles.emptyChatBox, { backgroundColor: colors.wash, borderColor: colors.hairline }]}>
                <Hash size={26} color={colors.sage} style={{ marginBottom: 12 }} />
                <Text style={[styles.emptyChatTitle, { color: colors.text }]}>
                  {circle.name
                    ? t.chat.welcomeTitle.replace('{name}', circle.name)
                    : t.chat.noMessagesYet}
                </Text>
                <Text style={[styles.emptyChatText, { color: colors.subtle }]}>
                  {(circle as any)?.description || t.chat.welcomeSubtitle}
                </Text>
                <TouchableOpacity
                  activeOpacity={0.8}
                  onPress={() => {
                    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                    sendMessageMutation.mutate({
                      content: t.chat.helloMessage,
                      type: MessageType.TEXT,
                    });
                  }}
                  style={[styles.sayHelloBtn, { backgroundColor: colors.primary }]}
                >
                  <Text style={[styles.sayHelloText, { color: colors.onPrimary }]}>
                    {t.chat.sayHelloAction}
                  </Text>
                </TouchableOpacity>
              </View>
            ) : (
              dateSections.map((section, sectionIdx) => (
                <View key={`date-section-${section.date}-${sectionIdx}`}>
                  {/* Date Divider Pill (Today, Yesterday, or Formatted Date) */}
                  <View style={styles.dateSeparatorRow}>
                    <View style={[styles.dateSeparatorLine, { backgroundColor: colors.hairline }]} />
                    <View
                      style={[
                        styles.dateSeparatorPill,
                        { backgroundColor: colors.surface, borderColor: colors.hairline },
                      ]}
                    >
                      <Text style={[styles.dateSeparatorText, { color: colors.subtle }]}>
                        {section.date}
                      </Text>
                    </View>
                  </View>

                  {/* Message Clusters in this Date Section */}
                  {section.clusters.map((cluster, clusterIdx) => {
                    const isSenderMe = cluster.isSenderMe;
                    const isActivityCluster =
                      cluster.messages.length === 1 &&
                      isCenteredChatActivityMessage(cluster.messages[0]);

                    if (isSenderMe) {
                      return (
                        <View
                          key={`mobile-cluster-me-${sectionIdx}-${clusterIdx}`}
                          style={
                            isActivityCluster
                              ? { width: '100%', alignItems: 'center', marginVertical: 8 }
                              : styles.clusterContainerMe
                          }
                        >
                          {cluster.messages.map((msg, msgIdx) => {
                            const isFirst = msgIdx === 0;
                            const isLast = msgIdx === cluster.messages.length - 1;
                            const isSingle = cluster.messages.length === 1;
                            const showTimestamp = activeTimestampMessageId === msg.id;
                            const hasReactions =
                              msg.reactionCounts && Object.keys(msg.reactionCounts).length > 0;

                            return (
                              <View
                                key={msg.id ? `bubble-me-${msg.id}` : `bubble-temp-${msg.tempId || msgIdx}`}
                                collapsable={false}
                                ref={(node) => {
                                  if (msg.id) messageRefs.current[msg.id] = node;
                                }}
                                style={{
                                  width: '100%',
                                  alignItems: isActivityCluster ? 'center' : 'flex-end',
                                }}
                              >
                                <MobileSwipeMessageBubble
                                  circleId={circleId}
                                  msg={msg}
                                  allMessages={messages}
                                  isSenderMe={true}
                                  isFirst={isFirst}
                                  isLast={isLast}
                                  isSingle={isSingle}
                                  isLatestSentByMe={Boolean(lastMessageByMeId && msg.id === lastMessageByMeId)}
                                  isLatestMessage={Boolean(lastMessageId && msg.id === lastMessageId)}
                                  isHighlighted={highlightedMessageId === msg.id}
                                  showTimestamp={showTimestamp}
                                  hasReactions={hasReactions}
                                  colors={colors}
                                  t={t}
                                  locale={locale}
                                  circleTheme={currentCircleTheme}
                                  onToggleTimestamp={() => handleToggleTimestamp(msg.id)}
                                  onLongPress={(pageY) => {
                                    if (isSpecialSystemMessage(msg)) return;
                                    handleOpenActionMenu(msg, pageY, true);
                                  }}
                                  onSwipeReply={() => {
                                    if (isSpecialSystemMessage(msg)) return;
                                    setReplyingMessage(msg);
                                  }}
                                  onOpenReactions={(targetMsg) => {
                                    setTargetReactionMessage(targetMsg);
                                    setIsReactionListOpen(true);
                                  }}
                                  onOpenPinnedModal={() => setIsPinnedModalVisible(true)}
                                  onRetry={handleRetry}
                                  onPreviewImage={handleOpenImagePreview}
                                  onJumpToMessage={handleJumpToMessage}
                                  onStartCall={handleStartCall}
                                  onViewOnCalendar={() => {
                                    handleTabSelect('tools');
                                    setSelectedTool('calendar');
                                  }}
                                  onOpenPlanningSheet={() => {
                                    handleTabSelect('tools');
                                    setSelectedTool('planning');
                                  }}
                                  onNotice={showChatNotice}
                                />
                              </View>
                            );
                          })}
                        </View>
                      );
                    }

                    // Other user's cluster
                    const isLatestCluster = Boolean(
                      lastMessageId && cluster.messages.some((m) => m.id === lastMessageId),
                    );
                    const lastMsgInChat = messages.length > 0 ? messages[messages.length - 1] : null;

                    return (
                      <View
                        key={`mobile-cluster-other-${sectionIdx}-${clusterIdx}`}
                        style={{
                          width: '100%',
                          alignItems: isActivityCluster ? 'center' : 'stretch',
                          marginVertical: isActivityCluster ? 8 : 3,
                        }}
                      >
                      <View
                        style={
                          isActivityCluster
                            ? { width: '100%' }
                            : styles.clusterContainerOther
                        }
                      >
                          {/* Avatar aligned with the bottom of the cluster */}
                        {!isActivityCluster && (
                          <View style={[styles.senderAvatarBottom, { backgroundColor: colors.wash }]}>
                            {cluster.senderAvatarUrl ? (
                              <RNImage
                                source={{ uri: cluster.senderAvatarUrl }}
                                style={styles.senderAvatarImg}
                              />
                            ) : (
                              <Text style={[styles.senderAvatarText, { color: colors.sage }]}>
                                {cluster.senderName.slice(0, 2).toUpperCase()}
                              </Text>
                            )}
                          </View>
                        )}

                          {/* Messages Stack */}
                        <View
                          style={
                            isActivityCluster
                              ? { width: '100%' }
                              : styles.clusterMessagesCol
                          }
                        >
                            {/* Sender Name once at the top of cluster */}
                          {!isActivityCluster && (
                            <View style={styles.senderHeaderRow}>
                              <Text
                                numberOfLines={1}
                                style={[styles.senderName, { color: colors.text }]}
                              >
                                {cluster.senderName}
                              </Text>
                            </View>
                          )}

                            {cluster.messages.map((msg, msgIdx) => {
                              const isFirst = msgIdx === 0;
                              const isLast = msgIdx === cluster.messages.length - 1;
                              const isSingle = cluster.messages.length === 1;
                              const showTimestamp = activeTimestampMessageId === msg.id;
                              const hasReactions =
                                msg.reactionCounts && Object.keys(msg.reactionCounts).length > 0;

                              return (
                                <View
                                  key={msg.id ? `bubble-other-${msg.id}` : `bubble-temp-${msg.tempId || msgIdx}`}
                                  collapsable={false}
                                  ref={(node) => {
                                    if (msg.id) messageRefs.current[msg.id] = node;
                                  }}
                                  style={{
                                    width: '100%',
                                    alignItems: isActivityCluster ? 'center' : 'flex-start',
                                  }}
                                >
                                  <MobileSwipeMessageBubble
                                    circleId={circleId}
                                    msg={msg}
                                    allMessages={messages}
                                    isSenderMe={false}
                                    isFirst={isFirst}
                                    isLast={isLast}
                                    isSingle={isSingle}
                                    isLatestMessage={Boolean(lastMessageId && msg.id === lastMessageId)}
                                    isHighlighted={highlightedMessageId === msg.id}
                                    showTimestamp={showTimestamp}
                                    hasReactions={hasReactions}
                                    colors={colors}
                                    t={t}
                                    locale={locale}
                                    circleTheme={currentCircleTheme}
                                    onToggleTimestamp={() => handleToggleTimestamp(msg.id)}
                                    onLongPress={(pageY) => {
                                      if (isSpecialSystemMessage(msg)) return;
                                      handleOpenActionMenu(msg, pageY, false);
                                    }}
                                    onSwipeReply={() => {
                                      if (isSpecialSystemMessage(msg)) return;
                                      setReplyingMessage(msg);
                                    }}
                                    onOpenReactions={(targetMsg) => {
                                      setTargetReactionMessage(targetMsg);
                                      setIsReactionListOpen(true);
                                    }}
                                    onOpenPinnedModal={() => setIsPinnedModalVisible(true)}
                                    onRetry={handleRetry}
                                    onPreviewImage={handleOpenImagePreview}
                                    onJumpToMessage={handleJumpToMessage}
                                    onStartCall={handleStartCall}
                                    onViewOnCalendar={() => {
                                      handleTabSelect('tools');
                                      setSelectedTool('calendar');
                                    }}
                                    onOpenPlanningSheet={() => {
                                      handleTabSelect('tools');
                                      setSelectedTool('planning');
                                    }}
                                    onNotice={showChatNotice}
                                  />
                                </View>
                              );
                            })}
                          </View>
                        </View>

                        {/* Latest message read receipts for other's message: ALWAYS aligned to bottom right corner */}
                        {isLatestCluster && lastMsgInChat?.readers && lastMsgInChat.readers.length > 0 && (
                          <View
                            style={{
                              width: '100%',
                              flexDirection: 'row',
                              justifyContent: 'flex-end',
                              alignItems: 'center',
                              marginTop: 2,
                              paddingRight: 6,
                            }}
                          >
                            <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                              {lastMsgInChat.readers.slice(0, 5).map((reader: any, rIdx: number) => (
                                <View
                                  key={reader.userId || rIdx}
                                  style={[
                                    styles.miniReaderAvatar,
                                    {
                                      borderColor: colors.surface,
                                      backgroundColor: colors.wash,
                                      marginLeft: rIdx > 0 ? -5 : 0,
                                    },
                                  ]}
                                >
                                  {reader.avatarUrl ? (
                                    <RNImage
                                      source={{ uri: reader.avatarUrl }}
                                      style={styles.miniReaderAvatarImg}
                                    />
                                  ) : (
                                    <Text style={[styles.miniReaderAvatarText, { color: colors.text }]}>
                                      {((reader.displayName || reader.nickname || t.chat.defaultMemberName)).charAt(0).toUpperCase()}
                                    </Text>
                                  )}
                                </View>
                              ))}
                            </View>
                          </View>
                        )}
                      </View>
                    );
                  })}
                </View>
              ))
            )}
            </View>
          </ScrollView>

          {isPlusMenuOpen && (
            <TouchableOpacity
              activeOpacity={1}
              onPress={() => setIsPlusMenuOpen(false)}
              style={[StyleSheet.absoluteFill, { zIndex: 38 }]}
            />
          )}

          {/* Floating Rounded Composer Area (Floating glass control with scroll-under content) */}
          <View
            style={[
              styles.composerFloatingContainer,
              { paddingBottom: isKeyboardVisible ? 6 : (insets.bottom > 0 ? insets.bottom + 2 : 10) },
            ]}
            pointerEvents="box-none"
          >
            {/* Floating Inline (+) Menu Popover (Glass/Flat gated, zero Alert.alert) */}
            {isPlusMenuOpen && (() => {
              const plusMenuContent = (
                <View style={{ paddingVertical: 4 }}>
                  <TouchableOpacity
                    activeOpacity={0.75}
                    onPress={() => {
                      setIsPlusMenuOpen(false);
                      void handlePickDocument();
                    }}
                    style={{
                      flexDirection: 'row',
                      alignItems: 'center',
                      gap: 12,
                      minHeight: 46,
                      paddingHorizontal: 14,
                      borderBottomWidth: StyleSheet.hairlineWidth,
                      borderBottomColor: colors.hairline,
                    }}
                  >
                    <FileText size={18} color={colors.text} />
                    <Text style={{ fontSize: 13.5, fontWeight: '600', color: colors.text }}>
                      {t.chat.attachFile}
                    </Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    activeOpacity={0.75}
                    onPress={() => {
                      setIsPlusMenuOpen(false);
                      setIsCreateEventModalVisible(true);
                    }}
                    style={{
                      flexDirection: 'row',
                      alignItems: 'center',
                      gap: 12,
                      minHeight: 46,
                      paddingHorizontal: 14,
                      borderBottomWidth: StyleSheet.hairlineWidth,
                      borderBottomColor: colors.hairline,
                    }}
                  >
                    <Calendar size={18} color={colors.text} />
                    <Text style={{ fontSize: 13.5, fontWeight: '600', color: colors.text }}>
                      {t.collab?.createEventTitle || (getUiExt(locale).createNewEvent)}
                    </Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    activeOpacity={0.75}
                    onPress={() => {
                      setIsPlusMenuOpen(false);
                      setIsCreatePollModalVisible(true);
                    }}
                    style={{
                      flexDirection: 'row',
                      alignItems: 'center',
                      gap: 12,
                      minHeight: 46,
                      paddingHorizontal: 14,
                      borderBottomWidth: StyleSheet.hairlineWidth,
                      borderBottomColor: colors.hairline,
                    }}
                  >
                    <BarChart3 size={18} color={colors.text} />
                    <Text style={{ fontSize: 13.5, fontWeight: '600', color: colors.text }}>
                      {t.collab.createPoll}
                    </Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    activeOpacity={0.75}
                    onPress={() => {
                      setIsPlusMenuOpen(false);
                      setIsLiveWheelPickerVisible(true);
                    }}
                    style={{
                      flexDirection: 'row',
                      alignItems: 'center',
                      gap: 12,
                      minHeight: 46,
                      paddingHorizontal: 14,
                      borderBottomWidth: StyleSheet.hairlineWidth,
                      borderBottomColor: colors.hairline,
                    }}
                  >
                    <Compass size={18} color={colors.text} />
                    <Text style={{ fontSize: 13.5, fontWeight: '600', color: colors.text }}>
                      {t.luckyWheel.createRandomWheel}
                    </Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    activeOpacity={0.75}
                    disabled={isLocatingChat}
                    onPress={() => {
                      setIsPlusMenuOpen(false);
                      handleSendMobileLocation();
                    }}
                    style={{
                      flexDirection: 'row',
                      alignItems: 'center',
                      gap: 12,
                      minHeight: 46,
                      paddingHorizontal: 14,
                    }}
                  >
                    {isLocatingChat ? (
                      <ActivityIndicator size="small" color={colors.sage} />
                    ) : (
                      <MapPin size={18} color={colors.text} />
                    )}
                    <Text style={{ fontSize: 13.5, fontWeight: '600', color: colors.text }}>
                      {isLocatingChat ? t.collab.locationRetrieving : t.collab.sendStaticLocation}
                    </Text>
                  </TouchableOpacity>
                </View>
              );

              if (isGlass) {
                return (
                  <BlurView
                    intensity={glassTheme.blur.intensity}
                    tint={glassTheme.blur.tint}
                    style={{
                      alignSelf: 'flex-start',
                      minWidth: 230,
                      borderRadius: 20,
                      overflow: 'hidden',
                      borderWidth: 1,
                      borderColor: glassTheme.colors.glassBorder,
                      backgroundColor: glassTheme.colors.glassBgSheet,
                      marginBottom: 4,
                      shadowColor: '#000',
                      shadowOffset: { width: 0, height: 6 },
                      shadowOpacity: isDark ? 0.35 : 0.12,
                      shadowRadius: 12,
                      elevation: 8,
                    }}
                  >
                    {plusMenuContent}
                  </BlurView>
                );
              }

              return (
                <View
                  style={{
                    alignSelf: 'flex-start',
                    minWidth: 230,
                    borderRadius: 20,
                    borderWidth: 1,
                    borderColor: colors.hairline,
                    backgroundColor: colors.surface,
                    marginBottom: 4,
                    shadowColor: '#000',
                    shadowOffset: { width: 0, height: 4 },
                    shadowOpacity: isDark ? 0.28 : 0.08,
                    shadowRadius: 8,
                    elevation: 6,
                  }}
                >
                  {plusMenuContent}
                </View>
              );
            })()}

            {/* Realtime Typing Indicator Bar */}
            {typingUsers.length > 0 && (
              <View
                style={[
                  styles.typingBar,
                  { backgroundColor: colors.surface, borderColor: colors.hairline },
                ]}
              >
                <Text numberOfLines={1} style={[styles.typingText, { color: colors.subtle }]}>
                  {t.chat.typingIndicator.replace(
                    '{names}',
                    typingUsers.map((u) => u.userName).join(', '),
                  )}
                </Text>
              </View>
            )}

            {/* Selected attachment preview */}
            {selectedAttachment && (
              selectedAttachment.contentType.startsWith('image/') ||
              selectedAttachment.contentType.startsWith('video/') ? (
                <View
                  style={[
                    styles.mediaPreviewCard,
                    { backgroundColor: colors.surface, borderColor: colors.hairline },
                  ]}
                >
                  {selectedAttachment.contentType.startsWith('image/') ? (
                    <RNImage source={{ uri: selectedAttachment.uri }} style={styles.attachmentThumb} resizeMode="cover" />
                  ) : (
                    <View style={styles.attachmentThumb}>
                      <MomentVideoPlayer uri={selectedAttachment.uri} firstFrameOnly style={styles.attachmentThumb} />
                      <View pointerEvents="none" style={styles.bubbleVideoPlayOverlay}>
                        <Play size={16} color={MOBILE_PALETTE.white} fill={MOBILE_PALETTE.white} />
                      </View>
                    </View>
                  )}
                  {isUploadingMedia && (
                    <View style={[styles.uploadingOverlay, { backgroundColor: colors.canvas }]}>
                      <ActivityIndicator size="small" color={colors.sage} />
                    </View>
                  )}
                  <TouchableOpacity
                    hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                    onPress={() => setSelectedAttachment(null)}
                    disabled={isUploadingMedia}
                    style={styles.mediaPreviewRemoveBtn}
                    accessibilityLabel={t.chat.removeAttachment}
                  >
                    <X size={13} color={MOBILE_PALETTE.white} />
                  </TouchableOpacity>
                </View>
              ) : (
                <View
                  style={[
                    styles.attachmentPreviewBar,
                    { backgroundColor: colors.surface, borderColor: colors.hairline },
                  ]}
                >
                  <View style={styles.attachmentImgBox}>
                    <FileText size={20} color={colors.sage} />
                    {isUploadingMedia && (
                      <View style={[styles.uploadingOverlay, { backgroundColor: colors.canvas }]}>
                        <ActivityIndicator size="small" color={colors.sage} />
                      </View>
                    )}
                  </View>
                  <View style={{ flex: 1, marginLeft: 8 }}>
                    <Text numberOfLines={1} style={[styles.attachmentTitle, { color: colors.text }]}>
                      {selectedAttachment.fileName ?? t.chat.attachDocument}
                    </Text>
                    <Text numberOfLines={1} style={[styles.attachmentSub, { color: colors.subtle }]}>
                      {isUploadingMedia
                        ? t.common.loading
                        : formatAttachmentSize(selectedAttachment.fileSize) || t.chat.attachDocument}
                    </Text>
                  </View>
                  <TouchableOpacity
                    hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                    onPress={() => setSelectedAttachment(null)}
                    disabled={isUploadingMedia}
                    style={[styles.removeAttachmentBtn, { backgroundColor: colors.wash }]}
                    accessibilityLabel={t.chat.removeAttachment}
                  >
                    <X size={14} color={colors.subtle} />
                  </TouchableOpacity>
                </View>
              )
            )}

            {/* Reply Quote Preview Floating Pill */}
            {replyingMessage && (() => {
              const preview = getRichReplyPreviewData(replyingMessage, t);
              return (
                <View
                  style={[
                    styles.replyPreviewBar,
                    {
                      backgroundColor: activeCircleBubbleTheme.composerReplyBg,
                      borderColor: activeCircleBubbleTheme.border || colors.hairline,
                    },
                  ]}
                >
                  <View style={styles.replyPreviewLeft}>
                    <View style={{ transform: [{ scaleX: -1 }], marginRight: 2 }}>
                      <Reply size={15} color={activeCircleBubbleTheme.text} />
                    </View>
                    {preview.thumbnailUrl && composerReplyAttachment.url ? (
                      <RNImage
                        source={{ uri: composerReplyAttachment.url }}
                        style={{ width: 24, height: 24, borderRadius: 5, marginRight: 5 }}
                      />
                    ) : preview.kind === 'location' ? (
                      <MapPin size={14} color={MOBILE_PALETTE.danger} style={{ marginRight: 4 }} />
                    ) : preview.kind === 'poll' ? (
                      <BarChart3 size={14} color={colors.primary} style={{ marginRight: 4 }} />
                    ) : preview.kind === 'calendar' ? (
                      <Calendar size={14} color={colors.primary} style={{ marginRight: 4 }} />
                    ) : preview.kind === 'planning' ? (
                      <FileSpreadsheet size={14} color={MOBILE_PALETTE.primary} style={{ marginRight: 4 }} />
                    ) : preview.kind === 'moment' ? (
                      <Camera size={14} color={colors.primary} style={{ marginRight: 4 }} />
                    ) : preview.kind === 'image' ? (
                      <ImageIcon size={14} color={colors.primary} style={{ marginRight: 4 }} />
                    ) : preview.kind === 'file' ? (
                      <FileText size={14} color={colors.primary} style={{ marginRight: 4 }} />
                    ) : null}
                    <View style={{ flex: 1 }}>
                      <Text style={[styles.replyPreviewAuthor, { color: activeCircleBubbleTheme.text }]}>
                        {t.chat.replyingTo.replace(
                          '{name}',
                          replyingMessage.sender?.nickname ||
                            replyingMessage.sender?.user?.profile?.displayName ||
                            replyingMessage.sender?.profile?.displayName ||
                            replyingMessage.sender?.user?.email?.split('@')[0] ||
                            t.chat.defaultMemberName,
                        )}:
                      </Text>
                      <Text numberOfLines={1} style={[styles.replyPreviewContent, { color: colors.subtle }]}>
                        {preview.title}
                      </Text>
                    </View>
                  </View>
                  <TouchableOpacity
                    hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                    onPress={() => setReplyingMessage(null)}
                    style={[styles.cancelReplyBtn, { backgroundColor: colors.wash }]}
                    accessibilityLabel={t.chat.cancelReply}
                  >
                    <X size={14} color={colors.subtle} />
                  </TouchableOpacity>
                </View>
              );
            })()}

            {/* Editing Message Floating Pill (CHT-09) */}
            {editingMessage && (
              <View
                style={[
                  styles.replyPreviewBar,
                  {
                    backgroundColor: isDark ? 'rgba(245, 158, 11, 0.15)' : 'rgba(245, 158, 11, 0.1)',
                    borderColor: 'rgba(245, 158, 11, 0.3)',
                  },
                ]}
              >
                <View style={styles.replyPreviewLeft}>
                  <Pencil size={15} color={MOBILE_PALETTE.warning} style={{ marginRight: 4 }} />
                  <View style={{ flex: 1 }}>
                    <Text style={[styles.replyPreviewAuthor, { color: MOBILE_PALETTE.warning }]}>
                      {t.chat.editingMessage}
                    </Text>
                    <Text numberOfLines={1} style={[styles.replyPreviewContent, { color: colors.subtle }]}>
                      {editingMessage.content}
                    </Text>
                  </View>
                </View>
                <TouchableOpacity
                  hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                  onPress={() => {
                    setEditingMessage(null);
                    setMessageInput('');
                  }}
                  style={[styles.cancelReplyBtn, { backgroundColor: colors.wash }]}
                  accessibilityLabel={t.chat.cancelEdit}
                >
                  <X size={14} color={colors.subtle} />
                </TouchableOpacity>
              </View>
            )}

            {/* Mention Suggestions Horizontal Bar (Minimalism: Name only) */}
            {mentionCandidates.length > 0 && (
              <View
                style={[
                  styles.mentionContainer,
                  {
                    backgroundColor: colors.surface,
                    borderColor: colors.hairline,
                  },
                ]}
              >
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  contentContainerStyle={styles.mentionScrollContent}
                  keyboardShouldPersistTaps="always"
                >
                  {mentionCandidates.map((name) => (
                    <TouchableOpacity
                      key={name}
                      activeOpacity={0.7}
                      onPress={() => handleSelectMention(name)}
                      style={[styles.mentionPill, { backgroundColor: colors.wash, borderColor: colors.hairline }]}
                    >
                      <Text style={[styles.mentionPillText, { color: colors.text }]}>@{name}</Text>
                    </TouchableOpacity>
                  ))}
                </ScrollView>
              </View>
            )}

            {/* Apple-Style Separated Input Bar: Left Input Capsule + Right Standalone Action Button */}
            <View style={styles.composerRow}>
              {voiceMode === 'recording' ? (
                <>
                  <View
                    style={[
                      styles.composerInputCapsule,
                      {
                        backgroundColor: isGlass
                          ? (isDark ? 'rgba(24,24,28,0.94)' : 'rgba(255,255,255,0.96)')
                          : colors.surface,
                        borderColor: MOBILE_PALETTE.danger,
                        paddingHorizontal: 10,
                        gap: 8,
                      },
                    ]}
                  >
                    <TouchableOpacity
                      activeOpacity={0.7}
                      onPress={() => void handleStopVoiceRecording('cancel')}
                      accessibilityLabel={t.chat.voiceCancelRecording}
                      style={styles.capsuleIconBtn}
                    >
                      <Trash2 size={18} color={MOBILE_PALETTE.danger} />
                    </TouchableOpacity>

                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                      <View
                        style={{
                          width: 8,
                          height: 8,
                          borderRadius: 4,
                          backgroundColor: MOBILE_PALETTE.danger,
                        }}
                      />
                      <Text
                        style={{
                          fontSize: 13,
                          fontWeight: '700',
                          color: colors.text,
                          fontVariant: ['tabular-nums'],
                        }}
                      >
                        {formatMobileVoiceDuration(Math.floor((recorderState.durationMillis || 0) / 1000))}
                      </Text>
                    </View>

                    <View
                      style={{
                        flex: 1,
                        flexDirection: 'row',
                        alignItems: 'center',
                        height: 24,
                        gap: 3,
                        overflow: 'hidden',
                      }}
                    >
                      {recordingBars.map((heightPx, idx) => (
                        <View
                          key={idx}
                          style={{
                            flex: 1,
                            height: heightPx,
                            borderRadius: 999,
                            backgroundColor: MOBILE_PALETTE.danger,
                            opacity: 0.78,
                          }}
                        />
                      ))}
                    </View>

                    <TouchableOpacity
                      activeOpacity={0.75}
                      onPress={() => void handleStopVoiceRecording('preview')}
                      accessibilityLabel={t.chat.voiceStopRecording}
                      style={[
                        styles.capsuleIconBtn,
                        {
                          width: 30,
                          height: 30,
                          borderRadius: 15,
                          backgroundColor: colors.wash,
                          alignItems: 'center',
                          justifyContent: 'center',
                        },
                      ]}
                    >
                      <Square size={12} color={colors.text} fill={colors.text} />
                    </TouchableOpacity>
                  </View>

                  <TouchableOpacity
                    activeOpacity={0.8}
                    onPress={() => void handleStopVoiceRecording('send')}
                    disabled={isUploadingMedia || sendMessageMutation.isPending}
                    style={[
                      styles.standaloneActionBtn,
                      { backgroundColor: activeCircleBubbleTheme.sendBtnBg },
                    ]}
                    accessibilityLabel={t.chat.voiceSendAction}
                  >
                    {isUploadingMedia || sendMessageMutation.isPending ? (
                      <ActivityIndicator size="small" color={activeCircleBubbleTheme.sendBtnText} />
                    ) : (
                      <Send size={18} color={activeCircleBubbleTheme.sendBtnText} />
                    )}
                  </TouchableOpacity>
                </>
              ) : voiceMode === 'preview' && recordedVoice ? (
                <>
                  <View
                    style={[
                      styles.composerInputCapsule,
                      {
                        backgroundColor: isGlass
                          ? (isDark ? 'rgba(24,24,28,0.94)' : 'rgba(255,255,255,0.96)')
                          : colors.surface,
                        borderColor: colors.primary,
                        paddingHorizontal: 10,
                        gap: 8,
                      },
                    ]}
                  >
                    <TouchableOpacity
                      activeOpacity={0.7}
                      onPress={handleDiscardRecordedVoice}
                      disabled={isUploadingMedia || sendMessageMutation.isPending}
                      accessibilityLabel={t.chat.voiceCancelRecording}
                      style={styles.capsuleIconBtn}
                    >
                      <Trash2 size={18} color={MOBILE_PALETTE.danger} />
                    </TouchableOpacity>

                    <MobileVoiceMessagePlayer
                      src={recordedVoice.uri}
                      durationSeconds={recordedVoice.durationSec}
                      isPreview
                      compact
                    />
                  </View>

                  <TouchableOpacity
                    activeOpacity={0.8}
                    onPress={() =>
                      void handleUploadAndSendVoice(recordedVoice.uri, recordedVoice.durationSec)
                    }
                    disabled={isUploadingMedia || sendMessageMutation.isPending}
                    style={[
                      styles.standaloneActionBtn,
                      { backgroundColor: activeCircleBubbleTheme.sendBtnBg },
                    ]}
                    accessibilityLabel={t.chat.voiceSendAction}
                  >
                    {isUploadingMedia || sendMessageMutation.isPending ? (
                      <ActivityIndicator size="small" color={activeCircleBubbleTheme.sendBtnText} />
                    ) : (
                      <Send size={18} color={activeCircleBubbleTheme.sendBtnText} />
                    )}
                  </TouchableOpacity>
                </>
              ) : (
                <>
              {/* Left Input Capsule: (+) icon, Image icon, Text field, and Sticker/Emoji on far right */}
              <View
                style={[
                  styles.composerInputCapsule,
                  {
                    backgroundColor: isGlass
                      ? (isDark ? 'rgba(24,24,28,0.92)' : 'rgba(255,255,255,0.94)')
                      : colors.surface,
                    borderColor: isGlass
                      ? (isDark ? 'rgba(255,255,255,0.18)' : 'rgba(0,0,0,0.10)')
                      : colors.hairline,
                  },
                ]}
              >
                {/* Action 1: (+) Outline Neutral Plus Button */}
                <TouchableOpacity
                  activeOpacity={0.7}
                  hitSlop={{ top: 8, bottom: 8, left: 6, right: 4 }}
                  onPress={handleMobilePlusAction}
                  style={[
                    styles.plusOutlineCircle,
                    { borderColor: isPlusMenuOpen ? colors.sage : colors.subtle },
                  ]}
                  accessibilityLabel={t.collab.groupTools}
                >
                  {isPlusMenuOpen ? (
                    <X size={12} color={colors.sage} strokeWidth={2.4} />
                  ) : (
                    <Plus size={13} color={colors.subtle} strokeWidth={2.2} />
                  )}
                </TouchableOpacity>

                {/* Action 2: Image / Photo Icon */}
                <TouchableOpacity
                  activeOpacity={0.7}
                  hitSlop={{ top: 8, bottom: 8, left: 4, right: 6 }}
                  onPress={handlePickImage}
                  disabled={isUploadingMedia || sendMessageMutation.isPending}
                  style={styles.capsuleIconBtn}
                  accessibilityLabel={t.chat.attachImage}
                >
                  <ImageIcon size={19} color={colors.subtle} />
                </TouchableOpacity>

                {/* Text Input Field (Flex-1) */}
                <TextInput
                  value={messageInput}
                  onChangeText={(text) => {
                    setMessageInput(text);
                    if (currentChannelId) {
                      setStorageItem(`circle_draft_${currentChannelId}`, text).catch(() => {});
                    }
                    if (circleId) {
                      getStorageItem(`circle_${circleId}_typing_indicator`).then((v) => {
                        if (v === 'false') return;
                        reportTyping(text.length > 0, user?.profile?.displayName || user?.email);
                      });
                    } else {
                      reportTyping(text.length > 0, user?.profile?.displayName || user?.email);
                    }

                    const lastAtIndex = text.lastIndexOf('@');
                    if (lastAtIndex !== -1) {
                      const queryAfterAt = text.slice(lastAtIndex + 1);
                      const charBeforeAt = lastAtIndex > 0 ? text[lastAtIndex - 1] : ' ';
                      const isValidPrefix = charBeforeAt === ' ' || charBeforeAt === '\n' || lastAtIndex === 0;
                      if (isValidPrefix && !/\s/.test(queryAfterAt) && queryAfterAt.length <= 25) {
                        setMentionQuery(queryAfterAt);
                        setMentionStartIndex(lastAtIndex);
                      } else {
                        setMentionQuery(null);
                        setMentionStartIndex(null);
                      }
                    } else {
                      setMentionQuery(null);
                      setMentionStartIndex(null);
                    }
                  }}
                  placeholder={t.chat.composerPlaceholder.replace('#{channel}', currentChannel?.name || t.circle.generalChannelName)}
                  placeholderTextColor={colors.subtle}
                  style={[styles.composerInput, { color: colors.text }]}
                  multiline
                />

                {/* Action 3: Emoji / Sticker Button (Far right inside capsule) */}
                <TouchableOpacity
                  activeOpacity={0.7}
                  hitSlop={{ top: 8, bottom: 8, left: 6, right: 6 }}
                  onPress={() => {
                    setTargetReactMessageId(null);
                    setIsFullEmojiModalVisible(true);
                  }}
                  style={styles.capsuleIconBtn}
                  accessibilityLabel={t.emoji.title}
                >
                  <Smile size={19} color={colors.subtle} />
                </TouchableOpacity>
              </View>

              {/* Right Standalone Action Button: Mic (when empty) vs Send (when typing) vs Save (when editing) */}
              <TouchableOpacity
                activeOpacity={0.8}
                onPress={
                  (editingMessage || messageInput.trim() || selectedAttachment)
                    ? handleSendMessage
                    : () => void handleStartVoiceRecording()
                }
                disabled={Boolean(
                  editingMessage
                    ? isEditingSubmitting
                    : (messageInput.trim() || selectedAttachment) &&
                        (sendMessageMutation.isPending || isUploadingMedia),
                )}
                style={[
                  styles.standaloneActionBtn,
                  editingMessage
                    ? { backgroundColor: MOBILE_PALETTE.warning }
                    : (messageInput.trim() || selectedAttachment)
                    ? { backgroundColor: activeCircleBubbleTheme.sendBtnBg }
                    : {
                        backgroundColor: isGlass
                          ? (isDark ? 'rgba(24,24,28,0.92)' : 'rgba(255,255,255,0.94)')
                          : colors.surface,
                        borderColor: isGlass
                          ? (isDark ? 'rgba(255,255,255,0.18)' : 'rgba(0,0,0,0.10)')
                          : colors.hairline,
                        borderWidth: 1.2,
                      },
                ]}
                accessibilityLabel={
                  editingMessage
                    ? t.chat.saveEdit
                    : (messageInput.trim() || selectedAttachment)
                    ? t.chat.sendBtn
                    : t.chat.recordVoiceMessage
                }
              >
                {editingMessage ? (
                  isEditingSubmitting ? (
                    <ActivityIndicator size="small" color={MOBILE_PALETTE.token_131316} />
                  ) : (
                    <Check size={18} color={MOBILE_PALETTE.token_131316} />
                  )
                ) : (messageInput.trim() || selectedAttachment) ? (
                  sendMessageMutation.isPending || isUploadingMedia ? (
                    <ActivityIndicator size="small" color={activeCircleBubbleTheme.sendBtnText} />
                  ) : (
                    <Send size={18} color={activeCircleBubbleTheme.sendBtnText} />
                  )
                ) : (
                  <Mic size={20} color={colors.subtle} />
                )}
              </TouchableOpacity>
                </>
              )}
            </View>
          </View>
        </View>

      </View>

      {/* Modals for Chat */}

      <Modal
        visible={Boolean(activeActionMessage)}
        transparent
        animationType="fade"
        onRequestClose={() => {
          setActiveActionMessage(null);
          setActiveActionLayout(null);
          setConfirmRecallId(null);
        }}
      >
        <TouchableOpacity
          style={[
            styles.actionModalBackdrop,
            {
              backgroundColor: isDark ? 'rgba(0, 0, 0, 0.72)' : 'rgba(0, 0, 0, 0.45)',
              justifyContent: 'flex-start',
              paddingHorizontal: 16,
            },
          ]}
          activeOpacity={1}
          onPress={() => {
            setActiveActionMessage(null);
            setActiveActionLayout(null);
            setConfirmRecallId(null);
          }}
        >
          {Boolean(activeActionMessage) && (() => {
            const isSenderMe = Boolean(activeActionLayout?.isSenderMe);
            const clampedY = Math.max(70, Math.min(screenHeight - 420, (activeActionLayout?.pageY || 280) - 70));
            const rawContent = activeActionMessage.content || '';
            const previewText = rawContent.startsWith('[GROUP_POLL]:')
              ? t.chat.pollSharedLabel
              : rawContent.startsWith('[CALENDAR_EVENT]:')
              ? t.chat.calendarSharedLabel
              : rawContent.startsWith('[LOCATION_PIN]:')
              ? t.chat.locationSharedLabel
              : rawContent.startsWith('[LIVE_WHEEL]:')
              ? t.nav.luckyWheel
              : rawContent.includes('"callType"')
              ? t.nav.groupCall
              : rawContent;
            const focusedBg = isSenderMe
              ? activeCircleBubbleTheme.bg
              : activeCircleBubbleTheme.otherBg || colors.surface;
            const focusedBorder = isSenderMe
              ? activeCircleBubbleTheme.border || colors.hairline
              : activeCircleBubbleTheme.otherBorder || colors.hairline;
            const focusedTextColor = isSenderMe
              ? activeCircleBubbleTheme.text
              : activeCircleBubbleTheme.otherText || colors.text;

            return (
              <View
                style={{
                  position: 'absolute',
                  top: clampedY,
                  left: 16,
                  right: 16,
                  alignItems: isSenderMe ? 'flex-end' : 'flex-start',
                }}
              >
                {/* 1. Quick Emojis Bar (Above the message bubble) */}
                <View
                  onStartShouldSetResponder={() => true}
                  style={[
                    styles.actionEmojisPill,
                    {
                      backgroundColor: isDark ? colors.elevated : colors.canvas,
                      borderColor: colors.hairline,
                    },
                  ]}
                >
                  {PROMINENT_QUICK_EMOJIS.map((emoji) => (
                    <TouchableOpacity
                      key={emoji}
                      activeOpacity={0.7}
                      onPress={() => {
                        triggerSelectionHaptic();
                        handleReact(activeActionMessage.id, emoji);
                        setActiveActionMessage(null);
                        setActiveActionLayout(null);
                        setConfirmRecallId(null);
                      }}
                      style={styles.actionEmojiBtn}
                    >
                      <Emoji emoji={emoji} size={24} />
                    </TouchableOpacity>
                  ))}
                  <TouchableOpacity
                    activeOpacity={0.7}
                    onPress={() => {
                      triggerSelectionHaptic();
                      setTargetReactMessageId(activeActionMessage.id);
                      setActiveActionMessage(null);
                      setActiveActionLayout(null);
                      setConfirmRecallId(null);
                      setIsFullEmojiModalVisible(true);
                    }}
                    style={[styles.actionEmojiMoreBtn, { backgroundColor: colors.wash, borderColor: colors.hairline }]}
                    accessibilityLabel={t.emoji.addOtherEmoji}
                  >
                    <Smile size={18} color={colors.text} />
                  </TouchableOpacity>
                </View>

                {/* 2. Focused Message Bubble Preview */}
                <View
                  onStartShouldSetResponder={() => true}
                  style={[
                    styles.focusedBubbleContainer,
                    {
                      alignSelf: isSenderMe ? 'flex-end' : 'flex-start',
                      backgroundColor: focusedBg,
                      borderColor: focusedBorder,
                    },
                  ]}
                >
                  {Boolean(previewText) && (
                    <Text
                      style={{
                        fontSize: 15,
                        color: focusedTextColor,
                        lineHeight: 21,
                      }}
                    >
                      {previewText}
                    </Text>
                  )}
                  {Boolean(activeActionMessage.fileUrl) && (
                    isDocumentAttachment(activeActionMessage.fileUrl, activeActionMessage.fileName) ? (
                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: previewText ? 6 : 0 }}>
                        <FileText size={18} color={isSenderMe ? focusedTextColor : colors.sage} />
                        <Text numberOfLines={1} style={{ fontSize: 13, fontWeight: '600', color: focusedTextColor, maxWidth: 200 }}>
                          {activeActionMessage.fileName || t.chat.attachDocument}
                        </Text>
                      </View>
                    ) : (
                      <View style={{ marginTop: previewText ? 6 : 0 }}>
                        <RNImage
                          source={actionAttachment.url ? { uri: actionAttachment.url } : undefined}
                          style={{ width: 220, height: 160, borderRadius: 12 }}
                          resizeMode="cover"
                        />
                      </View>
                    )
                  )}
                </View>

                {/* 3. Contextual Action Menu (Below the message bubble) */}
                <View
                  onStartShouldSetResponder={() => true}
                  style={[
                    styles.contextActionMenuCard,
                    {
                      backgroundColor: isDark ? colors.elevated : colors.canvas,
                      borderColor: colors.hairline,
                      alignSelf: isSenderMe ? 'flex-end' : 'flex-start',
                    },
                  ]}
                >
                  {/* Location Pin Specific Actions */}
                  {Boolean(rawContent && rawContent.startsWith('[LOCATION_PIN]:')) && (() => {
                    let locData: any = null;
                    try {
                      locData = JSON.parse(rawContent.replace('[LOCATION_PIN]:', ''));
                    } catch {}
                    if (!locData) return null;
                    return (
                      <>
                        <TouchableOpacity
                          activeOpacity={0.7}
                          onPress={() => {
                            triggerSelectionHaptic();
                            const url = `https://www.google.com/maps/search/?api=1&query=${locData.lat},${locData.lng}`;
                            Linking.openURL(url).catch(() => showChatNotice(t.chat.openLinkError, 'error'));
                            setActiveActionMessage(null);
                            setActiveActionLayout(null);
                            setConfirmRecallId(null);
                          }}
                          style={styles.contextMenuItem}
                        >
                          <Navigation size={16} color={colors.text} />
                          <Text style={[styles.contextMenuItemText, { color: colors.text }]}>
                            {t.chat.openMapDirections}
                          </Text>
                        </TouchableOpacity>

                        <TouchableOpacity
                          activeOpacity={0.7}
                          onPress={async () => {
                            const coordStr = `${locData.lat.toFixed(5)}, ${locData.lng.toFixed(5)}`;
                            const ok = await copyTextSafe(coordStr);
                            triggerSendHaptic();
                            setActiveActionMessage(null);
                            setActiveActionLayout(null);
                            setConfirmRecallId(null);
                            showChatNotice(ok ? t.chat.copiedNotice : t.common.copyFailed, ok ? 'info' : 'error');
                          }}
                          style={styles.contextMenuItem}
                        >
                          <Copy size={16} color={colors.text} />
                          <Text style={[styles.contextMenuItemText, { color: colors.text }]}>
                            {t.chat.copyCoordinates}
                          </Text>
                        </TouchableOpacity>
                      </>
                    );
                  })()}

                  {/* Image Specific Actions */}
                  {!actionAttachment.privateAttachment && Boolean(activeActionMessage.fileUrl && !isDocumentAttachment(activeActionMessage.fileUrl, activeActionMessage.fileName)) && (
                    <TouchableOpacity
                      activeOpacity={0.7}
                      onPress={() => {
                        triggerSelectionHaptic();
                        const targetUrl = activeActionMessage.fileUrl;
                        setActiveActionMessage(null);
                        setActiveActionLayout(null);
                        setConfirmRecallId(null);
                        Share.share(Platform.OS === 'ios' ? { url: targetUrl } : { message: targetUrl }).catch(() => {});
                      }}
                      style={styles.contextMenuItem}
                    >
                      <Share2 size={16} color={colors.text} />
                      <Text style={[styles.contextMenuItemText, { color: colors.text }]}>
                        {t.chat.shareImage}
                      </Text>
                    </TouchableOpacity>
                  )}

                  {/* Copy Action */}
                  {Boolean(rawContent && !rawContent.startsWith('[') && !rawContent.includes('"callType"')) && (
                    <TouchableOpacity
                      activeOpacity={0.7}
                      onPress={async () => {
                        const ok = await copyTextSafe(rawContent);
                        triggerSendHaptic();
                        setActiveActionMessage(null);
                        setActiveActionLayout(null);
                        setConfirmRecallId(null);
                        showChatNotice(ok ? t.chat.copiedNotice : t.common.copyFailed, ok ? 'info' : 'error');
                      }}
                      style={styles.contextMenuItem}
                    >
                      <Copy size={16} color={colors.text} />
                      <Text style={[styles.contextMenuItemText, { color: colors.text }]}>
                        {t.chat.copyAction}
                      </Text>
                    </TouchableOpacity>
                  )}

                  {/* Reply Action */}
                  <TouchableOpacity
                    activeOpacity={0.7}
                    onPress={() => {
                      triggerSelectionHaptic();
                      setReplyingMessage(activeActionMessage);
                      setEditingMessage(null);
                      setActiveActionMessage(null);
                      setActiveActionLayout(null);
                      setConfirmRecallId(null);
                    }}
                    style={styles.contextMenuItem}
                  >
                    <View style={{ transform: [{ scaleX: -1 }] }}>
                      <Reply size={16} color={colors.text} />
                    </View>
                    <Text style={[styles.contextMenuItemText, { color: colors.text }]}>
                      {t.chat.replyAction}
                    </Text>
                  </TouchableOpacity>

                  {circleId && !activeActionMessage.deletedAt &&
                    activeActionMessage.memberId !== currentCircleMember?.id &&
                    activeActionMessage.sender?.userId !== user?.id && (
                      <TouchableOpacity accessibilityRole="button" style={styles.contextMenuItem} onPress={() => {
                        setReportMessageId(activeActionMessage.id);
                        setActiveActionMessage(null);
                        setActiveActionLayout(null);
                        setConfirmRecallId(null);
                      }}>
                        <Flag size={16} color={colors.text} />
                        <Text style={[styles.contextMenuItemText, { color: colors.text }]}>{t.moderation.report}</Text>
                      </TouchableOpacity>
                  )}
                  {/* Pin / Unpin Action */}
                  <TouchableOpacity
                    activeOpacity={0.7}
                    onPress={() => {
                      triggerSelectionHaptic();
                      handleTogglePin(activeActionMessage.id, Boolean(activeActionMessage.isPinned));
                      setActiveActionMessage(null);
                      setActiveActionLayout(null);
                      setConfirmRecallId(null);
                    }}
                    style={styles.contextMenuItem}
                  >
                    <Pin size={16} color={colors.text} />
                    <Text style={[styles.contextMenuItemText, { color: colors.text }]}>
                      {activeActionMessage.isPinned ? t.chat.unpinAction : t.chat.pinAction}
                    </Text>
                  </TouchableOpacity>

                  {/* Edit Action (Author only) */}
                  {Boolean(
                    (activeActionMessage.memberId === currentCircleMember?.id ||
                      activeActionMessage.sender?.userId === user?.id) &&
                      !activeActionMessage.deletedAt &&
                      activeActionMessage.content &&
                      !activeActionMessage.fileUrl &&
                      !activeActionMessage.content.startsWith('['),
                  ) && (
                    <TouchableOpacity
                      activeOpacity={0.7}
                      onPress={() => {
                        triggerSelectionHaptic();
                        const msgToEdit = activeActionMessage;
                        setActiveActionMessage(null);
                        setActiveActionLayout(null);
                        setConfirmRecallId(null);
                        setReplyingMessage(null);
                        setEditingMessage(msgToEdit);
                        setMessageInput(msgToEdit.content || '');
                      }}
                      style={styles.contextMenuItem}
                    >
                      <Pencil size={16} color={colors.text} />
                      <Text style={[styles.contextMenuItemText, { color: colors.text }]}>
                        {t.chat.editAction}
                      </Text>
                    </TouchableOpacity>
                  )}

                  {/* Unified Delete / Unsend Action (Opens selection modal) */}
                  <TouchableOpacity
                    activeOpacity={0.7}
                    onPress={() => {
                      triggerSelectionHaptic();
                      const msg = activeActionMessage;
                      setActiveActionMessage(null);
                      setActiveActionLayout(null);
                      setConfirmRecallId(null);
                      setTargetDeleteMessage(msg);
                      setIsDeleteModalOpen(true);
                    }}
                    style={[styles.contextMenuItem, { borderBottomWidth: 0 }]}
                  >
                    <Trash2 size={16} color={colors.danger} />
                    <Text style={[styles.contextMenuItemText, { color: colors.danger, fontWeight: '600' }]}>
                      {t.chat.deleteMessageAction}
                    </Text>
                  </TouchableOpacity>
                </View>
              </View>
            );
          })()}
        </TouchableOpacity>
      </Modal>
      {previewingImageUrl && (() => {
        const displayMain = (previewSwapped && previewParsed?.pipUrl) || previewParsed?.mainUrl || previewingImageUrl;
        const displayPip = previewSwapped ? previewParsed?.mainUrl : previewParsed?.pipUrl;
        const isVideo = isMomentVideoUrl(displayMain) || isMomentVideoUrl(previewFileName);
        const isFile = Boolean(previewFileName);
        const openFile = () => {
          setPreviewFileError(null);
          void Linking.openURL(previewingImageUrl).catch(() => setPreviewFileError(t.chat.fileLoadError));
        };
        return (
          <MobileMediaPreview
            key={previewingImageUrl}
            layout="contained"
            visible
            onClose={() => setPreviewingImageUrl(null)}
            source={isFile
              ? { kind: 'file', name: previewFileName!, uri: displayMain }
              : { kind: isVideo ? 'video' : 'image', uri: displayMain, square: Boolean(displayPip) }}
            actions={!isFile && (
              <>
                {displayPip && (
                  <TouchableOpacity
                    accessibilityRole="button"
                    accessibilityLabel={t.moments.swapPhotoTitle}
                    style={mobilePreviewActionStyle}
                    onPress={() => {
                      triggerSelectionHaptic();
                      setPreviewSwapped((swapped) => !swapped);
                    }}
                  >
                    <RefreshCw size={18} color={MOBILE_PALETTE.white} />
                  </TouchableOpacity>
                )}
                <TouchableOpacity
                  accessibilityRole="button"
                  accessibilityLabel={isVideo ? t.chat.fileDownload : t.chat.downloadImage}
                  style={mobilePreviewActionStyle}
                  onPress={() => isVideo ? openFile() : void handleDownloadImage(displayMain)}
                >
                  <Download size={19} color={MOBILE_PALETTE.white} />
                </TouchableOpacity>
              </>
            )}
            mediaOverlay={displayPip ? (size) => (
              <MomentFeedPipView
                pipUrl={displayPip}
                initialCornerIndex={previewCorner}
                momentSize={size}
                primaryColor={colors.primary}
                onSwap={() => setPreviewSwapped((swapped) => !swapped)}
                onCornerChange={setPreviewCorner}
              />
            ) : undefined}
          >
            {!isFile && previewFileError && <Text accessibilityRole="alert" style={{ color: colors.danger }}>{previewFileError}</Text>}
          </MobileMediaPreview>
        );
      })()}
      {/* Mobile Chat Header Dropdown Menu */}
      <Modal
        visible={isHeaderMenuOpen}
        transparent
        animationType="fade"
        onRequestClose={() => onHeaderMenuOpenChange(false)}
        onDismiss={() => {
          const open = pendingHeaderAction.current;
          pendingHeaderAction.current = null;
          open?.();
        }}
      >
        <View style={StyleSheet.absoluteFill}>
          <TouchableOpacity
            style={StyleSheet.absoluteFill}
            accessible={false}
            onPress={() => onHeaderMenuOpenChange(false)}
          />
          <View
            accessibilityViewIsModal
            style={{
              position: 'absolute',
              top: headerHeight,
              right: 16,
              width: 220,
              borderRadius: webUserRadius.surface,
              backgroundColor: colors.sheetBg,
              borderWidth: StyleSheet.hairlineWidth,
              borderColor: colors.hairline,
              padding: 6,
            }}
          >
            {onStartCall && (
              <>
                <TouchableOpacity
                  activeOpacity={0.75}
                  accessibilityRole="button"
                  onPress={() => openAfterHeaderMenu(() => onStartCall('audio'))}
                  style={styles.chatMenuItem}
                >
                  <Phone size={16} color={colors.subtle} />
                  <Text style={[styles.chatMenuLabel, { color: colors.text }]}>
                    {t.calls.startAudioCall}
                  </Text>
                </TouchableOpacity>
                <TouchableOpacity
                  activeOpacity={0.75}
                  accessibilityRole="button"
                  onPress={() => openAfterHeaderMenu(() => onStartCall('video'))}
                  style={styles.chatMenuItem}
                >
                  <Video size={16} color={colors.subtle} />
                  <Text style={[styles.chatMenuLabel, { color: colors.text }]}>
                    {t.calls.startVideoCall}
                  </Text>
                </TouchableOpacity>
              </>
            )}
            <TouchableOpacity
              activeOpacity={0.75}
              accessibilityRole="button"
              onPress={() => openAfterHeaderMenu(() => setIsSearchModalVisible(true))}
              style={styles.chatMenuItem}
            >
              <Search size={16} color={colors.subtle} />
              <Text style={[styles.chatMenuLabel, { color: colors.text }]}>
                {t.chat.searchInChannel}
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              activeOpacity={0.75}
              accessibilityRole="button"
              onPress={() => {
                triggerSelectionHaptic();
                openAfterHeaderMenu(() => setIsPinnedModalVisible(true));
              }}
              style={styles.chatMenuItem}
            >
              <Pin size={16} color={pinnedMessages.length > 0 ? colors.primary : colors.subtle} />
              <Text style={[styles.chatMenuLabel, { color: colors.text }]}>
                {t.chat.viewPinned}
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              activeOpacity={0.75}
              onPress={() => openAfterHeaderMenu(() => setIsClearChatModalOpen(true))}
              style={styles.chatMenuItem}
            >
              <Trash2 size={16} color={colors.danger} />
              <Text
                style={[styles.chatMenuLabel, { color: colors.danger }]}
              >
                {t.chat.clearChatAction}
              </Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      <PinnedMessagesModal
        visible={isPinnedModalVisible}
        onClose={() => setIsPinnedModalVisible(false)}
        pinnedMessages={pinnedMessages}
        onJumpToMessage={handleJumpToMessage}
        onTogglePin={handleTogglePin}
        colors={colors}
        t={t}
      />
      <SearchMessagesModal
        visible={isSearchModalVisible}
        onClose={() => setIsSearchModalVisible(false)}
        channelId={currentChannelId}
        onJumpToMessage={handleJumpToMessage}
        colors={colors}
        t={t}
      />
      {reportMessageId && circleId && <MobileReportDialog key={reportMessageId} target={{ kind: 'MESSAGE', circleId, targetId: reportMessageId }} onClose={() => setReportMessageId(undefined)} />}
      <MobileDeleteMessageModal
        visible={isDeleteModalOpen}
        onClose={() => {
          setIsDeleteModalOpen(false);
          setTargetDeleteMessage(null);
        }}
        canRecallForEveryone={Boolean(
          targetDeleteMessage &&
          (targetDeleteMessage.memberId === currentCircleMember?.id ||
            targetDeleteMessage.sender?.userId === user?.id) &&
          !targetDeleteMessage.deletedAt
        )}
        onDeleteForMe={() => targetDeleteMessage && handleDeleteForMe(targetDeleteMessage.id)}
        onRecallEveryone={() => targetDeleteMessage && handleRecallMessage(targetDeleteMessage.id)}
        colors={colors}
        t={t}
        isDark={isDark}
      />
      <MobileReactionListModal
        visible={isReactionListOpen}
        onClose={() => {
          setIsReactionListOpen(false);
          setTargetReactionMessage(null);
        }}
        reactions={targetReactionMessage?.reactions}
        reactionCounts={targetReactionMessage?.reactionCounts}
        colors={colors}
        t={t}
        isDark={isDark}
      />
      <MobileConfirmModal
        visible={isClearChatModalOpen}
        onClose={() => {
          if (!isClearingChat) setIsClearChatModalOpen(false);
        }}
        title={t.chat.clearChatModalTitle}
        description={t.chat.clearChatForMeDesc}
        confirmLabel={t.chat.clearChatAction}
        cancelLabel={t.chat.cancelBtn}
        variant="danger"
        isLoading={isClearingChat}
        onConfirm={async () => {
          setClearChatMode('FOR_ME');
          await handleConfirmClearChat('FOR_ME');
        }}
      >
        {clearChatError ? (
          <View style={{ paddingBottom: 12 }}>
            <Text style={{ fontSize: 12, color: colors.danger, fontWeight: '600' }}>
              {clearChatError}
            </Text>
          </View>
        ) : undefined}
      </MobileConfirmModal>
      <FullEmojiPickerModal
        visible={isFullEmojiModalVisible}
        onClose={() => setIsFullEmojiModalVisible(false)}
        onSelectEmoji={(emoji) => {
          if (targetReactMessageId) {
            handleReact(targetReactMessageId, emoji);
          } else {
            setMessageInput((prev) => prev + emoji);
          }
        }}
      />
      <MobileLiveWheelPickerModal
        visible={isLiveWheelPickerVisible}
        onClose={() => setIsLiveWheelPickerVisible(false)}
        circleId={circleId}
        channelId={currentChannelId}
      />
      <MobileLiveWheelOverlay circleId={circleId} />
      <MobileCreatePollModal
        visible={isCreatePollModalVisible}
        onClose={() => setIsCreatePollModalVisible(false)}
        circleId={circleId}
        onPollCreated={async (createdPoll) => {
          const payload = {
            pollId: createdPoll.id,
            question: createdPoll.question,
            options: (createdPoll.options || []).map((o: any) => o.optionText || o),
          };
          await sendMessageMutation.mutateAsync({
            content: `[GROUP_POLL]:${JSON.stringify(payload)}`,
            type: MessageType.TEXT,
          });
        }}
      />
      <MobileCreateEventModal
        visible={isCreateEventModalVisible}
        onClose={() => setIsCreateEventModalVisible(false)}
        circleId={circleId}
      />

    </KeyboardAvoidingView>
  );
};

const styles = StyleSheet.create({
  chatMenuItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    minHeight: 48,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  chatMenuLabel: {
    flexShrink: 1,
    fontSize: 13,
    fontWeight: '600',
  },
  container: {
    flex: 1,
  },
  loadingContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 12,
  },
  loadingText: {
    fontSize: 13,
    fontWeight: '500',
  },
  notFoundText: {
    fontSize: 16,
    fontWeight: '700',
  },
  backBtnPill: {
    paddingHorizontal: 20,
    paddingVertical: 10,
    borderRadius: 20,
  },
  backBtnText: {
    fontSize: 14,
    fontWeight: '700',
  },
  floatingCenterTabs: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  tabSliderTrack: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 6,
    paddingVertical: 4,
    borderRadius: 22,
    borderWidth: 1,
    overflow: 'hidden',
    shadowColor: '#000',
    shadowOpacity: 0.12,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 4 },
    elevation: 4,
  },
  tabSliderItem: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 16,
  },
  tabSliderItemActive: {
    opacity: 1,
    transform: [{ scale: 1.05 }],
  },
  tabSliderItemFaded: {
    opacity: 0.45,
    transform: [{ scale: 0.95 }],
  },
  floatingCircleAvatarBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOpacity: 0.15,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 2 },
    elevation: 3,
  },
  floatingCircleAvatarText: {
    fontSize: 12,
    fontWeight: '800',
  },
  floatingSubHeaderRow: {
    width: '100%',
    alignItems: 'center',
    justifyContent: 'center',
    paddingTop: 4,
    paddingBottom: 4,
  },
  historySegmentPill: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 3,
    borderRadius: 20,
    borderWidth: 1,
    gap: 4,
    shadowColor: '#000',
    shadowOpacity: 0.06,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 2 },
    elevation: 2,
  },
  historySegmentBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 16,
  },
  historySegmentBtnActive: {
    shadowColor: '#000',
    shadowOpacity: 0.12,
    shadowRadius: 4,
    shadowOffset: { width: 0, height: 1 },
    elevation: 2,
  },
  historySegmentText: {
    fontSize: 12,
    fontWeight: '700',
    letterSpacing: -0.2,
  },
  floatingTitlePill: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 14,
    paddingVertical: 5,
    borderRadius: 18,
    maxWidth: '75%',
    borderWidth: 1,
    shadowColor: '#000',
    shadowOpacity: 0.05,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 2 },
    elevation: 2,
  },
  floatingTitleText: {
    fontSize: 13,
    fontWeight: '700',
    letterSpacing: -0.2,
  },
  floatingPinnedBannerWrapper: {
    position: 'absolute',
    left: 16,
    right: 16,
    zIndex: 35,
  },
  pinnedBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 48,
    gap: 8,
    paddingHorizontal: 12,
    borderRadius: 24,
    borderWidth: StyleSheet.hairlineWidth,
  },
  momentsFilterDropdownOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    zIndex: 60,
    alignItems: 'center',
  },
  momentsFilterDropdownMenu: {
    position: 'absolute',
    width: 270,
    borderRadius: 18,
    borderWidth: 1,
    paddingVertical: 4,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.15,
    shadowRadius: 16,
    elevation: 8,
    overflow: 'hidden',
  },
  dropdownFilterItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  dropdownFilterAvatar: {
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  dropdownFilterAvatarText: {
    fontSize: 11,
    fontWeight: '700',
  },
  dropdownFilterTitle: {
    fontSize: 13,
    fontWeight: '600',
  },
  dropdownFilterSub: {
    fontSize: 11,
  },
  pinnedBannerText: {
    flex: 1,
    minWidth: 0,
    fontSize: 12,
    fontWeight: '500',
  },
  pinnedCountText: {
    fontSize: 11,
    fontWeight: '600',
  },
  callNotificationRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 2,
  },
  callSummaryCard: {
    minWidth: 220,
    maxWidth: 290,
    gap: 8,
    paddingVertical: 2,
    paddingHorizontal: 2,
  },
  callSummaryHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  callSummaryIconWrap: {
    width: 36,
    height: 36,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  callSummaryInfo: {
    flex: 1,
    minWidth: 0,
  },
  callSummaryActionWrap: {
    borderTopWidth: 1,
    paddingTop: 8,
    flexDirection: 'row',
    justifyContent: 'flex-end',
  },
  callSummaryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 10,
  },
  callSummaryBtnText: {
    fontSize: 12,
    fontWeight: '700',
  },
  callNotificationTitle: {
    fontSize: 13,
    fontWeight: '700',
  },
  callNotificationDuration: {
    fontSize: 11,
    fontWeight: '500',
    marginTop: 1,
  },
  pinnedBubblePill: {
    position: 'absolute',
    top: -6,
    right: -4,
    width: 18,
    height: 18,
    borderRadius: 9,
    alignItems: 'center',
    justifyContent: 'center',
  },
  toolsCard: {
    borderRadius: 20,
    borderWidth: 1,
    overflow: 'hidden',
  },
  toolRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderBottomWidth: StyleSheet.hairlineWidth,
    gap: 12,
  },
  segmentedBar: {
    flexDirection: 'row',
    borderBottomWidth: 1,
    height: 48,
  },
  segmentItem: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    borderBottomWidth: 2,
    borderBottomColor: 'transparent',
  },
  activeSegmentItem: {},
  chatContainer: {
    flex: 1,
  },
  messagesList: {
    flex: 1,
    paddingHorizontal: 16,
  },
  messagesScrollContent: {
    gap: 10,
    paddingVertical: 14,
  },
  emptyChatBox: {
    padding: 24,
    borderRadius: 20,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
    marginHorizontal: 8,
    marginVertical: 24,
  },
  emptyChatTitle: {
    fontSize: 15,
    fontWeight: '700',
    marginBottom: 6,
    textAlign: 'center',
    letterSpacing: -0.2,
  },
  emptyChatText: {
    fontSize: 12,
    lineHeight: 18,
    textAlign: 'center',
    paddingHorizontal: 12,
  },
  sayHelloBtn: {
    marginTop: 16,
    paddingHorizontal: 18,
    paddingVertical: 8,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sayHelloText: {
    fontSize: 12,
    fontWeight: '600',
  },
  clusterContainerMe: {
    alignItems: 'flex-end',
    alignSelf: 'flex-end',
    maxWidth: '82%',
    gap: 2,
    marginVertical: 3,
  },
  clusterContainerOther: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    alignSelf: 'flex-start',
    maxWidth: '85%',
    gap: 8,
    marginVertical: 3,
  },
  senderAvatarBottom: {
    width: 32,
    height: 32,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 2,
    overflow: 'hidden',
  },
  senderAvatarImg: {
    width: 32,
    height: 32,
    borderRadius: 12,
  },
  senderAvatarText: {
    fontSize: 11.5,
    fontWeight: '700',
    textTransform: 'uppercase',
  },
  senderHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    marginBottom: 3,
    marginLeft: 2,
    flexWrap: 'wrap',
  },
  senderName: {
    fontSize: 12,
    fontWeight: '700',
  },
  roleBadgeOwner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    paddingHorizontal: 6,
    paddingVertical: 1,
    borderRadius: 10,
  },
  roleBadgeOwnerText: {
    fontSize: 9,
    fontWeight: '700',
  },
  roleBadgeAdmin: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    paddingHorizontal: 6,
    paddingVertical: 1,
    borderRadius: 10,
    borderWidth: 1,
  },
  roleBadgeAdminText: {
    fontSize: 9,
    fontWeight: '700',
  },
  clusterMessagesCol: {
    flex: 1,
    gap: 2,
  },
  messageBubble: {
    position: 'relative',
    paddingHorizontal: 14,
    paddingVertical: 9,
    gap: 4,
    maxWidth: '100%',
  },
  singleBubbleMe: {
    borderRadius: 20,
    borderBottomRightRadius: 6,
  },
  firstBubbleMe: {
    borderRadius: 20,
    borderBottomRightRadius: 6,
  },
  middleBubbleMe: {
    borderRadius: 20,
    borderTopRightRadius: 6,
    borderBottomRightRadius: 6,
  },
  lastBubbleMe: {
    borderRadius: 20,
    borderTopRightRadius: 6,
    borderBottomRightRadius: 6,
  },
  singleBubbleOther: {
    borderRadius: 20,
    borderBottomLeftRadius: 6,
    borderWidth: 1,
  },
  firstBubbleOther: {
    borderRadius: 20,
    borderBottomLeftRadius: 6,
    borderWidth: 1,
  },
  middleBubbleOther: {
    borderRadius: 20,
    borderTopLeftRadius: 6,
    borderBottomLeftRadius: 6,
    borderWidth: 1,
  },
  lastBubbleOther: {
    borderRadius: 20,
    borderTopLeftRadius: 6,
    borderBottomLeftRadius: 6,
    borderWidth: 1,
  },
  messageText: {
    fontSize: 14.5,
    lineHeight: 20.5,
    fontWeight: '400',
    letterSpacing: -0.1,
  },
  timestampText: {
    fontSize: 10,
    opacity: 0.65,
  },
  timestampTopText: {
    fontSize: 10,
    fontFamily: Platform.OS === 'ios' ? 'Menlo' : 'monospace',
    opacity: 0.65,
  },
  seenByTextBelow: {
    fontSize: 10,
    opacity: 0.75,
    maxWidth: 240,
  },
  miniReaderAvatar: {
    width: 16,
    height: 16,
    borderRadius: 8,
    borderWidth: 1.5,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  miniReaderAvatarImg: {
    width: '100%',
    height: '100%',
  },
  miniReaderAvatarText: {
    fontSize: 8,
    fontWeight: '700',
  },
  swipeContainer: {
    position: 'relative',
    width: '100%',
    justifyContent: 'center',
  },
  swipeReplyIconBox: {
    position: 'absolute',
    left: 4,
    top: 0,
    bottom: 0,
    justifyContent: 'center',
    alignItems: 'center',
    width: 28,
    zIndex: 1,
  },
  replyQuoteBox: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 8,
    paddingVertical: 3.5,
    borderRadius: 10,
    marginBottom: 4,
    maxWidth: '100%',
    gap: 4,
  },
  replyQuoteAuthor: {
    fontSize: 11.5,
    fontWeight: '600',
    flexShrink: 0,
  },
  replyQuoteText: {
    fontSize: 11.5,
    fontWeight: '400',
    flexShrink: 1,
    opacity: 0.88,
  },
  reactionsBadgePill: {
    position: 'absolute',
    bottom: -8,
    right: 6,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 12,
    borderWidth: 1,
    zIndex: 10,
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 2,
  },
  actionEmojiMoreBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
  },
  reactionEmojiText: {
    fontSize: 11,
    lineHeight: 13,
  },
  composerFloatingContainer: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    zIndex: 40,
    paddingHorizontal: 14,
    paddingTop: 6,
    gap: 6,
  },
  replyPreviewBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 16,
    borderWidth: 1,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 4,
    elevation: 2,
  },
  replyPreviewLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flex: 1,
    minWidth: 0,
  },
  replyPreviewAuthor: {
    fontSize: 11,
    fontWeight: '700',
  },
  replyPreviewContent: {
    fontSize: 11,
  },
  cancelReplyBtn: {
    width: 22,
    height: 22,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
    marginLeft: 8,
  },
  mentionContainer: {
    marginBottom: 4,
    borderRadius: 16,
    borderWidth: 1,
    overflow: 'hidden',
    paddingVertical: 5,
    paddingHorizontal: 8,
  },
  mentionScrollContent: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  mentionPill: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
    borderWidth: 1,
  },
  mentionPillText: {
    fontSize: 12,
    fontWeight: '600',
  },
  composerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    width: '100%',
  },
  composerInputCapsule: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 26,
    borderWidth: 1.2,
    paddingLeft: 8,
    paddingRight: 10,
    paddingVertical: 3,
    minHeight: 48,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 5,
    elevation: 2,
    gap: 6,
  },
  plusOutlineCircle: {
    width: 24,
    height: 24,
    borderRadius: 12,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  capsuleIconBtn: {
    width: 28,
    height: 28,
    alignItems: 'center',
    justifyContent: 'center',
  },
  standaloneActionBtn: {
    width: 48,
    height: 48,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06,
    shadowRadius: 5,
    elevation: 2,
  },
  composerBar: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 25,
    borderWidth: 1.2,
    paddingLeft: 14,
    paddingRight: 5,
    paddingVertical: 3,
    minHeight: 46,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06,
    shadowRadius: 6,
    elevation: 3,
    gap: 8,
  },
  composerInput: {
    flex: 1,
    maxHeight: 90,
    paddingVertical: 6,
    paddingRight: 4,
    fontSize: 14,
  },
  sendBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  toolsContainer: {
    padding: 16,
    gap: 12,
    paddingBottom: 40,
  },
  toolCard: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 16,
    borderRadius: 20,
    borderWidth: 1,
    gap: 14,
  },
  toolIcon: {
    width: 50,
    height: 50,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  toolInfo: {
    flex: 1,
    gap: 2,
  },
  toolTitle: {
    fontSize: 15,
    fontWeight: '700',
  },
  toolDesc: {
    fontSize: 12,
  },
  actionModalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.3)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
  },
  actionEmojisPill: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 24,
    borderWidth: 1,
    gap: 4,
    marginBottom: 8,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.2,
    shadowRadius: 10,
    elevation: 8,
  },
  focusedBubbleContainer: {
    maxWidth: '82%',
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 18,
    borderWidth: 1,
    marginBottom: 8,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.25,
    shadowRadius: 12,
    elevation: 10,
  },
  contextActionMenuCard: {
    width: 220,
    borderRadius: 18,
    borderWidth: 1,
    overflow: 'hidden',
    paddingVertical: 4,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.25,
    shadowRadius: 16,
    elevation: 12,
  },
  contextMenuItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingVertical: 10,
    gap: 10,
  },
  contextMenuItemText: {
    fontSize: 14,
    fontWeight: '500',
  },
  actionMenuCard: {
    width: '100%',
    maxWidth: 320,
    borderRadius: 20,
    borderWidth: 1,
    overflow: 'hidden',
    padding: 14,
    gap: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.25,
    shadowRadius: 18,
    elevation: 10,
  },
  actionEmojisRow: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    alignItems: 'center',
  },
  actionEmojiBtn: {
    padding: 6,
    borderRadius: 16,
  },
  actionEmojiText: {
    fontSize: 24,
  },
  actionDivider: {
    height: 1,
    width: '100%',
  },
  actionButtonsRow: {
    flexDirection: 'row',
    gap: 10,
  },
  actionBtnItem: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    height: 40,
    borderRadius: 14,
  },
  actionBtnItemText: {
    fontSize: 13,
    fontWeight: '600',
  },
  bubbleImageWrapper: {
    borderRadius: 18,
    overflow: 'hidden',
    marginBottom: 4,
    width: 220,
    height: 160,
  },
  bubbleImageContent: {
    width: '100%',
    height: '100%',
    borderRadius: 18,
  },
  bubbleVideoPlayOverlay: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(0,0,0,0.18)',
  },
  bubbleVideoPlayBadge: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(0,0,0,0.58)',
    paddingLeft: 2,
  },
  momentCardContainer: {
    width: 230,
    borderRadius: 18,
    borderWidth: 1,
    overflow: 'hidden',
    marginBottom: 6,
    padding: 8,
    gap: 6,
  },
  momentCardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  momentCardAuthorRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    flex: 1,
  },
  momentCardAvatar: {
    width: 26,
    height: 26,
    borderRadius: 13,
  },
  momentCardAvatarPlaceholder: {
    width: 26,
    height: 26,
    borderRadius: 13,
    alignItems: 'center',
    justifyContent: 'center',
  },
  momentCardAvatarText: {
    color: MOBILE_PALETTE.white,
    fontSize: 10,
    fontWeight: '800',
  },
  momentCardAuthorName: {
    color: MOBILE_PALETTE.white,
    fontSize: 12,
    fontWeight: '700',
  },
  momentBadgePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    paddingHorizontal: 5,
    paddingVertical: 1,
    borderRadius: 8,
  },
  momentBadgeText: {
    color: MOBILE_PALETTE.white,
    fontSize: 8.5,
    fontWeight: '800',
    letterSpacing: 0.2,
  },
  momentCardTimeText: {
    color: 'rgba(255, 255, 255, 0.65)',
    fontSize: 9.5,
    fontWeight: '500',
  },
  momentCardPhotoFrame: {
    width: 220,
    height: 220,
    borderRadius: 18,
    overflow: 'hidden',
    position: 'relative',
    backgroundColor: 'transparent',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 0,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.15)',
  },
  momentCardTopOverlay: {
    position: 'absolute',
    top: 8,
    right: 8,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: 'rgba(0, 0, 0, 0.55)',
    paddingHorizontal: 7,
    paddingVertical: 3.5,
    borderRadius: 12,
    zIndex: 5,
  },
  momentCardOverlayAvatar: {
    width: 22,
    height: 22,
    borderRadius: 11,
  },
  momentCardOverlayAvatarPlaceholder: {
    width: 22,
    height: 22,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
  },
  momentCardOverlayAvatarText: {
    fontSize: 9,
    fontWeight: '800',
  },
  momentCardOverlayAuthorName: {
    color: MOBILE_PALETTE.white,
    fontSize: 11,
    fontWeight: '700',
  },
  momentCardOverlayTimeText: {
    color: 'rgba(255, 255, 255, 0.75)',
    fontSize: 8.5,
    fontWeight: '500',
  },
  momentCardPhotoMain: {
    width: '100%',
    height: '100%',
    borderRadius: 18,
  },
  momentCardPhotoEmpty: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  momentCardPipBox: {
    position: 'absolute',
    width: 60,
    height: 60,
    borderRadius: 14,
    borderWidth: 2,
    overflow: 'hidden',
    backgroundColor: 'transparent',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.35,
    shadowRadius: 5,
    elevation: 4,
    zIndex: 5,
  },
  momentCardPipImage: {
    width: '100%',
    height: '100%',
    borderRadius: 12,
  },
  momentCardCaptionContainer: {
    position: 'absolute',
    bottom: 6,
    left: 8,
    right: 8,
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 15,
    elevation: 8,
  },
  momentCardCaptionPill: {
    maxWidth: '90%',
    alignSelf: 'center',
    backgroundColor: 'rgba(0, 0, 0, 0.65)',
    borderRadius: 10,
    paddingHorizontal: 8,
    paddingVertical: 4,
    alignItems: 'center',
    justifyContent: 'center',
  },
  momentCardCaptionText: {
    color: MOBILE_PALETTE.white,
    fontSize: 11,
    fontWeight: '600',
    textAlign: 'center',
  },
  timestampRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  statusBox: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  sendingRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  sendingStatusText: {
    fontSize: 10,
    fontWeight: '500',
  },
  retryBtnRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
  },
  retryBtnText: {
    fontSize: 10,
    fontWeight: '600',
  },
  reconnectBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 5,
    paddingHorizontal: 12,
    borderBottomWidth: 1,
  },
  reconnectText: {
    fontSize: 11,
    fontWeight: '500',
  },
  typingBar: {
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: 14,
    borderWidth: 1,
    alignSelf: 'flex-start',
  },
  typingText: {
    fontSize: 11.5,
    fontStyle: 'italic',
  },
  attachmentPreviewBar: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 8,
    borderRadius: 16,
    borderWidth: 1,
  },
  mediaPreviewCard: {
    width: 72,
    height: 72,
    borderRadius: 14,
    borderWidth: 1,
    overflow: 'hidden',
    position: 'relative',
    alignSelf: 'flex-start',
  },
  mediaPreviewRemoveBtn: {
    position: 'absolute',
    top: 4,
    right: 4,
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: 'rgba(0,0,0,0.6)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  attachmentImgBox: {
    width: 44,
    height: 44,
    borderRadius: 8,
    overflow: 'hidden',
    position: 'relative',
  },
  attachmentThumb: {
    width: '100%',
    height: '100%',
  },
  uploadingOverlay: {
    ...StyleSheet.absoluteFill,
    alignItems: 'center',
    justifyContent: 'center',
    opacity: 0.8,
  },
  attachmentTitle: {
    fontSize: 12,
    fontWeight: '600',
  },
  attachmentSub: {
    fontSize: 11,
  },
  removeAttachmentBtn: {
    width: 26,
    height: 26,
    borderRadius: 13,
    alignItems: 'center',
    justifyContent: 'center',
  },
  imagePickBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
  },
  loadEarlierContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 10,
  },
  loadEarlierBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 6,
    borderRadius: 20,
    borderWidth: 1,
  },
  loadEarlierText: {
    fontSize: 12,
    fontWeight: '600',
  },
  dateSeparatorRow: {
    position: 'relative',
    alignItems: 'center',
    justifyContent: 'center',
    marginVertical: 12,
  },
  dateSeparatorLine: {
    position: 'absolute',
    left: 12,
    right: 12,
    height: 1,
  },
  dateSeparatorPill: {
    paddingHorizontal: 12,
    paddingVertical: 3,
    borderRadius: 12,
    borderWidth: 1,
  },
  dateSeparatorText: {
    fontSize: 11,
    fontWeight: '600',
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.45)',
    justifyContent: 'flex-end',
  },
  switcherSheet: {
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    borderWidth: 1,
    overflow: 'hidden',
    paddingTop: 12,
    paddingBottom: Platform.OS === 'ios' ? 36 : 24,
    paddingHorizontal: 16,
    maxHeight: '80%',
  },
  sheetHandle: {
    width: 36,
    height: 4,
    borderRadius: 2,
    alignSelf: 'center',
    marginBottom: 8,
  },
  switcherHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  switcherTitle: {
    fontSize: 17,
    fontWeight: '800',
    letterSpacing: -0.3,
  },
  closeBtn: {
    width: 30,
    height: 30,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
  },
  circleSwitcherItem: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 12,
    borderRadius: 18,
    borderWidth: 1,
    marginBottom: 8,
    gap: 12,
  },
  switcherAvatar: {
    width: 38,
    height: 38,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
  },
  switcherAvatarText: {
    fontSize: 13,
    fontWeight: '800',
  },
  switcherCircleName: {
    fontSize: 14,
    fontWeight: '700',
  },
  switcherCircleHandle: {
    fontSize: 11,
    marginTop: 1,
  },
  checkDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
  },
  switcherActions: {
    gap: 8,
    marginTop: 8,
  },
  switcherActionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    height: 46,
    borderRadius: 23,
    gap: 8,
  },
  switcherActionBtnText: {
    fontSize: 13,
    fontWeight: '700',
  },
  switcherActionBtnSecondary: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    height: 46,
    borderRadius: 23,
    borderWidth: 1,
    gap: 8,
  },
  switcherActionBtnSecondaryText: {
    fontSize: 13,
    fontWeight: '600',
  },
  incomingCallOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.7)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
  },
  incomingCallCard: {
    width: '100%',
    maxWidth: 340,
    borderRadius: 28,
    borderWidth: 1,
    padding: 24,
    alignItems: 'center',
  },
  incomingCallIconWrapper: {
    position: 'relative',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 16,
  },
  incomingCallPulseRing: {
    position: 'absolute',
    width: 76,
    height: 76,
    borderRadius: 38,
    opacity: 0.25,
  },
  incomingCallIconCircle: {
    width: 60,
    height: 60,
    borderRadius: 30,
    alignItems: 'center',
    justifyContent: 'center',
  },
  incomingCallBadge: {
    fontSize: 10,
    fontWeight: '800',
    color: 'rgba(255,255,255,0.7)',
    letterSpacing: 0.5,
    marginBottom: 4,
  },
  incomingCallerName: {
    fontSize: 18,
    fontWeight: '700',
    color: MOBILE_PALETTE.white,
    marginBottom: 2,
  },
  incomingCallGroup: {
    fontSize: 12,
    color: 'rgba(255,255,255,0.6)',
    marginBottom: 24,
  },
  incomingCallActionsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 36,
  },
  callActionBtnWrapper: {
    alignItems: 'center',
    gap: 6,
  },
  callActionCircle: {
    width: 54,
    height: 54,
    borderRadius: 27,
    borderWidth: 1,
    borderColor: 'transparent',
    alignItems: 'center',
    justifyContent: 'center',
  },
  callActionLabel: {
    fontSize: 11,
  },
});
