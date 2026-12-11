import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, LayoutChangeEvent, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { createAudioPlayer, setAudioModeAsync } from 'expo-audio';
import type { AudioPlayer, AudioStatus } from 'expo-audio';
import { Pause, Play, Volume2 } from 'lucide-react-native';
import { useLanguageStore } from '../../stores/language.store';
import { useThemeStore } from '../../stores/theme.store';
import { MOBILE_PALETTE } from '../../constants/theme';
import { getStorageItem, setStorageItem } from '../../services/storage';
import { triggerSendHaptic as triggerLightHaptic } from '../../services/sound.service';

const PLAYED_VOICES_KEY = 'circle_played_voices_v1';
const MAX_STORED_PLAYED_IDS = 500;
const WAVEFORM_BAR_COUNT = 22;

interface SharedPlaybackSnapshot {
  playing: boolean;
  isBuffering: boolean;
  currentTime: number;
  duration: number;
}

const IDLE_SNAPSHOT: SharedPlaybackSnapshot = {
  playing: false,
  isBuffering: false,
  currentTime: 0,
  duration: 0,
};

type SnapshotListener = (snapshot: SharedPlaybackSnapshot) => void;

// Shared singleton native AudioPlayer controller:
// Idle voice bubbles mount zero native AudioPlayer instances; a single player is created lazily on Play.
let sharedPlayer: AudioPlayer | null = null;
let sharedStatusSub: { remove: () => void } | null = null;
let activeOwnerKey: string | null = null;
let activeSnapshot: SharedPlaybackSnapshot = IDLE_SNAPSHOT;
const listenersByOwner = new Map<string, Set<SnapshotListener>>();
let anonymousInstanceCounter = 0;

function emitToOwner(ownerKey: string, snapshot: SharedPlaybackSnapshot) {
  const set = listenersByOwner.get(ownerKey);
  if (!set) return;
  set.forEach((listener) => {
    try {
      listener(snapshot);
    } catch {
      // ignore listener errors
    }
  });
}

function disposeSharedPlayer() {
  const prevOwner = activeOwnerKey;
  activeOwnerKey = null;
  activeSnapshot = IDLE_SNAPSHOT;

  if (sharedStatusSub) {
    try {
      sharedStatusSub.remove();
    } catch {
      // ignore
    }
    sharedStatusSub = null;
  }

  if (sharedPlayer) {
    try {
      sharedPlayer.pause();
    } catch {
      // ignore
    }
    try {
      sharedPlayer.remove();
    } catch {
      // ignore
    }
    sharedPlayer = null;
  }

  if (prevOwner) {
    emitToOwner(prevOwner, IDLE_SNAPSHOT);
  }
}

function subscribeVoicePlayback(ownerKey: string, listener: SnapshotListener): () => void {
  let set = listenersByOwner.get(ownerKey);
  if (!set) {
    set = new Set();
    listenersByOwner.set(ownerKey, set);
  }
  set.add(listener);

  if (activeOwnerKey === ownerKey) {
    listener(activeSnapshot);
  }

  return () => {
    const currentSet = listenersByOwner.get(ownerKey);
    if (!currentSet) return;
    currentSet.delete(listener);
    if (currentSet.size === 0) {
      listenersByOwner.delete(ownerKey);
    }
  };
}

function playSharedVoice(ownerKey: string, uri: string) {
  if (activeOwnerKey === ownerKey && sharedPlayer) {
    if (activeSnapshot.duration > 0 && activeSnapshot.currentTime >= activeSnapshot.duration - 0.15) {
      sharedPlayer.seekTo(0).catch(() => {});
    }
    sharedPlayer.play();
    return;
  }

  disposeSharedPlayer();

  activeOwnerKey = ownerKey;
  activeSnapshot = {
    playing: false,
    isBuffering: true,
    currentTime: 0,
    duration: 0,
  };
  emitToOwner(ownerKey, activeSnapshot);

  const player = createAudioPlayer({ uri }, { updateInterval: 120 });
  sharedPlayer = player;

  sharedStatusSub = player.addListener('playbackStatusUpdate', (status: AudioStatus) => {
    if (activeOwnerKey !== ownerKey || sharedPlayer !== player) return;

    if (status.didJustFinish) {
      disposeSharedPlayer();
      return;
    }

    const nextSnapshot: SharedPlaybackSnapshot = {
      playing: Boolean(status.playing),
      isBuffering: Boolean(status.isBuffering),
      currentTime: status.currentTime || 0,
      duration: status.duration || 0,
    };
    activeSnapshot = nextSnapshot;
    emitToOwner(ownerKey, nextSnapshot);
  });

  player.play();
}

