'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Loader2, Pause, Play, Volume2 } from 'lucide-react';
import { useLanguageStore } from '../../stores/language.store';

const PLAYED_VOICES_STORAGE_KEY = 'circle_played_voices_v1';
const MAX_STORED_PLAYED_IDS = 500;
const WAVEFORM_BAR_COUNT = 24;

// Module-level coordination: only one voice message plays at a time
let activeAudioElement: HTMLAudioElement | null = null;
let activePauseCallback: (() => void) | null = null;

function readPlayedVoiceIds(): Set<string> {
  if (typeof window === 'undefined') return new Set();
  try {
    const raw = window.localStorage.getItem(PLAYED_VOICES_STORAGE_KEY);
    if (!raw) return new Set();
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? new Set(parsed.filter((v) => typeof v === 'string')) : new Set();
  } catch {
    return new Set();
  }
}

function markVoiceMessagePlayed(messageId: string): void {
  if (typeof window === 'undefined' || !messageId) return;
  try {
    const existing = Array.from(readPlayedVoiceIds());
    if (existing.includes(messageId)) return;
    existing.push(messageId);
    const trimmed = existing.slice(-MAX_STORED_PLAYED_IDS);
    window.localStorage.setItem(PLAYED_VOICES_STORAGE_KEY, JSON.stringify(trimmed));
  } catch {
    // Ignore storage quota errors
  }
}

export function formatVoiceDuration(seconds: number): string {
  const safe = Math.max(0, Math.floor(Number.isFinite(seconds) ? seconds : 0));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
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
    // Create a natural speech envelope (slightly taller in the middle)
    const envelope = 0.45 + 0.55 * Math.sin(((i + 1) / (WAVEFORM_BAR_COUNT + 1)) * Math.PI);
    bars.push(Math.max(24, Math.min(100, Math.round((0.28 + norm * 0.72) * envelope * 100))));
  }
  return bars;
}

export interface VoiceMessagePlayerProps {
  messageId?: string;
  src?: string | null;
  resolveSrc?: () => Promise<string | null | undefined>;
  durationSeconds?: number | null;
  isSenderMe?: boolean;
  isPreview?: boolean;
  compact?: boolean;
}

