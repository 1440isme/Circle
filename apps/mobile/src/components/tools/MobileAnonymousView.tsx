import { MobileLoadingIndicator } from '../common/MobileLoadingIndicator';
import { MobilePill } from '../common/MobilePill';
import React, { useState, useCallback, useEffect, useMemo, useRef } from 'react';
import { useInfiniteQuery, useQueryClient, type InfiniteData } from '@tanstack/react-query';
import { webUserRadius } from '../ui/control-styles';
import {
  View,
  StyleSheet,
  TouchableOpacity,
  FlatList,
  ActivityIndicator,
  Modal,
  Alert,
  Platform,
  RefreshControl,
} from 'react-native';
import { Avatar } from '../ui/Avatar';
import { Text, TextInput } from '../ui/UserTypography';
import * as Haptics from 'expo-haptics';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { MobileUtilityHeader, MobileUtilityFab } from '../common/MobileUtilityHeader';
import { MobileUtilitySheetModal } from '../common/MobileUtilitySheetModal';
import {
  Heart,
  Plus,
  Trash2,
  Smile,
  AlertCircle,
} from 'lucide-react-native';
import {
  getAnonymousPostsApi,
  getAnonymousPostsPageApi,
  createAnonymousPostApi,
  deleteAnonymousPostApi,
  reactAnonymousPostApi,
} from '../../services/circle-tools.service';
import type { AnonymousPostEntity, AnonymousPostPage, AnonymousPostReactionSocketPayload } from '@circle/types';
import { useAuthStore } from '../../stores/auth.store';
import { getSocket } from '../../services/socket';
import { useThemeStore } from '../../stores/theme.store';
import { useLanguageStore } from '../../stores/language.store';
import { FullEmojiPickerModal } from '../ui/FullEmojiPickerModal';
import { MobileReactionListModal } from '../ui/MobileReactionListModal';
import { Emoji } from '../ui/Emoji';
import {
  PROMINENT_QUICK_EMOJIS,
  ANONYMOUS_THEME_IDS,
  updateWordsUnsaidPages,
  toggleWordsUnsaidReactionInPages,
  locales,
  getUiExt,
} from '@circle/shared';

import { MOBILE_PALETTE } from '../../constants/theme';

interface MobileAnonymousViewProps {
  circleId: string;
  onBack?: () => void;
  onRegisterBack?: (handler: (() => boolean) | null) => void;
}

interface MobileThemeColors {
  bg: string;
  border: string;
  text: string;
  tagBg: string;
  tagText: string;
}

const THEME_PRESETS: Record<string, MobileThemeColors> = {
  sunset: {
    bg: MOBILE_PALETTE.token_FEF3C7,
    border: MOBILE_PALETTE.warningBorder,
    text: MOBILE_PALETTE.token_78350F,
    tagBg: MOBILE_PALETTE.warningBorder,
    tagText: MOBILE_PALETTE.token_92400E,
  },
  ocean: {
    bg: MOBILE_PALETTE.token_E0F2FE,
    border: MOBILE_PALETTE.token_BAE6FD,
    text: MOBILE_PALETTE.token_0C4A6E,
    tagBg: MOBILE_PALETTE.token_BAE6FD,
    tagText: MOBILE_PALETTE.token_0369A1,
  },
  lavender: {
    bg: MOBILE_PALETTE.token_F3E8FF,
    border: MOBILE_PALETTE.token_E9D5FF,
    text: MOBILE_PALETTE.token_581C87,
    tagBg: MOBILE_PALETTE.token_E9D5FF,
    tagText: MOBILE_PALETTE.token_7E22CE,
  },
  rose: {
    bg: MOBILE_PALETTE.token_FFE4E6,
    border: MOBILE_PALETTE.token_FECDD3,
    text: MOBILE_PALETTE.token_881337,
    tagBg: MOBILE_PALETTE.token_FECDD3,
    tagText: MOBILE_PALETTE.token_BE123C,
  },
  mint: {
    bg: MOBILE_PALETTE.token_D1FAE5,
    border: MOBILE_PALETTE.token_A7F3D0,
    text: MOBILE_PALETTE.token_064E3B,
    tagBg: MOBILE_PALETTE.token_A7F3D0,
    tagText: MOBILE_PALETTE.token_047857,
  },
};

