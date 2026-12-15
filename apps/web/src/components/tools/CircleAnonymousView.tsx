'use client';

import { LoadingIndicator } from '../ui/LoadingIndicator';
import { Pill } from '../ui/Pill';
import { Avatar } from '../ui/Avatar';
import React, { useState, useCallback, useEffect, useMemo, useRef } from 'react';
import {
  Heart,
  Plus,
  Trash2,
  X,
  Send,
  Loader2,
  Quote,
  Sparkles,
  Smile,
  AlertCircle,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useLanguageStore } from '../../stores/language.store';
import { useQueryClient, type InfiniteData } from '@tanstack/react-query';
import type { AnonymousPostEntity, AnonymousPostPage, AnonymousPostReactionSocketPayload } from '@circle/types';
import { apiRequest } from '../../lib/api';
import { getSocket } from '../../lib/socket';
import { Emoji } from '../ui/Emoji';
import { FullEmojiPickerModal } from '../ui/FullEmojiPickerModal';
import { ReactionListModal } from '../ui/ReactionListModal';
import { ConfirmModal } from '../ui/ConfirmModal';
import { PROMINENT_QUICK_EMOJIS, ANONYMOUS_THEME_IDS, type AnonymousThemeId } from '@circle/shared';
import {
  useAnonymousPostsQuery,
  useCreateAnonymousPostMutation,
  useDeleteAnonymousPostMutation,
  useReactAnonymousPostMutation,
  TOOLS_KEYS,
} from '../../hooks/use-circle-tools';

interface CircleAnonymousViewProps {
  circleId: string;
}

interface ThemeConfig {
  id: AnonymousThemeId;
  bgGradient: string;
  textColor: string;
  tagColor: string;
}

const THEME_STYLE_MAP: Record<AnonymousThemeId, Omit<ThemeConfig, 'id'>> = {
  sunset: {
    bgGradient: 'bg-amber-100 border-amber-200 shadow-xs',
    textColor: 'text-amber-900',
    tagColor: 'bg-amber-200 text-amber-800',
  },
  ocean: {
    bgGradient: 'bg-sky-100 border-sky-200 shadow-xs',
    textColor: 'text-sky-900',
    tagColor: 'bg-sky-200 text-sky-700',
  },
  lavender: {
    bgGradient: 'bg-purple-100 border-purple-200 shadow-xs',
    textColor: 'text-purple-900',
    tagColor: 'bg-purple-200 text-purple-700',
  },
  rose: {
    bgGradient: 'bg-rose-100 border-rose-200 shadow-xs',
    textColor: 'text-rose-900',
    tagColor: 'bg-rose-200 text-rose-700',
  },
  mint: {
    bgGradient: 'bg-emerald-100 border-emerald-200 shadow-xs',
    textColor: 'text-emerald-900',
    tagColor: 'bg-emerald-200 text-emerald-700',
  },
};

const THEMES: ThemeConfig[] = ANONYMOUS_THEME_IDS.map((id) => ({
  id,
  ...THEME_STYLE_MAP[id],
}));

const getThemeName = (id: string, t: any) => {
  switch (id) {
    case 'sunset':
      return t.collab?.anonymousThemeSunset || 'Hoàng hôn';
    case 'ocean':
      return t.collab?.anonymousThemeOcean || 'Đại dương';
    case 'lavender':
      return t.collab?.anonymousThemeLavender || 'Oải hương';
    case 'rose':
      return t.collab?.anonymousThemeRose || 'Hoa hồng';
    case 'mint':
      return t.collab?.anonymousThemeMint || 'Bạc hà';
    default:
      return id;
  }
};

const formatPostDate = (isoString: string) => {
  const d = new Date(isoString);
  const hours = String(d.getHours()).padStart(2, '0');
  const minutes = String(d.getMinutes()).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const year = d.getFullYear();
  return `${hours}:${minutes} ${day}/${month}/${year}`;
};

// Estimate card height for dynamic shortest-column waterfall balancing
const estimateCardHeight = (content: string) => {
  // Base chrome: card padding, timestamp tag, and footer ~ 90px
  const baseHeight = 90;
  // Estimated ~42 chars per line in a 3-column layout ~ 20px per line
  const lines = Math.max(1, Math.ceil(content.length / 42));
  const textHeight = lines * 20;
  return baseHeight + textHeight;
};

