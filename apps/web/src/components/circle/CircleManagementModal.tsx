'use client';

import React, { useState, useEffect, useRef } from 'react';
import {
  X,
  MessageSquare,
  Users,
  UserX,
  LogOut,
  Crown,
  Copy,
  Check,
  AlertTriangle,
  Image as ImageIcon,
  Save,
  Link as LinkIcon,
  Share2,
  Pencil,
  Sliders,
  UserPlus,
  Bell,
  BellOff,
  Eye,
  EyeOff,
  Flag,
  HelpCircle,
  Search,
  ChevronRight,
  UserCheck,
  Camera,
  Upload,
  Loader2,
  Phone,
  Video,
  Shield,
  ShieldCheck,
  Bot,
  Keyboard,
  UserMinus,
  VolumeX,
  Volume2,
  Trash2,
  Palette,
  MoreVertical,
} from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { useLanguageStore } from '@/stores/language.store';
import { useCircleStore } from '@/stores/circle.store';
import { useSoundStore } from '@/stores/sound.store';
import { sendCircleThemeUpdate } from '@/lib/socket';
import {
  useCircleDetailQuery,
  useCircleMembersQuery,
  useCircleJoinRequestsQuery,
  useUpdateCircleMutation,
  useRemoveMemberMutation,
  useLeaveCircleMutation,
  useTransferOwnershipMutation,
  useReviewJoinRequestMutation,
  useUpdateMemberNicknameMutation,
  useAddCircleMembersMutation,
  useDeleteCircleMutation,
  useCreateReportMutation,
} from '@/hooks/use-circle-queries';
import { useClearChatMutation } from '@/hooks/use-chat-queries';
import { useUploadMedia } from '@/hooks/use-upload-media';
import { createPreviewUrl, revokePreviewUrl } from '@/lib/image-optimizer';
import { apiRequest } from '@/lib/api';
import { useQueryClient } from '@tanstack/react-query';
import {
  CIRCLE_MIN_MEMBERS,
  CIRCLE_MAX_MEMBERS,
  buildCircleInviteLink,
  getEffectiveCircleCapacity,
  getActiveCircleMute,
  MessageBubbleThemes,
  MessageTheme,
} from '@circle/shared';
import {
  CircleNotificationSettings,
  CircleMuteDuration,
  UpdateCircleNotificationSettingsInput,
  MemberRole,
  PublicUserEntity,
  ClearChatMode,
  ModerationReason,
} from '@circle/types';
import { ConfirmModal } from '../ui/ConfirmModal';
import { ClearChatModal } from '../chat/ClearChatModal';
import { CircleMemberPicker } from './CircleMemberPicker';
import { Avatar } from '../ui/Avatar';
import { MediaPreviewModal } from '../ui/MediaPreviewModal';
import { SquareImageCropper } from '../ui/SquareImageCropper';

type TabType = 'chatInfo' | 'members' | 'privacySupport' | 'circleSettings' | 'supportReports';
type MembersSubTab = 'roster' | 'requests';