export const VoiceMessagePlayer: React.FC<VoiceMessagePlayerProps> = ({
  messageId,
  src,
  resolveSrc,
  durationSeconds,
  isSenderMe = false,
  isPreview = false,
  compact = false,
}) => {
  const t = useLanguageStore((s) => s.t);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [resolvedUrl, setResolvedUrl] = useState<string | null>(src ?? null);
  const [isLoading, setIsLoading] = useState(false);
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState<number>(durationSeconds ?? 0);
  const [hasError, setHasError] = useState(false);
  const [hasPlayed, setHasPlayed] = useState<boolean>(() =>
    messageId ? readPlayedVoiceIds().has(messageId) : false,
  );

  useEffect(() => {
    setResolvedUrl(src ?? null);
  }, [src]);

  useEffect(() => {
    if (typeof durationSeconds === 'number' && durationSeconds > 0 && duration === 0) {
      setDuration(durationSeconds);
    }
  }, [durationSeconds, duration]);

  const bars = useMemo(
    () => buildWaveformBars(messageId || resolvedUrl || 'circle-voice'),
    [messageId, resolvedUrl],
  );

  const stopOwnPlayback = useCallback(() => {
    const audio = audioRef.current;
    if (audio && !audio.paused) {
      audio.pause();
    }
    setIsPlaying(false);
  }, []);

  useEffect(() => {
    return () => {
      const audio = audioRef.current;
      if (audio) {
        audio.pause();
        if (activeAudioElement === audio) {
          activeAudioElement = null;
          activePauseCallback = null;
        }
        audio.src = '';
        audioRef.current = null;
      }
    };
  }, []);

  const ensureAudioElement = useCallback(async (): Promise<HTMLAudioElement | null> => {
    let url = resolvedUrl;
    if (!url && resolveSrc) {
      setIsLoading(true);
      try {
        url = (await resolveSrc()) ?? null;
        if (url) setResolvedUrl(url);
      } catch {
        setHasError(true);
        setIsLoading(false);
        return null;
      } finally {
        setIsLoading(false);
      }
    }
    if (!url) {
      setHasError(true);
      return null;
    }

    if (!audioRef.current || audioRef.current.src !== url) {
      if (audioRef.current) {
        audioRef.current.pause();
      }
      const audio = new Audio(url);
      audio.preload = 'metadata';
      audio.addEventListener('loadedmetadata', () => {
        if (Number.isFinite(audio.duration) && audio.duration > 0) {
          setDuration(audio.duration);
        }
      });
      audio.addEventListener('timeupdate', () => {
        setCurrentTime(audio.currentTime);
        if (Number.isFinite(audio.duration) && audio.duration > 0) {
          setDuration(audio.duration);
        }
      });
      audio.addEventListener('ended', () => {
        setIsPlaying(false);
        setCurrentTime(0);
        if (activeAudioElement === audio) {
          activeAudioElement = null;
          activePauseCallback = null;
        }
      });
      audio.addEventListener('error', () => {
        setHasError(true);
        setIsPlaying(false);
        setIsLoading(false);
      });
      audioRef.current = audio;
    }
    return audioRef.current;
  }, [resolvedUrl, resolveSrc]);

  const handleTogglePlay = async (e: React.MouseEvent) => {
    e.stopPropagation();
    setHasError(false);

    if (isPlaying && audioRef.current) {
      audioRef.current.pause();
      setIsPlaying(false);
      if (activeAudioElement === audioRef.current) {
        activeAudioElement = null;
        activePauseCallback = null;
      }
      return;
    }

    const audio = await ensureAudioElement();
    if (!audio) return;

    if (activeAudioElement && activeAudioElement !== audio) {
      activeAudioElement.pause();
      activePauseCallback?.();
    }

    try {
      setIsLoading(true);
      await audio.play();
      activeAudioElement = audio;
      activePauseCallback = stopOwnPlayback;
      setIsPlaying(true);
      if (messageId && !isPreview) {
        markVoiceMessagePlayed(messageId);
        setHasPlayed(true);
      }
    } catch {
      setHasError(true);
      setIsPlaying(false);
    } finally {
      setIsLoading(false);
    }
  };

  const handleSeek = async (e: React.MouseEvent<HTMLDivElement>) => {
    e.stopPropagation();
    const rect = e.currentTarget.getBoundingClientRect();
    if (rect.width <= 0) return;
    const ratio = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
    const audio = await ensureAudioElement();
    if (!audio) return;
    const targetDuration = Number.isFinite(audio.duration) && audio.duration > 0 ? audio.duration : duration;
    if (targetDuration > 0) {
      const nextTime = ratio * targetDuration;
      audio.currentTime = nextTime;
      setCurrentTime(nextTime);
    }
  };

  const effectiveDuration = duration > 0 ? duration : (durationSeconds ?? 0);
  const progress = effectiveDuration > 0 ? Math.min(1, currentTime / effectiveDuration) : 0;
  const displayTime = isPlaying || currentTime > 0 ? currentTime : effectiveDuration;
  const showUnplayedDot = !isPreview && !isSenderMe && Boolean(messageId) && !hasPlayed;

  return (
    <div role="button" tabIndex={0} onKeyDown={(e) => { if (e.target === e.currentTarget && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); e.currentTarget.click(); } }}
      className={`flex items-center gap-2.5 select-none ${
        compact ? 'min-w-[180px] flex-1' : 'min-w-[220px] max-w-[290px] py-0.5'
      }`}
      onClick={(e) => e.stopPropagation()}
    >
      {/* Play / Pause Button */}
      <button
        type="button"
        onClick={handleTogglePlay}
        disabled={isLoading}
        aria-label={isPlaying ? t.chat.voicePauseAction : t.chat.voicePlayAction}
        title={isPlaying ? t.chat.voicePauseAction : t.chat.voicePlayAction}
        className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full transition-all active:scale-95 cursor-pointer ${
          isPreview
            ? 'bg-circle-primary text-circle-charcoal hover:bg-circle-sage shadow-xs'
            : isSenderMe
            ? 'bg-black/15 hover:bg-black/25 dark:bg-white/20 dark:hover:bg-white/30 text-current'
            : 'msg-bubble-mention-other hover:opacity-85 shadow-xs'
        }`}
      >
        {isLoading ? (
          <Loader2 className="h-4 w-4 animate-spin" />
        ) : isPlaying ? (
          <Pause className="h-4 w-4 fill-current" />
        ) : (
          <Play className="h-4 w-4 fill-current translate-x-[1px]" />
        )}
      </button>

      {/* Waveform Scrubber + Duration */}
      <div className="flex flex-1 flex-col gap-1 min-w-0">
        <div
          role="slider"
          tabIndex={0}
          aria-label={t.chat.voiceSeekLabel}
          aria-valuemin={0}
          aria-valuemax={Math.round(effectiveDuration)}
          aria-valuenow={Math.round(currentTime)}
          onClick={handleSeek}
          className="flex h-7 items-center gap-[3px] cursor-pointer"
        >
          {bars.map((heightPct, idx) => {
            const barProgress = (idx + 0.5) / bars.length;
            const isFilled = progress >= barProgress;
            return (
              <span
                key={idx}
                className={`flex-1 rounded-full transition-colors duration-100 ${
                  isFilled
                    ? isPreview
                      ? 'bg-circle-primary dark:bg-circle-dark-primary'
                      : !isSenderMe
                      ? 'opacity-100'
                      : 'bg-current opacity-100'
                    : isPreview || !isSenderMe
                    ? 'bg-circle-hairline dark:bg-circle-dark-border'
                    : 'bg-current opacity-30'
                }`}
                style={{
                  height: `${Math.max(5, Math.round(heightPct * 0.24))}px`,
                  ...(isFilled && !isPreview && !isSenderMe
                    ? { backgroundColor: 'var(--circle-theme-other-accent)' }
                    : {}),
                }}
              />
            );
          })}
        </div>

        <div className="flex items-center justify-between gap-2 text-[10px] font-medium tabular-nums">
          <span
            className={
              isPreview || !isSenderMe
                ? 'text-circle-slate dark:text-circle-dark-muted'
                : 'text-current opacity-80'
            }
          >
            {hasError ? t.chat.voicePlayError : formatVoiceDuration(displayTime)}
          </span>

          {!isPreview && (
            <span className="inline-flex items-center gap-1">
              {showUnplayedDot ? (
                <span
                  className="inline-block h-1.5 w-1.5 rounded-full"
                  style={{
                    backgroundColor: isSenderMe ? 'currentColor' : 'var(--circle-theme-other-accent)',
                  }}
                  aria-label={t.chat.voiceMessage}
                />
              ) : !isSenderMe && hasPlayed ? (
                <span className="inline-flex items-center gap-0.5 text-[9px] text-circle-slate dark:text-circle-dark-muted opacity-80">
                  <Volume2 className="h-2.5 w-2.5" />
                  {t.chat.voicePlayedLabel}
                </span>
              ) : null}
            </span>
          )}
        </div>
      </div>
    </div>
  );
};
