import * as ImagePicker from 'expo-image-picker';
import { mobileIconButtonStyle, webUserRadius } from '../ui/control-styles';
import { uploadMobileMedia } from '../../services/storage-upload.service';
import React, { useState, useEffect, useRef, useCallback } from 'react';
import * as ReactNative from 'react-native';
import {
  Modal,
  Image,
  View,
  TouchableOpacity,
  ScrollView,
  FlatList,
  StyleSheet,
  Platform,
  ActivityIndicator,
  Share,
  Switch,
  KeyboardAvoidingView,
} from 'react-native';
import { Avatar } from '../ui/Avatar';
import { AvatarPreviewModal } from '../ui/AvatarPreviewModal';
import { MobileCenterPopupModal } from '../ui/MobileCenterPopupModal';
import { SquareImageCropperModal } from '../ui/SquareImageCropperModal';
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
} from 'lucide-react-native';
import { useThemeStore } from '../../stores/theme.store';
import { useLanguageStore } from '../../stores/language.store';
import { useAuthStore } from '../../stores/auth.store';
import { useCircleStore, CircleManageTab } from '../../stores/circle.store';
import { getApiBaseUrl } from '../../services/api';
import { useSoundStore } from '../../stores/sound.store';
import { triggerSelectionHaptic } from '../../services/sound.service';
import { getGlassTheme } from '../../constants/glass-theme';
import { copyTextSafe } from '../../utils/clipboard';
import { MobileConfirmModal } from '../ui/MobileConfirmModal';
import { CircleMemberPicker } from './CircleMemberPicker';
import { MobileOverlayHost } from '../../contexts/MobileSheetPortalContext';
import { MobileUtilityHeader, MobileUtilityFab } from '../common/MobileUtilityHeader';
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
import { CircleNotificationSettings, CircleMuteDuration, UpdateCircleNotificationSettingsInput, MemberRole, PublicUserEntity, ModerationReason } from '@circle/types';
import { sendMobileCircleThemeUpdate } from '../../services/socket';

import { MOBILE_PALETTE } from '../../constants/theme';

interface MemberRosterRowProps {
  member: any;
  currentUserId?: string;
  isOwner: boolean;
  colors: any;
  t: any;
  onEditNickname: (memberId: string, nickname: string | null, realDisplayName: string) => void;
  onTransferOwnership: (memberId: string, realDisplayName: string) => void;
  onKickMember: (memberId: string, realDisplayName: string) => void;
  onViewProfile: (member: any) => void;
}

