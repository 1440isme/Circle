import React, { useState, useMemo, useRef } from 'react';
import {
  View,
  StyleSheet,
  TouchableOpacity,
  useWindowDimensions,
  Image as RNImage,
  FlatList,
  ScrollView,
  ActivityIndicator,
} from 'react-native';
import { Text } from '../ui/UserTypography';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { WebView } from 'react-native-webview';
import {
  X,
  Calendar,
  Map as MapIcon,
  MapPin,
  LocateFixed,
  ImageIcon,
  ChevronLeft,
  ChevronRight,
  Flame,
  Trash2,
  Download,
  MoreHorizontal,
} from 'lucide-react-native';
import { useThemeStore } from '../../stores/theme.store';
import { useLanguageStore } from '../../stores/language.store';
import { useAuthStore } from '../../stores/auth.store';
import { useMyMomentsQuery, useDeleteMomentMutation, useRetryMomentProcessingMutation } from '../../hooks/use-circle-queries';
import { MomentEntity } from '@circle/types';
import { getCurrentMomentStreak, getMomentDayKey, parseMomentPhotoParts, getMomentOsmTileUrl, resolveMomentLocationData, isMomentVideoUrl } from '@circle/shared';
import { resolveMobileMediaUrl } from '../../services/api';
import { MomentVideoPlayer } from './MomentVideoPlayer';
import { MobileTransferProgressBanner } from '../ui/MobileTransferProgressBanner';
import { MobileConfirmModal } from '../ui/MobileConfirmModal';
import { getGlassTheme } from '../../constants/glass-theme';
import { MobileMediaPreview, mobilePreviewActionStyle } from '../ui/MobileMediaPreview';
import { styles } from './moment-history.styles';

import { MOBILE_PALETTE } from '../../constants/theme';

export interface MomentImageSelection {
  mainUrl: string;
  pipUrl: string | null;
  cornerIndex: number;
  caption: string | null;
  mediaType?: MomentEntity['mediaType'];
  photoLibraryVideoUrl?: string;
}

export type MomentSaveResult = 'saved' | 'savedSingle' | 'savedDual' | 'dualFailed' | 'permissionDenied' | 'downloadFailed' | 'videoNotReady' | 'failed';

interface MomentHistoryViewProps {
  circleId: string;
  joinedAt?: string;
  bottomClearance: number;
  viewMode?: 'month' | 'map';
  onViewModeChange?: (mode: 'month' | 'map') => void;
  onSaveImage: (selection: MomentImageSelection) => Promise<MomentSaveResult>;
  saveProgress?: number | null;
}

