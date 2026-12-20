import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  Alert,
  FlatList,
  Modal,
  Platform,
  Pressable,
  RefreshControl,
  View,
  TouchableOpacity,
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
import { InfiniteData, useQueryClient } from '@tanstack/react-query';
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
import { BlurView } from 'expo-blur';
import { getGlassTheme } from '../../constants/glass-theme';
import { MobileUtilityHeader, MobileUtilityIconButton } from '../common/MobileUtilityHeader';
import { useCircleStore } from '../../stores/circle.store';
import {
  CIRCLE_KEYS,
  NOTIFICATION_KEYS,
  NotificationPage,
  useNotificationsInfiniteQuery,
} from '../../hooks/use-circle-queries';
import { mobileApiRequest } from '../../services/api';
import {
  markNotificationAsReadApi,
  markAllNotificationsAsReadApi,
  deleteNotificationApi,
} from '../../services/notifications.service';
import { getMobileSocket } from '../../services/socket';

import { ColorTheme, MOBILE_PALETTE } from '../../constants/theme';

interface MobileNotificationCenterModalProps {
  visible: boolean;
  onClose: () => void;
  unreadCount: number;
  onUnreadCountChange: (count: number) => void;
  presentation?: 'modal' | 'screen';
}

function renderNotifIcon(type: string, colors: ColorTheme) {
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
}