const MemberRosterRow = React.memo<MemberRosterRowProps>(
  ({
    member: m,
    currentUserId,
    isOwner,
    colors,
    t,
    onEditNickname,
    onTransferOwnership,
    onKickMember,
    onViewProfile,
  }) => {
    const realDisplayName =
      m.user?.profile?.displayName || m.user?.email?.split('@')[0] || t.circle.memberFallback;
    const hasNickname = Boolean(m.nickname && m.nickname.trim().length > 0);
    const displayTitle = hasNickname ? m.nickname : realDisplayName;
    const isSelf = currentUserId === m.userId;
    const isMemberOwner = m.role === MemberRole.OWNER;
    const isMemberAdmin = m.role === MemberRole.ADMIN;

    return (
      <View style={[styles.memberItem, { borderBottomColor: colors.hairline }]}>
        <View style={styles.memberLeft}>
          <TouchableOpacity activeOpacity={0.8} onPress={() => onViewProfile(m)}>
            <Avatar
              name={realDisplayName}
              src={m.user?.profile?.avatarUrl}
              size={38}
              variant="user"
            />
          </TouchableOpacity>
          <View style={styles.memberDetails}>
            <View style={styles.nameRow}>
              <TouchableOpacity activeOpacity={0.7} onPress={() => onViewProfile(m)} style={{ flexShrink: 1 }}>
                <Text numberOfLines={1} style={[styles.memberName, { color: colors.text }]}>
                  {displayTitle}
                </Text>
              </TouchableOpacity>
              {isSelf && (
                <View style={[styles.selfBadge, { backgroundColor: colors.wash }]}>
                  <Text style={[styles.selfBadgeText, { color: colors.subtle }]}>
                    {t.circle.youBadge}
                  </Text>
                </View>
              )}
              <TouchableOpacity
                activeOpacity={0.7}
                hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                onPress={() => onEditNickname(m.id, m.nickname ?? null, realDisplayName)}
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

        <View style={styles.memberRight}>
          {isMemberOwner ? (
            <View
              style={[
                styles.roleBadge,
                { backgroundColor: `${colors.warning || MOBILE_PALETTE.warning}20` },
              ]}
            >
              <Crown size={12} color={colors.warning || MOBILE_PALETTE.warning} />
              <Text
                style={[styles.roleText, { color: colors.warning || MOBILE_PALETTE.warning }]}
              >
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

          {isOwner && !isMemberOwner && !isSelf && (
            <View style={styles.memberActions}>
              <TouchableOpacity
                hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}
                onPress={() => onTransferOwnership(m.id, realDisplayName)}
                style={[
                  styles.iconActionBtn,
                  { backgroundColor: `${colors.warning || MOBILE_PALETTE.warning}15` },
                ]}
                accessibilityLabel={t.circle.transferOwnership}
              >
                <Crown size={14} color={colors.warning || MOBILE_PALETTE.warning} />
              </TouchableOpacity>

              <TouchableOpacity
                hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}
                onPress={() => onKickMember(m.id, realDisplayName)}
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
  },
);
MemberRosterRow.displayName = 'MemberRosterRow';

interface JoinRequestRowProps {
  request: any;
  colors: any;
  t: any;
  onReview: (requestId: string, status: 'APPROVED' | 'REJECTED') => void;
}

const JoinRequestRow = React.memo<JoinRequestRowProps>(
  ({ request: req, colors, t, onReview }) => {
    const reqName = req.user?.profile?.displayName || req.user?.email || t.chat.defaultMemberName;
    return (
      <View
        style={[
          styles.requestItem,
          { backgroundColor: colors.surface, borderColor: colors.hairline },
        ]}
      >
        <View style={styles.memberLeft}>
          <Avatar
            name={reqName}
            src={req.user?.profile?.avatarUrl}
            size={38}
            variant="user"
          />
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
            onPress={() => onReview(req.id, 'APPROVED')}
            style={[styles.acceptBtn, { backgroundColor: colors.primary }]}
            accessibilityLabel={t.circle.approveJoinRequest}
          >
            <Check size={16} color={colors.onPrimary} />
          </TouchableOpacity>
          <TouchableOpacity
            hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}
            onPress={() => onReview(req.id, 'REJECTED')}
            style={[styles.rejectBtn, { backgroundColor: `${colors.danger}20` }]}
            accessibilityLabel={t.circle.rejectJoinRequest}
          >
            <X size={16} color={colors.danger} />
          </TouchableOpacity>
        </View>
      </View>
    );
  },
);
JoinRequestRow.displayName = 'JoinRequestRow';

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
  const userRole = circle?.role || currentMember?.role;
  const isOwner = userRole === MemberRole.OWNER;

  const { data: joinRequests = [], isLoading: isLoadingRequests } =
    useCircleJoinRequestsQuery(circleId, isOwner && visible);

  // Defer heavy list mount until after modal transition completes
  const [isModalReady, setIsModalReady] = useState(false);
  useEffect(() => {
    if (!visible) {
      setIsModalReady(false);
      return;
    }
    const interactionManager = (
      ReactNative as unknown as {
        InteractionManager?: {
          runAfterInteractions: (cb: () => void) => { cancel?: () => void };
        };
      }
    ).InteractionManager;

    if (interactionManager?.runAfterInteractions) {
      const handle = interactionManager.runAfterInteractions(() => {
        setIsModalReady(true);
      });
      return () => {
        handle?.cancel?.();
      };
    }

    let timerId: ReturnType<typeof setTimeout> | null = null;
    const rafId = requestAnimationFrame(() => {
      timerId = setTimeout(() => setIsModalReady(true), 16);
    });
    return () => {
      cancelAnimationFrame(rafId);
      if (timerId) clearTimeout(timerId);
    };
  }, [visible]);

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

  // Tab 1: Chat Info States (Pencil Edit Mode & Avatar Upload)
  const [isEditingChatInfo, setIsEditingChatInfo] = useState(false);
  const [formName, setFormName] = useState('');
  const [formAvatar, setFormAvatar] = useState('');
  const [isUploadingAvatar, setIsUploadingAvatar] = useState(false);

  // Tab 4: Circle Settings States (Auto-Save)
  const [formIsPrivate, setFormIsPrivate] = useState(false);
  const [formMaxMembers, setFormMaxMembers] = useState<number>(CIRCLE_MAX_MEMBERS);
  const [tempCapacityInput, setTempCapacityInput] = useState(String(CIRCLE_MAX_MEMBERS));
  const [formThemeColor, setFormThemeColor] = useState<MessageTheme>(
    ((circle as any)?.themeColor as MessageTheme) || 'sage'
  );

  // Tab 2: Members Subtab ('roster' | 'requests')
  const [membersSubTab, setMembersSubTab] = useState<'roster' | 'requests'>('roster');

  // Member Action Dialogs
  const [editingMember, setEditingMember] = useState<{ id: string; nickname: string; name: string } | null>(null);
  const [nicknameInput, setNicknameInput] = useState('');
  const [isAddFriendsOpen, setIsAddFriendsOpen] = useState(false);
  const [selectedAddUsers, setSelectedAddUsers] = useState<PublicUserEntity[]>([]);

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
      const effectiveCapacity = getEffectiveCircleCapacity(circle.maxMembers);
      setFormMaxMembers(effectiveCapacity);
      setTempCapacityInput(String(effectiveCapacity));
      setFormThemeColor(((circle as any)?.themeColor as MessageTheme) || 'sage');
      setMembersSubTab('roster');
      setErrorMessage(null);
      setSuccessMessage(null);
      setSubModalError(null);
      setPendingConfirm(null);
      setIsConfirmBusy(false);
      setIsAddFriendsOpen(false);
      setSelectedAddUsers([]);
      setIsReportOpen(false);
      setIsReportUserOpen(false);
      setIsHelpOpen(false);
      setIsManageMutedMembersOpen(false);
      setIsMuteDurationModalOpen(false);
      setIsMsgLevelModalOpen(false);
      setEditingMember(null);

      if (circle?.id) {
        void getStorageItem(`circle_${circle.id}_read_receipts`).then((v) => {
          if (v !== null) setReadReceipts(v === 'true');
        });
        void getStorageItem(`circle_${circle.id}_typing_indicator`).then((v) => {
          if (v !== null) setShowTypingIndicator(v === 'true');
        });
        void getStorageItem(`circle_${circle.id}_ai_processing`).then((v) => {
          if (v !== null) setAllowAiProcessing(v === 'true');
        });
        void getStorageItem(`circle_${circle.id}_calls_muted`).then((v) => {
          if (v !== null) setIsCallsMuted(v === 'true');
        });
        void getStorageItem(`circle_${circle.id}_muted_members`).then((v) => {
          if (v) {
            try {
              const parsed = JSON.parse(v);
              if (Array.isArray(parsed)) setMutedMemberIds(parsed);
            } catch {
              // ignore malformed storage
            }
          }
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
    setIsMuteDurationModalOpen(false);
    setIsMsgLevelModalOpen(false);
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
  const webOrigin = (() => {
    const envWeb = process.env.EXPO_PUBLIC_WEB_URL?.trim();
    if (envWeb) return __stripEdgeChars(envWeb, '/');
    const apiUrl = getApiBaseUrl();
    if (/localhost|127\.0\.0\.1|^https?:\/\/(10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/.test(apiUrl)) {
      return apiUrl.replace(/\/api\/v1\/?$/, '').replace(/:4000$/, ':3000');
    }
    return 'https://joincircle.live';
  })();
  const inviteLink = buildCircleInviteLink(inviteCode, webOrigin);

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

  const [pendingCropUri, setPendingCropUri] = useState<string | null>(null);

  const pickAvatar = async () => {
    try {
      const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (status !== 'granted') {
        setErrorMessage(t.storage.uploadFailed);
        return;
      }
      const result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 1, allowsEditing: false });
      if (!result.canceled && result.assets[0]) setPendingCropUri(result.assets[0].uri);
    } catch {
      setErrorMessage(t.storage.uploadFailed);
    }
  };

  const handleConfirmAvatarCrop = async (croppedUri: string) => {
    try {
      setErrorMessage(null);
      setIsUploadingAvatar(true);
      const uploaded = await uploadMobileMedia({ folder: 'avatars', uri: croppedUri });
      await updateCircleMutation.mutateAsync({
        avatarUrl: uploaded.publicUrl,
      });
      setFormAvatar(uploaded.publicUrl);
      setPendingCropUri(null);
      setSuccessMessage(t.auth.avatarUpdatedSuccess);
      setTimeout(() => setSuccessMessage(null), 2500);
    } catch (err: any) {
      setErrorMessage(err?.message || t.storage.uploadFailed);
    } finally {
      setIsUploadingAvatar(false);
    }
  };

  // Tab 1: Save Chat Information (Name only)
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
      await updateCircleMutation.mutateAsync({
        name: targetName,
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
        const callsMuted = Boolean(data.muteCalls);
        setIsCallsMuted(callsMuted);
        useCircleStore.getState().setCircleCallsMuted(circleId, callsMuted);
        void setStorageItem(`circle_${circleId}_calls_muted`, String(callsMuted));
        const typingEnabled = data.showTypingIndicator !== false;
        setShowTypingIndicator(typingEnabled);
        useCircleStore.getState().setCircleTypingIndicator(circleId, typingEnabled);
        void setStorageItem(`circle_${circleId}_typing_indicator`, String(typingEnabled));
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
      if (typeof data.muteCalls === 'boolean') {
        setIsCallsMuted(data.muteCalls);
        useCircleStore.getState().setCircleCallsMuted(circleId, data.muteCalls);
        void setStorageItem(`circle_${circleId}_calls_muted`, String(data.muteCalls));
      }
      if (typeof data.showTypingIndicator === 'boolean') {
        setShowTypingIndicator(data.showTypingIndicator);
        useCircleStore.getState().setCircleTypingIndicator(circleId, data.showTypingIndicator);
        void setStorageItem(`circle_${circleId}_typing_indicator`, String(data.showTypingIndicator));
      }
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
      });
    } catch (err: any) {
      setFormIsPrivate(!nextPrivate);
      setErrorMessage(err?.message || t.circle.createError);
    }
  };

  // Tab 4: Capacity Change (Inline Auto-Save)
  const handleApplyCapacity = async (max: number) => {
    if (!isOwner) return;
    setFormMaxMembers(max);
    setTempCapacityInput(String(max));
    try {
      await updateCircleMutation.mutateAsync({
        maxMembers: max,
      });
    } catch (err: any) {
      const fallback = getEffectiveCircleCapacity(circle?.maxMembers);
      setFormMaxMembers(fallback);
      setTempCapacityInput(String(fallback));
      setErrorMessage(err?.message || t.circle.createError);
    }
  };

  // Tab 4: Theme Color Change (Auto-Save & Realtime Socket Broadcast)
  const handleThemeColorChange = async (color: MessageTheme) => {
    setFormThemeColor(color);
    if (circleId) {
      void sendMobileCircleThemeUpdate(circleId, color);
    }
    try {
      await updateCircleMutation.mutateAsync({
        themeColor: color,
      } as any);
    } catch (err: any) {
      setErrorMessage(err?.message || t.circle.createError);
    }
  };

  const [viewingMember, setViewingMember] = useState<any | null>(null);
  const [previewMemberAvatarUrl, setPreviewMemberAvatarUrl] = useState<string | null>(null);
  const [previewCircleAvatarVisible, setPreviewCircleAvatarVisible] = useState(false);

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
  const handleConfirmAddMembers = async () => {
    if (selectedAddUsers.length === 0 || !circleId) return;
    setSubModalError(null);
    try {
      await addMembersMutation.mutateAsync({ memberIds: selectedAddUsers.map((u) => u.id) });
      setIsAddFriendsOpen(false);
      setSelectedAddUsers([]);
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
    setMutedMemberIds((prev) => {
      const next = prev.includes(memberUserId)
        ? prev.filter((id) => id !== memberUserId)
        : [...prev, memberUserId];
      if (circleId) {
        void setStorageItem(`circle_${circleId}_muted_members`, JSON.stringify(next));
      }
      return next;
    });
  };

  const handleToggleReadReceipts = (val: boolean) => {
    setReadReceipts(val);
    if (circleId) {
      void setStorageItem(`circle_${circleId}_read_receipts`, String(val));
    }
  };

  const handleToggleCallsMuted = async (val: boolean) => {
    const prev = isCallsMuted;
    setIsCallsMuted(val);
    if (circleId) {
      useCircleStore.getState().setCircleCallsMuted(circleId, val);
      void setStorageItem(`circle_${circleId}_calls_muted`, String(val));
    }
    const ok = await saveNotificationSettings({ muteCalls: val });
    if (!ok) {
      setIsCallsMuted(prev);
      if (circleId) {
        useCircleStore.getState().setCircleCallsMuted(circleId, prev);
        void setStorageItem(`circle_${circleId}_calls_muted`, String(prev));
      }
    }
  };

  const handleToggleTypingIndicator = async (val: boolean) => {
    const prev = showTypingIndicator;
    setShowTypingIndicator(val);
    if (circleId) {
      useCircleStore.getState().setCircleTypingIndicator(circleId, val);
      void setStorageItem(`circle_${circleId}_typing_indicator`, String(val));
    }
    const ok = await saveNotificationSettings({ showTypingIndicator: val });
    if (!ok) {
      setShowTypingIndicator(prev);
      if (circleId) {
        useCircleStore.getState().setCircleTypingIndicator(circleId, prev);
        void setStorageItem(`circle_${circleId}_typing_indicator`, String(prev));
      }
    }
  };

  const handleToggleAiProcessing = (val: boolean) => {
    setAllowAiProcessing(val);
    if (circleId) {
      void setStorageItem(`circle_${circleId}_ai_processing`, String(val));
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

  const renderMemberItem = useCallback(
    ({ item }: { item: any }) => (
      <MemberRosterRow
        member={item}
        currentUserId={user?.id}
        isOwner={isOwner}
        colors={colors}
        t={t}
        onEditNickname={handleOpenNicknameDialog}
        onTransferOwnership={handleTransferOwnership}
        onKickMember={handleKickMember}
        onViewProfile={setViewingMember}
      />
    ),
    [user?.id, isOwner, colors, t],
  );

  const renderJoinRequestItem = useCallback(
    ({ item }: { item: any }) => (
      <JoinRequestRow
        request={item}
        colors={colors}
        t={t}
        onReview={handleReviewRequest}
      />
    ),
    [colors, t],
  );

  const memberKeyExtractor = useCallback((item: any) => item.id, []);

  if (!visible || !circle) return null;

  const getSubHeaderTitle = () => {
    switch (activeTab) {
      case 'chatInfo':
        return t.circle.chatInfoTab;
      case 'members':
        return t.circle.settingsTabMembers;
      case 'privacySupport':
        return t.circle.notificationsAndPrivacyTab;
      case 'circleSettings':
        return t.circle.circleSettingsTab;
      case 'supportReports':
        return t.circle.supportAndReportsTab;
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
      <MobileOverlayHost isModal>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        style={[
          styles.modalOverlay,
          {
            backgroundColor: colors.canvas,
            paddingTop: activeTab === 'members' ? 0 : Math.max(insets.top, 16),
            paddingBottom: activeTab === 'members' ? 0 : Math.max(insets.bottom, 16),
          },
        ]}
      >
        <View
          {...edgePan.panHandlers}
          style={[
            styles.sheetContainer,
            { backgroundColor: colors.canvas },
            activeTab === 'members' && { paddingHorizontal: 0 },
          ]}
        >
          {/* Top Navigation Bar: Single Unified Clean Bar (hidden in members tab which uses pushed-up floating header) */}
          {activeTab !== 'members' && (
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
          )}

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
                <View style={{ position: 'relative' }}>
                  <TouchableOpacity
                    activeOpacity={0.85}
                    onPress={() => {
                      if (circle.avatarUrl) {
                        setPreviewCircleAvatarVisible(true);
                      } else {
                        void pickAvatar();
                      }
                    }}
                    accessibilityRole="button"
                    accessibilityLabel={circle.avatarUrl ? t.auth.previewAvatar : t.auth.changeAvatar}
                  >
                    <Avatar
                      name={formName || circle.name}
                      src={formAvatar || circle.avatarUrl}
                      size={64}
                      variant="circle"
                    />
                  </TouchableOpacity>
                  <TouchableOpacity
                    activeOpacity={0.85}
                    onPress={pickAvatar}
                    disabled={isUploadingAvatar}
                    accessibilityRole="button"
                    accessibilityLabel={t.auth.changeAvatar}
                    style={{
                      position: 'absolute',
                      bottom: -2,
                      right: -2,
                      width: 24,
                      height: 24,
                      borderRadius: 12,
                      backgroundColor: colors.primary,
                      borderWidth: 2,
                      borderColor: colors.surface,
                      alignItems: 'center',
                      justifyContent: 'center',
                    }}
                  >
                    <Camera size={12} color={colors.onPrimary} />
                  </TouchableOpacity>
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
                {Boolean(circle.inviteCode) && (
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
                        maxLength={50}
                        placeholder={circle.name || t.circle.namePlaceholder}
                        placeholderTextColor={colors.subtle}
                        style={[
                          styles.input,
                          { backgroundColor: colors.wash, borderColor: colors.hairline, color: colors.text },
                        ]}
                      />
                    </View>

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
                      {joinRequests.length > 0 && isOwner && (
                        <View style={[styles.requestCountBadge, { backgroundColor: MOBILE_PALETTE.dangerDark }]}>
                          <Text style={styles.requestCountText}>{joinRequests.length}</Text>
                        </View>
                      )}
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

              {/* Group 2: Quản trị Vòng tròn (Owner only) */}
              {isOwner && (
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

              {/* Group: Mã mời & Liên kết tham gia */}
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
            </ScrollView>
          )}

          {/* =========================================================================
              SUB-VIEW 2: MEMBERS & JOIN REQUESTS (Thành viên)
             ========================================================================= */}
          {activeTab === 'members' && (() => {
            const membersTopHeaderTop = Math.max(insets.top + 8, 12);
            const listTopPadding = isOwner ? membersTopHeaderTop + 104 : membersTopHeaderTop + 56;
            const listBottomPadding = Math.max(insets.bottom + 92, 104);
            return (
            <View style={styles.membersContainer}>
              {/* Subtab 1: Roster (scrolls under floating header & floating tabs) */}
              {membersSubTab === 'roster' && (
                !isModalReady || isLoadingMembers ? (
                  <ActivityIndicator style={{ marginTop: listTopPadding + 30 }} color={colors.sage} />
                ) : (
                  <FlatList
                    data={members}
                    keyExtractor={memberKeyExtractor}
                    renderItem={renderMemberItem}
                    showsVerticalScrollIndicator={false}
                    contentContainerStyle={[
                      styles.memberList,
                      {
                        paddingTop: listTopPadding,
                        paddingBottom: listBottomPadding,
                        paddingHorizontal: 16,
                      },
                    ]}
                    windowSize={7}
                    initialNumToRender={15}
                    maxToRenderPerBatch={10}
                    removeClippedSubviews={Platform.OS === 'android'}
                  />
                )
              )}

              {/* Subtab 2: Join Requests (scrolls under floating header & floating tabs) */}
              {membersSubTab === 'requests' && (
                !isModalReady || isLoadingRequests ? (
                  <ActivityIndicator style={{ marginTop: listTopPadding + 30 }} color={colors.sage} />
                ) : (
                  <FlatList
                    data={joinRequests}
                    keyExtractor={memberKeyExtractor}
                    renderItem={renderJoinRequestItem}
                    showsVerticalScrollIndicator={false}
                    contentContainerStyle={[
                      styles.memberList,
                      {
                        paddingTop: listTopPadding,
                        paddingBottom: listBottomPadding,
                        paddingHorizontal: 16,
                      },
                    ]}
                    windowSize={7}
                    initialNumToRender={15}
                    maxToRenderPerBatch={10}
                    removeClippedSubviews={Platform.OS === 'android'}
                    ListEmptyComponent={
                      <View style={[styles.emptyBox, { backgroundColor: colors.wash, marginVertical: 20 }]}>
                        <Text style={[styles.emptyText, { color: colors.subtle }]}>
                          {t.circle.noPendingJoinRequests}
                        </Text>
                      </View>
                    }
                  />
                )
              )}

              {/* Top Floating Glass Header pushed up */}
              <MobileUtilityHeader
                title={getSubHeaderTitle()}
                onBack={() => {
                  setPendingConfirm(null);
                  setActiveTab('menu');
                }}
                onClose={handleClose}
                top={membersTopHeaderTop}
              />

              {/* Floating Glass Pill Tabs: Thành viên | Yêu cầu tham gia */}
              {isOwner && (
                <View
                  pointerEvents="box-none"
                  style={[styles.floatingSubTabsWrap, { top: membersTopHeaderTop + 46 }]}
                >
                  <View
                    style={[
                      styles.segmentedSubTabs,
                      {
                        backgroundColor: glassTheme.colors.glassBg,
                        borderColor: glassTheme.colors.glassBorder,
                        overflow: 'hidden',
                        shadowColor: '#000',
                        shadowOffset: { width: 0, height: 4 },
                        shadowOpacity: isDark ? 0.3 : 0.1,
                        shadowRadius: 10,
                        elevation: 5,
                      },
                    ]}
                  >
                    <BlurView
                      intensity={glassTheme.blur.intensity}
                      tint={glassTheme.blur.tint}
                      style={StyleSheet.absoluteFill}
                    />
                    <TouchableOpacity
                      activeOpacity={0.8}
                      onPress={() => setMembersSubTab('roster')}
                      style={[
                        styles.segmentBtn,
                        membersSubTab === 'roster' && { backgroundColor: colors.primary },
                      ]}
                    >
                      <Text
                        style={[
                          styles.segmentBtnText,
                          { color: membersSubTab === 'roster' ? colors.onPrimary : colors.subtle },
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
                        membersSubTab === 'requests' && { backgroundColor: colors.primary },
                      ]}
                    >
                      <Text
                        style={[
                          styles.segmentBtnText,
                          { color: membersSubTab === 'requests' ? colors.onPrimary : colors.subtle },
                          membersSubTab === 'requests' && { fontWeight: '700' },
                        ]}
                      >
                        {t.circle.joinRequestsTitle} ({joinRequests.length})
                      </Text>
                    </TouchableOpacity>
                  </View>
                </View>
              )}

              {/* Bottom-right Floating Invite Member FAB matching Create Poll */}
              <MobileUtilityFab
                label={t.circle.addMemberBtn}
                onPress={() => {
                  setSubModalError(null);
                  setIsAddFriendsOpen(true);
                }}
                bottom={Math.max(insets.bottom + 18, 22)}
              />
            </View>
            );
          })()}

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
                          onValueChange={(val) => void handleToggleCallsMuted(val)}
                          disabled={notificationBusy}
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
                      onValueChange={(val) => void handleToggleTypingIndicator(val)}
                      disabled={notificationBusy}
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

              {/* Hành động cá nhân: Xóa lịch sử trò chuyện & Rời Vòng tròn */}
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
              SUB-VIEW 4: CIRCLE GROUP SETTINGS (Thiết lập Vòng tròn)
             ========================================================================= */}
          {activeTab === 'circleSettings' && isOwner && (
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
                      { borderBottomColor: colors.hairline, borderBottomWidth: StyleSheet.hairlineWidth },
                    ]}
                  >
                    <View style={{ flex: 1, paddingRight: 10 }}>
                      <Text style={[styles.prefTitle, { color: colors.text }]}>
                        {t.circle.requireApprovalTitle}
                      </Text>
                    </View>
                    <Switch
                      value={formIsPrivate}
                      onValueChange={handleToggleApproval}
                      trackColor={{ false: colors.hairline, true: colors.primary }}
                    />
                  </View>

                  {/* Số lượng thành viên tối đa (Ô nhập liệu trực tiếp 2 - 50, mặc định 50) */}
                  <View style={styles.preferenceRow}>
                    <View style={{ flex: 1, paddingRight: 12, gap: 2 }}>
                      <Text style={[styles.prefTitle, { color: colors.text }]}>
                        {t.circle.maxMembersLabel}
                      </Text>
                      <Text style={[styles.subtleText, { color: colors.subtle }]}>
                        {t.circle.maxMembersHint}
                      </Text>
                    </View>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                      <TextInput
                        keyboardType="number-pad"
                        value={tempCapacityInput}
                        onChangeText={setTempCapacityInput}
                        onEndEditing={() => {
                          const minAllowed = Math.max(CIRCLE_MIN_MEMBERS, members.length);
                          const parsed = Number.parseInt(tempCapacityInput.trim(), 10);
                          const clamped = Number.isNaN(parsed)
                            ? Math.max(minAllowed, formMaxMembers)
                            : Math.min(Math.max(parsed, minAllowed), CIRCLE_MAX_MEMBERS);
                          void handleApplyCapacity(clamped);
                        }}
                        placeholder={t.circle.maxMembersPlaceholder}
                        placeholderTextColor={colors.subtle}
                        style={[
                          styles.input,
                          {
                            width: 72,
                            height: 36,
                            paddingHorizontal: 10,
                            textAlign: 'center',
                            backgroundColor: colors.wash,
                            borderColor: colors.hairline,
                            color: colors.text,
                          },
                        ]}
                      />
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
                      <Flag size={18} color={MOBILE_PALETTE.warning} />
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
                                    borderColor: selected ? MOBILE_PALETTE.warning : colors.hairline,
                                    backgroundColor: selected ? 'rgba(133, 77, 14, 0.1)' : colors.canvas,
                                  },
                                ]}
                              >
                                <View style={[styles.radioCircle, { borderColor: selected ? MOBILE_PALETTE.warningDark : colors.subtle }]}>
                                  {selected && <View style={[styles.radioDot, { backgroundColor: MOBILE_PALETTE.warningDark }]} />}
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
                            style={[styles.actionBtn, { backgroundColor: MOBILE_PALETTE.warningDark }]}
                          >
                            {isSubmittingReport ? (
                              <ActivityIndicator color={MOBILE_PALETTE.white} size="small" />
                            ) : (
                              <Text style={[styles.actionBtnText, { color: MOBILE_PALETTE.white }]}>{t.circle.sendReportBtn}</Text>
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
                      <UserX size={18} color={MOBILE_PALETTE.warning} />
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
                                    borderColor: selected ? MOBILE_PALETTE.warning : colors.hairline,
                                    backgroundColor: selected ? 'rgba(133, 77, 14, 0.1)' : colors.canvas,
                                  },
                                ]}
                              >
                                <View style={[styles.radioCircle, { borderColor: selected ? MOBILE_PALETTE.warningDark : colors.subtle }]}>
                                  {selected && <View style={[styles.radioDot, { backgroundColor: MOBILE_PALETTE.warningDark }]} />}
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
                            style={[styles.actionBtn, { backgroundColor: MOBILE_PALETTE.warningDark }]}
                          >
                            {isSubmittingUserReport ? (
                              <ActivityIndicator color={MOBILE_PALETTE.white} size="small" />
                            ) : (
                              <Text style={[styles.actionBtnText, { color: MOBILE_PALETTE.white }]}>{t.circle.sendReportBtn}</Text>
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
            </ScrollView>
          )}

          {/* =========================================================================
              POPUP MODAL 1: MUTE DURATION SELECTOR
             ========================================================================= */}
          <MobileCenterPopupModal
            inModal
            visible={isMuteDurationModalOpen}
            onClose={() => setIsMuteDurationModalOpen(false)}
            title={t.circle.muteDurationPrompt}
            closeLabel={t.common.cancel}
            selectItems={[
              { key: '15m', label: t.circle.notificationMute15m },
              { key: '1h', label: t.circle.notificationMute1h },
              { key: '8h', label: t.circle.notificationMute8h },
              { key: '24h', label: t.circle.notificationMute24h },
              { key: 'forever', label: t.circle.muteUntilTurnOn },
            ].map((item) => ({
              id: item.key,
              label: item.label,
              selected: muteDuration === item.key,
              onPress: () => {
                if (!notificationBusy) {
                  void handleSelectMuteDuration(item.key);
                }
              },
            }))}
          />

          {/* =========================================================================
              POPUP MODAL 2: MESSAGE NOTIFICATION LEVEL SELECTOR
             ========================================================================= */}
          <MobileCenterPopupModal
            inModal
            visible={isMsgLevelModalOpen}
            onClose={() => setIsMsgLevelModalOpen(false)}
            title={t.circle.messageNotifications}
            closeLabel={t.common.close}
            selectItems={[
              { key: 'all', label: t.circle.msgNotifyAll },
              { key: 'mentions', label: t.circle.msgNotifyMentions },
              { key: 'none', label: t.circle.msgNotifyNone },
            ].map((item) => ({
              id: item.key,
              label: item.label,
              selected: messageNotificationLevel === item.key,
              onPress: async () => {
                if (notificationBusy) return;
                const notificationLevel = item.key === 'mentions' ? 'MENTIONS' : item.key === 'none' ? 'NONE' : 'ALL';
                if (await saveNotificationSettings({ notificationLevel })) {
                  setIsMsgLevelModalOpen(false);
                }
              },
            }))}
          />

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
                              <Avatar
                                name={name}
                                src={m.user?.profile?.avatarUrl}
                                size={38}
                                variant="user"
                              />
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
              SUBMODAL: EDIT NICKNAME
             ========================================================================= */}
          <MobileCenterPopupModal
            inModal
            visible={Boolean(editingMember)}
            onClose={() => {
              setSubModalError(null);
              setEditingMember(null);
            }}
            title={t.circle.editNickname}
            subtitle={editingMember?.name}
            closeLabel={t.common.cancel}
            footerRight={
              <TouchableOpacity
                onPress={handleSaveNickname}
                disabled={updateNicknameMutation.isPending}
                style={[styles.actionBtn, { backgroundColor: colors.primary, flex: 1 }]}
              >
                {updateNicknameMutation.isPending ? (
                  <ActivityIndicator color={colors.onPrimary} size="small" />
                ) : (
                  <Text style={[styles.actionBtnText, { color: colors.onPrimary }]}>{t.common.save}</Text>
                )}
              </TouchableOpacity>
            }
          >
            {subModalError && (
              <View style={[styles.bannerBox, { backgroundColor: `${colors.danger}15`, borderColor: `${colors.danger}40`, marginBottom: 8 }]}>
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
              maxLength={50}
              placeholder={t.circle.nicknamePlaceholder}
              placeholderTextColor={colors.subtle}
              style={[styles.input, { backgroundColor: colors.wash, borderColor: colors.hairline, color: colors.text }]}
            />
          </MobileCenterPopupModal>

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
                        setSelectedAddUsers([]);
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

                  <ScrollView style={{ maxHeight: 360 }} keyboardShouldPersistTaps="handled">
                    <CircleMemberPicker
                      selectedUsers={selectedAddUsers}
                      onChange={setSelectedAddUsers}
                      excludeUserIds={members.map((m) => m.userId)}
                      maxSelectable={Math.max(
                        0,
                        getEffectiveCircleCapacity(circle.maxMembers) - members.length,
                      )}
                      onLimitReached={() => setSubModalError(t.circle.circleFull)}
                      isOpen={isAddFriendsOpen}
                    />
                  </ScrollView>

                  <View style={styles.btnRow}>
                    <TouchableOpacity
                      onPress={() => {
                        setSubModalError(null);
                        setSelectedAddUsers([]);
                        setIsAddFriendsOpen(false);
                      }}
                      style={[styles.actionBtn, { backgroundColor: colors.wash }]}
                    >
                      <Text style={[styles.actionBtnText, { color: colors.text }]}>{t.common.cancel}</Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      onPress={handleConfirmAddMembers}
                      disabled={selectedAddUsers.length === 0 || addMembersMutation.isPending}
                      style={[
                        styles.actionBtn,
                        {
                          backgroundColor:
                            selectedAddUsers.length > 0 && !addMembersMutation.isPending
                              ? colors.primary
                              : `${colors.primary}50`,
                        },
                      ]}
                    >
                      {addMembersMutation.isPending ? (
                        <ActivityIndicator color={colors.onPrimary} size="small" />
                      ) : (
                        <Text style={[styles.actionBtnText, { color: colors.onPrimary }]}>
                          {t.circle.addMembersSubmit} ({selectedAddUsers.length})
                        </Text>
                      )}
                    </TouchableOpacity>
                  </View>
                </View>
              </KeyboardAvoidingView>
            </Modal>
          )}

          {viewingMember && (
            <Modal
              visible={Boolean(viewingMember)}
              transparent
              animationType="fade"
              onRequestClose={() => setViewingMember(null)}
            >
              <TouchableOpacity
                activeOpacity={1}
                onPress={() => setViewingMember(null)}
                style={{
                  flex: 1,
                  backgroundColor: 'rgba(0,0,0,0.55)',
                  justifyContent: 'center',
                  alignItems: 'center',
                  padding: 24,
                }}
              >
                <TouchableOpacity
                  activeOpacity={1}
                  onPress={() => {}}
                  style={{
                    width: '100%',
                    maxWidth: 360,
                    borderRadius: 20,
                    padding: 20,
                    backgroundColor: colors.surface,
                    borderWidth: 1,
                    borderColor: colors.hairline,
                    alignItems: 'center',
                    gap: 10,
                    position: 'relative',
                  }}
                >
                  <TouchableOpacity
                    activeOpacity={0.7}
                    onPress={() => setViewingMember(null)}
                    accessibilityLabel={t.common.close}
                    style={{
                      position: 'absolute',
                      top: 12,
                      right: 12,
                      padding: 6,
                      borderRadius: 999,
                      backgroundColor: colors.wash,
                    }}
                  >
                    <X size={18} color={colors.text} />
                  </TouchableOpacity>
                  <TouchableOpacity
                    activeOpacity={0.85}
                    onPress={() => {
                      if (viewingMember.user?.profile?.avatarUrl) {
                        setPreviewMemberAvatarUrl(viewingMember.user.profile.avatarUrl);
                      }
                    }}
                  >
                    <Avatar
                      name={
                        viewingMember.user?.profile?.displayName ||
                        viewingMember.user?.email?.split('@')[0] ||
                        t.circle.memberFallback
                      }
                      src={viewingMember.user?.profile?.avatarUrl}
                      size={76}
                      variant="user"
                    />
                  </TouchableOpacity>
                  <Text style={{ fontSize: 18, fontWeight: '700', color: colors.text, textAlign: 'center' }}>
                    {viewingMember.user?.profile?.displayName ||
                      viewingMember.user?.email?.split('@')[0] ||
                      t.circle.memberFallback}
                  </Text>
                  {viewingMember.user?.profile?.handle ? (
                    <Text style={{ fontSize: 13, color: colors.sage, fontWeight: '600' }}>
                      @{viewingMember.user.profile.handle}
                    </Text>
                  ) : null}
                  {viewingMember.user?.profile?.bio ? (
                    <Text
                      style={{
                        fontSize: 13,
                        color: colors.text,
                        textAlign: 'center',
                        marginTop: 4,
                      }}
                    >
                      {viewingMember.user.profile.bio}
                    </Text>
                  ) : null}
                </TouchableOpacity>
              </TouchableOpacity>
            </Modal>
          )}

          {previewMemberAvatarUrl ? (
            <Modal
              visible={Boolean(previewMemberAvatarUrl)}
              transparent
              animationType="fade"
              onRequestClose={() => setPreviewMemberAvatarUrl(null)}
            >
              <TouchableOpacity
                activeOpacity={1}
                onPress={() => setPreviewMemberAvatarUrl(null)}
                style={{
                  flex: 1,
                  backgroundColor: 'rgba(0,0,0,0.9)',
                  justifyContent: 'center',
                  alignItems: 'center',
                  padding: 20,
                }}
              >
                <Image
                  source={{ uri: previewMemberAvatarUrl }}
                  style={{ width: '100%', height: '80%' }}
                  resizeMode="contain"
                />
              </TouchableOpacity>
            </Modal>
          ) : null}
          <AvatarPreviewModal
            visible={Boolean(previewCircleAvatarVisible && circle.avatarUrl)}
            onClose={() => setPreviewCircleAvatarVisible(false)}
            uri={circle.avatarUrl}
            name={circle.name}
            date={circle.updatedAt || circle.createdAt}
            variant="circle"
            onRemoveAvatar={async () => {
              await updateCircleMutation.mutateAsync({ avatarUrl: '' });
              setFormAvatar('');
              setSuccessMessage(t.auth.avatarRemovedSuccess);
              setTimeout(() => setSuccessMessage(null), 2000);
            }}
          />
          <SquareImageCropperModal
            visible={Boolean(pendingCropUri)}
            uri={pendingCropUri}
            cropShape="circle"
            onCancel={() => setPendingCropUri(null)}
            onConfirm={handleConfirmAvatarCrop}
          />
        </View>
      </KeyboardAvoidingView>
      </MobileOverlayHost>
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
    fontWeight: '700',
    lineHeight: 18,
    paddingTop: 2,
    letterSpacing: 0.4,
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
    color: MOBILE_PALETTE.white,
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
  floatingSubTabsWrap: {
    position: 'absolute',
    left: 16,
    right: 16,
    zIndex: 35,
  },
  segmentedSubTabs: {
    flexDirection: 'row',
    padding: 4,
    borderRadius: 999,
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
    justifyContent: 'flex-end',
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
    color: MOBILE_PALETTE.white,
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

function __stripEdgeChars(value: string, chars: string, leading = false): string {
  let s = 0, e = value.length;
  if (leading) while (s < e && chars.includes(value.charAt(s))) s++;
  while (e > s && chars.includes(value.charAt(e - 1))) e--;
  return value.slice(s, e);
}
