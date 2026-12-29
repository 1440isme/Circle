'use client';

import NextImage from 'next/image';
import React, { useState, useEffect } from 'react';
import dynamic from 'next/dynamic';
import { Avatar } from '../ui/Avatar';
import {
  Flag,
  Pin,
  Reply,
  FileText,
  Download,
  Clock,
  Check,
  Video,
  Phone,
  PhoneCall,
  Smile,
  Calendar,
  MapPin,
  Pencil,
  Trash2,
  Ban,
  MoreVertical,
  Copy,
  XCircle,
  Navigation,
  Maximize2,
  Share2,
  BarChart2,
  FileSpreadsheet,
  Camera,
  Image as ImageIcon,
  Globe,
  ExternalLink,
  Loader2,
} from 'lucide-react';
import { useQuery } from '@tanstack/react-query';
import { apiRequest } from '../../lib/api';
import { downloadFileToDevice } from '../ui/MediaPreviewModal';
const MediaPreviewModal = dynamic(
  () => import('../ui/MediaPreviewModal').then((m) => m.MediaPreviewModal),
  { ssr: false, loading: () => null },
);
import { MessageEntity, MessageType, CalendarEventMessagePayload } from '@circle/types';
import { CalendarEventChatEmbed } from './CalendarEventChatEmbed';
import { LiveWheelChatEmbed } from './LiveWheelChatEmbed';
import { PROMINENT_QUICK_EMOJIS, isSpecialSystemMessage, isHiddenChatEmbedMessage, getRichReplyPreviewData, AS_FILE_FRAGMENT, stripEdgeChars } from '@circle/shared';
import { useCircleAttachment } from '../../hooks/use-circle-attachment';
import { useLanguageStore } from '../../stores/language.store';
import { useCircleStore } from '../../stores/circle.store';
import {
  MomentCardChatEmbed,
  parseMomentReplyMetadata,
} from './MomentCardChatEmbed';
import { Emoji } from '../ui/Emoji';
import { ChatPollCard } from './ChatPollCard';
import { ChatLocationCard } from './ChatLocationCard';
import { ChatPlanningCard, PlanningSheetMessagePayload } from './ChatPlanningCard';

const FullEmojiPickerModal = dynamic(
  () => import('../ui/FullEmojiPickerModal').then((m) => m.FullEmojiPickerModal),
  { ssr: false, loading: () => null },
);
const ReportDialog = dynamic(
  () => import('../moderation/ReportDialog').then((m) => m.ReportDialog),
  { ssr: false, loading: () => null },
);
const DeleteMessageModal = dynamic(
  () => import('./DeleteMessageModal').then((m) => m.DeleteMessageModal),
  { ssr: false, loading: () => null },
);
const ReactionListModal = dynamic(
  () => import('./ReactionListModal').then((m) => m.ReactionListModal),
  { ssr: false, loading: () => null },
);
import { VoiceMessagePlayer } from './VoiceMessagePlayer';
import { getOptimizedMediaUrl } from './media-url';

interface MessageBubbleProps {
  message: MessageEntity;
  resolvedReplyTarget?: MessageEntity | null;
  currentUserId?: string;
  isFirstInCluster?: boolean;
  isLastInCluster?: boolean;
  isSingleInCluster?: boolean;
  isLatestSentByMe?: boolean;
  isLatestMessage?: boolean;
  isHighlighted?: boolean;
  onReply: (message: MessageEntity) => void;
  onReact: (messageId: string, emoji: string) => void;
  onTogglePin: (messageId: string, isPinned: boolean) => void;
  onEdit?: (message: MessageEntity) => void;
  onRecall?: (messageId: string) => void;
  onDeleteForMe?: (messageId: string) => void;
  onRetry?: (message: MessageEntity) => void;
  onJumpToMessage?: (messageId: string) => void;
  onStartCall?: (callType: 'AUDIO' | 'VIDEO') => void;
}

