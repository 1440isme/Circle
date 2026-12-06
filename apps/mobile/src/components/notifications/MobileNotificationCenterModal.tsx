import React, { useState, useEffect, useCallback } from 'react';
import {
  Alert,
  Modal,
  Pressable,
  View,
  TouchableOpacity,
  ScrollView,
  StyleSheet,
  ActivityIndicator,
} from 'react-native';
import { Text } from '../ui/UserTypography';
import {
  mobileIconButtonStyle,
  mobileIconHitSlop,
  webUserRadius,
} from '../ui/control-styles';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { useQueryClient } from '@tanstack/react-query';
import { openMobileNotification } from '../../services/notification-navigation';
import {
  X,
  CheckCheck,
  Trash2,
  Users,
  MessageSquare,
  Calendar,
  BarChart2,
  PhoneMissed,
  Info,
  CheckCircle2,
} from 'lucide-react-native';
import { getNotificationText } from '@circle/shared';
import { NotificationEntity, NotificationType } from '@circle/types';
import { useLanguageStore } from '../../stores/language.store';
import { useThemeStore } from '../../stores/theme.store';
import { useCircleStore } from '../../stores/circle.store';
import { CIRCLE_KEYS } from '../../hooks/use-circle-queries';
import { mobileApiRequest } from '../../services/api';
import {
  getNotificationsApi,
  markNotificationAsReadApi,
  markAllNotificationsAsReadApi,
  deleteNotificationApi,
} from '../../services/notifications.service';
import { getMobileSocket } from '../../services/socket';

import { MOBILE_PALETTE } from '../../constants/theme';

interface MobileNotificationCenterModalProps {
  visible: boolean;
  onClose: () => void;
  unreadCount: number;
  onUnreadCountChange: (count: number) => void;
  presentation?: 'modal' | 'screen';
}

