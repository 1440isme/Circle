import { MobilePill } from '../common/MobilePill';
import React, { useState, useEffect, useRef, useMemo, useCallback } from 'react';
import { webUserRadius } from '../ui/control-styles';
import {
  View,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  ActivityIndicator,
  Platform,
  Modal,
  KeyboardAvoidingView,
  AppState,
  AppStateStatus,
} from 'react-native';
import { Text, TextInput } from '../ui/UserTypography';
import { WebView } from 'react-native-webview';
import { BlurView } from 'expo-blur';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as Haptics from 'expo-haptics';
import * as Location from 'expo-location';
import {
  Radio,
  LocateFixed,
  RotateCw,
  Navigation,
  Send,
  CheckCircle2,
  X,
  Clock,
  Flag,
  Trash2,
} from 'lucide-react-native';
import {
  getLiveLocationsApi,
  startLiveLocationApi,
  updateLiveLocationApi,
  stopLiveLocationApi,
  getMeetingPointApi,
  setMeetingPointApi,
  deleteMeetingPointApi,
} from '../../services/circle-tools.service';
import { getSocket } from '../../services/socket';
import { resolveMobileMediaUrl } from '../../services/api';
import { LiveLocationEntity, CircleMeetingPointEntity, MessageType } from '@circle/types';
import { useThemeStore } from '../../stores/theme.store';
import { getGlassTheme } from '../../constants/glass-theme';
import { useLanguageStore } from '../../stores/language.store';
import { useAuthStore } from '../../stores/auth.store';
import { useSendMessageMutation, useCircleDetailQuery } from '../../hooks/use-circle-queries';
import { MobileLocationSearchInput } from './MobileLocationSearchInput';
import { MobileUtilityHeader, MobileUtilityIconButton } from '../common/MobileUtilityHeader';

import { MOBILE_PALETTE } from '../../constants/theme';

import { locales, getUiExt, getAvatarInitials, normalizeAvatarUrl } from '@circle/shared';

interface MobileLocationViewProps {
  circleId: string;
  onBack?: () => void;
  onRegisterBack?: (handler: (() => boolean) | null) => void;
}

function calculateDistanceKm(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const R = 6371; // Earth radius in km
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
}

interface LocationMapWebViewProps {
  webViewRef: React.RefObject<WebView | null>;
  html: string;
  onMessage: (event: any) => void;
  onLoadEnd: () => void;
}

const MemoizedLocationMapWebView = React.memo<LocationMapWebViewProps>(
  ({ webViewRef, html, onMessage, onLoadEnd }) => (
    <WebView
      ref={(instance) => {
        // Callback ref: assigning through a plain object type keeps this
        // compiling under both React 18 and React 19 ref typings, while a
        // direct RefObject<WebView | null> prop does not.
        (webViewRef as { current: WebView | null }).current = instance;
      }}
      originWhitelist={['*']}
      source={{ html }}
      style={styles.webView}
      javaScriptEnabled={true}
      domStorageEnabled={true}
      scrollEnabled={false}
      showsHorizontalScrollIndicator={false}
      showsVerticalScrollIndicator={false}
      onMessage={onMessage}
      onLoadEnd={onLoadEnd}
    />
  ),
);
MemoizedLocationMapWebView.displayName = 'MemoizedLocationMapWebView';

