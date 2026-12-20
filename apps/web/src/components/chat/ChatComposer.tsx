'use client';

import React, { useState, useRef, useEffect, useCallback } from 'react';
import dynamic from 'next/dynamic';
import {
  Send,
  Paperclip,
  Image as ImageIcon,
  Smile,
  X,
  FileText,
  Loader2,
  Plus,
  Mic,
  Square,
  Trash2,
  Pencil,
  Check,
  Vote,
  MapPin,
  Navigation,
  AlertTriangle,
  Compass,
  BarChart2,
  Calendar,
  FileSpreadsheet,
  Camera,
} from 'lucide-react';
import { MessageEntity, MessageType } from '@circle/types';
import { getRichReplyPreviewData, MAX_STORAGE_FILE_BYTES, maxStorageBytesForContentType, AS_FILE_FRAGMENT } from '@circle/shared';
import { useLanguageStore } from '../../stores/language.store';
import { useThemeStore } from '../../stores/theme.store';
import { useUploadMedia } from '../../hooks/use-upload-media';
import { useCircleAttachment } from '../../hooks/use-circle-attachment';
import { useAuthStore } from '../../stores/auth.store';
import { createPreviewUrl, revokePreviewUrl } from '../../lib/image-optimizer';
import { Emoji } from '../ui/Emoji';
const FullEmojiPickerModal = dynamic(
  () => import('../ui/FullEmojiPickerModal').then((m) => m.FullEmojiPickerModal),
  { ssr: false, loading: () => null },
);
import { VoiceMessagePlayer, formatVoiceDuration } from './VoiceMessagePlayer';

const CreatePollChatModal = dynamic(
  () => import('./CreatePollChatModal').then((m) => m.CreatePollChatModal),
  { ssr: false, loading: () => null },
);
const CreateEventChatModal = dynamic(
  () => import('./CreateEventChatModal').then((m) => m.CreateEventChatModal),
  { ssr: false, loading: () => null },
);
const LiveWheelPickerModal = dynamic(
  () => import('./LiveWheelPickerModal').then((m) => m.LiveWheelPickerModal),
  { ssr: false, loading: () => null },
);

const DEFAULT_WAVE_BARS = [18, 28, 22, 34, 24, 30, 20, 36, 26, 32, 22, 28, 18, 30, 24, 26, 20, 24];

interface ChatComposerProps {
  circleId?: string;
  channelId: string;
  channelName: string;
  members?: any[];
  typingUsers?: { userId: string; userName: string }[];
  externalError?: string | null;
  onDismissExternalError?: () => void;
  pendingRecallId?: string | null;
  isRecalling?: boolean;
  onConfirmRecall?: () => Promise<void> | void;
  onCancelRecall?: () => void;
  replyingMessage: MessageEntity | null;
  onCancelReply: () => void;
  editingMessage?: MessageEntity | null;
  onCancelEdit?: () => void;
  onSaveEdit?: (messageId: string, content: string) => Promise<void>;
  onSendMessage: (data: {
    content?: string;
    type: MessageType;
    fileUrl?: string;
    fileName?: string;
    fileSize?: number;
    audioDuration?: number;
    replyToId?: string;
  }) => Promise<void>;
  reportTyping: (isTyping: boolean) => void;
}

const EMOJI_LIST = ['👍', '❤️', '😂', '🎉', '🔥', '✨', '👏', '😍', '🚀', '💡', '💯', '🙌'];

