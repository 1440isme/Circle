'use client';

import NextImage from 'next/image';
import React, { useState, useMemo, useLayoutEffect, useRef } from 'react';
import {
  X,
  Calendar,
  Map as MapIcon,
  MapPin,
  ImageIcon,
  Flame,
  AlertCircle,
} from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { useLanguageStore } from '@/stores/language.store';
import { useThemeStore } from '@/stores/theme.store';
import { useMyMomentsQuery, useDeleteMomentMutation, useRetryMomentProcessingMutation } from '@/hooks/use-moment-queries';
import {
  getCurrentMomentStreak,
  getMomentDayKey,
  isMomentVideoUrl,
  getMomentOsmTileUrl,
  resolveMomentLocationData,
  toThumbnailPreviewUrl,
} from '@circle/shared';
import { MomentActionsMenu } from './MomentActionsMenu';
import { parseMomentPhotos } from '@/lib/moment-photos';
import { MomentPipView } from './MomentPipView';
import { MediaPreviewModal } from '@/components/ui/MediaPreviewModal';
import { ConfirmModal } from '@/components/ui/ConfirmModal';
import dynamic from 'next/dynamic';

function DynamicMapLoading() {
  const t = useLanguageStore((s) => s.t);
  return (
    <div className="w-full h-full min-h-0 flex flex-col items-center justify-center bg-circle-canvas dark:bg-circle-dark-canvas text-circle-charcoal dark:text-circle-dark-text gap-3 select-none">
      <div className="w-8 h-8 rounded-full border-2 border-circle-primary border-t-transparent animate-spin" />
      <p className="text-xs text-circle-slate dark:text-circle-dark-muted">{t.moments.mapLoading}</p>
    </div>
  );
}

const MomentPlacesMap = dynamic(
  () => import('./MomentPlacesMap').then((m) => m.MomentPlacesMap),
  {
    ssr: false,
    loading: () => <DynamicMapLoading />,
  },
);

interface MomentHistoryViewProps {
  circleId?: string;
  viewMode?: 'month' | 'map';
  onViewModeChange?: (mode: 'month' | 'map') => void;
}

interface MomentLocation {
  id: string;
  moment: any;
  name: string;
  address: string;
  lat: number;
  lng: number;
}

interface MapClusterPin {
  id: string;
  name: string;
  address: string;
  lat: number;
  lng: number;
  thumbUrl: string;
  count: number;
  moments: any[];
}

const momentTimeFormatter = new Intl.DateTimeFormat('en-GB', {
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
});
const momentDateFormatter = new Intl.DateTimeFormat('en-GB', {
  day: '2-digit',
  month: '2-digit',
  year: 'numeric',
});

const MAPBOX_TOKEN = process.env.NEXT_PUBLIC_MAPBOX_TOKEN || '';

export function getOsmTileUrl(
  lat: number,
  lng: number,
  zoom: number = 15,
  forceDark?: boolean,
): string {
  const isDark =
    forceDark !== undefined
      ? forceDark
      : typeof document !== 'undefined' &&
        document.documentElement.classList.contains('dark');
  return getMomentOsmTileUrl(lat, lng, zoom, isDark, MAPBOX_TOKEN);
}

export function resolveMomentLocation(
  m: any,
  _fallbackIndex: number = 0,
  forceDark?: boolean,
  fallbackCapturedLabel: string = '',
) {
  const isDark =
    forceDark !== undefined
      ? forceDark
      : typeof document !== 'undefined' &&
        document.documentElement.classList.contains('dark');
  return resolveMomentLocationData(m, isDark, fallbackCapturedLabel, MAPBOX_TOKEN);
}

function normalizeMoment(raw: any) {
  if (!raw) return null;
  const it = raw.data || raw;
  const id = it.id || raw.id || 'moment-' + Math.random();
  const photoUrl = it.photoUrl || it.imageUrl || it.mediaUrl || it.url || it.image || raw.photoUrl || raw.imageUrl || '';
  if (!photoUrl) return null;

  const rawDate = it.createdAt || it.capturedAt || it.created_at || raw.createdAt || raw.capturedAt;
  const dateObj = rawDate ? new Date(rawDate) : new Date();
  const validDate = Number.isNaN(dateObj.getTime()) ? new Date() : dateObj;

  const { mainUrl, pipUrl, cornerIndex } = parseMomentPhotos(photoUrl);
  const isVideo = isMomentVideoUrl(photoUrl, it.mediaType);

  return {
    ...it,
    id,
    photoUrl,
    mainUrl,
    pipUrl,
    cornerIndex,
    mediaType: isVideo ? 'VIDEO' : (it.mediaType || 'IMAGE'),
    dateObj: validDate,
    createdAt: validDate.toISOString(),
    caption: it.caption || '',
    reactions: it.reactions || [],
  };
}