export const MobileLocationView: React.FC<MobileLocationViewProps> = ({ circleId, onBack }) => {
  const { colors, resolvedTheme, uiStyle } = useThemeStore();
  const isDark = resolvedTheme === 'dark';
  const isGlass = uiStyle === 'glass';
  const glassTheme = useMemo(() => getGlassTheme(isDark, uiStyle), [isDark, uiStyle]);
  const { t, locale } = useLanguageStore();
  const user = useAuthStore((s) => s.user);
  const insets = useSafeAreaInsets();
  const topClearance = Math.max(insets.top + 8, 16);

  const [locations, setLocations] = useState<LiveLocationEntity[]>([]);
  const [meetingPoint, setMeetingPoint] = useState<CircleMeetingPointEntity | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [selectedDuration, setSelectedDuration] = useState<number>(30); // 15, 30, 60 mins

  const handleCycleDuration = () => {
    Haptics.selectionAsync().catch(() => {});
    setSelectedDuration((prev) => (prev === 15 ? 30 : prev === 30 ? 60 : 15));
  };

  const [isSharing, setIsSharing] = useState(false);
  const [isAppActive, setIsAppActive] = useState<boolean>(AppState.currentState === 'active');
  const [myCoords, setMyCoords] = useState<{ lat: number; lng: number } | null>(null);
  const initialCenterRef = useRef<{ lat: number; lng: number } | null>(null);
  const isMapLoadedRef = useRef(false);
  const syncMapMarkersRef = useRef<(forceFit?: boolean) => void>(() => {});
  const hasFittedBoundsRef = useRef(false);
  const [isSendingToChat, setIsSendingToChat] = useState(false);
  const [chatSentSuccess, setChatSentSuccess] = useState(false);
  const [errorNotice, setErrorNotice] = useState<string | null>(null);
  const errorTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Meeting Point Modal
  const [isMeetingModalOpen, setIsMeetingModalOpen] = useState(false);
  const [meetingTitle, setMeetingTitle] = useState('');
  const [meetingAddress, setMeetingAddress] = useState('');
  const [meetingLat, setMeetingLat] = useState<number | null>(null);
  const [meetingLng, setMeetingLng] = useState<number | null>(null);
  const [isSavingMeetingPoint, setIsSavingMeetingPoint] = useState(false);

  const webViewRef = useRef<WebView>(null);

  const { data: circle } = useCircleDetailQuery(circleId);
  const channels = circle?.channels || [];
  const defaultChannel = channels[0];
  const sendMessageMutation = useSendMessageMutation(defaultChannel?.id || '');

  const showError = (msg: string) => {
    if (errorTimerRef.current) clearTimeout(errorTimerRef.current);
    setErrorNotice(msg);
    errorTimerRef.current = setTimeout(() => setErrorNotice(null), 3500);
  };

  useEffect(() => {
    return () => {
      if (errorTimerRef.current) clearTimeout(errorTimerRef.current);
    };
  }, []);

  // Acquire GPS coordinates on mount (No silent Saigon fallback)
  useEffect(() => {
    let isMounted = true;
    void (async () => {
      try {
        const { status } = await Location.requestForegroundPermissionsAsync();
        if (status === 'granted') {
          const lastKnown = await Location.getLastKnownPositionAsync().catch(() => null);
          if (isMounted && lastKnown) {
            setMyCoords({
              lat: lastKnown.coords.latitude,
              lng: lastKnown.coords.longitude,
            });
          }
          const loc = await Location.getCurrentPositionAsync({
            accuracy: Location.Accuracy.Balanced,
          });
          if (isMounted) {
            setMyCoords({
              lat: loc.coords.latitude,
              lng: loc.coords.longitude,
            });
          }
        } else {
          if (isMounted) {
            showError(t.collab.gpsDeniedMessage);
          }
        }
      } catch {
        if (isMounted) {
          showError(t.collab.gpsDeniedMessage);
        }
      }
    })();

    return () => {
      isMounted = false;
    };
  }, [t.collab.gpsDeniedMessage]);

  const loadLocations = async () => {
    try {
      const data = await getLiveLocationsApi(circleId);
      setLocations(data);
      const isMeSharing = data.some(
        (loc) => loc.member?.userId === user?.id || (loc as any).memberId === user?.id,
      );
      setIsSharing(isMeSharing);
    } catch (err: any) {
      console.error('Failed to load locations:', err);
    } finally {
      setIsLoading(false);
    }
  };

  const loadMeetingPoint = async () => {
    try {
      const data = await getMeetingPointApi(circleId);
      setMeetingPoint(data);
    } catch (err) {
      console.warn('Failed to load meeting point:', err);
    }
  };

  useEffect(() => {
    void loadLocations();
    void loadMeetingPoint();
    const interval = setInterval(() => {
      void loadLocations();
    }, 60_000);
    return () => clearInterval(interval);
  }, [circleId]);

  // Real-time Socket Synchronization
  useEffect(() => {
    let isSubscribed = true;
    let activeSocket: Awaited<ReturnType<typeof getSocket>> | null = null;
    const handleLocationUpdate = () => {
      void loadLocations();
    };
    const handleMeetingPointUpdate = () => {
      void loadMeetingPoint();
    };
    void getSocket().then((socket) => {
      if (!socket || !isSubscribed) return;
      activeSocket = socket;

      socket.on('circle:location-updated', handleLocationUpdate);
      socket.on('circle:location-stopped', handleLocationUpdate);
      socket.on('circle:meeting-point-updated', handleMeetingPointUpdate);
      // Opt into the feature-scoped room for location events.
      socket.emit('circle:join-feature', { circleId, feature: 'location' });
    });

    return () => {
      isSubscribed = false;
      if (activeSocket) {
        activeSocket.emit('circle:leave-feature', { circleId, feature: 'location' });
        activeSocket.off('circle:location-updated', handleLocationUpdate);
        activeSocket.off('circle:location-stopped', handleLocationUpdate);
        activeSocket.off('circle:meeting-point-updated', handleMeetingPointUpdate);
      }
    };
  }, [circleId]);

  // Pause GPS tracking when app goes to background or inactive
  useEffect(() => {
    const subscription = AppState.addEventListener('change', (nextState: AppStateStatus) => {
      setIsAppActive(nextState === 'active');
    });
    return () => {
      subscription.remove();
    };
  }, []);

  // Live Location continuous GPS tracking when active sharing in foreground
  useEffect(() => {
    if (!isSharing || !isAppActive) return;
    let locationSubscription: Location.LocationSubscription | null = null;
    let isMounted = true;

    void (async () => {
      try {
        const { status } = await Location.requestForegroundPermissionsAsync();
        if (status !== 'granted') return;

        locationSubscription = await Location.watchPositionAsync(
          {
            accuracy: Location.Accuracy.High,
            timeInterval: 20000,
            distanceInterval: 25,
          },
          (loc) => {
            if (!isMounted) return;
            const lat = loc.coords.latitude;
            const lng = loc.coords.longitude;
            setMyCoords({ lat, lng });
            updateLiveLocationApi(circleId, { latitude: lat, longitude: lng }).catch(() => {});
          },
        );
      } catch (err) {
        console.warn('Location watch failed:', err);
      }
    })();

    return () => {
      isMounted = false;
      locationSubscription?.remove();
    };
  }, [isSharing, isAppActive, circleId]);

  const handleStartSharing = async () => {
    try {
      void Haptics.selectionAsync();
      setIsLoading(true);
      setErrorNotice(null);

      let lat = myCoords?.lat;
      let lng = myCoords?.lng;

      try {
        const { status } = await Location.requestForegroundPermissionsAsync();
        if (status === 'granted') {
          const loc = await Location.getCurrentPositionAsync({
            accuracy: Location.Accuracy.High,
          });
          lat = loc.coords.latitude;
          lng = loc.coords.longitude;
          setMyCoords({ lat, lng });
        } else {
          showError(t.collab.gpsDeniedMessage);
          setIsLoading(false);
          return;
        }
      } catch {
        showError(t.collab.gpsDeniedMessage);
        setIsLoading(false);
        return;
      }

      if (lat === undefined || lng === undefined) {
        showError(t.collab.gpsDeniedMessage);
        setIsLoading(false);
        return;
      }

      await startLiveLocationApi(circleId, {
        latitude: lat,
        longitude: lng,
        shareDuration: selectedDuration,
      });

      setIsSharing(true);
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      void loadLocations();

      webViewRef.current?.injectJavaScript(`
        if (window.panToCoords) {
          window.panToCoords(${lat}, ${lng});
        }
        true;
      `);
    } catch (err: any) {
      showError(err?.message || t.collab.startLocationError);
    } finally {
      setIsLoading(false);
    }
  };

  const handleStopSharing = async () => {
    try {
      void Haptics.selectionAsync();
      setErrorNotice(null);
      await stopLiveLocationApi(circleId);
      setIsSharing(false);
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      void loadLocations();
    } catch (err: any) {
      showError(err?.message || t.collab.stopLocationError);
    }
  };

  const handleRecenter = () => {
    void Haptics.selectionAsync();
    const lat = myCoords?.lat || meetingPoint?.latitude || 10.7828;
    const lng = myCoords?.lng || meetingPoint?.longitude || 106.6958;
    webViewRef.current?.injectJavaScript(`
      if (window.panToCoords) {
        window.panToCoords(${lat}, ${lng});
      }
      true;
    `);
  };

  const handleSendToChat = async () => {
    if (!defaultChannel?.id || !myCoords) return;
    try {
      setIsSendingToChat(true);
      setErrorNotice(null);
      void Haptics.selectionAsync();
      const payload = {
        lat: myCoords.lat,
        lng: myCoords.lng,
        title: t.collab.locationCardTitle,
        address: t.collab.locationCurrentLabel,
      };
      await sendMessageMutation.mutateAsync({
        content: `[LOCATION_PIN]:${JSON.stringify(payload)}`,
        type: MessageType.TEXT,
      });
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      setChatSentSuccess(true);
      setTimeout(() => setChatSentSuccess(false), 3000);
    } catch (err: any) {
      showError(err?.message || t.collab.locationSendToChatError);
    } finally {
      setIsSendingToChat(false);
    }
  };

  const handleWebViewMessage = useCallback(
    (event: any) => {
      try {
        const parsed = JSON.parse(event.nativeEvent.data);
        if (parsed.type === 'MAP_READY') {
          // The Leaflet script finished and window.updateMapData exists now;
          // push the current pins (onLoadEnd alone can race the script).
          isMapLoadedRef.current = true;
          syncMapMarkersRef.current(true);
          return;
        }
        if (parsed.type === 'MAP_LONG_PRESS') {
          void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);
          const { lat, lng } = parsed;
          setMeetingLat(lat);
          setMeetingLng(lng);
          setMeetingTitle(t.collab.dropMeetingPointHere || getUiExt(locale).newMeetingPoint);
          setMeetingAddress(`${lat.toFixed(4)}, ${lng.toFixed(4)}`);
          webViewRef.current?.injectJavaScript(`
            if (window.dropTempPin) {
              window.dropTempPin(${lat}, ${lng}, ${JSON.stringify(t.collab.dropMeetingPointHere || getUiExt(locale).meetingPoint)});
            }
            true;
          `);
          setIsMeetingModalOpen(true);
          // Reverse geocode in background
          fetch(`https://photon.komoot.io/reverse?lat=${lat}&lon=${lng}`)
            .then((r) => r.json())
            .then((geoData) => {
              const p = geoData.features?.[0]?.properties;
              if (p) {
                const name = p.name || p.street || '';
                const parts = [p.name, p.street, p.district || p.locality, p.city].filter(Boolean);
                const fullAddr = Array.from(new Set(parts)).join(', ');
                if (name) setMeetingTitle(name);
                if (fullAddr) setMeetingAddress(fullAddr);
              }
            })
            .catch(() => {});
        }
      } catch (err) {
        console.warn('Invalid map message:', err);
      }
    },
    [locale, t.collab.dropMeetingPointHere],
  );

  const handleSaveMeetingPoint = async () => {
    if (!meetingTitle.trim()) return;
    const lat = meetingLat ?? myCoords?.lat ?? 10.7828;
    const lng = meetingLng ?? myCoords?.lng ?? 106.6958;

    try {
      setIsSavingMeetingPoint(true);
      const title = meetingTitle.trim();
      const address = meetingAddress.trim() || undefined;
      const saved = await setMeetingPointApi(circleId, {
        title,
        address,
        latitude: lat,
        longitude: lng,
      });
      if (defaultChannel?.id) {
        const payload = { lat, lng, title, address };
        void sendMessageMutation.mutateAsync({
          content: `[LOCATION_PIN]:${JSON.stringify(payload)}`,
          type: MessageType.TEXT,
        }).catch(() => {});
      }
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      setMeetingPoint(saved);
      setIsMeetingModalOpen(false);
      setMeetingTitle('');
      setMeetingAddress('');
      setMeetingLat(null);
      setMeetingLng(null);
    } catch (err: any) {
      showError(err?.message || t.collab.setMeetingPoint);
    } finally {
      setIsSavingMeetingPoint(false);
    }
  };

  const handleDeleteMeetingPoint = async () => {
    try {
      void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
      await deleteMeetingPointApi(circleId);
      setMeetingPoint(null);
    } catch (err: any) {
      showError(err?.message || t.collab.removeMeetingPoint);
    }
  };

  const getRemainingTime = (expiresAtStr: string) => {
    const diff = new Date(expiresAtStr).getTime() - Date.now();
    if (diff <= 0) return t.collab.sharingExpired;
    const mins = Math.floor(diff / 60000);
    const secs = Math.floor((diff % 60000) / 1000);
    return `${mins}m ${secs < 10 ? '0' : ''}${secs}s`;
  };

  // Distance to meeting point
  const distanceToMeetingText = useMemo(() => {
    if (!meetingPoint || !myCoords) return null;
    const km = calculateDistanceKm(
      myCoords.lat,
      myCoords.lng,
      meetingPoint.latitude,
      meetingPoint.longitude,
    );
    return km < 1 ? `${Math.round(km * 1000)} m` : `${km.toFixed(1)} km`;
  }, [meetingPoint, myCoords]);

  if (!initialCenterRef.current && (myCoords || meetingPoint)) {
    initialCenterRef.current = {
      lat: myCoords?.lat || meetingPoint?.latitude || 10.7828,
      lng: myCoords?.lng || meetingPoint?.longitude || 106.6958,
    };
  }

  // Static Leaflet HTML shell — marker/coordinate updates flow via injectJavaScript without reloading WebView
  const mapHtml = useMemo(() => {
    const centerLat = initialCenterRef.current?.lat ?? 10.7828;
    const centerLng = initialCenterRef.current?.lng ?? 106.6958;

    const MAPBOX_TOKEN = process.env.EXPO_PUBLIC_MAPBOX_TOKEN || '';
    const mapboxStyle = isDark ? 'dark-v11' : 'streets-v12';
    const tileUrl = MAPBOX_TOKEN
      ? `https://api.mapbox.com/styles/v1/mapbox/${mapboxStyle}/tiles/512/{z}/{x}/{y}@2x?access_token=${MAPBOX_TOKEN}`
      : 'https://tile.openstreetmap.org/{z}/{x}/{y}.png';
    const canvasBg = isDark ? MOBILE_PALETTE.token_131316 : MOBILE_PALETTE.white;
    const tagBg = isDark ? 'rgba(22, 22, 26, 0.92)' : 'rgba(23, 23, 26, 0.88)';
    const borderSurface = isDark ? MOBILE_PALETTE.token_1D1D21 : MOBILE_PALETTE.white;
    const selectedPointLabel = JSON.stringify(getUiExt(locale).selectedPoint);

    return `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=5.0, user-scalable=yes" />
  <link rel="stylesheet" href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css" />
  <script src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js"></script>
  <style>
    * { margin: 0; padding: 0; box-sizing: border-box; -webkit-touch-callout: none; -webkit-user-select: none; user-select: none; }
    html, body {
      width: 100%;
      height: 100%;
      position: absolute;
      top: 0;
      left: 0;
      right: 0;
      bottom: 0;
      overflow: hidden;
      background: ${canvasBg};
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
    .custom-leaflet-pin {
      background: none !important;
      border: none !important;
    }
    .member-pin-marker {
      display: flex;
      flex-direction: column;
      align-items: center;
      cursor: pointer;
    }
    .member-avatar-box {
      width: 38px;
      height: 38px;
      border-radius: 19px;
      border: 2.5px solid ${borderSurface};
      background: ${colors.primary};
      box-shadow: 0 4px 14px rgba(0,0,0,0.35);
      position: relative;
      overflow: hidden;
      display: flex;
      align-items: center;
      justify-content: center;
      color: ${colors.onPrimary};
      font-weight: 700;
      font-size: 13px;
    }
    .member-avatar-box.is-me {
      background: ${colors.primary};
      border-color: ${borderSurface};
      box-shadow: 0 0 0 3px rgba(16, 185, 129, 0.4), 0 4px 14px rgba(0,0,0,0.35);
    }
    .member-name-tag {
      margin-top: 3px;
      padding: 2px 7px;
      border-radius: 10px;
      background: ${tagBg};
      border: 1px solid rgba(52, 211, 153, 0.4);
      color: ${MOBILE_PALETTE.white};
      font-size: 10px;
      font-weight: 700;
      white-space: nowrap;
    }
    .mp-pin-marker {
      display: flex;
      flex-direction: column;
      align-items: center;
      cursor: pointer;
    }
    .mp-icon-box {
      width: 40px;
      height: 40px;
      border-radius: 20px;
      border: 2.5px solid ${MOBILE_PALETTE.white};
      background: ${colors.primary};
      box-shadow: 0 0 16px rgba(56, 102, 65, 0.7);
      display: flex;
      align-items: center;
      justify-content: center;
      color: ${MOBILE_PALETTE.white};
      font-weight: 800;
      font-size: 16px;
    }
    .mp-tag {
      margin-top: 3px;
      padding: 2px 8px;
      border-radius: 10px;
      background: ${MOBILE_PALETTE.warningDark};
      border: 1px solid ${MOBILE_PALETTE.token_FCD34D};
      color: ${MOBILE_PALETTE.white};
      font-size: 10px;
      font-weight: 800;
      white-space: nowrap;
    }
  </style>
</head>
<body>
  <div id="map"></div>
  <script>
    var map = L.map('map', {
      center: [${centerLat}, ${centerLng}],
      zoom: 14,
      zoomControl: false,
      attributionControl: false
    });

    L.tileLayer('${tileUrl}', {
      maxZoom: ${MAPBOX_TOKEN ? 22 : 19},
      tileSize: ${MAPBOX_TOKEN ? 512 : 256},
      zoomOffset: ${MAPBOX_TOKEN ? -1 : 0}
    }).addTo(map);
    setTimeout(function() { if (map) map.invalidateSize(); }, 250);

    var markersGroup = L.featureGroup().addTo(map);

    function escapeHtml(value) {
      return String(value || '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;');
    }

    window.updateMapData = function(pins, meetingPoint, shouldFit) {
      markersGroup.clearLayers();
      if (meetingPoint) {
        var mpIcon = L.divIcon({
          className: 'custom-leaflet-pin',
          iconSize: [40, 56],
          iconAnchor: [20, 28],
          html: '<div class="mp-pin-marker">' +
                  '<div class="mp-icon-box"><svg width="20" height="20" fill="none" stroke="currentColor" stroke-width="2.5" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M12 21s-8-4.5-8-11.8A8 8 0 0 1 12 2a8 8 0 0 1 8 7.2c0 7.3-8 11.8-8 11.8z"/><circle cx="12" cy="10" r="3"/></svg></div>' +
                  '<div class="mp-tag">' + escapeHtml(meetingPoint.title) + '</div>' +
                '</div>'
        });
        L.marker([meetingPoint.lat, meetingPoint.lng], { icon: mpIcon }).addTo(markersGroup);
      }

      (pins || []).forEach(function(p) {
        var initials = escapeHtml(p.initials || '?');
        var avatarInner = p.avatarUrl
          ? '<img src="' + escapeHtml(p.avatarUrl) + '" style="width:100%;height:100%;object-fit:cover;" onerror="this.parentNode.textContent=this.dataset.initials" data-initials="' + initials + '" />'
          : initials;

        var html = '<div class="member-pin-marker">' +
                     '<div class="member-avatar-box ' + (p.isMe ? 'is-me' : '') + '">' +
                       avatarInner +
                     '</div>' +
                     '<div class="member-name-tag">' + escapeHtml(p.isMe ? p.meSuffix : p.name) + '</div>' +
                   '</div>';

        var icon = L.divIcon({
          className: 'custom-leaflet-pin',
          iconSize: [38, 54],
          iconAnchor: [19, 27],
          html: html
        });

        L.marker([p.lat, p.lng], { icon: icon }).addTo(markersGroup);
      });

      if (shouldFit && markersGroup.getLayers().length > 0) {
        try {
          var b = markersGroup.getBounds();
          if (b.isValid()) map.fitBounds(b, { padding: [50, 50], maxZoom: 16 });
        } catch(e) {}
      }
    };

    window.panToCoords = function(lat, lng) {
      map.setView([lat, lng], 15, { animate: true });
    };

    var tempPinMarker = null;
    window.dropTempPin = function(lat, lng, title) {
      if (tempPinMarker) {
        map.removeLayer(tempPinMarker);
      }
      var tempIcon = L.divIcon({
        className: 'custom-leaflet-pin',
        iconSize: [40, 56],
        iconAnchor: [20, 28],
        html: '<div class="mp-pin-marker" style="transform: scale(1.05);">' +
                '<div class="mp-icon-box" style="background:#059669;box-shadow:0 0 16px rgba(16,185,129,0.9);"><svg width="20" height="20" fill="none" stroke="currentColor" stroke-width="2.5" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M12 21s-8-4.5-8-11.8A8 8 0 0 1 12 2a8 8 0 0 1 8 7.2c0 7.3-8 11.8-8 11.8z"/><circle cx="12" cy="10" r="3"/></svg></div>' +
                '<div class="mp-tag" style="background:#059669;border-color:#34D399;">' + escapeHtml(title || ${selectedPointLabel}) + '</div>' +
              '</div>'
      });
      tempPinMarker = L.marker([lat, lng], { icon: tempIcon }).addTo(map);
      map.panTo([lat, lng], { animate: true });
    };

    // Handshake: tell React Native the marker API is ready so it can push
    // the current pins even if onLoadEnd fired before this script ran.
    if (window.ReactNativeWebView) {
      window.ReactNativeWebView.postMessage(JSON.stringify({ type: 'MAP_READY' }));
    }

    var mapEl = map.getContainer();
    var pressTimer = null;
    var pressStart = null;

    function clearPress() {
      if (pressTimer) {
        clearTimeout(pressTimer);
        pressTimer = null;
      }
      pressStart = null;
    }

    mapEl.addEventListener('touchstart', function(e) {
      clearPress();
      if (!e.touches || e.touches.length !== 1) return;
      var touch = e.touches[0];
      pressStart = { x: touch.clientX, y: touch.clientY };
      pressTimer = setTimeout(function() {
        pressTimer = null;
        var latlng = map.mouseEventToLatLng(touch);
        if (window.ReactNativeWebView && latlng) {
          window.ReactNativeWebView.postMessage(JSON.stringify({
            type: 'MAP_LONG_PRESS',
            lat: latlng.lat,
            lng: latlng.lng
          }));
        }
      }, 480);
    }, { passive: true });

    mapEl.addEventListener('touchmove', function(e) {
      if (!pressTimer || !pressStart || !e.touches || e.touches.length !== 1) {
        clearPress();
        return;
      }
      var dx = Math.abs(e.touches[0].clientX - pressStart.x);
      var dy = Math.abs(e.touches[0].clientY - pressStart.y);
      if (dx > 12 || dy > 12) {
        clearPress();
      }
    }, { passive: true });

    mapEl.addEventListener('touchend', clearPress, { passive: true });
    mapEl.addEventListener('touchcancel', clearPress, { passive: true });

    map.on('contextmenu', function(e) {
      if (window.ReactNativeWebView) {
        window.ReactNativeWebView.postMessage(JSON.stringify({
          type: 'MAP_LONG_PRESS',
          lat: e.latlng.lat,
          lng: e.latlng.lng
        }));
      }
    });
  </script>
</body>
</html>`;
  }, [isDark, colors.primary, colors.onPrimary, locale]);

  const syncMapMarkers = useCallback(
    (forceFit = false) => {
      if (!isMapLoadedRef.current || !webViewRef.current) return;
      const pins = locations.map((loc) => {
        const displayName = loc.member?.user?.profile?.displayName;
        const rawAvatar = normalizeAvatarUrl(loc.member?.user?.profile?.avatarUrl);
        return {
          id: loc.id,
          lat: loc.latitude,
          lng: loc.longitude,
          name: displayName || t.collab.memberDefault,
          initials: getAvatarInitials(displayName),
          avatarUrl: rawAvatar ? resolveMobileMediaUrl(rawAvatar) : null,
          remaining: getRemainingTime(loc.expiresAt),
          isMe: loc.member?.userId === user?.id,
          meSuffix: t.collab.meLabel,
        };
      });

      // Always show the device's own avatar pin at its live GPS position,
      // even before the user starts an explicit share session — otherwise
      // the map opens with no marker for "where am I".
      if (myCoords && !pins.some((pin) => pin.isMe)) {
        const myDisplayName = user?.profile?.displayName;
        const myRawAvatar = normalizeAvatarUrl(user?.profile?.avatarUrl);
        pins.unshift({
          id: 'self-device',
          lat: myCoords.lat,
          lng: myCoords.lng,
          name: myDisplayName || t.collab.memberDefault,
          initials: getAvatarInitials(myDisplayName),
          avatarUrl: myRawAvatar ? resolveMobileMediaUrl(myRawAvatar) : null,
          remaining: '',
          isMe: true,
          meSuffix: t.collab.meLabel,
        });
      }

      const pinsData = JSON.stringify(pins);

      const meetingPointData = meetingPoint
        ? JSON.stringify({
            title: meetingPoint.title,
            address: meetingPoint.address,
            lat: meetingPoint.latitude,
            lng: meetingPoint.longitude,
          })
        : 'null';

      const hasAnyPin = pins.length > 0 || Boolean(meetingPoint);
      const shouldFit = forceFit || (!hasFittedBoundsRef.current && hasAnyPin);
      if (shouldFit && hasAnyPin) {
        hasFittedBoundsRef.current = true;
      }

      webViewRef.current.injectJavaScript(`
        if (window.updateMapData) {
          window.updateMapData(${pinsData}, ${meetingPointData}, ${shouldFit ? 'true' : 'false'});
        }
        true;
      `);
    },
    [
      locations,
      meetingPoint,
      myCoords,
      t.collab.memberDefault,
      t.collab.meLabel,
      user?.id,
      user?.profile?.displayName,
      user?.profile?.avatarUrl,
    ],
  );
  syncMapMarkersRef.current = syncMapMarkers;

  useEffect(() => {
    syncMapMarkers(false);
  }, [syncMapMarkers]);

  const handleMapLoadEnd = useCallback(() => {
    isMapLoadedRef.current = true;
    syncMapMarkers(true);
  }, [syncMapMarkers]);

  const pillSurfaceColor = isGlass
    ? glassTheme.colors.glassBg
    : isDark
    ? MOBILE_PALETTE.token_1D1D21
    : colors.surface;
  const pillBorderColor = isGlass ? glassTheme.colors.glassBorder : colors.hairline;

  return (
    <View style={[styles.container, { backgroundColor: colors.canvas }]}>
      {/* Floating Top Toolbar */}
      <MobileUtilityHeader
        title={t.nav.liveLocation}
        onBack={onBack}
        top={topClearance}
      >
        {/* Meeting Point Button */}
        <MobileUtilityIconButton
          onPress={() => {
            setMeetingTitle(meetingPoint?.title || '');
            setMeetingAddress(meetingPoint?.address || '');
            setIsMeetingModalOpen(true);
          }}
          accessibilityLabel={t.collab.setMeetingPoint}
        >
          <Flag size={16} color={colors.primary} />
        </MobileUtilityIconButton>

        {/* Cycle Duration Button when not sharing */}
        {!isSharing ? (
          <MobilePill
            onPress={handleCycleDuration}
            accessibilityLabel={t.collab.shareDurationLabel}
          >
            <Clock size={13} color={colors.primary} />
            <Text style={[styles.durationCycleText, { color: colors.text }]}>
              {t.calls.durationMinutes.replace('{min}', String(selectedDuration))}
            </Text>
          </MobilePill>
        ) : null}

        {isSharing ? (
          <MobilePill
            variant="danger"
            onPress={handleStopSharing}
            accessibilityLabel={t.collab.stopLiveShare}
          >
            {t.collab.stopLiveShare}
          </MobilePill>
        ) : (
          <MobilePill
            variant="primary"
            onPress={handleStartSharing}
            disabled={isLoading}
            accessibilityLabel={t.collab.startLiveShare}
          >
            {isLoading ? (
              <ActivityIndicator size="small" color={colors.onPrimary} />
            ) : (
              <>
                <Radio size={14} color={colors.onPrimary} />
                <Text style={[styles.startBtnText, { color: colors.onPrimary }]}>
                  {t.collab.startLiveShare}
                </Text>
              </>
            )}
          </MobilePill>
        )}

        <MobileUtilityIconButton
          onPress={loadLocations}
          accessibilityLabel={t.common.refresh}
        >
          <RotateCw size={16} color={colors.text} />
        </MobileUtilityIconButton>
      </MobileUtilityHeader>

      {/* Meeting Point Banner if set */}
      {meetingPoint && (
        <View pointerEvents="box-none" style={[styles.meetingBannerWrapper, { top: topClearance + 46 }]}>
          <View
            style={[
              styles.meetingBannerCard,
              {
                backgroundColor: isGlass ? glassTheme.colors.glassBg : colors.surface,
                borderColor: colors.primary,
              },
            ]}
          >
            <Flag size={14} color={colors.primary} />
            <View style={{ flex: 1, minWidth: 0 }}>
              <Text style={[styles.meetingTitleText, { color: colors.text }]} numberOfLines={1}>
                {meetingPoint.title}
              </Text>
              {distanceToMeetingText && (
                <Text style={[styles.meetingDistText, { color: colors.primary }]}>
                  {t.collab.distanceToMeetingPoint.replace('{distance}', distanceToMeetingText)}
                </Text>
              )}
            </View>
            <TouchableOpacity
              onPress={handleDeleteMeetingPoint}
              hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
              style={styles.meetingDeleteBtn}
            >
              <Trash2 size={13} color={colors.subtle} />
            </TouchableOpacity>
          </View>
        </View>
      )}

      {/* Inline Error Banner */}
      {errorNotice && (
        <View pointerEvents="box-none" style={[styles.errorWrapper, { top: topClearance + (meetingPoint ? 92 : 46) }]}>
          <View style={[styles.errorBanner, { backgroundColor: colors.surface, borderColor: MOBILE_PALETTE.dangerDark }]}>
            <Text style={[styles.errorText, { color: colors.text }]} numberOfLines={2}>
              {errorNotice}
            </Text>
            <TouchableOpacity onPress={() => setErrorNotice(null)} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
              <X size={14} color={colors.subtle} />
            </TouchableOpacity>
          </View>
        </View>
      )}

      {/* Interactive Leaflet Map via WebView */}
      <View style={styles.mapContainer}>
        <MemoizedLocationMapWebView
          webViewRef={webViewRef}
          html={mapHtml}
          onMessage={handleWebViewMessage}
          onLoadEnd={handleMapLoadEnd}
        />

        {/* Floating Hint: Long-press map to set meeting point */}
        <View
          pointerEvents="none"
          style={{
            position: 'absolute',
            top: topClearance + (meetingPoint ? 98 : 52),
            alignSelf: 'center',
            zIndex: 10,
          }}
        >
          <View
            style={{
              paddingHorizontal: 12,
              paddingVertical: 5,
              borderRadius: 20,
              backgroundColor: isDark ? 'rgba(19, 19, 22, 0.88)' : 'rgba(255, 255, 255, 0.92)',
              borderWidth: 1,
              borderColor: colors.hairline,
              flexDirection: 'row',
              alignItems: 'center',
              gap: 6,
              shadowColor: '#000',
              shadowOffset: { width: 0, height: 2 },
              shadowOpacity: 0.1,
              shadowRadius: 6,
              elevation: 4,
            }}
          >
            <Flag size={11} color={colors.primary} />
            <Text style={{ fontSize: 10, color: colors.subtle, fontWeight: '700' }}>
              {t.collab.longPressDropHint}
            </Text>
          </View>
        </View>

        {/* Floating Actions on Map */}
        <View style={[styles.floatingActionGroup, { bottom: Math.max(insets.bottom + 78, 84) }]}>
          <TouchableOpacity
            activeOpacity={0.85}
            hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}
            onPress={handleRecenter}
            style={[styles.floatingCircleBtn, { backgroundColor: colors.surface, borderColor: colors.hairline }]}
            accessibilityLabel={t.collab.recenterMap}
          >
            <LocateFixed size={18} color={colors.sage} />
          </TouchableOpacity>

          <TouchableOpacity
            activeOpacity={0.85}
            onPress={handleSendToChat}
            disabled={isSendingToChat || !myCoords}
            style={[
              styles.floatingCheckinBtn,
              {
                backgroundColor: colors.primary,
                opacity: isSendingToChat || !myCoords ? 0.7 : 1,
              },
            ]}
            accessibilityRole="button"
            accessibilityLabel={t.collab.sendStaticLocationHint}
          >
            {isSendingToChat ? (
              <ActivityIndicator size="small" color={colors.onPrimary} />
            ) : chatSentSuccess ? (
              <CheckCircle2 size={15} color={colors.onPrimary} />
            ) : (
              <Send size={16} color={colors.onPrimary} />
            )}
          </TouchableOpacity>
        </View>
      </View>

      {/* Modal: Set Meeting Point */}
      <Modal
        visible={isMeetingModalOpen}
        animationType="fade"
        transparent
        onRequestClose={() => setIsMeetingModalOpen(false)}
      >
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          style={styles.modalBackdrop}
        >
          <View style={[styles.modalCard, { backgroundColor: colors.surface, borderColor: colors.hairline }]}>
            <View style={styles.modalHeaderRow}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                <Flag size={18} color={colors.primary} />
                <Text style={[styles.modalTitle, { color: colors.text }]}>
                  {meetingPoint ? t.collab.editMeetingPoint : t.collab.setMeetingPoint}
                </Text>
              </View>
              <TouchableOpacity onPress={() => setIsMeetingModalOpen(false)}>
                <X size={18} color={colors.subtle} />
              </TouchableOpacity>
            </View>

            <Text style={[styles.inputLabel, { color: colors.subtle }]}>
              {t.collab.meetingPointTitle}
            </Text>
            <TextInput
              value={meetingTitle}
              onChangeText={setMeetingTitle}
              placeholder={getUiExt(locale).eGMainGateCentral}
              placeholderTextColor={colors.subtle}
              autoFocus
              style={[styles.input, { color: colors.text, borderColor: colors.hairline, backgroundColor: colors.canvas }]}
            />

            <Text style={[styles.inputLabel, { color: colors.subtle, marginTop: 12 }]}>
              {t.collab.meetingPointAddressPlaceholder}
            </Text>
            <MobileLocationSearchInput
              value={meetingAddress}
              onChange={setMeetingAddress}
              onSelectCoords={(coords) => {
                setMeetingLat(coords.lat);
                setMeetingLng(coords.lng);
                if (!meetingTitle) setMeetingTitle(coords.title);
                webViewRef.current?.injectJavaScript(`
                  if (window.dropTempPin) {
                    window.dropTempPin(${coords.lat}, ${coords.lng}, '${coords.title}');
                  }
                  true;
                `);
              }}
              placeholder={t.collab.meetingPointAddressPlaceholder}
            />

            {meetingLat !== null && meetingLng !== null && (
              <Text style={{ fontSize: 11, color: colors.subtle, marginTop: 8 }}>
                {getUiExt(locale).pinCoordinates}: {meetingLat.toFixed(4)}, {meetingLng.toFixed(4)}
              </Text>
            )}

            <View style={styles.modalActions}>
              <TouchableOpacity
                onPress={() => setIsMeetingModalOpen(false)}
                disabled={isSavingMeetingPoint}
                style={styles.modalCancelBtn}
              >
                <Text style={[styles.modalCancelText, { color: colors.subtle }]}>
                  {t.common.cancel}
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                onPress={handleSaveMeetingPoint}
                disabled={isSavingMeetingPoint}
                style={[styles.modalSubmitBtn, { backgroundColor: colors.primary }]}
              >
                {isSavingMeetingPoint ? (
                  <ActivityIndicator size="small" color={MOBILE_PALETTE.white} />
                ) : (
                  <Text style={[styles.modalSubmitText, { color: MOBILE_PALETTE.white }]}>
                    {t.common.save}
                  </Text>
                )}
              </TouchableOpacity>
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  mapContainer: {
    flex: 1,
  },
  webView: {
    flex: 1,
  },
  topActionsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  durationCycleShell: {
    height: 38,
    borderRadius: 999,
    borderWidth: StyleSheet.hairlineWidth,
    overflow: 'hidden',
    justifyContent: 'center',
  },
  durationTouch: {
    height: '100%',
    paddingHorizontal: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  durationCycleText: {
    fontSize: 12,
    fontWeight: '700',
  },
  startBtn: {
    height: 36,
    paddingHorizontal: 14,
    borderRadius: 999,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.15,
    shadowRadius: 4,
    elevation: 2,
  },
  startBtnText: {
    fontSize: 12,
    fontWeight: '700',
  },
  stopBtn: {
    height: 36,
    paddingHorizontal: 14,
    borderRadius: 999,
    backgroundColor: MOBILE_PALETTE.dangerDark,
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.2,
    shadowRadius: 4,
    elevation: 2,
  },
  stopBtnText: {
    color: MOBILE_PALETTE.white,
    fontSize: 12,
    fontWeight: '700',
  },
  iconActionBtn: {
    width: 36,
    height: 36,
    borderRadius: webUserRadius.capsule,
    borderWidth: StyleSheet.hairlineWidth,
    justifyContent: 'center',
    alignItems: 'center',
  },
  meetingBannerWrapper: {
    position: 'absolute',
    left: 16,
    right: 16,
    zIndex: 25,
  },
  meetingBannerCard: {
    borderWidth: 1,
    borderRadius: webUserRadius.surface,
    paddingHorizontal: 12,
    paddingVertical: 8,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.12,
    shadowRadius: 6,
    elevation: 3,
  },
  meetingTitleText: {
    fontSize: 12,
    fontWeight: '700',
  },
  meetingDistText: {
    fontSize: 11,
    fontWeight: '600',
    marginTop: 1,
  },
  meetingDeleteBtn: {
    padding: 4,
  },
  errorWrapper: {
    position: 'absolute',
    left: 16,
    right: 16,
    zIndex: 40,
    alignItems: 'center',
  },
  errorBanner: {
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 8,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    width: '100%',
  },
  errorText: {
    fontSize: 12,
    fontWeight: '600',
    flex: 1,
  },
  floatingActionGroup: {
    position: 'absolute',
    right: 16,
    flexDirection: 'column',
    alignItems: 'center',
    gap: 8,
    zIndex: 20,
  },
  floatingCircleBtn: {
    width: 44,
    height: 44,
    borderRadius: webUserRadius.capsule,
    borderWidth: StyleSheet.hairlineWidth,
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.15,
    shadowRadius: 6,
    elevation: 3,
  },
  floatingCheckinBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.2,
    shadowRadius: 6,
    elevation: 3,
  },
  // Modal
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 20,
  },
  modalCard: {
    borderRadius: webUserRadius.surface,
    borderWidth: 1,
    padding: 20,
    width: '100%',
    maxWidth: 360,
  },
  modalHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 14,
  },
  modalTitle: {
    fontSize: 15,
    fontWeight: '700',
  },
  inputLabel: {
    fontSize: 12,
    fontWeight: '600',
    marginBottom: 6,
  },
  input: {
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 13,
  },
  modalActions: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    alignItems: 'center',
    gap: 8,
    marginTop: 16,
  },
  modalCancelBtn: {
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: 8,
  },
  modalCancelText: {
    fontSize: 12,
    fontWeight: '600',
  },
  modalSubmitBtn: {
    paddingHorizontal: 18,
    paddingVertical: 9,
    borderRadius: 999,
    minWidth: 80,
    alignItems: 'center',
  },
  modalSubmitText: {
    fontSize: 12,
    fontWeight: '700',
  },
});
