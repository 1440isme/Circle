'use client';

import React, { useState, useEffect, useMemo, useRef } from 'react';
import { useQueryClient, type InfiniteData } from '@tanstack/react-query';
import {
  Camera,
  MessageCircle,
  Send,
  CheckCircle2,
  Smile,
  Heart,
  X,
  Calendar,
  AlertCircle,
  Users,
  ChevronDown,
  Check,
} from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { useLanguageStore } from '@/stores/language.store';
import { useCircleStore } from '@/stores/circle.store';
import { useCircleMembersQuery, useMyCirclesQuery } from '@/hooks/use-circle-queries';
import { PROMINENT_QUICK_EMOJIS, isMomentVideoUrl, updateMomentReaction, type MomentPage } from '@circle/shared';
import {
  MOMENT_KEYS,
  useMomentsFeedQuery,
  useCircleMomentsQuery,
  useReactMomentMutation,
  useDeleteMomentMutation,
  useReplyMomentMutation,
} from '@/hooks/use-moment-queries';
import { getSocket } from '@/lib/socket';
import { CreateMomentModal } from './CreateMomentModal';
import { MomentReactorsModal } from './MomentReactorsModal';
import { MomentPipView } from './MomentPipView';
import { MomentHistoryView } from './MomentHistoryView';
import { MomentActionsMenu } from './MomentActionsMenu';
import { hideMoment, readHiddenMomentIds } from '@/lib/hidden-moments';
import { ReportDialog } from '@/components/moderation/ReportDialog';
import { parseMomentPhotos } from '@/lib/moment-photos';
import { MomentEntity, ReportTarget } from '@circle/types';
import { Emoji } from '@/components/ui/Emoji';
import { FullEmojiPickerModal } from '@/components/ui/FullEmojiPickerModal';

interface DailyMomentsFeedProps {
  circleId?: string;
}

const EMOJI_OPTIONS = PROMINENT_QUICK_EMOJIS;