const NotificationRow = React.memo(function NotificationRow({
  item,
  isJoining,
  onPress,
  onJoinInvite,
  onDelete,
  formatRelativeTime,
}: {
  item: NotificationEntity;
  isJoining: boolean;
  onPress: (item: NotificationEntity) => void;
  onJoinInvite: (item: NotificationEntity) => void;
  onDelete: (item: NotificationEntity) => void;
  formatRelativeTime: (dateStr: string) => string;
}) {
  const { colors, resolvedTheme } = useThemeStore();
  const isDark = resolvedTheme === 'dark';
  const glassTheme = getGlassTheme(isDark);
  const locale = useLanguageStore((s) => s.locale);
  const rootT = useLanguageStore((s) => s.t);

  const hasLocalizedMeta = Boolean(
    item.metadata?.circleId ||
      item.metadata?.accountStatus ||
      item.metadata?.supportEvent ||
      item.metadata?.moderationEvent,
  );
  const localized = hasLocalizedMeta && item.metadata
    ? getNotificationText(item.type, item.metadata, locale)
    : null;
  const titleText = localized?.title ?? item.title;
  const bodyText = localized?.content ?? item.content;

  return (
    <TouchableOpacity
      onPress={() => onPress(item)}
      style={[
        styles.notifCard,
        {
          backgroundColor: item.isRead ? 'transparent' : colors.wash,
        },
      ]}
      activeOpacity={0.7}
    >
      {/* Bare Icon Container */}
      <View style={styles.iconColumn}>{renderNotifIcon(item.type, colors)}</View>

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
            {titleText}
          </Text>
          <View style={styles.metaRow}>
            <Text style={[styles.timeText, { color: colors.subtle }]}>
              {formatRelativeTime(item.createdAt)}
            </Text>
            {!item.isRead && <View style={[styles.coralDot, { backgroundColor: colors.coral }]} />}
          </View>
        </View>

        <Text style={[styles.notifBody, { color: colors.subtle }]} numberOfLines={2}>
          {bodyText}
        </Text>

        {item.type === NotificationType.CIRCLE_INVITE &&
        (item.metadata?.inviteCode || item.metadata?.recipientBoundInvite === true) ? (
          <View style={{ marginTop: 8, flexDirection: 'row', alignItems: 'center' }}>
            <TouchableOpacity
              activeOpacity={0.8}
              onPress={() => onJoinInvite(item)}
              disabled={isJoining}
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
              {isJoining && <ActivityIndicator size="small" color={colors.onPrimary} />}
              <Text style={{ fontSize: 12, fontWeight: '700', color: colors.onPrimary }}>
                {rootT.circle.joinCircleBtn}
              </Text>
            </TouchableOpacity>
          </View>
        ) : null}
      </View>

      {/* Delete Action Button */}
      <TouchableOpacity
        onPress={() => onDelete(item)}
        style={styles.deleteButton}
        hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
      >
        <Trash2 size={15} color={colors.subtle} />
      </TouchableOpacity>
    </TouchableOpacity>
  );
});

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
  const rootT = useLanguageStore((s) => s.t);
  const t = rootT.notificationsCenter;
  const { colors, resolvedTheme } = useThemeStore();
  const isDark = resolvedTheme === 'dark';
  const glassTheme = getGlassTheme(isDark);

  const [filter, setFilter] = useState<'all' | 'unread'>('all');
  const unreadOnly = filter === 'unread';

  // J5 — React Query backed infinite notification feed (reuses cache instead of refetching from scratch on every open)
  const {
    data,
    isLoading,
    isError: loadFailed,
    hasNextPage,
    isFetchingNextPage,
    isRefetching,
    fetchNextPage,
    refetch,
  } = useNotificationsInfiniteQuery(unreadOnly, visible);

  const notifications = useMemo<NotificationEntity[]>(() => {
    if (!data?.pages) return [];
    const seen = new Set<string>();
    const merged: NotificationEntity[] = [];
    for (const page of data.pages) {
      for (const item of page.items) {
        if (!seen.has(item.id)) {
          seen.add(item.id);
          merged.push(item);
        }
      }
    }
    return merged;
  }, [data]);

  const updateCachedNotificationLists = useCallback(
    (updater: (items: NotificationEntity[], listUnreadOnly: boolean) => NotificationEntity[]) => {
      for (const listUnreadOnly of [false, true]) {
        queryClient.setQueryData<InfiniteData<NotificationPage>>(
          NOTIFICATION_KEYS.list(listUnreadOnly),
          (old) => {
            if (!old) return old;
            return {
              ...old,
              pages: old.pages.map((page) => ({
                ...page,
                items: updater(page.items, listUnreadOnly),
              })),
            };
          },
        );
      }
    },
    [queryClient],
  );

  // Realtime Socket listener updates React Query cache directly
  useEffect(() => {
    let isMounted = true;
    let detach: (() => void) | undefined;

    void getMobileSocket().then((socket) => {
      if (!isMounted || !socket) return;

      const handleNewNotif = (payload: {
        notification: NotificationEntity;
        unreadCount: number;
      }) => {
        if (!isMounted) return;
        onUnreadCountChange(payload.unreadCount);
        queryClient.setQueryData<number>(NOTIFICATION_KEYS.unreadCount(), payload.unreadCount);

        for (const listUnreadOnly of [false, true]) {
          if (listUnreadOnly && payload.notification.isRead) continue;
          queryClient.setQueryData<InfiniteData<NotificationPage>>(
            NOTIFICATION_KEYS.list(listUnreadOnly),
            (old) => {
              if (!old || old.pages.length === 0) return old;
              const alreadyExists = old.pages.some((p) =>
                p.items.some((n) => n.id === payload.notification.id),
              );
              if (alreadyExists) return old;
              const nextPages = [...old.pages];
              nextPages[0] = {
                ...nextPages[0],
                items: [payload.notification, ...nextPages[0].items],
              };
              return { ...old, pages: nextPages };
            },
          );
        }
      };

      const handleCount = (payload: { unreadCount: number }) => {
        if (!isMounted) return;
        onUnreadCountChange(payload.unreadCount);
        queryClient.setQueryData<number>(NOTIFICATION_KEYS.unreadCount(), payload.unreadCount);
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
  }, [onUnreadCountChange, queryClient]);

  // Mark single read
  const handleMarkAsRead = useCallback(
    async (item: NotificationEntity) => {
      if (item.isRead) return;
      updateCachedNotificationLists((items, listUnreadOnly) =>
        listUnreadOnly
          ? items.filter((n) => n.id !== item.id)
          : items.map((n) => (n.id === item.id ? { ...n, isRead: true } : n)),
      );
      const nextCount = Math.max(0, unreadCount - 1);
      onUnreadCountChange(nextCount);
      queryClient.setQueryData<number>(NOTIFICATION_KEYS.unreadCount(), nextCount);

      try {
        await markNotificationAsReadApi(item.id);
      } catch (err) {
        console.error('Error marking as read:', err);
      }
    },
    [onUnreadCountChange, queryClient, unreadCount, updateCachedNotificationLists],
  );

  // Mark all read
  const handleMarkAllAsRead = useCallback(async () => {
    if (unreadCount === 0) return;
    updateCachedNotificationLists((items, listUnreadOnly) =>
      listUnreadOnly ? [] : items.map((n) => ({ ...n, isRead: true })),
    );
    onUnreadCountChange(0);
    queryClient.setQueryData<number>(NOTIFICATION_KEYS.unreadCount(), 0);

    try {
      await markAllNotificationsAsReadApi();
    } catch (err) {
      console.error('Error marking all as read:', err);
    }
  }, [onUnreadCountChange, queryClient, unreadCount, updateCachedNotificationLists]);

  // Delete notification
  const handleDelete = useCallback(
    async (item: NotificationEntity) => {
      updateCachedNotificationLists((items) => items.filter((n) => n.id !== item.id));
      if (!item.isRead) {
        const nextCount = Math.max(0, unreadCount - 1);
        onUnreadCountChange(nextCount);
        queryClient.setQueryData<number>(NOTIFICATION_KEYS.unreadCount(), nextCount);
      }

      try {
        await deleteNotificationApi(item.id);
      } catch (err) {
        console.error('Error deleting notification:', err);
      }
    },
    [onUnreadCountChange, queryClient, unreadCount, updateCachedNotificationLists],
  );

  const handleJoinFromInvite = useCallback(
    async (item: NotificationEntity) => {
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
    },
    [handleMarkAsRead, isJoiningInvite, onClose, queryClient, router, setActiveCircle, t.acceptInviteError],
  );

  // Tap handler: read and navigate
  const handleItemPress = useCallback(
    (item: NotificationEntity) => {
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
    },
    [handleJoinFromInvite, handleMarkAsRead, onClose, router],
  );

  const formatRelativeTime = useCallback(
    (dateStr: string) => {
      const diff = Date.now() - new Date(dateStr).getTime();
      const minutes = Math.floor(diff / 60000);
      if (minutes < 1) return t.justNow;
      if (minutes < 60) return t.minutesAgo.replace('{count}', String(minutes));
      const hours = Math.floor(minutes / 60);
      if (hours < 24) return t.hoursAgo.replace('{count}', String(hours));
      const days = Math.floor(hours / 24);
      return t.daysAgo.replace('{count}', String(days));
    },
    [t],
  );

  const renderItem = useCallback(
    ({ item }: { item: NotificationEntity }) => (
      <NotificationRow
        item={item}
        isJoining={isJoiningInvite === item.id}
        onPress={handleItemPress}
        onJoinInvite={handleJoinFromInvite}
        onDelete={handleDelete}
        formatRelativeTime={formatRelativeTime}
      />
    ),
    [formatRelativeTime, handleDelete, handleItemPress, handleJoinFromInvite, isJoiningInvite],
  );

  const keyExtractor = useCallback((item: NotificationEntity) => item.id, []);

  const renderEmpty = useCallback(() => {
    if (isLoading) {
      return (
        <View style={styles.centerContainer}>
          <ActivityIndicator size="small" color={colors.primary} />
          <Text style={[styles.loadingText, { color: colors.subtle }]}>{t.loading}</Text>
        </View>
      );
    }
    if (loadFailed) {
      return (
        <View style={styles.centerContainer}>
          <Text style={[styles.emptyTitle, { color: colors.text }]}>{t.errorLoading}</Text>
          <TouchableOpacity onPress={() => void refetch()} accessibilityRole="button">
            <Text style={{ color: colors.primary }}>{t.retry}</Text>
          </TouchableOpacity>
        </View>
      );
    }
    return (
      <View style={styles.centerContainer}>
        <CheckCircle2 size={32} color={colors.primary} opacity={0.8} />
        <Text style={[styles.emptyTitle, { color: colors.text }]}>
          {filter === 'unread' ? t.emptyUnreadTitle : t.emptyAllTitle}
        </Text>
        <Text style={[styles.emptyDesc, { color: colors.subtle }]}>
          {filter === 'unread' ? t.emptyUnreadDesc : t.emptyAllDesc}
        </Text>
      </View>
    );
  }, [colors, filter, isLoading, loadFailed, refetch, t]);

  const renderFooter = useCallback(() => {
    if (!hasNextPage) return null;
    return (
      <TouchableOpacity
        onPress={() => void fetchNextPage()}
        disabled={isFetchingNextPage}
        style={[styles.loadMoreButton, { backgroundColor: colors.wash }]}
      >
        {isFetchingNextPage ? (
          <ActivityIndicator size="small" color={colors.primary} />
        ) : (
          <Text style={[styles.loadMoreText, { color: colors.primary }]}>{t.loadMore}</Text>
        )}
      </TouchableOpacity>
    );
  }, [colors.primary, colors.wash, fetchNextPage, hasNextPage, isFetchingNextPage, t.loadMore]);

  const isScreen = presentation === 'screen';
  const topHeaderTop = Math.max(insets.top + 8, 12);
  const filterTabs = (
    <View
      style={[
        styles.segmentedBar,
        isScreen
          ? {
              backgroundColor: glassTheme.colors.glassBg,
              borderColor: glassTheme.colors.glassBorder,
              overflow: 'hidden',
              shadowColor: '#000',
              shadowOffset: { width: 0, height: 4 },
              shadowOpacity: isDark ? 0.3 : 0.1,
              shadowRadius: 10,
              elevation: 5,
            }
          : {
              backgroundColor: colors.surface,
              borderColor: colors.hairline,
            },
      ]}
    >
      {isScreen && (
        <BlurView
          intensity={glassTheme.blur.intensity}
          tint={glassTheme.blur.tint}
          style={StyleSheet.absoluteFill}
        />
      )}
      <TouchableOpacity
        onPress={() => setFilter('all')}
        accessibilityRole="button"
        accessibilityState={{ selected: filter === 'all' }}
        style={[
          styles.segmentBtn,
          isScreen && styles.segmentBtnCompact,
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
          isScreen && styles.segmentBtnCompact,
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
  );

  const listEl = (
    <FlatList
      data={notifications}
      keyExtractor={keyExtractor}
      renderItem={renderItem}
      extraData={isJoiningInvite}
      style={isScreen ? styles.screenScrollList : styles.scrollList}
      contentContainerStyle={[
        styles.scrollContent,
        isScreen && {
          paddingTop: topHeaderTop + 56,
          paddingBottom: Math.max(insets.bottom + 24, 32),
          paddingHorizontal: 14,
        },
      ]}
      ItemSeparatorComponent={() => <View style={styles.separator} />}
      ListEmptyComponent={renderEmpty}
      ListFooterComponent={renderFooter}
      onEndReachedThreshold={0.4}
      onEndReached={() => {
        if (hasNextPage && !isFetchingNextPage) {
          void fetchNextPage();
        }
      }}
      showsVerticalScrollIndicator={false}
      initialNumToRender={10}
      maxToRenderPerBatch={8}
      windowSize={5}
      removeClippedSubviews={Platform.OS !== 'web'}
      refreshControl={
        <RefreshControl
          refreshing={isRefetching && !isFetchingNextPage}
          onRefresh={() => {
            void refetch();
          }}
          tintColor={colors.primary}
          progressViewOffset={isScreen ? topHeaderTop + 56 : 0}
        />
      }
    />
  );

  if (isScreen) {
    return (
      <View style={[StyleSheet.absoluteFill, { backgroundColor: colors.canvas }]}>
        {listEl}

        {/* Top Floating Glass Header pushed to safe-area top */}
        <MobileUtilityHeader
          title={t.title}
          onBack={onClose}
          top={topHeaderTop}
          titleAccessory={
            unreadCount > 0 ? (
              <View style={[styles.unreadBadge, { backgroundColor: colors.coral }]}>
                <Text style={styles.unreadBadgeText}>
                  {unreadCount > 99 ? '99+' : unreadCount}
                </Text>
              </View>
            ) : undefined
          }
        >
          <View style={styles.screenHeaderRight}>
            {filterTabs}
            {unreadCount > 0 ? (
              <MobileUtilityIconButton
                accessibilityLabel={t.markAllAsRead}
                onPress={handleMarkAllAsRead}
              >
                <CheckCheck size={16} color={colors.primary} />
              </MobileUtilityIconButton>
            ) : null}
          </View>
        </MobileUtilityHeader>
      </View>
    );
  }

  const content = (
    <View
      style={[
        styles.modalOverlay,
        { paddingTop: insets.top + 58, paddingBottom: insets.bottom + 12 },
      ]}
    >
      <Pressable accessible={false} style={StyleSheet.absoluteFill} onPress={onClose} />
      <View
        accessibilityViewIsModal
        style={[
          styles.container,
          {
            backgroundColor: colors.sheetBg,
            borderColor: colors.hairline,
          },
        ]}
      >
        <View style={styles.headerRow}>
          <View style={styles.headerTitleGroup}>
            <Text style={[styles.headerTitle, { color: colors.text }]}>{t.title}</Text>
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

        <View style={styles.segmentedWrapper}>{filterTabs}</View>

        {listEl}
      </View>
    </View>
  );

  return (
    <Modal visible={visible} animationType="fade" transparent onRequestClose={onClose}>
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
  screenHeaderRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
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
  segmentBtnCompact: {
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  segmentLabel: {
    fontSize: 12,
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
  },
  separator: {
    height: 8,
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