export const MomentHistoryView: React.FC<MomentHistoryViewProps> = ({
  circleId,
  viewMode: controlledViewMode,
  onViewModeChange,
}) => {
  const { user } = useAuth();
  const t = useLanguageStore((s) => s.t);
  const locale = useLanguageStore((s) => s.locale);
  const resolvedTheme = useThemeStore((s) => s.resolvedTheme);
  const isDark = resolvedTheme === 'dark';

  const [internalViewMode, setInternalViewMode] = useState<'month' | 'map'>('month');
  const viewMode = controlledViewMode !== undefined ? controlledViewMode : internalViewMode;
  const setViewMode = onViewModeChange || setInternalViewMode;

  const [selectedDayMoments, setSelectedDayMoments] = useState<any[] | null>(null);
  const [activePhotoIndex, setActivePhotoIndex] = useState<number>(0);
  const [activeCluster, setActiveCluster] = useState<MapClusterPin | null>(null);
  const [lightboxSwapped, setLightboxSwapped] = useState<boolean>(false);
  const [lightboxPipCorners, setLightboxPipCorners] = useState<Record<string, number>>({});
  const [confirmDeleteLightbox, setConfirmDeleteLightbox] = useState<boolean>(false);
  const [lightboxError, setLightboxError] = useState<string | null>(null);

  const [removedMomentIds, setRemovedMomentIds] = useState<ReadonlySet<string>>(() => new Set());
  const calendarScrollRef = useRef<HTMLDivElement>(null);
  const today = new Date();
  const todayKey = getMomentDayKey(today);

  // Queries & Mutations
  const {
    data: myServerMoments = [],
    isPending: isHistoryPending,
    hasNextPage,
    fetchNextPage,
    isFetchingNextPage,
    isError: isHistoryError,
    error: historyError,
    refetch: refetchHistory,
  } = useMyMomentsQuery(user?.id, circleId);
  const retryProcessing = useRetryMomentProcessingMutation();
  const processingMoments = myServerMoments.filter(({ processingStatus }) =>
    processingStatus === 'PROCESSING' || processingStatus === 'FAILED',
  );
  const deleteMomentMutation = useDeleteMomentMutation();
  const [failedMomentToDelete, setFailedMomentToDelete] = useState<string | null>(null);

  const myMoments = useMemo(() => {
    if (!user?.id) return [];

    const moments = new Map<string, NonNullable<ReturnType<typeof normalizeMoment>>>();
    for (const item of myServerMoments) {
      if (item.processingStatus && item.processingStatus !== 'READY') continue;
      if (item.authorId !== user.id || removedMomentIds.has(item.id)) continue;
      const moment = normalizeMoment(item);
      if (moment?.mainUrl) moments.set(moment.id, moment);
    }
    return Array.from(moments.values()).sort((a, b) => b.dateObj.getTime() - a.dateObj.getTime());
  }, [myServerMoments, removedMomentIds, user?.id]);

  // Global set of dates (YYYY-MM-DD) that have moments
  const allActiveDateKeys = useMemo(
    () => new Set(myMoments.map(({ dateObj }) => getMomentDayKey(dateObj))),
    [myMoments],
  );

  const latestStreakKeysSet = useMemo(
    () => getCurrentMomentStreak(allActiveDateKeys, todayKey),
    [allActiveDateKeys, todayKey],
  );

  // Group moments by Month & Year with Calendar calculation & Streak detection
  const monthlyCalendars = useMemo(() => {
    const getMonthKey = (date: Date) =>
      date.getFullYear() + '-' + String(date.getMonth() + 1).padStart(2, '0');
    const momentsByMonth = new Map<string, typeof myMoments>([[getMonthKey(new Date()), []]]);
    for (const moment of myMoments) {
      const key = getMonthKey(moment.dateObj);
      const month = momentsByMonth.get(key);
      if (month) month.push(moment);
      else momentsByMonth.set(key, [moment]);
    }
    const sortedMonthKeys = [...momentsByMonth.keys()].sort((a, b) => a.localeCompare(b));

    return sortedMonthKeys.map((key) => {
      const [yStr, mStr] = key.split('-');
      const year = Number.parseInt(yStr!, 10);
      const month = Number.parseInt(mStr!, 10);
      const label = t.moments.monthYearFormat
        .replace('{month}', String(month))
        .replace('{year}', String(year));

      const totalDays = new Date(year, month, 0).getDate();
      // Monday = index 0
      const startDayIndex = (new Date(year, month - 1, 1).getDay() + 6) % 7;

      const monthMoments = momentsByMonth.get(key) ?? [];

      const days = [];
      let daysWithPhotosCount = 0;

      for (let dayNum = 1; dayNum <= totalDays; dayNum++) {
        const dayMoments = monthMoments
          .filter((m) => m.dateObj.getDate() === dayNum)
          .sort((a, b) => b.dateObj.getTime() - a.dateObj.getTime());

        const hasPhotos = dayMoments.length > 0;
        if (hasPhotos) {
          daysWithPhotosCount++;
        }

        const nextDateObj = new Date(year, month - 1, dayNum + 1);
        const currentKey = `${year}-${String(month).padStart(2, '0')}-${String(dayNum).padStart(2, '0')}`;
        const nextKey = `${nextDateObj.getFullYear()}-${String(nextDateObj.getMonth() + 1).padStart(2, '0')}-${String(nextDateObj.getDate()).padStart(2, '0')}`;

        const isPartOfStreak = latestStreakKeysSet.size > 1 && hasPhotos && latestStreakKeysSet.has(currentKey);
        const connectsRight = hasPhotos && latestStreakKeysSet.has(currentKey) && latestStreakKeysSet.has(nextKey);

        days.push({
          day: dayNum,
          moments: dayMoments,
          isPartOfStreak,
          connectsRight,
        });
      }

      return {
        key,
        year,
        month,
        label,
        totalPhotos: monthMoments.length,
        daysWithPhotosCount,
        startDayIndex,
        days,
        moments: monthMoments,
      };
    });
  }, [myMoments, latestStreakKeysSet, t.moments.monthYearFormat]);

  // Assign location coordinates only to moments that have real GPS metadata
  const momentsWithLocations: MomentLocation[] = useMemo(() => {
    const result: MomentLocation[] = [];
    myMoments.forEach((m, index) => {
      const loc = resolveMomentLocation(m, index, isDark, t.moments.capturedLocation);
      if (!loc) return;
      result.push({
        id: m.id,
        moment: m,
        name: loc.name,
        address: loc.address,
        lat: loc.lat,
        lng: loc.lng,
      });
    });
    return result;
  }, [myMoments, isDark, t.moments.capturedLocation]);

  // Group moments into location clusters for map view
  const clusters = useMemo<MapClusterPin[]>(() => {
    const map = new Map<string, MapClusterPin>();
    momentsWithLocations.forEach((item) => {
      const key = `${item.name}-${item.lat.toFixed(3)}-${item.lng.toFixed(3)}`;
      const rawSrc =
        item.moment.mainUrl ||
        item.moment.photoUrl ||
        (item.moment as any)?.imageUrl ||
        (item.moment as any)?.mediaUrl ||
        '';
      const { mainUrl } = parseMomentPhotos(rawSrc);
      const finalThumb = item.moment.mainUrl || mainUrl || rawSrc;

      if (!map.has(key)) {
        map.set(key, {
          id: item.id,
          name: item.name,
          address: item.address,
          lat: item.lat,
          lng: item.lng,
          thumbUrl: finalThumb,
          count: 1,
          moments: [item.moment],
        });
      } else {
        const existing = map.get(key)!;
        existing.count += 1;
        existing.moments.push(item.moment);
      }
    });
    return Array.from(map.values());
  }, [momentsWithLocations]);

  useLayoutEffect(() => {
    const calendar = calendarScrollRef.current;
    if (viewMode === 'month' && calendar) {
      calendar.scrollTop = calendar.scrollHeight;

      const todayCell = calendar.querySelector('[aria-current="date"]');
      const topPadding = Number.parseFloat(getComputedStyle(calendar).paddingTop);
      const visibleTop = calendar.getBoundingClientRect().top + topPadding;
      if (todayCell && todayCell.getBoundingClientRect().top < visibleTop) {
        calendar.scrollTop -= visibleTop - todayCell.getBoundingClientRect().top;
      }
    }
  }, [viewMode, isHistoryPending]);

  const handleConfirmDeleteCurrentLightboxMoment = async () => {
    if (!selectedDayMoments?.length || deleteMomentMutation.isPending) return;
    const currentMoment = selectedDayMoments[activePhotoIndex];
    if (!user || currentMoment?.authorId !== user.id) return;

    setLightboxError(null);
    try {
      await deleteMomentMutation.mutateAsync(currentMoment.id);
    } catch (err: any) {
      setLightboxError(err?.message || t.moments.deleteMomentError);
      return;
    }

    const remainingMoments = selectedDayMoments.filter((moment) => moment.id !== currentMoment.id);
    setRemovedMomentIds((previousIds) => new Set([...previousIds, currentMoment.id]));
    setActiveCluster(null);
    setActivePhotoIndex(Math.max(0, Math.min(activePhotoIndex, remainingMoments.length - 1)));
    setLightboxSwapped(false);
    setConfirmDeleteLightbox(false);
    setSelectedDayMoments(remainingMoments.length ? remainingMoments : null);
  };

  const weekdays = [
    t.moments.weekdayMon,
    t.moments.weekdayTue,
    t.moments.weekdayWed,
    t.moments.weekdayThu,
    t.moments.weekdayFri,
    t.moments.weekdaySat,
    t.moments.weekdaySun,
  ];

  return (
    <section
      aria-label={t.moments.myMomentsTitle}
      className="relative flex h-full w-full flex-1 flex-col overflow-hidden bg-circle-canvas dark:bg-circle-dark-canvas select-none"
    >
      <div className="pointer-events-none absolute inset-x-0 top-16 z-30 flex justify-center lg:top-4">
        <div
          role="group"
          aria-label={t.moments.myMomentsTitle}
          className="pointer-events-auto inline-flex items-center rounded-full border border-circle-hairline/80 bg-white/92 p-1 shadow-sm backdrop-blur-xl dark:border-white/12 dark:bg-circle-dark-surface/90"
        >
          {([
            { mode: 'month', Icon: Calendar, label: t.moments.timeMode },
            { mode: 'map', Icon: MapIcon, label: t.moments.locationMode },
          ] as const).map(({ mode, Icon, label }) => (
            <button
              key={mode}
              type="button"
              onClick={() => setViewMode(mode)}
              aria-pressed={viewMode === mode}
              className={`inline-flex cursor-pointer items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-bold transition-colors active:scale-95 focus-visible:outline focus-visible:outline-2 focus-visible:outline-circle-primary ${
                viewMode === mode
                  ? 'bg-circle-primary text-circle-charcoal shadow-xs'
                  : 'text-circle-slate hover:text-circle-charcoal dark:text-circle-dark-muted dark:hover:text-circle-dark-text'
              }`}
            >
              <Icon className="h-3.5 w-3.5" aria-hidden="true" />
              {label}
            </button>
          ))}
        </div>
      </div>

      {isHistoryError && (
        <div className="mx-auto flex w-full max-w-2xl flex-wrap items-center justify-between gap-x-3 px-4 pt-14 text-sm sm:px-6">
          <p role="alert">{historyError?.message || t.common.unknownError}</p>
          <button type="button" className="min-h-11 font-semibold text-circle-primary"
            onClick={() => void refetchHistory()}>
            {t.common.retry}
          </button>
        </div>
      )}
      {processingMoments.length > 0 && (
        <div className={`mx-auto flex w-full max-w-2xl flex-col gap-2 px-4 sm:px-6 ${isHistoryError ? 'pt-2' : 'pt-14'}`} role="status">
          {processingMoments.map((moment) => (
            <div key={moment.id} className="flex items-center justify-between gap-3 rounded-xl border border-circle-hairline px-3 py-2 text-sm dark:border-circle-dark-hairline">
              <span>{moment.processingStatus === 'FAILED' ? t.moments.processingFailed : t.moments.processing}</span>
              {moment.processingStatus === 'FAILED' && (
                <div className="flex flex-wrap justify-end gap-x-3">
                  <button type="button" disabled={retryProcessing.isPending || deleteMomentMutation.isPending}
                    className="min-h-11 font-semibold text-circle-primary"
                    onClick={() => retryProcessing.mutate(moment.id)}>
                    {t.moments.retryProcessing}
                  </button>
                  <button type="button" disabled={retryProcessing.isPending || deleteMomentMutation.isPending}
                    className="min-h-11 min-w-11 font-semibold text-circle-danger dark:text-circle-dark-danger"
                    onClick={() => {
                      deleteMomentMutation.reset();
                      setFailedMomentToDelete(moment.id);
                    }}>
                    {t.common.delete}
                  </button>
                </div>
              )}
            </div>
          ))}
          <ConfirmModal
            isOpen={failedMomentToDelete !== null}
            title={t.moments.deleteTitle}
            description={t.moments.deleteConfirm}
            confirmLabel={t.common.delete}
            isLoading={deleteMomentMutation.isPending}
            onClose={() => setFailedMomentToDelete(null)}
            onConfirm={() => {
              if (!failedMomentToDelete || deleteMomentMutation.isPending) return;
              deleteMomentMutation.mutate(failedMomentToDelete, { onSuccess: () => setFailedMomentToDelete(null) });
            }}
          >
            {deleteMomentMutation.isError && <p role="alert" className="text-circle-danger dark:text-circle-dark-danger">{t.moments.deleteMomentError}</p>}
          </ConfirmModal>
        </div>
      )}
      {viewMode === 'month' && (
        <div ref={calendarScrollRef} className="custom-scrollbar flex min-h-0 w-full flex-1 flex-col items-center overflow-y-auto px-4 pb-4 pt-28 sm:px-6 lg:pt-16">
          <div className="w-full max-w-2xl shrink-0 space-y-8 pb-20">
            {hasNextPage && (
              <button
                type="button"
                disabled={isFetchingNextPage}
                onClick={() => void fetchNextPage()}
                className="mx-auto block rounded-full px-4 py-2 text-sm font-semibold text-circle-primary disabled:opacity-60"
              >
                {isFetchingNextPage ? t.common.loading : t.moments.loadMore}
              </button>
            )}
            {monthlyCalendars.map((cal) => (
              <div
                key={cal.key}
                id={`month-${cal.key}`}
                className="bg-white dark:bg-circle-dark-surface rounded-3xl p-5 sm:p-6 border border-circle-hairline dark:border-circle-dark-hairline shadow-sm"
              >
                {/* Month Card Header */}
                <div className="flex items-center justify-between pb-4 border-b border-circle-hairline dark:border-circle-dark-hairline mb-4">
                  <div>
                    <h3 className="text-base sm:text-lg font-bold text-circle-charcoal dark:text-circle-dark-text">
                      {cal.label}
                    </h3>
                    <p className="text-xs text-circle-slate dark:text-circle-dark-muted">
                      {cal.daysWithPhotosCount} {t.moments.activeDaysUnit} • {cal.totalPhotos} {t.moments.momentsUnit}
                    </p>
                  </div>
                </div>

                {/* 7-Column Weekday Header */}
                <div className="grid grid-cols-7 gap-2 mb-2">
                  {weekdays.map((wd, wIdx) => (
                    <div
                      key={wIdx}
                      className={`text-center text-[11px] font-bold ${
                        wIdx === 6
                          ? 'text-circle-sage dark:text-circle-dark-primary'
                          : 'text-circle-slate/70 dark:text-circle-dark-muted/70'
                      }`}
                    >
                      {wd}
                    </div>
                  ))}
                </div>

                {/* 7-Column Days Grid */}
                <div className="grid grid-cols-7 gap-2">
                  {/* Empty padding cells for start of month */}
                  {Array.from({ length: cal.startDayIndex }).map((_, padIdx) => (
                    <div key={`pad-${padIdx}`} className="aspect-square" />
                  ))}

                  {/* Actual Month Days */}
                  {cal.days.map((dayItem) => {
                    const dayDate = new Date(cal.year, cal.month - 1, dayItem.day);
                    const isToday = dayDate.toDateString() === today.toDateString();
                    const hasPhotos = dayItem.moments.length > 0;
                    const latestPhoto = hasPhotos ? dayItem.moments[0] : null;
                    const mainUrl = latestPhoto?.mainUrl;
                    const isPartOfStreak = Boolean(dayItem.isPartOfStreak);
                    const isVideoDay =
                      latestPhoto?.mediaType === 'VIDEO' ||
                      mainUrl?.endsWith('.webm') ||
                      mainUrl?.endsWith('.mp4') ||
                      mainUrl?.includes('/video/');

                    if (!hasPhotos) {
                      return (
                        <div
                          key={`day-${dayItem.day}`}
                          aria-current={isToday ? 'date' : undefined}
                          className={`flex aspect-square flex-col items-center justify-center rounded-2xl border p-1 ${
                            isToday
                              ? 'border-circle-primary text-circle-sage dark:border-circle-dark-primary dark:text-circle-dark-primary'
                              : 'border-circle-hairline/60 text-circle-slate/50 dark:border-circle-dark-hairline/60 dark:text-circle-dark-muted/50'
                          } bg-circle-canvas/30 dark:bg-circle-dark-canvas/30`}
                        >
                          <span className="text-xs font-semibold">{dayItem.day}</span>
                          <span className="w-1 h-1 rounded-full bg-circle-hairline dark:bg-circle-dark-hairline mt-1" />
                        </div>
                      );
                    }

                    return (
                      <div
                        key={`day-${dayItem.day}`}
                        className={`group relative aspect-square rounded-2xl ${
                          isToday ? 'ring-2 ring-circle-primary dark:ring-circle-dark-primary' : ''
                        }`}
                      >
                        {/* Streak connector bridge to the right cell */}
                        {dayItem.connectsRight && (cal.startDayIndex + dayItem.day - 1) % 7 !== 6 && (
                          <div
                            className="absolute top-1/2 -right-2.5 w-3 h-1 -translate-y-1/2 bg-circle-primary z-10 pointer-events-none"
                            style={{ borderRadius: '2px' }}
                          />
                        )}

                        {/* Foreground Top Photo/Video Thumbnail */}
                        <button
                          type="button"
                          aria-current={isToday ? 'date' : undefined}
                          aria-label={new Intl.DateTimeFormat(locale, { dateStyle: 'full' }).format(dayDate)}
                          onClick={() => {
                            setLightboxSwapped(false);
                            setConfirmDeleteLightbox(false);
                            setLightboxError(null);
                            setActivePhotoIndex(0);
                            setSelectedDayMoments([...dayItem.moments].reverse());
                          }}
                          className={`relative w-full h-full rounded-2xl overflow-hidden cursor-pointer transition-transform active:scale-95 hover:scale-105 shadow-sm ${
                            isPartOfStreak && !isToday
                              ? 'ring-2 ring-circle-success ring-offset-1 dark:ring-offset-circle-dark-surface'
                              : 'border border-circle-hairline dark:border-circle-dark-hairline'
                          }`}
                        >
                          {mainUrl ? (
                            isVideoDay ? (
                              <video
                                src={mainUrl}
                                autoPlay
                                loop
                                muted
                                playsInline
                                className="w-full h-full object-cover"
                              />
                            ) : (
                              <NextImage unoptimized width={960} height={960}
                                src={toThumbnailPreviewUrl(mainUrl, 'thumb') ?? mainUrl}
                                alt=""
                                className="w-full h-full object-cover"
                                loading="lazy"
                                onError={(e) => {
                                  if (mainUrl && e.currentTarget.src !== mainUrl) {
                                    e.currentTarget.src = mainUrl;
                                  }
                                }}
                              />
                            )
                          ) : (
                            <div className="w-full h-full flex items-center justify-center bg-circle-wash dark:bg-circle-dark-canvas text-circle-slate dark:text-circle-dark-muted">
                              <ImageIcon className="h-4 w-4" />
                            </div>
                          )}

                          {/* Streak Flame Indicator at Top Left */}
                          {isPartOfStreak && (
                            <div className="absolute top-1 left-1 p-0.5 rounded-full bg-circle-primary text-circle-charcoal shadow-xs z-10">
                              <Flame className="h-2.5 w-2.5 fill-circle-charcoal" />
                            </div>
                          )}
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>
            ))}

            {/* Basic Summary Row at bottom */}
            <div className="flex items-center justify-center gap-3 pt-2">
              <div className="flex items-center gap-2 px-4 py-2 rounded-2xl bg-white dark:bg-circle-dark-surface border border-circle-hairline dark:border-circle-dark-hairline text-circle-charcoal dark:text-circle-dark-text text-xs font-bold shadow-xs">
                <ImageIcon className="h-4 w-4 text-circle-sage dark:text-circle-dark-primary" />
                <span>{myMoments.length} {t.moments.momentsUnit}</span>
              </div>

              <div className="flex items-center gap-2 px-4 py-2 rounded-2xl bg-white dark:bg-circle-dark-surface border border-circle-hairline dark:border-circle-dark-hairline text-circle-charcoal dark:text-circle-dark-text text-xs font-bold shadow-xs">
                <Flame className={`h-4 w-4 ${latestStreakKeysSet.size >= 2 ? 'text-circle-danger fill-circle-danger' : 'text-circle-slate dark:text-circle-dark-muted'}`} />
                <span>{latestStreakKeysSet.size} {t.moments.daysStreakUnit}</span>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* =========================================================================
          MODE 2: BẢN ĐỒ ALBUM TƯƠNG TÁC (PLACES MAP)
         ========================================================================= */}
      {viewMode === 'map' && (
        <div className="flex-1 w-full h-full flex flex-col relative overflow-hidden">
          <div className="relative min-h-0 w-full flex-1 overflow-hidden">
            <MomentPlacesMap
              clusters={clusters}
              selectedCluster={activeCluster}
              onSelectCluster={setActiveCluster}
              onViewClusterMoments={(clusterMoments) => {
                setLightboxSwapped(false);
                setConfirmDeleteLightbox(false);
                setLightboxError(null);
                setActivePhotoIndex(0);
                setSelectedDayMoments(clusterMoments);
              }}
              locale={locale}
            />
            {clusters.length === 0 && (
              <div className="pointer-events-none absolute bottom-24 left-4 z-20">
                <div className="glass px-3.5 py-2 rounded-2xl border border-circle-hairline dark:border-circle-dark-hairline flex items-center gap-2 text-xs font-medium text-circle-slate dark:text-circle-dark-muted shadow-md">
                  <MapPin className="h-3.5 w-3.5 shrink-0" />
                  <span>{t.moments.noLocationMoments}</span>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* =========================================================================
          FULL-SCREEN PHOTO DETAIL LIGHTBOX MODAL (Shared MediaPreviewModal Shell)
         ========================================================================= */}
      {selectedDayMoments && selectedDayMoments.length > 0 && (() => {
        const currentMoment = selectedDayMoments[activePhotoIndex]!;
        const { mainUrl, pipUrl, cornerIndex } = parseMomentPhotos(currentMoment.photoUrl);
        const displayMain = lightboxSwapped ? pipUrl || mainUrl : mainUrl;
        const displayPip = lightboxSwapped ? mainUrl : pipUrl;
        const activeCornerIndex = lightboxPipCorners[currentMoment.id] ?? cornerIndex;
        const isMainVideo =
          currentMoment.mediaType === 'VIDEO' ||
          displayMain?.endsWith('.webm') ||
          displayMain?.endsWith('.mp4') ||
          displayMain?.includes('/video/');
        const locInfo = resolveMomentLocation(
          currentMoment,
          activePhotoIndex,
          isDark,
          t.moments.capturedLocation,
        );
        const createdDate = new Date(currentMoment.createdAt);
        const formattedTime = momentTimeFormatter.format(createdDate);
        const formattedDate = momentDateFormatter.format(createdDate);

        const closeLightbox = () => {
          if (deleteMomentMutation.isPending) return;
          if (confirmDeleteLightbox) {
            setConfirmDeleteLightbox(false);
            return;
          }
          setLightboxError(null);
          setSelectedDayMoments(null);
        };

        const goPrev =
          !deleteMomentMutation.isPending && activePhotoIndex > 0
            ? () => {
                setLightboxSwapped(false);
                setConfirmDeleteLightbox(false);
                setLightboxError(null);
                setActivePhotoIndex((prev) => Math.max(prev - 1, 0));
              }
            : undefined;

        const goNext =
          !deleteMomentMutation.isPending && activePhotoIndex < selectedDayMoments.length - 1
            ? () => {
                setLightboxSwapped(false);
                setConfirmDeleteLightbox(false);
                setLightboxError(null);
                setActivePhotoIndex((prev) => Math.min(prev + 1, selectedDayMoments.length - 1));
              }
            : undefined;

        return (
          <MediaPreviewModal
            isOpen={true}
            onClose={closeLightbox}
            url={displayMain}
            fileName={`moment-${currentMoment.id}.${isMainVideo ? 'webm' : 'jpg'}`}
            contentMaxWidthClass="max-w-lg"
            contentStyle={{ maxWidth: 'min(100%, calc(100dvh - 180px))' }}
            showDownload={false}
            onPrev={goPrev}
            onNext={goNext}
            prevLabel={t.moments.prevStory}
            nextLabel={t.moments.nextStory}
            headerContent={
              <div className="min-w-0 text-white px-3 py-1.5 rounded-full bg-white/10 backdrop-blur-md border border-white/10">
                <p className="text-xs sm:text-sm font-bold truncate">
                  {formattedTime}, {formattedDate}
                </p>
              </div>
            }
            headerActions={
              !confirmDeleteLightbox && (
                <MomentActionsMenu
                  key={currentMoment.id}
                  momentId={currentMoment.id}
                  mainUrl={displayMain}
                  pipUrl={displayPip}
                  corner={activeCornerIndex}
                  caption={currentMoment.caption}
                  isVideo={isMainVideo}
                  onRemove={() => setConfirmDeleteLightbox(true)}
                  onSaveError={() => setLightboxError(t.moments.saveToDeviceError)}
                />
              )
            }
            subHeader={
              <>
                {confirmDeleteLightbox && (
                  <div className="w-full mb-3 flex items-center justify-between gap-2 rounded-2xl bg-circle-danger/20 border border-circle-danger/40 px-3.5 py-2 text-xs text-circle-danger">
                    <span className="min-w-0 flex-1">
                      {t.moments.deleteForeverConfirm}
                    </span>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={handleConfirmDeleteCurrentLightboxMoment}
                        disabled={deleteMomentMutation.isPending}
                        className="rounded-full bg-circle-danger hover:bg-circle-danger text-white px-3 py-1 font-bold transition-colors"
                      >
                        {t.common.delete}
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteLightbox(false)}
                        disabled={deleteMomentMutation.isPending}
                        className="rounded-full bg-white/10 hover:bg-white/20 text-white px-3 py-1 font-semibold transition-colors"
                      >
                        {t.common.cancel}
                      </button>
                    </div>
                  </div>
                )}

                {lightboxError && (
                  <div className="w-full mb-3 flex items-center justify-between gap-2 rounded-2xl bg-circle-danger/20 border border-circle-danger/40 px-3.5 py-2 text-xs text-circle-danger">
                    <div className="flex items-center gap-1.5 min-w-0">
                      <AlertCircle className="h-4 w-4 shrink-0" />
                      <span className="truncate">{lightboxError}</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => setLightboxError(null)}
                      aria-label={t.common.dismiss}
                      className="p-0.5 hover:text-white"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </div>
                )}
              </>
            }
            footer={
              <div className="h-[70px]">
                {locInfo && (
                  <div className="w-full flex items-center gap-3 p-3 rounded-2xl bg-white/10 backdrop-blur-md border border-white/10 text-white">
                    <NextImage unoptimized width={44} height={44}
                      src={locInfo.staticMapUrl}
                      alt=""
                      className="h-11 w-11 rounded-xl object-cover shrink-0 border border-white/20"
                      onError={(e) => {
                        (e.currentTarget as HTMLImageElement).style.display = 'none';
                      }}
                    />
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-1.5 font-bold text-xs truncate">
                        <MapPin className="h-3.5 w-3.5 text-circle-dark-primary shrink-0" />
                        <span className="truncate">{locInfo.name}</span>
                      </div>
                      <p className="text-[11px] text-white/70 truncate mt-0.5">
                        {locInfo.address}
                      </p>
                    </div>
                  </div>
                )}
              </div>
            }
          >
            <div className="relative aspect-square w-full shrink-0 overflow-hidden rounded-3xl bg-stone-900 border border-stone-800 dark:border-stone-700/60 shadow-2xl select-none">
              {isMainVideo ? (
                <video
                  key={displayMain}
                  src={displayMain}
                  autoPlay
                  loop
                  muted
                  playsInline
                  className="w-full h-full object-cover"
                />
              ) : (
                <NextImage unoptimized width={960} height={960}
                  key={displayMain}
                  src={displayMain}
                  alt=""
                  className="w-full h-full object-cover"
                />
              )}

              {/* Dual Camera PiP Floating Thumbnail - matching DailyMomentsFeed */}
              {displayPip && (
                <MomentPipView
                  key={`${currentMoment.id}-${lightboxSwapped ? 'swapped' : 'normal'}`}
                  pipUrl={displayPip}
                  initialCornerIndex={activeCornerIndex}
                  onSwap={() => setLightboxSwapped((prev) => !prev)}
                  onCornerChange={(newCorner) =>
                    setLightboxPipCorners((prev) => ({
                      ...prev,
                      [currentMoment.id]: newCorner,
                    }))
                  }
                />
              )}

              {/* Gradient Overlay for Caption readability */}
              <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-transparent pointer-events-none" />

              {/* Caption Overlay - matching DailyMomentsFeed */}
              {currentMoment.caption && (
                <div className="absolute bottom-3 inset-x-3 flex justify-center pointer-events-none z-30">
                  <div className="bg-black/70 backdrop-blur-md text-white text-xs sm:text-sm font-semibold px-4 py-2 rounded-2xl max-w-[92%] text-center border border-white/15 shadow-md">
                    {currentMoment.caption}
                  </div>
                </div>
              )}
            </div>
          </MediaPreviewModal>
        );
      })()}
    </section>
  );
};