export const DailyMomentsFeed: React.FC<DailyMomentsFeedProps> = ({ circleId }) => {
  const { user } = useAuth();
  const t = useLanguageStore((s) => s.t);
  const activeCircleStore = useCircleStore((s) => s.activeCircle);
  const targetCircleId = circleId || activeCircleStore?.id;

  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [isHistoryViewActive, setIsHistoryViewActive] = useState(false);
  const [photoReplyAuthor, setPhotoReplyAuthor] = useState<string | null>(null);
  const [photoReplyCircleId, setPhotoReplyCircleId] = useState<string | undefined>(undefined);
  const [reactorsModalMoment, setReactorsModalMoment] = useState<MomentEntity | null>(null);
  const [swappedMoments, setSwappedMoments] = useState<Record<string, boolean>>({});
  const [viewerPipCorners, setViewerPipCorners] = useState<Record<string, number>>({});
  const [confirmDeleteMomentId, setConfirmDeleteMomentId] = useState<string | null>(null);
  const [feedError, setFeedError] = useState<string | null>(null);
  const [selectedMemberId, setSelectedMemberId] = useState<string | 'all'>('all');
  const [isMemberFilterOpen, setIsMemberFilterOpen] = useState(false);
  const [publishedMomentId, setPublishedMomentId] = useState<string | null>(null);
  const [hiddenMomentIds, setHiddenMomentIds] = useState<string[]>([]);
  const [reportTarget, setReportTarget] = useState<ReportTarget | null>(null);

  useEffect(() => {
    setHiddenMomentIds(readHiddenMomentIds());
  }, [user?.id]);
  const feedScrollRef = useRef<HTMLDivElement>(null);
  const publishedArticleRef = useRef<HTMLElement>(null);
  const memberFilterRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    setSelectedMemberId('all');
    setIsMemberFilterOpen(false);
  }, [targetCircleId]);

  useEffect(() => {
    if (!isMemberFilterOpen) return;
    const handleClickOutside = (e: MouseEvent) => {
      if (memberFilterRef.current && !memberFilterRef.current.contains(e.target as Node)) {
        setIsMemberFilterOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [isMemberFilterOpen]);

  const handleReplyWithPhoto = (authorName: string, momentCircleId?: string) => {
    setPhotoReplyAuthor(authorName);
    setPhotoReplyCircleId(momentCircleId || targetCircleId || undefined);
    setIsCreateOpen(true);
  };

  // Queries
  const feedQuery = useMomentsFeedQuery(!targetCircleId);
  const circleQuery = useCircleMomentsQuery(
    targetCircleId || null,
  );
  const { data: feedMoments = [] } = feedQuery;
  const { data: circleMoments = [] } = circleQuery;
  const { data: circleMembers = [] } = useCircleMembersQuery(targetCircleId || null);

  const { data: myCircles } = useMyCirclesQuery();
  const moments = useMemo(
    () => (targetCircleId ? circleMoments : feedMoments).filter((moment) => !hiddenMomentIds.includes(moment.id)),
    [targetCircleId, circleMoments, feedMoments, hiddenMomentIds],
  );

  const getVisibleCircleId = (moment: MomentEntity) => {
    const visibilities = moment.visibilities ?? [];
    if (targetCircleId && visibilities.some(({ circleId }) => circleId === targetCircleId)) {
      return targetCircleId;
    }
    return visibilities.find(({ circleId }) => myCircles?.some((circle) => circle.id === circleId))?.circleId;
  };

  const hideFromFeed = (momentId: string) => {
    hideMoment(momentId);
    setHiddenMomentIds(readHiddenMomentIds());
  };
  const { isLoading, hasNextPage, fetchNextPage, isFetchingNextPage } = targetCircleId ? circleQuery : feedQuery;

  const memberFilterOptions = useMemo(() => {
    const map = new Map<string, { id: string; name: string; avatarUrl?: string | null }>();
    for (const mb of circleMembers as any[]) {
      const id = mb.userId || mb.user?.id || mb.id;
      if (!id) continue;
      const name = id === user?.id ? t.common.you : (
        mb.nickname ||
        mb.user?.profile?.displayName ||
        mb.profile?.displayName ||
        mb.user?.email?.split('@')[0] ||
        t.moments.defaultFriendName
      );
      const avatarUrl = mb.user?.profile?.avatarUrl || mb.profile?.avatarUrl || null;
      map.set(id, { id, name, avatarUrl });
    }
    for (const m of moments) {
      const id = m.authorId || m.author?.id;
      if (!id) continue;
      if (!map.has(id)) {
        map.set(id, {
          id,
          name: id === user?.id ? t.common.you : m.author?.profile?.displayName || t.moments.defaultFriendName,
          avatarUrl: m.author?.profile?.avatarUrl || null,
        });
      }
    }
    return Array.from(map.values());
  }, [circleMembers, moments, t.common.you, t.moments.defaultFriendName, user?.id]);

  const filteredMoments = useMemo(() => {
    if (selectedMemberId === 'all') return moments;
    return moments.filter((m) => m.authorId === selectedMemberId || m.author?.id === selectedMemberId);
  }, [moments, selectedMemberId]);

  const selectedFilterName = useMemo(() => {
    if (selectedMemberId === 'all') return t.moments.allMoments;
    return memberFilterOptions.find((opt) => opt.id === selectedMemberId)?.name || t.moments.defaultFriendName;
  }, [selectedMemberId, memberFilterOptions, t.moments.allMoments, t.moments.defaultFriendName]);

  const reactMutation = useReactMomentMutation();
  const deleteMutation = useDeleteMomentMutation();
  const replyMutation = useReplyMomentMutation();
  const queryClient = useQueryClient();

  useEffect(() => {
    const socket = getSocket();
    if (!socket) return;

    const handleMomentRealtime = () => {
      queryClient.invalidateQueries({ queryKey: MOMENT_KEYS.all });
    };

    const handleMomentReaction = (event: { userId: string; momentId: string; emoji: string; reacted: boolean }) => {
      if (event.userId === user?.id) {
        queryClient.setQueriesData<InfiniteData<MomentPage<MomentEntity>>>({ queryKey: MOMENT_KEYS.all }, (data) =>
          updateMomentReaction(data, event.momentId, event.reacted ? event.emoji : null),
        );
        return;
      }

      void queryClient.invalidateQueries({
        queryKey: MOMENT_KEYS.all,
        predicate: ({ state }) => {
          const data = state.data as InfiniteData<MomentPage<MomentEntity>> | undefined;
          return data?.pages.some((page) => page.items.some(
            (moment) => moment.id === event.momentId && moment.authorId === user?.id,
          )) ?? false;
        },
      });
    };

    socket.on('moment:new', handleMomentRealtime);
    socket.on('moment:deleted', handleMomentRealtime);
    socket.on('moment:reaction', handleMomentReaction);

    return () => {
      socket.off('moment:new', handleMomentRealtime);
      socket.off('moment:deleted', handleMomentRealtime);
      socket.off('moment:reaction', handleMomentReaction);
    };
  }, [queryClient, user?.id]);

  const [expandedReplyId, setExpandedReplyId] = useState<string | null>(null);
  const [replyTexts, setReplyTexts] = useState<Record<string, string>>({});
  const [replySuccessMap, setReplySuccessMap] = useState<Record<string, boolean>>({});
  const [fullEmojiTargetMomentId, setFullEmojiTargetMomentId] = useState<string | null>(null);

  const handleSendFeedReply = async (momentId: string, circleId: string) => {
    const text = (replyTexts[momentId] || '').trim();
    if (!text || !circleId || replyMutation.isPending) return;

    try {
      await replyMutation.mutateAsync({
        momentId,
        message: text,
        circleId,
      });
      setReplyTexts((prev) => ({ ...prev, [momentId]: '' }));
      setReplySuccessMap((prev) => ({ ...prev, [momentId]: true }));
      setTimeout(() => {
        setReplySuccessMap((prev) => ({ ...prev, [momentId]: false }));
        setExpandedReplyId((prev) => (prev === momentId ? null : prev));
      }, 2500);
    } catch {
      // Handled by mutation
    }
  };

  const handleReact = async (momentId: string, emoji: string) => {
    const target = moments.find((m) => m.id === momentId);
    if (target && target.authorId === user?.id) {
      return;
    }
    try {
      await reactMutation.mutateAsync({ momentId, emoji });
    } catch {
      // Ignore
    }
  };

  const handleConfirmDelete = async (moment: MomentEntity) => {
    setFeedError(null);
    try {
      if (moment.authorId === user?.id) {
        await deleteMutation.mutateAsync(moment.id);
      } else {
        hideFromFeed(moment.id);
      }
      setConfirmDeleteMomentId(null);
    } catch (err: any) {
      setFeedError(err?.message || t.moments.deleteMomentError);
    }
  };

  const formatMomentTime = (dateStr: string) => {
    try {
      const d = new Date(dateStr);
      const diffMs = Date.now() - d.getTime();
      const diffMins = Math.floor(diffMs / (1000 * 60));
      if (diffMins < 1) return t.moments.justNow;
      if (diffMins < 60) return t.moments.minutesAgoShort.replace('{m}', String(diffMins));
      const diffHours = Math.floor(diffMins / 60);
      if (diffHours < 24) return t.moments.hoursAgoShort.replace('{h}', String(diffHours));
      return d.toLocaleDateString([], { month: 'numeric', day: 'numeric' });
    } catch {
      return '';
    }
  };

  useEffect(() => {
    const article = publishedArticleRef.current;
    const feed = feedScrollRef.current;
    if (!publishedMomentId || !article || !feed || isCreateOpen || isHistoryViewActive) return;

    const offset = article.getBoundingClientRect().top - feed.getBoundingClientRect().top;
    feed.scrollTo({ top: feed.scrollTop + offset, behavior: 'instant' });
    setPublishedMomentId(null);
  }, [publishedMomentId, filteredMoments, isCreateOpen, isHistoryViewActive]);

  const handlePublished = (momentId: string) => {
    setSelectedMemberId('all');
    setIsMemberFilterOpen(false);
    setIsHistoryViewActive(false);
    setPublishedMomentId(momentId);
  };

  return (
    <div className="relative flex h-full min-h-0 w-full flex-1 flex-col overflow-hidden bg-white dark:bg-circle-dark-surface">
      {isHistoryViewActive ? (
        <MomentHistoryView key={`${user?.id}:${targetCircleId}`} circleId={targetCircleId} />
      ) : (
        <div ref={feedScrollRef} className="custom-scrollbar relative flex min-h-0 w-full flex-1 snap-y snap-mandatory flex-col overflow-y-auto pt-14 lg:pt-2">
          {/* Inline error banner */}
          {feedError && (
            <div className="w-full max-w-md mx-auto px-4 pt-2 z-30">
              <div className="flex items-center justify-between gap-2 rounded-2xl bg-rose-500/10 border border-rose-500/30 px-3.5 py-2 text-xs text-rose-600 dark:text-rose-400">
                <div className="flex items-center gap-2 min-w-0">
                  <AlertCircle className="h-4 w-4 shrink-0" />
                  <span className="truncate">{feedError}</span>
                </div>
                <button
                  type="button"
                  onClick={() => setFeedError(null)}
                  aria-label={t.common.dismiss}
                  className="p-0.5 hover:opacity-75"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          )}

          {/* Loading Skeleton */}
          {isLoading && moments.length === 0 && (
            <div
              style={{ maxWidth: 'min(100%, calc(100vh - 170px))' }}
              className="w-full px-4 sm:px-6 mx-auto flex flex-col gap-6 py-4"
            >
              {[1, 2].map((i) => (
                <div
                  key={i}
                  className="w-full animate-pulse space-y-3 py-4 border-b border-circle-hairline dark:border-circle-dark-hairline"
                >
                  <div className="flex items-center gap-3 px-4 sm:px-6">
                    <div className="h-9 w-9 rounded-full bg-circle-canvas dark:bg-circle-dark-canvas" />
                    <div className="space-y-1.5 flex-1">
                      <div className="h-3 w-28 bg-circle-canvas dark:bg-circle-dark-canvas rounded" />
                      <div className="h-2.5 w-16 bg-circle-canvas dark:bg-circle-dark-canvas rounded" />
                    </div>
                  </div>
                  <div className="aspect-square w-full bg-circle-canvas/60 dark:bg-circle-dark-canvas/60 rounded-3xl" />
                </div>
              ))}
            </div>
          )}

          {/* Sticky Member Filter Pill */}
          {(moments.length > 0 || selectedMemberId !== 'all') && memberFilterOptions.length > 0 && (
            <div className="sticky top-2 z-30 flex justify-center px-4 pb-2 pointer-events-none">
              <div ref={memberFilterRef} className="relative pointer-events-auto">
                <div
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border text-xs font-semibold shadow-sm transition-all ${
                    selectedMemberId !== 'all'
                      ? 'bg-circle-primary text-circle-charcoal dark:text-circle-dark-canvas border-circle-primary'
                      : 'glass border-circle-hairline dark:border-circle-dark-hairline text-circle-charcoal dark:text-circle-dark-text'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => setIsMemberFilterOpen((prev) => !prev)}
                    className="inline-flex items-center gap-1.5 cursor-pointer"
                    aria-expanded={isMemberFilterOpen}
                    aria-label={t.moments.allMoments}
                  >
                    <Users className="h-3.5 w-3.5 shrink-0" />
                    <span className="max-w-[160px] truncate">{selectedFilterName}</span>
                    <ChevronDown
                      className={`h-3.5 w-3.5 shrink-0 transition-transform ${
                        isMemberFilterOpen ? 'rotate-180' : ''
                      }`}
                    />
                  </button>
                  {selectedMemberId !== 'all' && (
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedMemberId('all');
                        setIsMemberFilterOpen(false);
                      }}
                      aria-label={t.moments.allMoments}
                      className="p-0.5 rounded-full hover:bg-black/10 transition-colors cursor-pointer"
                    >
                      <X className="h-3 w-3" />
                    </button>
                  )}
                </div>

                {isMemberFilterOpen && (
                  <div className="absolute left-1/2 -translate-x-1/2 mt-2 w-64 max-h-72 overflow-y-auto rounded-2xl glass border border-circle-hairline dark:border-circle-dark-hairline shadow-2xl p-1.5 z-40">
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedMemberId('all');
                        setIsMemberFilterOpen(false);
                      }}
                      className={`w-full flex items-center gap-2.5 px-2.5 py-2 rounded-xl text-left text-xs transition-colors ${
                        selectedMemberId === 'all'
                          ? 'bg-circle-primary/15 text-circle-charcoal dark:text-white font-semibold'
                          : 'hover:bg-circle-wash dark:hover:bg-circle-dark-canvas text-circle-charcoal dark:text-circle-dark-text'
                      }`}
                    >
                      <div className="h-7 w-7 rounded-full bg-circle-primary/15 text-circle-primary flex items-center justify-center shrink-0">
                        <Users className="h-3.5 w-3.5" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="truncate font-semibold">{t.moments.allMoments}</div>
                      </div>
                      {selectedMemberId === 'all' && (
                        <Check className="h-4 w-4 text-circle-primary shrink-0" />
                      )}
                    </button>

                    {memberFilterOptions.map((member) => {
                      const isSelected = selectedMemberId === member.id;
                      return (
                        <button
                          key={member.id}
                          type="button"
                          onClick={() => {
                            setSelectedMemberId(member.id);
                            setIsMemberFilterOpen(false);
                          }}
                          className={`w-full flex items-center gap-2.5 px-2.5 py-2 rounded-xl text-left text-xs transition-colors ${
                            isSelected
                              ? 'bg-circle-primary/15 text-circle-charcoal dark:text-white font-semibold'
                              : 'hover:bg-circle-wash dark:hover:bg-circle-dark-canvas text-circle-charcoal dark:text-circle-dark-text'
                          }`}
                        >
                          {member.avatarUrl ? (
                            <img
                              src={member.avatarUrl}
                              alt={member.name}
                              className="h-7 w-7 rounded-full object-cover shrink-0"
                            />
                          ) : (
                            <div className="h-7 w-7 rounded-full bg-circle-primary/15 text-circle-primary flex items-center justify-center text-[11px] font-bold shrink-0">
                              {member.name.slice(0, 2).toUpperCase()}
                            </div>
                          )}
                          <div className="flex-1 min-w-0">
                            <div className="truncate font-semibold">{member.name}</div>
                          </div>
                          {isSelected && (
                            <Check className="h-4 w-4 text-circle-primary shrink-0" />
                          )}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Vertical Feed Stream: Snaps to 1 photo per view, responsive balanced width */}
          {filteredMoments.length > 0 ? (
            <div className="flex flex-col w-full pb-20">
              {filteredMoments.map((moment) => {
                const authorName = moment.author?.profile?.displayName || t.moments.defaultFriendName;
                const authorAvatar = moment.author?.profile?.avatarUrl;
                const authorInitial = authorName.slice(0, 2).toUpperCase();
                const isAuthor = moment.authorId === user?.id;
                const momentCircleId = getVisibleCircleId(moment);
                const reportCircleId = !isAuthor && user ? momentCircleId : undefined;
                const isConfirmingDelete = confirmDeleteMomentId === moment.id;

                const { mainUrl, pipUrl, cornerIndex } = parseMomentPhotos(moment.photoUrl);
                const isSwapped = Boolean(swappedMoments[moment.id]);
                const displayMain = isSwapped ? (pipUrl || mainUrl) : mainUrl;
                const displayPip = isSwapped ? mainUrl : pipUrl;
                const activeCornerIndex = viewerPipCorners[moment.id] ?? cornerIndex;

                const isVideo = isMomentVideoUrl(displayMain, moment.mediaType);

                return (
                  <article
                    key={moment.id}
                    ref={moment.id === publishedMomentId ? publishedArticleRef : undefined}
                    className="snap-start snap-always w-full min-h-[calc(100vh-80px)] flex flex-col items-center justify-center p-2 sm:p-4 transition-colors border-b border-circle-hairline/40 dark:border-circle-dark-hairline/40"
                  >
                    <div
                      style={{ maxWidth: 'min(100%, calc(100vh - 170px))' }}
                      className="w-full flex flex-col gap-3 justify-center mx-auto"
                    >
                      {/* Author Info Bar (Padded) */}
                      <div className="flex items-center justify-between gap-2 px-2">
                        <div className="flex items-center gap-3 min-w-0">
                          <div className="h-10 w-10 rounded-full bg-circle-primary text-circle-charcoal dark:text-circle-dark-canvas font-bold text-xs flex items-center justify-center overflow-hidden shadow-sm shrink-0">
                            {authorAvatar ? (
                              <img
                                src={authorAvatar}
                                alt={authorName}
                                className="h-full w-full object-cover"
                              />
                            ) : (
                              authorInitial
                            )}
                          </div>
                          <div className="min-w-0">
                            <h4 className="text-sm font-bold text-circle-charcoal dark:text-circle-dark-text truncate">
                              {authorName}
                            </h4>
                            <p className="text-[11px] text-circle-slate dark:text-circle-dark-muted font-medium">
                              {formatMomentTime(moment.createdAt)}
                            </p>
                          </div>
                        </div>

                        <div className="flex min-w-0 items-center gap-1.5">
                          {isConfirmingDelete ? (
                            <div className="flex flex-wrap items-center gap-2 rounded-xl border border-circle-coral/30 bg-circle-coral/10 px-2.5 py-1.5 text-xs">
                              <span>{isAuthor ? t.moments.deleteForeverConfirm : t.moments.hideMomentConfirm}</span>
                              <button
                                type="button"
                                onClick={() => handleConfirmDelete(moment)}
                                disabled={deleteMutation.isPending}
                                className="font-bold text-circle-coral hover:underline"
                              >
                                {t.common.delete}
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteMomentId(null)}
                                disabled={deleteMutation.isPending}
                                className="text-circle-slate hover:underline dark:text-circle-dark-muted"
                              >
                                {t.common.cancel}
                              </button>
                            </div>
                          ) : (
                            <MomentActionsMenu
                              momentId={moment.id}
                              mainUrl={displayMain}
                              pipUrl={displayPip}
                              corner={activeCornerIndex}
                              caption={moment.caption}
                              isVideo={isVideo}
                              onRemove={user ? () => setConfirmDeleteMomentId(moment.id) : undefined}
                              onReport={reportCircleId ? () => setReportTarget({ kind: 'MOMENT', circleId: reportCircleId, targetId: moment.id }) : undefined}
                              onSaveError={() => setFeedError(t.moments.saveToDeviceError)}
                            />
                          )}
                        </div>
                      </div>

                      {/* Media Container: 1:1 Square Aspect Ratio with Dual Camera PiP */}
                      <div className="w-full">
                        <div className="relative aspect-square w-full overflow-hidden rounded-3xl bg-stone-900 border border-stone-800 dark:border-stone-700/60 shadow-md group select-none">
                          {displayMain ? (
                            isVideo ? (
                              <video
                                key={displayMain}
                                src={displayMain}
                                autoPlay
                                loop
                                playsInline
                                muted
                                className="w-full h-full object-cover"
                              />
                            ) : (
                              <img
                                key={displayMain}
                                src={displayMain}
                                alt={moment.caption || t.moments.momentWidgetTitle}
                                className="w-full h-full object-cover"
                              />
                            )
                          ) : null}
          {hasNextPage && (
            <button
              type="button"
              disabled={isFetchingNextPage}
              onClick={() => void fetchNextPage()}
              className="mx-auto mb-6 block rounded-full px-4 py-2 text-sm font-semibold text-circle-primary disabled:opacity-60"
            >
              {isFetchingNextPage ? t.common.loading : t.moments.loadMore}
            </button>
          )}

                          {/* Dual Camera PiP Floating Thumbnail */}
                          {displayPip && (
                            <MomentPipView
                              key={`${moment.id}-${isSwapped ? 'swapped' : 'normal'}`}
                              pipUrl={displayPip}
                              initialCornerIndex={activeCornerIndex}
                              onSwap={() =>
                                setSwappedMoments((prev) => ({
                                  ...prev,
                                  [moment.id]: !prev[moment.id],
                                }))
                              }
                              onCornerChange={(newCorner) =>
                                setViewerPipCorners((prev) => ({
                                  ...prev,
                                  [moment.id]: newCorner,
                                }))
                              }
                            />
                          )}

                          {/* Gradient Overlay for Caption readability */}
                          <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-transparent pointer-events-none" />

                          {/* Caption Overlay - z-30 to stay above PiP */}
                          {moment.caption && (
                            <div className="absolute bottom-3 inset-x-3 flex justify-center pointer-events-none z-30">
                              <div className="bg-black/70 backdrop-blur-md text-white text-xs sm:text-sm font-semibold px-4 py-2 rounded-2xl max-w-[92%] text-center border border-white/15 shadow-md">
                                {moment.caption}
                              </div>
                            </div>
                          )}
                        </div>
                      </div>

                      {/* Bottom Reactions & Reply Dock (Padded) */}
                      <div className="space-y-2 pt-1 px-2 sm:px-3">
                        <div className="flex items-center justify-between gap-2">
                          {/* LEFT: Reply Into Chat + Reply With Photo */}
                          <div className="flex items-center gap-1 shrink-0">
                            <button
                              type="button"
                              disabled={!momentCircleId}
                              onClick={() =>
                                setExpandedReplyId((prev) => (prev === moment.id ? null : moment.id))
                              }
                              className={`p-2 transition-all ${
                                expandedReplyId === moment.id
                                  ? 'text-circle-sage dark:text-circle-dark-primary scale-110'
                                  : 'text-circle-slate dark:text-circle-dark-muted hover:text-circle-charcoal dark:hover:text-white'
                              }`}
                              title={t.moments.replyButton}
                              aria-label={t.moments.replyButton}
                            >
                              <MessageCircle className="h-5 w-5" />
                            </button>

                            <button
                              type="button"
                              disabled={!momentCircleId}
                              onClick={() =>
                                handleReplyWithPhoto(
                                  authorName,
                                  momentCircleId,
                                )
                              }
                              className="p-2 text-circle-slate dark:text-circle-dark-muted hover:text-circle-sage dark:hover:text-circle-dark-primary transition-colors"
                              title={t.moments.replyPhoto}
                              aria-label={t.moments.replyPhoto}
                            >
                              <Camera className="h-5 w-5" />
                            </button>
                          </div>

                          {/* RIGHT: Author Reactors List OR Quick Reactions */}
                          {isAuthor ? (
                            moment.reactions && moment.reactions.length > 0 ? (
                              <button
                                type="button"
                                onClick={() => setReactorsModalMoment(moment)}
                                className="flex items-center transition-transform hover:scale-105 active:scale-95 group shrink-0"
                                title={t.moments.viewReactions}
                                aria-label={t.moments.viewReactions}
                              >
                                <div className="flex items-center -space-x-2 overflow-hidden py-0.5">
                                  {moment.reactions.slice(0, 5).map((r, idx) => (
                                    <div
                                      key={r.id || idx}
                                      className="relative inline-block"
                                      style={{ zIndex: 10 - idx }}
                                    >
                                      <div className="h-6 w-6 rounded-full border-2 border-white dark:border-circle-dark-surface bg-circle-primary text-circle-charcoal dark:text-circle-dark-canvas text-[9px] font-bold flex items-center justify-center overflow-hidden shrink-0 shadow-sm">
                                        {r.user?.avatarUrl ? (
                                          <img
                                            src={r.user.avatarUrl}
                                            alt={r.user.displayName}
                                            className="h-full w-full object-cover"
                                          />
                                        ) : (
                                          <span>{r.user?.displayName?.slice(0, 2).toUpperCase() || t.moments.defaultFriendName.slice(0, 1).toUpperCase()}</span>
                                        )}
                                      </div>
                                      <div className="absolute -bottom-1 -right-1 h-3.5 w-3.5 rounded-full bg-white dark:bg-circle-dark-surface border border-circle-hairline dark:border-circle-dark-hairline flex items-center justify-center shadow-xs overflow-hidden">
                                        <Emoji emoji={r.emoji} size={10} />
                                      </div>
                                    </div>
                                  ))}

                                  {moment.reactions.length > 5 && (
                                    <div
                                      className="relative inline-block"
                                      style={{ zIndex: 4 }}
                                    >
                                      <div className="h-6 w-6 rounded-full border-2 border-white dark:border-circle-dark-surface bg-circle-canvas dark:bg-circle-dark-canvas text-circle-charcoal dark:text-circle-dark-text text-[8.5px] font-bold flex items-center justify-center shrink-0 shadow-sm">
                                        +{moment.reactions.length - 5}
                                      </div>
                                    </div>
                                  )}
                                </div>
                              </button>
                            ) : null
                          ) : (
                            <div className="group/reaction relative shrink-0">
                              <button
                                type="button"
                                onClick={() => handleReact(moment.id, moment.userReaction || '❤️')}
                                aria-pressed={Boolean(moment.userReaction)}
                                aria-label={moment.userReaction
                                  ? t.moments.removeOwnReaction.replace('{emoji}', moment.userReaction)
                                  : t.moments.reactWithHeart}
                                className="inline-flex items-center justify-center rounded-full p-1.5 text-circle-slate hover:text-circle-primary dark:text-circle-dark-muted"
                              >
                                {moment.userReaction
                                  ? <Emoji emoji={moment.userReaction} size={18} />
                                  : <Heart className="h-[18px] w-[18px]" />}
                              </button>
                              <div className="invisible absolute bottom-full right-0 z-20 pb-1 group-hover/reaction:visible group-focus-within/reaction:visible">
                                <div className="flex items-center gap-1 rounded-full border border-circle-hairline bg-circle-canvas p-1.5 shadow-sm dark:border-circle-dark-hairline dark:bg-circle-dark-surface">
                                  {EMOJI_OPTIONS.map((emoji) => (
                                    <button
                                      key={emoji}
                                      type="button"
                                      onClick={() => handleReact(moment.id, emoji)}
                                      aria-label={emoji}
                                      aria-pressed={moment.userReaction === emoji}
                                      className="p-1 hover:scale-110"
                                    >
                                      <Emoji emoji={emoji} size={18} />
                                    </button>
                                  ))}
                                  <button
                                    type="button"
                                    onClick={() => setFullEmojiTargetMomentId(moment.id)}
                                    className="p-1 text-circle-slate dark:text-circle-dark-muted"
                                    aria-label={t.emoji.addOtherEmoji}
                                  >
                                    <Smile className="h-4 w-4" />
                                  </button>
                                </div>
                              </div>
                            </div>
                          )}
                        </div>

                        {/* Expanded Quick Reply Form */}
                        {expandedReplyId === moment.id && (
                          <div className="pt-2 animate-fade-in">
                            {replySuccessMap[moment.id] ? (
                              <div className="flex items-center justify-center gap-2 py-2 px-3 bg-emerald-500/10 border border-emerald-500/30 rounded-2xl text-circle-sage dark:text-circle-dark-primary text-xs font-medium">
                                <CheckCircle2 className="h-4 w-4 shrink-0" />
                                <span>{t.moments.replySuccess}</span>
                              </div>
                            ) : (
                              <form
                                onSubmit={(e) => {
                                  e.preventDefault();
                                  if (momentCircleId) handleSendFeedReply(moment.id, momentCircleId);
                                }}
                                className="flex items-center gap-2 bg-circle-canvas/90 dark:bg-circle-dark-canvas/90 rounded-2xl p-1.5 border border-circle-hairline dark:border-circle-dark-hairline focus-within:border-circle-primary transition-colors"
                              >
                                <input
                                  type="text"
                                  value={replyTexts[moment.id] || ''}
                                  onChange={(e) =>
                                    setReplyTexts((prev) => ({ ...prev, [moment.id]: e.target.value }))
                                  }
                                  placeholder={t.moments.replyToAuthorPlaceholder.replace('{author}', authorName)}
                                  maxLength={2000}
                                  autoFocus
                                  className="flex-1 bg-transparent px-3 py-1 text-xs text-circle-charcoal dark:text-circle-dark-text placeholder:text-circle-slate dark:placeholder:text-circle-dark-muted focus:outline-none min-w-0"
                                />
                                <button
                                  type="submit"
                                  disabled={!replyTexts[moment.id]?.trim() || replyMutation.isPending}
                                  className="p-2 rounded-xl bg-circle-primary text-circle-charcoal dark:text-circle-dark-canvas disabled:opacity-40 hover:scale-105 active:scale-95 transition-all shrink-0 shadow-sm"
                                  title={t.moments.replyButton}
                                  aria-label={t.moments.replyButton}
                                >
                                  <Send className="h-3.5 w-3.5 stroke-[2.5]" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setExpandedReplyId(null)}
                                  className="p-1.5 text-circle-slate hover:text-circle-charcoal dark:text-circle-dark-muted dark:hover:text-white rounded-lg transition-colors"
                                  title={t.common.close}
                                  aria-label={t.common.close}
                                >
                                  <X className="h-4 w-4" />
                                </button>
                              </form>
                            )}
                          </div>
                        )}
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          ) : !isLoading ? (
            /* Empty Feed State - Bare Icon Invariant */
            <div className="flex-1 flex flex-col items-center justify-center p-8 text-center gap-3">
              {selectedMemberId !== 'all' ? (
                <>
                  <Users className="h-10 w-10 stroke-[1.5] text-circle-sage dark:text-circle-dark-primary" />
                  <h4 className="text-sm font-bold text-circle-charcoal dark:text-circle-dark-text">
                    {t.moments.noMomentsFromFilter.replace('{name}', selectedFilterName)}
                  </h4>
                  <button
                    type="button"
                    onClick={() => setSelectedMemberId('all')}
                    className="flex items-center gap-2 rounded-full bg-circle-charcoal dark:bg-circle-primary text-white dark:text-circle-dark-canvas hover:bg-circle-sage dark:hover:bg-circle-primary-hover px-5 py-2 text-xs font-bold shadow-md transition-all active:scale-95"
                  >
                    <Users className="h-4 w-4" />
                    <span>{t.moments.allMoments}</span>
                  </button>
                </>
              ) : (
                <>
                  <Camera className="h-10 w-10 stroke-[1.5] text-circle-sage dark:text-circle-dark-primary" />
                  <h4 className="text-sm font-bold text-circle-charcoal dark:text-circle-dark-text">
                    {t.moments.emptyMomentTitle}
                  </h4>
                  <button
                    type="button"
                    onClick={() => setIsCreateOpen(true)}
                    className="flex items-center gap-2 rounded-full bg-circle-charcoal dark:bg-circle-primary text-white dark:text-circle-dark-canvas hover:bg-circle-sage dark:hover:bg-circle-primary-hover px-5 py-2 text-xs font-bold shadow-md transition-all active:scale-95"
                  >
                    <Camera className="h-4 w-4" />
                    <span>{t.moments.sendMomentBtn}</span>
                  </button>
                </>
              )}
            </div>
          ) : null}

        </div>
      )}

      {/* Shared floating dock for the feed and My Moments */}
      <div className="absolute bottom-6 inset-x-0 flex justify-center z-30 pointer-events-none">
        <div className="glass pointer-events-auto flex items-center gap-2 p-1.5 rounded-full border border-circle-hairline dark:border-circle-dark-hairline shadow-2xl">
          {/* Lịch sử khoảnh khắc (History) */}
          <button
            type="button"
            onClick={() => setIsHistoryViewActive((active) => !active)}
            className={`flex h-11 w-11 items-center justify-center rounded-full transition-all active:scale-95 ${
              isHistoryViewActive
                ? 'bg-circle-primary/15 text-circle-sage dark:text-circle-dark-primary'
                : 'text-circle-slate hover:bg-circle-wash hover:text-circle-charcoal dark:text-circle-dark-muted dark:hover:bg-circle-dark-canvas dark:hover:text-white'
            }`}
            title={isHistoryViewActive ? t.moments.backToFeed : t.moments.myMomentsTitle}
            aria-label={isHistoryViewActive ? t.moments.backToFeed : t.moments.myMomentsTitle}
          >
            <Calendar className="h-5 w-5" />
          </button>

          {/* Camera Shutter */}
          <button
            type="button"
            onClick={() => {
              setPhotoReplyAuthor(null);
              setPhotoReplyCircleId(undefined);
              setIsCreateOpen(true);
            }}
            className="flex h-12 w-12 items-center justify-center rounded-full bg-circle-charcoal dark:bg-circle-primary text-white dark:text-circle-dark-canvas shadow-md hover:scale-110 active:scale-95 transition-transform"
            title={t.moments.sendMomentBtn}
            aria-label={t.moments.sendMomentBtn}
          >
            <Camera className="h-6 w-6 stroke-[2]" />
          </button>
        </div>
      </div>

      {/* Realtime Camera & Short Video Capture Modal */}
      <CreateMomentModal
        isOpen={isCreateOpen}
        onPublished={handlePublished}
        circleId={photoReplyCircleId || targetCircleId || undefined}
        replyingToAuthor={photoReplyAuthor}
        onClearReplyingToAuthor={() => {
          setPhotoReplyAuthor(null);
          setPhotoReplyCircleId(undefined);
        }}
        onClose={() => {
          setIsCreateOpen(false);
          setPhotoReplyAuthor(null);
          setPhotoReplyCircleId(undefined);
        }}
      />

      {reportTarget && (
        <ReportDialog
          key={reportTarget.targetId}
          target={reportTarget}
          onClose={() => setReportTarget(null)}
          onReported={() => {
            try {
              hideFromFeed(reportTarget.targetId);
            } catch {
              setHiddenMomentIds((ids) => [...ids, reportTarget.targetId]);
            }
          }}
        />
      )}

      {/* Moment Reactors List Modal */}
      <MomentReactorsModal
        isOpen={Boolean(reactorsModalMoment)}
        onClose={() => setReactorsModalMoment(null)}
        moment={reactorsModalMoment}
      />

      {/* Full Comprehensive Emoji Picker Modal */}
      <FullEmojiPickerModal
        isOpen={Boolean(fullEmojiTargetMomentId)}
        onClose={() => setFullEmojiTargetMomentId(null)}
        onSelectEmoji={(emoji) => {
          if (fullEmojiTargetMomentId) {
            handleReact(fullEmojiTargetMomentId, emoji);
          }
        }}
      />
    </div>
  );
};