const THEME_IDS = ANONYMOUS_THEME_IDS;

export const getMobileAnonymousTheme = (id?: string | null): MobileThemeColors => {
  return THEME_PRESETS[id || 'sunset'] || THEME_PRESETS.sunset!;
};

const getMobileTheme = getMobileAnonymousTheme;

const getThemeName = (id: string, t: any, locale: string): string => {
  switch (id) {
    case 'sunset':
      return t.collab?.anonymousThemeSunset || (getUiExt(locale).sunset);
    case 'ocean':
      return t.collab?.anonymousThemeOcean || (getUiExt(locale).ocean);
    case 'lavender':
      return t.collab?.anonymousThemeLavender || (getUiExt(locale).lavender);
    case 'rose':
      return t.collab?.anonymousThemeRose || (getUiExt(locale).rose);
    case 'mint':
      return t.collab?.anonymousThemeMint || (getUiExt(locale).mint);
    default:
      return id;
  }
};

const PostSeparator = () => <View style={separatorStyles.gap} />;
const separatorStyles = StyleSheet.create({ gap: { height: 12 } });

const formatPostDate = (isoString: string) => {
  const d = new Date(isoString);
  const hours = String(d.getHours()).padStart(2, '0');
  const minutes = String(d.getMinutes()).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const year = d.getFullYear();
  return `${hours}:${minutes} ${day}/${month}/${year}`;
};