function useColumnCount(): number {
  const [columns, setColumns] = useState(3);

  useEffect(() => {
    const updateColumns = () => {
      const width = window.innerWidth;
      if (width < 640) {
        setColumns(1);
      } else if (width < 1024) {
        setColumns(2);
      } else if (width < 1440) {
        setColumns(3);
      } else {
        setColumns(4);
      }
    };

    updateColumns();
    window.addEventListener('resize', updateColumns);
    return () => window.removeEventListener('resize', updateColumns);
  }, []);

  return columns;
}

export const CircleAnonymousView: React.FC<CircleAnonymousViewProps> = ({ circleId }) => {
  const { user } = useAuth();
  const { t } = useLanguageStore();

  const [isComposeModalOpen, setIsComposeModalOpen] = useState(false);
  const [content, setContent] = useState('');
  const [selectedTheme, setSelectedTheme] = useState<AnonymousThemeId>('sunset');
  const [formError, setFormError] = useState<string | null>(null);
  const [fullEmojiTargetPostId, setFullEmojiTargetPostId] = useState<string | null>(null);
  const [deletePostId, setDeletePostId] = useState<string | null>(null);
  const [reactorsPostId, setReactorsPostId] = useState<string | null>(null);

  const {
    data, isLoading, isError, hasNextPage, isFetching, isFetchingNextPage,
    isFetchNextPageError, fetchNextPage, refetch,
  } = useAnonymousPostsQuery(circleId);
  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const loadMoreRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const target = loadMoreRef.current;
    const root = scrollContainerRef.current;
    if (!target || !root || !hasNextPage || isFetching || isFetchNextPageError) return;

    const observer = new IntersectionObserver(([entry]) => {
      if (entry?.isIntersecting) void fetchNextPage({ cancelRefetch: false });
    }, { root, rootMargin: '0px 0px 240px 0px' });

    observer.observe(target);
    return () => observer.disconnect();
  }, [fetchNextPage, hasNextPage, isFetching, isFetchNextPageError]);

  const posts = useMemo(
    () => data?.pages.flatMap((page) => page?.items ?? []).filter(Boolean) ?? [],
    [data],
  );
  const createMutation = useCreateAnonymousPostMutation(circleId);
  const deleteMutation = useDeleteAnonymousPostMutation(circleId);
  const reactMutation = useReactAnonymousPostMutation(circleId);
  const queryClient = useQueryClient();
  const pendingReactions = useRef(new Set<string>());
  const queryKey = useMemo(() => TOOLS_KEYS.anonymous(circleId), [circleId]);

  const updatePost = useCallback((postId: string, changes: Partial<AnonymousPostEntity>) => {
    queryClient.setQueryData<InfiniteData<AnonymousPostPage>>(queryKey, (current) =>
      current && {
        ...current,
        pages: current.pages.map((page) => (page?.items ?? []).some((post) => post.id === postId)
          ? { ...page, items: (page?.items ?? []).map((post) => post.id === postId ? { ...post, ...changes } : post) }
          : page),
      },
    );
  }, [queryClient, queryKey]);

  const columnCount = useColumnCount();

  // Shortest-Column Waterfall: Distribute posts newest-first into the column with lowest accumulated height
  const columnsData = useMemo(() => {
    if (!posts || posts.length === 0) return [];

    const cols: { posts: typeof posts; height: number }[] = Array.from(
      { length: columnCount },
      () => ({ posts: [], height: 0 })
    );

    posts.forEach((post) => {
      const estHeight = estimateCardHeight(post.content);

      // Find the currently shortest column
      let shortestIdx = 0;
      let minHeight = cols[0]!.height;

      for (let i = 1; i < columnCount; i++) {
        if (cols[i]!.height < minHeight) {
          minHeight = cols[i]!.height;
          shortestIdx = i;
        }
      }

      cols[shortestIdx]!.posts.push(post);
      cols[shortestIdx]!.height += estHeight;
    });

    return cols.map((c) => c.posts);
  }, [posts, columnCount]);

  // Realtime Socket.IO sync for reactions
  useEffect(() => {
    const socket = getSocket();
    if (!socket) return;

    const handleReaction = async ({ circleId: eventCircleId, postId, userId }: AnonymousPostReactionSocketPayload) => {
      if (eventCircleId !== circleId || (userId === user?.id && pendingReactions.current.has(postId))) return;
      const current = queryClient.getQueryData<InfiniteData<AnonymousPostPage>>(queryKey);
      if (!current?.pages.some((page) => page.items.some((post) => post.id === postId))) return;
      try {
        const { data: [updated] } = await apiRequest<AnonymousPostEntity[]>(
          `/circles/${circleId}/anonymous-posts?postId=${encodeURIComponent(postId)}`,
        );
        if (updated) {
          updatePost(postId, updated);
        }
      } catch {
        void queryClient.invalidateQueries({ queryKey: TOOLS_KEYS.anonymous(circleId) });
      }
    };

    socket.on('circle:anonymous-post-reaction-updated', handleReaction);
    return () => {
      socket.off('circle:anonymous-post-reaction-updated', handleReaction);
    };
  }, [circleId, queryClient, queryKey, updatePost, user?.id]);

  const handleCreatePost = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!content.trim()) {
      setFormError(t.collab.anonymousContentRequired);
      return;
    }

    setFormError(null);
    try {
      await createMutation.mutateAsync({
        content: content.trim(),
        cardTheme: selectedTheme,
      });

      setContent('');
      setIsComposeModalOpen(false);
    } catch (err: any) {
      setFormError(err?.message || t.collab.sendNoteError);
    }
  };

  const handleToggleReaction = async (postId: string, emoji: string) => {
    if (pendingReactions.current.has(postId)) return;
    pendingReactions.current.add(postId);
    try {
      const { myReactions, reactors } = await reactMutation.mutateAsync({ postId, emoji });
      updatePost(postId, { reactions: myReactions, reactors });
    } catch {
      void queryClient.invalidateQueries({ queryKey: TOOLS_KEYS.anonymous(circleId) });
    } finally {
      pendingReactions.current.delete(postId);
    }
  };

  return (
    <div className="relative flex-1 flex flex-col h-full bg-circle-canvas dark:bg-circle-dark-surface overflow-hidden transition-colors">
      {/* Floating Pill Controls Bar (Full gần sát lề, cân đối với nội dung) */}
      <div className="pointer-events-none absolute top-14 lg:top-4 left-0 right-0 z-20 flex flex-col items-center gap-2 px-4 sm:px-6 lg:px-8">
        <div className="max-w-6xl mx-auto w-full flex items-center justify-between gap-3">
          <div className="pointer-events-auto flex items-center gap-2">
            {posts.length > 0 && !hasNextPage && (
              <Pill>
                <Heart className="h-3.5 w-3.5 text-circle-danger shrink-0" />
                <span>{t.collab.anonymousCountLabel.replace('{count}', String(posts.length))}</span>
              </Pill>
            )}
          </div>

          <Pill variant="primary" className="pointer-events-auto" onClick={() => setIsComposeModalOpen(true)}>
            <Plus className="h-4 w-4 stroke-[2.5]" />
            <span>{t.collab.createAnonymousNote}</span>
          </Pill>
        </div>
      </div>

      {/* Scroll-under Content Layer */}
      <div ref={scrollContainerRef} className="flex-1 overflow-y-auto px-4 sm:px-6 lg:px-8 pt-28 lg:pt-18 pb-16">
        <div className="max-w-6xl mx-auto w-full">

      {isLoading ? (
        <div className="flex-1 flex items-center justify-center">
          <LoadingIndicator label={t.common.loading} size="md" />
        </div>
      ) : isError && posts.length === 0 ? (
        <button type="button" onClick={() => void refetch()} className="mx-auto block py-4 text-sm text-circle-slate dark:text-circle-dark-muted">
          {t.collab.loadNotesError}
        </button>
      ) : posts.length > 0 ? (
        <div className="flex gap-4 items-start w-full">
          {columnsData.map((colPosts, colIndex) => (
            <div key={colIndex} className="flex-1 flex flex-col gap-4 min-w-0">
              {colPosts.map((post) => {
                const reactors = post.reactors ?? [];
                const myReaction = post.reactions?.find((reaction) => reaction.userReacted);
                const theme =
                  THEMES.find((th) => th.id === post.cardTheme) || THEMES[0]!;
                return (
                  <div
                    key={post.id}
                    className={`w-full relative rounded-2xl border p-4 shadow-2xs hover:shadow-md transition-all flex flex-col justify-between overflow-hidden min-w-0 ${theme.bgGradient}`}
                  >
                    <div className="w-full min-w-0">
                      <div className="flex items-center justify-between mb-3">
                        <time
                          dateTime={post.postedAt}
                          className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold ${theme.tagColor}`}
                        >
                          {formatPostDate(post.postedAt)}
                        </time>
                        <button
                          type="button"
                          onClick={() => setDeletePostId(post.id)}
                          className="p-1 text-black/40 hover:text-circle-danger transition-colors opacity-60 hover:opacity-100"
                          title={t.collab.anonymousRemoveTooltip}
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>

                      <div className="flex gap-2 min-w-0">
                        <Quote className="h-4 w-4 opacity-30 shrink-0 mt-0.5 text-black/40" />
                        <p
                          className={`text-xs font-medium leading-relaxed whitespace-pre-wrap break-words [overflow-wrap:anywhere] [word-break:break-word] min-w-0 flex-1 ${theme.textColor}`}
                        >
                          {post.content}
                        </p>
                      </div>
                    </div>

                    <div className="mt-3 pt-2.5 border-t border-black/10 flex items-center justify-between gap-2">
                      <div className="group/reaction relative shrink-0">
                        <button
                          type="button"
                          onClick={() => handleToggleReaction(post.id, myReaction?.emoji || '❤️')}
                          aria-pressed={Boolean(myReaction)}
                          aria-label={myReaction
                            ? t.moments.removeOwnReaction.replace('{emoji}', myReaction.emoji)
                            : t.moments.reactWithHeart}
                          className="inline-flex items-center justify-center rounded-full p-1.5 text-circle-slate hover:text-circle-primary dark:text-circle-dark-muted"
                        >
                          {myReaction
                            ? <Emoji emoji={myReaction.emoji} size={18} />
                            : <Heart className="h-[18px] w-[18px]" />}
                        </button>
                        <div className="invisible absolute bottom-full left-0 z-20 pb-1 group-hover/reaction:visible group-focus-within/reaction:visible">
                          <div className="flex items-center gap-1 rounded-full border border-circle-hairline bg-circle-canvas p-1.5 shadow-sm dark:border-circle-dark-hairline dark:bg-circle-dark-surface">
                            {PROMINENT_QUICK_EMOJIS.map((emoji) => (
                              <button
                                key={emoji}
                                type="button"
                                onClick={() => handleToggleReaction(post.id, emoji)}
                                aria-label={emoji}
                                aria-pressed={myReaction?.emoji === emoji}
                                className="p-1 hover:scale-110"
                              >
                                <Emoji emoji={emoji} size={18} />
                              </button>
                            ))}
                            <button
                              type="button"
                              onClick={() => setFullEmojiTargetPostId(post.id)}
                              className="p-1 text-circle-slate dark:text-circle-dark-muted"
                              aria-label={t.emoji.addOtherEmoji}
                            >
                              <Smile className="h-4 w-4" />
                            </button>
                          </div>
                        </div>
                      </div>

                      {reactors.length > 0 && (
                        <button
                          type="button"
                          onClick={() => setReactorsPostId(post.id)}
                          aria-label={t.moments.viewReactions}
                          title={t.moments.viewReactions}
                          className="inline-flex shrink-0 items-center -space-x-2 rounded-full py-1 pr-1 transition-transform hover:scale-105 active:scale-95 focus-visible:ring-2 focus-visible:ring-circle-primary"
                        >
                          {reactors.slice(0, 5).map(({ id, name, avatarUrl, emoji }, index) => (
                            <span key={id} className="relative block h-6 w-6 shrink-0" style={{ zIndex: 6 - index }}>
                              <Avatar
                                name={name || t.moments.defaultAuthorName}
                                src={avatarUrl}
                                size={24}
                                variant="user"
                                className="border-2 border-circle-surface shadow-sm dark:border-circle-dark-surface"
                              />
                              <span className="absolute -bottom-1 -right-1 flex h-3.5 w-3.5 items-center justify-center overflow-hidden rounded-full border border-circle-hairline bg-circle-surface shadow-sm dark:border-circle-dark-hairline dark:bg-circle-dark-surface">
                                <Emoji emoji={emoji} size={10} />
                              </span>
                            </span>
                          ))}
                          {reactors.length > 5 && (
                            <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full border-2 border-circle-surface bg-circle-canvas text-[9px] font-bold text-circle-charcoal shadow-sm dark:border-circle-dark-surface dark:bg-circle-dark-canvas dark:text-circle-dark-text">
                              +{reactors.length - 5}
                            </span>
                          )}
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          ))}
        </div>
      ) : (
        <div className="flex-1 flex flex-col items-center justify-center p-12 text-center rounded-2xl border border-dashed border-circle-hairline dark:border-circle-dark-hairline bg-white/40 dark:bg-circle-dark-surface/40">
          <Heart className="h-12 w-12 text-circle-slate dark:text-circle-dark-muted opacity-40 mb-3" />
          <h4 className="text-sm font-semibold text-circle-charcoal dark:text-circle-dark-text">
            {t.collab.notesEmptyTitle}
          </h4>
          <p className="text-xs text-circle-slate dark:text-circle-dark-muted mt-1 max-w-sm mb-4">
            {t.collab.notesEmptyDesc}
          </p>
          <button
            type="button"
            onClick={() => setIsComposeModalOpen(true)}
            className="inline-flex items-center justify-center gap-2 px-5 h-9 rounded-full bg-circle-primary hover:bg-circle-sage text-circle-charcoal font-bold text-xs sm:text-sm transition-all shadow-sm active:scale-95 cursor-pointer"
          >
            <Plus className="h-4 w-4 stroke-[2.5]" />
            <span>{t.collab.createAnonymousNote}</span>
          </button>
        </div>
      )}
          {hasNextPage && (
            <div ref={loadMoreRef} className="flex min-h-px justify-center">
              {isFetchingNextPage ? (
                <div role="status" aria-label={t.common.loading} className="py-4">
                  <Loader2 aria-hidden="true" className="h-5 w-5 animate-spin text-circle-slate dark:text-circle-dark-muted" />
                </div>
              ) : isFetchNextPageError ? (
                <button
                  type="button"
                  onClick={() => void fetchNextPage({ cancelRefetch: false })}
                  className="my-4 rounded-full border border-circle-hairline px-4 py-2 text-sm text-circle-slate dark:border-circle-dark-hairline dark:text-circle-dark-muted"
                >
                  {t.common.retry}
                </button>
              ) : null}
            </div>
          )}
        </div>
      </div>

      {/* Compose Modal */}
      {isComposeModalOpen && (
        <div role="dialog" aria-modal="true" aria-label={t.collab.createAnonymousNote} className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-xs p-4 animate-in fade-in duration-150">
          <div className="w-full max-w-md rounded-2xl border border-circle-hairline dark:border-circle-dark-hairline bg-white dark:bg-circle-dark-surface p-5 shadow-2xl">
            <div className="flex items-center justify-between pb-3 border-b border-circle-hairline dark:border-circle-dark-hairline mb-4">
              <h3 className="text-sm font-bold text-circle-charcoal dark:text-circle-dark-text">
                {t.collab.anonymousComposeTitle}
              </h3>
              <button
                type="button"
                onClick={() => {
                  setFormError(null);
                  setIsComposeModalOpen(false);
                }}
                className="p-1 text-circle-slate hover:text-circle-charcoal dark:hover:text-circle-dark-text"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {formError && (
              <div className="mb-4 flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs font-medium text-red-700 dark:border-red-900/50 dark:bg-red-950/40 dark:text-red-300">
                <AlertCircle className="h-4 w-4 shrink-0" />
                <span>{formError}</span>
              </div>
            )}

            <form onSubmit={handleCreatePost} className="space-y-4">
              {/* Theme selector */}
              <div>
                <label className="block text-xs font-semibold text-circle-slate dark:text-circle-dark-muted mb-2">
                  {t.collab.anonymousThemeLabel}
                </label>
                <div className="flex items-center gap-2">
                  {THEMES.map((theme) => (
                    <button
                      key={theme.id}
                      type="button"
                      onClick={() => setSelectedTheme(theme.id)}
                      className={`flex-1 py-1.5 rounded-full text-[11px] font-semibold transition-all border cursor-pointer ${
                        selectedTheme === theme.id
                          ? 'border-circle-charcoal dark:border-white shadow-xs font-bold scale-105'
                          : 'border-transparent opacity-70 hover:opacity-100'
                      } ${theme.bgGradient} ${theme.textColor}`}
                    >
                      {getThemeName(theme.id, t)}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-circle-slate dark:text-circle-dark-muted mb-1">
                  {t.collab.anonymousContentLabel}
                </label>
                <textarea
                  required
                  rows={4}
                  maxLength={1000}
                  value={content}
                  onChange={(e) => {
                    setContent(e.target.value);
                    if (formError) setFormError(null);
                  }}
                  placeholder={t.collab.anonymousContentExample}
                  className="w-full rounded-xl border border-circle-hairline dark:border-circle-dark-hairline bg-circle-canvas dark:bg-circle-dark-canvas p-3 text-xs text-circle-charcoal dark:text-circle-dark-text focus:outline-none focus:ring-1 focus:ring-circle-primary"
                />
                <div className="text-right text-[10px] text-circle-slate dark:text-circle-dark-muted mt-1">
                  {t.collab.anonymousCharCount.replace('{count}', String(content.length))}
                </div>
              </div>

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => {
                    setFormError(null);
                    setIsComposeModalOpen(false);
                  }}
                  className="inline-flex items-center justify-center rounded-full px-4 h-9 text-xs sm:text-sm font-bold border border-circle-hairline dark:border-circle-dark-hairline text-circle-slate dark:text-circle-dark-muted hover:bg-circle-wash dark:hover:bg-circle-dark-wash transition-all active:scale-95 cursor-pointer"
                >
                  {t.common.cancel}
                </button>
                <button
                  type="submit"
                  disabled={createMutation.isPending || !content.trim()}
                  className="inline-flex items-center justify-center gap-1.5 rounded-full bg-circle-primary hover:bg-circle-sage px-5 h-9 text-xs sm:text-sm font-bold text-circle-charcoal shadow-sm transition-all disabled:opacity-50 active:scale-95 cursor-pointer"
                >
                  <Send className="h-3.5 w-3.5" />
                  <span>{createMutation.isPending ? t.collab.anonymousSending : t.collab.anonymousComposeSubmit}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Full Comprehensive Emoji Picker Modal */}
      <ReactionListModal
        isOpen={reactorsPostId !== null}
        onClose={() => setReactorsPostId(null)}
        title={t.moments.reactionsHeader}
        reactions={posts.find((post) => post.id === reactorsPostId)?.reactors}
      />
      <FullEmojiPickerModal
        isOpen={Boolean(fullEmojiTargetPostId)}
        onClose={() => setFullEmojiTargetPostId(null)}
        onSelectEmoji={(emoji) => {
          if (fullEmojiTargetPostId) {
            void handleToggleReaction(fullEmojiTargetPostId, emoji);
            setFullEmojiTargetPostId(null);
          }
        }}
      />

      {/* Unified Confirm Modal (Rule 9) */}
      <ConfirmModal
        isOpen={Boolean(deletePostId)}
        onClose={() => setDeletePostId(null)}
        onConfirm={async () => {
          if (deletePostId) {
            await deleteMutation.mutateAsync(deletePostId);
            setDeletePostId(null);
          }
        }}
        title={t.common.delete}
        description={t.collab.anonymousRemoveConfirm}
        confirmLabel={t.common.delete}
        variant="danger"
        isLoading={deleteMutation.isPending}
      />
    </div>
  );
};
