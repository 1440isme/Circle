import * as ImagePicker from 'expo-image-picker';
import { mobileIconButtonStyle, webUserRadius } from '../ui/control-styles';
import { uploadMobileMedia } from '../../services/storage-upload.service';
import React, { useState, useEffect, useRef } from 'react';
import {
  Modal,
  View,
  TouchableOpacity,
  ScrollView,
  StyleSheet,
  Platform,
  ActivityIndicator,
  Share,
  Image as RNImage,
  Switch,
  KeyboardAvoidingView,
} from 'react-native';
import { Text, TextInput } from '../ui/UserTypography';
import { BlurView } from 'expo-blur';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useRouter, useSegments } from 'expo-router';
import {
  X,
  MessageSquare,
  Users,
  ShieldCheck,
  UserX,
  LogOut,
  Trash2,
  Crown,
  Check,
  Search,
  UserPlus,
  ChevronRight,
  AlertTriangle,
  ArrowLeft,
  Copy,
  Sliders,
  Eye,
  EyeOff,
  Bell,
  BellOff,
  Flag,
  HelpCircle,
  Image as ImageIcon,
  Link as LinkIcon,
  Pencil,
  Save,
  Share2,
  Camera,
  Bot,
  UserMinus,
  History,
} from 'lucide-react-native';
import { useThemeStore } from '../../stores/theme.store';
import { useLanguageStore } from '../../stores/language.store';
import { useAuthStore } from '../../stores/auth.store';
import { useCircleStore, CircleManageTab } from '../../stores/circle.store';
import { useSoundStore } from '../../stores/sound.store';
import { triggerSelectionHaptic } from '../../services/sound.service';
import { getGlassTheme } from '../../constants/glass-theme';
import { copyTextSafe } from '../../utils/clipboard';
import { searchPublicUsersApi } from '../../services/api';
import { MobileConfirmModal } from '../ui/MobileConfirmModal';
import {
  useCircleDetailQuery,
  useCircleMembersQuery,
  useCircleJoinRequestsQuery,
  useUpdateNicknameMutation,
  useRemoveMemberMutation,
  useTransferOwnershipMutation,
  useLeaveCircleMutation,
  useDeleteCircleMutation,
  useAddMembersMutation,
  useReviewJoinRequestMutation,
  useUpdateCircleMutation,
  useCreateReportMutation,
} from '../../hooks/use-circle-queries';
import { getStorageItem, setStorageItem } from '../../services/storage';
import { useEdgeSwipeDismiss } from '../../hooks/use-edge-swipe';
import { mobileApiRequest } from '../../services/api';
import { getActiveCircleMute } from '@circle/shared';
import { CircleNotificationSettings, CircleMuteDuration, UpdateCircleNotificationSettingsInput, MemberRole, PublicUserEntity, ModerationReason } from '@circle/types';
import { useQueryClient } from '@tanstack/react-query';
import { MessageBubbleThemes, MessageTheme } from '@circle/shared';
import { sendMobileCircleThemeUpdate } from '../../services/socket';

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/);
  if (parts.length === 1) return parts[0].substring(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

const AVATAR_PRESETS = [
  'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150&auto=format&fit=crop&q=80',
  'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=150&auto=format&fit=crop&q=80',
  'https://images.unsplash.com/photo-1494790108377-be9c29b29330?w=150&auto=format&fit=crop&q=80',
  'https://images.unsplash.com/photo-1522075469751-3a6694fb2f61?w=150&auto=format&fit=crop&q=80',
  'https://images.unsplash.com/photo-1517841905240-472988babdf9?w=150&auto=format&fit=crop&q=80',
  'https://images.unsplash.com/photo-1539571696357-5a69c17a67c6?w=150&auto=format&fit=crop&q=80',
];

const getRecentSearchesKey = (userId?: string) =>
  userId ? `circle_recent_user_searches_${userId}` : 'circle_recent_user_searches';

export function CircleManagementModal() {
  const {
    colors,
    resolvedTheme,
    theme,
    setTheme,
    messageTheme,
    setMessageTheme,
  } = useThemeStore();
  const t = useLanguageStore((s) => s.t);
  const user = useAuthStore((s) => s.user);
  const isDark = resolvedTheme === 'dark';
  const isGlass = true;
  const glassTheme = getGlassTheme(isDark);
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const segments = useSegments();

  const visible = useCircleStore((s) => s.manageModalVisible);
  const setVisible = useCircleStore((s) => s.setManageModalVisible);
  const activeTab = useCircleStore((s) => s.manageActiveTab);
  const setActiveTab = useCircleStore((s) => s.setManageActiveTab);
  const activeCircle = useCircleStore((s) => s.activeCircle);
  const setClearChatRequested = useCircleStore((s) => s.setClearChatRequested);
  const soundEnabled = useSoundStore((s) => s.soundEnabled);
  const toggleSound = useSoundStore((s) => s.toggleSound);

  // Queries
  const circleId = activeCircle?.id || null;
  const { data: detailData } = useCircleDetailQuery(circleId);
  const circle = detailData || activeCircle;

  const { data: members = [], isLoading: isLoadingMembers } = useCircleMembersQuery(circleId);
  const currentMember = members.find((m) => m.userId === user?.id);
  const userRole = (circle as any)?.role || currentMember?.role;
  const isOwner = userRole === MemberRole.OWNER || userRole === 'OWNER';
  const isOwnerOrAdmin = isOwner || userRole === MemberRole.ADMIN || userRole === 'ADMIN';

  const { data: joinRequests = [], isLoading: isLoadingRequests } =
    useCircleJoinRequestsQuery(circleId, isOwnerOrAdmin);

  // Mutations
  const updateNicknameMutation = useUpdateNicknameMutation(circleId || '');
  const removeMemberMutation = useRemoveMemberMutation(circleId || '');
  const transferOwnershipMutation = useTransferOwnershipMutation(circleId || '');
  const leaveCircleMutation = useLeaveCircleMutation(circleId || '');
  const deleteCircleMutation = useDeleteCircleMutation(circleId || '');
  const addMembersMutation = useAddMembersMutation(circleId || '');
  const reviewJoinRequestMutation = useReviewJoinRequestMutation(circleId || '');
  const updateCircleMutation = useUpdateCircleMutation(circleId || '');
  const createReportMutation = useCreateReportMutation(circleId || '');

  // Tab 1: Chat Info States (Pencil Edit Mode & Avatar Picker)
  const [isEditingChatInfo, setIsEditingChatInfo] = useState(false);
  const [formName, setFormName] = useState('');
  const [formAvatar, setFormAvatar] = useState('');
  const [isUploadingAvatar, setIsUploadingAvatar] = useState(false);
  const [isAvatarPickerOpen, setIsAvatarPickerOpen] = useState(false);

  // Tab 4: Circle Settings States (Auto-Save, Capacity Popup)
  const [formIsPrivate, setFormIsPrivate] = useState(false);
  const [formMaxMembers, setFormMaxMembers] = useState<number | null>(null);
  const [isCapacityModalOpen, setIsCapacityModalOpen] = useState(false);
  const [tempCapacityInput, setTempCapacityInput] = useState('');
  const [formThemeColor, setFormThemeColor] = useState<MessageTheme>(
    ((circle as any)?.themeColor as MessageTheme) || 'sage'
  );

  // Tab 2: Members Subtab ('roster' | 'requests')
  const [membersSubTab, setMembersSubTab] = useState<'roster' | 'requests'>('roster');

  // Member Action Dialogs
  const [editingMember, setEditingMember] = useState<{ id: string; nickname: string; name: string } | null>(null);
  const [nicknameInput, setNicknameInput] = useState('');
  const [isAddFriendsOpen, setIsAddFriendsOpen] = useState(false);
  const [selectedFriendIds, setSelectedFriendIds] = useState<string[]>([]);
  const [friendSearch, setFriendSearch] = useState('');
  const [memberSearch, setMemberSearch] = useState('');

  const [addMemberSearchResults, setAddMemberSearchResults] = useState<PublicUserEntity[]>([]);
  const [isSearchingAddMembers, setIsSearchingAddMembers] = useState(false);
  const [addMemberRecentUsers, setAddMemberRecentUsers] = useState<PublicUserEntity[]>([]);
  const addMemberSearchTimerRef = useRef<NodeJS.Timeout | null>(null);

  useEffect(() => {
    if (isAddFriendsOpen) {
      getStorageItem(getRecentSearchesKey(user?.id)).then((raw) => {
        if (raw) {
          try {
            setAddMemberRecentUsers(JSON.parse(raw));
          } catch {}
        } else {
          setAddMemberRecentUsers([]);
        }
      });
    }
  }, [isAddFriendsOpen, user?.id]);

  useEffect(() => {
    const q = friendSearch.trim();
    if (!q) {
      setAddMemberSearchResults([]);
      setIsSearchingAddMembers(false);
      return;
    }
    setIsSearchingAddMembers(true);
    if (addMemberSearchTimerRef.current) clearTimeout(addMemberSearchTimerRef.current);
    addMemberSearchTimerRef.current = setTimeout(async () => {
      try {
        const res = await searchPublicUsersApi(q);
        setAddMemberSearchResults(res || []);
      } catch {
        setAddMemberSearchResults([]);
      } finally {
        setIsSearchingAddMembers(false);
      }
    }, 250);
    return () => {
      if (addMemberSearchTimerRef.current) clearTimeout(addMemberSearchTimerRef.current);
    };
  }, [friendSearch]);

  // Tab 3: Notifications & Privacy States & Popups
  const [notificationBusy, setNotificationBusy] = useState(false);
  const [isChatMuted, setIsChatMuted] = useState(false);
  const [muteDuration, setMuteDuration] = useState('forever');
  const [isMuteDurationModalOpen, setIsMuteDurationModalOpen] = useState(false);
  const [messageNotificationLevel, setMessageNotificationLevel] = useState<'all' | 'mentions' | 'none'>('all');
  const [isMsgLevelModalOpen, setIsMsgLevelModalOpen] = useState(false);
  const [isCallsMuted, setIsCallsMuted] = useState(false);
  const [mutedMemberIds, setMutedMemberIds] = useState<string[]>([]);
  const [isManageMutedMembersOpen, setIsManageMutedMembersOpen] = useState(false);
  const [memberMuteSearch, setMemberMuteSearch] = useState('');

  const [readReceipts, setReadReceipts] = useState<boolean>(true);
  const [showTypingIndicator, setShowTypingIndicator] = useState<boolean>(true);
  const [allowAiProcessing, setAllowAiProcessing] = useState<boolean>(true);

  // Tab 5: Reports & Help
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

  // Feedback Banners & Inline Confirmation
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [subModalError, setSubModalError] = useState<string | null>(null);
  const [copiedLink, setCopiedLink] = useState(false);
  const [copiedCode, setCopiedCode] = useState(false);
  const [pendingConfirm, setPendingConfirm] = useState<{
    type: 'kick' | 'transfer' | 'leave' | 'delete';
    memberId?: string;
    title: string;
    message: string;
    confirmLabel: string;
    danger: boolean;
  } | null>(null);
  const [isConfirmBusy, setIsConfirmBusy] = useState(false);

  const edgePan = useEdgeSwipeDismiss({
    onDismiss: () => {
      if (pendingConfirm) {
        setPendingConfirm(null);
      } else if (activeTab !== 'menu') {
        setActiveTab('menu');
      } else {
        handleClose();
      }
    },
  });

  // Sync state when modal opens or circle changes
  useEffect(() => {
    if (visible && circle) {
      setIsEditingChatInfo(false);
      setFormName(circle.name || '');
      setFormAvatar(circle.avatarUrl || '');
      setFormIsPrivate(Boolean(circle.isPrivate));
      setFormMaxMembers(circle.maxMembers ?? null);
      setTempCapacityInput(circle.maxMembers ? String(circle.maxMembers) : '');
      setFormThemeColor(((circle as any)?.themeColor as MessageTheme) || 'sage');
      setMembersSubTab('roster');
      setErrorMessage(null);
      setSuccessMessage(null);
      setSubModalError(null);
      setPendingConfirm(null);
      setIsConfirmBusy(false);
      setIsAddFriendsOpen(false);
      setSelectedFriendIds([]);
      setFriendSearch('');
      setMemberSearch('');
      setIsReportOpen(false);
      setIsReportUserOpen(false);
      setIsHelpOpen(false);
      setIsManageMutedMembersOpen(false);
      setIsAvatarPickerOpen(false);
      setIsMuteDurationModalOpen(false);
      setIsMsgLevelModalOpen(false);
      setIsCapacityModalOpen(false);
      setEditingMember(null);

      if (circle?.id) {
        getStorageItem(`circle_${circle.id}_read_receipts`).then((v) => {
          if (v !== null) setReadReceipts(v === 'true');
        });
        getStorageItem(`circle_${circle.id}_typing_indicator`).then((v) => {
          if (v !== null) setShowTypingIndicator(v === 'true');
        });
        getStorageItem(`circle_${circle.id}_ai_processing`).then((v) => {
          if (v !== null) setAllowAiProcessing(v === 'true');
        });
      }
    }
  }, [visible, circle]);

  const handleClose = () => {
    setVisible(false);
    setActiveTab('menu');
    setMembersSubTab('roster');
    setIsEditingChatInfo(false);
    setEditingMember(null);
    setIsAddFriendsOpen(false);
    setIsManageMutedMembersOpen(false);
    setIsAvatarPickerOpen(false);
    setIsMuteDurationModalOpen(false);
    setIsMsgLevelModalOpen(false);
    setIsCapacityModalOpen(false);
    setIsReportOpen(false);
    setIsReportUserOpen(false);
    setErrorMessage(null);
    setSuccessMessage(null);
    setSubModalError(null);
    setPendingConfirm(null);
    setIsConfirmBusy(false);
  };

  const handleOpenClearChat = () => {
    if (!circle?.id) return;
    handleClose();
    if (segments[0] === 'circle') {
      setClearChatRequested(true);
    } else {
      router.push({
        pathname: '/circle/[id]' as any,
        params: { id: circle.id, openClearChat: '1' },
      });
    }
  };

  const inviteCode = circle?.inviteCode || '';
  const inviteLink = `https://circle.app/join?code=${inviteCode}`;

  const handleShareInvite = async () => {
    if (!circle) return;
    try {
      await Share.share({
        title: `CIRCLE - ${circle.name}`,
        message: `${t.circle.sharedContentText.replace('{name}', circle.name)}: ${inviteLink}`,
        url: inviteLink,
      });
    } catch {
      // User cancelled
    }
  };

  const handleCopyLink = async () => {
    const ok = await copyTextSafe(inviteLink);
    if (!ok) {
      setErrorMessage(t.common.copyFailed);
      setTimeout(() => setErrorMessage(null), 2500);
      return;
    }
    setCopiedLink(true);
    setSuccessMessage(t.circle.copiedInviteLink || t.common.copied);
    setTimeout(() => {
      setCopiedLink(false);
      setSuccessMessage(null);
    }, 2500);
  };

  const handleCopyCode = async () => {
    if (!inviteCode) return;
    const ok = await copyTextSafe(inviteCode);
    if (!ok) {
      setErrorMessage(t.common.copyFailed);
      setTimeout(() => setErrorMessage(null), 2500);
      return;
    }
    setCopiedCode(true);
    setSuccessMessage(t.circle.copiedInviteCode || t.common.copied);
    setTimeout(() => {
      setCopiedCode(false);
      setSuccessMessage(null);
    }, 2500);
  };

  const pickAvatar = async () => {
    try {
      const result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.7, allowsEditing: true, aspect: [1, 1] });
      if (!result.canceled && result.assets[0]) setFormAvatar(result.assets[0].uri);
    } catch {
      setErrorMessage(t.storage.uploadFailed);
    }
  };

  // Tab 1: Save Chat Information (Name, Avatar)
  const handleSaveChatInfo = async () => {
    setErrorMessage(null);
    setSuccessMessage(null);

    const targetName = formName.trim() || circle?.name || '';
    if (!targetName || targetName.length < 2) {
      setErrorMessage(t.validation.circleNameMinLength);
      return;
    }

    try {
      setIsUploadingAvatar(true);
      const url = formAvatar.trim();
      const savedUrl = /^(file|content):/.test(url)
        ? (await uploadMobileMedia({ folder: 'avatars', uri: url })).publicUrl : url;
      await updateCircleMutation.mutateAsync({
        name: targetName,
        avatarUrl: savedUrl || undefined,
      });
      setIsEditingChatInfo(false);
      setSuccessMessage(t.circle.savedSuccess);
      setTimeout(() => setSuccessMessage(null), 3000);
    } catch (err: any) {
      setErrorMessage(err?.message || t.circle.createError);
    } finally {
      setIsUploadingAvatar(false);
    }
  };

  // Tab 3: Chat Mute Toggle (Opens duration popup when turning ON)
  useEffect(() => {
    if (!visible || !circleId) return;
    let active = true;
    setNotificationBusy(true);
    mobileApiRequest<CircleNotificationSettings>(`/notifications/circles/${circleId}/settings`)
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
  }, [visible, circleId, t.notificationsCenter.settingsError]);

  const saveNotificationSettings = async (input: UpdateCircleNotificationSettingsInput) => {
    if (!circleId || notificationBusy) return false;
    setNotificationBusy(true);
    setErrorMessage(null);
    try {
      const { data } = await mobileApiRequest<CircleNotificationSettings>(`/notifications/circles/${circleId}/settings`, {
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

  const handleToggleChatMute = (willMute: boolean) => {
    if (willMute) setIsMuteDurationModalOpen(true);
    else void saveNotificationSettings({ mute: null });
  };

  const handleSelectMuteDuration = async (duration: string) => {
    if (await saveNotificationSettings({ mute: duration as CircleMuteDuration })) {
      setIsMuteDurationModalOpen(false);
    }
  };

  const getMuteDurationLabel = (dur: string) => {
    switch (dur) {
      case '15m': return t.circle.notificationMute15m;
      case '1h': return t.circle.notificationMute1h;
      case '8h': return t.circle.notificationMute8h;
      case '24h': return t.circle.notificationMute24h;
      case 'forever': return t.circle.muteUntilTurnOn;
      default: return dur;
    }
  };

  const getMsgLevelLabel = (lvl: 'all' | 'mentions' | 'none') => {
    switch (lvl) {
      case 'all': return t.circle.msgNotifyAll;
      case 'mentions': return t.circle.msgNotifyMentions;
      case 'none': return t.circle.msgNotifyNone;
    }
  };

  // Tab 4: Toggle Require Approval (Auto-Save)
  const handleToggleApproval = async () => {
    if (!isOwner) return;
    const nextPrivate = !formIsPrivate;
    setFormIsPrivate(nextPrivate);
    try {
      await updateCircleMutation.mutateAsync({
        isPrivate: nextPrivate,
        maxMembers: formMaxMembers,
      });
    } catch (err: any) {
      setErrorMessage(err?.message || t.circle.createError);
    }
  };

  // Tab 4: Capacity Change (Auto-Save via Popup)
  const handleApplyCapacity = async (max: number | null) => {
    if (!isOwner) return;
    setFormMaxMembers(max);
    setIsCapacityModalOpen(false);
    try {
      await updateCircleMutation.mutateAsync({
        isPrivate: formIsPrivate,
        maxMembers: max,
      });
    } catch (err: any) {
      setErrorMessage(err?.message || t.circle.createError);
    }
  };

  // Tab 4: Theme Color Change (Auto-Save & Realtime Socket Broadcast)
  const handleThemeColorChange = async (color: MessageTheme) => {
    setFormThemeColor(color);
    if (circleId) {
      sendMobileCircleThemeUpdate(circleId, color);
    }
    try {
      await updateCircleMutation.mutateAsync({
        themeColor: color,
      } as any);
    } catch (err: any) {
      setErrorMessage(err?.message || t.circle.createError);
    }
  };

  // Tab 2: Nicknames
  const handleOpenNicknameDialog = (memberId: string, currentNickname: string | null, displayName: string) => {
    setSubModalError(null);
    setEditingMember({ id: memberId, nickname: currentNickname || '', name: displayName });
    setNicknameInput(currentNickname || '');
  };

  const handleSaveNickname = async () => {
    if (!editingMember || !circleId) return;
    setSubModalError(null);
    try {
      await updateNicknameMutation.mutateAsync({
        memberId: editingMember.id,
        nickname: nicknameInput.trim() || null,
      });
      setEditingMember(null);
      setSuccessMessage(t.circle.nicknameUpdated);
      setTimeout(() => setSuccessMessage(null), 2500);
    } catch (err: any) {
      setSubModalError(err?.message || t.circle.actionFailed || t.common.unknownError);
    }
  };

  // Tab 2: Add Members Flow
  const handleToggleSelectFriend = (friendId: string, userObj?: PublicUserEntity) => {
    setSelectedFriendIds((prev) => {
      const exists = prev.includes(friendId);
      if (exists) {
        return prev.filter((id) => id !== friendId);
      } else {
        if (userObj) {
          getStorageItem(getRecentSearchesKey(user?.id)).then((raw) => {
            let list: PublicUserEntity[] = [];
            if (raw) {
              try {
                list = JSON.parse(raw);
              } catch {}
            }
            const updated = [userObj, ...list.filter((u) => u.id !== userObj.id)].slice(0, 8);
            setStorageItem(getRecentSearchesKey(user?.id), JSON.stringify(updated));
            setAddMemberRecentUsers(updated);
          });
        }
        return [...prev, friendId];
      }
    });
  };

  const handleSelectAllFriends = () => {
    if (selectedFriendIds.length === displayedAddUsers.length) {
      setSelectedFriendIds([]);
    } else {
      setSelectedFriendIds(displayedAddUsers.map((f) => f.id));
    }
  };

  const handleConfirmAddMembers = async () => {
    if (selectedFriendIds.length === 0 || !circleId) return;
    setSubModalError(null);
    try {
      await addMembersMutation.mutateAsync({ memberIds: selectedFriendIds });
      setIsAddFriendsOpen(false);
      setSelectedFriendIds([]);
      setFriendSearch('');
      setSuccessMessage(t.circle.addMembersSuccess);
      setTimeout(() => setSuccessMessage(null), 3000);
    } catch (err: any) {
      setSubModalError(err?.message || t.circle.actionFailed || t.common.unknownError);
    }
  };

  const handleKickMember = (memberId: string, name: string) => {
    setErrorMessage(null);
    setPendingConfirm({
      type: 'kick',
      memberId,
      title: t.circle.confirmKickTitle || t.circle.kickMember,
      message: t.circle.kickMemberConfirm.replace('{name}', name),
      confirmLabel: t.circle.kickMember,
      danger: true,
    });
  };

  const handleTransferOwnership = (newOwnerId: string, name: string) => {
    setErrorMessage(null);
    setPendingConfirm({
      type: 'transfer',
      memberId: newOwnerId,
      title: t.circle.confirmTransferTitle || t.circle.transferOwnership,
      message: t.circle.transferOwnershipConfirm.replace('{name}', name),
      confirmLabel: t.circle.transferOwnership,
      danger: true,
    });
  };

  const handleLeaveCircle = () => {
    setErrorMessage(null);
    if (isOwner && members.length > 1) {
      setErrorMessage(t.circle.cannotLeaveOwnerAlert || t.circle.ownerCannotLeaveMustTransfer);
      setTimeout(() => setErrorMessage(null), 5000);
      return;
    }
    setPendingConfirm({
      type: 'leave',
      title: t.circle.confirmLeaveTitle || t.circle.leaveCircle,
      message: t.circle.leaveCircleConfirm,
      confirmLabel: t.circle.leaveCircle,
      danger: true,
    });
  };

  const handleDeleteCircle = () => {
    setErrorMessage(null);
    setPendingConfirm({
      type: 'delete',
      title: t.circle.deleteCircle,
      message: t.circle.deleteCircleConfirm,
      confirmLabel: t.circle.deleteCircle,
      danger: true,
    });
  };

  const handleConfirmPendingAction = async () => {
    if (!pendingConfirm) return;
    setErrorMessage(null);
    setIsConfirmBusy(true);
    try {
      if (pendingConfirm.type === 'kick' && pendingConfirm.memberId) {
        await removeMemberMutation.mutateAsync(pendingConfirm.memberId);
        setSuccessMessage(t.circle.memberRemoved);
        setTimeout(() => setSuccessMessage(null), 2500);
      } else if (pendingConfirm.type === 'transfer' && pendingConfirm.memberId) {
        await transferOwnershipMutation.mutateAsync(pendingConfirm.memberId);
        setSuccessMessage(t.circle.transferSuccess);
        setTimeout(() => setSuccessMessage(null), 2500);
      } else if (pendingConfirm.type === 'leave') {
        await leaveCircleMutation.mutateAsync();
        setSuccessMessage(t.circle.leaveSuccess);
      } else if (pendingConfirm.type === 'delete') {
        await deleteCircleMutation.mutateAsync();
      }
      setPendingConfirm(null);
    } catch (err: any) {
      setErrorMessage(err?.message || t.circle.actionFailed || t.common.unknownError);
      setPendingConfirm(null);
    } finally {
      setIsConfirmBusy(false);
    }
  };

  const handleReviewRequest = async (requestId: string, status: 'APPROVED' | 'REJECTED') => {
    setErrorMessage(null);
    try {
      await reviewJoinRequestMutation.mutateAsync({
        requestId,
        input: { status },
      });
      setSuccessMessage(status === 'APPROVED' ? t.circle.joinRequestApproved : t.circle.joinRequestRejected);
      setTimeout(() => setSuccessMessage(null), 2500);
    } catch (err: any) {
      setErrorMessage(err?.message || t.circle.actionFailed || t.common.unknownError);
    }
  };

  const handleToggleMuteMember = (memberUserId: string) => {
    setMutedMemberIds((prev) =>
      prev.includes(memberUserId) ? prev.filter((id) => id !== memberUserId) : [...prev, memberUserId]
    );
  };

  const handleToggleReadReceipts = (val: boolean) => {
    setReadReceipts(val);
    if (circleId) {
      setStorageItem(`circle_${circleId}_read_receipts`, String(val));
    }
  };

  const handleToggleTypingIndicator = (val: boolean) => {
    setShowTypingIndicator(val);
    if (circleId) {
      setStorageItem(`circle_${circleId}_typing_indicator`, String(val));
    }
  };

  const handleToggleAiProcessing = (val: boolean) => {
    setAllowAiProcessing(val);
    if (circleId) {
      setStorageItem(`circle_${circleId}_ai_processing`, String(val));
    }
  };

  const handleSubmitReportCircle = async () => {
    if (!circleId) return;
    setReportFieldError(null);
    if (reportReason === 'OTHER' && !customReportText.trim()) {
      setReportFieldError(t.circle.reportReasonOtherRequired);
      return;
    }
    try {
      setIsSubmittingReport(true);
      await mobileApiRequest('/reports', {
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
      setTimeout(() => setSuccessMessage(null), 3500);
    } catch (err: any) {
      setReportFieldError(err?.message || t.circle.reportSendError || t.common.unknownError);
    } finally {
      setIsSubmittingReport(false);
    }
  };

  const handleSubmitReportUser = async () => {
    setReportUserFieldError(null);
    if (!reportedUserId || !circleId) {
      setReportUserFieldError(t.circle.selectMemberError);
      return;
    }
    if (reportUserReason === 'OTHER' && !customReportUserText.trim()) {
      setReportUserFieldError(t.circle.reportReasonOtherRequired);
      return;
    }
    try {
      setIsSubmittingUserReport(true);
      await mobileApiRequest('/reports', {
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
      setTimeout(() => setSuccessMessage(null), 3500);
    } catch (err: any) {
      setReportUserFieldError(err?.message || t.circle.reportSendError || t.common.unknownError);
    } finally {
      setIsSubmittingUserReport(false);
    }
  };

  if (!circle) return null;

  const filteredMembers = members.filter((m) => {
    const q = memberSearch.toLowerCase().trim();
    if (!q) return true;
    const name = m.user?.profile?.displayName || m.user?.email || '';
    const nick = m.nickname || '';
    return name.toLowerCase().includes(q) || nick.toLowerCase().includes(q);
  });

  const availableSearchResults = addMemberSearchResults.filter(
    (u) => !members.some((m) => m.userId === u.id),
  );
  const availableRecentUsers = addMemberRecentUsers.filter(
    (u) => !members.some((m) => m.userId === u.id),
  );
  const displayedAddUsers =
    friendSearch.trim().length > 0 ? availableSearchResults : availableRecentUsers;

  const getSubHeaderTitle = () => {
    switch (activeTab) {
      case 'chatInfo':
      case 'info':
        return t.circle.chatInfoTab;
      case 'members':
        return t.circle.settingsTabMembers;
      case 'privacySupport':
        return t.circle.notificationsAndPrivacyTab;
      case 'circleSettings':
      case 'settings':
        return t.circle.circleSettingsTab;
      case 'supportReports':
        return t.circle.supportAndReportsTab;
      case 'requests':
        return `${t.circle.joinRequestsTitle} (${joinRequests.length})`;
      default:
        return t.nav.circleSettings;
    }
  };

  return (
    <Modal
      visible={visible}
      animationType="slide"
      presentationStyle="fullScreen"
      statusBarTranslucent
      onRequestClose={handleClose}
    >
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        style={[
          styles.modalOverlay,
          {
            backgroundColor: colors.canvas,
            paddingTop: Math.max(insets.top, 16),
            paddingBottom: Math.max(insets.bottom, 16),
          },
        ]}
      >
        <View
          {...edgePan.panHandlers}
          style={[styles.sheetContainer, { backgroundColor: colors.canvas }]}
        >
          {/* Top Navigation Bar: Single Unified Clean Bar without nested icons in H1 */}
          <View style={[styles.header, { borderBottomColor: colors.hairline }]}>
            {activeTab !== 'menu' ? (
              <TouchableOpacity
                activeOpacity={0.7}
                hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                onPress={() => {
                  setPendingConfirm(null);
                  setActiveTab('menu');
                }}
                style={mobileIconButtonStyle(colors)}
                accessibilityLabel={t.common.back}
              >
                <ArrowLeft size={18} color={colors.text} />
              </TouchableOpacity>
            ) : (
              <View style={{ width: 32, height: 32 }} />
            )}

            <Text numberOfLines={1} style={[styles.title, { color: colors.text }]}>
              {activeTab === 'menu' ? t.nav.circleSettings : getSubHeaderTitle()}
            </Text>

            <TouchableOpacity
              onPress={handleClose}
              hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
              style={mobileIconButtonStyle(colors)}
              accessibilityLabel={t.common.close}
            >
              <X size={18} color={colors.subtle} />
            </TouchableOpacity>
          </View>

          {/* Unified Confirmation Modal (Rule 9) */}
          <MobileConfirmModal
            visible={!!pendingConfirm}
            onClose={() => setPendingConfirm(null)}
            onConfirm={handleConfirmPendingAction}
            title={pendingConfirm?.title || ''}
            description={pendingConfirm?.message}
            confirmLabel={pendingConfirm?.confirmLabel}
            variant={pendingConfirm?.danger ? 'danger' : 'primary'}
            isLoading={isConfirmBusy}
          />

          {/* Feedback Banners */}
          {errorMessage && (
            <View style={[styles.bannerBox, { backgroundColor: `${colors.danger}15`, borderColor: `${colors.danger}40` }]}>
              <AlertTriangle size={16} color={colors.danger} />
              <Text style={[styles.bannerText, { color: colors.danger }]}>{errorMessage}</Text>
            </View>
          )}
          {successMessage && (
            <View style={[styles.bannerBox, { backgroundColor: `${colors.success}15`, borderColor: `${colors.success}40` }]}>
              <Check size={16} color={colors.success} />
              <Text style={[styles.bannerText, { color: colors.success }]}>{successMessage}</Text>
            </View>
          )}

          {/* =========================================================================
              ROOT MENU: APPLE HIG GROUPED LIST LAYOUT WITH HERO CARD
             ========================================================================= */}
          {activeTab === 'menu' && (
            <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.tabContent}>
              {/* Circle Identity Hero Card */}
              <View style={[styles.heroSummaryCard, { backgroundColor: colors.surface, borderColor: colors.hairline }]}>
                <View style={[styles.heroAvatarBox, { backgroundColor: `${colors.primary}20` }]}>
                  {formAvatar || circle.avatarUrl ? (
                    <RNImage source={{ uri: (formAvatar || circle.avatarUrl) as string }} style={styles.heroAvatarImg} />
                  ) : (
                    <Text style={[styles.heroAvatarText, { color: colors.sage }]}>
                      {getInitials(formName || circle.name)}
                    </Text>
                  )}
                </View>

                {/* Name & Pencil Edit Action */}
                <View style={styles.heroNameRow}>
                  <Text numberOfLines={1} style={[styles.heroCircleName, { color: colors.text }]}>
                    {circle.name}
                  </Text>
                  <TouchableOpacity
                    activeOpacity={0.7}
                    onPress={() => {
                      setFormName(circle.name || '');
                      setFormAvatar(circle.avatarUrl || '');
                      setIsEditingChatInfo(!isEditingChatInfo);
                    }}
                    style={[
                      styles.heroEditPencilBtn,
                      { backgroundColor: isEditingChatInfo ? colors.primary : colors.wash },
                    ]}
                    hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                    accessibilityLabel={t.circle.editChatInfo}
                  >
                    <Pencil size={13} color={isEditingChatInfo ? colors.onPrimary : colors.text} />
                  </TouchableOpacity>
                </View>

                {/* Meta Row (Members count only - role badge removed) */}
                <View style={styles.heroMetaRow}>
                  <Text style={[styles.heroMetaText, { color: colors.subtle }]}>
                    {members.length} {t.circle.settingsTabMembers}
                  </Text>
                </View>

                {/* Quick Invite Code Pill */}
                {circle.inviteCode && (
                  <TouchableOpacity
                    activeOpacity={0.7}
                    onPress={handleShareInvite}
                    style={[styles.heroInvitePill, { backgroundColor: colors.wash, borderColor: colors.hairline }]}
                  >
                    <Share2 size={13} color={colors.text} />
                    <Text style={[styles.heroInvitePillText, { color: colors.text }]}>
                      {t.circle.inviteCodeLabel}: <Text style={{ fontWeight: '700' }}>{circle.inviteCode}</Text>
                    </Text>
                  </TouchableOpacity>
                )}

                {/* Inline Edit Form when Pencil is clicked */}
                {isEditingChatInfo && (
                  <View style={[styles.inlineEditCard, { borderTopColor: colors.hairline }]}>
                    <Text style={[styles.inlineEditTitle, { color: colors.text }]}>
                      {t.circle.editChatInfo}
                    </Text>

                    <View style={styles.formField}>
                      <Text style={[styles.label, { color: colors.text }]}>{t.circle.nameLabel}</Text>
                      <TextInput
                        value={formName}
                        onChangeText={setFormName}
                        placeholder={circle.name || t.circle.namePlaceholder}
                        placeholderTextColor={colors.subtle}
                        style={[
                          styles.input,
                          { backgroundColor: colors.wash, borderColor: colors.hairline, color: colors.text },
                        ]}
                      />
                    </View>

                    <View style={styles.formField}>
                      <Text style={[styles.label, { color: colors.text }]}>{t.circle.selectAvatarPreset}</Text>
                      <View style={styles.avatarPresetsGrid}>
                        {AVATAR_PRESETS.map((presetUrl, idx) => {
                          const isSelected = formAvatar === presetUrl;
                          return (
                            <TouchableOpacity
                              key={idx}
                              activeOpacity={0.8}
                              onPress={() => setFormAvatar(presetUrl)}
                              style={[
                                styles.presetAvatarBtn,
                                { borderColor: isSelected ? colors.sage : colors.hairline },
                                isSelected && { borderWidth: 2.5 },
                              ]}
                            >
                              <RNImage source={{ uri: presetUrl }} style={styles.presetAvatarImg} />
                              {isSelected && (
                                <View style={[styles.presetCheckBadge, { backgroundColor: colors.primary }]}>
                                  <Check size={11} color={colors.onPrimary} />
                                </View>
                              )}
                            </TouchableOpacity>
                          );
                        })}
                      </View>
                    </View>

                    <TouchableOpacity accessibilityRole="button" disabled={isUploadingAvatar} onPress={pickAvatar}>
                      <Text style={{ color: colors.primary, paddingVertical: 8 }}>{t.auth.uploadAvatarBtn}</Text>
                    </TouchableOpacity>
                    <View style={styles.inlineEditActions}>
                      <TouchableOpacity
                        activeOpacity={0.8}
                        onPress={() => setIsEditingChatInfo(false)}
                        style={[styles.inlineCancelBtn, { backgroundColor: colors.wash, borderColor: colors.hairline }]}
                      >
                        <Text style={[styles.inlineCancelText, { color: colors.text }]}>{t.common.cancel}</Text>
                      </TouchableOpacity>

                      <TouchableOpacity
                        activeOpacity={0.8}
                        disabled={isUploadingAvatar || updateCircleMutation.isPending}
                        onPress={handleSaveChatInfo}
                        style={[styles.inlineSaveBtn, { backgroundColor: colors.primary }]}
                      >
                        {isUploadingAvatar || updateCircleMutation.isPending ? (
                          <ActivityIndicator color={colors.onPrimary} size="small" />
                        ) : (
                          <Text style={[styles.inlineSaveText, { color: colors.onPrimary }]}>{t.common.save}</Text>
                        )}
                      </TouchableOpacity>
                    </View>
                  </View>
                )}
              </View>

              {/* Group 1: Thành viên & Thông báo */}
              <View style={styles.sectionGroupWrapper}>
                <Text style={[styles.sectionGroupTitle, { color: colors.subtle }]}>
                  {t.circle.chatAndMembersHeader}
                </Text>
                <View style={[styles.menuSectionCard, { backgroundColor: colors.surface, borderColor: colors.hairline }]}>
                  {/* Thành viên */}
                  <TouchableOpacity
                    activeOpacity={0.7}
                    onPress={() => setActiveTab('members')}
                    style={[styles.menuRowItem, { borderBottomColor: colors.hairline, borderBottomWidth: StyleSheet.hairlineWidth }]}
                  >
                    <Users size={18} color={colors.text} />
                    <View style={styles.menuRowContent}>
                      <Text style={[styles.menuRowTitle, { color: colors.text }]}>
                        {t.circle.settingsTabMembers}
                      </Text>
                    </View>
                    <View style={styles.menuRowRight}>
                      <View style={[styles.countBadge, { backgroundColor: colors.wash }]}>
                        <Text style={[styles.countBadgeText, { color: colors.text }]}>{members.length}</Text>
                      </View>
                      <ChevronRight size={18} color={colors.subtle} />
                    </View>
                  </TouchableOpacity>

                  {/* 3. Thông báo & Quyền riêng tư */}
                  <TouchableOpacity
                    activeOpacity={0.7}
                    onPress={() => setActiveTab('privacySupport')}
                    style={styles.menuRowItem}
                  >
                    <Bell size={18} color={colors.text} />
                    <View style={styles.menuRowContent}>
                      <Text style={[styles.menuRowTitle, { color: colors.text }]}>
                        {t.circle.notificationsAndPrivacyTab}
                      </Text>
                    </View>
                    <ChevronRight size={18} color={colors.subtle} />
                  </TouchableOpacity>
                </View>
              </View>

              {/* Group 2: Quản trị Vòng tròn (Owner/Admin) */}
              {isOwnerOrAdmin && (
                <View style={styles.sectionGroupWrapper}>
                  <Text style={[styles.sectionGroupTitle, { color: colors.subtle }]}>
                    {t.circle.administrationHeader}
                  </Text>
                  <View style={[styles.menuSectionCard, { backgroundColor: colors.surface, borderColor: colors.hairline }]}>
                    <TouchableOpacity
                      activeOpacity={0.7}
                      onPress={() => setActiveTab('circleSettings')}
                      style={styles.menuRowItem}
                    >
                      <Sliders size={18} color={colors.text} />
                      <View style={styles.menuRowContent}>
                        <Text style={[styles.menuRowTitle, { color: colors.text }]}>
                          {t.circle.circleSettingsTab}
                        </Text>
                      </View>
                      <View style={styles.menuRowRight}>
                        {joinRequests.length > 0 && isOwner && (
                          <View style={[styles.requestCountBadge, { backgroundColor: '#DC2626' }]}>
                            <Text style={styles.requestCountText}>{joinRequests.length}</Text>
                          </View>
                        )}
                        <ChevronRight size={18} color={colors.subtle} />
                      </View>
                    </TouchableOpacity>
                  </View>
                </View>
              )}

              {/* Group: Màu chủ đề */}
              <View style={styles.sectionGroupWrapper}>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8, paddingHorizontal: 4 }}>
                  <Text style={[styles.sectionGroupTitle, { color: colors.subtle, marginBottom: 0 }]}>
                    {t.circle.themeColorHeader}
                  </Text>
                </View>
                <View style={[styles.menuSectionCard, { backgroundColor: colors.surface, borderColor: colors.hairline, padding: 16 }]}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
                    {(Object.keys(MessageBubbleThemes) as MessageTheme[]).map((key) => {
                      const item = MessageBubbleThemes[key];
                      const isSelected = formThemeColor === key;
                      return (
                        <TouchableOpacity
                          key={key}
                          activeOpacity={0.7}
                          hitSlop={{ top: 4, bottom: 4, left: 4, right: 4 }}
                          onPress={() => handleThemeColorChange(key)}
                          style={{
                            width: 38,
                            height: 38,
                            borderRadius: 19,
                            alignItems: 'center',
                            justifyContent: 'center',
                            borderWidth: isSelected ? 2.5 : 0,
                            borderColor: item.color,
                          }}
                        >
                          <View
                            style={{
                              width: isSelected ? 24 : 30,
                              height: isSelected ? 24 : 30,
                              borderRadius: isSelected ? 12 : 15,
                              backgroundColor: item.color,
                            }}
                          />
                        </TouchableOpacity>
                      );
                    })}
                  </View>
                </View>
              </View>

              {/* Group 3: Trợ giúp & Báo cáo */}
              <View style={styles.sectionGroupWrapper}>
                <Text style={[styles.sectionGroupTitle, { color: colors.subtle }]}>
                  {t.circle.supportAndReportHeader}
                </Text>
                <View style={[styles.menuSectionCard, { backgroundColor: colors.surface, borderColor: colors.hairline }]}>
                  <TouchableOpacity
                    activeOpacity={0.7}
                    onPress={() => setActiveTab('supportReports')}
                    style={styles.menuRowItem}
                  >
                    <HelpCircle size={18} color={colors.text} />
                    <View style={styles.menuRowContent}>
                      <Text style={[styles.menuRowTitle, { color: colors.text }]}>
                        {t.circle.supportAndReportsTab}
                      </Text>
                    </View>
                    <ChevronRight size={18} color={colors.subtle} />
                  </TouchableOpacity>
                </View>
              </View>

              {/* Group 4: Hành động */}
              <View style={styles.sectionGroupWrapper}>
                <Text style={[styles.sectionGroupTitle, { color: colors.subtle }]}>
                  {t.circle.actionsHeader}
                </Text>
                <View style={[styles.menuSectionCard, { backgroundColor: colors.surface, borderColor: colors.hairline }]}>
                  <TouchableOpacity
                    activeOpacity={0.7}
                    onPress={handleOpenClearChat}
                    style={[
                      styles.menuRowItem,
                      { borderBottomColor: colors.hairline, borderBottomWidth: StyleSheet.hairlineWidth },
                    ]}
                  >
                    <Trash2 size={18} color={colors.subtle} />
                    <View style={styles.menuRowContent}>
                      <Text style={[styles.menuRowTitle, { color: colors.text }]}>
                        {t.circle.clearHistoryBtn || t.chat.clearChatAction}
                      </Text>
                    </View>
                    <ChevronRight size={18} color={colors.subtle} />
                  </TouchableOpacity>

                  <TouchableOpacity
                    activeOpacity={0.7}
                    onPress={handleLeaveCircle}
                    style={[
                      styles.menuRowItem,
                      isOwner && { borderBottomColor: colors.hairline, borderBottomWidth: StyleSheet.hairlineWidth },
                    ]}
                  >
                    <LogOut size={18} color={colors.coral} />
                    <View style={styles.menuRowContent}>
                      <Text style={[styles.menuRowTitle, { color: colors.coral }]}>
                        {t.circle.leaveCircle}
                      </Text>
                    </View>
                    <ChevronRight size={18} color={colors.subtle} />
                  </TouchableOpacity>

                  {isOwner && (
                    <TouchableOpacity
                      activeOpacity={0.7}
                      onPress={handleDeleteCircle}
                      style={styles.menuRowItem}
                    >
                      <Trash2 size={18} color={colors.danger} />
                      <View style={styles.menuRowContent}>
                        <Text style={[styles.menuRowTitle, { color: colors.danger }]}>
                          {t.circle.deleteCircle}
                        </Text>
                      </View>
                      <ChevronRight size={18} color={colors.subtle} />
                    </TouchableOpacity>
                  )}
                </View>
              </View>
            </ScrollView>
          )}

          {/* =========================================================================
              SUB-VIEW 2: MEMBERS & JOIN REQUESTS (Thành viên)
             ========================================================================= */}
          {activeTab === 'members' && (
            <View style={styles.membersContainer}>
              {/* Segmented Subtabs: Thành viên (X) | Yêu cầu tham gia (Y) - Only for Owner/Admin */}
              {isOwnerOrAdmin && (
                <View style={[styles.segmentedSubTabs, { backgroundColor: colors.wash, borderColor: colors.hairline }]}>
                  <TouchableOpacity
                    activeOpacity={0.8}
                    onPress={() => setMembersSubTab('roster')}
                    style={[
                      styles.segmentBtn,
                      membersSubTab === 'roster' && [styles.segmentBtnActive, { backgroundColor: colors.surface, borderColor: colors.hairline }],
                    ]}
                  >
                    <Text
                      style={[
                        styles.segmentBtnText,
                        { color: membersSubTab === 'roster' ? colors.sage : colors.subtle },
                        membersSubTab === 'roster' && { fontWeight: '700' },
                      ]}
                    >
                      {t.circle.settingsTabMembers}
                    </Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    activeOpacity={0.8}
                    onPress={() => setMembersSubTab('requests')}
                    style={[
                      styles.segmentBtn,
                      membersSubTab === 'requests' && [styles.segmentBtnActive, { backgroundColor: colors.surface, borderColor: colors.hairline }],
                    ]}
                  >
                    <Text
                      style={[
                        styles.segmentBtnText,
                        { color: membersSubTab === 'requests' ? colors.sage : colors.subtle },
                        membersSubTab === 'requests' && { fontWeight: '700' },
                      ]}
                    >
                      {t.circle.joinRequestsTitle} ({joinRequests.length})
                    </Text>
                  </TouchableOpacity>
                </View>
              )}

              {/* Action Toolbar: + Thêm thành viên is ALWAYS visible */}
              <View style={styles.memberControlsRow}>
                <View style={[styles.searchBar, { backgroundColor: colors.surface, borderColor: colors.hairline, flex: 1 }]}>
                  <Search size={15} color={colors.subtle} />
                  <TextInput
                    value={memberSearch}
                    onChangeText={setMemberSearch}
                    placeholder={t.circle.friendsSearchPlaceholder}
                    placeholderTextColor={colors.subtle}
                    style={[styles.searchInput, { color: colors.text }]}
                  />
                </View>

                <TouchableOpacity
                  activeOpacity={0.8}
                  onPress={() => {
                    setSubModalError(null);
                    setIsAddFriendsOpen(true);
                  }}
                  style={[styles.addMemberBtn, { backgroundColor: colors.primary }]}
                >
                  <UserPlus size={15} color={colors.onPrimary} />
                  <Text style={[styles.addMemberBtnText, { color: colors.onPrimary }]}>
                    {t.circle.addMemberBtn}
                  </Text>
                </TouchableOpacity>
              </View>

              {/* Subtab 1: Roster */}
              {membersSubTab === 'roster' && (
                isLoadingMembers ? (
                  <ActivityIndicator style={{ marginVertical: 30 }} color={colors.sage} />
                ) : (
                  <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.memberList}>
                    {filteredMembers.map((m) => {
                      const realDisplayName = m.user?.profile?.displayName || m.user?.email?.split('@')[0] || t.circle.memberFallback;
                      const hasNickname = Boolean(m.nickname && m.nickname.trim().length > 0);
                      const displayTitle = hasNickname ? m.nickname : realDisplayName;
                      const isSelf = user?.id === m.userId;
                      const isMemberOwner = m.role === MemberRole.OWNER;
                      const isMemberAdmin = m.role === MemberRole.ADMIN;

                      return (
                        <View
                          key={m.id}
                          style={[
                            styles.memberItem,
                            { borderBottomColor: colors.hairline },
                          ]}
                        >
                          <View style={styles.memberLeft}>
                            <View style={[styles.avatarBox, { backgroundColor: `${colors.primary}20` }]}>
                              {m.user?.profile?.avatarUrl ? (
                                <RNImage source={{ uri: m.user.profile.avatarUrl }} style={styles.memberAvatarImg} />
                              ) : (
                                <Text style={[styles.avatarText, { color: colors.sage }]}>
                                  {getInitials(displayTitle || realDisplayName)}
                                </Text>
                              )}
                            </View>
                            <View style={styles.memberDetails}>
                              <View style={styles.nameRow}>
                                <Text numberOfLines={1} style={[styles.memberName, { color: colors.text }]}>
                                  {displayTitle}
                                </Text>
                                {isSelf && (
                                  <View style={[styles.selfBadge, { backgroundColor: colors.wash }]}>
                                    <Text style={[styles.selfBadgeText, { color: colors.subtle }]}>{t.circle.youBadge}</Text>
                                  </View>
                                )}
                                {/* Pencil Icon to change nickname */}
                                <TouchableOpacity
                                  activeOpacity={0.7}
                                  hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                                  onPress={() => handleOpenNicknameDialog(m.id, m.nickname ?? null, realDisplayName)}
                                  style={[styles.pencilBtn, { backgroundColor: colors.wash }]}
                                  accessibilityLabel={t.circle.editNickname}
                                >
                                  <Pencil size={12} color={colors.subtle} />
                                </TouchableOpacity>
                              </View>

                              {hasNickname ? (
                                <Text numberOfLines={1} style={[styles.subtleText, { color: colors.subtle }]}>
                                  {realDisplayName}
                                </Text>
                              ) : null}
                            </View>
                          </View>

                          {/* Right: Role & Actions */}
                          <View style={styles.memberRight}>
                            {isMemberOwner ? (
                              <View style={[styles.roleBadge, { backgroundColor: `${colors.warning || '#F59E0B'}20` }]}>
                                <Crown size={12} color={colors.warning || '#F59E0B'} />
                                <Text style={[styles.roleText, { color: colors.warning || '#F59E0B' }]}>
                                  {t.circle.memberRoleOwner}
                                </Text>
                              </View>
                            ) : isMemberAdmin ? (
                              <View style={[styles.roleBadge, { backgroundColor: `${colors.primary}20` }]}>
                                <ShieldCheck size={12} color={colors.sage} />
                                <Text style={[styles.roleText, { color: colors.sage }]}>
                                  {t.circle.memberRoleAdmin}
                                </Text>
                              </View>
                            ) : null}

                            {/* Owner Controls (Transfer & Kick) */}
                            {isOwner && !isMemberOwner && !isSelf && (
                              <View style={styles.memberActions}>
                                <TouchableOpacity
                                  hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}
                                  onPress={() => handleTransferOwnership(m.id, realDisplayName)}
                                  style={[styles.iconActionBtn, { backgroundColor: `${colors.warning || '#F59E0B'}15` }]}
                                  accessibilityLabel={t.circle.transferOwnership}
                                >
                                  <Crown size={14} color={colors.warning || '#F59E0B'} />
                                </TouchableOpacity>

                                <TouchableOpacity
                                  hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}
                                  onPress={() => handleKickMember(m.id, realDisplayName)}
                                  style={[styles.iconActionBtn, { backgroundColor: `${colors.danger}15` }]}
                                  accessibilityLabel={t.circle.kickMember}
                                >
                                  <UserX size={14} color={colors.danger} />
                                </TouchableOpacity>
                              </View>
                            )}
                          </View>
                        </View>
                      );
                    })}
                  </ScrollView>
                )
              )}

              {/* Subtab 2: Join Requests */}
              {membersSubTab === 'requests' && (
                <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.memberList}>
                  {isLoadingRequests ? (
                    <ActivityIndicator style={{ marginVertical: 30 }} color={colors.sage} />
                  ) : joinRequests.length === 0 ? (
                    <View style={[styles.emptyBox, { backgroundColor: colors.wash, marginVertical: 20 }]}>
                      <Text style={[styles.emptyText, { color: colors.subtle }]}>
                        {t.circle.noPendingJoinRequests}
                      </Text>
                    </View>
                  ) : (
                    joinRequests.map((req) => {
                      const reqName = req.user?.profile?.displayName || req.user?.email || t.chat.defaultMemberName;
                      return (
                        <View
                          key={req.id}
                          style={[styles.requestItem, { backgroundColor: colors.surface, borderColor: colors.hairline }]}
                        >
                          <View style={styles.memberLeft}>
                            <View style={[styles.avatarBox, { backgroundColor: `${colors.primary}20` }]}>
                              <Text style={[styles.avatarText, { color: colors.sage }]}>
                                {getInitials(reqName)}
                              </Text>
                            </View>
                            <View style={{ flex: 1 }}>
                              <Text style={[styles.memberName, { color: colors.text }]}>{reqName}</Text>
                              {req.message ? (
                                <Text style={[styles.requestMsg, { color: colors.text }]}>"{req.message}"</Text>
                              ) : null}
                            </View>
                          </View>

                          <View style={styles.requestActions}>
                            <TouchableOpacity
                              hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}
                              onPress={() => handleReviewRequest(req.id, 'APPROVED')}
                              style={[styles.acceptBtn, { backgroundColor: colors.primary }]}
                              accessibilityLabel={t.circle.approveJoinRequest}
                            >
                              <Check size={16} color={colors.onPrimary} />
                            </TouchableOpacity>
                            <TouchableOpacity
                              hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}
                              onPress={() => handleReviewRequest(req.id, 'REJECTED')}
                              style={[styles.rejectBtn, { backgroundColor: `${colors.danger}20` }]}
                              accessibilityLabel={t.circle.rejectJoinRequest}
                            >
                              <X size={16} color={colors.danger} />
                            </TouchableOpacity>
                          </View>
                        </View>
                      );
                    })
                  )}
                </ScrollView>
              )}
            </View>
          )}

          {/* =========================================================================
              SUB-VIEW 3: NOTIFICATIONS & PRIVACY (Thông báo & Quyền riêng tư)
             ========================================================================= */}
          {activeTab === 'privacySupport' && (
            <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.tabContent}>
              {/* Section 1: Thông báo */}
              <View style={styles.sectionGroupWrapper}>
                <Text style={[styles.sectionGroupTitle, { color: colors.subtle }]}>
                  {t.circle.notificationsTitle}
                </Text>
                <View style={[styles.menuSectionCard, { backgroundColor: colors.surface, borderColor: colors.hairline }]}>
                  {/* 1. Tắt thông báo về đoạn chat (Opens duration popup on toggle) */}
                  <View style={[styles.preferenceRow, { borderBottomColor: colors.hairline, borderBottomWidth: StyleSheet.hairlineWidth }]}>
                    <View style={{ flex: 1, paddingRight: 10 }}>
                      <Text style={[styles.prefTitle, { color: colors.text }]}>
                        {t.circle.muteChat}
                      </Text>
                      {isChatMuted && (
                        <Text style={[styles.prefDesc, { color: colors.danger, fontWeight: '600' }]}>
                          {t.circle.mutingDurationPrefix}{getMuteDurationLabel(muteDuration)}
                        </Text>
                      )}
                    </View>
                    <Switch
                      value={isChatMuted}
                      onValueChange={handleToggleChatMute}
                      disabled={notificationBusy}
                      trackColor={{ false: colors.hairline, true: colors.primary }}
                    />
                  </View>

                  {/* When NOT muted: Message level (Popup selector) & Calls Mute */}
                  {!isChatMuted && (
                    <>
                      <TouchableOpacity
                        activeOpacity={0.7}
                        onPress={() => setIsMsgLevelModalOpen(true)}
                        style={[styles.preferenceRow, { borderBottomColor: colors.hairline, borderBottomWidth: StyleSheet.hairlineWidth }]}
                      >
                        <View style={{ flex: 1 }}>
                      <Text style={[styles.prefTitle, { color: colors.text }]}>
                        {t.circle.messageNotifications}
                      </Text>
                      <Text style={[styles.prefDesc, { color: colors.sage, fontWeight: '600' }]}>
                        {getMsgLevelLabel(messageNotificationLevel)}
                      </Text>
                    </View>
                    <ChevronRight size={16} color={colors.subtle} />
                  </TouchableOpacity>

                      {/* Tắt thông báo cuộc gọi */}
                      <View style={[styles.preferenceRow, { borderBottomColor: colors.hairline, borderBottomWidth: StyleSheet.hairlineWidth }]}>
                        <View style={{ flex: 1, paddingRight: 10 }}>
                          <Text style={[styles.prefTitle, { color: colors.text }]}>
                            {t.circle.muteCalls}
                          </Text>
                        </View>
                        <Switch
                          value={isCallsMuted}
                          onValueChange={(val) => setIsCallsMuted(val)}
                          trackColor={{ false: colors.hairline, true: colors.primary }}
                        />
                      </View>
                    </>
                  )}

                  {/* 2. Tắt thông báo từ thành viên (Popup) */}
                  <TouchableOpacity
                    activeOpacity={0.7}
                    onPress={() => setIsManageMutedMembersOpen(true)}
                    style={[styles.preferenceRow, { borderBottomColor: colors.hairline, borderBottomWidth: StyleSheet.hairlineWidth }]}
                  >
                    <View style={{ flex: 1 }}>
                      <Text style={[styles.prefTitle, { color: colors.text }]}>
                        {t.circle.muteMemberNotificationsTitle}
                      </Text>
                      <Text style={[styles.prefDesc, { color: colors.subtle }]}>
                        {mutedMemberIds.length > 0 ? t.circle.mutedMembersCount.replace('{count}', String(mutedMemberIds.length)) : t.circle.noMutedMembersText}
                      </Text>
                    </View>
                    <ChevronRight size={16} color={colors.subtle} />
                  </TouchableOpacity>

                  {/* 3. Âm thanh thông báo & hiệu ứng */}
                  <View style={styles.preferenceRow}>
                    <View style={{ flex: 1, paddingRight: 10 }}>
                      <Text style={[styles.prefTitle, { color: colors.text }]}>
                        {t.circle.soundEffectsTitle}
                      </Text>
                    </View>
                    <Switch
                      value={soundEnabled}
                      onValueChange={() => {
                        triggerSelectionHaptic();
                        toggleSound();
                      }}
                      trackColor={{ false: colors.hairline, true: colors.primary }}
                    />
                  </View>
                </View>
              </View>

              {/* Section 2: Quyền riêng tư */}
              <View style={styles.sectionGroupWrapper}>
                <Text style={[styles.sectionGroupTitle, { color: colors.subtle }]}>
                  {t.circle.privacySection}
                </Text>
                <View style={[styles.menuSectionCard, { backgroundColor: colors.surface, borderColor: colors.hairline }]}>
                  {/* Read Receipts */}
                  <View style={[styles.preferenceRow, { borderBottomColor: colors.hairline, borderBottomWidth: StyleSheet.hairlineWidth }]}>
                    <View style={{ flex: 1, paddingRight: 10 }}>
                      <Text style={[styles.prefTitle, { color: colors.text }]}>
                        {t.circle.readReceiptsTitle}
                      </Text>
                    </View>
                    <Switch
                      value={readReceipts}
                      onValueChange={handleToggleReadReceipts}
                      trackColor={{ false: colors.hairline, true: colors.primary }}
                    />
                  </View>

                  {/* Typing Indicator */}
                  <View style={[styles.preferenceRow, { borderBottomColor: colors.hairline, borderBottomWidth: StyleSheet.hairlineWidth }]}>
                    <View style={{ flex: 1, paddingRight: 10 }}>
                      <Text style={[styles.prefTitle, { color: colors.text }]}>
                        {t.circle.typingIndicatorTitle}
                      </Text>
                    </View>
                    <Switch
                      value={showTypingIndicator}
                      onValueChange={handleToggleTypingIndicator}
                      trackColor={{ false: colors.hairline, true: colors.primary }}
                    />
                  </View>

                  {/* AI Assistance */}
                  <View style={styles.preferenceRow}>
                    <View style={{ flex: 1, paddingRight: 10 }}>
                      <Text style={[styles.prefTitle, { color: colors.text }]}>
                        {t.circle.aiAssistanceTitle}
                      </Text>
                    </View>
                    <Switch
                      value={allowAiProcessing}
                      onValueChange={handleToggleAiProcessing}
                      trackColor={{ false: colors.hairline, true: colors.primary }}
                    />
                  </View>
                </View>
              </View>
            </ScrollView>
          )}

          {/* =========================================================================
              SUB-VIEW 4: CIRCLE GROUP SETTINGS (Thiết lập Vòng tròn)
             ========================================================================= */}
          {(activeTab === 'circleSettings' || activeTab === 'settings') && (
            <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.tabContent}>
              {/* Section 1: Cần trưởng nhóm phê duyệt & Giới hạn thành viên */}
              <View style={styles.sectionGroupWrapper}>
                <Text style={[styles.sectionGroupTitle, { color: colors.subtle }]}>
                  {t.circle.joinScopeHeader}
                </Text>
                <View style={[styles.menuSectionCard, { backgroundColor: colors.surface, borderColor: colors.hairline }]}>
                  {/* Switch Cần trưởng nhóm phê duyệt (Instant Auto-Save) */}
                  <View
                    style={[
                      styles.preferenceRow,
                      isOwner && { borderBottomColor: colors.hairline, borderBottomWidth: StyleSheet.hairlineWidth },
                    ]}
                  >
                    <View style={{ flex: 1, paddingRight: 10 }}>
                      <Text style={[styles.prefTitle, { color: colors.text }]}>
                        {t.circle.requireApprovalTitle}
                      </Text>
                    </View>
                    <Switch
                      value={formIsPrivate}
                      disabled={!isOwner}
                      onValueChange={handleToggleApproval}
                      trackColor={{ false: colors.hairline, true: colors.primary }}
                    />
                  </View>

                  {isOwner && (
                    <TouchableOpacity
                      activeOpacity={0.7}
                      onPress={() => {
                        setTempCapacityInput(formMaxMembers ? String(formMaxMembers) : '');
                        setIsCapacityModalOpen(true);
                      }}
                      style={styles.menuRowItem}
                    >
                      <Users size={18} color={colors.text} />
                      <View style={styles.menuRowContent}>
                        <Text style={[styles.menuRowTitle, { color: colors.text }]}>
                          {t.circle.capacityLimitBtn || t.circle.maxMembersLabel}
                        </Text>
                        <Text style={[styles.menuRowSub, { color: colors.subtle }]}>
                          {formMaxMembers
                            ? t.circle.circleCapacityCount
                                .replace('{count}', String(members.length))
                                .replace('{max}', String(formMaxMembers))
                            : t.circle.unlimited}
                        </Text>
                      </View>
                      <ChevronRight size={18} color={colors.subtle} />
                    </TouchableOpacity>
                  )}
                </View>
              </View>

              {/* Section 2: Mã mời & Liên kết tham gia */}
              <View style={styles.sectionGroupWrapper}>
                <Text style={[styles.sectionGroupTitle, { color: colors.subtle }]}>
                  {t.circle.inviteCodeAndLink}
                </Text>
                <View style={[styles.menuSectionCard, { backgroundColor: colors.surface, borderColor: colors.hairline }]}>
                  {/* 1. Mã mời tham gia */}
                  <View style={[styles.preferenceRow, { borderBottomColor: colors.hairline, borderBottomWidth: StyleSheet.hairlineWidth }]}>
                    <View style={{ flex: 1 }}>
                      <Text style={[styles.codeLabel, { color: colors.subtle }]}>
                        {t.circle.inviteCodeLabel}:
                      </Text>
                      <Text style={[styles.codeText, { color: colors.text }]}>{inviteCode || '------'}</Text>
                    </View>
                    <TouchableOpacity
                      onPress={handleCopyCode}
                      style={[styles.smallPrimaryBtn, { backgroundColor: colors.primary }]}
                    >
                      {copiedCode ? <Check size={14} color={colors.onPrimary} /> : <Copy size={14} color={colors.onPrimary} />}
                      <Text style={[styles.smallPrimaryBtnText, { color: colors.onPrimary }]}>
                        {copiedCode ? t.circle.copiedInviteCode : t.circle.copyCodeBtn}
                      </Text>
                    </TouchableOpacity>
                  </View>

                  {/* 2. Liên kết tham gia */}
                  <View style={styles.preferenceRow}>
                    <View style={{ flex: 1, paddingRight: 8 }}>
                      <Text style={[styles.codeLabel, { color: colors.subtle }]}>
                        {t.circle.linkTitle}:
                      </Text>
                      <Text numberOfLines={1} style={[styles.inviteLinkTextClean, { color: colors.text }]}>
                        {inviteLink}
                      </Text>
                    </View>
                    <View style={{ flexDirection: 'row', gap: 6 }}>
                      <TouchableOpacity
                        onPress={handleCopyLink}
                        style={[styles.smallOutlineBtn, { borderColor: colors.hairline, backgroundColor: colors.surface }]}
                      >
                        {copiedLink ? <Check size={14} color={colors.sage} /> : <Copy size={14} color={colors.text} />}
                        <Text style={[styles.smallOutlineBtnText, { color: colors.text }]}>
                          {copiedLink ? t.chat.copySuccess : t.chat.copyAction}
                        </Text>
                      </TouchableOpacity>
                      <TouchableOpacity
                        onPress={handleShareInvite}
                        style={[styles.smallOutlineBtn, { borderColor: colors.hairline, backgroundColor: colors.surface }]}
                      >
                        <Share2 size={14} color={colors.text} />
                      </TouchableOpacity>
                    </View>
                  </View>
                </View>
              </View>

              {/* Section 3: Giải tán Vòng tròn */}
              {isOwner && (
                <View style={styles.sectionGroupWrapper}>
                  <Text style={[styles.sectionGroupTitle, { color: colors.danger }]}>
                    {t.circle.dangerZone}
                  </Text>
                  <View style={[styles.menuSectionCard, { backgroundColor: colors.surface, borderColor: `${colors.danger}40` }]}>
                    <TouchableOpacity
                      activeOpacity={0.7}
                      onPress={handleDeleteCircle}
                      style={styles.menuRowItem}
                    >
                      <Trash2 size={18} color={colors.danger} />
                      <View style={styles.menuRowContent}>
                        <Text style={[styles.menuRowTitle, { color: colors.danger }]}>
                          {t.circle.deleteCircle}
                        </Text>
                      </View>
                      <ChevronRight size={18} color={colors.subtle} />
                    </TouchableOpacity>
                  </View>
                </View>
              )}
            </ScrollView>
          )}

          {/* =========================================================================
              SUB-VIEW 5: TRỢ GIÚP & BÁO CÁO (Trợ giúp & Báo cáo)
             ========================================================================= */}
          {activeTab === 'supportReports' && (
            <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.tabContent}>
              <View style={styles.sectionGroupWrapper}>
                <Text style={[styles.sectionGroupTitle, { color: colors.subtle }]}>
                  {t.circle.reportsViolationTitle || t.circle.reportViolationHeader}
                </Text>
                <View style={[styles.menuSectionCard, { backgroundColor: colors.surface, borderColor: colors.hairline }]}>
                  {/* 1. Báo cáo Vòng tròn (Inline expandable, matching Web) */}
                  <View style={{ borderBottomColor: colors.hairline, borderBottomWidth: StyleSheet.hairlineWidth }}>
                    <TouchableOpacity
                      activeOpacity={0.7}
                      onPress={() => {
                        setReportFieldError(null);
                        setIsReportOpen((prev) => !prev);
                        setIsReportUserOpen(false);
                      }}
                      style={styles.menuRowItem}
                    >
                      <Flag size={18} color="#F59E0B" />
                      <View style={styles.menuRowContent}>
                        <Text style={[styles.menuRowTitle, { color: colors.text }]}>
                          {t.circle.reportCircleTitle}
                        </Text>
                        <Text style={[{ fontSize: 12, marginTop: 2 }, { color: colors.subtle }]} numberOfLines={2}>
                          {t.circle.reportCircleDesc}
                        </Text>
                      </View>
                      <Text style={{ fontSize: 12, fontWeight: '600', color: colors.subtle }}>
                        {isReportOpen ? t.common.collapse : t.circle.reportCircleBtn}
                      </Text>
                    </TouchableOpacity>

                    {isReportOpen && (
                      <View style={{ paddingHorizontal: 14, paddingBottom: 14, gap: 10 }}>
                        <Text style={[styles.label, { color: colors.text }]}>{t.circle.reportReasonLabel}</Text>
                        <View style={{ gap: 6 }}>
                          {(['HARASSMENT', 'THREAT', 'SPAM', 'PRIVACY', 'OTHER'] as ModerationReason[]).map((r) => {
                            const selected = reportReason === r;
                            return (
                              <TouchableOpacity
                                key={r}
                                onPress={() => setReportReason(r)}
                                style={[
                                  styles.radioRow,
                                  {
                                    paddingHorizontal: 10,
                                    paddingVertical: 8,
                                    borderRadius: 10,
                                    borderWidth: 1,
                                    borderColor: selected ? '#F59E0B' : colors.hairline,
                                    backgroundColor: selected ? 'rgba(245, 158, 11, 0.1)' : colors.canvas,
                                  },
                                ]}
                              >
                                <View style={[styles.radioCircle, { borderColor: selected ? '#D97706' : colors.subtle }]}>
                                  {selected && <View style={[styles.radioDot, { backgroundColor: '#D97706' }]} />}
                                </View>
                                <Text style={[styles.radioLabel, { color: colors.text }]}>{t.moderation[r]}</Text>
                              </TouchableOpacity>
                            );
                          })}
                        </View>
                        <TextInput
                          value={customReportText}
                          onChangeText={setCustomReportText}
                          placeholder={reportReason === 'OTHER' ? t.circle.reportReasonOtherPlaceholder : t.moderation.note}
                          placeholderTextColor={colors.subtle}
                          multiline
                          maxLength={1000}
                          style={{
                            borderWidth: 1,
                            borderColor: colors.hairline,
                            borderRadius: 10,
                            padding: 10,
                            minHeight: 68,
                            color: colors.text,
                            backgroundColor: colors.canvas,
                            textAlignVertical: 'top',
                            fontSize: 13,
                          }}
                        />
                        {reportFieldError && (
                          <Text style={{ color: colors.danger, fontSize: 12 }}>{reportFieldError}</Text>
                        )}
                        <View style={styles.btnRow}>
                          <TouchableOpacity
                            onPress={() => setIsReportOpen(false)}
                            style={[styles.actionBtn, { backgroundColor: colors.wash }]}
                          >
                            <Text style={[styles.actionBtnText, { color: colors.text }]}>{t.common.cancel}</Text>
                          </TouchableOpacity>
                          <TouchableOpacity
                            onPress={handleSubmitReportCircle}
                            disabled={isSubmittingReport}
                            style={[styles.actionBtn, { backgroundColor: '#D97706' }]}
                          >
                            {isSubmittingReport ? (
                              <ActivityIndicator color="#FFFFFF" size="small" />
                            ) : (
                              <Text style={[styles.actionBtnText, { color: '#FFFFFF' }]}>{t.circle.sendReportBtn}</Text>
                            )}
                          </TouchableOpacity>
                        </View>
                      </View>
                    )}
                  </View>

                  {/* 2. Báo cáo thành viên (Inline expandable, matching Web) */}
                  <View>
                    <TouchableOpacity
                      activeOpacity={0.7}
                      onPress={() => {
                        setReportUserFieldError(null);
                        setIsReportUserOpen((prev) => !prev);
                        setIsReportOpen(false);
                      }}
                      style={styles.menuRowItem}
                    >
                      <UserX size={18} color="#F59E0B" />
                      <View style={styles.menuRowContent}>
                        <Text style={[styles.menuRowTitle, { color: colors.text }]}>
                          {t.circle.reportUserTitle}
                        </Text>
                        <Text style={[{ fontSize: 12, marginTop: 2 }, { color: colors.subtle }]} numberOfLines={2}>
                          {t.circle.reportUserDesc}
                        </Text>
                      </View>
                      <Text style={{ fontSize: 12, fontWeight: '600', color: colors.subtle }}>
                        {isReportUserOpen ? t.common.collapse : t.circle.reportUserBtn}
                      </Text>
                    </TouchableOpacity>

                    {isReportUserOpen && (
                      <View style={{ paddingHorizontal: 14, paddingBottom: 14, gap: 10 }}>
                        <Text style={[styles.label, { color: colors.text }]}>{t.circle.selectReportUserPrompt}</Text>
                        <ScrollView style={{ maxHeight: 140 }} nestedScrollEnabled>
                          {members.filter((m) => m.userId !== user?.id).map((m) => {
                            const mName = m.nickname || m.user?.profile?.displayName || m.user?.email || t.chat.defaultMemberName;
                            const isSelected = reportedUserId === m.userId;
                            return (
                              <TouchableOpacity
                                key={m.id}
                                onPress={() => {
                                  setReportUserFieldError(null);
                                  setReportedUserId(m.userId);
                                }}
                                style={[
                                  styles.radioRow,
                                  {
                                    paddingHorizontal: 10,
                                    paddingVertical: 8,
                                    borderRadius: 10,
                                    marginBottom: 4,
                                    backgroundColor: isSelected ? `${colors.primary}15` : colors.canvas,
                                  },
                                ]}
                              >
                                <View style={[styles.radioCircle, { borderColor: isSelected ? colors.sage : colors.subtle }]}>
                                  {isSelected && <View style={[styles.radioDot, { backgroundColor: colors.sage }]} />}
                                </View>
                                <Text style={[styles.radioLabel, { color: colors.text }]}>{mName}</Text>
                              </TouchableOpacity>
                            );
                          })}
                        </ScrollView>

                        <Text style={[styles.label, { color: colors.text }]}>{t.circle.reportReasonLabel}</Text>
                        <View style={{ gap: 6 }}>
                          {(['HARASSMENT', 'THREAT', 'SPAM', 'PRIVACY', 'OTHER'] as ModerationReason[]).map((r) => {
                            const selected = reportUserReason === r;
                            return (
                              <TouchableOpacity
                                key={r}
                                onPress={() => setReportUserReason(r)}
                                style={[
                                  styles.radioRow,
                                  {
                                    paddingHorizontal: 10,
                                    paddingVertical: 8,
                                    borderRadius: 10,
                                    borderWidth: 1,
                                    borderColor: selected ? '#F59E0B' : colors.hairline,
                                    backgroundColor: selected ? 'rgba(245, 158, 11, 0.1)' : colors.canvas,
                                  },
                                ]}
                              >
                                <View style={[styles.radioCircle, { borderColor: selected ? '#D97706' : colors.subtle }]}>
                                  {selected && <View style={[styles.radioDot, { backgroundColor: '#D97706' }]} />}
                                </View>
                                <Text style={[styles.radioLabel, { color: colors.text }]}>{t.moderation[r]}</Text>
                              </TouchableOpacity>
                            );
                          })}
                        </View>

                        <TextInput
                          value={customReportUserText}
                          onChangeText={setCustomReportUserText}
                          placeholder={reportUserReason === 'OTHER' ? t.circle.reportDetailPlaceholder : t.moderation.note}
                          placeholderTextColor={colors.subtle}
                          multiline
                          maxLength={1000}
                          style={{
                            borderWidth: 1,
                            borderColor: colors.hairline,
                            borderRadius: 10,
                            padding: 10,
                            minHeight: 68,
                            color: colors.text,
                            backgroundColor: colors.canvas,
                            textAlignVertical: 'top',
                            fontSize: 13,
                          }}
                        />
                        {reportUserFieldError && (
                          <Text style={{ color: colors.danger, fontSize: 12 }}>{reportUserFieldError}</Text>
                        )}
                        <View style={styles.btnRow}>
                          <TouchableOpacity
                            onPress={() => setIsReportUserOpen(false)}
                            style={[styles.actionBtn, { backgroundColor: colors.wash }]}
                          >
                            <Text style={[styles.actionBtnText, { color: colors.text }]}>{t.common.cancel}</Text>
                          </TouchableOpacity>
                          <TouchableOpacity
                            onPress={handleSubmitReportUser}
                            disabled={isSubmittingUserReport}
                            style={[styles.actionBtn, { backgroundColor: '#D97706' }]}
                          >
                            {isSubmittingUserReport ? (
                              <ActivityIndicator color="#FFFFFF" size="small" />
                            ) : (
                              <Text style={[styles.actionBtnText, { color: '#FFFFFF' }]}>{t.circle.sendReportBtn}</Text>
                            )}
                          </TouchableOpacity>
                        </View>
                      </View>
                    )}
                  </View>
                </View>
              </View>

              {/* Quy tắc cộng đồng */}
              <View style={styles.sectionGroupWrapper}>
                <Text style={[styles.sectionGroupTitle, { color: colors.subtle }]}>
                  {t.circle.helpCenterTitle}
                </Text>
                <View style={[styles.menuSectionCard, { backgroundColor: colors.surface, borderColor: colors.hairline, padding: 16 }]}>
                  <View style={styles.labelRowBetween}>
                    <Text style={[styles.prefTitle, { color: colors.text }]}>
                      {t.circle.safeGuideTitle}
                    </Text>
                    <TouchableOpacity
                      hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                      onPress={() => setIsHelpOpen(!isHelpOpen)}
                    >
                      <Text style={[styles.linkText, { color: colors.sage }]}>
                        {isHelpOpen ? t.common.collapse : t.common.viewGuide}
                      </Text>
                    </TouchableOpacity>
                  </View>

                  {isHelpOpen && (
                    <View style={[styles.guidelinesBox, { backgroundColor: colors.wash, borderColor: colors.hairline, marginTop: 12 }]}>
                      <Text style={[styles.guidelineItem, { color: colors.subtle }]}>
                        {t.circle.safeRule1}
                      </Text>
                      <Text style={[styles.guidelineItem, { color: colors.subtle }]}>
                        {t.circle.safeRule2}
                      </Text>
                      <Text style={[styles.guidelineItem, { color: colors.subtle }]}>
                        {t.circle.safeRule3}
                      </Text>
                    </View>
                  )}
                </View>
              </View>

              {/* Rời Vòng tròn */}
              <View style={styles.sectionGroupWrapper}>
                <Text style={[styles.sectionGroupTitle, { color: colors.subtle }]}>
                  {t.circle.actionsHeader}
                </Text>
                <View style={[styles.menuSectionCard, { backgroundColor: colors.surface, borderColor: colors.hairline }]}>
                  <TouchableOpacity
                    activeOpacity={0.7}
                    onPress={handleLeaveCircle}
                    style={styles.menuRowItem}
                  >
                    <LogOut size={18} color={colors.coral} />
                    <View style={styles.menuRowContent}>
                      <Text style={[styles.menuRowTitle, { color: colors.coral }]}>
                        {t.circle.leaveCircle}
                      </Text>
                    </View>
                    <ChevronRight size={18} color={colors.subtle} />
                  </TouchableOpacity>
                </View>
              </View>
            </ScrollView>
          )}

          {/* =========================================================================
              POPUP MODAL 1: MUTE DURATION SELECTOR
             ========================================================================= */}
          {isMuteDurationModalOpen && (
            <Modal
              transparent
              animationType="fade"
              visible={isMuteDurationModalOpen}
              onRequestClose={() => setIsMuteDurationModalOpen(false)}
            >
              <View style={styles.subModalOverlay}>
                <View style={[styles.subModalCard, { backgroundColor: colors.surface, borderColor: colors.hairline }]}>
                  <Text style={[styles.subModalTitle, { color: colors.text }]}>
                    {t.circle.muteDurationPrompt}
                  </Text>
                  <View style={{ gap: 8 }}>
                    {[
                      { key: '15m', label: t.circle.notificationMute15m },
                      { key: '1h', label: t.circle.notificationMute1h },
                      { key: '8h', label: t.circle.notificationMute8h },
                      { key: '24h', label: t.circle.notificationMute24h },
                      { key: 'forever', label: t.circle.muteUntilTurnOn },
                    ].map((item) => (
                      <TouchableOpacity
                        key={item.key}
                        disabled={notificationBusy}
                        onPress={() => handleSelectMuteDuration(item.key)}
                        style={[
                          styles.popupOptionItem,
                          { backgroundColor: muteDuration === item.key ? `${colors.primary}15` : colors.wash },
                        ]}
                      >
                        <Text style={[styles.popupOptionText, { color: colors.text }]}>{item.label}</Text>
                        {muteDuration === item.key && <Check size={16} color={colors.sage} />}
                      </TouchableOpacity>
                    ))}
                  </View>
                  <TouchableOpacity
                    onPress={() => setIsMuteDurationModalOpen(false)}
                    style={[styles.actionBtn, { backgroundColor: colors.wash, marginTop: 4 }]}
                  >
                    <Text style={[styles.actionBtnText, { color: colors.text }]}>{t.common.cancel}</Text>
                  </TouchableOpacity>
                </View>
              </View>
            </Modal>
          )}

          {/* =========================================================================
              POPUP MODAL 2: MESSAGE NOTIFICATION LEVEL SELECTOR
             ========================================================================= */}
          {isMsgLevelModalOpen && (
            <Modal
              transparent
              animationType="fade"
              visible={isMsgLevelModalOpen}
              onRequestClose={() => setIsMsgLevelModalOpen(false)}
            >
              <View style={styles.subModalOverlay}>
                <View style={[styles.subModalCard, { backgroundColor: colors.surface, borderColor: colors.hairline }]}>
                  <Text style={[styles.subModalTitle, { color: colors.text }]}>
                    {t.circle.messageNotifications}
                  </Text>
                  <View style={{ gap: 8 }}>
                    {[
                      { key: 'all', label: t.circle.msgNotifyAll },
                      { key: 'mentions', label: t.circle.msgNotifyMentions },
                      { key: 'none', label: t.circle.msgNotifyNone },
                    ].map((item) => (
                      <TouchableOpacity
                        key={item.key}
                        disabled={notificationBusy}
                        onPress={async () => {
                          const notificationLevel = item.key === 'mentions' ? 'MENTIONS' : item.key === 'none' ? 'NONE' : 'ALL';
                          if (await saveNotificationSettings({ notificationLevel })) setIsMsgLevelModalOpen(false);
                        }}
                        style={[
                          styles.popupOptionItem,
                          { backgroundColor: messageNotificationLevel === item.key ? `${colors.primary}15` : colors.wash },
                        ]}
                      >
                        <Text style={[styles.popupOptionText, { color: colors.text }]}>{item.label}</Text>
                        {messageNotificationLevel === item.key && <Check size={16} color={colors.sage} />}
                      </TouchableOpacity>
                    ))}
                  </View>
                  <TouchableOpacity
                    onPress={() => setIsMsgLevelModalOpen(false)}
                    style={[styles.actionBtn, { backgroundColor: colors.wash, marginTop: 4 }]}
                  >
                    <Text style={[styles.actionBtnText, { color: colors.text }]}>{t.common.close}</Text>
                  </TouchableOpacity>
                </View>
              </View>
            </Modal>
          )}

          {/* =========================================================================
              POPUP MODAL 3: CAPACITY SELECTOR
             ========================================================================= */}
          {isCapacityModalOpen && (
            <Modal
              transparent
              animationType="fade"
              visible={isCapacityModalOpen}
              onRequestClose={() => setIsCapacityModalOpen(false)}
            >
              <KeyboardAvoidingView
                behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
                style={styles.subModalOverlay}
              >
                <View style={[styles.subModalCard, { backgroundColor: colors.surface, borderColor: colors.hairline }]}>
                  <Text style={[styles.subModalTitle, { color: colors.text }]}>
                    {t.circle.maxMembersLabel}
                  </Text>

                  {/* Option 1: Không giới hạn */}
                  <TouchableOpacity
                    onPress={() => handleApplyCapacity(null)}
                    style={[
                      styles.popupOptionItem,
                      { backgroundColor: formMaxMembers === null ? `${colors.primary}15` : colors.wash },
                    ]}
                  >
                    <Text style={[styles.popupOptionText, { color: colors.text }]}>{t.circle.unlimited}</Text>
                    {formMaxMembers === null && <Check size={16} color={colors.sage} />}
                  </TouchableOpacity>

                  {/* Option 2: Giới hạn số lượng */}
                  <View style={{ gap: 8, marginTop: 4 }}>
                    <Text style={[styles.label, { color: colors.text }]}>{t.circle.orSetCustomLimit}</Text>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                      <TextInput
                        keyboardType="number-pad"
                        value={tempCapacityInput}
                        onChangeText={setTempCapacityInput}
                        placeholder={t.circle.maxMembersPlaceholder || '2 - 100'}
                        placeholderTextColor={colors.subtle}
                        style={[
                          styles.input,
                          { backgroundColor: colors.wash, borderColor: colors.sage, color: colors.text, flex: 1 },
                        ]}
                      />
                      <Text style={[styles.subtleText, { color: colors.subtle }]}>
                        {t.circle.membersSubTab || t.circle.memberFallback}
                      </Text>
                    </View>
                  </View>

                  <View style={styles.btnRow}>
                    <TouchableOpacity
                      onPress={() => setIsCapacityModalOpen(false)}
                      style={[styles.actionBtn, { backgroundColor: colors.wash }]}
                    >
                      <Text style={[styles.actionBtnText, { color: colors.text }]}>{t.common.cancel}</Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      onPress={() => {
                        const parsed = parseInt(tempCapacityInput.trim(), 10);
                        if (!isNaN(parsed) && parsed >= 2) {
                          handleApplyCapacity(Math.min(100, parsed));
                        } else {
                          handleApplyCapacity(null);
                        }
                      }}
                      style={[styles.actionBtn, { backgroundColor: colors.primary }]}
                    >
                      <Text style={[styles.actionBtnText, { color: colors.onPrimary }]}>{t.circle.applyBtn}</Text>
                    </TouchableOpacity>
                  </View>
                </View>
              </KeyboardAvoidingView>
            </Modal>
          )}

          {/* =========================================================================
              POPUP MODAL 4: MANAGE MUTED MEMBERS
             ========================================================================= */}
          {isManageMutedMembersOpen && (
            <Modal
              transparent
              animationType="slide"
              visible={isManageMutedMembersOpen}
              onRequestClose={() => setIsManageMutedMembersOpen(false)}
            >
              <KeyboardAvoidingView
                behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
                style={styles.subModalOverlay}
              >
                <View
                  style={[
                    styles.addFriendsCard,
                    {
                      backgroundColor: glassTheme.colors.glassBgSheet,
                      borderColor: glassTheme.colors.glassBorder,
                      overflow: 'hidden',
                    },
                  ]}
                >
                  {isGlass ? (
                    <BlurView
                      intensity={glassTheme.blur.intensity}
                      tint={glassTheme.blur.tint}
                      style={StyleSheet.absoluteFill}
                    />
                  ) : null}
                  <View style={styles.header}>
                    <Text style={[styles.title, { color: colors.text }]}>
                      {t.circle.muteMemberNotificationsTitle}
                    </Text>
                    <TouchableOpacity
                      hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                      onPress={() => setIsManageMutedMembersOpen(false)}
                      style={mobileIconButtonStyle(colors)}
                    >
                      <X size={18} color={colors.subtle} />
                    </TouchableOpacity>
                  </View>

                  <View style={[styles.searchBar, { backgroundColor: colors.surface, borderColor: colors.hairline, marginBottom: 8 }]}>
                    <Search size={15} color={colors.subtle} />
                    <TextInput
                      value={memberMuteSearch}
                      onChangeText={setMemberMuteSearch}
                      placeholder={t.circle.muteMemberPlaceholder}
                      placeholderTextColor={colors.subtle}
                      style={[styles.searchInput, { color: colors.text }]}
                    />
                  </View>

                  <ScrollView style={{ maxHeight: 280 }}>
                    {members
                      .filter((m) => m.userId !== user?.id)
                      .filter((m) => {
                        if (!memberMuteSearch.trim()) return true;
                        const name = m.nickname || m.user?.profile?.displayName || m.user?.email || '';
                        return name.toLowerCase().includes(memberMuteSearch.toLowerCase().trim());
                      })
                      .map((m) => {
                        const isMuted = mutedMemberIds.includes(m.userId);
                        const name = m.nickname || m.user?.profile?.displayName || m.user?.email?.split('@')[0] || t.chat.defaultMemberName;
                        return (
                          <View key={m.id} style={styles.memberMuteRow}>
                            <View style={styles.memberLeft}>
                              <View style={[styles.avatarBox, { backgroundColor: `${colors.primary}20` }]}>
                                <Text style={[styles.avatarText, { color: colors.sage }]}>{getInitials(name)}</Text>
                              </View>
                              <Text numberOfLines={1} style={[styles.memberName, { color: colors.text, flex: 1 }]}>
                                {name}
                              </Text>
                            </View>
                            <TouchableOpacity
                              onPress={() => handleToggleMuteMember(m.userId)}
                              style={[
                                styles.muteMemberToggleBtn,
                                { backgroundColor: isMuted ? `${colors.danger}20` : colors.wash },
                              ]}
                            >
                              {isMuted ? <BellOff size={13} color={colors.danger} /> : <Bell size={13} color={colors.subtle} />}
                              <Text style={[styles.muteMemberToggleText, { color: isMuted ? colors.danger : colors.subtle }]}>
                                {isMuted ? t.circle.unmuteAction : t.circle.muteAction}
                              </Text>
                            </TouchableOpacity>
                          </View>
                        );
                      })}
                  </ScrollView>

                  <TouchableOpacity
                    onPress={() => setIsManageMutedMembersOpen(false)}
                    style={[styles.actionBtn, { backgroundColor: colors.primary, marginTop: 8 }]}
                  >
                    <Text style={[styles.actionBtnText, { color: colors.onPrimary }]}>{t.circle.doneBtn}</Text>
                  </TouchableOpacity>
                </View>
              </KeyboardAvoidingView>
            </Modal>
          )}

          {/* =========================================================================
              POPUP MODAL 5: AVATAR PICKER (Presets)
             ========================================================================= */}
          {isAvatarPickerOpen && (
            <Modal
              transparent
              animationType="fade"
              visible={isAvatarPickerOpen}
              onRequestClose={() => setIsAvatarPickerOpen(false)}
            >
              <View style={styles.subModalOverlay}>
                <View style={[styles.subModalCard, { backgroundColor: colors.surface, borderColor: colors.hairline }]}>
                  <Text style={[styles.subModalTitle, { color: colors.text }]}>
                    {t.circle.groupAvatarPickerTitle}
                  </Text>
                  <View style={styles.avatarPresetsGrid}>
                    {AVATAR_PRESETS.map((presetUrl, idx) => {
                      const isSelected = formAvatar === presetUrl;
                      return (
                        <TouchableOpacity
                          key={idx}
                          activeOpacity={0.8}
                          onPress={() => {
                            setFormAvatar(presetUrl);
                            setIsAvatarPickerOpen(false);
                          }}
                          style={[
                            styles.presetAvatarBtn,
                            { borderColor: isSelected ? colors.sage : colors.hairline },
                            isSelected && { borderWidth: 2.5 },
                          ]}
                        >
                          <RNImage source={{ uri: presetUrl }} style={styles.presetAvatarImg} />
                          {isSelected && (
                            <View style={[styles.presetCheckBadge, { backgroundColor: colors.primary }]}>
                              <Check size={11} color={colors.onPrimary} />
                            </View>
                          )}
                        </TouchableOpacity>
                      );
                    })}
                  </View>
                  <TouchableOpacity
                    onPress={() => setIsAvatarPickerOpen(false)}
                    style={[styles.actionBtn, { backgroundColor: colors.wash, marginTop: 8 }]}
                  >
                    <Text style={[styles.actionBtnText, { color: colors.text }]}>{t.common.close}</Text>
                  </TouchableOpacity>
                </View>
              </View>
            </Modal>
          )}

          {/* =========================================================================
              SUBMODAL: EDIT NICKNAME
             ========================================================================= */}
          {editingMember && (
            <Modal
              transparent
              animationType="fade"
              visible={Boolean(editingMember)}
              onRequestClose={() => setEditingMember(null)}
            >
              <KeyboardAvoidingView
                behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
                style={styles.subModalOverlay}
              >
                <View style={[styles.subModalCard, { backgroundColor: colors.surface, borderColor: colors.hairline }]}>
                  <Text style={[styles.subModalTitle, { color: colors.text }]}>
                    {t.circle.editNickname}
                  </Text>
                  <Text style={[styles.subModalDesc, { color: colors.subtle }]}>
                    {editingMember.name}
                  </Text>
                  {subModalError && (
                    <View style={[styles.bannerBox, { backgroundColor: `${colors.danger}15`, borderColor: `${colors.danger}40`, marginBottom: 4 }]}>
                      <AlertTriangle size={15} color={colors.danger} />
                      <Text style={[styles.bannerText, { color: colors.danger }]}>{subModalError}</Text>
                    </View>
                  )}

                  <TextInput
                    value={nicknameInput}
                    onChangeText={(txt) => {
                      setSubModalError(null);
                      setNicknameInput(txt);
                    }}
                    maxLength={30}
                    placeholder={t.circle.nicknamePlaceholder}
                    placeholderTextColor={colors.subtle}
                    style={[styles.input, { backgroundColor: colors.wash, borderColor: colors.hairline, color: colors.text }]}
                  />

                  <View style={styles.btnRow}>
                    <TouchableOpacity
                      onPress={() => {
                        setSubModalError(null);
                        setEditingMember(null);
                      }}
                      style={[styles.actionBtn, { backgroundColor: colors.wash }]}
                    >
                      <Text style={[styles.actionBtnText, { color: colors.text }]}>{t.common.cancel}</Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      onPress={handleSaveNickname}
                      disabled={updateNicknameMutation.isPending}
                      style={[styles.actionBtn, { backgroundColor: colors.primary }]}
                    >
                      {updateNicknameMutation.isPending ? (
                        <ActivityIndicator color={colors.onPrimary} size="small" />
                      ) : (
                        <Text style={[styles.actionBtnText, { color: colors.onPrimary }]}>{t.common.save}</Text>
                      )}
                    </TouchableOpacity>
                  </View>
                </View>
              </KeyboardAvoidingView>
            </Modal>
          )}

          {/* =========================================================================
              SUBMODAL: ADD FRIENDS
             ========================================================================= */}
          {isAddFriendsOpen && (
            <Modal
              transparent
              animationType="slide"
              visible={isAddFriendsOpen}
              onRequestClose={() => setIsAddFriendsOpen(false)}
            >
              <KeyboardAvoidingView
                behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
                style={styles.subModalOverlay}
              >
                <View
                  style={[
                    styles.addFriendsCard,
                    {
                      backgroundColor: glassTheme.colors.glassBgSheet,
                      borderColor: glassTheme.colors.glassBorder,
                      overflow: 'hidden',
                    },
                  ]}
                >
                  {isGlass ? (
                    <BlurView
                      intensity={glassTheme.blur.intensity}
                      tint={glassTheme.blur.tint}
                      style={StyleSheet.absoluteFill}
                    />
                  ) : null}
                  <View style={styles.header}>
                    <Text style={[styles.title, { color: colors.text }]}>
                      {t.circle.addMembersTitle}
                    </Text>
                    <TouchableOpacity
                      hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                      onPress={() => {
                        setSubModalError(null);
                        setIsAddFriendsOpen(false);
                      }}
                      style={mobileIconButtonStyle(colors)}
                    >
                      <X size={18} color={colors.subtle} />
                    </TouchableOpacity>
                  </View>

                  {subModalError && (
                    <View style={[styles.bannerBox, { backgroundColor: `${colors.danger}15`, borderColor: `${colors.danger}40`, marginBottom: 4 }]}>
                      <AlertTriangle size={15} color={colors.danger} />
                      <Text style={[styles.bannerText, { color: colors.danger }]}>{subModalError}</Text>
                    </View>
                  )}

                  <View style={[styles.searchBar, { backgroundColor: colors.surface, borderColor: colors.hairline, marginBottom: 8 }]}>
                    <Search size={15} color={colors.subtle} />
                    <TextInput
                      value={friendSearch}
                      onChangeText={setFriendSearch}
                      placeholder={t.circle.friendsSearchPlaceholder}
                      placeholderTextColor={colors.subtle}
                      style={[styles.searchInput, { color: colors.text }]}
                    />
                  </View>

                  <View style={styles.selectAllRow}>
                    <TouchableOpacity onPress={handleSelectAllFriends}>
                      <Text style={[styles.linkText, { color: colors.sage }]}>
                        {selectedFriendIds.length === displayedAddUsers.length && displayedAddUsers.length > 0
                          ? t.moments.deselectAll
                          : t.moments.selectAll}
                      </Text>
                    </TouchableOpacity>
                  </View>

                  <ScrollView style={{ maxHeight: 240 }}>
                    {friendSearch.trim().length > 0 ? (
                      isSearchingAddMembers ? (
                        <ActivityIndicator style={{ marginVertical: 20 }} color={colors.sage} />
                      ) : availableSearchResults.length === 0 ? (
                        <View style={[styles.emptyBox, { backgroundColor: colors.wash }]}>
                          <Text style={[styles.emptyText, { color: colors.subtle }]}>
                            {t.circle.noSelectableFriends}
                          </Text>
                        </View>
                      ) : (
                        availableSearchResults.map((f) => {
                          const isSelected = selectedFriendIds.includes(f.id);
                          return (
                            <TouchableOpacity
                              key={f.id}
                              onPress={() => handleToggleSelectFriend(f.id, f)}
                              style={[
                                styles.friendSelectItem,
                                { backgroundColor: isSelected ? `${colors.primary}12` : colors.surface, borderColor: colors.hairline },
                              ]}
                            >
                              <View style={styles.memberLeft}>
                                <View style={[styles.avatarBox, { backgroundColor: colors.wash }]}>
                                  <Text style={[styles.avatarText, { color: colors.sage }]}>
                                    {getInitials(f.displayName)}
                                  </Text>
                                </View>
                                <View style={{ flex: 1 }}>
                                  <Text style={[styles.memberName, { color: colors.text }]}>{f.displayName}</Text>
                                  <Text style={[styles.handleSubText, { color: colors.sage }]}>
                                    @{f.handle}
                                  </Text>
                                </View>
                              </View>
                              <View
                                style={[
                                  styles.checkbox,
                                  {
                                    borderColor: isSelected ? colors.primary : colors.subtle,
                                    backgroundColor: isSelected ? colors.primary : 'transparent',
                                  },
                                ]}
                              >
                                {isSelected && <Check size={14} color={colors.onPrimary} />}
                              </View>
                            </TouchableOpacity>
                          );
                        })
                      )
                    ) : availableRecentUsers.length > 0 ? (
                      availableRecentUsers.map((f) => {
                        const isSelected = selectedFriendIds.includes(f.id);
                        return (
                          <TouchableOpacity
                            key={f.id}
                            onPress={() => handleToggleSelectFriend(f.id, f)}
                            style={[
                              styles.friendSelectItem,
                              { backgroundColor: isSelected ? `${colors.primary}12` : colors.surface, borderColor: colors.hairline },
                            ]}
                          >
                            <View style={styles.memberLeft}>
                              <View style={[styles.avatarBox, { backgroundColor: colors.wash }]}>
                                <Text style={[styles.avatarText, { color: colors.sage }]}>
                                  {getInitials(f.displayName)}
                                </Text>
                              </View>
                              <View style={{ flex: 1 }}>
                                <Text style={[styles.memberName, { color: colors.text }]}>{f.displayName}</Text>
                                <Text style={[styles.handleSubText, { color: colors.sage }]}>
                                  @{f.handle}
                                </Text>
                              </View>
                            </View>
                            <View
                              style={[
                                styles.checkbox,
                                {
                                  borderColor: isSelected ? colors.primary : colors.subtle,
                                  backgroundColor: isSelected ? colors.primary : 'transparent',
                                },
                              ]}
                            >
                              {isSelected && <Check size={14} color={colors.onPrimary} />}
                            </View>
                          </TouchableOpacity>
                        );
                      })
                    ) : (
                      <View style={[styles.emptyBox, { backgroundColor: colors.wash }]}>
                        <Search size={18} color={colors.subtle} style={{ opacity: 0.5, marginBottom: 4 }} />
                        <Text style={[styles.emptyText, { color: colors.subtle }]}>
                          {t.circle.searchPrompt}
                        </Text>
                      </View>
                    )}
                  </ScrollView>

                  <View style={styles.btnRow}>
                    <TouchableOpacity
                      onPress={() => {
                        setSubModalError(null);
                        setIsAddFriendsOpen(false);
                      }}
                      style={[styles.actionBtn, { backgroundColor: colors.wash }]}
                    >
                      <Text style={[styles.actionBtnText, { color: colors.text }]}>{t.common.cancel}</Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      onPress={handleConfirmAddMembers}
                      disabled={selectedFriendIds.length === 0 || addMembersMutation.isPending}
                      style={[
                        styles.actionBtn,
                        {
                          backgroundColor:
                            selectedFriendIds.length > 0 && !addMembersMutation.isPending
                              ? colors.primary
                              : `${colors.primary}50`,
                        },
                      ]}
                    >
                      {addMembersMutation.isPending ? (
                        <ActivityIndicator color={colors.onPrimary} size="small" />
                      ) : (
                        <Text style={[styles.actionBtnText, { color: colors.onPrimary }]}>
                          {t.circle.addMembersSubmit} ({selectedFriendIds.length})
                        </Text>
                      )}
                    </TouchableOpacity>
                  </View>
                </View>
              </KeyboardAvoidingView>
            </Modal>
          )}
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  modalOverlay: {
    flex: 1,
    alignItems: 'center',
  },
  sheetContainer: {
    flex: 1,
    width: '100%',
    maxWidth: 896,
    paddingHorizontal: 20,
    overflow: 'hidden',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 12,
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    flex: 1,
  },
  circleBadge: {
    width: 44,
    height: 44,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  badgeImage: {
    width: '100%',
    height: '100%',
  },
  circleBadgeText: {
    fontSize: 16,
    fontWeight: '800',
  },
  headerTitleGroup: {
    flex: 1,
  },
  title: {
    fontSize: 17,
    fontWeight: '800',
    letterSpacing: -0.3,
  },
  closeBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  subHeaderBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingBottom: 12,
    marginBottom: 12,
    borderBottomWidth: 1,
  },
  backToMenuBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
  },
  subHeaderTitle: {
    fontSize: 15,
    fontWeight: '700',
    flex: 1,
    textAlign: 'center',
    paddingHorizontal: 8,
  },
  subHeaderPlaceholder: {
    width: 34,
    height: 34,
  },
  bannerBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    padding: 10,
    borderRadius: 14,
    borderWidth: 1,
    marginBottom: 10,
  },
  bannerText: {
    fontSize: 12,
    fontWeight: '600',
    flex: 1,
  },
  confirmInlineCard: {
    padding: 14,
    borderRadius: 16,
    borderWidth: 1,
    gap: 8,
    marginBottom: 12,
  },
  confirmInlineTitle: {
    fontSize: 14,
    fontWeight: '700',
    flex: 1,
  },
  confirmInlineDesc: {
    fontSize: 12,
    lineHeight: 17,
  },
  tabContent: {
    gap: 16,
    paddingBottom: 28,
  },
  heroSummaryCard: {
    padding: 20,
    borderRadius: webUserRadius.surface,
    borderWidth: 1,
    alignItems: 'center',
    gap: 8,
  },
  heroAvatarBox: {
    width: 64,
    height: 64,
    borderRadius: 32,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  heroAvatarImg: {
    width: '100%',
    height: '100%',
  },
  heroAvatarText: {
    fontSize: 22,
    fontWeight: '800',
  },
  heroNameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  heroCircleName: {
    fontSize: 18,
    fontWeight: '700',
    textAlign: 'center',
    letterSpacing: -0.3,
  },
  heroEditPencilBtn: {
    width: 26,
    height: 26,
    borderRadius: 13,
    alignItems: 'center',
    justifyContent: 'center',
  },
  inlineEditCard: {
    width: '100%',
    marginTop: 12,
    paddingTop: 12,
    borderTopWidth: 1,
    gap: 12,
  },
  inlineEditTitle: {
    fontSize: 13,
    fontWeight: '700',
  },
  inlineEditActions: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 10,
    marginTop: 8,
  },
  inlineCancelBtn: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 10,
    borderWidth: 1,
  },
  inlineCancelText: {
    fontSize: 12,
    fontWeight: '600',
  },
  inlineSaveBtn: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 10,
    minWidth: 64,
    alignItems: 'center',
    justifyContent: 'center',
  },
  inlineSaveText: {
    fontSize: 12,
    fontWeight: '700',
  },
  heroMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  heroMetaText: {
    fontSize: 13,
    fontWeight: '500',
  },
  heroMetaDot: {
    fontSize: 12,
  },
  heroRoleBadge: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 8,
  },
  heroRoleText: {
    fontSize: 11,
    fontWeight: '700',
  },
  heroInvitePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 16,
    borderWidth: 1,
    marginTop: 4,
  },
  heroInvitePillText: {
    fontSize: 12,
  },
  sectionGroupWrapper: {
    gap: 6,
  },
  sectionGroupTitle: {
    fontSize: 12,
    fontWeight: '600',
    letterSpacing: 0.5,
    textTransform: 'uppercase',
    paddingHorizontal: 8,
  },
  menuSectionCard: {
    borderRadius: webUserRadius.surface,
    borderWidth: 1,
    overflow: 'hidden',
  },
  menuRowItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 14,
    gap: 12,
  },
  menuRowContent: {
    flex: 1,
  },
  menuRowTitle: {
    fontSize: 14,
    fontWeight: '700',
  },
  menuRowSub: {
    fontSize: 12,
    marginTop: 2,
  },
  menuRowRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  countBadge: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 10,
  },
  countBadgeText: {
    fontSize: 11,
    fontWeight: '700',
  },
  requestCountBadge: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 10,
  },
  requestCountText: {
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: '800',
  },
  card: {
    padding: 16,
    borderRadius: webUserRadius.surface,
    borderWidth: 1,
    gap: 12,
  },
  sectionHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  cardTitle: {
    fontSize: 15,
    fontWeight: '700',
  },
  formField: {
    gap: 8,
  },
  label: {
    fontSize: 13,
    fontWeight: '700',
  },
  labelRowBetween: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  input: {
    height: 44,
    borderRadius: 14,
    borderWidth: 1,
    paddingHorizontal: 14,
    fontSize: 13,
  },
  primaryActionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    height: 44,
    borderRadius: 14,
    marginTop: 4,
  },
  primaryActionBtnText: {
    fontSize: 13,
    fontWeight: '700',
  },
  profileHeaderBox: {
    padding: 20,
    borderRadius: 24,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  avatarWithCameraContainer: {
    position: 'relative',
    marginBottom: 4,
  },
  bigAvatarBox: {
    width: 80,
    height: 80,
    borderRadius: 40,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  bigAvatarImg: {
    width: '100%',
    height: '100%',
  },
  bigAvatarText: {
    fontSize: 24,
    fontWeight: '800',
  },
  cameraBadgeBtn: {
    position: 'absolute',
    bottom: 0,
    right: 0,
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    elevation: 3,
  },
  profileCircleName: {
    fontSize: 18,
    fontWeight: '800',
    textAlign: 'center',
  },
  profileCircleHandle: {
    fontSize: 13,
    fontWeight: '500',
    textAlign: 'center',
  },
  pencilToggleBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 12,
    marginTop: 6,
  },
  pencilToggleBtnText: {
    fontSize: 12,
    fontWeight: '700',
  },
  avatarPresetsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  presetAvatarBtn: {
    width: 48,
    height: 48,
    borderRadius: 24,
    overflow: 'hidden',
    position: 'relative',
  },
  presetAvatarImg: {
    width: '100%',
    height: '100%',
  },
  presetCheckBadge: {
    position: 'absolute',
    right: 0,
    bottom: 0,
    width: 16,
    height: 16,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  segmentedSubTabs: {
    flexDirection: 'row',
    padding: 4,
    borderRadius: 16,
    borderWidth: 1,
    gap: 4,
  },
  segmentBtn: {
    flex: 1,
    paddingVertical: 8,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  segmentBtnActive: {
    borderWidth: 1,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 2,
    elevation: 2,
  },
  segmentBtnText: {
    fontSize: 12,
  },
  membersContainer: {
    flex: 1,
    gap: 12,
  },
  memberControlsRow: {
    flexDirection: 'row',
    gap: 10,
    alignItems: 'center',
  },
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    height: 40,
    borderRadius: 14,
    borderWidth: 1,
    paddingHorizontal: 12,
    gap: 8,
  },
  searchInput: {
    flex: 1,
    fontSize: 13,
    height: '100%',
  },
  addMemberBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    height: 40,
    paddingHorizontal: 14,
    borderRadius: 14,
  },
  addMemberBtnText: {
    fontSize: 13,
    fontWeight: '700',
  },
  memberList: {
    paddingBottom: 24,
  },
  memberItem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 12,
    paddingHorizontal: 4,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  memberLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    flex: 1,
  },
  memberRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  avatarBox: {
    width: 38,
    height: 38,
    borderRadius: 19,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  memberAvatarImg: {
    width: '100%',
    height: '100%',
  },
  avatarText: {
    fontSize: 13,
    fontWeight: '700',
  },
  memberDetails: {
    flex: 1,
    gap: 2,
  },
  nameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  memberName: {
    fontSize: 13,
    fontWeight: '700',
  },
  selfBadge: {
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
  },
  selfBadgeText: {
    fontSize: 10,
    fontWeight: '600',
  },
  pencilBtn: {
    width: 22,
    height: 22,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
  },
  subtleText: {
    fontSize: 11,
  },
  handleSubText: {
    fontSize: 11,
    fontWeight: '600',
    fontFamily: Platform.OS === 'ios' ? 'Menlo' : 'monospace',
    marginTop: 1,
  },
  roleBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
  },
  roleText: {
    fontSize: 10,
    fontWeight: '700',
  },
  memberActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  iconActionBtn: {
    width: 30,
    height: 30,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
  },
  preferenceRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 14,
    paddingHorizontal: 16,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  preferenceRowColumn: {
    paddingVertical: 14,
    paddingHorizontal: 16,
    borderBottomWidth: StyleSheet.hairlineWidth,
    gap: 8,
  },
  prefTitle: {
    fontSize: 13,
    fontWeight: '700',
  },
  prefDesc: {
    fontSize: 11,
    lineHeight: 15,
    marginTop: 2,
  },
  smallOutlineBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 10,
    borderWidth: 1,
  },
  smallOutlineBtnText: {
    fontSize: 11,
    fontWeight: '700',
  },
  smallPrimaryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 10,
  },
  smallPrimaryBtnText: {
    fontSize: 11,
    fontWeight: '700',
  },
  miniPillBtn: {
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 999,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  miniPillText: {
    fontSize: 11.5,
    fontWeight: '600',
  },
  bubbleThemeItem: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 7,
    paddingHorizontal: 2,
    borderRadius: 12,
    borderWidth: 1,
    gap: 4,
  },
  bubbleThemeDot: {
    width: 18,
    height: 18,
    borderRadius: 9,
    alignItems: 'center',
    justifyContent: 'center',
  },
  bubbleThemeName: {
    fontSize: 10,
    fontWeight: '500',
  },
  memberMuteRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 8,
    borderBottomWidth: 0.5,
    borderBottomColor: '#8882',
  },
  muteMemberToggleBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 5,
    borderRadius: 8,
  },
  muteMemberToggleText: {
    fontSize: 11,
    fontWeight: '700',
  },
  radioRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingVertical: 5,
  },
  radioCircle: {
    width: 16,
    height: 16,
    borderRadius: 8,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  radioDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  radioLabel: {
    fontSize: 12,
  },
  linkText: {
    fontSize: 12,
    fontWeight: '600',
  },
  guidelinesBox: {
    padding: 10,
    borderRadius: 10,
    borderWidth: 1,
    gap: 4,
    marginTop: 4,
  },
  guidelineItem: {
    fontSize: 11,
    lineHeight: 16,
  },
  inviteLinkTextClean: {
    fontSize: 11,
    marginTop: 2,
    fontFamily: Platform.OS === 'ios' ? 'Menlo' : 'monospace',
  },
  codeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 12,
    borderRadius: 14,
    borderWidth: 1,
  },
  codeLabel: {
    fontSize: 11,
    fontWeight: '600',
  },
  codeText: {
    fontSize: 15,
    fontWeight: '800',
    letterSpacing: 1.5,
    marginTop: 2,
    fontFamily: Platform.OS === 'ios' ? 'Menlo' : 'monospace',
  },
  requestItem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 10,
    borderRadius: 14,
    borderWidth: 1,
    marginTop: 6,
  },
  requestMsg: {
    fontSize: 11,
    fontStyle: 'italic',
    marginTop: 2,
  },
  requestActions: {
    flexDirection: 'row',
    gap: 6,
  },
  acceptBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rejectBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dangerFullBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    height: 42,
    borderRadius: 14,
  },
  dangerFullBtnText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '700',
  },
  subModalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  subModalCard: {
    width: '100%',
    maxWidth: 360,
    borderRadius: 24,
    borderWidth: 1,
    padding: 20,
    gap: 12,
  },
  subModalTitle: {
    fontSize: 16,
    fontWeight: '700',
  },
  subModalDesc: {
    fontSize: 13,
  },
  popupOptionItem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 12,
    borderRadius: 12,
  },
  popupOptionText: {
    fontSize: 13,
    fontWeight: '600',
  },
  btnRow: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 6,
  },
  actionBtn: {
    flex: 1,
    height: 42,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  actionBtnText: {
    fontSize: 13,
    fontWeight: '700',
  },
  addFriendsCard: {
    width: '100%',
    maxWidth: 400,
    borderRadius: 28,
    borderWidth: 1.2,
    padding: 20,
    gap: 10,
  },
  selectAllRow: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    paddingBottom: 4,
  },
  friendSelectItem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 10,
    borderRadius: 14,
    borderWidth: 1,
    marginBottom: 8,
  },
  checkbox: {
    width: 20,
    height: 20,
    borderRadius: 6,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyBox: {
    padding: 24,
    borderRadius: 18,
    alignItems: 'center',
  },
  emptyText: {
    fontSize: 13,
    fontWeight: '500',
    textAlign: 'center',
  },
});