export const MobileAnonymousView: React.FC<MobileAnonymousViewProps> = ({ circleId, onBack, onRegisterBack }) => {
  const { colors, resolvedTheme } = useThemeStore();
  const isDark = resolvedTheme === 'dark';
  const { t, locale } = useLanguageStore();
  const styles = useMemo(() => createStyles(colors, isDark), [colors, isDark]);

  const [reactorsPostId, setReactorsPostId] = useState<string | null>(null);
  const queryClient = useQueryClient();
  const queryKey = useMemo(() => ['words-unsaid', circleId] as const, [circleId]);
  const {
    data, isLoading, isError, hasNextPage, isFetching, isFetchingNextPage,
    isFetchNextPageError, isRefetching, fetchNextPage, refetch,
  } = useInfiniteQuery({
    queryKey,
    initialPageParam: '',
    queryFn: ({ pageParam }) => getAnonymousPostsPageApi(circleId, pageParam),
    getNextPageParam: (page) => page.nextCursor ?? undefined,
  });
  const posts = useMemo(() => data?.pages.flatMap((page) => page.items) ?? [], [data]);
  const userId = useAuthStore((state) => state.user?.id);
  const pendingReactions = useRef(new Set<string>());

  const updatePost = useCallback((postId: string, changes: Partial<AnonymousPostEntity>) => {
    queryClient.setQueryData<InfiniteData<AnonymousPostPage>>(queryKey, (current) =>
      current && {
        ...current,
        pages: current.pages.map((page) => page.items.some((post) => post.id === postId)
          ? { ...page, items: page.items.map((post) => post.id === postId ? { ...post, ...changes } : post) }
          : page),
      },
    );
  }, [queryClient, queryKey]);

  useEffect(() => {
    let active = true;
    let unsubscribe: (() => void) | undefined;
    const handleReactionUpdated = async (event: AnonymousPostReactionSocketPayload) => {
      if (event.circleId !== circleId || (event.userId === userId && pendingReactions.current.has(event.postId))) return;
      const current = queryClient.getQueryData<InfiniteData<AnonymousPostPage>>(queryKey);
      if (!current?.pages.some((page) => page.items.some((post) => post.id === event.postId))) return;
      try {
        const [updated] = await getAnonymousPostsApi(circleId, event.postId);
        if (active && updated) {
          updatePost(updated.id, updated);
        }
      } catch {
        if (active) void queryClient.invalidateQueries({ queryKey });
      }
    };

    void getSocket().then((socket) => {
      if (!active || !socket) return;
      socket.on('circle:anonymous-post-reaction-updated', handleReactionUpdated);
      unsubscribe = () => socket.off('circle:anonymous-post-reaction-updated', handleReactionUpdated);
    });

    return () => {
      active = false;
      unsubscribe?.();
    };
  }, [circleId, userId, queryClient, queryKey, updatePost]);

  const handleToggleReaction = async (postId: string, emoji: string) => {
    if (pendingReactions.current.has(postId)) return;
    pendingReactions.current.add(postId);
    void Haptics.selectionAsync();

    await queryClient.cancelQueries({ queryKey });
    const previous = queryClient.getQueryData<InfiniteData<AnonymousPostPage>>(queryKey);
    queryClient.setQueryData<InfiniteData<AnonymousPostPage>>(queryKey, (oldData) =>
      toggleWordsUnsaidReactionInPages(oldData, postId, emoji),
    );

    try {
      const { myReactions, reactors } = await reactAnonymousPostApi(circleId, postId, emoji);
      updatePost(postId, { reactions: myReactions, reactors });
    } catch {
      if (previous) {
        queryClient.setQueryData(queryKey, previous);
      } else {
        void queryClient.invalidateQueries({ queryKey });
      }
    } finally {
      pendingReactions.current.delete(postId);
    }
  };

  // Quick reaction popup & Full emoji picker
  const [activeQuickReactionPostId, setActiveQuickReactionPostId] = useState<string | null>(null);
  const [fullEmojiTargetPostId, setFullEmojiTargetPostId] = useState<string | null>(null);

  // Compose modal
  const [isComposeModalOpen, setIsComposeModalOpen] = useState(false);
  const [content, setContent] = useState('');
  const [selectedTheme, setSelectedTheme] = useState('sunset');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const handleCloseCompose = useCallback(() => {
    if (isSubmitting) return;
    setFormError(null);
    setIsComposeModalOpen(false);
  }, [isSubmitting]);

  useEffect(() => {
    if (onRegisterBack) {
      if (isComposeModalOpen) {
        onRegisterBack(() => {
          handleCloseCompose();
          return true;
        });
      } else {
        onRegisterBack(null);
      }
    }
    return () => onRegisterBack?.(null);
  }, [isComposeModalOpen, onRegisterBack, handleCloseCompose]);

  const handleCreatePost = async () => {
    if (isSubmitting) return;
    if (!content.trim()) {
      setFormError(t.collab.anonymousContentRequired || getUiExt(locale).pleaseEnterYourMessage);
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      return;
    }

    setFormError(null);
    setIsSubmitting(true);
    try {
      const created = await createAnonymousPostApi(circleId, {
        content: content.trim(),
        cardTheme: selectedTheme,
      });
      await queryClient.cancelQueries({ queryKey });
      const updated = queryClient.setQueryData<InfiniteData<AnonymousPostPage>>(queryKey, (data) =>
        updateWordsUnsaidPages(data, { created }),
      );
      if (!updated) void queryClient.invalidateQueries({ queryKey });

      setContent('');
      setIsComposeModalOpen(false);
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    } catch (err: any) {
      setFormError(err?.message || t.collab.sendNoteError);
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDeletePost = (postId: string) => {
    Alert.alert(t.collab.anonymousRemoveAction, t.collab.anonymousRemoveConfirm, [
      { text: t.common.cancel, style: 'cancel' },
      {
        text: t.collab.anonymousRemoveAction,
        style: 'destructive',
        onPress: async () => {
          try {
            await deleteAnonymousPostApi(circleId, postId);
            await queryClient.cancelQueries({ queryKey });
            const updated = queryClient.setQueryData<InfiniteData<AnonymousPostPage>>(queryKey, (data) =>
              updateWordsUnsaidPages(data, { removedId: postId }),
            );
            if (!updated) void queryClient.invalidateQueries({ queryKey });
          } catch (err: any) {
            Alert.alert(t.common.error, err.message || t.collab.anonymousRemoveError || (getUiExt(locale).couldNotRemovePost));
          }
        },
      },
    ]);
  };

  const insets = useSafeAreaInsets();
  const topClearance = Math.max(insets.top + 8, 16) + 38 + 14;
  const bottomClearance = Math.max(insets.bottom + 40, 48);

  return (
    <View style={[styles.container, { backgroundColor: colors.canvas }]}>
      <MobileUtilityHeader
        title={t.collab.anonymousTitle}
        onBack={() => onBack?.()}
        top={Math.max(insets.top + 8, 16)}
      />

      {/* Scroll-under Content Layer */}
      <FlatList
        data={isLoading ? [] : posts}
        keyExtractor={(post) => post.id}
        ItemSeparatorComponent={PostSeparator}
        onEndReachedThreshold={0.5}
        onEndReached={() => {
          if (hasNextPage && !isFetching && !isFetchNextPageError) {
            void fetchNextPage({ cancelRefetch: false });
          }
        }}
        contentContainerStyle={[
          styles.content,
          {
            paddingTop: topClearance,
            paddingBottom: bottomClearance,
          },
        ]}
        showsVerticalScrollIndicator={false}
        initialNumToRender={8}
        maxToRenderPerBatch={6}
        windowSize={5}
        removeClippedSubviews={Platform.OS !== 'web'}
        refreshControl={
          <RefreshControl
            refreshing={isRefetching && !isFetchingNextPage}
            onRefresh={() => {
              void refetch();
            }}
            tintColor={colors.primary}
          />
        }
        renderItem={({ item: post }) => {
          const reactors = post.reactors ?? [];
          const myReaction = post.reactions?.find((reaction) => reaction.userReacted);
          const th = getMobileTheme(post.cardTheme);
          return (
            <View
              key={post.id}
              style={[
                styles.postCard,
                { backgroundColor: th.bg, borderColor: th.border },
              ]}
            >
              <View style={styles.cardHeader}>
                <MobilePill size="sm" style={{ backgroundColor: th.tagBg }}>
                  <Text style={[styles.tagText, { color: th.tagText }]}>
                    {formatPostDate(post.postedAt)}
                  </Text>
                </MobilePill>
                <TouchableOpacity
                  activeOpacity={0.7}
                  onPress={() => handleDeletePost(post.id)}
                  hitSlop={12}
                  accessibilityLabel={t.collab.anonymousRemoveTooltip}
                >
                  <Trash2 size={14} color={MOBILE_PALETTE.textMuted} />
                </TouchableOpacity>
              </View>

              <Text style={[styles.cardContent, { color: th.text }]}>
                {post.content}
              </Text>

              <View style={[styles.cardFooter, { borderTopColor: 'rgba(0, 0, 0, 0.08)' }]}>
                <TouchableOpacity
                  activeOpacity={0.7}
                  onPress={() => handleToggleReaction(post.id, myReaction?.emoji || '❤️')}
                  onLongPress={() => setActiveQuickReactionPostId(post.id)}
                  delayLongPress={250}
                  hitSlop={8}
                  style={styles.reactionButton}
                  accessibilityRole="button"
                  accessibilityState={{ selected: Boolean(myReaction) }}
                  accessibilityLabel={myReaction
                    ? t.moments.removeOwnReaction.replace('{emoji}', myReaction.emoji)
                    : t.moments.reactWithHeart}
                  accessibilityActions={[{ name: 'longpress', label: t.emoji.addOtherEmoji }]}
                  onAccessibilityAction={({ nativeEvent }) => {
                    if (nativeEvent.actionName === 'longpress') setActiveQuickReactionPostId(post.id);

        }}
                    >
                      {myReaction
                        ? <Emoji emoji={myReaction.emoji} size={19} />
                        : <Heart size={19} color={colors.subtle} />}
                    </TouchableOpacity>

                    {reactors.length > 0 && (
                      <TouchableOpacity
                        accessibilityRole="button"
                        accessibilityLabel={t.moments.viewReactions}
                        activeOpacity={0.75}
                        onPress={() => setReactorsPostId(post.id)}
                        style={styles.reactorPreview}
                      >
                        {reactors.slice(0, 5).map(({ id, name, avatarUrl, emoji }, index) => (
                          <View key={id} style={[styles.reactorItem, { marginLeft: index ? -8 : 0, zIndex: 6 - index }]}>
                            <Avatar
                              name={name || t.moments.defaultAuthorName}
                              src={avatarUrl}
                              size={24}
                              style={styles.reactorAvatar}
                            />
                            <View style={styles.reactorEmojiBadge}>
                              <Emoji emoji={emoji} size={10} />
                            </View>
                          </View>
                        ))}
                        {reactors.length > 5 && (
                          <View style={[styles.reactorAvatar, styles.reactorMore]}>
                            <Text style={styles.reactorMoreLabel}>+{reactors.length - 5}</Text>
                          </View>
                        )}
                      </TouchableOpacity>
                    )}
                  </View>
                </View>
              );
        }}
        ListFooterComponent={isFetchingNextPage ? (
          <ActivityIndicator accessibilityLabel={t.common.loading} color={colors.primary} style={styles.pageLoader} />
        ) : isFetchNextPageError ? (
          <TouchableOpacity
            accessibilityRole="button"
            onPress={() => void fetchNextPage({ cancelRefetch: false })}
            style={styles.createEmptyBtn}
          >
            <Text style={{ color: colors.text }}>{t.common.retry}</Text>
          </TouchableOpacity>
        ) : undefined}
        ListEmptyComponent={isLoading ? (
          <MobileLoadingIndicator label={t.common.loading} size="large" style={{ marginTop: 40 }} />
        ) : isError ? (
          <TouchableOpacity accessibilityRole="button" onPress={() => void refetch()} style={styles.emptyContainer}>
            <Text style={{ color: colors.text }}>{t.collab.loadNotesError}</Text>
          </TouchableOpacity>
        ) : (
          <View style={[styles.emptyContainer, { backgroundColor: colors.canvas }]}>
            <Heart size={48} color={isDark ? MOBILE_PALETTE.textSecondary : MOBILE_PALETTE.textSubtle} />
            <Text style={[styles.emptyTitle, { color: colors.text }]}>{t.collab.notesEmptyTitle}</Text>
            <Text style={[styles.emptySub, { color: colors.subtle }]}>
              {t.collab.notesEmptyDesc}
            </Text>
            <TouchableOpacity
              style={[styles.createEmptyBtn, { backgroundColor: colors.primary }]}
              onPress={() => setIsComposeModalOpen(true)}
            >
              <Plus size={16} color={MOBILE_PALETTE.white} />
              <Text style={styles.createEmptyText}>{t.collab.createAnonymousNote}</Text>
            </TouchableOpacity>
          </View>
        )}
      />

      {/* Quick Reaction Popup Modal (Telegram/iMessage style) */}
      <Modal
        visible={Boolean(activeQuickReactionPostId)}
        transparent
        animationType="fade"
        onRequestClose={() => setActiveQuickReactionPostId(null)}
      >
        <TouchableOpacity
          style={styles.quickReactionOverlay}
          activeOpacity={1}
          onPress={() => setActiveQuickReactionPostId(null)}
        >
          <View style={styles.quickReactionPill}>
            {PROMINENT_QUICK_EMOJIS.map((em) => (
              <TouchableOpacity
                key={em}
                activeOpacity={0.6}
                onPress={() => {
                  if (activeQuickReactionPostId) {
                    void handleToggleReaction(activeQuickReactionPostId, em);
                    setActiveQuickReactionPostId(null);
                  }
                }}
                style={styles.quickReactionItem}
              >
                <Text style={{ fontSize: 22 }}>{em}</Text>
              </TouchableOpacity>
            ))}
            <TouchableOpacity
              activeOpacity={0.6}
              onPress={() => {
                const targetId = activeQuickReactionPostId;
                setActiveQuickReactionPostId(null);
                setFullEmojiTargetPostId(targetId);
              }}
              style={[styles.quickReactionItem, { paddingHorizontal: 8 }]}
              accessibilityLabel={t.emoji.addOtherEmoji}
            >
              <Smile size={20} color={isDark ? MOBILE_PALETTE.textSubtle : MOBILE_PALETTE.textMuted} />
            </TouchableOpacity>
          </View>
        </TouchableOpacity>
      </Modal>

      {/* Floating Action Button (FAB) */}
      <MobileUtilityFab
        label={t.collab.anonymousComposeSubmit}
        accessibilityLabel={t.collab.createAnonymousNote}
        onPress={() => setIsComposeModalOpen(true)}
      />

      {/* Compose Modal - Apple Settings Grouped Sheet matching MobileCreateEventModal */}
      <MobileUtilitySheetModal
        visible={isComposeModalOpen}
        title={t.collab.anonymousComposeTitle}
        submitLabel={t.common.send}
        onClose={handleCloseCompose}
        onSubmit={handleCreatePost}
        isSubmitting={isSubmitting}
      >
        {/* Error Banner */}
        {formError && (
          <View
            style={[
              styles.errorBanner,
              {
                backgroundColor: isDark ? 'rgba(185, 28, 28, 0.15)' : MOBILE_PALETTE.dangerBorder,
                borderColor: isDark ? 'rgba(185, 28, 28, 0.3)' : MOBILE_PALETTE.token_FCA5A5,
              },
            ]}
          >
            <AlertCircle size={15} color={colors.danger} />
            <Text style={[styles.errorBannerText, { color: colors.danger }]}>{formError}</Text>
          </View>
        )}

        {/* Group 1: Theme Picker (Apple Settings grouped card) */}
        <View style={[styles.appleGroupCard, isDark && { backgroundColor: colors.surface }]}>
          <View style={styles.appleMetaRow}>
            <Text style={[styles.appleRowLabel, isDark && { color: colors.text }]}>
              {t.collab.anonymousThemeLabel}
            </Text>
          </View>
          <View style={[styles.hairlineDivider, isDark && { backgroundColor: colors.hairline }]} />
          <View style={styles.themesContainer}>
            <View style={styles.themesRow}>
              {THEME_IDS.map((id) => {
                const th = getMobileTheme(id);
                const isSelected = selectedTheme === id;
                return (
                  <TouchableOpacity
                    key={id}
                    activeOpacity={0.75}
                    disabled={isSubmitting}
                    style={[
                      styles.themeBtn,
                      { backgroundColor: th.bg, borderColor: th.border },
                      isSelected && {
                        borderWidth: 2,
                        borderColor: colors.primary,
                      },
                    ]}
                    onPress={() => {
                      void Haptics.selectionAsync();
                      setSelectedTheme(id);
                    }}
                  >
                    <Text style={[styles.themeBtnText, { color: th.text }]} numberOfLines={1}>
                      {getThemeName(id, t, locale)}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          </View>
        </View>

        {/* Group 2: Content Input (Apple Settings style matching MobileCreateEventModal) */}
        <View style={[styles.appleGroupCard, isDark && { backgroundColor: colors.surface }]}>
          <View style={styles.appleNotesRow}>
            <TextInput
              style={[styles.appleNotesInput, isDark && { color: colors.text }]}
              placeholder={t.collab.anonymousContentExample}
              placeholderTextColor={MOBILE_PALETTE.textIosMuted}
              multiline
              numberOfLines={5}
              maxLength={1000}
              value={content}
              onChangeText={(text) => {
                setContent(text);
                if (formError) setFormError(null);
              }}
              editable={!isSubmitting}
            />
          </View>
          <View style={[styles.hairlineDivider, isDark && { backgroundColor: colors.hairline }]} />
          <View style={styles.appleMetaRow}>
            <Text style={[styles.appleMetaLabel, { color: colors.subtle }]}>
              {t.collab.anonymousContentLabel}
            </Text>
            <Text style={[styles.charCount, { color: colors.subtle }]}>
              {t.collab.anonymousCharCount.replace('{count}', String(content.length))}
            </Text>
          </View>
        </View>
      </MobileUtilitySheetModal>

      {/* Full Emoji Picker Modal */}
      <MobileReactionListModal
        visible={reactorsPostId !== null}
        onClose={() => setReactorsPostId(null)}
        title={t.moments.reactionsHeader}
        reactions={posts.find((post) => post.id === reactorsPostId)?.reactors}
        colors={colors}
        t={t}
        isDark={isDark}
      />
      <FullEmojiPickerModal
        visible={Boolean(fullEmojiTargetPostId)}
        onClose={() => setFullEmojiTargetPostId(null)}
        onSelectEmoji={(emoji) => {
          if (fullEmojiTargetPostId) {
            void handleToggleReaction(fullEmojiTargetPostId, emoji);
            setFullEmojiTargetPostId(null);
          }
        }}
        title={t.emoji.title}
      />
    </View>
  );
};

const createStyles = (colors: any, isDark: boolean) => StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.canvas,
  },
  content: {
    paddingHorizontal: 16,
  },
  postCard: {
    borderRadius: webUserRadius.surface,
    borderWidth: 1,
    padding: 14,
    overflow: 'hidden',
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  tagText: {
    fontSize: 10,
    fontWeight: '700',
  },
  cardContent: {
    fontSize: 13,
    lineHeight: 20,
    fontWeight: '500',
    flexShrink: 1,
  },
  cardFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 12,
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: 'rgba(0,0,0,0.05)',
  },
  emptyContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 32,
    marginTop: 40,
  },
  emptyTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: colors.text,
    marginTop: 12,
  },
  emptySub: {
    fontSize: 12,
    color: colors.subtle,
    textAlign: 'center',
    marginTop: 4,
    lineHeight: 18,
  },
  createEmptyBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: colors.primary,
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 10,
    marginTop: 16,
  },
  createEmptyText: {
    color: MOBILE_PALETTE.white,
    fontSize: 13,
    fontWeight: '600',
  },
  errorBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 14,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 12,
    borderWidth: 1,
  },
  errorBannerText: {
    fontSize: 12,
    fontWeight: '600',
    flex: 1,
  },
  appleGroupCard: {
    backgroundColor: MOBILE_PALETTE.white,
    borderRadius: 12,
    marginBottom: 16,
    overflow: 'hidden',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.04,
    shadowRadius: 3,
    elevation: 1,
  },
  hairlineDivider: {
    height: StyleSheet.hairlineWidth,
    backgroundColor: MOBILE_PALETTE.borderIos,
    marginLeft: 16,
  },
  appleRowLabel: {
    fontSize: 15,
    fontWeight: '500',
    color: MOBILE_PALETTE.black,
  },
  appleMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 11,
  },
  appleMetaLabel: {
    fontSize: 12,
    fontWeight: '500',
  },
  appleNotesRow: {
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  appleNotesInput: {
    fontSize: 15,
    lineHeight: 22,
    color: MOBILE_PALETTE.black,
    minHeight: 132,
    textAlignVertical: 'top',
  },
  themesContainer: {
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  themesRow: {
    flexDirection: 'row',
    gap: 6,
  },
  themeBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 3,
    paddingVertical: 9,
    paddingHorizontal: 4,
    borderRadius: 9,
    borderWidth: 1,
  },
  themeBtnText: {
    fontSize: 10,
    fontWeight: '700',
  },
  charCount: {
    fontSize: 11,
    fontWeight: '500',
  },

  reactionButton: {
    padding: 4,
  },
  pageLoader: {
    paddingVertical: 16,
  },
  reactorPreview: {
    flexDirection: 'row',
    alignItems: 'center',
    flexShrink: 0,
    paddingVertical: 4,
    paddingRight: 4,
  },
  reactorItem: {
    position: 'relative',
    flexShrink: 0,
  },
  reactorAvatar: {
    width: 24,
    height: 24,
    borderRadius: 12,
    borderWidth: 1.5,
    borderColor: colors.surface,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
    flexShrink: 0,
  },
  reactorMore: {
    marginLeft: -8,
    backgroundColor: colors.canvas,
  },
  reactorMoreLabel: {
    color: colors.text,
    fontSize: 9,
    fontWeight: '700',
  },
  reactorEmojiBadge: {
    position: 'absolute',
    right: -3,
    bottom: -3,
    width: 14,
    height: 14,
    borderRadius: 7,
    borderWidth: 1,
    borderColor: colors.hairline,
    backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  quickReactionOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.35)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  quickReactionPill: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: isDark ? MOBILE_PALETTE.textHeading : MOBILE_PALETTE.white,
    paddingHorizontal: 8,
    paddingVertical: 6,
    borderRadius: 24,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.2,
    shadowRadius: 10,
    elevation: 6,
    gap: 4,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: isDark ? 'rgba(255, 255, 255, 0.15)' : 'rgba(0, 0, 0, 0.1)',
  },
  quickReactionItem: {
    paddingHorizontal: 6,
    paddingVertical: 4,
    borderRadius: 16,
  },
});