export const CircleManagementModal: React.FC = () => {
  const { user } = useAuth();
  const t = useLanguageStore((s) => s.t);
  const activeCircle = useCircleStore((s) => s.activeCircle);
  const isManageModalOpen = useCircleStore((s) => s.isManageModalOpen);
  const manageActiveTab = useCircleStore((s) => s.manageActiveTab);
  const setManageModalOpen = useCircleStore((s) => s.setManageModalOpen);
  const setActiveCircle = useCircleStore((s) => s.setActiveCircle);
  const soundEnabled = useSoundStore((s) => s.soundEnabled);
  const toggleSound = useSoundStore((s) => s.toggleSound);

  const { uploadMedia, isUploading: isUploadingMedia } = useUploadMedia();
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Normalize initial tab
  const getInitialTab = (): TabType => {
    if (manageActiveTab === 'members' || manageActiveTab === 'requests') return 'members';
    if (manageActiveTab === 'privacySupport') return 'privacySupport';
    if (manageActiveTab === 'supportReports') return 'supportReports';
    if (manageActiveTab === 'circleSettings') {
      return 'circleSettings';
    }
    return 'chatInfo';
  };

  const [activeTab, setActiveTab] = useState<TabType>('chatInfo');
  const [membersSubTab, setMembersSubTab] = useState<MembersSubTab>('roster');
  const [copiedCode, setCopiedCode] = useState<string | null>(null);
  const [copiedLink, setCopiedLink] = useState<boolean>(false);
  const [sharedDone, setSharedDone] = useState<boolean>(false);
  const [confirmKickMemberId, setConfirmKickMemberId] = useState<string | null>(null);
  const [confirmTransferMemberId, setConfirmTransferMemberId] = useState<string | null>(null);
  const [confirmLeave, setConfirmLeave] = useState<boolean>(false);
  const [confirmDeleteCircle, setConfirmDeleteCircle] = useState<boolean>(false);
  const [isClearChatModalOpen, setIsClearChatModalOpen] = useState<boolean>(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [themeSuccessNotice, setThemeSuccessNotice] = useState<boolean>(false);

  // Tab 1: Chat Info view / edit state
  const [isEditingChatInfo, setIsEditingChatInfo] = useState<boolean>(false);
  const [formName, setFormName] = useState('');
  const [formAvatar, setFormAvatar] = useState('');
  const [previewCircleAvatarOpen, setPreviewCircleAvatarOpen] = useState(false);
  const [previewCircleMenuOpen, setPreviewCircleMenuOpen] = useState(false);
  const previewCircleMenuRef = useRef<HTMLDivElement>(null);
  const [pendingAvatarCrop, setPendingAvatarCrop] = useState<{ file: File; url: string } | null>(null);

  // Nickname Editing State
  const [editingMemberId, setEditingMemberId] = useState<string | null>(null);
  const [viewingMember, setViewingMember] = useState<any | null>(null);
  const [previewMemberAvatar, setPreviewMemberAvatar] = useState<{ url: string; name: string } | null>(null);
  const [nicknameInput, setNicknameInput] = useState<string>('');

  // Add Member State
  const [isAddMemberOpen, setIsAddMemberOpen] = useState(false);
  const [selectedAddUsers, setSelectedAddUsers] = useState<PublicUserEntity[]>([]);

  // Tab 3: Section 1 - Thông báo (Notifications)
  const [notificationBusy, setNotificationBusy] = useState(false);
  const [isChatMuted, setIsChatMuted] = useState<boolean>(false);
  const [muteDuration, setMuteDuration] = useState<string>('8h');
  const [messageNotificationLevel, setMessageNotificationLevel] = useState<'all' | 'mentions' | 'none'>('all');
  const [isCallsMuted, setIsCallsMuted] = useState<boolean>(false);
  const [mutedMemberIds, setMutedMemberIds] = useState<string[]>([]);
  const [isManageMutedMembersOpen, setIsManageMutedMembersOpen] = useState<boolean>(false);
  const [memberMuteSearch, setMemberMuteSearch] = useState<string>('');

  // Tab 3: Section 2 - Quyền riêng tư (Privacy)
  const [readReceipts, setReadReceipts] = useState<boolean>(true);
  const [showTypingIndicator, setShowTypingIndicator] = useState<boolean>(true);
  const [allowAiProcessing, setAllowAiProcessing] = useState<boolean>(true);

  // Tab 3: Section 3 - Hỗ trợ & Báo cáo (Support & Reports)
  const queryClient = useQueryClient();
  const [isReportOpen, setIsReportOpen] = useState(false);
  const [reportReason, setReportReason] = useState<ModerationReason>('SPAM');
  const [customReportText, setCustomReportText] = useState('');
  const [reportFieldError, setReportFieldError] = useState<string | null>(null);
  const [isSubmittingReport, setIsSubmittingReport] = useState(false);

  const [isReportUserOpen, setIsReportUserOpen] = useState(false);
  const [reportedUserId, setReportedUserId] = useState('');
  const [reportUserReason, setReportUserReason] = useState<ModerationReason>('HARASSMENT');
  const [customReportUserText, setCustomReportUserText] = useState('');
  const [reportUserFieldError, setReportUserFieldError] = useState<string | null>(null);
  const [isSubmittingUserReport, setIsSubmittingUserReport] = useState(false);

  const [isHelpOpen, setIsHelpOpen] = useState(false);

  // Tab 4: Circle-level settings
  const [formIsPrivate, setFormIsPrivate] = useState(false);
  const [formMaxMembers, setFormMaxMembers] = useState<number>(CIRCLE_MAX_MEMBERS);
  const [capacityInput, setCapacityInput] = useState<string>(String(CIRCLE_MAX_MEMBERS));
  const [formThemeColor, setFormThemeColor] = useState<MessageTheme>('sage');

  const prevModalOpenRef = useRef(false);
  const prevCircleIdRef = useRef<string | null>(null);

  // Sync tab & form values when opened or activeCircle changes
  useEffect(() => {
    if (isManageModalOpen && activeCircle) {
      const isOpening = !prevModalOpenRef.current || prevCircleIdRef.current !== activeCircle.id;
      prevModalOpenRef.current = isManageModalOpen;
      prevCircleIdRef.current = activeCircle.id;

      if (isOpening) {
        setActiveTab(getInitialTab());
        if (manageActiveTab === 'requests') {
          setMembersSubTab('requests');
        } else {
          setMembersSubTab('roster');
        }
        setErrorMessage(null);
        setSuccessMessage(null);
        setThemeSuccessNotice(false);
        setIsEditingChatInfo(false);
        setEditingMemberId(null);
        setIsAddMemberOpen(false);
        setSelectedAddUsers([]);
        setIsClearChatModalOpen(false);
        setIsReportOpen(false);
        setCustomReportText('');
        setReportFieldError(null);
        setIsReportUserOpen(false);
        setReportedUserId('');
        setCustomReportUserText('');
        setReportUserFieldError(null);
        setIsHelpOpen(false);
        setIsManageMutedMembersOpen(false);
        setMemberMuteSearch('');
        setFormName(activeCircle.name || '');
        setFormAvatar(activeCircle.avatarUrl || '');
        setFormIsPrivate(Boolean(activeCircle.isPrivate));
        const effectiveCapacity = getEffectiveCircleCapacity(activeCircle.maxMembers);
        setFormMaxMembers(effectiveCapacity);
        setCapacityInput(String(effectiveCapacity));
        setFormThemeColor(((activeCircle as any).themeColor as MessageTheme) || 'sage');

        // Load personal preferences from localStorage if available
        try {
          const storedReceipts = localStorage.getItem(`circle_${activeCircle.id}_read_receipts`);
          if (storedReceipts !== null) setReadReceipts(storedReceipts === 'true');

          const storedTyping = localStorage.getItem(`circle_${activeCircle.id}_typing_indicator`);
          if (storedTyping !== null) setShowTypingIndicator(storedTyping === 'true');

          const storedAi = localStorage.getItem(`circle_${activeCircle.id}_ai_processing`);
          if (storedAi !== null) setAllowAiProcessing(storedAi === 'true');

          const storedCallsMuted = localStorage.getItem(`circle_${activeCircle.id}_calls_muted`);
          if (storedCallsMuted !== null) setIsCallsMuted(storedCallsMuted === 'true');

          const storedMutedMembers = localStorage.getItem(`circle_${activeCircle.id}_muted_members`);
          if (storedMutedMembers) {
            try {
              setMutedMemberIds(JSON.parse(storedMutedMembers));
            } catch {}
          }
        } catch {
          // Ignore localStorage error
        }
      }
    } else {
      prevModalOpenRef.current = false;
    }
  }, [isManageModalOpen, manageActiveTab, activeCircle]);

  const circleId = activeCircle?.id || '';

  const { data: circleDetail } = useCircleDetailQuery(isManageModalOpen && circleId ? circleId : null);
  const { data: members = [], isLoading: isLoadingMembers } = useCircleMembersQuery(circleId);

  const generalChannelId =
    circleDetail?.channels?.[0]?.id || (activeCircle as any)?.channels?.[0]?.id || '';
  const clearChatMutation = useClearChatMutation(generalChannelId);

  const currentMember = members.find((m) => m.userId === user?.id);
  const isOwner =
    currentMember?.role === MemberRole.OWNER ||
    activeCircle?.role === MemberRole.OWNER ||
    (activeCircle as any)?.creatorId === user?.id ||
    (activeCircle as any)?.ownerId === user?.id;

  const { data: joinRequests = [] } = useCircleJoinRequestsQuery(circleId, isOwner);

  // Active Invite Code & Link
  const currentInviteCode = activeCircle?.inviteCode || '';
  const webOrigin =
    process.env.NEXT_PUBLIC_APP_URL?.trim() ||
    (typeof window !== 'undefined' ? window.location.origin : 'https://joincircle.live');
  const inviteLink = buildCircleInviteLink(currentInviteCode, webOrigin);

  // Mutations
  const updateCircleMutation = useUpdateCircleMutation(circleId);
  const removeMemberMutation = useRemoveMemberMutation(circleId);
  const leaveCircleMutation = useLeaveCircleMutation(circleId);
  const transferOwnershipMutation = useTransferOwnershipMutation(circleId);
  const reviewRequestMutation = useReviewJoinRequestMutation(circleId);
  const updateNicknameMutation = useUpdateMemberNicknameMutation(circleId);
  const addMembersMutation = useAddCircleMembersMutation(circleId);
  const deleteCircleMutation = useDeleteCircleMutation(circleId);
  const createReportMutation = useCreateReportMutation(circleId);

  const handleCopyCode = (code: string) => {
    void navigator.clipboard.writeText(code);
    setCopiedCode(code);
    setTimeout(() => setCopiedCode(null), 2000);
  };

  const handleCopyLink = () => {
    void navigator.clipboard.writeText(inviteLink);
    setCopiedLink(true);
    setTimeout(() => setCopiedLink(false), 2000);
  };

  const handleShare = async () => {
    if (typeof navigator !== 'undefined' && navigator.share && activeCircle) {
      try {
        await navigator.share({
          title: `CIRCLE - ${activeCircle.name}`,
          text: t.circle.sharedContentText.replace('{name}', activeCircle.name),
          url: inviteLink,
        });
        setSharedDone(true);
        setTimeout(() => setSharedDone(false), 2000);
        return;
      } catch {
        // User cancelled native share dialog, fallback to copy link
      }
    }
    handleCopyLink();
  };

  const clearPendingAvatarCrop = () => {
    if (pendingAvatarCrop) {
      revokePreviewUrl(pendingAvatarCrop.url);
      setPendingAvatarCrop(null);
    }
  };

  // Tab 1: Select avatar file from device and open 1:1 square cropper
  const handleAvatarFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (pendingAvatarCrop) {
      revokePreviewUrl(pendingAvatarCrop.url);
    }

    setErrorMessage(null);
    setPendingAvatarCrop({
      file,
      url: createPreviewUrl(file),
    });

    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const handleConfirmAvatarCrop = async (croppedFile: File) => {
    clearPendingAvatarCrop();
    try {
      setErrorMessage(null);
      const res = await uploadMedia({
        file: croppedFile,
        folder: 'avatars',
      });
      if (res?.publicUrl) {
        await updateCircleMutation.mutateAsync({
          avatarUrl: res.publicUrl,
        });
        setFormAvatar(res.publicUrl);
        setSuccessMessage(t.auth.avatarUpdatedSuccess);
        setTimeout(() => setSuccessMessage(null), 2500);
      }
    } catch (err: any) {
      setErrorMessage(err.message || t.circle.avatarUploadError);
    }
  };

  // Tab 1: Save Chat Information (Name only)
  const handleSaveChatInfo = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);
    setSuccessMessage(null);

    if (!formName.trim() || formName.trim().length < 2) {
      setErrorMessage(t.validation.circleNameMinLength);
      return;
    }

    try {
      await updateCircleMutation.mutateAsync({
        name: formName.trim(),
      });
      setIsEditingChatInfo(false);
      setSuccessMessage(t.circle.savedSuccess);
      setTimeout(() => setSuccessMessage(null), 3000);
    } catch (err: any) {
      setErrorMessage(err.message || t.circle.createError);
    }
  };

  const handleCancelEditChatInfo = () => {
    clearPendingAvatarCrop();
    setFormName(activeCircle?.name || '');
    setFormAvatar(activeCircle?.avatarUrl || '');
    setIsEditingChatInfo(false);
    setErrorMessage(null);
  };

  // Tab 4: Instant Auto-Save Circle-Level Settings (isPrivate, maxMembers)
  const handleToggleApproval = async () => {
    if (!isOwner) return;
    const next = !formIsPrivate;
    setFormIsPrivate(next);
    setErrorMessage(null);
    try {
      await updateCircleMutation.mutateAsync({
        isPrivate: next,
      });
    } catch (err: any) {
      setFormIsPrivate(!next);
      setErrorMessage(err?.message || t.circle.createError);
    }
  };

  const handleCustomCapacityChange = (val: string) => {
    setCapacityInput(val);
    const parsed = Number.parseInt(val, 10);
    if (!Number.isNaN(parsed)) {
      setFormMaxMembers(parsed);
    }
  };

  const handleCustomCapacityBlur = async () => {
    if (!isOwner) return;
    setErrorMessage(null);
    const minAllowed = Math.max(CIRCLE_MIN_MEMBERS, members.length);
    const parsed = Number.parseInt(capacityInput.trim(), 10);
    const clamped = Number.isNaN(parsed)
      ? Math.max(minAllowed, formMaxMembers)
      : Math.min(Math.max(parsed, minAllowed), CIRCLE_MAX_MEMBERS);

    setFormMaxMembers(clamped);
    setCapacityInput(String(clamped));
    try {
      await updateCircleMutation.mutateAsync({
        maxMembers: clamped,
      });
    } catch (err: any) {
      const fallback = getEffectiveCircleCapacity(activeCircle?.maxMembers);
      setFormMaxMembers(fallback);
      setCapacityInput(String(fallback));
      setErrorMessage(err?.message || t.circle.createError);
    }
  };

  const handleThemeColorChange = async (color: MessageTheme) => {
    setFormThemeColor(color);
    if (activeCircle) {
      setActiveCircle({ ...activeCircle, themeColor: color });
    }
    if (circleId) {
      sendCircleThemeUpdate(circleId, color);
    }
    try {
      await updateCircleMutation.mutateAsync({
        themeColor: color,
      });
      setThemeSuccessNotice(true);
      setTimeout(() => setThemeSuccessNotice(false), 2500);
    } catch (err: any) {
      setErrorMessage(err?.message || t.circle.themeUpdateError);
    }
  };

  // Tab 2: Nickname handling
  const handleStartEditNickname = (memberId: string, currentNickname?: string | null) => {
    setEditingMemberId(memberId);
    setNicknameInput(currentNickname || '');
  };

  const handleSaveNickname = async (memberId: string) => {
    setErrorMessage(null);
    try {
      await updateNicknameMutation.mutateAsync({
        memberId,
        nickname: nicknameInput.trim() || null,
      });
      setEditingMemberId(null);
      setSuccessMessage(t.circle.nicknameUpdated);
      setTimeout(() => setSuccessMessage(null), 3000);
    } catch (err: any) {
      setErrorMessage(err.message || t.circle.createError);
    }
  };

  // Tab 2: Add Members Flow
  const handleConfirmAddMembers = async () => {
    if (selectedAddUsers.length === 0) return;
    setErrorMessage(null);
    try {
      await addMembersMutation.mutateAsync(selectedAddUsers.map((u) => u.id));
      setIsAddMemberOpen(false);
      setSelectedAddUsers([]);
      setSuccessMessage(t.circle.addMembersSuccess);
      setTimeout(() => setSuccessMessage(null), 3000);
    } catch (err: any) {
      setErrorMessage(err.message || t.circle.createError);
    }
  };

  // Tab 2: Member Management Actions
  const handleKickMember = async (memberId: string) => {
    setErrorMessage(null);
    try {
      await removeMemberMutation.mutateAsync(memberId);
      setConfirmKickMemberId(null);
    } catch (err: any) {
      setErrorMessage(err.message || t.circle.createError);
    }
  };

  const handleTransferOwnership = async (newOwnerMemberId: string) => {
    setErrorMessage(null);
    try {
      await transferOwnershipMutation.mutateAsync(newOwnerMemberId);
      setConfirmTransferMemberId(null);
    } catch (err: any) {
      setErrorMessage(err.message || t.circle.createError);
    }
  };

  const handleLeaveCircle = async () => {
    setErrorMessage(null);
    try {
      await leaveCircleMutation.mutateAsync();
      setConfirmLeave(false);
      setManageModalOpen(false);
    } catch (err: any) {
      setErrorMessage(err.message || t.circle.createError);
    }
  };

  const handleDeleteCircle = async () => {
    setErrorMessage(null);
    try {
      await deleteCircleMutation.mutateAsync();
      setConfirmDeleteCircle(false);
      setManageModalOpen(false);
    } catch (err: any) {
      setErrorMessage(err.message || t.circle.createError);
    }
  };

  const handleClearChat = async (mode: ClearChatMode) => {
    if (!generalChannelId) return;
    setErrorMessage(null);
    try {
      await clearChatMutation.mutateAsync({ mode });
      setIsClearChatModalOpen(false);
      setSuccessMessage(t.chat.clearChatSuccess);
      setTimeout(() => setSuccessMessage(null), 3000);
    } catch (err: any) {
      setErrorMessage(err?.message || t.chat.clearChatError);
    }
  };

  const handleReviewRequest = async (requestId: string, status: 'APPROVED' | 'REJECTED') => {
    setErrorMessage(null);
    try {
      await reviewRequestMutation.mutateAsync({ requestId, status });
    } catch (err: any) {
      setErrorMessage(err.message || t.circle.createError);
    }
  };

  // Tab 3: Personal Settings Handlers (Silent update)
  const handleToggleReadReceipts = () => {
    const next = !readReceipts;
    setReadReceipts(next);
    try {
      localStorage.setItem(`circle_${circleId}_read_receipts`, String(next));
    } catch {}
  };

  const handleToggleTypingIndicator = () => {
    const next = !showTypingIndicator;
    setShowTypingIndicator(next);
    try {
      localStorage.setItem(`circle_${circleId}_typing_indicator`, String(next));
    } catch {}
  };

  const handleToggleAiProcessing = () => {
    const next = !allowAiProcessing;
    setAllowAiProcessing(next);
    try {
      localStorage.setItem(`circle_${circleId}_ai_processing`, String(next));
    } catch {}
  };

  useEffect(() => {
    if (!isManageModalOpen || !circleId) return;
    let active = true;
    setNotificationBusy(true);
    apiRequest<CircleNotificationSettings>(`/notifications/circles/${circleId}/settings`)
      .then(({ data }) => {
        if (!active || !data) return;
        const duration = getActiveCircleMute(data.mutedUntil);
        setIsChatMuted(Boolean(duration));
        setMuteDuration(duration ?? '8h');
        setMessageNotificationLevel(data.notificationLevel === 'MENTIONS' ? 'mentions' : data.notificationLevel === 'NONE' ? 'none' : 'all');
      })
      .catch(() => { if (active) setErrorMessage(t.notificationsCenter.settingsError); })
      .finally(() => { if (active) setNotificationBusy(false); });
    return () => { active = false; };
  }, [isManageModalOpen, circleId, t.notificationsCenter.settingsError]);

  const saveNotificationSettings = async (input: UpdateCircleNotificationSettingsInput) => {
    if (!circleId || notificationBusy) return false;
    setNotificationBusy(true);
    setErrorMessage(null);
    try {
      const { data } = await apiRequest<CircleNotificationSettings>(`/notifications/circles/${circleId}/settings`, {
        method: 'PATCH',
        body: JSON.stringify(input),
      });
      const duration = getActiveCircleMute(data.mutedUntil);
      setIsChatMuted(Boolean(duration));
      if (duration) setMuteDuration(duration);
      setMessageNotificationLevel(data.notificationLevel === 'MENTIONS' ? 'mentions' : data.notificationLevel === 'NONE' ? 'none' : 'all');
      return true;
    } catch {
      setErrorMessage(t.notificationsCenter.settingsError);
      return false;
    } finally {
      setNotificationBusy(false);
    }
  };

  const handleToggleChatMute = () => {
    void saveNotificationSettings({ mute: isChatMuted ? null : muteDuration as CircleMuteDuration });
  };

  const handleSelectMuteDuration = (duration: string) => {
    void saveNotificationSettings({ mute: duration as CircleMuteDuration });
  };

  const handleChangeMessageNotificationLevel = (level: 'all' | 'mentions' | 'none') => {
    void saveNotificationSettings({ notificationLevel: level === 'mentions' ? 'MENTIONS' : level === 'none' ? 'NONE' : 'ALL' });
  };

  const handleToggleCallsMute = () => {
    const next = !isCallsMuted;
    setIsCallsMuted(next);
    try {
      localStorage.setItem(`circle_${circleId}_calls_muted`, String(next));
    } catch {}
  };

  const handleToggleMuteMember = (memberUserId: string) => {
    const next = mutedMemberIds.includes(memberUserId)
      ? mutedMemberIds.filter((id) => id !== memberUserId)
      : [...mutedMemberIds, memberUserId];
    setMutedMemberIds(next);
    try {
      localStorage.setItem(`circle_${circleId}_muted_members`, JSON.stringify(next));
    } catch {}
  };

  const handleSubmitReport = async (e: React.FormEvent) => {
    e.preventDefault();
    setReportFieldError(null);
    if (reportReason === 'OTHER' && !customReportText.trim()) {
      setReportFieldError(t.circle.reportReasonOtherRequired);
      return;
    }
    try {
      setIsSubmittingReport(true);
      await apiRequest('/reports', {
        method: 'POST',
        body: JSON.stringify({
          kind: 'CIRCLE',
          circleId,
          targetId: circleId,
          reason: reportReason,
          note: customReportText.trim() || undefined,
        }),
      });
      void queryClient.invalidateQueries({ queryKey: ['my-reports'] });
      setIsReportOpen(false);
      setCustomReportText('');
      setSuccessMessage(t.circle.reportSubmittedSuccess);
      setTimeout(() => setSuccessMessage(null), 4000);
    } catch (err: any) {
      setReportFieldError(err?.message || t.circle.reportSendError);
    } finally {
      setIsSubmittingReport(false);
    }
  };

  const handleSubmitReportUser = async (e: React.FormEvent) => {
    e.preventDefault();
    setReportUserFieldError(null);
    if (!reportedUserId) {
      setReportUserFieldError(t.circle.selectMemberError);
      return;
    }
    if (reportUserReason === 'OTHER' && !customReportUserText.trim()) {
      setReportUserFieldError(t.circle.reportReasonOtherRequired);
      return;
    }
    try {
      setIsSubmittingUserReport(true);
      await apiRequest('/reports', {
        method: 'POST',
        body: JSON.stringify({
          kind: 'USER',
          circleId,
          targetId: reportedUserId,
          reason: reportUserReason,
          note: customReportUserText.trim() || undefined,
        }),
      });
      void queryClient.invalidateQueries({ queryKey: ['my-reports'] });
      setIsReportUserOpen(false);
      setReportedUserId('');
      setCustomReportUserText('');
      setSuccessMessage(t.circle.userReportSuccess);
      setTimeout(() => setSuccessMessage(null), 4000);
    } catch (err: any) {
      setReportUserFieldError(err?.message || t.circle.reportSendError);
    } finally {
      setIsSubmittingUserReport(false);
    }
  };

  useEffect(() => {
    if (!previewCircleMenuOpen) return;
    const handleOutside = (e: MouseEvent) => {
      if (previewCircleMenuRef.current && !previewCircleMenuRef.current.contains(e.target as Node)) {
        setPreviewCircleMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, [previewCircleMenuOpen]);

  useEffect(() => {
    if (!isManageModalOpen || previewCircleAvatarOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      if (isClearChatModalOpen) {
        setIsClearChatModalOpen(false);
      } else if (confirmDeleteCircle) {
        setConfirmDeleteCircle(false);
      } else if (confirmLeave) {
        setConfirmLeave(false);
      } else if (confirmTransferMemberId) {
        setConfirmTransferMemberId(null);
      } else if (confirmKickMemberId) {
        setConfirmKickMemberId(null);
      } else if (editingMemberId) {
        setEditingMemberId(null);
      } else {
        setManageModalOpen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [
    isManageModalOpen,
    previewCircleAvatarOpen,
    isClearChatModalOpen,
    confirmDeleteCircle,
    confirmLeave,
    confirmTransferMemberId,
    confirmKickMemberId,
    editingMemberId,
    setManageModalOpen,
  ]);

  if (!isManageModalOpen || !activeCircle) return null;

  const getDurationLabel = (dur: string) => {
    switch (dur) {
      case '15m': return t.circle.notificationMute15m;
      case '1h': return t.circle.notificationMute1h;
      case '8h': return t.circle.notificationMute8h;
      case '24h': return t.circle.notificationMute24h;
      case 'forever': return t.circle.muteUntilTurnOn;
      default: return dur;
    }
  };

  // Filtered members for member muting search
  const filteredMuteMembers = members.filter((m) => {
    if (m.userId === user?.id) return false;
    const term = memberMuteSearch.toLowerCase().trim();
    if (!term) return true;
    const name = m.nickname || m.user?.profile?.displayName || m.user?.email || '';
    return name.toLowerCase().includes(term);
  });

  // Nav items definition matching SystemSettingsModal layout
  const allNavItems = [
    { id: 'chatInfo', label: t.circle.chatInfoTab, icon: MessageSquare },
    {
      id: 'members',
      label: t.circle.settingsTabMembers,
      icon: Users,
      badge: joinRequests.length > 0 && isOwner ? joinRequests.length : undefined,
    },
    { id: 'privacySupport', label: t.circle.notificationsAndPrivacyTab, icon: Bell },
    { id: 'circleSettings', label: t.circle.circleSettingsTab, icon: Sliders },
    { id: 'supportReports', label: t.circle.supportAndReportsTab, icon: HelpCircle },
  ];
  const navItems = allNavItems.filter(
    (item) => item.id !== 'circleSettings' || isOwner,
  );
  const visibleTab: TabType =
    activeTab === 'circleSettings' && !isOwner ? 'chatInfo' : activeTab;

  return (
    <>
    <div role="button" tabIndex={0} onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); e.currentTarget.click(); } }}
      onClick={(e) => e.target === e.currentTarget && setManageModalOpen(false)}
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/60 backdrop-blur-sm animate-fadeIn"
    >
      {/* 2-Column Desktop Settings Dialog matching SystemSettingsModal */}
      <div
        role="dialog"
        aria-modal="true"
        className="relative w-full max-w-4xl h-[620px] max-h-[92vh] rounded-2xl md:rounded-[24px] bg-white dark:bg-circle-dark-canvas border border-circle-hairline dark:border-circle-dark-hairline shadow-2xl flex flex-col md:flex-row overflow-hidden text-circle-charcoal dark:text-white"
      >
        
        {/* =========================================================================
            LEFT COLUMN: Sidebar Navigation matching SystemSettingsModal
           ========================================================================= */}
        <aside className="w-full md:w-72 shrink-0 flex flex-col border-b md:border-b-0 md:border-r border-circle-hairline dark:border-circle-dark-hairline bg-circle-canvas dark:bg-circle-dark-canvas p-3 sm:p-4">
          <div className="px-2 py-1 mb-3">
            <h2 className="text-lg sm:text-xl font-bold tracking-tight text-circle-charcoal dark:text-white">
              {t.nav.circleSettings}
            </h2>
            <div className="flex items-center gap-3 mt-3 p-2 rounded-xl bg-white/60 dark:bg-circle-dark-surface border border-circle-hairline dark:border-circle-dark-hairline">
              <Avatar name={activeCircle.name} src={formAvatar || activeCircle.avatarUrl} size={36} variant="circle" />
              <div className="min-w-0 flex-1">
                <h3 className="text-xs font-bold text-circle-charcoal dark:text-white truncate">
                  {activeCircle.name}
                </h3>
              </div>
            </div>
          </div>

          {/* Navigation Pill List */}
          <nav className="space-y-1 flex-1 overflow-y-auto custom-scrollbar">
            {navItems.map((item) => {
              const Icon = item.icon;
              const isActive = visibleTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setActiveTab(item.id as TabType);
                    setIsAddMemberOpen(false);
                    setSelectedAddUsers([]);
                  }}
                  className={`w-full flex items-center justify-between px-3 py-2.5 rounded-xl text-xs sm:text-[13px] font-medium transition-all text-left ${
                    isActive
                      ? 'bg-circle-wash dark:bg-circle-dark-elevated text-circle-sage dark:text-white border border-circle-hairline dark:border-circle-dark-hairline shadow-xs font-semibold'
                      : 'text-circle-slate dark:text-white/70 hover:bg-circle-canvas dark:hover:bg-white/5 hover:text-circle-charcoal dark:hover:text-white border border-transparent'
                  }`}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <Icon className={`h-4 w-4 shrink-0 ${isActive ? 'text-circle-sage dark:text-white' : 'text-circle-slate dark:text-white/60'}`} />
                    <span className="leading-snug">{item.label}</span>
                  </div>
                  {item.badge !== undefined && (
                    <span className="ml-2 px-1.5 py-0.5 rounded-full text-[10px] font-bold bg-circle-primary text-circle-charcoal">
                      {item.badge}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>
        </aside>

        {/* =========================================================================
            RIGHT COLUMN: Active Content Panel matching SystemSettingsModal
           ========================================================================= */}
        <main className="flex-1 flex flex-col min-w-0 bg-white dark:bg-circle-dark-canvas">
          {/* Panel Header */}
          <header className="flex items-center justify-between px-6 py-4 border-b border-circle-hairline dark:border-circle-dark-hairline shrink-0">
            <h3 className="text-base sm:text-lg font-bold text-circle-charcoal dark:text-white truncate">
              {navItems.find((n) => n.id === visibleTab)?.label}
            </h3>
            <button
              type="button"
              onClick={() => setManageModalOpen(false)}
              aria-label={t.common.close}
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-circle-canvas dark:bg-circle-dark-elevated text-circle-slate dark:text-white/70 hover:bg-circle-wash dark:hover:bg-circle-dark-elevated hover:text-circle-charcoal dark:hover:text-white transition-colors"
            >
              <X className="h-4 w-4" />
            </button>
          </header>

          {/* Feedback Banners */}
          {errorMessage && (
            <div className="mx-6 mt-4 p-3 rounded-xl bg-circle-danger/10 dark:bg-circle-dark-danger/15 border border-circle-danger/30 dark:border-circle-dark-danger/35 flex items-center gap-2 text-xs text-circle-danger dark:text-circle-dark-danger">
              <AlertTriangle className="h-4 w-4 flex-shrink-0" />
              <span>{errorMessage}</span>
            </div>
          )}
          {successMessage && (
            <div className="mx-6 mt-4 p-3 rounded-xl bg-circle-success/10 dark:bg-circle-dark-success/15 border border-circle-success/30 dark:border-circle-dark-success/35 flex items-center gap-2 text-xs text-circle-success dark:text-circle-dark-success">
              <Check className="h-4 w-4 flex-shrink-0" />
              <span>{successMessage}</span>
            </div>
          )}

          {/* Hidden File Input for Avatar Upload */}
          <input
            type="file"
            ref={fileInputRef}
            onChange={handleAvatarFileUpload}
            accept="image/png,image/jpeg,image/webp,image/gif"
            className="hidden"
          />

          {/* Content Body with clean custom-scrollbar */}
          <div className="flex-1 overflow-y-auto p-5 sm:p-6 space-y-6 custom-scrollbar">
            {/* =========================================================================
                TAB 1: THÔNG TIN CHUNG (CLUSTERED CARDS)
               ========================================================================= */}
            {visibleTab === 'chatInfo' && (
              <div className="space-y-5">
                {/* Cụm 1: HỒ SƠ VÒNG TRÒN */}
                <div className="space-y-2">
                  <span className="text-xs font-bold uppercase tracking-wider text-circle-slate dark:text-white/60 px-1">
                    {t.circle.chatInfoTitle}
                  </span>
                  <div className="rounded-2xl border border-circle-hairline dark:border-circle-dark-hairline bg-circle-canvas/30 dark:bg-circle-dark-surface p-4 sm:p-5">
                    {pendingAvatarCrop ? (
                      <div className="space-y-4 animate-fade-in">
                        <h4 className="text-sm font-bold text-center text-circle-charcoal dark:text-white">
                          {t.auth.cropAvatarTitle}
                        </h4>
                        <SquareImageCropper
                          src={pendingAvatarCrop.url}
                          fileName={pendingAvatarCrop.file.name}
                          cropShape="circle"
                          onCancel={clearPendingAvatarCrop}
                          onConfirm={handleConfirmAvatarCrop}
                        />
                      </div>
                    ) : !isEditingChatInfo ? (
                      /* VIEW MODE: Clean Profile Header */
                      <div className="flex flex-col sm:flex-row items-center sm:items-start gap-5">
                        {/* Avatar Display + Camera Button */}
                        <div className="relative group shrink-0">
                          <button
                            type="button"
                            onClick={() => {
                              if (activeCircle.avatarUrl) setPreviewCircleAvatarOpen(true);
                              else fileInputRef.current?.click();
                            }}
                            title={activeCircle.avatarUrl ? t.auth.previewAvatar : t.auth.changeAvatar}
                            className="cursor-pointer rounded-full transition-transform hover:scale-105 focus:outline-none block"
                          >
                            <Avatar name={activeCircle.name} src={formAvatar || activeCircle.avatarUrl} size={80} variant="circle" className="shadow-sm" />
                          </button>
                          <button
                            type="button"
                            onClick={() => fileInputRef.current?.click()}
                            title={t.auth.changeAvatar}
                            aria-label={t.auth.changeAvatar}
                            className="absolute bottom-0 right-0 flex h-7 w-7 items-center justify-center rounded-full bg-circle-charcoal dark:bg-circle-primary text-white dark:text-circle-charcoal shadow-sm hover:scale-110 transition-transform"
                          >
                            <Camera className="h-3.5 w-3.5" />
                          </button>
                        </div>

                        {/* Info & Pencil Action */}
                        <div className="min-w-0 flex-1 text-center sm:text-left space-y-1">
                          <div className="flex items-center justify-center sm:justify-between gap-3">
                            <h4 className="text-lg font-bold text-circle-charcoal dark:text-white truncate">
                              {activeCircle.name}
                            </h4>
                            <button
                              type="button"
                              onClick={() => setIsEditingChatInfo(true)}
                              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-circle-hairline dark:border-circle-dark-hairline hover:bg-circle-canvas dark:hover:bg-circle-dark-elevated text-xs font-semibold text-circle-charcoal dark:text-white transition-all"
                              title={t.circle.editChatInfo}
                            >
                              <Pencil className="h-3.5 w-3.5 text-circle-sage dark:text-circle-dark-primary" />
                              <span>{t.circle.editChatInfo}</span>
                            </button>
                          </div>

                          <div className="pt-1 flex items-center justify-center sm:justify-start gap-3 text-xs text-circle-slate dark:text-white/60">
                            <span className="inline-flex items-center gap-1 font-medium">
                              <Users className="h-3.5 w-3.5 text-circle-sage dark:text-circle-dark-primary" />
                              {members.length} {t.circle.settingsTabMembers.toLowerCase()}
                            </span>
                          </div>
                        </div>
                      </div>
                    ) : (
                      /* EDIT MODE: Form to update Circle name */
                      <form onSubmit={handleSaveChatInfo} className="space-y-4 animate-fade-in">
                        {/* Circle Name Field */}
                        <div>
                          <label className="block text-xs font-semibold text-circle-charcoal dark:text-white mb-1.5">
                            {t.circle.nameLabel}
                          </label>
                          <input
                            type="text"
                            value={formName}
                            onChange={(e) => setFormName(e.target.value)}
                            placeholder={t.circle.namePlaceholder}
                            maxLength={50}
                            required
                            className="w-full rounded-xl border border-circle-hairline dark:border-circle-dark-hairline bg-white dark:bg-circle-dark-canvas px-3.5 py-2.5 text-xs text-circle-charcoal dark:text-white focus:outline-none focus:ring-1 focus:ring-circle-primary shadow-xs"
                          />
                        </div>

                        {/* Action buttons */}
                        <div className="flex items-center justify-end gap-2 pt-1">
                          <button
                            type="button"
                            onClick={handleCancelEditChatInfo}
                            className="px-3.5 py-2 rounded-xl border border-circle-hairline dark:border-circle-dark-hairline text-xs font-semibold text-circle-slate dark:text-white/70 hover:bg-circle-canvas dark:hover:bg-circle-dark-canvas hover:text-circle-charcoal dark:hover:text-white transition-all"
                          >
                            {t.circle.cancelEdit}
                          </button>
                          <button
                            type="submit"
                            disabled={updateCircleMutation.isPending || isUploadingMedia}
                            className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-circle-primary hover:bg-circle-sage text-circle-charcoal dark:text-circle-dark-canvas hover:text-circle-charcoal dark:hover:text-circle-charcoal text-xs font-bold transition-all shadow-sm disabled:opacity-50"
                          >
                            <Save className="h-3.5 w-3.5" />
                            <span>{updateCircleMutation.isPending ? t.circle.savingChanges : t.circle.saveChanges}</span>
                          </button>
                        </div>
                      </form>
                    )}
                  </div>
                </div>

                {/* Cụm 2: MÃ MỜI & LIÊN KẾT */}
                <div className="space-y-2">
                  <span className="text-xs font-bold uppercase tracking-wider text-circle-slate dark:text-white/60 px-1">
                    {t.circle.inviteCodeAndLink}
                  </span>
                  <div className="rounded-2xl border border-circle-hairline dark:border-circle-dark-hairline bg-circle-canvas/30 dark:bg-circle-dark-surface p-4 sm:p-5 divide-y divide-circle-hairline dark:divide-circle-dark-hairline">
                    <div className="flex items-center justify-between pb-3">
                      <div>
                        <p className="text-xs font-semibold text-circle-charcoal dark:text-white">
                          {t.circle.inviteCodeLabel}
                        </p>
                        <p className="font-mono text-sm font-bold text-circle-sage dark:text-circle-dark-primary mt-0.5">
                          {currentInviteCode}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleCopyCode(currentInviteCode)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-circle-hairline dark:border-circle-dark-hairline bg-white dark:bg-circle-dark-canvas hover:bg-circle-canvas dark:hover:bg-circle-dark-wash text-xs font-semibold text-circle-charcoal dark:text-white transition-all shadow-xs"
                      >
                        {copiedCode === currentInviteCode ? <Check className="h-3.5 w-3.5 text-circle-success" /> : <Copy className="h-3.5 w-3.5" />}
                        <span>{copiedCode === currentInviteCode ? t.circle.copiedInviteCode : t.circle.copyCodeBtn}</span>
                      </button>
                    </div>

                    <div className="flex items-center justify-between pt-3">
                      <div className="min-w-0 flex-1 pr-3">
                        <p className="text-xs font-semibold text-circle-charcoal dark:text-white">
                          {t.circle.linkTitle}
                        </p>
                        <p className="text-xs text-circle-slate dark:text-white/60 truncate font-mono mt-0.5">
                          {inviteLink}
                        </p>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={handleCopyLink}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-circle-hairline dark:border-circle-dark-hairline bg-white dark:bg-circle-dark-canvas hover:bg-circle-canvas dark:hover:bg-circle-dark-wash text-xs font-semibold text-circle-charcoal dark:text-white transition-all shadow-xs"
                        >
                          {copiedLink ? <Check className="h-3.5 w-3.5 text-circle-success" /> : <Copy className="h-3.5 w-3.5" />}
                          <span>{copiedLink ? t.circle.copiedInviteLink : t.circle.copyLinkBtn}</span>
                        </button>
                        <button
                          type="button"
                          onClick={handleShare}
                          title={t.circle.shareInvite}
                          className="p-1.5 rounded-xl border border-circle-hairline dark:border-circle-dark-hairline bg-white dark:bg-circle-dark-canvas hover:bg-circle-canvas dark:hover:bg-circle-dark-wash text-circle-slate dark:text-white/70 hover:text-circle-charcoal dark:hover:text-white transition-all"
                        >
                          {sharedDone ? <Check className="h-4 w-4 text-circle-success" /> : <Share2 className="h-4 w-4" />}
                        </button>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Cụm 3: MÀU CHỦ ĐỀ TIN NHẮN (BỎ GIẢI THÍCH TÊN MÀU) */}
                <div className="space-y-2">
                  <div className="flex items-center justify-between px-1">
                    <span className="text-xs font-bold uppercase tracking-wider text-circle-slate dark:text-white/60">
                      {t.circle.chatThemeTitle}
                    </span>
                    {themeSuccessNotice && (
                      <span className="text-xs font-semibold text-circle-success dark:text-circle-dark-success inline-flex items-center gap-1.5 animate-fadeIn">
                        <Check className="h-3.5 w-3.5 stroke-[2.5]" />
                        <span>{t.circle.themeUpdatedToast}</span>
                      </span>
                    )}
                  </div>
                  <div className="rounded-2xl border border-circle-hairline dark:border-circle-dark-hairline bg-circle-canvas/30 dark:bg-circle-dark-surface p-4 sm:p-5">
                    <div className="flex items-center gap-3 flex-wrap">
                      {(Object.keys(MessageBubbleThemes) as MessageTheme[]).map((key) => {
                        const item = MessageBubbleThemes[key];
                        const isSelected = formThemeColor === key;
                        return (
                          <button
                            key={key}
                            type="button"
                            onClick={() => handleThemeColorChange(key)}
                            title={item.name}
                            className="relative p-1 rounded-full flex items-center justify-center transition-transform hover:scale-110 active:scale-95 focus:outline-none cursor-pointer"
                          >
                            <span
                              className="h-8 w-8 rounded-full transition-all flex items-center justify-center shadow-xs"
                              style={{
                                backgroundColor: item.color,
                                outline: isSelected ? `2.5px solid ${item.color}` : 'none',
                                outlineOffset: '2.5px',
                              }}
                            />
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* =========================================================================
                TAB 2: THÀNH VIÊN & YÊU CẦU THAM GIA (SEGMENTED SLIDER & PERSISTENT ADD BUTTON)
               ========================================================================= */}
            {visibleTab === 'members' && (
              <div className="space-y-4">
                {/* Segmented SubTab Slider & Action Top Bar */}
                <div className="flex items-center justify-between gap-3 pb-3 border-b border-circle-hairline dark:border-circle-dark-hairline">
                  {/* Segmented Toggle Pill */}
                  <div className="flex items-center p-1 rounded-xl bg-circle-canvas dark:bg-circle-dark-canvas border border-circle-hairline dark:border-circle-dark-hairline">
                    <button
                      type="button"
                      onClick={() => setMembersSubTab('roster')}
                      className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                        membersSubTab === 'roster'
                          ? 'bg-white dark:bg-circle-dark-surface text-circle-charcoal dark:text-circle-dark-text shadow-xs'
                          : 'text-circle-slate dark:text-circle-dark-muted hover:text-circle-charcoal dark:hover:text-white'
                      }`}
                    >
                      {t.circle.membersSubTab}
                    </button>
                    {isOwner && (
                      <button
                        type="button"
                        onClick={() => setMembersSubTab('requests')}
                        className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                          membersSubTab === 'requests'
                            ? 'bg-white dark:bg-circle-dark-surface text-circle-charcoal dark:text-circle-dark-text shadow-xs'
                            : 'text-circle-slate dark:text-circle-dark-muted hover:text-circle-charcoal dark:hover:text-white'
                        }`}
                      >
                        <span>{t.circle.joinRequestsSubTab} ({joinRequests.length})</span>
                        {joinRequests.length > 0 && (
                          <span className="rounded-full px-1.5 py-0.2 text-[10px] bg-circle-danger text-white font-bold">
                            {joinRequests.length}
                          </span>
                        )}
                      </button>
                    )}
                  </div>

                  {/* Nút Thêm thành viên — Luôn hiển thị ở cả 2 subtab */}
                  <button
                    type="button"
                    onClick={() => {
                      if (isAddMemberOpen) {
                        setIsAddMemberOpen(false);
                        setSelectedAddUsers([]);
                      } else {
                        setIsAddMemberOpen(true);
                      }
                    }}
                    className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-circle-primary hover:bg-circle-sage text-circle-charcoal dark:text-circle-dark-canvas hover:text-circle-charcoal dark:hover:text-circle-charcoal text-xs font-bold transition-all shadow-sm shrink-0"
                  >
                    <UserPlus className="h-3.5 w-3.5" />
                    <span>{t.circle.addMemberBtn}</span>
                  </button>
                </div>

                {/* Sub-panel: Mời thành viên vào Vòng tròn */}
                {isAddMemberOpen && (
                  <div className="p-4 rounded-2xl border border-circle-hairline dark:border-circle-dark-hairline bg-circle-canvas/30 dark:bg-circle-dark-surface space-y-3 animate-fade-in shadow-sm">
                    <CircleMemberPicker
                      label={t.circle.addMembersTitle}
                      selectedUsers={selectedAddUsers}
                      onChange={setSelectedAddUsers}
                      excludeUserIds={members.map((m) => m.userId)}
                      maxSelectable={Math.max(
                        0,
                        getEffectiveCircleCapacity(activeCircle.maxMembers) - members.length,
                      )}
                      onLimitReached={() => setErrorMessage(t.circle.circleFull)}
                      isOpen={isAddMemberOpen}
                    />

                    {/* Submit Add Members Button */}
                    <div className="flex justify-end gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() => {
                          setIsAddMemberOpen(false);
                          setSelectedAddUsers([]);
                        }}
                        className="px-3.5 py-1.5 rounded-xl border border-circle-hairline dark:border-circle-dark-hairline text-xs font-semibold text-circle-slate dark:text-circle-dark-muted hover:bg-white dark:hover:bg-circle-dark-surface hover:text-circle-charcoal dark:hover:text-white transition-colors"
                      >
                        {t.common.cancel}
                      </button>
                      <button
                        type="button"
                        disabled={selectedAddUsers.length === 0 || addMembersMutation.isPending}
                        onClick={handleConfirmAddMembers}
                        className="px-4 py-1.5 rounded-xl bg-circle-primary hover:bg-circle-sage text-circle-charcoal dark:text-circle-dark-canvas hover:text-circle-charcoal dark:hover:text-circle-charcoal text-xs font-bold transition-all disabled:opacity-50 shadow-sm"
                      >
                        {addMembersMutation.isPending
                          ? t.common.loading
                          : `${t.circle.addMembersSubmit} (${selectedAddUsers.length})`}
                      </button>
                    </div>
                  </div>
                )}

                {/* SubTab 1: Member Roster List */}
                {membersSubTab === 'roster' && (
                  isLoadingMembers ? (
                    <div className="p-8 text-center text-xs text-circle-slate dark:text-circle-dark-muted">
                      {t.circle.loadingFriends}
                    </div>
                  ) : (
                    <div className="divide-y divide-circle-hairline dark:divide-circle-dark-hairline">
                      {members.map((m) => {
                        const isSelf = m.userId === user?.id;
                        const realDisplayName = m.user?.profile?.displayName || m.user?.email?.split('@')[0] || t.auth.member;
                        const hasNickname = Boolean(m.nickname && m.nickname.trim().length > 0);
                        const displayTitle = hasNickname ? m.nickname : realDisplayName;
                        const isEditingThis = editingMemberId === m.id;

                        return (
                          <div key={m.id} className="py-3.5 flex flex-col gap-2">
                            <div className="flex items-center justify-between gap-3">
                              <div className="flex items-center gap-3 min-w-0">
                                <button
                                  type="button"
                                  onClick={() => setViewingMember(m)}
                                  className="shrink-0 rounded-full focus:outline-none hover:opacity-90 transition-opacity"
                                >
                                  <Avatar name={realDisplayName} src={m.user?.profile?.avatarUrl} size={40} />
                                </button>
                                <div className="min-w-0 flex-1">
                                  {isEditingThis ? (
                                    <div className="flex items-center gap-1.5 flex-wrap py-0.5">
                                      <input
                                        type="text"
                                        value={nicknameInput}
                                        onChange={(e) => setNicknameInput(e.target.value)}
                                        placeholder={realDisplayName}
                                        maxLength={50}
                                        autoFocus
                                        onKeyDown={(e) => {
                                          if (e.key === 'Enter') void handleSaveNickname(m.id);
                                          if (e.key === 'Escape') setEditingMemberId(null);
                                        }}
                                        className="rounded-lg border border-circle-primary bg-white dark:bg-circle-dark-canvas px-2.5 py-1 text-xs text-circle-charcoal dark:text-circle-dark-text focus:outline-none focus:ring-1 focus:ring-circle-primary w-40 sm:w-52 shadow-sm"
                                      />
                                      <button
                                        type="button"
                                        disabled={updateNicknameMutation.isPending}
                                        onClick={() => handleSaveNickname(m.id)}
                                        title={t.circle.saveNickname}
                                        className="p-1 rounded-md bg-circle-primary text-circle-charcoal hover:bg-circle-primary/90 transition-colors shadow-sm disabled:opacity-50"
                                      >
                                        <Check className="h-3.5 w-3.5" />
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => setEditingMemberId(null)}
                                        title={t.common.cancel}
                                        className="p-1 rounded-md border border-circle-hairline dark:border-circle-dark-hairline text-circle-slate hover:bg-circle-canvas dark:hover:bg-circle-dark-elevated transition-colors"
                                      >
                                        <X className="h-3.5 w-3.5" />
                                      </button>
                                    </div>
                                  ) : (
                                    <div className="flex items-center gap-1.5 flex-wrap">
                                      <button
                                        type="button"
                                        onClick={() => setViewingMember(m)}
                                        className="text-left text-sm font-semibold text-circle-charcoal dark:text-circle-dark-text truncate hover:underline focus:outline-none"
                                      >
                                        {displayTitle}
                                      </button>
                                      {hasNickname && (
                                        <span className="text-xs text-circle-slate dark:text-circle-dark-muted truncate">
                                          ({realDisplayName})
                                        </span>
                                      )}
                                      {isSelf && (
                                        <span className="rounded-full px-2 py-0.2 text-[10px] font-medium bg-circle-canvas dark:bg-circle-dark-canvas text-circle-slate dark:text-circle-dark-muted">
                                          {t.circle.youBadge}
                                        </span>
                                      )}
                                      <button
                                        type="button"
                                        onClick={() => handleStartEditNickname(m.id, m.nickname)}
                                        title={t.circle.setNickname}
                                        className="p-1 rounded-md text-circle-slate/60 hover:text-circle-charcoal dark:text-circle-dark-muted/60 dark:hover:text-circle-dark-text hover:bg-circle-canvas dark:hover:bg-circle-dark-canvas transition-colors shrink-0"
                                      >
                                        <Pencil className="h-3.5 w-3.5" />
                                      </button>
                                    </div>
                                  )}
                                </div>
                              </div>

                              {/* Role Badge & Actions */}
                              <div className="flex items-center gap-2 flex-shrink-0">
                                {m.role === MemberRole.OWNER ? (
                                  <span className="inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-semibold bg-circle-canvas dark:bg-circle-dark-canvas text-circle-charcoal dark:text-circle-dark-text border border-circle-hairline dark:border-circle-dark-hairline">
                                    <Crown className="h-3 w-3 text-circle-slate dark:text-circle-dark-muted" />
                                    <span>{t.circle.memberRoleOwner}</span>
                                  </span>
                                ) : m.role === MemberRole.ADMIN ? (
                                  <span className="inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-semibold bg-circle-canvas dark:bg-circle-dark-canvas text-circle-charcoal dark:text-circle-dark-text border border-circle-hairline dark:border-circle-dark-hairline">
                                    <ShieldCheck className="h-3 w-3 text-circle-slate dark:text-circle-dark-muted" />
                                    <span>{t.circle.memberRoleAdmin}</span>
                                  </span>
                                ) : (
                                  <span className="rounded-full px-2.5 py-1 text-xs font-medium bg-circle-canvas dark:bg-circle-dark-canvas text-circle-slate dark:text-circle-dark-muted border border-circle-hairline dark:border-circle-dark-hairline">
                                    {t.circle.memberRoleMember}
                                  </span>
                                )}

                                {isOwner && !isSelf && (
                                  <div className="flex items-center gap-1">
                                    <button
                                      onClick={() => setConfirmTransferMemberId(m.id)}
                                      title={t.circle.transferOwnership}
                                      className="p-1.5 rounded-lg border border-circle-hairline dark:border-circle-dark-hairline hover:bg-circle-canvas dark:hover:bg-circle-dark-canvas text-circle-slate dark:text-circle-dark-muted transition-colors"
                                    >
                                      <Crown className="h-4 w-4" />
                                    </button>

                                    <button
                                      onClick={() => setConfirmKickMemberId(m.id)}
                                      title={t.circle.kickMember}
                                      className="p-1.5 rounded-lg border border-circle-hairline dark:border-circle-dark-hairline hover:bg-circle-danger/10 dark:hover:bg-circle-dark-danger/15 text-circle-danger dark:text-circle-dark-danger transition-colors"
                                    >
                                      <UserX className="h-4 w-4" />
                                    </button>
                                  </div>
                                )}
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )
                )}

                {/* SubTab 2: Join Requests List */}
                {membersSubTab === 'requests' && isOwner && (
                  <div className="space-y-3 pt-1">
                    {joinRequests.length === 0 ? (
                      <p className="py-8 text-center text-xs text-circle-slate dark:text-circle-dark-muted">
                        {t.circle.noPendingJoinRequests}
                      </p>
                    ) : (
                      <div className="divide-y divide-circle-hairline dark:divide-circle-dark-hairline">
                        {joinRequests.map((req) => {
                          const requesterName =
                            req.user?.profile?.displayName || req.user?.email?.split('@')[0] || t.auth.member;

                          return (
                            <div key={req.id} className="py-3 flex items-center justify-between gap-3">
                              <div className="flex items-center gap-2.5 min-w-0">
                                <Avatar name={requesterName} src={req.user?.profile?.avatarUrl} size={36} />
                                <div className="min-w-0">
                                  <h5 className="text-xs font-bold text-circle-charcoal dark:text-circle-dark-text truncate">
                                    {requesterName}
                                  </h5>
                                  {req.message && (
                                    <p className="text-[11px] text-circle-slate dark:text-circle-dark-muted italic truncate">
                                      &ldquo;{req.message}&rdquo;
                                    </p>
                                  )}
                                </div>
                              </div>

                              <div className="flex items-center gap-1.5 shrink-0">
                                <button
                                  type="button"
                                  onClick={() => handleReviewRequest(req.id, 'APPROVED')}
                                  disabled={reviewRequestMutation.isPending}
                                  className="inline-flex items-center gap-1 px-3 py-1 rounded-xl bg-circle-primary hover:bg-circle-success text-circle-charcoal text-xs font-bold transition-all shadow-xs"
                                >
                                  <UserCheck className="h-3.5 w-3.5" />
                                  <span>{t.circle.approveJoinRequest}</span>
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleReviewRequest(req.id, 'REJECTED')}
                                  disabled={reviewRequestMutation.isPending}
                                  className="px-2.5 py-1 rounded-xl border border-circle-hairline dark:border-circle-dark-hairline text-circle-danger dark:text-circle-dark-danger hover:bg-circle-danger/10 dark:hover:bg-circle-dark-danger/15 text-xs font-semibold transition-all"
                                >
                                  {t.circle.rejectJoinRequest}
                                </button>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}

            {/* =========================================================================
                TAB 3: THÔNG BÁO & QUYỀN RIÊNG TƯ (CLUSTERED CARDS)
               ========================================================================= */}
            {visibleTab === 'privacySupport' && (
              <div className="space-y-5">
                {/* Cụm 1: CÀI ĐẶT THÔNG BÁO */}
                <div className="space-y-2">
                  <span className="text-xs font-bold uppercase tracking-wider text-circle-slate dark:text-white/60 px-1">
                    {t.circle.notificationsTitle}
                  </span>
                  <div className="rounded-2xl border border-circle-hairline dark:border-circle-dark-hairline bg-circle-canvas/30 dark:bg-circle-dark-surface p-4 sm:p-5 divide-y divide-circle-hairline/60 dark:divide-circle-dark-hairline/60">
                    {/* 1.1 Tắt thông báo về đoạn chat */}
                    <div className="pb-3.5 space-y-2">
                      <div className="flex items-center justify-between gap-4">
                        <div className="flex items-center gap-2.5">
                          {isChatMuted ? (
                            <BellOff className="h-4 w-4 text-circle-danger shrink-0" />
                          ) : (
                            <Bell className="h-4 w-4 text-circle-sage dark:text-circle-dark-primary shrink-0" />
                          )}
                          <div>
                            <span className="text-xs font-semibold text-circle-charcoal dark:text-white block">
                              {t.circle.muteChat}
                            </span>
                          </div>
                        </div>

                        {/* Switch Toggle */}
                        <button
                          type="button"
                          disabled={notificationBusy}
                              onClick={handleToggleChatMute}
                          className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none ${
                            isChatMuted ? 'bg-circle-danger' : 'bg-circle-hairline dark:bg-circle-dark-surface'
                          }`}
                        >
                          <span
                            className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow ring-0 transition duration-200 ease-in-out ${
                              isChatMuted ? 'translate-x-5' : 'translate-x-0'
                            }`}
                          />
                        </button>
                      </div>

                      {/* Chọn thời gian tắt thông báo */}
                      {isChatMuted && (
                        <div className="pt-2 space-y-2 animate-fade-in">
                          <span className="text-[11px] font-semibold text-circle-slate dark:text-white/60">
                            {t.circle.muteChatUntil}
                          </span>
                          <div className="grid grid-cols-2 sm:grid-cols-5 gap-1.5">
                            {[
                              { key: '15m', label: t.circle.notificationMute15m },
                              { key: '1h', label: t.circle.notificationMute1h },
                              { key: '8h', label: t.circle.notificationMute8h },
                              { key: '24h', label: t.circle.notificationMute24h },
                              { key: 'forever', label: t.circle.muteUntilTurnOn },
                            ].map((item) => (
                              <button
                                key={item.key}
                                type="button"
                                disabled={notificationBusy}
                              onClick={() => handleSelectMuteDuration(item.key)}
                                className={`px-2 py-1.5 rounded-xl text-[11px] font-medium transition-all text-center truncate ${
                                  muteDuration === item.key
                                    ? 'bg-circle-danger text-white font-bold shadow-xs'
                                    : 'bg-white dark:bg-circle-dark-canvas border border-circle-hairline dark:border-circle-dark-hairline text-circle-slate dark:text-white/70 hover:bg-circle-canvas dark:hover:bg-circle-dark-wash hover:text-circle-charcoal dark:hover:text-white'
                                }`}
                              >
                                {item.label}
                              </button>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>

                    {/* 1.2 Mức độ thông báo tin nhắn */}
                    {!isChatMuted && (
                      <div className="py-3.5 space-y-2 animate-fade-in">
                        <div className="flex items-center gap-2">
                          <MessageSquare className="h-4 w-4 text-circle-sage dark:text-circle-dark-primary shrink-0" />
                          <span className="text-xs font-semibold text-circle-charcoal dark:text-white">
                            {t.circle.messageNotifications}
                          </span>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-1">
                          {[
                            { key: 'all' as const, label: t.circle.msgNotifyAll },
                            { key: 'mentions' as const, label: t.circle.msgNotifyMentions },
                            { key: 'none' as const, label: t.circle.msgNotifyNone },
                          ].map((lvl) => (
                            <button
                              key={lvl.key}
                              type="button"
                              onClick={() => handleChangeMessageNotificationLevel(lvl.key)}
                              className={`px-3 py-2 rounded-xl text-xs font-medium transition-all text-center ${
                                messageNotificationLevel === lvl.key
                                  ? 'bg-circle-primary text-circle-charcoal dark:text-circle-dark-canvas font-bold shadow-xs'
                                  : 'bg-white dark:bg-circle-dark-canvas border border-circle-hairline dark:border-circle-dark-hairline text-circle-slate dark:text-white/70 hover:bg-circle-canvas dark:hover:bg-circle-dark-wash hover:text-circle-charcoal dark:hover:text-white'
                              }`}
                            >
                              {lvl.label}
                            </button>
                          ))}
                        </div>
                      </div>
                    )}

                    {/* 1.3 Tắt thông báo về cuộc gọi */}
                    {!isChatMuted && (
                      <div className="flex items-center justify-between gap-4 py-3.5 animate-fade-in">
                        <div className="flex items-center gap-2.5">
                          <div className="flex items-center gap-1 text-circle-slate dark:text-white/60">
                            <Phone className="h-4 w-4 shrink-0" />
                            <Video className="h-4 w-4 shrink-0" />
                          </div>
                          <span className="text-xs font-semibold text-circle-charcoal dark:text-white">
                            {t.circle.muteCalls}
                          </span>
                        </div>

                        <button
                          type="button"
                          onClick={handleToggleCallsMute}
                          className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none ${
                            isCallsMuted ? 'bg-circle-danger' : 'bg-circle-hairline dark:bg-circle-dark-surface'
                          }`}
                        >
                          <span
                            className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow ring-0 transition duration-200 ease-in-out ${
                              isCallsMuted ? 'translate-x-5' : 'translate-x-0'
                            }`}
                          />
                        </button>
                      </div>
                    )}

                    {/* 1.4 Âm thanh thông báo & hiệu ứng */}
                    <div className="flex items-center justify-between gap-4 py-3.5 animate-fade-in">
                      <div className="flex items-center gap-2.5">
                        <Volume2 className="h-4 w-4 text-circle-sage dark:text-circle-dark-primary shrink-0" />
                        <div>
                          <span className="text-xs font-semibold text-circle-charcoal dark:text-white block">
                            {t.circle.soundEffectsTitle}
                          </span>
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={toggleSound}
                        className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none ${
                          soundEnabled ? 'bg-circle-primary' : 'bg-circle-hairline dark:bg-circle-dark-surface'
                        }`}
                      >
                        <span
                          className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow ring-0 transition duration-200 ease-in-out ${
                            soundEnabled ? 'translate-x-5' : 'translate-x-0'
                          }`}
                        />
                      </button>
                    </div>

                    {/* 1.5 Tắt thông báo từ thành viên cụ thể */}
                    <div className="pt-3.5 space-y-2">
                      <div className="flex items-center justify-between gap-4">
                        <div className="flex items-center gap-2.5">
                          <VolumeX className="h-4 w-4 text-circle-slate dark:text-white/60 shrink-0" />
                          <span className="text-xs font-semibold text-circle-charcoal dark:text-white">
                            {t.circle.muteMemberNotificationsTitle}
                          </span>
                        </div>

                        <button
                          type="button"
                          onClick={() => setIsManageMutedMembersOpen(!isManageMutedMembersOpen)}
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl border border-circle-hairline dark:border-circle-dark-hairline bg-white dark:bg-circle-dark-canvas hover:bg-circle-canvas dark:hover:bg-circle-dark-wash text-xs font-semibold text-circle-charcoal dark:text-white shadow-xs transition-all shrink-0"
                        >
                          <span>{isManageMutedMembersOpen ? t.common.collapse : t.circle.manageMutedMembers}</span>
                          {mutedMemberIds.length > 0 && (
                            <span className="rounded-full px-1.5 py-0.2 text-[10px] bg-circle-warning text-white font-bold">
                              {mutedMemberIds.length}
                            </span>
                          )}
                          <ChevronRight className={`h-3.5 w-3.5 transition-transform ${isManageMutedMembersOpen ? 'rotate-90' : ''}`} />
                        </button>
                      </div>

                      {isManageMutedMembersOpen && (
                        <div className="pt-2 space-y-3 animate-fade-in">
                          <div className="relative">
                            <Search className="absolute left-3 top-2.5 h-3.5 w-3.5 text-circle-slate" />
                            <input
                              type="text"
                              value={memberMuteSearch}
                              onChange={(e) => setMemberMuteSearch(e.target.value)}
                              placeholder={t.circle.muteMemberPlaceholder}
                              className="w-full rounded-xl border border-circle-hairline dark:border-circle-dark-hairline bg-white dark:bg-circle-dark-canvas pl-8 pr-3 py-1.5 text-xs text-circle-charcoal dark:text-white focus:outline-none focus:ring-1 focus:ring-circle-primary"
                            />
                          </div>

                          <div className="space-y-1 max-h-44 overflow-y-auto pr-1 divide-y divide-circle-hairline/40 dark:divide-circle-dark-hairline/40">
                            {filteredMuteMembers.length === 0 ? (
                              <p className="text-center py-4 text-xs text-circle-slate dark:text-white/60">
                                {memberMuteSearch ? t.circle.noMemberFound : t.circle.noOtherMembersInGroup}
                              </p>
                            ) : (
                              filteredMuteMembers.map((m) => {
                                const isMuted = mutedMemberIds.includes(m.userId);
                                const memberName = m.nickname || m.user?.profile?.displayName || m.user?.email?.split('@')[0] || t.auth.member;

                                return (
                                  <div key={m.id} className="pt-2 pb-1.5 flex items-center justify-between gap-2">
                                    <div className="flex items-center gap-2.5 min-w-0">
                                      <Avatar name={memberName} src={m.user?.profile?.avatarUrl} size={28} />
                                      <span className="text-xs font-semibold text-circle-charcoal dark:text-white truncate">
                                        {memberName}
                                      </span>
                                    </div>

                                    <button
                                      type="button"
                                      onClick={() => handleToggleMuteMember(m.userId)}
                                      className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-bold transition-all shadow-xs ${
                                        isMuted
                                          ? 'bg-circle-danger text-white'
                                          : 'border border-circle-hairline dark:border-circle-dark-hairline bg-white dark:bg-circle-dark-canvas text-circle-slate dark:text-white/70 hover:text-circle-charcoal dark:hover:text-white'
                                      }`}
                                    >
                                      {isMuted ? (
                                        <>
                                          <VolumeX className="h-3 w-3" />
                                          <span>{t.circle.unmuteAction}</span>
                                        </>
                                      ) : (
                                        <>
                                          <Volume2 className="h-3 w-3" />
                                          <span>{t.circle.muteAction}</span>
                                        </>
                                      )}
                                    </button>
                                  </div>
                                );
                              })
                            )}
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
                </div>

                {/* Cụm 2: QUYỀN RIÊNG TƯ TRONG NHÓM */}
                <div className="space-y-2">
                  <span className="text-xs font-bold uppercase tracking-wider text-circle-slate dark:text-white/60 px-1">
                    {t.circle.privacySection}
                  </span>
                  <div className="rounded-2xl border border-circle-hairline dark:border-circle-dark-hairline bg-circle-canvas/30 dark:bg-circle-dark-surface p-4 sm:p-5 divide-y divide-circle-hairline/60 dark:divide-circle-dark-hairline/60">
                    {/* 2.1 Thông báo đã đọc */}
                    <div className="flex items-center justify-between gap-4 pb-3.5">
                      <div className="flex items-center gap-2.5">
                        {readReceipts ? (
                          <Eye className="h-4 w-4 text-circle-sage dark:text-circle-dark-primary shrink-0" />
                        ) : (
                          <EyeOff className="h-4 w-4 text-circle-slate dark:text-white/60 shrink-0" />
                        )}
                        <div>
                          <span className="text-xs font-semibold text-circle-charcoal dark:text-white block">
                            {t.circle.readReceiptsTitle}
                          </span>
                          <span className="text-[11px] text-circle-slate dark:text-white/60 block">
                            {t.circle.readReceiptsDesc}
                          </span>
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={handleToggleReadReceipts}
                        className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none ${
                          readReceipts ? 'bg-circle-primary' : 'bg-circle-hairline dark:bg-circle-dark-surface'
                        }`}
                      >
                        <span
                          className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow ring-0 transition duration-200 ease-in-out ${
                            readReceipts ? 'translate-x-5' : 'translate-x-0'
                          }`}
                        />
                      </button>
                    </div>

                    {/* 2.2 Chỉ báo đang soạn tin */}
                    <div className="flex items-center justify-between gap-4 py-3.5">
                      <div className="flex items-center gap-2.5">
                        <Keyboard className="h-4 w-4 text-circle-sage dark:text-circle-dark-primary shrink-0" />
                        <div>
                          <span className="text-xs font-semibold text-circle-charcoal dark:text-white block">
                            {t.circle.typingIndicatorTitle}
                          </span>
                          <span className="text-[11px] text-circle-slate dark:text-white/60 block">
                            {t.circle.typingIndicatorDesc}
                          </span>
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={handleToggleTypingIndicator}
                        className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none ${
                          showTypingIndicator ? 'bg-circle-primary' : 'bg-circle-hairline dark:bg-circle-dark-surface'
                        }`}
                      >
                        <span
                          className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow ring-0 transition duration-200 ease-in-out ${
                            showTypingIndicator ? 'translate-x-5' : 'translate-x-0'
                          }`}
                        />
                      </button>
                    </div>

                    {/* 2.3 Cho phép AI xử lý nội dung */}
                    <div className="flex items-center justify-between gap-4 pt-3.5">
                      <div className="flex items-center gap-2.5">
                        <Bot className="h-4 w-4 text-circle-sage dark:text-circle-dark-primary shrink-0" />
                        <div>
                          <span className="text-xs font-semibold text-circle-charcoal dark:text-white block">
                            {t.circle.aiAssistanceTitle}
                          </span>
                          <span className="text-[11px] text-circle-slate dark:text-white/60 block">
                            {t.circle.aiAssistanceDesc}
                          </span>
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={handleToggleAiProcessing}
                        className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none ${
                          allowAiProcessing ? 'bg-circle-primary' : 'bg-circle-hairline dark:bg-circle-dark-surface'
                        }`}
                      >
                        <span
                          className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow ring-0 transition duration-200 ease-in-out ${
                            allowAiProcessing ? 'translate-x-5' : 'translate-x-0'
                          }`}
                        />
                      </button>
                    </div>
                  </div>
                </div>

                {/* Cụm 3: HÀNH ĐỘNG CÁ NHÂN (XÓA LỊCH SỬ TRÒ CHUYỆN & RỜI VÒNG TRÒN) */}
                <div className="space-y-2">
                  <span className="text-xs font-bold uppercase tracking-wider text-circle-slate dark:text-white/60 px-1">
                    {t.circle.actionsHeader}
                  </span>
                  <div className="rounded-2xl border border-circle-hairline dark:border-circle-dark-hairline bg-circle-canvas/30 dark:bg-circle-dark-surface divide-y divide-circle-hairline/60 dark:divide-circle-dark-hairline/60 overflow-hidden">
                    {Boolean(generalChannelId) && (
                      <button
                        type="button"
                        onClick={() => setIsClearChatModalOpen(true)}
                        className="w-full flex items-center justify-between gap-3 px-4 sm:px-5 py-3.5 text-left hover:bg-circle-wash/60 dark:hover:bg-white/5 transition-colors"
                      >
                        <span className="flex items-center gap-2.5 text-xs font-semibold text-circle-charcoal dark:text-white">
                          <Trash2 className="h-4 w-4 shrink-0 text-circle-slate dark:text-white/60" />
                          <span>{t.chat.clearChatAction}</span>
                        </span>
                        <ChevronRight className="h-4 w-4 shrink-0 text-circle-slate dark:text-white/60" />
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        if (isOwner && members.length > 1) {
                          setErrorMessage(t.circle.cannotLeaveOwnerAlert);
                        } else {
                          setConfirmLeave(true);
                        }
                      }}
                      className="w-full flex items-center justify-between gap-3 px-4 sm:px-5 py-3.5 text-left hover:bg-circle-danger/10 dark:hover:bg-circle-dark-danger/15 transition-colors"
                    >
                      <span className="flex items-center gap-2.5 text-xs font-semibold text-circle-danger dark:text-circle-dark-danger">
                        <LogOut className="h-4 w-4 shrink-0" />
                        <span>{t.circle.leaveCircle}</span>
                      </span>
                      <ChevronRight className="h-4 w-4 shrink-0 text-circle-danger dark:text-circle-dark-danger/70" />
                    </button>
                  </div>
                </div>
              </div>
            )}

            {/* =========================================================================
                TAB 4: THIẾT LẬP VÒNG TRÒN (OWNER ONLY)
               ========================================================================= */}
            {visibleTab === 'circleSettings' && isOwner && (
              <div className="space-y-5">
                {/* Cụm 1: QUY MÔ & PHÊ DUYỆT THAM GIA */}
                <div className="space-y-2">
                  <span className="text-xs font-bold uppercase tracking-wider text-circle-slate dark:text-white/60 px-1">
                    {t.circle.joinScopeSection}
                  </span>
                  <div className="rounded-2xl border border-circle-hairline dark:border-circle-dark-hairline bg-circle-canvas/30 dark:bg-circle-dark-surface p-4 sm:p-5 divide-y divide-circle-hairline/60 dark:divide-circle-dark-hairline/60">
                    {/* Cần trưởng nhóm phê duyệt */}
                    <div className="flex items-center justify-between gap-4 pb-3.5">
                      <div>
                        <span className="text-xs font-semibold text-circle-charcoal dark:text-white block">
                          {t.circle.requireApprovalTitle}
                        </span>
                        <span className="text-[11px] text-circle-slate dark:text-white/60 block">
                          {formIsPrivate ? t.circle.privacyPrivateDesc : t.circle.privacyPublicDesc}
                        </span>
                      </div>

                      <button
                        type="button"
                        onClick={handleToggleApproval}
                        className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none ${
                          formIsPrivate ? 'bg-circle-primary' : 'bg-circle-hairline dark:bg-circle-dark-surface'
                        }`}
                      >
                        <span
                          className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow ring-0 transition duration-200 ease-in-out ${
                            formIsPrivate ? 'translate-x-5' : 'translate-x-0'
                          }`}
                        />
                      </button>
                    </div>

                    {/* Số lượng thành viên tối đa (2 - 50, mặc định 50) */}
                    <div className="pt-3.5 space-y-2">
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                        <div className="space-y-0.5">
                          <span className="text-xs font-semibold text-circle-charcoal dark:text-white flex items-center gap-1.5">
                            <Users className="h-4 w-4 text-circle-sage dark:text-circle-dark-primary" />
                            <span>{t.circle.maxMembersLabel}</span>
                          </span>
                          <p className="text-[11px] text-circle-slate dark:text-white/60">
                            {t.circle.maxMembersHint}
                          </p>
                        </div>

                        <div className="flex items-center shrink-0">
                          <input
                            type="number"
                            min={CIRCLE_MIN_MEMBERS}
                            max={CIRCLE_MAX_MEMBERS}
                            value={capacityInput}
                            onChange={(e) => handleCustomCapacityChange(e.target.value)}
                            onBlur={handleCustomCapacityBlur}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') {
                                e.preventDefault();
                                e.currentTarget.blur();
                              }
                            }}
                            placeholder={t.circle.maxMembersPlaceholder}
                            className="w-24 rounded-xl border border-circle-hairline dark:border-circle-dark-hairline bg-white dark:bg-circle-dark-canvas px-3 py-1.5 text-xs font-semibold text-circle-charcoal dark:text-white focus:outline-none focus:ring-1 focus:ring-circle-primary shadow-xs"
                          />
                        </div>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Cụm 2: GIẢI TÁN VÒNG TRÒN (OWNER ONLY) */}
                <div className="space-y-2">
                  <div className="rounded-2xl border border-circle-danger/30 dark:border-circle-dark-danger/35 bg-circle-danger/10 dark:bg-circle-dark-danger/15 p-4 sm:p-5">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                      <div className="min-w-0 flex-1">
                        <p className="text-xs font-semibold text-circle-charcoal dark:text-white">
                          {t.circle.deleteCircle}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteCircle(true)}
                        className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded-xl bg-circle-danger hover:bg-circle-danger text-white text-xs font-bold transition-all shadow-xs shrink-0 cursor-pointer"
                      >
                        <Trash2 className="h-4 w-4" />
                        <span>{t.circle.deleteCircle}</span>
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* =========================================================================
                TAB 5: TRỢ GIÚP & BÁO CÁO (CLUSTERED CARDS)
               ========================================================================= */}
            {visibleTab === 'supportReports' && (
              <div className="space-y-5">
                {/* Cụm 1: BÁO CÁO VI PHẠM */}
                <div className="space-y-2">
                  <span className="text-xs font-bold uppercase tracking-wider text-circle-slate dark:text-white/60 px-1">
                    {t.circle.reportsViolationTitle || 'BÁO CÁO VI PHẠM'}
                  </span>
                  <div className="rounded-2xl border border-circle-hairline dark:border-circle-dark-hairline bg-circle-canvas/30 dark:bg-circle-dark-surface p-4 sm:p-5 divide-y divide-circle-hairline/60 dark:divide-circle-dark-hairline/60">
                    {/* Báo cáo vi phạm Vòng tròn */}
                    <div className="py-2 space-y-3">
                      <div className="flex items-center justify-between gap-4">
                        <div className="flex items-start gap-3 min-w-0">
                          <AlertTriangle className="h-4 w-4 text-circle-warning shrink-0 mt-0.5" />
                          <div>
                            <h5 className="text-xs font-bold text-circle-charcoal dark:text-white">
                              {t.circle.reportCircleTitle}
                            </h5>
                            <p className="text-xs text-circle-slate dark:text-white/60 mt-0.5">
                              {t.circle.reportCircleDesc}
                            </p>
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            setIsReportOpen(!isReportOpen);
                            setIsReportUserOpen(false);
                          }}
                          className={`px-3.5 py-1.5 rounded-xl border text-xs font-semibold transition-all shrink-0 cursor-pointer ${
                            isReportOpen
                              ? 'border-circle-warning/50 bg-circle-warning/10 text-circle-warning dark:text-circle-dark-warning'
                              : 'border-circle-hairline dark:border-circle-dark-hairline bg-white dark:bg-circle-dark-canvas text-circle-charcoal dark:text-white hover:border-circle-warning/40 hover:bg-circle-warning/5'
                          }`}
                        >
                          <span className="inline-flex items-center gap-2"><Flag size={16} className="shrink-0" aria-hidden="true" />{isReportOpen ? t.common.collapse : t.circle.reportCircleBtn}</span>
                        </button>
                      </div>

                      {/* Sub-form Báo cáo vi phạm Vòng tròn */}
                      {isReportOpen && (
                        <form
                          onSubmit={handleSubmitReport}
                          className="rounded-2xl border border-circle-hairline dark:border-circle-dark-hairline bg-circle-canvas/50 dark:bg-circle-dark-canvas/50 p-4 space-y-3.5 animate-fadeIn"
                        >
                          <h6 className="text-xs font-bold text-circle-charcoal dark:text-white">
                            {t.circle.reportReasonLabel}
                          </h6>
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                            {(['HARASSMENT', 'THREAT', 'SPAM', 'PRIVACY', 'OTHER'] as ModerationReason[]).map((reasonKey) => {
                              const isChecked = reportReason === reasonKey;
                              return (
                                <label
                                  key={reasonKey}
                                  className={`p-2.5 rounded-xl border transition-all cursor-pointer flex items-center gap-2.5 text-xs font-medium ${
                                    isChecked
                                      ? 'border-circle-warning/50 bg-circle-warning/10 text-circle-warning dark:text-circle-dark-warning'
                                      : 'border-circle-hairline dark:border-circle-dark-hairline bg-white dark:bg-circle-dark-surface text-circle-charcoal dark:text-white hover:bg-circle-wash dark:hover:bg-circle-dark-wash'
                                  }`}
                                >
                                  <input
                                    type="radio"
                                    name="reportReason"
                                    value={reasonKey}
                                    checked={isChecked}
                                    onChange={(e) => setReportReason(e.target.value as ModerationReason)}
                                    className="accent-circle-warning"
                                  />
                                  <span>{t.moderation[reasonKey]}</span>
                                </label>
                              );
                            })}
                          </div>

                          <div className="space-y-1">
                            <textarea
                              value={customReportText}
                              onChange={(e) => setCustomReportText(e.target.value)}
                              placeholder={reportReason === 'OTHER' ? t.circle.reportReasonOtherPlaceholder : t.moderation.note}
                              rows={2}
                              maxLength={1000}
                              className="w-full rounded-xl border border-circle-hairline dark:border-circle-dark-hairline bg-white dark:bg-circle-dark-surface p-3 text-xs text-circle-charcoal dark:text-white placeholder:text-circle-slate focus:outline-none focus:ring-1 focus:ring-circle-warning"
                            />
                            {reportFieldError && (
                              <p className="text-xs text-circle-danger">{reportFieldError}</p>
                            )}
                          </div>

                          <div className="flex justify-end gap-2 pt-1">
                            <button
                              type="button"
                              onClick={() => setIsReportOpen(false)}
                              className="px-3.5 py-1.5 rounded-xl border border-circle-hairline dark:border-circle-dark-hairline text-xs font-semibold text-circle-slate dark:text-white/70 hover:bg-circle-wash dark:hover:bg-circle-dark-wash transition-colors"
                            >
                              {t.common.cancel}
                            </button>
                            <button
                              type="submit"
                              disabled={isSubmittingReport}
                              className="px-4 py-1.5 rounded-xl bg-circle-warning hover:bg-circle-warning text-white text-xs font-bold shadow-xs cursor-pointer transition-colors disabled:opacity-50"
                            >
                              {isSubmittingReport ? t.common.loading : t.circle.sendReportBtn}
                            </button>
                          </div>
                        </form>
                      )}
                    </div>

                    {/* Báo cáo người dùng vi phạm */}
                    <div className="py-2 space-y-3">
                      <div className="flex items-center justify-between gap-4">
                        <div className="flex items-start gap-3 min-w-0">
                          <UserX className="h-4 w-4 text-circle-warning shrink-0 mt-0.5" />
                          <div>
                            <h5 className="text-xs font-bold text-circle-charcoal dark:text-white">
                              {t.circle.reportUserTitle}
                            </h5>
                            <p className="text-xs text-circle-slate dark:text-white/60 mt-0.5">
                              {t.circle.reportUserDesc}
                            </p>
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            setIsReportUserOpen(!isReportUserOpen);
                            setIsReportOpen(false);
                          }}
                          className={`px-3.5 py-1.5 rounded-xl border text-xs font-semibold transition-all shrink-0 cursor-pointer ${
                            isReportUserOpen
                              ? 'border-circle-warning/50 bg-circle-warning/10 text-circle-warning dark:text-circle-dark-warning'
                              : 'border-circle-hairline dark:border-circle-dark-hairline bg-white dark:bg-circle-dark-canvas text-circle-charcoal dark:text-white hover:border-circle-warning/40 hover:bg-circle-warning/5'
                          }`}
                        >
                          <span className="inline-flex items-center gap-2"><Flag size={16} className="shrink-0" aria-hidden="true" />{isReportUserOpen ? t.common.collapse : t.circle.reportUserBtn}</span>
                        </button>
                      </div>

                      {/* Sub-form Báo cáo người dùng */}
                      {isReportUserOpen && (
                        <form
                          onSubmit={handleSubmitReportUser}
                          className="rounded-2xl border border-circle-hairline dark:border-circle-dark-hairline bg-circle-canvas/50 dark:bg-circle-dark-canvas/50 p-4 space-y-3.5 animate-fadeIn"
                        >
                          <div className="space-y-1.5">
                            <h6 className="text-xs font-bold text-circle-charcoal dark:text-white">
                              {t.circle.selectReportUserPrompt}
                            </h6>
                            <select
                              value={reportedUserId}
                              onChange={(e) => setReportedUserId(e.target.value)}
                              className="w-full rounded-xl border border-circle-hairline dark:border-circle-dark-hairline bg-white dark:bg-circle-dark-surface px-3 py-2 text-xs text-circle-charcoal dark:text-white focus:outline-none focus:ring-1 focus:ring-circle-warning"
                            >
                              <option value="">{t.circle.selectMemberDefaultOption}</option>
                              {members
                                .filter((m) => m.userId !== user?.id)
                                .map((m) => (
                                  <option key={m.id} value={m.userId}>
                                    {m.nickname || m.user?.profile?.displayName || m.user?.email || 'Member'}
                                  </option>
                                ))}
                            </select>
                          </div>

                          <div className="space-y-1.5">
                            <h6 className="text-xs font-bold text-circle-charcoal dark:text-white">
                              {t.circle.reportReasonLabel}
                            </h6>
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                              {(['HARASSMENT', 'THREAT', 'SPAM', 'PRIVACY', 'OTHER'] as ModerationReason[]).map((reasonKey) => {
                                const isChecked = reportUserReason === reasonKey;
                                return (
                                  <label
                                    key={reasonKey}
                                    className={`p-2.5 rounded-xl border transition-all cursor-pointer flex items-center gap-2.5 text-xs font-medium ${
                                      isChecked
                                        ? 'border-circle-warning/50 bg-circle-warning/10 text-circle-warning dark:text-circle-dark-warning'
                                        : 'border-circle-hairline dark:border-circle-dark-hairline bg-white dark:bg-circle-dark-surface text-circle-charcoal dark:text-white hover:bg-circle-wash dark:hover:bg-circle-dark-wash'
                                    }`}
                                  >
                                    <input
                                      type="radio"
                                      name="reportUserReason"
                                      value={reasonKey}
                                      checked={isChecked}
                                      onChange={(e) => setReportUserReason(e.target.value as ModerationReason)}
                                      className="accent-circle-warning"
                                    />
                                    <span>{t.moderation[reasonKey]}</span>
                                  </label>
                                );
                              })}
                            </div>
                          </div>

                          <div className="space-y-1">
                            <textarea
                              value={customReportUserText}
                              onChange={(e) => setCustomReportUserText(e.target.value)}
                              placeholder={reportUserReason === 'OTHER' ? t.circle.reportDetailPlaceholder : t.moderation.note}
                              rows={2}
                              maxLength={1000}
                              className="w-full rounded-xl border border-circle-hairline dark:border-circle-dark-hairline bg-white dark:bg-circle-dark-surface p-3 text-xs text-circle-charcoal dark:text-white placeholder:text-circle-slate focus:outline-none focus:ring-1 focus:ring-circle-warning"
                            />
                          </div>

                          {reportUserFieldError && (
                            <p className="text-xs text-circle-danger">{reportUserFieldError}</p>
                          )}

                          <div className="flex justify-end gap-2 pt-1">
                            <button
                              type="button"
                              onClick={() => setIsReportUserOpen(false)}
                              className="px-3.5 py-1.5 rounded-xl border border-circle-hairline dark:border-circle-dark-hairline text-xs font-semibold text-circle-slate dark:text-white/70 hover:bg-circle-wash dark:hover:bg-circle-dark-wash transition-colors"
                            >
                              {t.common.cancel}
                            </button>
                            <button
                              type="submit"
                              disabled={isSubmittingUserReport}
                              className="px-4 py-1.5 rounded-xl bg-circle-warning hover:bg-circle-warning text-white text-xs font-bold shadow-xs cursor-pointer transition-colors disabled:opacity-50"
                            >
                              {isSubmittingUserReport ? t.common.loading : t.circle.sendReportBtn}
                            </button>
                          </div>
                        </form>
                      )}
                    </div>
                  </div>
                </div>

                {/* Cụm 2: HƯỚNG DẪN & TIÊU CHUẨN CỘNG ĐỒNG */}
                <div className="space-y-2">
                  <span className="text-xs font-bold uppercase tracking-wider text-circle-slate dark:text-white/60 px-1">
                    {t.circle.communityGuidelinesHeader || 'HỖ TRỢ & HƯỚNG DẪN CỘNG ĐỒNG'}
                  </span>
                  <div className="rounded-2xl border border-circle-hairline dark:border-circle-dark-hairline bg-circle-canvas/30 dark:bg-circle-dark-surface p-4 sm:p-5 space-y-3">
                    <div className="flex items-center justify-between gap-4">
                      <div className="flex items-start gap-3 min-w-0">
                        <HelpCircle className="h-4 w-4 text-circle-sage dark:text-circle-dark-primary shrink-0 mt-0.5" />
                        <div>
                          <h5 className="text-xs font-bold text-circle-charcoal dark:text-white">
                            {t.circle.helpCenterTitle}
                          </h5>
                          <p className="text-xs text-circle-slate dark:text-white/60 mt-0.5">
                            {t.circle.safeGuideTitle}
                          </p>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => setIsHelpOpen(!isHelpOpen)}
                        className="px-3.5 py-1.5 rounded-xl border border-circle-hairline dark:border-circle-dark-hairline bg-white dark:bg-circle-dark-canvas hover:bg-circle-canvas dark:hover:bg-circle-dark-wash text-xs font-semibold text-circle-charcoal dark:text-white flex items-center gap-1.5 transition-all cursor-pointer shrink-0"
                      >
                        <span>{isHelpOpen ? t.common.collapse : t.common.viewGuide}</span>
                        <ChevronRight className={`h-3.5 w-3.5 transition-transform ${isHelpOpen ? 'rotate-90' : ''}`} />
                      </button>
                    </div>

                    {isHelpOpen && (
                      <div className="pt-2 grid grid-cols-1 gap-2 animate-fadeIn">
                        {[t.circle.safeRule1, t.circle.safeRule2, t.circle.safeRule3].map((rule, idx) => (
                          <div
                            key={idx}
                            className="p-3 rounded-xl bg-white dark:bg-circle-dark-canvas border border-circle-hairline dark:border-circle-dark-hairline text-xs text-circle-charcoal dark:text-white/80 flex items-start gap-2.5 leading-relaxed"
                          >
                            <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-circle-wash dark:bg-circle-dark-wash text-[11px] font-bold text-circle-sage dark:text-circle-dark-primary">
                              {idx + 1}
                            </span>
                            <span className="pt-0.5">{rule}</span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              </div>
            )}
          </div>
        </main>
      </div>

      {/* Unified Confirmation Modals (Rule 9) */}
      <ConfirmModal
        isOpen={!!confirmKickMemberId}
        onClose={() => setConfirmKickMemberId(null)}
        onConfirm={() => {
          if (confirmKickMemberId) void handleKickMember(confirmKickMemberId);
        }}
        title={t.circle.confirmKickTitle}
        description={t.circle.confirmKickWarning}
        confirmLabel={t.circle.kickMember}
        variant="danger"
        isLoading={removeMemberMutation.isPending}
      />

      <ConfirmModal
        isOpen={!!confirmTransferMemberId}
        onClose={() => setConfirmTransferMemberId(null)}
        onConfirm={() => {
          if (confirmTransferMemberId) void handleTransferOwnership(confirmTransferMemberId);
        }}
        title={t.circle.confirmTransferTitle}
        description={t.circle.confirmTransferWarning}
        confirmLabel={t.circle.transferOwnership}
        variant="warning"
        isLoading={transferOwnershipMutation.isPending}
      />

      <ConfirmModal
        isOpen={confirmLeave}
        onClose={() => setConfirmLeave(false)}
        onConfirm={handleLeaveCircle}
        title={t.circle.confirmLeaveTitle}
        description={t.circle.confirmLeaveWarning}
        confirmLabel={t.circle.leaveCircle}
        variant="danger"
        isLoading={leaveCircleMutation.isPending}
      />

      <ConfirmModal
        isOpen={confirmDeleteCircle}
        onClose={() => setConfirmDeleteCircle(false)}
        onConfirm={handleDeleteCircle}
        title={t.circle.deleteCircle}
        description={t.circle.deleteCircleConfirm}
        confirmLabel={t.circle.deleteCircle}
        variant="danger"
        isLoading={deleteCircleMutation.isPending}
      />
    </div>
    <ClearChatModal
      isOpen={isClearChatModalOpen}
      onClose={() => setIsClearChatModalOpen(false)}
      onConfirm={handleClearChat}
      isLoading={clearChatMutation.isPending}
    />
    {viewingMember && (
      <div role="button" tabIndex={0} onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); e.currentTarget.click(); } }}
        className="fixed inset-0 z-[70] flex items-center justify-center bg-black/55 backdrop-blur-xs p-4"
        onClick={() => setViewingMember(null)}
      >
        <div role="button" tabIndex={0} onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); e.currentTarget.click(); } }}
          className="relative w-full max-w-sm rounded-2xl bg-white dark:bg-circle-dark-surface border border-circle-hairline dark:border-circle-dark-hairline p-6 shadow-xl flex flex-col items-center text-center gap-3"
          onClick={(e) => e.stopPropagation()}
        >
          <button
            type="button"
            onClick={() => setViewingMember(null)}
            aria-label={t.common.close}
            className="absolute top-3 right-3 p-1.5 rounded-full bg-circle-canvas dark:bg-circle-dark-elevated text-circle-charcoal dark:text-circle-dark-text hover:opacity-80 transition-opacity"
          >
            <X className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => {
              if (viewingMember.user?.profile?.avatarUrl) {
                setPreviewMemberAvatar({
                  url: viewingMember.user.profile.avatarUrl,
                  name:
                    viewingMember.user?.profile?.displayName ||
                    viewingMember.user?.email?.split('@')[0] ||
                    'avatar',
                });
              }
            }}
            className="rounded-full focus:outline-none hover:opacity-90 transition-opacity"
          >
            <Avatar
              name={
                viewingMember.user?.profile?.displayName ||
                viewingMember.user?.email?.split('@')[0] ||
                t.auth.member
              }
              src={viewingMember.user?.profile?.avatarUrl}
              size={76}
            />
          </button>
          <div>
            <h3 className="text-lg font-bold text-circle-charcoal dark:text-circle-dark-text">
              {viewingMember.user?.profile?.displayName ||
                viewingMember.user?.email?.split('@')[0] ||
                t.auth.member}
            </h3>
            {viewingMember.user?.profile?.handle && (
              <p className="text-xs font-semibold text-circle-sage mt-1">
                @{viewingMember.user.profile.handle}
              </p>
            )}
          </div>
          {viewingMember.user?.profile?.bio && (
            <p className="text-xs text-circle-charcoal dark:text-circle-dark-text leading-relaxed">
              {viewingMember.user.profile.bio}
            </p>
          )}
        </div>
      </div>
    )}
    {previewMemberAvatar && (
      <div
        role="dialog"
        aria-modal="true"
        aria-label={previewMemberAvatar.name}
        className="fixed inset-0 z-[80] flex items-center justify-center bg-black/90 p-4"
        onClick={() => setPreviewMemberAvatar(null)}
      >
        <img
          src={previewMemberAvatar.url}
          alt={previewMemberAvatar.name}
          loading="lazy"
          decoding="async"
          className="max-h-[85vh] max-w-[90vw] rounded-xl object-contain"
        />
      </div>
    )}
    {previewCircleAvatarOpen && activeCircle.avatarUrl && (
      <MediaPreviewModal
        isOpen={previewCircleAvatarOpen}
        url={activeCircle.avatarUrl}
        fileName={`${activeCircle.name || 'circle-avatar'}.jpg`}
        mediaKind="image"
        senderName={activeCircle.name}
        senderAvatar={activeCircle.avatarUrl}
        sentAt={circleDetail?.updatedAt || activeCircle.updatedAt || activeCircle.createdAt}
        onClose={() => {
          setPreviewCircleAvatarOpen(false);
          setPreviewCircleMenuOpen(false);
        }}
        afterDownloadActions={
          <div ref={previewCircleMenuRef} className="relative">
            <button
              type="button"
              aria-label={t.collab.moreOptions}
              aria-expanded={previewCircleMenuOpen}
              onMouseDown={(e) => e.stopPropagation()}
              onClick={() => setPreviewCircleMenuOpen((prev) => !prev)}
              className="flex h-10 w-10 items-center justify-center rounded-full bg-white/15 hover:bg-white/25 text-white backdrop-blur-md transition-colors cursor-pointer"
            >
              <MoreVertical className="h-5 w-5" />
            </button>
            {previewCircleMenuOpen && (
              <div role="button" tabIndex={0} onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); e.currentTarget.click(); } }}
                onClick={(e) => e.stopPropagation()}
                className="absolute right-0 top-full mt-1.5 w-48 rounded-2xl bg-white/95 dark:bg-circle-dark-surface/95 border border-circle-hairline dark:border-circle-dark-hairline shadow-2xl backdrop-blur-2xl py-1.5 z-40 flex flex-col text-xs font-semibold text-circle-charcoal dark:text-circle-dark-text animate-in fade-in zoom-in-95 duration-150"
              >
                <button
                  type="button"
                  disabled={updateCircleMutation.isPending}
                  onClick={async () => {
                    try {
                      await updateCircleMutation.mutateAsync({ avatarUrl: '' });
                      setFormAvatar('');
                      setPreviewCircleMenuOpen(false);
                      setPreviewCircleAvatarOpen(false);
                      setSuccessMessage(t.auth.avatarRemovedSuccess);
                      setTimeout(() => {
                        setSuccessMessage(null);
                      }, 2000);
                    } catch (err: any) {
                      setPreviewCircleMenuOpen(false);
                      setPreviewCircleAvatarOpen(false);
                      setErrorMessage(err?.message || t.common.unknownError);
                    }
                  }}
                  className="w-full flex items-center gap-2.5 px-3.5 py-2 hover:bg-circle-danger/10 dark:hover:bg-circle-dark-danger/15 text-circle-danger dark:text-circle-dark-danger text-left transition-colors cursor-pointer disabled:opacity-50"
                >
                  <Trash2 className="h-4 w-4 text-circle-danger shrink-0" />
                  <span>{t.auth.removeAvatar}</span>
                </button>
              </div>
            )}
          </div>
        }
      />
    )}
    </>
  );
};