export const ChatComposer: React.FC<ChatComposerProps> = ({
  circleId,
  channelId,
  channelName,
  members = [],
  typingUsers = [],
  externalError,
  onDismissExternalError,
  pendingRecallId,
  isRecalling = false,
  onConfirmRecall,
  onCancelRecall,
  replyingMessage,
  onCancelReply,
  editingMessage,
  onCancelEdit,
  onSaveEdit,
  onSendMessage,
  reportTyping,
}) => {
  const t = useLanguageStore((s) => s.t);
  const userId = useAuthStore((state) => state.user?.id);
  const replyAttachment = useCircleAttachment(getRichReplyPreviewData(replyingMessage, t).thumbnailUrl, userId, circleId);
  const [isLiveWheelSetupOpen, setIsLiveWheelSetupOpen] = useState(false);
  const [content, setContent] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [showEmojiPicker, setShowEmojiPicker] = useState(false);
  const [isPlusMenuOpen, setIsPlusMenuOpen] = useState(false);
  const [isCreatePollOpen, setIsCreatePollOpen] = useState(false);
  const [isCreateEventOpen, setIsCreateEventOpen] = useState(false);
  const [isLocating, setIsLocating] = useState(false);
  const [composerNotice, setComposerNotice] = useState<string | null>(null);
  const [mentionQuery, setMentionQuery] = useState<string | null>(null);
  const [mentionStartIndex, setMentionStartIndex] = useState<number | null>(null);
  const [mentionSelectedIndex, setMentionSelectedIndex] = useState(0);
  const [attachedFile, setAttachedFile] = useState<{
    file: File;
    previewUrl: string;
    isImage: boolean;
    isVideo: boolean;
  } | null>(null);

  // Voice recording state (CHT-07)
  const MAX_VOICE_DURATION_SEC = 300;
  const [voiceMode, setVoiceMode] = useState<'idle' | 'recording' | 'preview'>('idle');
  const [recordingSeconds, setRecordingSeconds] = useState(0);
  const [recordingBars, setRecordingBars] = useState<number[]>(DEFAULT_WAVE_BARS);
  const [recordedVoice, setRecordedVoice] = useState<{
    blob: Blob;
    previewUrl: string;
    durationSec: number;
    mimeType: string;
  } | null>(null);

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const recordingStartRef = useRef<number>(0);
  const recordingTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const levelTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const voiceActionAfterStopRef = useRef<'preview' | 'send' | 'cancel'>('preview');

  const plusMenuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!composerNotice) return;
    const timer = setTimeout(() => setComposerNotice(null), 4500);
    return () => clearTimeout(timer);
  }, [composerNotice]);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (plusMenuRef.current && !plusMenuRef.current.contains(e.target as Node)) {
        setIsPlusMenuOpen(false);
      }
    };
    const handleEscape = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setIsPlusMenuOpen(false);
      }
    };
    if (isPlusMenuOpen) {
      document.addEventListener('mousedown', handleClickOutside);
      window.addEventListener('keydown', handleEscape);
    }
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      window.removeEventListener('keydown', handleEscape);
    };
  }, [isPlusMenuOpen]);

  const handleSendLocation = () => {
    setIsPlusMenuOpen(false);
    setComposerNotice(null);
    if (!navigator.geolocation) {
      setComposerNotice(t.common.locationUnsupported);
      return;
    }

    setIsLocating(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        void sendLocationPayload(pos.coords.latitude, pos.coords.longitude, t.collab.locationCardTitle);
      },
      () => {
        setIsLocating(false);
        setComposerNotice(t.common.locationFetchError);
      },
      { timeout: 8000, enableHighAccuracy: true },
    );
  };

  const sendLocationPayload = async (lat: number, lng: number, address: string) => {
    try {
      const payload = {
        lat,
        lng,
        title: t.collab.locationCardTitle,
        address,
      };
      await onSendMessage({
        content: `[LOCATION_PIN]:${JSON.stringify(payload)}`,
        type: MessageType.TEXT,
      });
    } catch (err: any) {
      setComposerNotice(err?.message || t.chat.locationShareError);
    } finally {
      setIsLocating(false);
    }
  };

  const handlePollCreated = async (poll: any) => {
    const payload = {
      pollId: poll.id,
      question: poll.question,
      options: (poll.options || []).map((o: any) => o.optionText || o),
    };
    await onSendMessage({
      content: `[GROUP_POLL]:${JSON.stringify(payload)}`,
      type: MessageType.TEXT,
    });
  };

  const { uploadMedia, isUploading, progress } = useUploadMedia();

  const fileInputRef = useRef<HTMLInputElement>(null);
  const imageInputRef = useRef<HTMLInputElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  // Auto-resize textarea
  useEffect(() => {
    if (textareaRef.current) {
      textareaRef.current.style.height = 'auto';
      textareaRef.current.style.height = `${Math.min(textareaRef.current.scrollHeight, 120)}px`;
    }
  }, [content]);

  // Restore draft when channelId changes or component mounts
  useEffect(() => {
    if (editingMessage) {
      setContent(editingMessage.content || '');
      if (textareaRef.current) {
        textareaRef.current.focus();
      }
      return;
    }
    if (!channelId) return;
    try {
      const savedDraft = localStorage.getItem(`circle_draft_${channelId}`);
      if (savedDraft) {
        setContent(savedDraft);
      } else {
        setContent('');
      }
    } catch {
      setContent('');
    }
  }, [channelId, editingMessage]);

  // Focus textarea when replying or editing
  useEffect(() => {
    if (replyingMessage && textareaRef.current) {
      textareaRef.current.focus();
    }
  }, [replyingMessage]);

  // Cleanup object URL on unmount to prevent memory leaks
  useEffect(() => {
    return () => {
      if (attachedFile?.previewUrl) {
        revokePreviewUrl(attachedFile.previewUrl);
      }
    };
  }, [attachedFile?.previewUrl]);

  const cleanupVoiceResources = useCallback(() => {
    if (recordingTimerRef.current) {
      clearInterval(recordingTimerRef.current);
      recordingTimerRef.current = null;
    }
    if (levelTimerRef.current) {
      clearInterval(levelTimerRef.current);
      levelTimerRef.current = null;
    }
    if (audioCtxRef.current) {
      audioCtxRef.current.close().catch(() => {});
      audioCtxRef.current = null;
    }
    if (mediaStreamRef.current) {
      mediaStreamRef.current.getTracks().forEach((track) => track.stop());
      mediaStreamRef.current = null;
    }
  }, []);

  const clearRecordedVoice = useCallback(() => {
    setRecordedVoice((prev) => {
      if (prev?.previewUrl) {
        URL.revokeObjectURL(prev.previewUrl);
      }
      return null;
    });
    setVoiceMode('idle');
    setRecordingSeconds(0);
    setRecordingBars(DEFAULT_WAVE_BARS);
  }, []);

  // Stop active recording & clear preview when switching channels or unmounting
  useEffect(() => {
    return () => {
      voiceActionAfterStopRef.current = 'cancel';
      if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
        try {
          mediaRecorderRef.current.stop();
        } catch {}
      }
      mediaRecorderRef.current = null;
      cleanupVoiceResources();
      setRecordedVoice((prev) => {
        if (prev?.previewUrl) URL.revokeObjectURL(prev.previewUrl);
        return null;
      });
      setVoiceMode('idle');
      setRecordingSeconds(0);
    };
  }, [channelId, cleanupVoiceResources]);

  const uploadAndSendVoice = useCallback(
    async (blob: Blob, durationSec: number, mimeType: string) => {
      if (isSubmitting || isUploading) return;
      if (blob.size > MAX_STORAGE_FILE_BYTES) {
        setComposerNotice(t.chat.fileSizeLimit);
        return;
      }
      setIsSubmitting(true);
      try {
        const cleanMime = (mimeType || 'audio/webm').split(';')[0]?.trim() || 'audio/webm';
        const ext = cleanMime.includes('mp4') || cleanMime.includes('m4a')
          ? 'm4a'
          : cleanMime.includes('ogg')
          ? 'ogg'
          : cleanMime.includes('wav')
          ? 'wav'
          : 'webm';
        const fileName = `voice_${Date.now()}.${ext}`;
        const voiceFile = new File([blob], fileName, { type: cleanMime });

        const uploadRes = await uploadMedia({
          folder: 'attachments',
          circleId,
          file: voiceFile,
          fileName,
        });

        await onSendMessage({
          type: MessageType.VOICE,
          fileUrl: uploadRes.publicUrl,
          fileName,
          fileSize: voiceFile.size,
          audioDuration: Math.max(1, Math.round(durationSec)),
          replyToId: replyingMessage?.id,
        });

        clearRecordedVoice();
        onCancelReply();
      } catch (err: any) {
        setComposerNotice(err?.message || t.chat.sendFailedAlert);
      } finally {
        setIsSubmitting(false);
      }
    },
    [
      isSubmitting,
      isUploading,
      t.chat.fileSizeLimit,
      t.chat.sendFailedAlert,
      uploadMedia,
      circleId,
      onSendMessage,
      replyingMessage?.id,
      clearRecordedVoice,
      onCancelReply,
    ],
  );

  const stopVoiceRecording = useCallback((action: 'preview' | 'send' | 'cancel' = 'preview') => {
    voiceActionAfterStopRef.current = action;
    const recorder = mediaRecorderRef.current;
    if (recorder && recorder.state !== 'inactive') {
      try {
        recorder.stop();
      } catch {
        cleanupVoiceResources();
        setVoiceMode('idle');
      }
    } else {
      cleanupVoiceResources();
      if (action === 'cancel') {
        clearRecordedVoice();
      } else {
        setVoiceMode('idle');
      }
    }
  }, [cleanupVoiceResources, clearRecordedVoice]);

  const startVoiceRecording = useCallback(async () => {
    if (voiceMode !== 'idle' || isSubmitting || isUploading) return;
    if (
      typeof window === 'undefined' ||
      !navigator.mediaDevices?.getUserMedia ||
      typeof MediaRecorder === 'undefined'
    ) {
      setComposerNotice(t.chat.voiceNotSupported);
      return;
    }

    setComposerNotice(null);
    setShowEmojiPicker(false);
    setIsPlusMenuOpen(false);

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      mediaStreamRef.current = stream;

      const candidateTypes = [
        'audio/webm;codecs=opus',
        'audio/webm',
        'audio/ogg;codecs=opus',
        'audio/mp4',
      ];
      const chosenType = candidateTypes.find((type) =>
        typeof MediaRecorder.isTypeSupported === 'function' && MediaRecorder.isTypeSupported(type),
      );

      const recorder = chosenType
        ? new MediaRecorder(stream, { mimeType: chosenType })
        : new MediaRecorder(stream);

      mediaRecorderRef.current = recorder;
      audioChunksRef.current = [];
      recordingStartRef.current = Date.now();
      voiceActionAfterStopRef.current = 'preview';

      recorder.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) {
          audioChunksRef.current.push(ev.data);
        }
      };

      recorder.onstop = () => {
        const elapsedMs = Date.now() - recordingStartRef.current;
        const elapsedSec = elapsedMs / 1000;
        const action = voiceActionAfterStopRef.current;
        const mimeType = recorder.mimeType || chosenType || 'audio/webm';
        const chunks = [...audioChunksRef.current];
        audioChunksRef.current = [];
        mediaRecorderRef.current = null;
        cleanupVoiceResources();

        if (action === 'cancel') {
          setVoiceMode('idle');
          setRecordingSeconds(0);
          setRecordingBars(DEFAULT_WAVE_BARS);
          return;
        }

        if (elapsedMs < 1000 || chunks.length === 0) {
          setVoiceMode('idle');
          setRecordingSeconds(0);
          setRecordingBars(DEFAULT_WAVE_BARS);
          setComposerNotice(t.chat.voiceTooShort);
          return;
        }

        const blob = new Blob(chunks, { type: mimeType });
        if (action === 'send') {
          setVoiceMode('idle');
          setRecordingSeconds(0);
          void uploadAndSendVoice(blob, elapsedSec, mimeType);
          return;
        }

        const previewUrl = URL.createObjectURL(blob);
        setRecordedVoice({
          blob,
          previewUrl,
          durationSec: Math.max(1, Math.round(elapsedSec)),
          mimeType,
        });
        setVoiceMode('preview');
      };

      // Realtime waveform analyser
      try {
        const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        if (AudioCtx) {
          const audioCtx = new AudioCtx();
          const source = audioCtx.createMediaStreamSource(stream);
          const analyser = audioCtx.createAnalyser();
          analyser.fftSize = 64;
          source.connect(analyser);
          audioCtxRef.current = audioCtx;
          const dataArray = new Uint8Array(analyser.frequencyBinCount);
          levelTimerRef.current = setInterval(() => {
            analyser.getByteFrequencyData(dataArray);
            const avg = dataArray.reduce((acc, v) => acc + v, 0) / Math.max(1, dataArray.length);
            const normalized = Math.max(18, Math.min(100, Math.round((avg / 140) * 100)));
            setRecordingBars((prev) => [...prev.slice(1), normalized]);
          }, 80);
        }
      } catch {
        // Fallback to static bars if Web Audio API is unavailable
      }

      recorder.start(200);
      setRecordingSeconds(0);
      setVoiceMode('recording');

      recordingTimerRef.current = setInterval(() => {
        const nextSec = Math.floor((Date.now() - recordingStartRef.current) / 1000);
        setRecordingSeconds(nextSec);
        if (nextSec >= MAX_VOICE_DURATION_SEC) {
          setComposerNotice(t.chat.voiceMaxDurationReached);
          stopVoiceRecording('preview');
        }
      }, 250);
    } catch (err: any) {
      cleanupVoiceResources();
      setVoiceMode('idle');
      const errName = err?.name || '';
      if (errName === 'NotAllowedError' || errName === 'PermissionDeniedError') {
        setComposerNotice(t.chat.voicePermissionDenied);
      } else {
        setComposerNotice(t.chat.voiceRecordError);
      }
    }
  }, [
    voiceMode,
    isSubmitting,
    isUploading,
    t.chat.voiceNotSupported,
    t.chat.voiceTooShort,
    t.chat.voiceMaxDurationReached,
    t.chat.voicePermissionDenied,
    t.chat.voiceRecordError,
    cleanupVoiceResources,
    uploadAndSendVoice,
    stopVoiceRecording,
  ]);

  const handleClearAttachment = useCallback(() => {
    if (attachedFile?.previewUrl) {
      revokePreviewUrl(attachedFile.previewUrl);
    }
    setAttachedFile(null);
  }, [attachedFile]);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>, isImageOnly = false) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (file.size > maxStorageBytesForContentType(file.type)) {
      setComposerNotice(t.chat.fileSizeLimit);
      e.target.value = '';
      return;
    }

    if (attachedFile?.previewUrl) {
      revokePreviewUrl(attachedFile.previewUrl);
    }

    const previewUrl = createPreviewUrl(file);
    const isImage = isImageOnly && file.type.startsWith('image/');
    const isVideo = isImageOnly && file.type.startsWith('video/');

    setAttachedFile({
      file,
      previewUrl,
      isImage,
      isVideo,
    });
    e.target.value = '';
  };

  // Mention candidates computation
  const mentionCandidates = React.useMemo(() => {
    if (mentionQuery === null) return [];
    const q = mentionQuery.toLowerCase();
    const list: string[] = [];
    if ('all'.includes(q) || 'mọi người'.includes(q)) {
      list.push('all');
    }
    const names: string[] = [];
    members?.forEach((m: any) => {
      const name = m.nickname || m.user?.profile?.displayName || m.user?.email?.split('@')[0];
      if (name && !names.includes(name)) {
        names.push(name);
      }
    });
    const filtered = names.filter((n) => n.toLowerCase().includes(q));
    return [...list, ...filtered].slice(0, 8);
  }, [mentionQuery, members]);

  useEffect(() => {
    setMentionSelectedIndex(0);
  }, [mentionQuery]);

  const handleSelectMention = (name: string) => {
    if (mentionStartIndex === null) return;
    const cursorPos = textareaRef.current ? textareaRef.current.selectionStart : content.length;
    const before = content.slice(0, mentionStartIndex);
    const after = content.slice(cursorPos);
    const newContent = `${before}@${name} ${after}`;
    setContent(newContent);
    setMentionQuery(null);
    setMentionStartIndex(null);

    // Restore focus and cursor position
    setTimeout(() => {
      if (textareaRef.current) {
        const nextPos = before.length + name.length + 2; // '@' + name + ' '
        textareaRef.current.focus();
        textareaRef.current.setSelectionRange(nextPos, nextPos);
      }
    }, 10);
  };

  const handleContentChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    const val = e.target.value;
    setContent(val);
    if (val.length > 0) {
      reportTyping(true);
    } else {
      reportTyping(false);
    }

    // Auto-save draft if not in editing mode
    if (!editingMessage && channelId) {
      try {
        if (val.trim()) {
          localStorage.setItem(`circle_draft_${channelId}`, val);
        } else {
          localStorage.removeItem(`circle_draft_${channelId}`);
        }
      } catch {}
    }

    // Detect mention trigger (@name query)
    const cursorPos = e.target.selectionStart ?? val.length;
    const textBeforeCursor = val.slice(0, cursorPos);
    const match = textBeforeCursor.match(/(?:^|\s)@([a-zA-Z0-9_\.\u00C0-\u024F\u1EA0-\u1EF9]*)$/);

    if (match) {
      const query = match[1];
      const atIndex = textBeforeCursor.lastIndexOf('@');
      setMentionQuery(query);
      setMentionStartIndex(atIndex);
    } else {
      setMentionQuery(null);
      setMentionStartIndex(null);
    }
  };

  const handleSend = async () => {
    const trimmed = content.trim();
    if (!trimmed && !attachedFile) return;
    if (isSubmitting || isUploading) return;

    setIsSubmitting(true);
    try {
      if (editingMessage) {
        if (trimmed === (editingMessage.content || '').trim()) {
          onCancelEdit?.();
          reportTyping(false);
          setShowEmojiPicker(false);
          setMentionQuery(null);
          setMentionStartIndex(null);
          return;
        }
        if (onSaveEdit) {
          await onSaveEdit(editingMessage.id, trimmed);
        }
        onCancelEdit?.();
        reportTyping(false);
        setShowEmojiPicker(false);
        setMentionQuery(null);
        setMentionStartIndex(null);
        return;
      }

      if (attachedFile) {
        const uploadRes = await uploadMedia({
          folder: 'attachments',
          circleId,
          file: attachedFile.file,
          fileName: attachedFile.file.name,
        });

        await onSendMessage({
          content: trimmed || undefined,
          type: MessageType.FILE,
          fileUrl: !attachedFile.isImage && !attachedFile.isVideo
            ? `${uploadRes.publicUrl}${AS_FILE_FRAGMENT}`
            : uploadRes.publicUrl,
          fileName: attachedFile.file.name,
          fileSize: attachedFile.file.size,
          replyToId: replyingMessage?.id,
        });

        revokePreviewUrl(attachedFile.previewUrl);
        setAttachedFile(null);
      } else {
        await onSendMessage({
          content: trimmed,
          type: MessageType.TEXT,
          replyToId: replyingMessage?.id,
        });
      }

      // Clear draft on successful send
      if (channelId) {
        try {
          localStorage.removeItem(`circle_draft_${channelId}`);
        } catch {}
      }

      setContent('');
      onCancelReply();
      reportTyping(false);
      setShowEmojiPicker(false);
      setMentionQuery(null);
      setMentionStartIndex(null);
    } catch (err: any) {
      setComposerNotice(err?.message || t.chat.sendFailedAlert);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (mentionCandidates.length > 0) {
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        setMentionSelectedIndex((prev) => (prev + 1) % mentionCandidates.length);
        return;
      }
      if (e.key === 'ArrowUp') {
        e.preventDefault();
        setMentionSelectedIndex((prev) => (prev - 1 + mentionCandidates.length) % mentionCandidates.length);
        return;
      }
      if (e.key === 'Enter' || e.key === 'Tab') {
        e.preventDefault();
        handleSelectMention(mentionCandidates[mentionSelectedIndex]);
        return;
      }
      if (e.key === 'Escape') {
        e.preventDefault();
        setMentionQuery(null);
        setMentionStartIndex(null);
        return;
      }
    }

    if (e.key === 'Escape' && editingMessage) {
      e.preventDefault();
      onCancelEdit?.();
      return;
    }

    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      void handleSend();
    }
  };

  const handleAddEmoji = (emoji: string) => {
    setContent((prev) => prev + emoji);
    if (textareaRef.current) {
      textareaRef.current.focus();
    }
  };

  return (
    <div className="pointer-events-none absolute bottom-0 left-0 right-0 z-20 px-3 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] sm:pb-4 flex flex-col items-center bg-gradient-to-t from-white/98 dark:from-circle-dark-surface/98 via-white/80 dark:via-circle-dark-surface/80 to-transparent transition-colors">
      <div className="pointer-events-auto w-full max-w-3xl flex flex-col gap-2">
        {/* Hidden file inputs */}
        <input
          ref={fileInputRef}
          type="file"
          className="hidden"
          onChange={(e) => handleFileChange(e, false)}
        />
        <input
          ref={imageInputRef}
          type="file"
          accept="image/*,video/*"
          className="hidden"
          onChange={(e) => handleFileChange(e, true)}
        />

      {/* Typing Indicator Bar (Stacked smoothly above composer) */}
      {typingUsers.length > 0 && (
        <div className="mb-1 px-3 py-1 rounded-full glass self-start text-[11px] text-circle-slate dark:text-circle-dark-muted flex items-center gap-1.5 animate-pulse shadow-2xs">
          <span className="flex h-1.5 w-1.5 rounded-full bg-circle-primary animate-ping" />
          <span>
            {t.chat.typingIndicator.replace(
              '{names}',
              typingUsers.map((u) => u.userName).join(', '),
            )}
          </span>
        </div>
      )}

      {/* Inline Error / Notice Banner */}
      {(externalError || composerNotice) && (
        <div
          role="alert"
          className="mb-1 flex items-center justify-between gap-2 rounded-xl border border-circle-danger/25 bg-circle-danger/10 backdrop-blur-md px-3 py-2 text-xs text-circle-danger dark:text-circle-dark-danger animate-in fade-in duration-150 shadow-sm"
        >
          <div className="flex items-center gap-2 min-w-0">
            <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
            <span className="font-medium truncate">{externalError || composerNotice}</span>
          </div>
          <button
            type="button"
            onClick={() => {
              if (externalError) onDismissExternalError?.();
              setComposerNotice(null);
            }}
            aria-label={t.common.dismiss}
            className="flex h-5 w-5 items-center justify-center rounded-full hover:bg-circle-danger/15 transition-colors shrink-0"
          >
            <X className="h-3 w-3" />
          </button>
        </div>
      )}

      {/* Inline Recall Confirmation Bar */}
      {pendingRecallId && (
        <div className="mb-1 flex items-center justify-between gap-3 rounded-xl glass border-circle-danger/30 px-3 py-2 text-xs shadow-md animate-in fade-in duration-150">
          <span className="font-medium text-circle-charcoal dark:text-circle-dark-text">
            {t.chat.recallConfirmInline}
          </span>
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              disabled={isRecalling}
              onClick={() => onCancelRecall?.()}
              className="px-2.5 py-1 rounded-lg border border-circle-hairline dark:border-circle-dark-hairline text-circle-slate dark:text-circle-dark-muted hover:bg-circle-wash dark:hover:bg-circle-dark-wash font-semibold transition-colors"
            >
              {t.chat.cancelBtn}
            </button>
            <button
              type="button"
              disabled={isRecalling}
              onClick={() => onConfirmRecall?.()}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-circle-danger hover:bg-circle-danger text-white font-bold transition-colors disabled:opacity-50"
            >
              {isRecalling && <Loader2 className="h-3 w-3 animate-spin" />}
              <span>{t.chat.confirmBtn}</span>
            </button>
          </div>
        </div>
      )}

      {/* Reply Quote Banner */}
      {replyingMessage && (() => {
        const preview = getRichReplyPreviewData(replyingMessage, t);
        return (
          <div className="mb-2 flex items-center justify-between rounded-xl chat-composer-reply-banner px-3 py-1.5 text-xs border animate-in fade-in duration-150">
            <div className="flex items-center gap-2 truncate min-w-0 flex-1">
              {replyAttachment.url ? (
                <img
                  src={replyAttachment.url}
                  alt="preview"
                  loading="lazy"
                  decoding="async"
                  className="w-6 h-6 rounded-md object-cover shrink-0 border border-black/10 dark:border-white/10"
                />
              ) : preview.kind === 'location' ? (
                <MapPin className="h-3.5 w-3.5 text-circle-danger shrink-0" />
              ) : preview.kind === 'poll' ? (
                <BarChart2 className="h-3.5 w-3.5 text-circle-sage dark:text-circle-primary shrink-0" />
              ) : preview.kind === 'calendar' ? (
                <Calendar className="h-3.5 w-3.5 text-circle-sage dark:text-circle-primary shrink-0" />
              ) : preview.kind === 'planning' ? (
                <FileSpreadsheet className="h-3.5 w-3.5 text-circle-success shrink-0" />
              ) : preview.kind === 'moment' ? (
                <Camera className="h-3.5 w-3.5 text-circle-sage dark:text-circle-primary shrink-0" />
              ) : preview.kind === 'image' ? (
                <ImageIcon className="h-3.5 w-3.5 text-circle-sage dark:text-circle-primary shrink-0" />
              ) : preview.kind === 'file' ? (
                <FileText className="h-3.5 w-3.5 text-circle-sage dark:text-circle-primary shrink-0" />
              ) : null}
              <div className="flex items-center gap-1.5 truncate min-w-0">
                <span className="font-semibold chat-composer-reply-author shrink-0">
                  {t.chat.replyingTo.replace(
                    '{name}',
                    replyingMessage.sender?.nickname ||
                      replyingMessage.sender?.user?.profile?.displayName ||
                      t.auth.guest,
                  )}:
                </span>
                <span className="text-circle-slate dark:text-circle-dark-muted truncate opacity-85">
                  {preview.title}
                </span>
              </div>
            </div>
            <button
              type="button"
              onClick={onCancelReply}
              className="flex h-5 w-5 items-center justify-center rounded-full text-circle-slate dark:text-circle-dark-muted hover:bg-circle-hairline hover:text-circle-charcoal transition-colors ml-2 shrink-0"
              title={t.chat.cancelReply}
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        );
      })()}

      {/* Editing Message Banner (CHT-09) */}
      {editingMessage && (
        <div className="mb-2 flex items-center justify-between rounded-xl bg-circle-warning/10 border border-circle-warning/20 px-3 py-1.5 text-xs animate-in fade-in duration-150">
          <div className="flex items-center gap-2 truncate text-circle-warning dark:text-circle-dark-warning">
            <Pencil className="h-3.5 w-3.5 shrink-0" />
            <span className="font-semibold">{t.chat.editingMessage}:</span>
            <span className="text-circle-slate dark:text-circle-dark-muted truncate opacity-85">
              {editingMessage.content}
            </span>
          </div>
          <button
            type="button"
            onClick={onCancelEdit}
            className="flex h-5 w-5 items-center justify-center rounded-full text-circle-slate dark:text-circle-dark-muted hover:bg-circle-hairline hover:text-circle-charcoal transition-colors ml-2 shrink-0"
            title={t.chat.cancelEdit}
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {/* Attached File Preview */}
      {attachedFile && (
        attachedFile.isImage || attachedFile.isVideo ? (
          <div className="mb-2 relative inline-block rounded-xl border border-circle-hairline dark:border-circle-dark-hairline bg-circle-canvas/80 dark:bg-circle-dark-canvas/80 overflow-hidden shadow-sm animate-in fade-in duration-100">
            {attachedFile.isImage ? (
              <img
                src={attachedFile.previewUrl}
                alt="preview"
                loading="lazy"
                decoding="async"
                className="h-20 w-auto max-w-[160px] object-cover block"
              />
            ) : (
              <video
                src={attachedFile.previewUrl}
                preload="metadata"
                controls
                muted
                playsInline
                className="h-24 w-auto max-w-[200px] object-cover bg-black block"
              />
            )}
            <button
              type="button"
              onClick={handleClearAttachment}
              aria-label={t.chat.removeAttachment}
              className="absolute top-1.5 right-1.5 flex h-5 w-5 items-center justify-center rounded-full bg-black/60 text-white hover:bg-black/80 transition-colors"
            >
              <X className="h-3 w-3" />
            </button>
          </div>
        ) : (
          <div className="mb-2 inline-flex items-center gap-2 rounded-xl border border-circle-hairline dark:border-circle-dark-hairline bg-circle-canvas/80 dark:bg-circle-dark-canvas/80 p-2 pr-3 text-xs shadow-sm animate-in fade-in duration-100">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-circle-primary/10 text-circle-sage">
              <FileText className="h-5 w-5" />
            </div>
            <div className="max-w-xs truncate">
              <p className="font-medium text-circle-charcoal dark:text-circle-dark-text truncate">
                {attachedFile.file.name}
              </p>
              <p className="text-[10px] text-circle-slate dark:text-circle-dark-muted">
                {(attachedFile.file.size / 1024).toFixed(1)} KB
              </p>
            </div>
            <button
              type="button"
              onClick={handleClearAttachment}
              aria-label={t.chat.removeAttachment}
              className="ml-2 flex h-5 w-5 items-center justify-center rounded-full text-circle-slate hover:bg-circle-hairline hover:text-circle-charcoal transition-colors"
            >
              <X className="h-3 w-3" />
            </button>
          </div>
        )
      )}

      {/* Comprehensive Full Emoji Picker Modal */}
      {showEmojiPicker && (
        <FullEmojiPickerModal
          isOpen={showEmojiPicker}
          onClose={() => setShowEmojiPicker(false)}
          onSelectEmoji={(emoji) => handleAddEmoji(emoji)}
        />
      )}

      {/* Upload Progress & Stay Notice */}
      {isUploading && (
        <div
          role="status"
          aria-live="polite"
          className="mb-2 rounded-2xl border border-circle-primary/25 bg-circle-primary/10 px-3.5 py-2 text-xs text-circle-charcoal dark:text-circle-dark-text space-y-1.5"
        >
          <div className="flex items-center justify-between gap-2 font-semibold">
            <span className="text-circle-sage dark:text-circle-primary truncate">
              {t.storage.uploading.replace('{percent}', String(progress))}
            </span>
            <span className="text-[11px] font-bold text-circle-sage dark:text-circle-primary shrink-0">
              {progress}%
            </span>
          </div>
          <div className="h-1.5 w-full overflow-hidden rounded-full bg-circle-hairline dark:bg-circle-dark-hairline">
            <div
              className="h-full rounded-full bg-circle-primary transition-all duration-200"
              style={{ width: `${Math.max(5, Math.min(100, progress))}%` }}
            />
          </div>
          <p className="text-[11px] text-circle-slate dark:text-circle-dark-muted">
            {t.storage.loadingStayNotice}
          </p>
        </div>
      )}

      {/* Mention Autocomplete Popup (Minimalism: Name only) */}
      {mentionCandidates.length > 0 && (
        <div className="absolute bottom-full mb-2 left-4 z-30 w-52 max-h-48 overflow-y-auto rounded-xl glass shadow-lg py-1 animate-in fade-in duration-100">
          {mentionCandidates.map((name, idx) => (
            <button
              key={name}
              type="button"
              onMouseDown={(e) => {
                e.preventDefault();
                handleSelectMention(name);
              }}
              className={`w-full text-left px-3 py-1.5 text-xs truncate transition-colors ${
                idx === mentionSelectedIndex
                  ? 'bg-circle-wash dark:bg-circle-dark-wash text-circle-sage dark:text-circle-primary font-semibold'
                  : 'text-circle-charcoal dark:text-circle-dark-text hover:bg-circle-canvas dark:hover:bg-circle-dark-canvas'
              }`}
            >
              @{name}
            </button>
          ))}
        </div>
      )}

      {/* Apple-Style Separated Input Bar: Left Input Capsule + Right Standalone Action Button */}
      <div className="flex items-center gap-2.5 w-full">
        {voiceMode === 'recording' ? (
          <>
            <div
              className="flex-1 flex items-center gap-2.5 rounded-full border border-circle-danger/50 dark:border-circle-dark-danger/40 backdrop-blur-md bg-white/95 dark:bg-circle-dark-surface/95 px-3 py-1.5 min-h-[48px] shadow-2xs"
              role="status"
              aria-live="polite"
            >
              <button
                type="button"
                onClick={() => stopVoiceRecording('cancel')}
                aria-label={t.chat.voiceCancelRecording}
                title={t.chat.voiceCancelRecording}
                className="flex h-8 w-8 items-center justify-center rounded-full text-circle-slate dark:text-circle-dark-muted hover:text-circle-danger hover:bg-circle-danger/10 transition-colors shrink-0 cursor-pointer active:scale-95"
              >
                <Trash2 className="h-4 w-4" />
              </button>

              <div className="flex items-center gap-1.5 shrink-0">
                <span className="h-2.5 w-2.5 rounded-full bg-circle-danger animate-pulse" />
                <span className="text-xs sm:text-sm font-semibold tabular-nums text-circle-charcoal dark:text-circle-dark-text">
                  {formatVoiceDuration(recordingSeconds)}
                </span>
              </div>

              <div className="flex flex-1 items-center gap-[3px] h-7 px-1 overflow-hidden">
                {recordingBars.map((level, idx) => (
                  <span
                    key={idx}
                    style={{ height: `${Math.max(5, Math.round(level * 0.24))}px` }}
                    className="flex-1 rounded-full bg-circle-danger/75 dark:bg-circle-dark-danger/80 transition-all duration-75"
                  />
                ))}
              </div>

              <button
                type="button"
                onClick={() => stopVoiceRecording('preview')}
                aria-label={t.chat.voiceStopRecording}
                title={t.chat.voiceStopRecording}
                className="flex h-8 w-8 items-center justify-center rounded-full bg-circle-wash dark:bg-circle-dark-wash text-circle-charcoal dark:text-circle-dark-text hover:bg-circle-hairline dark:hover:bg-circle-dark-border transition-colors shrink-0 cursor-pointer active:scale-95"
              >
                <Square className="h-3.5 w-3.5 fill-current" />
              </button>
            </div>

            <button
              type="button"
              onClick={() => stopVoiceRecording('send')}
              disabled={isSubmitting || isUploading}
              className="flex h-12 w-12 items-center justify-center rounded-full shrink-0 transition-all active:scale-95 chat-composer-send-btn-active shadow-sm cursor-pointer"
              aria-label={t.chat.voiceSendAction}
              title={t.chat.voiceSendAction}
            >
              {isSubmitting || isUploading ? (
                <Loader2 className="h-5 w-5 animate-spin text-current" />
              ) : (
                <Send className="h-5 w-5" />
              )}
            </button>
          </>
        ) : voiceMode === 'preview' && recordedVoice ? (
          <>
            <div className="flex-1 flex items-center gap-2 rounded-full border border-circle-primary/40 dark:border-circle-dark-primary/40 backdrop-blur-md bg-white/95 dark:bg-circle-dark-surface/95 px-3 py-1.5 min-h-[48px] shadow-2xs">
              <button
                type="button"
                onClick={clearRecordedVoice}
                disabled={isSubmitting || isUploading}
                aria-label={t.chat.voiceCancelRecording}
                title={t.chat.voiceCancelRecording}
                className="flex h-8 w-8 items-center justify-center rounded-full text-circle-slate dark:text-circle-dark-muted hover:text-circle-danger hover:bg-circle-danger/10 transition-colors shrink-0 cursor-pointer active:scale-95 disabled:opacity-50"
              >
                <Trash2 className="h-4 w-4" />
              </button>

              <VoiceMessagePlayer
                src={recordedVoice.previewUrl}
                durationSeconds={recordedVoice.durationSec}
                isPreview
                compact
              />
            </div>

            <button
              type="button"
              onClick={() =>
                void uploadAndSendVoice(
                  recordedVoice.blob,
                  recordedVoice.durationSec,
                  recordedVoice.mimeType,
                )
              }
              disabled={isSubmitting || isUploading}
              className="flex h-12 w-12 items-center justify-center rounded-full shrink-0 transition-all active:scale-95 chat-composer-send-btn-active shadow-sm cursor-pointer disabled:opacity-60"
              aria-label={t.chat.voiceSendAction}
              title={t.chat.voiceSendAction}
            >
              {isSubmitting || isUploading ? (
                <Loader2 className="h-5 w-5 animate-spin text-current" />
              ) : (
                <Send className="h-5 w-5" />
              )}
            </button>
          </>
        ) : (
          <>
        {/* Left Input Capsule: (+) icon, Image icon, Text field, and Sticker/Emoji on far right */}
        <div
          className="flex-1 min-w-0 flex items-center gap-1.5 sm:gap-2 rounded-full border border-circle-hairline dark:border-circle-dark-hairline backdrop-blur-md bg-white/90 dark:bg-circle-dark-surface/90 px-2.5 sm:px-3 py-1.5 min-h-[44px] sm:min-h-[48px] transition-all shadow-2xs"
        >
          {/* Action 1: (+) Outline Neutral Plus Button with Context Menu */}
          <div className="relative" ref={plusMenuRef}>
            <button
              type="button"
              onClick={() => setIsPlusMenuOpen(!isPlusMenuOpen)}
              className={`flex h-7 w-7 items-center justify-center rounded-full border transition-all shrink-0 active:scale-95 ${
                isPlusMenuOpen
                  ? 'border-circle-primary bg-circle-primary text-circle-charcoal shadow-2xs'
                  : 'border-transparent bg-white/60 dark:bg-circle-dark-surface/60 text-circle-slate dark:text-circle-dark-muted hover:text-circle-primary dark:hover:text-circle-dark-primary hover:border-circle-primary hover:bg-circle-primary/10'
              }`}
              title={t.chat.attachFile}
              aria-label={t.chat.attachFile}
              aria-expanded={isPlusMenuOpen}
              aria-haspopup="menu"
            >
              <Plus className={`h-4 w-4 stroke-[2.2] transition-transform ${isPlusMenuOpen ? 'rotate-45' : ''}`} />
            </button>

            {/* Attachment / Action Popover Menu */}
            {isPlusMenuOpen && (
              <div role="menu" className="absolute bottom-full left-0 mb-3 w-56 rounded-2xl bg-white/95 dark:bg-circle-dark-elevated/95 backdrop-blur-xl border border-circle-hairline dark:border-circle-dark-hairline p-1.5 shadow-xl animate-in zoom-in-95 duration-150 z-30 flex flex-col gap-1">
                <button
                  type="button"
                  onClick={() => {
                    setIsPlusMenuOpen(false);
                    fileInputRef.current?.click();
                  }}
                  className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-xs font-semibold text-circle-charcoal dark:text-circle-dark-text bg-white dark:bg-circle-dark-surface border border-transparent hover:border-circle-primary hover:bg-circle-primary/5 dark:hover:border-circle-primary dark:hover:bg-circle-primary/10 transition-all text-left group cursor-pointer active:scale-[0.98]"
                >
                  <FileText className="w-4 h-4 text-circle-slate dark:text-circle-dark-muted group-hover:text-circle-primary dark:group-hover:text-circle-dark-primary shrink-0 transition-colors" />
                  <span className="group-hover:text-circle-primary dark:group-hover:text-circle-dark-primary transition-colors">{t.chat.attachFile}</span>
                </button>

                {circleId && (
                  <>
                    <button
                      type="button"
                      onClick={() => {
                        setIsPlusMenuOpen(false);
                        setIsCreateEventOpen(true);
                      }}
                      className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-xs font-semibold text-circle-charcoal dark:text-circle-dark-text bg-white dark:bg-circle-dark-surface border border-transparent hover:border-circle-primary hover:bg-circle-primary/5 dark:hover:border-circle-primary dark:hover:bg-circle-primary/10 transition-all text-left group cursor-pointer active:scale-[0.98]"
                    >
                      <Calendar className="w-4 h-4 text-circle-slate dark:text-circle-dark-muted group-hover:text-circle-primary dark:group-hover:text-circle-dark-primary shrink-0 transition-colors" />
                      <span className="group-hover:text-circle-primary dark:group-hover:text-circle-dark-primary transition-colors">{t.collab.createEventTitle}</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setIsPlusMenuOpen(false);
                        setIsCreatePollOpen(true);
                      }}
                      className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-xs font-semibold text-circle-charcoal dark:text-circle-dark-text bg-white dark:bg-circle-dark-surface border border-transparent hover:border-circle-primary hover:bg-circle-primary/5 dark:hover:border-circle-primary dark:hover:bg-circle-primary/10 transition-all text-left group cursor-pointer active:scale-[0.98]"
                    >
                      <Vote className="w-4 h-4 text-circle-slate dark:text-circle-dark-muted group-hover:text-circle-primary dark:group-hover:text-circle-dark-primary shrink-0 transition-colors" />
                      <span className="group-hover:text-circle-primary dark:group-hover:text-circle-dark-primary transition-colors">{t.collab.createPoll}</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setIsPlusMenuOpen(false);
                        setIsLiveWheelSetupOpen(true);
                      }}
                      className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-xs font-semibold text-circle-charcoal dark:text-circle-dark-text bg-white dark:bg-circle-dark-surface border border-transparent hover:border-circle-primary hover:bg-circle-primary/5 dark:hover:border-circle-primary dark:hover:bg-circle-primary/10 transition-all text-left group cursor-pointer active:scale-[0.98]"
                    >
                      <Compass className="w-4 h-4 text-circle-slate dark:text-circle-dark-muted group-hover:text-circle-primary dark:group-hover:text-circle-dark-primary shrink-0 transition-colors" />
                      <span className="group-hover:text-circle-primary dark:group-hover:text-circle-dark-primary transition-colors">
                        {t.luckyWheel.createRandomWheel}
                      </span>
                    </button>
                  </>
                )}

                <button
                  type="button"
                  disabled={isLocating}
                  onClick={handleSendLocation}
                  className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-xs font-semibold text-circle-charcoal dark:text-circle-dark-text bg-white dark:bg-circle-dark-surface border border-transparent hover:border-circle-primary hover:bg-circle-primary/5 dark:hover:border-circle-primary dark:hover:bg-circle-primary/10 transition-all text-left group disabled:opacity-50 cursor-pointer active:scale-[0.98]"
                >
                  {isLocating ? (
                    <Loader2 className="w-4 h-4 animate-spin text-circle-slate shrink-0" />
                  ) : (
                    <MapPin className="w-4 h-4 text-circle-slate dark:text-circle-dark-muted group-hover:text-circle-primary dark:group-hover:text-circle-dark-primary shrink-0 transition-colors" />
                  )}
                  <span className="group-hover:text-circle-primary dark:group-hover:text-circle-dark-primary transition-colors">{isLocating ? t.collab.locationRetrieving : t.collab.sendStaticLocation}</span>
                </button>
              </div>
            )}
          </div>

          {/* Action 2: Image / Photo Icon */}
          <button
            type="button"
            onClick={() => imageInputRef.current?.click()}
            className="flex h-7 w-7 items-center justify-center text-circle-slate dark:text-circle-dark-muted hover:text-circle-charcoal dark:hover:text-circle-dark-text transition-colors shrink-0 active:scale-95"
            title={t.chat.attachImage}
          >
            <ImageIcon className="h-5 w-5" />
          </button>

          {/* Text Area (Flex-1) */}
          <textarea
            ref={textareaRef}
            rows={1}
            value={content}
            onChange={handleContentChange}
            onKeyDown={handleKeyDown}
            placeholder={t.chat.composerPlaceholder.replace('{channel}', channelName)}
            className="flex-1 max-h-28 resize-none bg-transparent py-1.5 text-xs sm:text-sm text-circle-charcoal dark:text-circle-dark-text placeholder:text-circle-slate dark:placeholder:text-circle-dark-muted focus:outline-none leading-relaxed"
          />

          {/* Action 3: Emoji / Sticker Button (Far right inside capsule) */}
          <button
            type="button"
            onClick={() => setShowEmojiPicker(!showEmojiPicker)}
            className={`flex h-7 w-7 items-center justify-center transition-colors shrink-0 active:scale-95 ${
              showEmojiPicker
                ? 'text-circle-sage dark:text-circle-primary font-bold'
                : 'text-circle-slate dark:text-circle-dark-muted hover:text-circle-charcoal dark:hover:text-circle-dark-text'
            }`}
            title={t.chat.reactAction}
          >
            <Smile className="h-5 w-5" />
          </button>
        </div>

        {/* Right Standalone Action Button: Save (when editing) vs Mic (when empty) vs Send (when typing) */}
        <button
          type="button"
          onClick={
            content.trim() || attachedFile
              ? handleSend
              : () => void startVoiceRecording()
          }
          disabled={(content.trim() || attachedFile) ? (isSubmitting || isUploading) : false}
          className={`flex h-12 w-12 items-center justify-center rounded-full shrink-0 transition-all active:scale-95 cursor-pointer ${
            editingMessage
              ? 'bg-circle-warning text-white shadow-sm hover:bg-circle-warning'
              : content.trim() || attachedFile
              ? 'chat-composer-send-btn-active shadow-sm'
              : 'backdrop-blur-md bg-white/90 dark:bg-circle-dark-surface/90 border border-circle-hairline dark:border-circle-dark-hairline shadow-2xs text-circle-slate dark:text-circle-dark-muted hover:text-circle-charcoal dark:hover:text-circle-dark-text hover:bg-circle-canvas dark:hover:bg-circle-dark-canvas'
          }`}
          aria-label={editingMessage ? t.chat.saveEdit : (content.trim() || attachedFile) ? t.chat.sendBtn : t.chat.recordVoiceMessage}
          title={editingMessage ? t.chat.saveEdit : (content.trim() || attachedFile) ? t.chat.sendBtn : t.chat.recordVoiceMessage}
        >
          {editingMessage ? (
            isSubmitting ? (
              <Loader2 className="h-5 w-5 animate-spin text-white" />
            ) : (
              <Check className="h-5 w-5 text-white" />
            )
          ) : content.trim() || attachedFile ? (
            isSubmitting || isUploading ? (
              <Loader2 className="h-5 w-5 animate-spin text-current" />
            ) : (
              <Send className="h-5 w-5" />
            )
          ) : (
            <Mic className="h-5 w-5 text-circle-slate dark:text-circle-dark-muted" />
          )}
        </button>
          </>
        )}
      </div>

      {circleId && (
        <>
          {isCreateEventOpen && (
            <CreateEventChatModal
              isOpen={isCreateEventOpen}
              onClose={() => setIsCreateEventOpen(false)}
              circleId={circleId}
            />
          )}
          {isCreatePollOpen && (
            <CreatePollChatModal
              isOpen={isCreatePollOpen}
              onClose={() => setIsCreatePollOpen(false)}
              circleId={circleId}
              onPollCreated={handlePollCreated}
            />
          )}
          {isLiveWheelSetupOpen && (
            <LiveWheelPickerModal
              isOpen={isLiveWheelSetupOpen}
              onClose={() => setIsLiveWheelSetupOpen(false)}
              circleId={circleId}
              channelId={channelId}
            />
          )}
        </>
      )}
      </div>
    </div>
  );
};