export function MobileNotificationCenterModal({
  visible,
  onClose,
  unreadCount,
  onUnreadCountChange,
  presentation = 'modal',
}: MobileNotificationCenterModalProps) {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const queryClient = useQueryClient();
  const setActiveCircle = useCircleStore((s) => s.setActiveCircle);
  const [isJoiningInvite, setIsJoiningInvite] = useState<string | null>(null);
  const { locale, t: rootT } = useLanguageStore();
  const t = rootT.notificationsCenter;
  const { colors, resolvedTheme, uiStyle } = useThemeStore();
  const isDark = resolvedTheme === 'dark';

  const [filter, setFilter] = useState<'all' | 'unread'>('all');
  const [notifications, setNotifications] = useState<NotificationEntity[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [isLoadingMore, setIsLoadingMore] = useState(false);
  const [loadFailed, setLoadFailed] = useState(false);
  const [nextCursor, setNextCursor] = useState<string | null>(null);
  const [hasMore, setHasMore] = useState(false);

  // Fetch notifications
  const loadNotifications = useCallback(
    async (cursor?: string | null, isInitial = false) => {
      setLoadFailed(false);
      if (isInitial) setIsLoading(true);
      else setIsLoadingMore(true);

      try {
        const res = await getNotificationsApi(cursor, filter === 'unread');
        if (res.success && res.data) {
          if (cursor) {
            setNotifications((prev) => [...prev, ...res.data.filter((item) => !prev.some((old) => old.id === item.id))]);
          } else {
            setNotifications(res.data);
          }
          setNextCursor((res as any).nextCursor || null);
          setHasMore(Boolean((res as any).hasMore));
        }
      } catch {
        setLoadFailed(true);
      } finally {
        if (isInitial) setIsLoading(false);
        else setIsLoadingMore(false);
      }
    },
    [filter],
  );

  useEffect(() => {
    if (visible) {
      loadNotifications(null, true);
    }
  }, [visible, filter, loadNotifications]);

  // Realtime Socket listener
  useEffect(() => {
    let isMounted = true;
    let detach: (() => void) | undefined;

    getMobileSocket().then((socket) => {
      if (!isMounted || !socket) return;

      const handleNewNotif = (payload: {
        notification: NotificationEntity;
        unreadCount: number;
      }) => {
        if (!isMounted) return;
        onUnreadCountChange(payload.unreadCount);
        setNotifications((prev) => {
          if (prev.some((n) => n.id === payload.notification.id)) return prev;
          if (filter === 'unread' && payload.notification.isRead) return prev;
          return [payload.notification, ...prev];
        });
      };

      const handleCount = (payload: { unreadCount: number }) => {
        if (!isMounted) return;
        onUnreadCountChange(payload.unreadCount);
      };

      socket.on('notification:new', handleNewNotif);
      socket.on('notification:unread_count', handleCount);
      detach = () => {
        socket.off('notification:new', handleNewNotif);
        socket.off('notification:unread_count', handleCount);
      };
    });

    return () => {
      isMounted = false;
      detach?.();
    };
  }, [filter, onUnreadCountChange]);

  // Mark single read
  const handleMarkAsRead = async (item: NotificationEntity) => {
    if (item.isRead) return;
    setNotifications((prev) =>
      prev.map((n) => (n.id === item.id ? { ...n, isRead: true } : n)),
    );
    onUnreadCountChange(Math.max(0, unreadCount - 1));

    try {
      await markNotificationAsReadApi(item.id);
    } catch (err) {
      console.error('Error marking as read:', err);
    }
  };

  // Mark all read
  const handleMarkAllAsRead = async () => {
    if (unreadCount === 0) return;
    setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
    onUnreadCountChange(0);

    try {
      await markAllNotificationsAsReadApi();
    } catch (err) {
      console.error('Error marking all as read:', err);
    }
  };

  // Delete notification
  const handleDelete = async (item: NotificationEntity) => {
    setNotifications((prev) => prev.filter((n) => n.id !== item.id));
    if (!item.isRead) {
      onUnreadCountChange(Math.max(0, unreadCount - 1));
    }

    try {
      await deleteNotificationApi(item.id);
    } catch (err) {
      console.error('Error deleting notification:', err);
    }
  };

  const handleJoinFromInvite = async (item: NotificationEntity) => {
    const inviteCode = item.metadata?.inviteCode as string | undefined;
    const recipientBound = item.metadata?.recipientBoundInvite === true;
    if ((!inviteCode && !recipientBound) || isJoiningInvite) return;
    const path = recipientBound
      ? `/circles/member-invitations/${encodeURIComponent(item.id)}/accept`
      : '/circles/join';
    setIsJoiningInvite(item.id);
    try {
      const res = await mobileApiRequest<any>(path, {
        method: 'POST',
        ...(recipientBound ? {} : { body: JSON.stringify({ inviteCode }) }),
      });
      await queryClient.invalidateQueries({ queryKey: CIRCLE_KEYS.all });
      if (!item.isRead) void handleMarkAsRead(item);
      onClose();
      if (res?.data?.id) {
        setActiveCircle(res.data);
        router.push({
          pathname: '/circle/[id]',
          params: { id: res.data.id, tab: 'chat' },
        });
      }
    } catch {
      Alert.alert(t.acceptInviteError);
    } finally {
      setIsJoiningInvite(null);
    }
  };

  // Tap handler: read and navigate
  const handleItemPress = (item: NotificationEntity) => {
    if (item.type === NotificationType.CIRCLE_INVITE && item.metadata?.recipientBoundInvite === true) {
      if (!item.isRead) void handleMarkAsRead(item);
      return;
    }
    if (item.type === NotificationType.CIRCLE_INVITE && item.metadata?.inviteCode) {
      void handleJoinFromInvite(item);
      return;
    }
    if (!item.isRead) {
      void handleMarkAsRead(item);
    }
    onClose();

    openMobileNotification(router, item);
  };

  const formatRelativeTime = (dateStr: string) => {
    const diff = Date.now() - new Date(dateStr).getTime();
    const minutes = Math.floor(diff / 60000);
    if (minutes < 1) return t.justNow;
    if (minutes < 60) return t.minutesAgo.replace('{count}', String(minutes));
    const hours = Math.floor(minutes / 60);
    if (hours < 24) return t.hoursAgo.replace('{count}', String(hours));
    const days = Math.floor(hours / 24);
    return t.daysAgo.replace('{count}', String(days));
  };

  const renderIcon = (type: string) => {
    switch (type) {
      case NotificationType.CIRCLE_JOIN_REQUEST:
      case NotificationType.CIRCLE_INVITE:
        return <Users size={18} color={colors.primary} />;
      case NotificationType.CHAT_MESSAGE:
        return <MessageSquare size={18} color={colors.sage} />;
      case NotificationType.CALENDAR_EVENT:
      case NotificationType.CALENDAR_CHANGED:
      case NotificationType.CALENDAR_CANCELLED:
      case NotificationType.CALENDAR_REMINDER:
        return <Calendar size={18} color={colors.coral} />;
      case NotificationType.POLL_CLOSED:
      case NotificationType.POLL_NEW:
        return <BarChart2 size={18} color={colors.primary} />;
      case NotificationType.CALL_MISSED:
        return <PhoneMissed size={18} color={colors.coral} />;
      default:
        return <Info size={18} color={colors.subtle} />;
    }
  };

  const isScreen = presentation === 'screen';
  const content = (
      <View
        style={[
          isScreen ? styles.screenRoot : styles.modalOverlay,
          isScreen
            ? { paddingTop: insets.top, paddingBottom: insets.bottom }
            : { paddingTop: insets.top + 58, paddingBottom: insets.bottom + 12 },
        ]}
      >
        {!isScreen && (
          <Pressable accessible={false} style={StyleSheet.absoluteFill} onPress={onClose} />
        )}
        <View
          accessibilityViewIsModal
          style={[
            styles.container,
            isScreen && styles.screenContainer,
            {
              backgroundColor: colors.sheetBg,
              borderColor: colors.hairline,
            },
          ]}
        >
          {/* Top Floating Glass Header */}
          <View style={styles.headerRow}>
            <View style={styles.headerTitleGroup}>
              <Text style={[styles.headerTitle, { color: colors.text }]}>
                {t.title}
              </Text>
              {unreadCount > 0 && (
                <View style={[styles.unreadBadge, { backgroundColor: colors.coral }]}>
                  <Text style={styles.unreadBadgeText}>
                    {unreadCount > 99 ? '99+' : unreadCount}
                  </Text>
                </View>
              )}
            </View>

            <View style={styles.headerActions}>
              {unreadCount > 0 && (
                <TouchableOpacity
                  onPress={handleMarkAllAsRead}
                  style={styles.markAllButton}
                  accessibilityRole="button"
                  accessibilityLabel={t.markAllAsRead}
                  activeOpacity={0.7}
                >
                  <CheckCheck size={16} color={colors.primary} />
                  <Text style={[styles.markAllText, { color: colors.sage }]}>
                    {t.markAllAsRead}
                  </Text>
                </TouchableOpacity>
              )}

              <TouchableOpacity
                onPress={onClose}
                style={mobileIconButtonStyle(colors)}
                hitSlop={mobileIconHitSlop}
                accessibilityRole="button"
                accessibilityLabel={rootT.common.close}
                activeOpacity={0.7}
              >
                <X size={18} color={colors.text} />
              </TouchableOpacity>
            </View>
          </View>

          {/* Filter Pill Segmented Control (matching Moment time/location pill) */}
          <View style={styles.segmentedWrapper}>
            <View
              style={[
                styles.segmentedBar,
                {
                  backgroundColor: colors.surface,
                  borderColor: colors.hairline,
                },
              ]}
            >
              <TouchableOpacity
                onPress={() => setFilter('all')}
                accessibilityRole="button"
                accessibilityState={{ selected: filter === 'all' }}
                style={[
                  styles.segmentBtn,
                  filter === 'all' && { backgroundColor: colors.primary },
                ]}
                activeOpacity={0.8}
              >
                <Text
                  style={[
                    styles.segmentLabel,
                    { color: filter === 'all' ? colors.onPrimary : colors.subtle },
                  ]}
                >
                  {t.filterAll}
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                onPress={() => setFilter('unread')}
                accessibilityRole="button"
                accessibilityState={{ selected: filter === 'unread' }}
                style={[
                  styles.segmentBtn,
                  filter === 'unread' && { backgroundColor: colors.primary },
                ]}
                activeOpacity={0.8}
              >
                <View style={styles.tabUnreadGroup}>
                  <Text
                    style={[
                      styles.segmentLabel,
                      { color: filter === 'unread' ? colors.onPrimary : colors.subtle },
                    ]}
                  >
                    {t.filterUnread}
                  </Text>
                  {unreadCount > 0 && (
                    <View
                      style={[
                        styles.tabCoralDot,
                        { backgroundColor: filter === 'unread' ? colors.onPrimary : colors.coral },
                      ]}
                    />
                  )}
                </View>
              </TouchableOpacity>
            </View>
          </View>

          {/* Scroll-under Content List */}
          <ScrollView
            style={isScreen ? styles.screenScrollList : styles.scrollList}
            contentContainerStyle={styles.scrollContent}
            showsVerticalScrollIndicator={false}
          >
            {isLoading ? (
              <View style={styles.centerContainer}>
                <ActivityIndicator size="small" color={colors.primary} />
                <Text style={[styles.loadingText, { color: colors.subtle }]}>
                  {t.loading}
                </Text>
              </View>
            ) : loadFailed && notifications.length === 0 ? (
              <View style={styles.centerContainer}>
                <Text style={[styles.emptyTitle, { color: colors.text }]}>{t.errorLoading}</Text>
                <TouchableOpacity onPress={() => loadNotifications(null, true)} accessibilityRole="button">
                  <Text style={{ color: colors.primary }}>{t.retry}</Text>
                </TouchableOpacity>
              </View>
            ) : notifications.length === 0 ? (
              <View style={styles.centerContainer}>
                <CheckCircle2 size={32} color={colors.primary} opacity={0.8} />
                <Text style={[styles.emptyTitle, { color: colors.text }]}>
                  {filter === 'unread' ? t.emptyUnreadTitle : t.emptyAllTitle}
                </Text>
                <Text style={[styles.emptyDesc, { color: colors.subtle }]}>
                  {filter === 'unread' ? t.emptyUnreadDesc : t.emptyAllDesc}
                </Text>
              </View>
            ) : (
              notifications.map((item) => (
                <TouchableOpacity
                  key={item.id}
                  onPress={() => handleItemPress(item)}
                  style={[
                    styles.notifCard,
                    {
                      backgroundColor: item.isRead ? 'transparent' : colors.wash,
                    },
                  ]}
                  activeOpacity={0.7}
                >
                  {/* Bare Icon Container */}
                  <View style={styles.iconColumn}>{renderIcon(item.type)}</View>

                  {/* Body Content */}
                  <View style={styles.contentColumn}>
                    <View style={styles.titleRow}>
                      <Text
                        style={[
                          styles.notifTitle,
                          { color: colors.text },
                          !item.isRead && styles.notifTitleUnread,
                        ]}
                        numberOfLines={1}
                      >
                        {((item.metadata?.circleId || item.metadata?.accountStatus || item.metadata?.supportEvent || item.metadata?.moderationEvent) ? getNotificationText(item.type, item.metadata, locale)?.title : null) ?? item.title}
                      </Text>
                      <View style={styles.metaRow}>
                        <Text style={[styles.timeText, { color: colors.subtle }]}>
                          {formatRelativeTime(item.createdAt)}
                        </Text>
                        {!item.isRead && <View style={[styles.coralDot, { backgroundColor: colors.coral }]} />}
                      </View>
                    </View>

                    <Text
                      style={[styles.notifBody, { color: colors.subtle }]}
                      numberOfLines={2}
                    >
                      {((item.metadata?.circleId || item.metadata?.accountStatus || item.metadata?.supportEvent || item.metadata?.moderationEvent) ? getNotificationText(item.type, item.metadata, locale)?.content : null) ?? item.content}
                    </Text>

                    {item.type === NotificationType.CIRCLE_INVITE && (item.metadata?.inviteCode || item.metadata?.recipientBoundInvite === true) ? (
                      <View style={{ marginTop: 8, flexDirection: 'row', alignItems: 'center' }}>
                        <TouchableOpacity
                          activeOpacity={0.8}
                          onPress={() => handleJoinFromInvite(item)}
                          disabled={isJoiningInvite === item.id}
                          style={{
                            paddingHorizontal: 14,
                            paddingVertical: 6,
                            borderRadius: 16,
                            backgroundColor: colors.primary,
                            flexDirection: 'row',
                            alignItems: 'center',
                            gap: 6,
                          }}
                        >
                          {isJoiningInvite === item.id && (
                            <ActivityIndicator size="small" color={colors.onPrimary} />
                          )}
                          <Text style={{ fontSize: 12, fontWeight: '700', color: colors.onPrimary }}>
                            {rootT.circle.joinCircleBtn}
                          </Text>
                        </TouchableOpacity>
                      </View>
                    ) : null}
                  </View>

                  {/* Delete Action Button */}
                  <TouchableOpacity
                    onPress={() => handleDelete(item)}
                    style={styles.deleteButton}
                    hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                  >
                    <Trash2 size={15} color={colors.subtle} />
                  </TouchableOpacity>
                </TouchableOpacity>
              ))
            )}

            {hasMore && (
              <TouchableOpacity
                onPress={() => loadNotifications(nextCursor)}
                disabled={isLoadingMore}
                style={[styles.loadMoreButton, { backgroundColor: colors.wash }]}
              >
                {isLoadingMore ? (
                  <ActivityIndicator size="small" color={colors.primary} />
                ) : (
                  <Text style={[styles.loadMoreText, { color: colors.primary }]}>
                    {t.loadMore}
                  </Text>
                )}
              </TouchableOpacity>
            )}
          </ScrollView>
        </View>
      </View>
  );

  if (isScreen) {
    return <View style={[StyleSheet.absoluteFill, { backgroundColor: colors.canvas }]}>{content}</View>;
  }

  return (
    <Modal
      visible={visible}
      animationType="fade"
      transparent
      onRequestClose={onClose}
    >
      {content}
    </Modal>
  );
}

const styles = StyleSheet.create({
  screenRoot: {
    flex: 1,
  },
  screenContainer: {
    width: '100%',
    maxWidth: '100%',
    maxHeight: '100%',
    height: '100%',
    flex: 1,
    padding: 12,
    borderRadius: 0,
    borderWidth: 0,
  },
  screenScrollList: {
    flex: 1,
  },
  modalOverlay: {
    flex: 1,
    alignItems: 'flex-end',
    paddingHorizontal: 12,
  },
  container: {
    width: '100%',
    maxWidth: 384,
    maxHeight: '82%',
    padding: 8,
    borderRadius: webUserRadius.surface,
    borderWidth: 1,
    overflow: 'hidden',
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 6,
    paddingBottom: 8,
  },
  headerTitleGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: '700',
  },
  unreadBadge: {
    borderRadius: 12,
    paddingHorizontal: 6,
    paddingVertical: 2,
  },
  unreadBadgeText: {
    color: MOBILE_PALETTE.white,
    fontSize: 11,
    fontWeight: '700',
  },
  headerActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  markAllButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  markAllText: {
    fontSize: 12,
    fontWeight: '600',
  },
  segmentedWrapper: {
    alignItems: 'center',
    marginBottom: 8,
  },
  segmentedBar: {
    flexDirection: 'row',
    borderRadius: 999,
    padding: 4,
    borderWidth: 1,
  },
  segmentBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 16,
    paddingVertical: 6,
    borderRadius: 999,
    gap: 6,
  },
  segmentLabel: {
    fontSize: 12,
    fontWeight: '700',
  },
  tabItemActive: {
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.08,
    shadowRadius: 2,
    elevation: 1,
  },
  tabText: {
    fontSize: 13,
    fontWeight: '500',
  },
  tabTextActive: {
    fontWeight: '700',
  },
  tabUnreadGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  tabCoralDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: MOBILE_PALETTE.token_E07A5F,
  },
  scrollList: {
    flexGrow: 0,
    flexShrink: 1,
  },
  scrollContent: {
    paddingHorizontal: 20,
    paddingBottom: 40,
    gap: 8,
  },
  centerContainer: {
    paddingVertical: 60,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  loadingText: {
    fontSize: 12,
    marginTop: 4,
  },
  emptyTitle: {
    fontSize: 15,
    fontWeight: '600',
    marginTop: 6,
  },
  emptyDesc: {
    fontSize: 12,
    textAlign: 'center',
    paddingHorizontal: 32,
    lineHeight: 18,
  },
  notifCard: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    padding: 10,
    borderRadius: webUserRadius.button,
    gap: 10,
  },
  iconColumn: {
    paddingTop: 2,
  },
  contentColumn: {
    flex: 1,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    marginBottom: 2,
  },
  notifTitle: {
    fontSize: 13,
    fontWeight: '600',
    flex: 1,
  },
  notifTitleUnread: {
    fontWeight: '700',
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  timeText: {
    fontSize: 11,
  },
  coralDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: MOBILE_PALETTE.token_E07A5F,
  },
  notifBody: {
    fontSize: 12,
    lineHeight: 16,
  },
  deleteButton: {
    padding: 4,
  },
  loadMoreButton: {
    marginVertical: 12,
    paddingVertical: 10,
    borderRadius: 12,
    alignItems: 'center',
  },
  loadMoreText: {
    fontSize: 13,
    fontWeight: '600',
  },
});