const MessageBubbleInner: React.FC<MessageBubbleProps> = ({
  message,
  resolvedReplyTarget,
  currentUserId,
  isFirstInCluster = true,
  isLastInCluster = true,
  isSingleInCluster = true,
  isLatestSentByMe = false,
  isLatestMessage = false,
  isHighlighted = false,
  onReply,
  onReact,
  onTogglePin,
  onEdit,
  onRecall,
  onDeleteForMe,
  onRetry,
  onJumpToMessage,
  onStartCall,
}) => {
  const t = useLanguageStore((s) => s.t);
  const locale = useLanguageStore((s) => s.locale);
  const activeCircleId = useCircleStore((s) => s.activeCircleId);
  const activeCircleRole = useCircleStore((s) => s.activeCircle?.role);
  const isCircleAdmin = activeCircleRole === 'OWNER' || activeCircleRole === 'ADMIN';
  const attachment = useCircleAttachment(message.fileUrl, currentUserId, activeCircleId ?? undefined);
  const [showTimestamp, setShowTimestamp] = useState(false);
  const [previewMedia, setPreviewMedia] = useState<{
    url: string;
    fileName?: string | null;
    fileSize?: number | null;
  } | null>(null);
  const [isDownloadingFile, setIsDownloadingFile] = useState(false);
  const [downloadPercent, setDownloadPercent] = useState<number | null>(null);
  const [isFullEmojiOpen, setIsFullEmojiOpen] = useState(false);
  const [reportOpen, setReportOpen] = useState(false);
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);
  const [isReactionListOpen, setIsReactionListOpen] = useState(false);
  const [menuPlacement, setMenuPlacement] = useState<'top' | 'bottom'>('top');
  const menuButtonRef = React.useRef<HTMLButtonElement | null>(null);
  const menuContainerRef = React.useRef<HTMLDivElement | null>(null);
  const [isCopied, setIsCopied] = useState(false);
  const [showOriginal, setShowOriginal] = useState(false);

  const isSpecialSystem = isSpecialSystemMessage(message) || Boolean(message.content?.startsWith('[CALL_SUMMARY]:'));

  useEffect(() => {
    if (!isMenuOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setIsMenuOpen(false);
      }
    };
    const handleMouseDown = (e: MouseEvent) => {
      if (menuContainerRef.current && !menuContainerRef.current.contains(e.target as Node)) {
        setIsMenuOpen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    document.addEventListener('mousedown', handleMouseDown);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      document.removeEventListener('mousedown', handleMouseDown);
    };
  }, [isMenuOpen]);

  const handleCopyMessage = () => {
    if (message.content) {
      void navigator.clipboard.writeText(message.content);
      setIsCopied(true);
      setTimeout(() => setIsCopied(false), 2000);
      setIsMenuOpen(false);
    }
  };

  const momentMeta = parseMomentReplyMetadata(message.fileName);
  const isMomentReply = Boolean(
    momentMeta || (message.fileUrl && message.fileUrl.includes('#pip=')),
  );

  const replyTargetId =
    typeof message.replyTo === 'string'
      ? message.replyTo
      : (message.replyTo?.id || message.replyToId);
  const replyTarget =
    (typeof message.replyTo === 'object' &&
    message.replyTo !== null &&
    (message.replyTo.content || (message.replyTo as any).text || (message.replyTo as any).fileUrl)
      ? message.replyTo
      : null) ||
    resolvedReplyTarget ||
    null;

  const replyAttachment = useCircleAttachment(getRichReplyPreviewData(replyTarget, t).thumbnailUrl, currentUserId, activeCircleId ?? undefined);
  const hasValidReply = Boolean(
    replyTarget &&
      (replyTarget.content ||
        (replyTarget as any).text ||
        (replyTarget as any).message ||
        (replyTarget as any).fileName ||
        (replyTarget as any).fileUrl),
  );

  const senderUserId = message.sender?.user?.id || message.sender?.userId;
  const isSenderMe = Boolean(
    currentUserId &&
      (senderUserId === currentUserId ||
        message.memberId === currentUserId ||
        message.sender?.user?.id === currentUserId),
  );

  // Format sent time (e.g., 14:30)
  const sentTime = new Date(message.sentAt).toLocaleTimeString(
    locale === 'vi' ? 'vi-VN' : 'en-US',
    {
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    },
  );

  // Format file size
  const formatFileSize = (bytes?: number | null) => {
    if (!bytes) return '';
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  };

  const fileUrlStr = message.fileUrl || '';
  const [attachmentActionError, setAttachmentActionError] = useState(false);
  const handleOpenPreview = async () => {
    try {
      const url = await attachment.resolve();
      if (!url) throw new Error(t.chat.fileLoadError);
      setPreviewMedia({
        url,
        fileName: message.fileName,
        fileSize: message.fileSize,
      });
      setAttachmentActionError(false);
    } catch {
      setAttachmentActionError(true);
    }
  };
  const handleDirectDownload = async (e?: React.MouseEvent) => {
    e?.stopPropagation();
    if (isDownloadingFile) return;
    setIsDownloadingFile(true);
    setDownloadPercent(0);
    try {
      const url = await attachment.resolve();
      if (!url) throw new Error(t.chat.fileLoadError);
      await downloadFileToDevice(
        url,
        message.fileName || (isImageAttachment ? 'circle-photo.jpg' : 'download'),
        (pct) => setDownloadPercent(pct),
      );
      setAttachmentActionError(false);
    } catch {
      setAttachmentActionError(true);
    } finally {
      setIsDownloadingFile(false);
      setDownloadPercent(null);
    }
  };
  const isForcedFile = fileUrlStr.includes(AS_FILE_FRAGMENT);
  const cleanFileUrl = fileUrlStr.split('#')[0].split('?')[0];
  const isImageAttachment =
    !isForcedFile &&
    message.type === MessageType.FILE &&
    Boolean(message.fileUrl) &&
    (isMomentReply ||
      fileUrlStr.startsWith('data:image/') ||
      /\.(jpeg|jpg|gif|png|webp|svg|avif|heic|heif)$/i.test(cleanFileUrl) ||
      fileUrlStr.includes('#pip='));
  const isVideoAttachment =
    !isForcedFile &&
    !isMomentReply &&
    message.type === MessageType.FILE &&
    Boolean(message.fileUrl) &&
    /\.(mp4|webm|mov|m4v)$/i.test(cleanFileUrl);

  // Determine corner radius styles for smart stacking
  const getBubbleRadius = () => {
    if (isSingleInCluster) {
      return isSenderMe ? 'rounded-2xl rounded-br-xs' : 'rounded-2xl rounded-bl-xs';
    }
    if (isSenderMe) {
      if (isFirstInCluster) return 'rounded-2xl rounded-br-md';
      if (isLastInCluster) return 'rounded-2xl rounded-tr-md rounded-br-xs';
      return 'rounded-2xl rounded-r-md';
    } else {
      if (isFirstInCluster) return 'rounded-2xl rounded-bl-md';
      if (isLastInCluster) return 'rounded-2xl rounded-tl-md rounded-bl-xs';
      return 'rounded-2xl rounded-l-md';
    }
  };

  const isCalendarEvent = Boolean(message.content?.startsWith('[CALENDAR_EVENT]:'));
  let calendarEventData: CalendarEventMessagePayload | null = null;
  if (isCalendarEvent) {
    try {
      calendarEventData = JSON.parse(message.content!.replace('[CALENDAR_EVENT]:', ''));
    } catch {
      // Malformed content is ignored and the fallback is shown.
    }
  }

  const isGroupPoll = Boolean(message.content?.startsWith('[GROUP_POLL]:'));
  let groupPollData: { pollId: string; question: string; options: string[] } | null = null;
  if (isGroupPoll) {
    try {
      groupPollData = JSON.parse(message.content!.replace('[GROUP_POLL]:', ''));
    } catch {
      // Malformed content is ignored and the fallback is shown.
    }
  }

  const isPlanningSheet = Boolean(message.content?.startsWith('[PLANNING_SHEET]:'));
  let planningSheetData: PlanningSheetMessagePayload | null = null;
  if (isPlanningSheet) {
    try {
      planningSheetData = JSON.parse(message.content!.replace('[PLANNING_SHEET]:', ''));
    } catch {
      // Malformed content is ignored and the fallback is shown.
    }
  }

  const isLocationPin = Boolean(message.content?.startsWith('[LOCATION_PIN]:'));
  let locationPinData: { lat: number; lng: number; title?: string; address?: string } | null = null;
  if (isLocationPin) {
    try {
      locationPinData = JSON.parse(message.content!.replace('[LOCATION_PIN]:', ''));
    } catch {
      // Malformed content is ignored and the fallback is shown.
    }
  }

  const isVoiceMessage = Boolean(
    message.type === MessageType.VOICE && Boolean(message.fileUrl),
  );
  const isImageMessage = Boolean(isImageAttachment || isVideoAttachment || isMomentReply);
  const isFileMessage = Boolean(
    message.type === MessageType.FILE && !isImageAttachment && !isVideoAttachment && !isMomentReply && message.fileUrl,
  );
  const isCallSummary = message.content?.startsWith('[CALL_SUMMARY]:');
  let callSummaryData: {
    callType: 'AUDIO' | 'VIDEO';
    durationSeconds: number;
    startedAt: string;
    endedAt: string;
  } | null = null;

  if (isCallSummary) {
    try {
      callSummaryData = JSON.parse(message.content!.replace('[CALL_SUMMARY]:', ''));
    } catch {
      // Malformed content is ignored and the fallback is shown.
    }
  }

  const isLiveWheel = Boolean(message.content?.startsWith('[LIVE_WHEEL]:'));
  let liveWheelData: any = null;
  if (isLiveWheel) {
    try {
      liveWheelData = JSON.parse(message.content!.replace('[LIVE_WHEEL]:', ''));
    } catch {
      // Malformed content is ignored and the fallback is shown.
    }
  }

  const isBorderlessMessage = isLocationPin || isImageMessage || isFileMessage;

  const firstLinkUrl = React.useMemo(() => {
    if (
      message.type !== MessageType.TEXT ||
      message.deletedAt ||
      isCalendarEvent ||
      isGroupPoll ||
      isPlanningSheet ||
      isLocationPin ||
      isCallSummary ||
      isLiveWheel ||
      message.fileUrl ||
      !message.content
    ) {
      return null;
    }
    const match = message.content.match(/(?:https?:\/\/|www\.)[^\s<]+/i);
    if (!match?.[0]) return null;
    const cleaned = stripEdgeChars(match[0], ".,;:!?'\"]");
    return cleaned.startsWith('http') ? cleaned : `https://${cleaned}`;
  }, [
    message.type,
    message.deletedAt,
    message.fileUrl,
    message.content,
    isCalendarEvent,
    isGroupPoll,
    isPlanningSheet,
    isLocationPin,
    isCallSummary,
    isLiveWheel,
  ]);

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
      const res = await apiRequest<{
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

  const isRecalled = Boolean(message.deletedAt);
  const hasPreviousContent = Boolean(message.previousContent);
  const isEdited = Boolean(
    !isRecalled &&
    !isCallSummary &&
    !isCalendarEvent &&
    !isGroupPoll &&
    !isPlanningSheet &&
    !isLocationPin &&
    !isLiveWheel &&
    (hasPreviousContent ||
      (message.updatedAt &&
        message.sentAt &&
        new Date(message.updatedAt).getTime() - new Date(message.sentAt).getTime() > 1000)),
  );

  const formatDuration = (sec: number) => {
    if (sec < 60) return t.calls.durationSeconds.replace('{sec}', String(sec));
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return s > 0
      ? t.calls.durationMinutesSeconds.replace('{min}', String(m)).replace('{sec}', String(s))
      : t.calls.durationMinutes.replace('{min}', String(m));
  };

  const renderContentWithMentions = (text: string, isBorderlessText = false) => {
    const tokenRegex = /((?:https?:\/\/|www\.)[^\s<]+|@[a-zA-Z0-9_\.\u00C0-\u024F\u1EA0-\u1EF9]+)/g;
    const parts = text.split(tokenRegex);
    return parts.map((part, i) => {
      if (!part) return null;
      if (/^(?:https?:\/\/|www\.)/i.test(part)) {
        const cleanUrl = stripEdgeChars(part, ".,;:!?'\"]");
        const trailing = part.slice(cleanUrl.length);
        const href = cleanUrl.startsWith('http') ? cleanUrl : `https://${cleanUrl}`;
        return (
          <React.Fragment key={i}>
            <a
              href={href}
              target="_blank"
              rel="noopener noreferrer"
              onClick={(e) => e.stopPropagation()}
              className={`underline underline-offset-2 font-medium break-all transition-opacity hover:opacity-80 ${
                isBorderlessText || !isSenderMe
                  ? 'text-circle-primary dark:text-circle-dark-primary'
                  : 'text-current'
              }`}
            >
              {cleanUrl}
            </a>
            {trailing}
          </React.Fragment>
        );
      }
      if (part.startsWith('@') && part.length > 1) {
        return (
          <span
            key={i}
            className={`font-semibold rounded px-1.5 py-0.5 ${
              isSenderMe
                ? 'bg-black/10 dark:bg-white/15 text-current'
                : 'msg-bubble-mention-other'
            }`}
          >
            {part}
          </span>
        );
      }
      return part;
    });
  };

  const hasReactions =
    message.reactionCounts && Object.keys(message.reactionCounts).length > 0;

  const highlightClass = isHighlighted ? 'ring-2 ring-circle-primary dark:ring-circle-dark-primary' : '';
  const hasLinkCard = Boolean(linkPreview && (linkPreview.title || linkPreview.description || linkPreview.image));
  const highlightAttachment = Boolean((isImageAttachment && attachment.url) || isFileMessage || hasLinkCard);

  if (isCalendarEvent && calendarEventData) {
    if (isHiddenChatEmbedMessage(message)) {
      return null;
    }
    const senderName =
      message.sender?.nickname ||
      message.sender?.user?.profile?.displayName ||
      message.sender?.user?.email?.split('@')[0] ||
      calendarEventData.creatorName ||
      'Thành viên';
    const senderAvatar = message.sender?.user?.profile?.avatarUrl || null;

    return (
      <div id={`message-${message.id}`} className={`w-full flex justify-center my-3 px-2 ${highlightClass}`}>
        <CalendarEventChatEmbed
          eventData={calendarEventData}
          isSenderMe={isSenderMe}
          messageId={message.id}
          currentUserId={currentUserId}
          senderDisplayName={senderName}
          senderAvatarUrl={senderAvatar}
          sentAt={message.sentAt}
        />
      </div>
    );
  }

  if (isGroupPoll && groupPollData) {
    return (
      <div id={`message-${message.id}`} className={`w-full flex justify-center my-3 px-2 ${highlightClass}`}>
        <ChatPollCard
          circleId={activeCircleId || ''}
          pollId={groupPollData.pollId}
          initialQuestion={groupPollData.question}
          initialOptions={groupPollData.options}
          isSenderMe={false}
        />
      </div>
    );
  }

  if (isLiveWheel && liveWheelData) {
    return (
      <div id={`message-${message.id}`} className={`w-full flex justify-center my-3 px-2 ${highlightClass}`}>
        <LiveWheelChatEmbed
          payload={liveWheelData}
          circleId={activeCircleId || ''}
          isSenderMe={isSenderMe}
        />
      </div>
    );
  }

  if (isPlanningSheet && planningSheetData) {
    return (
      <div id={`message-${message.id}`} className={`w-full flex justify-center my-3 px-2 ${highlightClass}`}>
        <ChatPlanningCard
          sheetData={planningSheetData}
          circleId={activeCircleId || ''}
          isSenderMe={isSenderMe}
        />
      </div>
    );
  }

  return (
    <div
      id={`message-${message.id}`}
      className={`group relative flex flex-col transition-all w-full ${
        isSenderMe ? 'items-end' : 'items-start'
      }`}
    >
      {/* Pinned indicator badge */}
      {message.isPinned && (
        <div className="flex items-center gap-1 text-[10px] font-medium text-circle-slate dark:text-circle-dark-muted mb-1 px-1">
          <Pin className="h-3 w-3" />
          <span>{t.chat.pinnedBadge}</span>
        </div>
      )}

      {/* Mentioned indicator badge (CHT-22) */}
      {!isSenderMe && message.content && (message.content.includes('@all') || message.content.includes('@mọi người')) && (
        <div className="flex items-center gap-1 text-[10px] font-semibold text-circle-sage dark:text-circle-dark-primary mb-1 px-1">
          <span className="h-1.5 w-1.5 rounded-full bg-circle-sage dark:bg-circle-dark-primary animate-pulse" />
          <span>{t.chat.mentionedYou}</span>
        </div>
      )}

      {/* Timestamp ON TOP (ONLY on click/tap) */}
      {showTimestamp && (
        <div
          className={`text-[10px] font-mono mb-1 px-1 text-circle-slate/60 dark:text-circle-dark-muted/60 select-none animate-in fade-in transition-opacity ${
            isSenderMe ? 'text-right' : 'text-left'
          }`}
        >
          {sentTime}
        </div>
      )}

      {/* Grouped Edited Header + Previous Bubble + Current Bubble + Hover Action Bar */}
      <div
        className={`relative inline-flex flex-col ${
          isSenderMe ? 'items-end' : 'items-start'
        } w-fit max-w-full`}
      >
        {/* Messenger-style Edited label ABOVE message bubble */}
        {isEdited && (
          hasPreviousContent ? (
            <button
              type="button"
              data-testid={`message-edited-toggle-${message.id}`}
              onClick={(e) => {
                e.stopPropagation();
                setShowOriginal((prev) => !prev);
              }}
              aria-expanded={showOriginal}
              title={showOriginal ? t.chat.hidePreviousMessage : t.chat.viewPreviousMessage}
              className={`text-[11px] font-medium mb-1 px-1 select-none transition-colors cursor-pointer hover:underline ${
                showOriginal
                  ? 'text-circle-sage dark:text-circle-dark-primary'
                  : 'text-circle-slate/75 dark:text-circle-dark-muted/80 hover:text-circle-charcoal dark:hover:text-circle-dark-text'
              } ${isSenderMe ? 'text-right' : 'text-left'}`}
            >
              {t.chat.editedLabel}
            </button>
          ) : (
            <span
              className={`text-[11px] font-medium mb-1 px-1 select-none text-circle-slate/65 dark:text-circle-dark-muted/70 ${
                isSenderMe ? 'text-right' : 'text-left'
              }`}
            >
              {t.chat.editedLabel}
            </span>
          )
        )}

        {/* Messenger-style faded previous message box stacked ABOVE current bubble */}
        {isEdited && showOriginal && message.previousContent && (
          <div role="button" tabIndex={0} onKeyDown={(e) => { if (e.target === e.currentTarget && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); e.currentTarget.click(); } }}
            data-testid={`message-previous-bubble-${message.id}`}
            onClick={(e) => {
              e.stopPropagation();
              setShowOriginal(false);
            }}
            className={`w-fit max-w-full px-4 py-2.5 mb-1 text-xs sm:text-sm whitespace-pre-wrap break-words leading-relaxed font-normal select-text transition-all cursor-pointer opacity-50 hover:opacity-65 shadow-xs ${getBubbleRadius()} ${
              isSenderMe ? 'msg-bubble-me' : 'msg-bubble-other'
            }`}
          >
            {renderContentWithMentions(message.previousContent)}
          </div>
        )}

        {/* Message Bubble Container - w-fit ensures it hugs only the content width and NEVER stretches */}
        <div className={`relative inline-block w-fit max-w-full ${hasReactions ? 'mb-2.5' : ''}`}>
        <div role="button" tabIndex={0} onKeyDown={(e) => { if (e.target === e.currentTarget && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); e.currentTarget.click(); } }}
          onClick={() => setShowTimestamp((prev) => !prev)}
          className={`relative cursor-pointer select-text transition-all w-fit max-w-full ${getBubbleRadius()} ${
            isBorderlessMessage
              ? 'p-0 bg-transparent border-0 shadow-none'
              : 'px-4 py-2.5 shadow-sm ' + (isSenderMe ? 'msg-bubble-me' : 'msg-bubble-other')
          } ${message.isPinned && !isHighlighted ? 'ring-2 ring-circle-warning/40' : ''} ${
            highlightAttachment ? '' : highlightClass
          }`}
        >
          {/* Reply Quote Banner - Click to jump smoothly to replied message */}
          {hasValidReply && replyTarget && (() => {
            const preview = getRichReplyPreviewData(replyTarget, t);
            return (
              <div role="button" tabIndex={0} onKeyDown={(e) => { if (e.target === e.currentTarget && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); e.currentTarget.click(); } }}
                onClick={(e) => {
                  e.stopPropagation();
                  if (replyTargetId && onJumpToMessage) {
                    onJumpToMessage(replyTargetId);
                  }
                }}
                title={t.chat.replyAction}
                className={`flex items-center gap-2 mb-1.5 rounded-xl px-2.5 py-1 text-xs max-w-full cursor-pointer hover:opacity-80 active:scale-[0.98] transition-all select-none ${
                  isSenderMe
                    ? 'msg-bubble-reply-quote-me'
                    : 'msg-bubble-reply-quote-other'
                }`}
              >
                <Reply className="h-3 w-3 shrink-0 scale-x-[-1] opacity-75" />
                {preview.thumbnailUrl && replyAttachment.url ? (
                  <NextImage unoptimized width={24} height={24}
                    src={getOptimizedMediaUrl(replyAttachment.url, { width: 96, quality: 75 }) || replyAttachment.url}
                    alt="preview"
                    loading="lazy"
                    decoding="async"
                    className="w-4 h-4 rounded object-cover shrink-0"
                  />
                ) : preview.kind === 'location' ? (
                  <MapPin className="h-3 w-3 text-circle-danger shrink-0" />
                ) : preview.kind === 'poll' ? (
                  <BarChart2 className="h-3 w-3 text-circle-sage dark:text-circle-primary shrink-0" />
                ) : preview.kind === 'calendar' ? (
                  <Calendar className="h-3 w-3 text-circle-sage dark:text-circle-primary shrink-0" />
                ) : preview.kind === 'planning' ? (
                  <FileSpreadsheet className="h-3 w-3 text-circle-success shrink-0" />
                ) : preview.kind === 'moment' ? (
                  <Camera className="h-3 w-3 text-circle-sage dark:text-circle-primary shrink-0" />
                ) : preview.kind === 'image' ? (
                  <ImageIcon className="h-3 w-3 text-circle-sage dark:text-circle-primary shrink-0" />
                ) : preview.kind === 'file' ? (
                  <FileText className="h-3 w-3 text-circle-sage dark:text-circle-primary shrink-0" />
                ) : null}
                <span className={`font-semibold shrink-0 ${isSenderMe ? '' : 'msg-bubble-reply-author-other'}`}>
                  {replyTarget.sender?.nickname ||
                    replyTarget.sender?.user?.profile?.displayName ||
                    (replyTarget.sender as any)?.profile?.displayName ||
                    (replyTarget.sender as any)?.user?.email?.split('@')[0] ||
                    t.auth.guest}
                  :
                </span>
                <span className="truncate opacity-90">
                  {preview.title}
                </span>
              </div>
            );
          })()}

          {/* Moment Card Chat Embed (Đồng bộ chuẩn vuông 1:1, PiP, góc trên phải với app) */}
          {isMomentReply && attachment.url && (
            <div role="button" tabIndex={0} onKeyDown={(e) => { if (e.target === e.currentTarget && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); e.currentTarget.click(); } }} className={`rounded-2xl ${message.content ? 'mb-1.5' : ''} ${highlightClass}`} onClick={(e) => e.stopPropagation()}>
              <MomentCardChatEmbed
                fileUrl={attachment.url}
                metadata={momentMeta}
                fallbackCreatedAt={message.sentAt}
                locale={locale}
              />
            </div>
          )}

          {/* Message Content: Recalled vs Location Pin vs Call Summary vs Standard Text */}
          {isRecalled ? (
            <div className="flex items-center gap-1.5 py-1 px-1 text-xs italic opacity-60 select-none">
              <Ban className="w-3.5 h-3.5 shrink-0" />
              <span>{t.chat.messageRecalled}</span>
            </div>
          ) : isVoiceMessage ? (
            <VoiceMessagePlayer
              messageId={message.id}
              src={attachment.url}
              resolveSrc={attachment.resolve}
              durationSeconds={message.audioDuration}
              isSenderMe={isSenderMe}
            />
          ) : isLocationPin && locationPinData ? (
            <ChatLocationCard
              lat={locationPinData.lat}
              lng={locationPinData.lng}
              title={locationPinData.title}
              address={locationPinData.address}
              isSenderMe={isSenderMe}
            />
          ) : isCallSummary && callSummaryData ? (
            <div className="flex flex-col gap-2.5 py-1 min-w-[240px] max-w-[320px]">
              <div className="flex items-center gap-3">
                <div
                  className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                    callSummaryData.durationSeconds && callSummaryData.durationSeconds > 0
                      ? isSenderMe
                        ? 'bg-black/15 dark:bg-white/15 text-current'
                        : 'msg-bubble-mention-other'
                      : isSenderMe
                      ? 'bg-black/15 dark:bg-white/15 text-current'
                      : 'bg-circle-warning/10 dark:bg-circle-dark-warning/20 text-circle-warning dark:text-circle-dark-warning'
                  }`}
                >
                  {callSummaryData.callType === 'VIDEO' ? (
                    <Video className="h-5 w-5" />
                  ) : (
                    <Phone className="h-5 w-5" />
                  )}
                </div>

                <div className="flex flex-col min-w-0 flex-1">
                  <span className="text-xs sm:text-sm font-semibold truncate leading-tight">
                    {callSummaryData.durationSeconds && callSummaryData.durationSeconds > 0
                      ? callSummaryData.callType === 'VIDEO'
                        ? t.calls.videoCallEnded
                        : t.calls.audioCallEnded
                      : callSummaryData.callType === 'VIDEO'
                      ? t.calls.missedVideoCall
                      : t.calls.missedAudioCall}
                  </span>
                  <span
                    className={`text-[11px] font-medium mt-0.5 ${
                      isSenderMe
                        ? 'text-current opacity-80'
                        : 'text-circle-slate dark:text-circle-dark-muted'
                    }`}
                  >
                    {callSummaryData.durationSeconds && callSummaryData.durationSeconds > 0
                      ? t.calls.durationLabel.replace(
                          '{duration}',
                          formatDuration(callSummaryData.durationSeconds),
                        )
                      : t.calls.callEndedShort}
                  </span>
                </div>
              </div>

              {onStartCall && (
                <div className="pt-1.5 border-t border-black/5 dark:border-white/10 flex items-center justify-end">
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onStartCall(callSummaryData!.callType);
                    }}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all active:scale-95 ${
                      isSenderMe
                        ? 'bg-black/15 hover:bg-black/25 dark:bg-white/15 dark:hover:bg-white/25 text-current'
                        : 'msg-bubble-mention-other hover:opacity-85 shadow-xs'
                    }`}
                  >
                    {callSummaryData.callType === 'VIDEO' ? (
                      <Video className="h-3.5 w-3.5" />
                    ) : (
                      <PhoneCall className="h-3.5 w-3.5" />
                    )}
                    <span>{t.calls.callbackAction}</span>
                  </button>
                </div>
              )}
            </div>
          ) : message.content ? (
            <div
              className={`text-xs sm:text-sm whitespace-pre-wrap break-words leading-relaxed font-normal ${
                isImageMessage || isFileMessage
                  ? `px-3.5 py-1.5 mb-1.5 rounded-2xl shadow-xs ${isSenderMe ? 'msg-bubble-me' : 'msg-bubble-other'}`
                  : isMomentReply
                  ? 'px-2 pt-1 pb-1 font-medium'
                  : ''
              }`}
            >
              {renderContentWithMentions(message.content)}
              {linkPreview && hasLinkCard && (
                <a
                  href={linkPreview.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={(e) => e.stopPropagation()}
                  className={`mt-2 block overflow-hidden rounded-xl border transition-all hover:opacity-95 ${
                    isSenderMe
                      ? 'bg-black/10 dark:bg-white/10 border-black/10 dark:border-white/15'
                      : 'bg-circle-canvas/80 dark:bg-circle-dark-canvas border-circle-hairline dark:border-circle-dark-border'
                  } ${highlightClass}`}
                >
                  {linkPreview.image && (
                    <div className="w-full max-h-40 overflow-hidden bg-black/5 dark:bg-white/5">
                      <NextImage unoptimized width={512} height={512}
                        src={linkPreview.image}
                        alt={linkPreview.title || linkPreview.domain}
                        loading="lazy"
                        decoding="async"
                        className="w-full h-36 object-cover"
                      />
                    </div>
                  )}
                  <div className="p-2.5 space-y-1">
                    <div className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wider opacity-75">
                      <Globe className="h-3 w-3 shrink-0" />
                      <span className="truncate">{linkPreview.siteName || linkPreview.domain}</span>
                      <ExternalLink className="h-2.5 w-2.5 shrink-0 ml-auto" />
                    </div>
                    {linkPreview.title && (
                      <p className="text-xs font-bold line-clamp-2 leading-snug">
                        {linkPreview.title}
                      </p>
                    )}
                    {linkPreview.description && (
                      <p className="text-[11px] opacity-80 line-clamp-2 leading-snug">
                        {linkPreview.description}
                      </p>
                    )}
                  </div>
                </a>
              )}
            </div>
          ) : null}

          {attachment.privateAttachment && (attachment.error || attachmentActionError) && (
            <p role="alert" className="px-2 py-1 text-xs">{t.chat.fileLoadError}</p>
          )}
          {attachment.privateAttachment && !attachment.url && !attachment.error && (isImageAttachment || isVideoAttachment) && (
            <p role="status" className="px-2 py-1 text-xs">{t.common.loading}</p>
          )}
          {/* Attachment: Image (Standard Non-Moment Image) */}
          {!isMomentReply && isImageAttachment && attachment.url && (
            <div role="button" tabIndex={0} onKeyDown={(e) => { if (e.target === e.currentTarget && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); e.currentTarget.click(); } }} className={message.content ? 'mt-1.5' : ''} onClick={(e) => e.stopPropagation()}>
              <button
                type="button"
                onClick={handleOpenPreview}
                className={`group/img relative max-w-sm overflow-hidden rounded-2xl border border-white/20 dark:border-black/20 shadow-sm hover:opacity-95 transition-opacity block cursor-pointer ${highlightClass}`}
              >
                <NextImage unoptimized width={400} height={400}
                  src={getOptimizedMediaUrl(attachment.url, { width: 400, quality: 80 }) || attachment.url}
                  loading="lazy"
                  decoding="async"
                  alt={message.fileName || 'Attachment'}
                  onError={(e) => {
                    if (attachment.url && e.currentTarget.src !== attachment.url) {
                      e.currentTarget.src = attachment.url;
                    }
                  }}
                  className="max-h-72 h-auto w-auto object-cover rounded-2xl block"
                />
              </button>
            </div>
          )}

          {/* Attachment: Video (Standard Non-Moment Video) */}
          {!isMomentReply && isVideoAttachment && attachment.url && (
            <div role="button" tabIndex={0} onKeyDown={(e) => { if (e.target === e.currentTarget && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); e.currentTarget.click(); } }}
              className={`${message.content ? 'mt-1.5 ' : ''}relative group/vid inline-block`}
              onClick={(e) => e.stopPropagation()}
            >
              <video
                src={attachment.url}
                controls
                preload="metadata"
                playsInline
                className="h-auto max-h-72 w-auto max-w-sm rounded-2xl border border-white/20 dark:border-black/20 shadow-sm block"
              />
              <button
                type="button"
                onClick={handleOpenPreview}
                aria-label={t.chat.videoAttachment}
                title={t.chat.videoAttachment}
                className="absolute top-2 right-2 flex h-7 w-7 items-center justify-center rounded-full bg-black/55 text-white opacity-0 group-hover/vid:opacity-100 focus:opacity-100 hover:bg-black/75 transition-opacity shadow-sm"
              >
                <Maximize2 className="h-3.5 w-3.5" />
              </button>
            </div>
          )}

          {/* Attachment: Document / Generic File */}
          {message.type === MessageType.FILE && !isImageAttachment && !isVideoAttachment && message.fileUrl && (
            <div
              onClick={(e) => {
                e.stopPropagation();
                void handleOpenPreview();
              }}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  e.stopPropagation();
                  void handleOpenPreview();
                }
              }}
              className={`${message.content ? 'mt-1.5' : ''} inline-flex items-center gap-3 rounded-2xl p-3 max-w-sm shadow-sm bg-white dark:bg-circle-dark-canvas border border-circle-hairline dark:border-circle-dark-border text-circle-charcoal dark:text-circle-dark-text hover:border-circle-primary/50 transition-all cursor-pointer text-left active:scale-[0.99] ${highlightClass}`}
            >
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-circle-primary/10 text-circle-primary dark:text-circle-dark-primary">
                <FileText className="h-4 w-4" />
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-xs font-semibold truncate">
                  {message.fileName || 'File'}
                </p>
                <p className="text-[10px] text-circle-slate dark:text-circle-dark-muted">
                  {formatFileSize(message.fileSize)}
                </p>
                {isDownloadingFile && (
                  <div className="mt-1.5 space-y-1">
                    <div className="flex items-center justify-between gap-2 text-[10px] font-semibold text-circle-sage dark:text-circle-primary">
                      <span>
                        {downloadPercent !== null
                          ? t.storage.downloadProgress.replace('{percent}', String(downloadPercent))
                          : t.storage.saving}
                      </span>
                      {downloadPercent !== null && <span>{downloadPercent}%</span>}
                    </div>
                    <div className="h-1 w-full overflow-hidden rounded-full bg-circle-hairline dark:bg-circle-dark-hairline">
                      <div
                        className={`h-full rounded-full bg-circle-primary transition-all duration-200 ${downloadPercent === null ? 'w-1/2 animate-pulse' : ''}`}
                        style={downloadPercent !== null ? { width: `${downloadPercent}%` } : undefined}
                      />
                    </div>
                    <p className="text-[10px] text-circle-slate dark:text-circle-dark-muted">
                      {t.storage.loadingStayNotice}
                    </p>
                  </div>
                )}
              </div>
              <button
                type="button"
                onClick={handleDirectDownload}
                disabled={isDownloadingFile}
                aria-label={t.chat.fileDownload}
                title={t.chat.fileDownload}
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-circle-wash dark:bg-circle-dark-surface hover:bg-circle-primary/15 text-circle-charcoal dark:text-circle-dark-text hover:text-circle-primary transition-colors cursor-pointer disabled:opacity-60"
              >
                {isDownloadingFile ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Download className="h-3.5 w-3.5" />
                )}
              </button>
            </div>
          )}

          {/* Unified Embedded Media & File Preview Modal */}
          <MediaPreviewModal
            isOpen={Boolean(previewMedia)}
            onClose={() => setPreviewMedia(null)}
            url={previewMedia?.url ?? null}
            fileName={previewMedia?.fileName || (isImageAttachment ? 'circle-photo.jpg' : 'download')}
            fileSize={previewMedia?.fileSize}
            senderName={
              message.sender?.user?.profile?.displayName ||
              message.sender?.nickname ||
              t.chat.defaultMemberName
            }
            senderAvatar={message.sender?.user?.profile?.avatarUrl || null}
            sentAt={message.sentAt}
          />

          {/* Overlapping Reaction Badge (Bottom-Right Corner, High-Quality Vector Emojis, No Counts, Flat) */}
          {hasReactions && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setIsReactionListOpen(true);
              }}
              title={t.chat.reactorsListTitle}
              className="absolute -bottom-2 right-1.5 flex items-center gap-1 rounded-full border border-circle-hairline dark:border-circle-dark-hairline bg-white/95 dark:bg-circle-dark-surface px-1.5 py-0.5 shadow-2xs select-none hover:scale-105 active:scale-95 transition-transform cursor-pointer z-10"
            >
              {Object.keys(message.reactionCounts!).map((emoji) => (
                <Emoji key={emoji} emoji={emoji} size={14} />
              ))}
            </button>
          )}
        </div>
        </div>

        {/* Hover / Touch Action Bar (Clean Quick Emojis + 3-Dots More Menu) - hidden on non-interactive system notices */}
        {!isRecalled && !isSpecialSystem && (
          <div
            className={`absolute bottom-[calc(100%+4px)] ${
              isMenuOpen || isFullEmojiOpen || showTimestamp ? 'flex' : 'hidden group-hover:flex group-focus-within:flex'
            } items-center gap-0.5 rounded-full glass p-1 shadow-circle-hover transition-all ${
              isMenuOpen ? 'z-20' : 'z-10'
            } before:absolute before:-bottom-2 before:left-0 before:right-0 before:h-3 ${
              isSenderMe ? 'right-0' : 'left-0'
            }`}
          >
            {/* Quick Emoji Buttons (High-Quality Vector Emojis) */}
            <div className="flex items-center gap-0.5 pr-1 border-r border-circle-hairline dark:border-circle-dark-hairline">
              {PROMINENT_QUICK_EMOJIS.map((emoji) => (
                <button
                  key={emoji}
                  type="button"
                  onClick={() => onReact(message.id, emoji)}
                  className="flex h-6 w-6 items-center justify-center rounded-full hover:bg-circle-wash dark:hover:bg-circle-dark-wash transition-transform hover:scale-125"
                  title={emoji}
                  aria-label={emoji}
                >
                  <Emoji emoji={emoji} size={16} />
                </button>
              ))}
              <button
                type="button"
                onClick={() => setIsFullEmojiOpen(true)}
                className="flex h-6 w-6 items-center justify-center rounded-full text-circle-slate dark:text-circle-dark-muted hover:bg-circle-wash dark:hover:bg-circle-dark-wash hover:text-circle-charcoal dark:hover:text-white transition-colors"
                title={t.emoji.addOtherEmoji}
                aria-label={t.emoji.addOtherEmoji}
              >
                <Smile className="h-3.5 w-3.5" />
              </button>
            </div>

            {/* 3-Dots Vertical Action Menu (Linear / Telegram standard) */}
            <div ref={menuContainerRef} className="relative">
              <button
                ref={menuButtonRef}
                type="button"
                onClick={() => {
                  if (!isMenuOpen && menuButtonRef.current) {
                    const rect = menuButtonRef.current.getBoundingClientRect();
                    if (rect.top < 220) {
                      setMenuPlacement('bottom');
                    } else {
                      setMenuPlacement('top');
                    }
                  }
                  setIsMenuOpen(!isMenuOpen);
                }}
                className={`flex h-6 w-6 items-center justify-center rounded-full transition-colors ${
                  isMenuOpen
                    ? 'bg-circle-primary/15 text-circle-sage dark:text-circle-dark-primary'
                    : 'text-circle-slate dark:text-circle-dark-muted hover:bg-circle-canvas dark:hover:bg-circle-dark-canvas hover:text-circle-charcoal dark:hover:text-white'
                }`}
                title={t.chat.moreActions}
                aria-label={t.chat.moreActions}
                aria-expanded={isMenuOpen}
                aria-haspopup="menu"
              >
                <MoreVertical className="h-3.5 w-3.5" />
              </button>

              {isMenuOpen && (
                <>
                  <div role="button" tabIndex={0} onKeyDown={(e) => { if (e.target === e.currentTarget && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); e.currentTarget.click(); } }}
                    className="fixed inset-0 z-30"
                    onClick={() => setIsMenuOpen(false)}
                  />
                  <div
                    className={`absolute ${
                      menuPlacement === 'bottom' ? 'top-full mt-1.5' : 'bottom-full mb-1.5'
                    } w-48 rounded-2xl bg-white/95 dark:bg-circle-dark-elevated/95 backdrop-blur-xl border border-circle-hairline dark:border-circle-dark-hairline p-1.5 shadow-2xl z-40 animate-scale-up text-xs ${
                      isSenderMe ? 'right-0' : 'left-0'
                    }`}
                  >
                    {/* Location Pin Specific Actions */}
                    {isLocationPin && locationPinData && (
                      <>
                        <a
                          href={`https://www.google.com/maps/search/?api=1&query=${locationPinData.lat},${locationPinData.lng}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          onClick={() => setIsMenuOpen(false)}
                          className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-circle-charcoal dark:text-circle-dark-text hover:bg-circle-wash dark:hover:bg-circle-dark-wash transition-colors text-left font-medium"
                        >
                          <Navigation className="h-3.5 w-3.5 text-circle-slate dark:text-circle-dark-muted shrink-0 rotate-45" />
                          <span>{t.chat.openMapDirections}</span>
                        </a>

                        <button
                          type="button"
                          onClick={() => {
                            const coordStr = `${locationPinData!.lat.toFixed(5)}, ${locationPinData!.lng.toFixed(5)}`;
                            void navigator.clipboard.writeText(coordStr);
                            setIsCopied(true);
                            setTimeout(() => setIsCopied(false), 2000);
                            setIsMenuOpen(false);
                          }}
                          className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-circle-charcoal dark:text-circle-dark-text hover:bg-circle-wash dark:hover:bg-circle-dark-wash transition-colors text-left font-medium"
                        >
                          {isCopied ? (
                            <Check className="h-3.5 w-3.5 text-circle-success shrink-0" />
                          ) : (
                            <Copy className="h-3.5 w-3.5 text-circle-slate dark:text-circle-dark-muted shrink-0" />
                          )}
                          <span>{isCopied ? t.chat.copiedNotice : t.chat.copyCoordinates}</span>
                        </button>
                      </>
                    )}

                    {/* Image Specific Actions */}
                    {isImageMessage && message.fileUrl && !attachment.privateAttachment && (
                      <button
                        type="button"
                        onClick={async () => {
                          setIsMenuOpen(false);
                          const imageUrl = message.fileUrl!;
                          if (typeof navigator !== 'undefined' && (navigator as any).share) {
                            try {
                              await (navigator as any).share({
                                title: message.fileName || 'Circle Photo',
                                url: imageUrl,
                              });
                              return;
                            } catch (error) {
                              // Closing the share sheet is a choice. Other failures fall back to the next step.
                              if (error instanceof Error && error.name === 'AbortError') return;
                            }
                          }
                          if (navigator.clipboard) {
                            void navigator.clipboard.writeText(imageUrl);
                            setIsCopied(true);
                            setTimeout(() => setIsCopied(false), 2000);
                          }
                        }}
                        className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-circle-charcoal dark:text-circle-dark-text hover:bg-circle-wash dark:hover:bg-circle-dark-wash transition-colors text-left font-medium"
                      >
                        <Share2 className="h-3.5 w-3.5 text-circle-slate dark:text-circle-dark-muted shrink-0" />
                        <span>{t.chat.shareImage}</span>
                      </button>
                    )}

                    {/* Copy Content Action (Exclude special structured formats) */}
                    {Boolean(
                      message.content &&
                        !isLocationPin &&
                        !isCalendarEvent &&
                        !isGroupPoll &&
                        !isCallSummary,
                    ) && (
                      <button
                        type="button"
                        onClick={handleCopyMessage}
                        className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-circle-charcoal dark:text-circle-dark-text hover:bg-circle-wash dark:hover:bg-circle-dark-wash transition-colors text-left font-medium"
                      >
                        {isCopied ? (
                          <Check className="h-3.5 w-3.5 text-circle-success shrink-0" />
                        ) : (
                          <Copy className="h-3.5 w-3.5 text-circle-slate dark:text-circle-dark-muted shrink-0" />
                        )}
                        <span>{isCopied ? t.chat.copiedNotice : t.chat.copyAction}</span>
                      </button>
                    )}

                    {!isSenderMe && !isRecalled && activeCircleId && (
                      <button type="button" onClick={() => { setIsMenuOpen(false); setReportOpen(true); }}
                        className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-circle-charcoal dark:text-circle-dark-text hover:bg-circle-wash dark:hover:bg-circle-dark-wash transition-colors text-left font-medium">
                        <Flag className="h-3.5 w-3.5 shrink-0 text-circle-slate dark:text-circle-dark-muted" aria-hidden="true" />
                        <span>{t.moderation.report}</span>
                      </button>
                    )}
                    {/* Reply Action */}
                    <button
                      type="button"
                      onClick={() => {
                        setIsMenuOpen(false);
                        onReply(message);
                      }}
                      className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-circle-charcoal dark:text-circle-dark-text hover:bg-circle-wash dark:hover:bg-circle-dark-wash transition-colors text-left font-medium"
                    >
                      <Reply className="h-3.5 w-3.5 scale-x-[-1] text-circle-slate dark:text-circle-dark-muted shrink-0" />
                      <span>{t.chat.replyAction}</span>
                    </button>

                    {/* Pin / Unpin Action (Forbidden for call summaries) */}
                    {!isCallSummary && (
                      <button
                        type="button"
                        onClick={() => {
                          setIsMenuOpen(false);
                          onTogglePin(message.id, !!message.isPinned);
                        }}
                        className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-circle-charcoal dark:text-circle-dark-text hover:bg-circle-wash dark:hover:bg-circle-dark-wash transition-colors text-left font-medium"
                      >
                        <Pin className={`h-3.5 w-3.5 ${message.isPinned ? 'fill-circle-sage text-circle-sage dark:fill-circle-dark-primary dark:text-circle-dark-primary' : 'text-circle-slate dark:text-circle-dark-muted'} shrink-0`} />
                        <span>{message.isPinned ? t.chat.unpinAction : t.chat.pinAction}</span>
                      </button>
                    )}

                    {/* Edit Action (CHT-09: Author only) */}
                    {isSenderMe && onEdit && message.type === MessageType.TEXT && message.content && (
                      <button
                        type="button"
                        onClick={() => {
                          setIsMenuOpen(false);
                          onEdit(message);
                        }}
                        className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-circle-charcoal dark:text-circle-dark-text hover:bg-circle-wash dark:hover:bg-circle-dark-wash transition-colors text-left font-medium"
                      >
                        <Pencil className="h-3.5 w-3.5 text-circle-slate dark:text-circle-dark-muted shrink-0" />
                        <span>{t.chat.editAction}</span>
                      </button>
                    )}

                    <div className="my-1 border-t border-circle-hairline dark:border-circle-dark-hairline" />

                    {/* Unified Delete / Unsend Action (Opens selection modal - CHT-10 & CHT-11) */}
                    {(onDeleteForMe || ((isSenderMe || isCircleAdmin) && onRecall)) && (
                      <button
                        type="button"
                        onClick={() => {
                          setIsMenuOpen(false);
                          setIsDeleteModalOpen(true);
                        }}
                        className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-circle-danger dark:text-circle-dark-danger hover:bg-circle-danger/10 transition-colors text-left font-semibold"
                      >
                        <Trash2 className="h-3.5 w-3.5 shrink-0" />
                        <span>{t.chat.deleteMessageAction}</span>
                      </button>
                    )}
                  </div>
                </>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Sibling Below Bubble: Seen status / Avatar / Sending status */}
      {isLatestMessage ? (
        isSenderMe ? (
          /* Latest Message sent by ME: ALWAYS show who has seen with mini avatar stack on the RIGHT */
          <div className="w-full flex items-center justify-end gap-1.5 mt-1 px-0.5 select-none animate-in fade-in">
            {/* Sending/Failed status if sent by me */}
            {(message.status === 'SENDING' || message.status === 'FAILED') && (
              <span className="inline-flex items-center">
                {message.status === 'SENDING' ? (
                  <span title={t.chat.sendingStatus} className="inline-flex items-center">
                    <Clock className="w-3 h-3 text-circle-primary animate-spin" />
                  </span>
                ) : (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onRetry?.(message);
                    }}
                    className="inline-flex items-center gap-1 text-[11px] font-medium text-circle-danger hover:opacity-80 cursor-pointer"
                    title={t.common.retry}
                  >
                    <XCircle className="w-3.5 h-3.5 text-circle-danger" />
                    <span>{t.common.retry}</span>
                  </button>
                )}
              </span>
            )}

            {/* Mini avatar stack on the right */}
            {message.readers && message.readers.length > 0 ? (
              <div
                className="flex items-center -space-x-1"
                title={message.readers.map((r) => r.displayName || (r as any).nickname || 'Member').join(', ')}
              >
                {message.readers.slice(0, 5).map((reader) => (
                  <Avatar
                    key={reader.userId}
                    name={reader.displayName || (reader as any).nickname}
                    src={reader.avatarUrl}
                    size={16}
                    variant="user"
                    className="border border-white dark:border-circle-dark-surface shadow-xs"
                  />
                ))}
              </div>
            ) : (
              /* Sent check mark when sent by me and no one has read yet */
              message.status !== 'SENDING' && message.status !== 'FAILED' && (
                <span
                  className="inline-flex items-center text-circle-sage dark:text-circle-dark-primary"
                  title={t.chat.sentStatus}
                >
                  <Check className="w-3 h-3" />
                </span>
              )
            )}
          </div>
        ) : null
      ) : (
        /* Older messages: Seen by info shown as pure TEXT below ONLY when clicked, NO eye icon */
        showTimestamp && message.readers && message.readers.length > 0 ? (
          <div
            className={`text-[10px] text-circle-slate/70 dark:text-circle-dark-muted/70 mt-1 px-1 font-sans select-none transition-opacity animate-in fade-in max-w-full ${
              isSenderMe ? 'text-right' : 'text-left'
            }`}
          >
            {(() => {
              const names = message.readers
                .map((r) => r.displayName || (r as any).nickname || (r as any).name || t.circle.memberFallback)
                .join(', ');
              if (message.readers.length <= 2) {
                const tmpl = t.chat.seenBy;
                return tmpl.includes('{names}') ? tmpl.replace('{names}', names) : `${tmpl} ${names}`;
              }
              const countTmpl = t.chat.seenByCount;
              return countTmpl.includes('{count}')
                ? countTmpl.replace('{count}', String(message.readers.length))
                : `${countTmpl} ${message.readers.length}`;
            })()}
          </div>
        ) : isSenderMe && (message.status === 'SENDING' || message.status === 'FAILED') ? (
          <div className="w-full flex items-center justify-end mt-1 px-1">
            {message.status === 'SENDING' ? (
              <Loader2 className="w-3 h-3 text-circle-primary animate-spin" />
            ) : (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onRetry?.(message);
                }}
                className="inline-flex items-center gap-1 text-[11px] font-medium text-circle-danger hover:opacity-80 cursor-pointer"
                title={t.common.retry}
              >
                <XCircle className="w-3.5 h-3.5 text-circle-danger" />
                <span>{t.common.retry}</span>
              </button>
            )}
          </div>
        ) : null
      )}

      {reportOpen && activeCircleId && <ReportDialog key={message.id} target={{ kind: 'MESSAGE', circleId: activeCircleId, targetId: message.id }} onClose={() => setReportOpen(false)} />}
      {/* Full Emoji Picker Modal */}
      {isFullEmojiOpen && (
        <FullEmojiPickerModal
          isOpen={isFullEmojiOpen}
          onClose={() => setIsFullEmojiOpen(false)}
          onSelectEmoji={(emoji) => onReact(message.id, emoji)}
        />
      )}

      {/* Delete / Unsend Modal */}
      {isDeleteModalOpen && (
        <DeleteMessageModal
          isOpen={isDeleteModalOpen}
          onClose={() => setIsDeleteModalOpen(false)}
          canRecallForEveryone={Boolean((isSenderMe || isCircleAdmin) && onRecall && !isRecalled)}
          onDeleteForMe={() => onDeleteForMe && onDeleteForMe(message.id)}
          onRecallEveryone={() => onRecall && onRecall(message.id)}
        />
      )}

      {/* Reaction List Modal */}
      {isReactionListOpen && (
        <ReactionListModal
          isOpen={isReactionListOpen}
          onClose={() => setIsReactionListOpen(false)}
          reactions={message.reactions}
          reactionCounts={message.reactionCounts}
        />
      )}
    </div>
  );
};

function areMessageBubblePropsEqual(
  prev: MessageBubbleProps,
  next: MessageBubbleProps,
): boolean {
  return (
    prev.message === next.message &&
    prev.resolvedReplyTarget === next.resolvedReplyTarget &&
    prev.currentUserId === next.currentUserId &&
    prev.isFirstInCluster === next.isFirstInCluster &&
    prev.isLastInCluster === next.isLastInCluster &&
    prev.isSingleInCluster === next.isSingleInCluster &&
    prev.isLatestSentByMe === next.isLatestSentByMe &&
    prev.isLatestMessage === next.isLatestMessage &&
    prev.isHighlighted === next.isHighlighted &&
    prev.onReply === next.onReply &&
    prev.onReact === next.onReact &&
    prev.onTogglePin === next.onTogglePin &&
    prev.onEdit === next.onEdit &&
    prev.onRecall === next.onRecall &&
    prev.onDeleteForMe === next.onDeleteForMe &&
    prev.onRetry === next.onRetry &&
    prev.onJumpToMessage === next.onJumpToMessage &&
    prev.onStartCall === next.onStartCall
  );
}

export const MessageBubble = React.memo(MessageBubbleInner, areMessageBubblePropsEqual);