function pauseSharedVoice(ownerKey: string) {
  if (activeOwnerKey !== ownerKey || !sharedPlayer) return;
  try {
    sharedPlayer.pause();
  } catch {
    // ignore
  }
  activeSnapshot = {
    ...activeSnapshot,
    playing: false,
    isBuffering: false,
  };
  emitToOwner(ownerKey, activeSnapshot);
}

function seekSharedVoice(ownerKey: string, seconds: number) {
  if (activeOwnerKey !== ownerKey || !sharedPlayer) return;
  sharedPlayer.seekTo(seconds).catch(() => {});
  activeSnapshot = {
    ...activeSnapshot,
    currentTime: seconds,
  };
  emitToOwner(ownerKey, activeSnapshot);
}

function releaseSharedVoiceIfActive(ownerKey: string) {
  if (activeOwnerKey === ownerKey) {
    disposeSharedPlayer();
  }
}

let playedIdsCache: Set<string> | null = null;

async function loadPlayedIds(): Promise<Set<string>> {
  if (playedIdsCache) return playedIdsCache;
  try {
    const raw = await getStorageItem(PLAYED_VOICES_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    playedIdsCache = Array.isArray(parsed)
      ? new Set(parsed.filter((v) => typeof v === 'string'))
      : new Set();
  } catch {
    playedIdsCache = new Set();
  }
  return playedIdsCache;
}

async function markVoicePlayed(messageId: string): Promise<void> {
  if (!messageId) return;
  const set = await loadPlayedIds();
  if (set.has(messageId)) return;
  set.add(messageId);
  const trimmed = Array.from(set).slice(-MAX_STORED_PLAYED_IDS);
  playedIdsCache = new Set(trimmed);
  try {
    await setStorageItem(PLAYED_VOICES_KEY, JSON.stringify(trimmed));
  } catch {
    // Ignore storage write errors
  }
}

export function formatMobileVoiceDuration(seconds: number): string {
  const safe = Math.max(0, Math.floor(Number.isFinite(seconds) ? seconds : 0));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

function isLightHexColor(hexColor?: string): boolean {
  if (!hexColor) return false;
  const cleaned = hexColor.trim().replace(/^#/, '');
  const fullHex =
    cleaned.length === 3
      ? cleaned.split('').map((c) => c + c).join('')
      : cleaned.length === 6
      ? cleaned
      : null;
  if (!fullHex || !/^[0-9a-f]{6}$/i.test(fullHex)) return false;
  const r = Number.parseInt(fullHex.slice(0, 2), 16);
  const g = Number.parseInt(fullHex.slice(2, 4), 16);
  const b = Number.parseInt(fullHex.slice(4, 6), 16);
  const luminance = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  return luminance >= 0.72;
}

function buildWaveformBars(seedKey: string): number[] {
  let hash = 2166136261;
  for (let i = 0; i < seedKey.length; i += 1) {
    hash ^= seedKey.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  const bars: number[] = [];
  for (let i = 0; i < WAVEFORM_BAR_COUNT; i += 1) {
    hash ^= hash << 13;
    hash ^= hash >>> 17;
    hash ^= hash << 5;
    const norm = Math.abs(hash % 100) / 100;
    const envelope = 0.45 + 0.55 * Math.sin(((i + 1) / (WAVEFORM_BAR_COUNT + 1)) * Math.PI);
    bars.push(Math.max(5, Math.min(22, Math.round((0.28 + norm * 0.72) * envelope * 22))));
  }
  return bars;
}

export interface MobileVoiceMessagePlayerProps {
  messageId?: string;
  src?: string | null;
  resolveSrc?: () => Promise<string | null | undefined>;
  durationSeconds?: number | null;
  isSenderMe?: boolean;
  senderTextColor?: string;
  isPreview?: boolean;
  compact?: boolean;
}

export const MobileVoiceMessagePlayer: React.FC<MobileVoiceMessagePlayerProps> = React.memo(({
  messageId,
  src,
  resolveSrc,
  durationSeconds,
  isSenderMe = false,
  senderTextColor,
  isPreview = false,
  compact = false,
}) => {
  const t = useLanguageStore((s) => s.t);
  const colors = useThemeStore((s) => s.colors);
  const resolvedTheme = useThemeStore((s) => s.resolvedTheme);
  const isDark = resolvedTheme === 'dark';

  const fallbackKeyRef = useRef<string | null>(null);
  if (!fallbackKeyRef.current) {
    fallbackKeyRef.current = `voice_instance_${++anonymousInstanceCounter}`;
  }
  const ownerKey = messageId || src || fallbackKeyRef.current;

  const [resolvedUrl, setResolvedUrl] = useState<string | null>(src ?? null);
  const [isResolving, setIsResolving] = useState(false);
  const [hasError, setHasError] = useState(false);
  const [hasPlayed, setHasPlayed] = useState<boolean>(() =>
    Boolean(messageId && playedIdsCache?.has(messageId)),
  );
  const [trackWidth, setTrackWidth] = useState(0);
  const [playback, setPlayback] = useState<SharedPlaybackSnapshot>(() =>
    activeOwnerKey === ownerKey ? activeSnapshot : IDLE_SNAPSHOT,
  );

  useEffect(() => {
    setResolvedUrl(src ?? null);
  }, [src]);

  useEffect(() => {
    setPlayback(activeOwnerKey === ownerKey ? activeSnapshot : IDLE_SNAPSHOT);
    const unsubscribe = subscribeVoicePlayback(ownerKey, (snapshot) => {
      setPlayback(snapshot);
    });
    return () => {
      unsubscribe();
      releaseSharedVoiceIfActive(ownerKey);
    };
  }, [ownerKey]);

  useEffect(() => {
    if (!messageId || isPreview) return;
    let active = true;
    void loadPlayedIds().then((set) => {
      if (active && set.has(messageId)) setHasPlayed(true);
    });
    return () => {
      active = false;
    };
  }, [messageId, isPreview]);

  const bars = useMemo(
    () => buildWaveformBars(messageId || resolvedUrl || 'circle-mobile-voice'),
    [messageId, resolvedUrl],
  );

  const handleTogglePlay = useCallback(async () => {
    triggerLightHaptic();
    setHasError(false);

    if (playback.playing) {
      pauseSharedVoice(ownerKey);
      return;
    }

    try {
      await setAudioModeAsync({
        allowsRecording: false,
        playsInSilentMode: true,
      });
    } catch {
      // Non-fatal audio mode hint
    }

    let url = resolvedUrl;
    if (!url && resolveSrc) {
      setIsResolving(true);
      try {
        url = (await resolveSrc()) ?? null;
        if (url) {
          setResolvedUrl(url);
        }
      } catch {
        setHasError(true);
        setIsResolving(false);
        return;
      }
      setIsResolving(false);
    }

    if (!url) {
      setHasError(true);
      return;
    }

    try {
      playSharedVoice(ownerKey, url);
      if (messageId && !isPreview) {
        setHasPlayed(true);
        void markVoicePlayed(messageId);
      }
    } catch {
      setHasError(true);
    }
  }, [playback.playing, ownerKey, resolvedUrl, resolveSrc, messageId, isPreview]);

  const handleTrackLayout = useCallback((e: LayoutChangeEvent) => {
    setTrackWidth(e.nativeEvent.layout.width);
  }, []);

  const handleSeekPress = useCallback(
    (locationX: number) => {
      if (trackWidth <= 0) return;
      const total = playback.duration > 0 ? playback.duration : (durationSeconds ?? 0);
      if (total <= 0) return;
      const ratio = Math.max(0, Math.min(1, locationX / trackWidth));
      seekSharedVoice(ownerKey, ratio * total);
    },
    [trackWidth, playback.duration, durationSeconds, ownerKey],
  );

  const effectiveDuration = playback.duration > 0 ? playback.duration : (durationSeconds ?? 0);
  const currentTime = playback.currentTime || 0;
  const progress = effectiveDuration > 0 ? Math.min(1, currentTime / effectiveDuration) : 0;
  const displayTime = playback.playing || currentTime > 0 ? currentTime : effectiveDuration;
  const showUnplayedDot = !isPreview && !isSenderMe && Boolean(messageId) && !hasPlayed;

  const isWhiteSenderText = isLightHexColor(senderTextColor);
  const hasDarkSenderInk =
    isSenderMe && !isPreview && !isWhiteSenderText && (Boolean(senderTextColor) || !isDark);

  const primaryText =
    isPreview || !isSenderMe
      ? colors.text
      : senderTextColor || (hasDarkSenderInk ? colors.text : MOBILE_PALETTE.white);
  const subtleText =
    isPreview || !isSenderMe
      ? colors.subtle
      : senderTextColor || (hasDarkSenderInk ? colors.text : MOBILE_PALETTE.white);
  const filledBarColor =
    isPreview || !isSenderMe
      ? colors.primary
      : senderTextColor || (hasDarkSenderInk ? colors.text : MOBILE_PALETTE.white);
  const unfilledBarColor =
    isPreview || !isSenderMe
      ? (isDark ? 'rgba(255,255,255,0.20)' : 'rgba(0,0,0,0.16)')
      : hasDarkSenderInk
      ? 'rgba(0,0,0,0.22)'
      : 'rgba(255,255,255,0.34)';
  const playBtnBg =
    isPreview || !isSenderMe
      ? colors.primary
      : hasDarkSenderInk
      ? 'rgba(0,0,0,0.12)'
      : 'rgba(255,255,255,0.20)';
  const playIconColor =
    isPreview || !isSenderMe
      ? MOBILE_PALETTE.white
      : senderTextColor || (hasDarkSenderInk ? colors.text : MOBILE_PALETTE.white);

  return (
    <View style={[styles.container, compact ? styles.compactContainer : styles.bubbleContainer]}>
      <TouchableOpacity
        activeOpacity={0.8}
        onPress={handleTogglePlay}
        disabled={isResolving}
        accessibilityRole="button"
        accessibilityLabel={playback.playing ? t.chat.voicePauseAction : t.chat.voicePlayAction}
        style={[styles.playButton, { backgroundColor: playBtnBg }]}
      >
        {isResolving || playback.isBuffering ? (
          <ActivityIndicator size="small" color={playIconColor} />
        ) : playback.playing ? (
          <Pause size={16} color={playIconColor} fill={playIconColor} />
        ) : (
          <Play size={16} color={playIconColor} fill={playIconColor} style={{ marginLeft: 2 }} />
        )}
      </TouchableOpacity>

      <View style={styles.waveColumn}>
        <TouchableOpacity
          activeOpacity={1}
          onLayout={handleTrackLayout}
          onPress={(e) => handleSeekPress(e.nativeEvent.locationX)}
          accessibilityRole="adjustable"
          accessibilityLabel={t.chat.voiceSeekLabel}
          style={styles.waveformRow}
        >
          {bars.map((heightPx, idx) => {
            const barProgress = (idx + 0.5) / bars.length;
            const isFilled = progress >= barProgress;
            return (
              <View
                key={idx}
                style={[
                  styles.waveBar,
                  {
                    height: heightPx,
                    backgroundColor: isFilled ? filledBarColor : unfilledBarColor,
                  },
                ]}
              />
            );
          })}
        </TouchableOpacity>

        <View style={styles.metaRow}>
          <Text
            style={[
              styles.durationText,
              { color: subtleText, opacity: isPreview || !isSenderMe ? 0.9 : 0.85 },
            ]}
            numberOfLines={1}
          >
            {hasError ? t.chat.voicePlayError : formatMobileVoiceDuration(displayTime)}
          </Text>

          {!isPreview && showUnplayedDot ? (
            <View style={[styles.unplayedDot, { backgroundColor: colors.primary }]} />
          ) : !isPreview && !isSenderMe && hasPlayed ? (
            <View style={styles.playedBadge}>
              <Volume2 size={10} color={primaryText} style={{ opacity: 0.65 }} />
              <Text style={[styles.playedLabel, { color: subtleText }]}>
                {t.chat.voicePlayedLabel}
              </Text>
            </View>
          ) : null}
        </View>
      </View>
    </View>
  );
});
MobileVoiceMessagePlayer.displayName = 'MobileVoiceMessagePlayer';

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  bubbleContainer: {
    width: 224,
    maxWidth: 268,
    paddingVertical: 2,
  },
  compactContainer: {
    flex: 1,
    minWidth: 160,
  },
  playButton: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  waveColumn: {
    flex: 1,
    minWidth: 0,
    gap: 4,
  },
  waveformRow: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    height: 24,
    gap: 2.5,
  },
  waveBar: {
    width: 3,
    borderRadius: 999,
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 6,
  },
  durationText: {
    fontSize: 10,
    fontWeight: '600',
    fontVariant: ['tabular-nums'],
  },
  unplayedDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  playedBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
  },
  playedLabel: {
    fontSize: 9,
    fontWeight: '600',
    opacity: 0.75,
  },
});