interface MomentLocation {
  id: string;
  moment: MomentEntity;
  name: string;
  address: string;
  lat: number;
  lng: number;
  xRatio: number;
  yRatio: number;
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

function parseDualPhotos(rawUrl?: string | null): { mainUrl: string; pipUrl: string | null; cornerIndex: number } {
  const { mainPart, pipPart, cornerIndex } = parseMomentPhotoParts(rawUrl);
  return {
    mainUrl: resolveMobileMediaUrl(mainPart),
    pipUrl: pipPart ? resolveMobileMediaUrl(pipPart) : null,
    cornerIndex,
  };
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

  const { mainUrl, pipUrl, cornerIndex } = parseDualPhotos(photoUrl);

  return {
    ...it,
    id,
    photoUrl,
    mainUrl,
    pipUrl,
    cornerIndex,
    dateObj: validDate,
    createdAt: validDate.toISOString(),
    caption: it.caption || '',
    reactions: it.reactions || [],
  };
}

const MAPBOX_TOKEN = process.env.EXPO_PUBLIC_MAPBOX_TOKEN || '';

export function getOsmTileUrl(
  lat: number,
  lng: number,
  zoom: number = 15,
  isDark: boolean = false,
): string {
  return getMomentOsmTileUrl(lat, lng, zoom, isDark, MAPBOX_TOKEN);
}

function resolveMomentLocation(
  m: any,
  _fallbackIndex: number = 0,
  opts?: {
    fallbackName?: string;
    fallbackAddress?: string;
    isDark?: boolean;
    locale?: string;
  },
) {
  return resolveMomentLocationData(
    m,
    Boolean(opts?.isDark),
    opts?.fallbackName || '',
    MAPBOX_TOKEN,
  );
}

export const MomentHistoryView: React.FC<MomentHistoryViewProps> = ({
  circleId,
  joinedAt,
  bottomClearance,
  viewMode: controlledViewMode,
  onViewModeChange,
  onSaveImage,
  saveProgress = null,
}) => {
  const { colors, resolvedTheme, uiStyle } = useThemeStore();
  const { locale, t } = useLanguageStore();
  const isDark = resolvedTheme === 'dark';
  const glass = getGlassTheme(isDark, uiStyle);
  const dateLocale = locale === 'vi' ? 'vi-VN' : 'en-US';
  const now = new Date();
  const today = now.toDateString();
  const todayKey = getMomentDayKey(now);
  const currentMonthKey = todayKey.slice(0, 7);
  const { width: screenWidth } = useWindowDimensions();
  const { bottom: bottomInset } = useSafeAreaInsets();
  const user = useAuthStore((s) => s.user);

  const [internalViewMode, setInternalViewMode] = useState<'month' | 'map'>('month');
  const viewMode = controlledViewMode !== undefined ? controlledViewMode : internalViewMode;
  const setViewMode = onViewModeChange || setInternalViewMode;
  const [selectedDayMoments, setSelectedDayMoments] = useState<any[] | null>(null);
  const [activePhotoIndex, setActivePhotoIndex] = useState<number>(0);
  const [controlsBottom, setControlsBottom] = useState(48);
  const positionCalendarAtEnd = useRef(true);
  const calendarSize = useRef({ contentHeight: 0, viewportHeight: 0 });
  const scrollCalendarToEnd = () => {
    const { contentHeight, viewportHeight } = calendarSize.current;
    if (positionCalendarAtEnd.current && viewportHeight > 0 && contentHeight > viewportHeight) {
      calendarList.current?.scrollToOffset({ offset: contentHeight - viewportHeight, animated: false });
    }
  };
  const [activeCluster, setActiveCluster] = useState<MapClusterPin | null>(null);
  const [lightboxActionsOpen, setLightboxActionsOpen] = useState(false);
  const [saveNotice, setSaveNotice] = useState<string | null>(null);
  const [lightboxSwapped, setLightboxSwapped] = useState<boolean>(false);
  const [confirmLightboxDelete, setConfirmLightboxDelete] = useState(false);
  const [lightboxActionError, setLightboxActionError] = useState<string | null>(null);
  const [isLightboxProcessing, setIsLightboxProcessing] = useState<boolean>(false);
  const webViewRef = useRef<WebView>(null);
  const selectedMapPinId = useRef<string | null>(null);

  const selectMapCluster = (cluster: MapClusterPin | null) => {
    selectedMapPinId.current = cluster?.id ?? null;
    setActiveCluster(cluster);
    webViewRef.current?.injectJavaScript(
      `window.selectPin?.(${JSON.stringify(selectedMapPinId.current)}); true;`,
    );
  };

  // Queries
  const {
    data: myServerMoments,
    hasNextPage,
    fetchNextPage,
    isFetchingNextPage,
    isPending,
    isError,
    error,
    refetch,
  } = useMyMomentsQuery(user?.id, circleId);
  const circleMoments = useMemo(() => myServerMoments?.filter((moment) =>
    moment.visibilities?.some((visibility) => visibility.circleId === circleId),
  ) ?? [], [myServerMoments, circleId]);
  const retryProcessing = useRetryMomentProcessingMutation();
  const processingMoments = circleMoments.filter(({ processingStatus }) =>
    processingStatus === 'PROCESSING' || processingStatus === 'FAILED',
  );
  const showRequestStatus = Boolean(user?.id && (isPending || isError));
  const showHistoryStatus = showRequestStatus || processingMoments.length > 0;
  const deleteMomentMutation = useDeleteMomentMutation();
  const [failedMomentToDelete, setFailedMomentToDelete] = useState<string | null>(null);

  const currentLightboxMoment =
    selectedDayMoments && selectedDayMoments.length > 0
      ? selectedDayMoments[activePhotoIndex]
      : null;

  const closeLightbox = () => {
    if (isLightboxProcessing) return;
    setSelectedDayMoments(null);
    setLightboxActionsOpen(false);
    setSaveNotice(null);
    setConfirmLightboxDelete(false);
    setLightboxActionError(null);
    setIsLightboxProcessing(false);
  };

  const handleRequestDeleteCurrentLightboxMoment = () => {
    if (!user || currentLightboxMoment?.authorId !== user.id) return;
    setLightboxActionError(null);
    setConfirmLightboxDelete(true);
  };

  const handleConfirmLightboxAction = async () => {
    if (!selectedDayMoments || !user || currentLightboxMoment?.authorId !== user.id || !confirmLightboxDelete || isLightboxProcessing) return;

    setIsLightboxProcessing(true);
    setLightboxActionError(null);
    try {
      await deleteMomentMutation.mutateAsync(currentLightboxMoment.id);

      const remaining = selectedDayMoments.filter((moment) => moment.id !== currentLightboxMoment.id);
      setSelectedDayMoments(remaining.length ? remaining : null);
      setActivePhotoIndex(Math.max(0, Math.min(activePhotoIndex, remaining.length - 1)));
      setConfirmLightboxDelete(false);
      setLightboxSwapped(false);
      selectMapCluster(null);
    } catch (error) {
      setLightboxActionError(error instanceof Error ? error.message : t.moments.deleteMomentError);
    } finally {
      setIsLightboxProcessing(false);
    }
  };

  const myMoments = useMemo(() => {
    if (!user?.id) return [];

    const moments = new Map<string, NonNullable<ReturnType<typeof normalizeMoment>>>();
    for (const item of circleMoments) {
      if (item.processingStatus && item.processingStatus !== 'READY') continue;
      if (item?.authorId !== user.id) continue;
      const moment = normalizeMoment(item);
      if (moment?.mainUrl) moments.set(moment.id, moment);
    }
    return Array.from(moments.values()).sort((a, b) => b.dateObj.getTime() - a.dateObj.getTime());
  }, [circleMoments, user?.id]);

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
    const getMonthKey = (date: Date) => getMomentDayKey(date).slice(0, 7);
    const joinDate = joinedAt ? new Date(joinedAt) : undefined;
    const hasJoinDate = joinDate !== undefined && Number.isFinite(joinDate.getTime());
    const firstMonthKey = hasJoinDate
      ? getMonthKey(joinDate)
      : myMoments.reduce((earliest, moment) => {
          const monthKey = getMonthKey(moment.dateObj);
          return monthKey < earliest ? monthKey : earliest;
        }, currentMonthKey);
    const currentYear = Number(currentMonthKey.slice(0, 4));
    const currentMonth = Number(currentMonthKey.slice(5, 7));
    const month = new Date(currentYear, currentMonth - 1, 1);
    const momentsByMonth = new Map<string, typeof myMoments>();
    momentsByMonth.set(currentMonthKey, []);
    month.setMonth(month.getMonth() - 1);
    while (getMonthKey(month) >= firstMonthKey) {
      momentsByMonth.set(getMonthKey(month), []);
      month.setMonth(month.getMonth() - 1);
    }
    for (const moment of myMoments) {
      momentsByMonth.get(getMonthKey(moment.dateObj))?.push(moment);
    }

    return Array.from(momentsByMonth).reverse().map(([key, monthMoments]) => {
      const [yStr, mStr] = key.split('-');
      const year = Number.parseInt(yStr, 10);
      const month = Number.parseInt(mStr, 10);
      const label = t.moments.monthYearFormat
        .replace('{month}', String(month))
        .replace('{year}', String(year));

      const totalDays = new Date(year, month, 0).getDate();
      // Monday = index 0
      const startDayIndex = (new Date(year, month - 1, 1).getDay() + 6) % 7;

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

        const currentKey = year + '-' + String(month).padStart(2, '0') + '-' + String(dayNum).padStart(2, '0');
        const nextKey = nextDateObj.getFullYear() + '-' + String(nextDateObj.getMonth() + 1).padStart(2, '0') + '-' + String(nextDateObj.getDate()).padStart(2, '0');

        // CHá»ˆ THUá»˜C STREAK Náº¾U THUá»˜C CHUá»–I Má»šI NHáº¤T
        const isPartOfStreak = latestStreakKeysSet.size > 1 && hasPhotos && latestStreakKeysSet.has(currentKey);
        // CHá»ˆ Ná»I Cáº¦U SANG PHáº¢I Náº¾U Cáº¢ HÃ”M NAY VÃ€ HÃ”M SAU Äá»€U THUá»˜C CHUá»–I Má»šI NHáº¤T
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
  }, [myMoments, latestStreakKeysSet, currentMonthKey, joinedAt, t]);
  const calendarList = useRef<FlatList<(typeof monthlyCalendars)[number]>>(null);

  // Assign location coordinates only to moments that have real GPS metadata
  const momentsWithLocations: MomentLocation[] = useMemo(() => {
    const result: MomentLocation[] = [];
    myMoments.forEach((m) => {
      const loc = resolveMomentLocation(m, 0, {
        fallbackName: t.moments.capturedLocation,
        fallbackAddress: t.moments.capturedAreaFallback,
        isDark,
        locale,
      });
      if (!loc) return;
      const x = Math.min(Math.max((loc.lng - 105.0) / 4.0, 0.15), 0.85);
      const y = Math.min(Math.max((22.0 - loc.lat) / 12.0, 0.15), 0.85);
      result.push({
        id: m.id,
        moment: m,
        name: loc.name,
        address: loc.address,
        lat: loc.lat,
        lng: loc.lng,
        xRatio: x,
        yRatio: y,
      });
    });
    return result;
  }, [myMoments, isDark, locale, t]);

  // Filtered moments on map by month
  // Group moments into location clusters for map view (Apple Photos Places style)
  const clusters = useMemo<MapClusterPin[]>(() => {
    const map = new Map<string, MapClusterPin>();
    momentsWithLocations.forEach((item) => {
      const key = `${item.name}-${item.lat.toFixed(3)}-${item.lng.toFixed(3)}`;
      const rawPinSrc =
        item.moment.photoUrl ||
        (item.moment as any)?.imageUrl ||
        (item.moment as any)?.mediaUrl;
      const { mainUrl } = parseDualPhotos(rawPinSrc);

      if (!map.has(key)) {
        map.set(key, {
          id: item.id,
          name: item.name,
          address: item.address,
          lat: item.lat,
          lng: item.lng,
          thumbUrl: mainUrl,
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

  // Leaflet HTML template for OpenStreetMap tiles map
  const mapHtml = useMemo(() => {
    const pinsData = JSON.stringify(
      clusters.map((c) => ({
        id: c.id,
        lat: c.lat,
        lng: c.lng,
        name: c.name,
        address: c.address,
        thumbUrl: c.thumbUrl,
        count: c.count,
      }))
    );

    return `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=5.0, user-scalable=yes" />
  <link rel="stylesheet" href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css" />
  <script src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js"></script>
  <style>
    * { margin: 0; padding: 0; box-sizing: border-box; }
    html, body {
      width: 100%;
      height: 100%;
      position: absolute;
      top: 0;
      left: 0;
      right: 0;
      bottom: 0;
      overflow: hidden;
      background: ${isDark ? '${MOBILE_PALETTE.token_131316}' : '${MOBILE_PALETTE.surfaceLight}'};
    }
    #map {
      width: 100%;
      height: 100%;
      position: absolute;
      top: 0;
      left: 0;
      right: 0;
      bottom: 0;
    }
    .leaflet-control-attribution { display: none !important; }
    .leaflet-control-zoom { display: none !important; }
    .custom-pin-container { background: none !important; border: none !important; }
    .photo-pin-marker {
      display: flex;
      flex-direction: column;
      align-items: center;
      cursor: pointer;
      user-select: none;
      -webkit-user-select: none;
      transition: transform 0.15s cubic-bezier(0.34, 1.56, 0.64, 1);
    }
    .photo-pin-marker:active {
      transform: scale(0.92);
    }
    .photo-pin-bubble {
      width: 44px;
      height: 44px;
      border-radius: 14px;
      border: 2.5px solid ${MOBILE_PALETTE.white};
      background: ${MOBILE_PALETTE.white};
      box-shadow: 0 4px 14px rgba(0,0,0,0.35);
      position: relative;
      overflow: hidden;
      display: flex;
      align-items: center;
      justify-content: center;
    }
    .photo-pin-bubble.selected {
      border-color: ${colors.sage};
      box-shadow: 0 0 0 3px ${colors.sage}50, 0 6px 18px rgba(0,0,0,0.5);
      transform: scale(1.12);
    }
    .photo-pin-img {
      width: 100%;
      height: 100%;
      object-fit: cover;
      display: block;
    }
    .photo-pin-badge {
      position: absolute;
      top: -3px;
      right: -3px;
      background: rgba(19, 19, 22, 0.92);
      color: ${MOBILE_PALETTE.white};
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
      font-size: 10px;
      font-weight: 800;
      padding: 1px 4px;
      border-radius: 8px;
      border: 1px solid rgba(255,255,255,0.4);
      line-height: 12px;
    }
    .photo-pin-tail {
      width: 0;
      height: 0;
      border-left: 5px solid transparent;
      border-right: 5px solid transparent;
      border-top: 6px solid ${MOBILE_PALETTE.white};
      margin-top: -1px;
    }
    .photo-pin-bubble.selected + .photo-pin-tail {
      border-top-color: ${colors.sage};
    }
  </style>
</head>
<body>
  <div id="map"></div>
  <script>
    function startMap() {
      if (typeof L === 'undefined') {
        setTimeout(startMap, 60);
        return;
      }
      var map = L.map('map', {
        zoomControl: false,
        attributionControl: false,
        tap: true
      });

      var mapboxToken = '${MAPBOX_TOKEN}';
      var mapboxStyle = '${isDark ? 'dark-v11' : 'streets-v12'}';
      var cartoTheme = '${isDark ? 'dark_all' : 'light_all'}';
      var tileUrl = mapboxToken
        ? 'https://api.mapbox.com/styles/v1/mapbox/' + mapboxStyle + '/tiles/512/{z}/{x}/{y}@2x?access_token=' + mapboxToken
        : 'https://{s}.basemaps.cartocdn.com/' + cartoTheme + '/{z}/{x}/{y}@2x.png';

      L.tileLayer(tileUrl, {
        tileSize: mapboxToken ? 512 : 256,
        zoomOffset: mapboxToken ? -1 : 0,
        maxZoom: 20,
        attribution: ''
      }).addTo(map);

      function triggerInvalidate() {
        if (map) {
          map.invalidateSize();
        }
      }
      setTimeout(triggerInvalidate, 50);
      setTimeout(triggerInvalidate, 200);
      setTimeout(triggerInvalidate, 600);
      setTimeout(triggerInvalidate, 1500);
      window.addEventListener('resize', triggerInvalidate);
      window.triggerInvalidate = triggerInvalidate;

      var markersGroup = L.featureGroup().addTo(map);
      var currentMarkers = {};
      var rawPins = ${pinsData};

      function renderPins(pins, selectedId) {
        markersGroup.clearLayers();
        currentMarkers = {};

        if (!pins || pins.length === 0) {
          map.setView([10.8231, 106.6297], 13);
          return;
        }

        var bounds = [];
        pins.forEach(function(p) {
          var isSel = (p.id === selectedId);
          var badgeHtml = p.count > 1 ? '<span class="photo-pin-badge">+' + p.count + '</span>' : '';
          var html = '<div class="photo-pin-marker" id="pin-' + p.id + '">' +
                     '  <div class="photo-pin-bubble ' + (isSel ? 'selected' : '') + '">' +
                     '    <img class="photo-pin-img" src="' + p.thumbUrl + '" onerror="this.src=\\'data:image/svg+xml;utf8,<svg xmlns=\\\'http://www.w3.org/2000/svg\\\' width=\\\'44\\\' height=\\\'44\\\'><rect width=\\\'44\\\' height=\\\'44\\\' fill=\\\'%2394a3b8\\\'/></svg>\\'" />' +
                     badgeHtml +
                     '  </div>' +
                     '  <div class="photo-pin-tail"></div>' +
                     '</div>';

          var icon = L.divIcon({
            html: html,
            className: 'custom-pin-container',
            iconSize: [44, 50],
            iconAnchor: [22, 50]
          });

          var marker = L.marker([p.lat, p.lng], { icon: icon });
          marker.on('click', function(e) {
            L.DomEvent.stopPropagation(e);
            if (window.ReactNativeWebView) {
              window.ReactNativeWebView.postMessage(JSON.stringify({ type: 'SELECT_PIN', id: p.id }));
            }
          });

          marker.addTo(markersGroup);
          currentMarkers[p.id] = marker;
          bounds.push([p.lat, p.lng]);
        });

        if (bounds.length > 1) {
          map.fitBounds(bounds, { padding: [50, 50], maxZoom: 15 });
        } else if (bounds.length === 1) {
          map.setView(bounds[0], 14);
        }
      }

      function selectPin(id) {
        document.querySelectorAll('.photo-pin-bubble').forEach(function(el) {
          el.classList.remove('selected');
        });
        if (!id) return;
        var target = document.getElementById('pin-' + id);
        if (target) {
          var bubble = target.querySelector('.photo-pin-bubble');
          if (bubble) bubble.classList.add('selected');
        }
        if (currentMarkers[id]) {
          map.panTo(currentMarkers[id].getLatLng(), { animate: true, duration: 0.4 });
        }
      }

      function recenter() {
        if (markersGroup.getLayers().length > 0) {
          map.fitBounds(markersGroup.getBounds(), { padding: [50, 50], maxZoom: 15 });
        } else {
          map.setView([10.8231, 106.6297], 13);
        }
      }

      window.renderPins = renderPins;
      window.selectPin = selectPin;
      window.recenter = recenter;

      renderPins(rawPins, null);
      window.ReactNativeWebView?.postMessage(JSON.stringify({ type: 'MAP_READY' }));
    }
    startMap();
  </script>
</body>
</html>`;
  }, [clusters, isDark, colors.sage]);

  const handleWebViewMessage = (event: any) => {
    try {
      const data = JSON.parse(event.nativeEvent.data);
      if (data.type === 'MAP_READY') {
        webViewRef.current?.injectJavaScript(
          `window.selectPin?.(${JSON.stringify(selectedMapPinId.current)}); true;`,
        );
      } else if (data.type === 'SELECT_PIN') {
        const cluster = clusters.find((item) => item.id === data.id);
        if (cluster) selectMapCluster(cluster);
      }
    } catch {
      // Malformed content is ignored and the fallback is shown.
    }
  };

  // Calculate 7-column calendar day cell size dynamically from screenWidth
  const calendarGap = 6;
  const calendarPadding = 14;
  const cellWidth = Math.floor((screenWidth - calendarPadding * 2 - calendarGap * 6) / 7);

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
    <View style={[styles.container, { backgroundColor: colors.canvas }]}>
      <View pointerEvents="box-none" style={styles.floatingControls}
        onLayout={({ nativeEvent: { layout } }) => setControlsBottom(layout.y + layout.height)}>
        <View style={[styles.segmentedBar, { backgroundColor: glass.colors.glassBgSheet, borderColor: colors.hairline }]}>
          {([
            { mode: 'month', Icon: Calendar, label: t.moments.timeMode },
            { mode: 'map', Icon: MapIcon, label: t.moments.locationMode },
          ] as const).map(({ mode, Icon, label }) => {
            const selected = viewMode === mode;
            const color = selected ? colors.onPrimary : colors.subtle;
            return (
              <TouchableOpacity
                key={mode}
                accessibilityRole="button"
                accessibilityState={{ selected }}
                onPress={() => {
                  if (mode !== viewMode && mode === 'month') {
                    positionCalendarAtEnd.current = true;
                    calendarSize.current = { contentHeight: 0, viewportHeight: 0 };
                  }
                  setViewMode(mode);
                }}
                hitSlop={{ top: 6, bottom: 6 }}
                style={[styles.segmentBtn, selected && { backgroundColor: colors.primary }]}
              >
                <Icon size={14} color={color} />
                <Text style={[styles.segmentLabel, { color }]}>{label}</Text>
              </TouchableOpacity>
            );
          })}
        </View>
      </View>

      {/* =========================================================================
          MODE 1: CALENDAR GRID WITH STREAK CONNECTORS & STACK THUMBNAILS
         ========================================================================= */}
      {showRequestStatus && (
        <View style={{ paddingHorizontal: 14, paddingTop: controlsBottom + 8, alignItems: 'center' }}>
          <Text accessibilityLiveRegion="polite" style={{ color: colors.text }}>
            {isError ? error?.message || t.common.unknownError : t.common.loading}
          </Text>
          {isError && (
            <TouchableOpacity accessibilityRole="button" onPress={() => void refetch()}
              style={{ minHeight: 48, justifyContent: 'center' }}>
              <Text style={{ color: colors.primary }}>{t.common.retry}</Text>
            </TouchableOpacity>
          )}
        </View>
      )}
      {processingMoments.length > 0 && (
        <View style={{ paddingHorizontal: 14, paddingTop: showRequestStatus ? 0 : controlsBottom + 8 }}>
          <ScrollView style={{ maxHeight: 144, flexGrow: 0 }} nestedScrollEnabled>
            {processingMoments.map((moment) => (
              <View key={moment.id} style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8, paddingVertical: 6 }}>
                <Text accessibilityLiveRegion="polite" style={{ color: colors.text, flex: 1 }}>
                  {moment.processingStatus === 'FAILED' ? t.moments.processingFailed : t.moments.processing}
                </Text>
                {moment.processingStatus === 'FAILED' && (
                  <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'flex-end' }}>
                    <TouchableOpacity accessibilityRole="button" disabled={retryProcessing.isPending || deleteMomentMutation.isPending}
                      onPress={() => retryProcessing.mutate(moment.id)} style={{ padding: 8, minHeight: 48, justifyContent: 'center' }}>
                      <Text style={{ color: colors.primary }}>{t.moments.retryProcessing}</Text>
                    </TouchableOpacity>
                    <TouchableOpacity accessibilityRole="button" disabled={retryProcessing.isPending || deleteMomentMutation.isPending}
                      onPress={() => {
                        deleteMomentMutation.reset();
                        setFailedMomentToDelete(moment.id);
                      }} style={{ padding: 8, minHeight: 48, minWidth: 48, justifyContent: 'center' }}>
                      <Text style={{ color: colors.danger }}>{t.common.delete}</Text>
                    </TouchableOpacity>
                  </View>
                )}
              </View>
            ))}
          </ScrollView>
          <MobileConfirmModal
            visible={failedMomentToDelete !== null}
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
            {deleteMomentMutation.isError ? <Text accessibilityRole="alert" style={{ color: colors.danger }}>{t.moments.deleteMomentError}</Text> : undefined}
          </MobileConfirmModal>
        </View>
      )}
      {viewMode === 'month' && (
        <FlatList
          ref={calendarList}
          data={monthlyCalendars}
          keyExtractor={(calendar) => calendar.key}
          onLayout={({ nativeEvent: { layout } }) => {
            calendarSize.current.viewportHeight = layout.height;
            if (monthlyCalendars.length > 1) scrollCalendarToEnd();
          }}
          onContentSizeChange={(_, height) => {
            calendarSize.current.contentHeight = height;
            if (monthlyCalendars.length > 1) scrollCalendarToEnd();
          }}
          onScrollBeginDrag={() => { positionCalendarAtEnd.current = false; }}
          initialNumToRender={3}
          windowSize={5}
          style={[styles.monthScrollView, { marginBottom: bottomClearance }]}
          contentContainerStyle={[styles.monthContentContainer, { paddingTop: showHistoryStatus ? 8 : controlsBottom + 8 }]}
          showsVerticalScrollIndicator={false}
          onStartReached={() => {
            if (hasNextPage && !isFetchingNextPage) void fetchNextPage({ cancelRefetch: false });
          }}
          onStartReachedThreshold={0.25}
          ListFooterComponent={
            <View style={styles.basicSummaryRow}>
              {/* Pill 1: Photo icon + Total */}
              <View style={[styles.basicStatPill, { backgroundColor: colors.surface, borderColor: colors.hairline }]}>
                <ImageIcon size={16} color={colors.sage} />
                <Text style={[styles.basicStatNumber, { color: colors.text }]}>
                  {myMoments.length}
                </Text>
              </View>

              {/* Pill 2: Streak flame + Count */}
              <View style={[styles.basicStatPill, { backgroundColor: colors.surface, borderColor: latestStreakKeysSet.size >= 2 ? colors.sage : colors.hairline }]}>
                <Flame size={16} color={latestStreakKeysSet.size >= 2 ? colors.danger : colors.subtle} />
                <Text style={[styles.basicStatNumber, { color: latestStreakKeysSet.size >= 2 ? colors.danger : colors.text }]}>
                  {latestStreakKeysSet.size}
                </Text>
              </View>
            </View>
          }
          ListHeaderComponent={
            isFetchingNextPage ? <ActivityIndicator color={colors.primary} accessibilityLabel={t.common.loading} /> : undefined
          }
          renderItem={({ item: cal }) => (
            <View style={styles.calendarCard}>
              {/* Month Card Header */}
              <View style={styles.calendarHeaderRow}>
                <View style={styles.calendarTitleWrap}>
                  <Text style={[styles.calendarMonthTitle, { color: colors.text }]}>
                    {cal.label}
                  </Text>
                  <Text style={[styles.calendarSubStats, { color: colors.subtle }]}>
                    {`${cal.daysWithPhotosCount} ${t.moments.activeDaysUnit}, ${cal.totalPhotos} ${t.moments.momentsUnit}`}
                  </Text>
                </View>
              </View>

              {/* 7-Column Weekday Header Row */}
              <View style={styles.weekdayRow}>
                {weekdays.map((wd, wIdx) => (
                  <View key={wIdx} style={[styles.weekdayCell, { width: cellWidth }]}>
                    <Text
                      style={[
                        styles.weekdayText,
                        { color: wIdx === 6 ? colors.sage : colors.subtle },
                      ]}
                    >
                      {wd}
                    </Text>
                  </View>
                ))}
              </View>

              {/* 7-Column Days Grid */}
              <View style={styles.daysGrid}>
                {/* Empty padding cells for start of month */}
                {Array.from({ length: cal.startDayIndex }).map((_, padIdx) => (
                  <View
                    key={`pad-${padIdx}`}
                    style={[styles.emptyPadCell, { width: cellWidth, height: cellWidth }]}
                  />
                ))}

                {/* Actual Month Days */}
                {cal.days.map((dayItem) => {
                  const dayDate = new Date(cal.year, cal.month - 1, dayItem.day);
                  const isToday = dayDate.toDateString() === today;
                  const hasPhotos = dayItem.moments.length > 0;
                  const latestPhoto = hasPhotos ? dayItem.moments[0] : null;
                  const mainUrl = latestPhoto?.mainUrl || parseDualPhotos(latestPhoto?.photoUrl || (latestPhoto as any)?.imageUrl || (latestPhoto as any)?.mediaUrl).mainUrl;
                  const isPartOfStreak = Boolean(dayItem.isPartOfStreak);

                  if (!hasPhotos) {
                    return (
                      <View
                        key={`day-${dayItem.day}`}
                        style={[
                          styles.emptyDayCell,
                          {
                            width: cellWidth,
                            height: cellWidth,
                            backgroundColor: isDark ? 'rgba(255,255,255,0.03)' : 'rgba(0,0,0,0.02)',
                            borderColor: isToday ? colors.primary : colors.hairline,
                            borderWidth: isToday ? 2 : 1,
                          },
                        ]}
                      >
                        <Text style={[styles.emptyDayNum, { color: colors.subtle }]}>
                          {dayItem.day}
                        </Text>
                        <View style={[styles.emptyDayDot, { backgroundColor: colors.hairline }]} />
                      </View>
                    );
                  }

                  // Day WITH photo(s): latest photo with stacked "dÃ y dÃ y" effect + count badge
                  return (
                    <TouchableOpacity
                      key={`day-${dayItem.day}`}
                      activeOpacity={0.85}
                      onPress={() => {
                        setLightboxSwapped(false);
                        setConfirmLightboxDelete(false);
                        setLightboxActionError(null);
                        setActivePhotoIndex(0);
                        setSelectedDayMoments([...dayItem.moments].reverse());
                      }}
                      style={[styles.photoDayCell, { width: cellWidth, height: cellWidth }]}
                    >
                      {/* Streak connector bridge to the right cell (káº¿t ná»‘i viá»n xanh liÃªn tiáº¿p) */}
                      {dayItem.connectsRight && (cal.startDayIndex + dayItem.day - 1) % 7 !== 6 && (
                        <View
                          style={[
                            styles.streakConnectorBar,
                            {
                              backgroundColor: colors.primary,
                              top: Math.floor(cellWidth / 2) - 2.5,
                              left: cellWidth - 3,
                              width: calendarGap + 6,
                            },
                          ]}
                        />
                      )}

                      {/* Foreground Top Photo Thumbnail - náº±m vá»«a khung giá»‘ng áº£nh Ä‘Æ¡n */}
                      <View
                        style={[
                          styles.dayPhotoForeground,
                          {
                            width: cellWidth,
                            height: cellWidth,
                            backgroundColor: colors.surface,
                            borderColor: isToday || isPartOfStreak ? colors.primary : colors.hairline,
                            borderWidth: isToday || isPartOfStreak ? 2.5 : 1,
                          },
                          isPartOfStreak && {
                            shadowColor: colors.primary,
                            shadowOpacity: 0.35,
                            shadowRadius: 4,
                            elevation: 4,
                          },
                        ]}
                      >
                        {mainUrl ? (
                          latestPhoto && isMomentVideoUrl(mainUrl, latestPhoto.mediaType) ? (
                            <MomentVideoPlayer
                              uri={mainUrl}
                              style={[StyleSheet.absoluteFill, styles.dayPhotoImg]}
                              surfaceType="textureView"
                              firstFrameOnly
                            />
                          ) : (
                            <RNImage
                              source={{ uri: mainUrl }}
                              style={[StyleSheet.absoluteFill, styles.dayPhotoImg]}
                              resizeMode="cover"
                            />
                          )
                        ) : (
                          <View style={[styles.dayPhotoImg, { alignItems: 'center', justifyContent: 'center', backgroundColor: colors.wash }]}>
                            <ImageIcon size={16} color={colors.subtle} />
                          </View>
                        )}

                        {/* Streak Mini Flame Indicator at Top Left */}
                        {isPartOfStreak && (
                          <View style={[styles.streakDayTag, { backgroundColor: colors.primary }]}>
                            <Flame size={8} color={colors.onPrimary} />
                          </View>
                        )}
                      </View>
                    </TouchableOpacity>
                  );
                })}
              </View>
            </View>
          )}
        />
      )}

      {/* =========================================================================
          MODE 2: INTERACTIVE MAP CANVAS
         ========================================================================= */}
      {viewMode === 'map' && (
        <View style={styles.mapRoot}>
          {/* Real Interactive Leaflet / CartoDB Map via WebView */}
          <View style={styles.mapWebViewContainer}>
            <WebView
              ref={webViewRef}
              originWhitelist={['*']}
              source={{ html: mapHtml }}
              style={styles.mapWebView}
              javaScriptEnabled={true}
              domStorageEnabled={true}
              scrollEnabled={false}
              showsHorizontalScrollIndicator={false}
              showsVerticalScrollIndicator={false}
              onMessage={handleWebViewMessage}
            />

            {/* Floating Controls: Recenter */}
            <View style={styles.mapFloatingControls}>
              <TouchableOpacity
                activeOpacity={0.85}
                hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                accessibilityLabel={t.moments.recenterMap}
                onPress={() => {
                  selectMapCluster(null);
                  webViewRef.current?.injectJavaScript('window.recenter?.(); true;');
                }}
                style={[
                  styles.mapControlBtn,
                  { backgroundColor: colors.surface, borderColor: colors.hairline },
                ]}
              >
                <LocateFixed size={17} color={colors.sage} />
              </TouchableOpacity>
            </View>

            {/* Floating Preview Card when Pin is Selected */}
            {activeCluster && (
              <View
                style={[
                  styles.pinBottomCard,
                  { backgroundColor: colors.surface, borderColor: colors.primary, bottom: bottomInset + 76 },
                ]}
              >
                <View style={styles.pinCardContent}>
                  <RNImage
                    source={{ uri: activeCluster.thumbUrl }}
                    style={styles.pinCardThumb}
                  />
                  <View style={styles.pinCardDetails}>
                    <View style={styles.pinCardTitleRow}>
                      <MapPin size={13} color={colors.sage} />
                      <Text
                        style={[styles.pinCardTitle, { color: colors.text }]}
                        numberOfLines={1}
                      >
                        {activeCluster.name}
                      </Text>
                    </View>
                    <Text style={[styles.pinCardDate, { color: colors.subtle }]} numberOfLines={1}>
                      {activeCluster.address || t.moments.capturedAreaFallback}
                    </Text>
                    <Text style={[styles.pinCardCaption, { color: colors.sage }]}>
                      {activeCluster.count > 1
                        ? `${activeCluster.count} ${t.moments.momentsAtLocation}`
                        : `${new Date(activeCluster.moments[0]?.createdAt).toLocaleDateString(dateLocale, {
                            day: 'numeric',
                            month: 'long',
                            year: 'numeric',
                          })}`}
                    </Text>
                  </View>

                  <TouchableOpacity
                    activeOpacity={0.8}
                    onPress={() => {
                      setLightboxSwapped(false);
                      setConfirmLightboxDelete(false);
                      setLightboxActionError(null);
                      setActivePhotoIndex(0);
                      setSelectedDayMoments(activeCluster.moments);
                    }}
                    style={[styles.pinViewPhotoBtn, { backgroundColor: colors.primary }]}
                  >
                    <Text style={[styles.pinViewPhotoBtnText, { color: colors.onPrimary }]}>
                      {activeCluster.count > 1
                        ? `${activeCluster.count} ${t.moments.photosUnit}`
                        : t.moments.photoBadge}
                    </Text>
                  </TouchableOpacity>
                </View>

                <TouchableOpacity
                  hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                  accessibilityLabel={t.common.close}
                  onPress={() => {
                    selectMapCluster(null);
                  }}
                  style={styles.pinCardCloseBtn}
                >
                  <X size={13} color={colors.subtle} />
                </TouchableOpacity>
              </View>
            )}
          </View>
        </View>
      )}

      {/* =========================================================================
          FULL-SCREEN PHOTO DETAIL LIGHTBOX MODAL (SUPPORTS SWIPING DAY PHOTOS)
         ========================================================================= */}
      {selectedDayMoments && selectedDayMoments.length > 0 && (
        <MobileMediaPreview
          visible
          layout="card"
          onClose={closeLightbox}
          closeDisabled={isLightboxProcessing}
          header={
            <View>
              <Text style={styles.detailDateText}>
                {new Date(selectedDayMoments[activePhotoIndex]!.createdAt).toLocaleDateString(dateLocale, {
                  day: 'numeric',
                  month: 'long',
                  year: 'numeric',
                  hour: '2-digit',
                  minute: '2-digit',
                })}
              </Text>
              {selectedDayMoments.length > 1 && (
                <Text style={styles.detailMultiCountText}>
                  {t.moments.photoCounterOfTotal
                    .replace('{current}', String(activePhotoIndex + 1))
                    .replace('{total}', String(selectedDayMoments.length))}
                </Text>
              )}
            </View>
          }
          actions={
            <TouchableOpacity
              accessibilityRole="button"
              accessibilityLabel={t.chat.moreActions}
              accessibilityState={{ expanded: lightboxActionsOpen }}
              disabled={isLightboxProcessing}
              onPress={() => setLightboxActionsOpen((open) => !open)}
              style={mobilePreviewActionStyle}
            >
              <MoreHorizontal size={20} color={MOBILE_PALETTE.white} />
            </TouchableOpacity>
          }
        >
          {lightboxActionsOpen && currentLightboxMoment && (
            <View style={[styles.detailActionMenu, { backgroundColor: colors.surface, borderColor: colors.hairline }]}>
              <TouchableOpacity
                accessibilityRole="button"
                disabled={isLightboxProcessing}
                style={styles.detailActionRow}
                onPress={async () => {
                  const { mainUrl, pipUrl, cornerIndex } = parseDualPhotos(currentLightboxMoment.photoUrl);
                  setLightboxActionsOpen(false);
                  setSaveNotice(null);
                  setLightboxActionError(null);
                  setIsLightboxProcessing(true);
                  const saved = await onSaveImage({
                    mainUrl: lightboxSwapped ? pipUrl || mainUrl : mainUrl,
                    pipUrl: lightboxSwapped ? mainUrl : pipUrl,
                    cornerIndex,
                    caption: currentLightboxMoment.caption || null,
                    mediaType: currentLightboxMoment.mediaType,
                    photoLibraryVideoUrl: currentLightboxMoment.photoLibraryVideoUrl,
                  });
                  setIsLightboxProcessing(false);
                  if (saved === 'saved') setSaveNotice(t.moments.saveToDeviceSuccess);
                  if (saved === 'savedSingle') setSaveNotice(t.moments.singleSaveSuccess);
                  if (saved === 'savedDual') setSaveNotice(t.moments.dualSaveSuccess);
                  if (saved === 'dualFailed') setLightboxActionError(t.moments.dualSaveFailed);
                  if (saved === 'videoNotReady') setLightboxActionError(t.moments.saveVideoNotReady);
                  if (saved === 'permissionDenied') setLightboxActionError(t.moments.libraryPermissionMsg);
                  if (saved === 'downloadFailed') setLightboxActionError(t.moments.saveDownloadError);
                  if (saved === 'failed') setLightboxActionError(t.moments.saveToDeviceError);
                }}
              >
                <Download size={16} color={colors.text} />
                <Text style={{ color: colors.text }}>{t.common.save}</Text>
              </TouchableOpacity>
              {user && (
                <TouchableOpacity
                  accessibilityRole="button"
                  style={styles.detailActionRow}
                  onPress={() => {
                    setLightboxActionsOpen(false);
                    handleRequestDeleteCurrentLightboxMoment();
                  }}
                >
                  <Trash2 size={16} color={colors.danger} />
                  <Text style={{ color: colors.danger }}>{t.common.delete}</Text>
                </TouchableOpacity>
              )}
            </View>
          )}
          {saveProgress !== null && (
            <MobileTransferProgressBanner
              mode="download"
              progress={saveProgress}
              overlayDark
              style={{ marginHorizontal: 16, marginBottom: 8 }}
            />
          )}
          {saveNotice && (
            <Text accessibilityRole="alert" style={[styles.saveNotice, { color: colors.text, backgroundColor: colors.surface }]}>
              {saveNotice}
            </Text>
          )}

          {/* Inline 2-step confirmation & error pill inside lightbox */}
          {(confirmLightboxDelete || lightboxActionError) && (
            <View
              style={[
                styles.lightboxInlineBar,
                {
                  width: screenWidth - 36,
                  backgroundColor: colors.surface,
                  borderColor: lightboxActionError ? colors.danger : colors.hairline,
                },
              ]}
            >
              <Text style={[styles.lightboxInlineText, { color: lightboxActionError ? colors.danger : colors.text }]}>
                {lightboxActionError
                  ? lightboxActionError
                  : t.moments.deleteForeverConfirm}
              </Text>

              {lightboxActionError ? (
                <TouchableOpacity
                  onPress={() => setLightboxActionError(null)}
                  style={[styles.lightboxInlineBtn, { borderColor: colors.hairline, borderWidth: 1 }]}
                >
                  <Text style={[styles.lightboxInlineBtnText, { color: colors.text }]}>
                    {t.common.dismiss}
                  </Text>
                </TouchableOpacity>
              ) : (
                <View style={styles.lightboxInlineActions}>
                  <TouchableOpacity
                    disabled={isLightboxProcessing}
                    onPress={() => setConfirmLightboxDelete(false)}
                    style={[styles.lightboxInlineBtn, { borderColor: colors.hairline, borderWidth: 1 }]}
                  >
                    <Text style={[styles.lightboxInlineBtnText, { color: colors.subtle }]}>
                      {t.common.cancel}
                    </Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    disabled={isLightboxProcessing}
                    onPress={handleConfirmLightboxAction}
                    style={[styles.lightboxInlineBtn, { backgroundColor: MOBILE_PALETTE.dangerDark }]}
                  >
                    {isLightboxProcessing ? (
                      <ActivityIndicator size="small" color={MOBILE_PALETTE.white} />
                    ) : (
                      <Text style={[styles.lightboxInlineBtnText, { color: MOBILE_PALETTE.white }]}>
                        {t.common.delete}
                      </Text>
                    )}
                  </TouchableOpacity>
                </View>
              )}
            </View>
          )}

          {/* Media Container 1:1 Square Card */}
          {(() => {
            const currentMoment = selectedDayMoments[activePhotoIndex]!;
            const rawMomentSrc = currentMoment.photoUrl || (currentMoment as any)?.imageUrl || (currentMoment as any)?.mediaUrl;
            const { mainUrl, pipUrl } = parseDualPhotos(rawMomentSrc);
            const displayMain = lightboxSwapped ? pipUrl || mainUrl : mainUrl;
            const displayPip = lightboxSwapped ? mainUrl : pipUrl;
            const cardDim = screenWidth - 36;

            return (
              <View style={[styles.detailPhotoContainer, { width: cardDim, height: cardDim }]}>
                {isMomentVideoUrl(displayMain, currentMoment.mediaType) ? (
                  <MomentVideoPlayer uri={displayMain} style={styles.detailMainImage} />
                ) : (
                  <RNImage
                    source={{ uri: displayMain, cache: 'force-cache' }}
                    style={styles.detailMainImage}
                    resizeMode="cover"
                  />
                )}

                {/* Dual PiP Floating Window */}
                {displayPip && (
                  <TouchableOpacity
                    activeOpacity={0.9}
                    onPress={() => setLightboxSwapped(!lightboxSwapped)}
                    style={styles.detailPipWindow}
                  >
                    <RNImage
                      source={{ uri: displayPip, cache: 'force-cache' }}
                      style={styles.detailPipImage}
                      resizeMode="cover"
                    />
                  </TouchableOpacity>
                )}

                {/* Caption Overlay */}
                {currentMoment.caption && (
                  <View style={styles.detailCaptionBox}>
                    <Text style={styles.detailCaptionText}>{currentMoment.caption}</Text>
                  </View>
                )}

                {/* Navigation Arrows if Day has Multiple Photos */}
                {selectedDayMoments.length > 1 && (
                  <>
                    {activePhotoIndex > 0 && (
                      <TouchableOpacity
                        hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                        disabled={isLightboxProcessing}
                        accessibilityLabel={t.moments.prevStory}
                        onPress={() => {
                          setLightboxSwapped(false);
                          setLightboxActionsOpen(false);
                          setSaveNotice(null);
                          setConfirmLightboxDelete(false);
                          setLightboxActionError(null);
                          setActivePhotoIndex((prev) => Math.max(prev - 1, 0));
                        }}
                        style={[styles.navArrowBtn, { left: 10 }]}
                      >
                        <ChevronLeft size={20} color={MOBILE_PALETTE.white} />
                      </TouchableOpacity>
                    )}
                    {activePhotoIndex < selectedDayMoments.length - 1 && (
                      <TouchableOpacity
                        hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                        disabled={isLightboxProcessing}
                        accessibilityLabel={t.moments.nextStory}
                        onPress={() => {
                          setLightboxSwapped(false);
                          setLightboxActionsOpen(false);
                          setSaveNotice(null);
                          setConfirmLightboxDelete(false);
                          setLightboxActionError(null);
                          setActivePhotoIndex((prev) => Math.min(prev + 1, selectedDayMoments.length - 1));
                        }}
                        style={[styles.navArrowBtn, { right: 10 }]}
                      >
                        <ChevronRight size={20} color={MOBILE_PALETTE.white} />
                      </TouchableOpacity>
                    )}
                  </>
                )}
              </View>
            );
          })()}

          {/* Mini Map Location Card below Photo */}
          {(() => {
            const currentMoment = selectedDayMoments[activePhotoIndex]!;
            const locInfo = resolveMomentLocation(currentMoment, activePhotoIndex, {
              fallbackName: t.moments.capturedLocation,
              fallbackAddress: t.moments.capturedAreaFallback,
              isDark,
              locale,
            });

            if (!locInfo) return <View style={styles.detailLocationSlot} />;

            return (
              <View
                style={[
                  styles.detailLocationCard,
                  {
                    width: screenWidth - 36,
                    backgroundColor: colors.surface,
                    borderColor: colors.hairline,
                  },
                ]}
              >
                {/* Left: Mini Map Image Tile snippet with Pin */}
                <View style={[styles.detailMiniMapWrap, { backgroundColor: colors.elevated }]}>
                  <RNImage
                    source={{ uri: locInfo.staticMapUrl }}
                    style={styles.detailMiniMapImg}
                    resizeMode="cover"
                  />
                  <View style={styles.detailMiniMapCenterPin}>
                    <View style={[styles.detailMiniMapPinCircle, { backgroundColor: colors.primary, borderColor: colors.onPrimary }]}>
                      <MapPin size={11} color={colors.onPrimary} />
                    </View>
                  </View>
                </View>

                {/* Right: Location & Address text column */}
                <View style={styles.detailLocationInfoCol}>
                  <View style={styles.detailLocationTitleRow}>
                    <MapPin size={13} color={colors.sage} />
                    <Text
                      style={[styles.detailLocationTitle, { color: colors.text }]}
                      numberOfLines={1}
                    >
                      {locInfo.name}
                    </Text>
                  </View>
                  <Text
                    style={[styles.detailLocationAddress, { color: colors.subtle }]}
                    numberOfLines={1}
                  >
                    {locInfo.address}
                  </Text>

                  <TouchableOpacity
                    activeOpacity={0.8}
                    hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                    onPress={() => {
                      const cluster = clusters.find((item) =>
                        item.moments.some((moment) => moment.id === currentMoment.id),
                      );
                      closeLightbox();
                      selectMapCluster(cluster ?? null);
                      setViewMode('map');
                    }}
                    style={styles.detailViewMapLink}
                  >
                    <Text style={[styles.detailViewMapLinkText, { color: colors.sage }]}>
                      {t.moments.viewOnLargeMap}
                    </Text>
                  </TouchableOpacity>
                </View>
              </View>
            );
          })()}

        </MobileMediaPreview>
      )}
    </View>
  );
};
