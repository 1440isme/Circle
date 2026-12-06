import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, LayoutChangeEvent, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useAudioPlayer, useAudioPlayerStatus, setAudioModeAsync } from 'expo-audio';
import type { AudioPlayer } from 'expo-audio';
import { Pause, Play, Volume2 } from 'lucide-react-native';
import { useLanguageStore } from '../../stores/language.store';
import { useThemeStore } from '../../stores/theme.store';
import { MOBILE_PALETTE } from '../../constants/theme';
import { getStorageItem, setStorageItem } from '../../services/storage';
import { triggerSendHaptic as triggerLightHaptic } from '../../services/sound.service';

const PLAYED_VOICES_KEY = 'circle_played_voices_v1';
const MAX_STORED_PLAYED_IDS = 500;
const WAVEFORM_BAR_COUNT = 22;

let activeMobilePlayer: AudioPlayer | null = null;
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
  const r = parseInt(fullHex.slice(0, 2), 16);
  const g = parseInt(fullHex.slice(2, 4), 16);
  const b = parseInt(fullHex.slice(4, 6), 16);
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

export const MobileVoiceMessagePlayer: React.FC<MobileVoiceMessagePlayerProps> = ({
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
  const { colors, resolvedTheme } = useThemeStore();
  const isDark = resolvedTheme === 'dark';

  const [resolvedUrl, setResolvedUrl] = useState<string | null>(src ?? null);
  const [isResolving, setIsResolving] = useState(false);
  const [hasError, setHasError] = useState(false);
  const [hasPlayed, setHasPlayed] = useState<boolean>(() =>
    Boolean(messageId && playedIdsCache?.has(messageId)),
  );
  const [trackWidth, setTrackWidth] = useState(0);
  const pendingPlayRef = useRef(false);

  const player = useAudioPlayer(resolvedUrl ? { uri: resolvedUrl } : null);
  const status = useAudioPlayerStatus(player);

  useEffect(() => {
    setResolvedUrl(src ?? null);
  }, [src]);

  useEffect(() => {
    if (!messageId || isPreview) return;
    let active = true;
    loadPlayedIds().then((set) => {
      if (active && set.has(messageId)) setHasPlayed(true);
    });
    return () => {
      active = false;
    };
  }, [messageId, isPreview]);

  // If we resolved URL lazily right after user pressed play, start playing once loaded
  useEffect(() => {
    if (pendingPlayRef.current && resolvedUrl && status.isLoaded) {
      pendingPlayRef.current = false;
      try {
        if (activeMobilePlayer && activeMobilePlayer !== player) {
          activeMobilePlayer.pause();
        }
        activeMobilePlayer = player;
        player.play();
      } catch {
        setHasError(true);
      }
    }
  }, [resolvedUrl, status.isLoaded, player]);

  // Reset playhead on finish
  useEffect(() => {
    if (status.didJustFinish) {
      if (activeMobilePlayer === player) {
        activeMobilePlayer = null;
      }
      player.seekTo(0).catch(() => {});
    }
  }, [status.didJustFinish, player]);

  useEffect(() => {
    return () => {
      if (activeMobilePlayer === player) {
        activeMobilePlayer = null;
      }
      try {
        player.pause();
      } catch {
        // Ignore cleanup errors
      }
    };
  }, [player]);

  const bars = useMemo(
    () => buildWaveformBars(messageId || resolvedUrl || 'circle-mobile-voice'),
    [messageId, resolvedUrl],
  );

  const handleTogglePlay = useCallback(async () => {
    triggerLightHaptic();
    setHasError(false);

    if (status.playing) {
      player.pause();
      if (activeMobilePlayer === player) {
        activeMobilePlayer = null;
      }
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
          pendingPlayRef.current = true;
          setResolvedUrl(url);
          if (messageId && !isPreview) {
            setHasPlayed(true);
            void markVoicePlayed(messageId);
          }
          setIsResolving(false);
          return;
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

    if (activeMobilePlayer && activeMobilePlayer !== player) {
      try {
        activeMobilePlayer.pause();
      } catch {
        // Ignore
      }
    }
    activeMobilePlayer = player;
    if (status.duration > 0 && status.currentTime >= status.duration - 0.15) {
      await player.seekTo(0).catch(() => {});
    }
    player.play();

    if (messageId && !isPreview) {
      setHasPlayed(true);
      void markVoicePlayed(messageId);
    }
  }, [status.playing, status.duration, status.currentTime, player, resolvedUrl, resolveSrc, messageId, isPreview]);

  const handleTrackLayout = (e: LayoutChangeEvent) => {
    setTrackWidth(e.nativeEvent.layout.width);
  };

  const handleSeekPress = useCallback(
    (locationX: number) => {
      if (trackWidth <= 0) return;
      const total = status.duration > 0 ? status.duration : (durationSeconds ?? 0);
      if (total <= 0) return;
      const ratio = Math.max(0, Math.min(1, locationX / trackWidth));
      player.seekTo(ratio * total).catch(() => {});
    },
    [trackWidth, status.duration, durationSeconds, player],
  );

  const effectiveDuration = status.duration > 0 ? status.duration : (durationSeconds ?? 0);
  const currentTime = status.currentTime || 0;
  const progress = effectiveDuration > 0 ? Math.min(1, currentTime / effectiveDuration) : 0;
  const displayTime = status.playing || currentTime > 0 ? currentTime : effectiveDuration;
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
        accessibilityLabel={status.playing ? t.chat.voicePauseAction : t.chat.voicePlayAction}
        style={[styles.playButton, { backgroundColor: playBtnBg }]}
      >
        {isResolving || status.isBuffering ? (
          <ActivityIndicator size="small" color={playIconColor} />
        ) : status.playing ? (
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
};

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
