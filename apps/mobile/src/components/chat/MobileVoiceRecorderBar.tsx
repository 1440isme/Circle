import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, StyleSheet, TouchableOpacity, View } from 'react-native';
import {
  useAudioRecorder,
  useAudioRecorderState,
  RecordingPresets,
  setAudioModeAsync,
} from 'expo-audio';
import { Send, Square, Trash2 } from 'lucide-react-native';
import { Text } from '../ui/UserTypography';
import { MOBILE_PALETTE } from '../../constants/theme';
import { formatMobileVoiceDuration } from './MobileVoiceMessagePlayer';

const MAX_MOBILE_VOICE_SECONDS = 300;
const DEFAULT_MOBILE_WAVE = [10, 16, 12, 18, 14, 16, 11, 20, 14, 17, 12, 16, 10, 15, 13, 14];

export interface MobileVoiceRecorderBarProps {
  channelId: string | null;
  isGlass: boolean;
  isDark: boolean;
  colors: any;
  sendBtnBg: string;
  sendBtnText: string;
  isSending: boolean;
  t: any;
  onCancel: () => void;
  onPreviewReady: (recorded: { uri: string; durationSec: number }) => void;
  onSendReady: (recorded: { uri: string; durationSec: number }) => void;
  onNotice: (message: string, variant?: 'info' | 'error') => void;
}

/**
 * Isolated voice recorder composer bar.
 * Hosts `useAudioRecorderState(audioRecorder, 150)` locally so 150ms metering ticks
 * never re-render the parent chat screen or message FlatList.
 */
export const MobileVoiceRecorderBar: React.FC<MobileVoiceRecorderBarProps> = React.memo(({
  channelId,
  isGlass,
  isDark,
  colors,
  sendBtnBg,
  sendBtnText,
  isSending,
  t,
  onCancel,
  onPreviewReady,
  onSendReady,
  onNotice,
}) => {
  const audioRecorder = useAudioRecorder({
    ...RecordingPresets.HIGH_QUALITY,
    isMeteringEnabled: true,
  });
  const recorderState = useAudioRecorderState(audioRecorder, 150);

  const [recordingBars, setRecordingBars] = useState<number[]>(DEFAULT_MOBILE_WAVE);
  const voiceStartTimeRef = useRef<number>(Date.now());
  const voiceStoppingRef = useRef<boolean>(false);
  const durationMillisRef = useRef<number>(0);
  durationMillisRef.current = recorderState.durationMillis || 0;

  const handleStopVoiceRecording = useCallback(
    async (action: 'preview' | 'send' | 'cancel' = 'preview') => {
      if (voiceStoppingRef.current) return;
      voiceStoppingRef.current = true;
      try {
        const elapsedMs = Math.max(
          durationMillisRef.current,
          Date.now() - voiceStartTimeRef.current,
        );
        if (audioRecorder.isRecording) {
          await audioRecorder.stop();
        }
        await setAudioModeAsync({
          allowsRecording: false,
          playsInSilentMode: true,
        }).catch(() => {});

        const recordedUri = audioRecorder.uri;

        if (action === 'cancel') {
          onCancel();
          return;
        }

        if (elapsedMs < 1000 || !recordedUri) {
          onNotice(t.chat.voiceTooShort, 'info');
          onCancel();
          return;
        }

        const durationSec = Math.max(1, Math.round(elapsedMs / 1000));
        if (action === 'send') {
          onSendReady({ uri: recordedUri, durationSec });
          return;
        }

        onPreviewReady({ uri: recordedUri, durationSec });
      } catch {
        onNotice(t.chat.voiceRecordError, 'error');
        onCancel();
      } finally {
        voiceStoppingRef.current = false;
      }
    },
    [audioRecorder, onCancel, onNotice, onPreviewReady, onSendReady, t.chat.voiceRecordError, t.chat.voiceTooShort],
  );

  // Start recording immediately on mount; clean up on unmount or channel change
  const onRecordError = React.useEffectEvent(() => {
    onNotice(t.chat.voiceRecordError, 'error');
    onCancel();
  });

  useEffect(() => {
    let cancelled = false;

    void (async () => {
      try {
        await setAudioModeAsync({
          allowsRecording: true,
          playsInSilentMode: true,
        });
        if (cancelled) return;
        await audioRecorder.prepareToRecordAsync();
        if (cancelled) return;
        voiceStartTimeRef.current = Date.now();
        voiceStoppingRef.current = false;
        setRecordingBars(DEFAULT_MOBILE_WAVE);
        audioRecorder.record();
      } catch {
        await setAudioModeAsync({ allowsRecording: false, playsInSilentMode: true }).catch(() => {});
        if (!cancelled) {
          onRecordError();
        }
      }
    })();

    return () => {
      cancelled = true;
      if (audioRecorder.isRecording) {
        audioRecorder.stop().catch(() => {});
      }
      setAudioModeAsync({ allowsRecording: false, playsInSilentMode: true }).catch(() => {});
    };
  }, [channelId, audioRecorder]);

  // Update live metering bars and enforce 5-minute voice cap while recording
  useEffect(() => {
    const elapsedSec = Math.floor((recorderState.durationMillis || 0) / 1000);
    if (elapsedSec >= MAX_MOBILE_VOICE_SECONDS && !voiceStoppingRef.current) {
      onNotice(t.chat.voiceMaxDurationReached, 'info');
      void handleStopVoiceRecording('preview');
      return;
    }
    if (typeof recorderState.metering === 'number') {
      // Metering is typically in [-60, 0] dB
      const norm = Math.max(0, Math.min(1, (recorderState.metering + 55) / 55));
      const heightPx = Math.max(5, Math.min(22, Math.round(5 + norm * 17)));
      setRecordingBars((prev) => [...prev.slice(1), heightPx]);
    }
  }, [recorderState.durationMillis, recorderState.metering, handleStopVoiceRecording, onNotice, t.chat.voiceMaxDurationReached]);

  return (
    <>
      <View
        style={[
          styles.composerInputCapsule,
          {
            backgroundColor: isGlass
              ? isDark
                ? 'rgba(24,24,28,0.94)'
                : 'rgba(255,255,255,0.96)'
              : colors.surface,
            borderColor: MOBILE_PALETTE.danger,
          },
        ]}
      >
        <TouchableOpacity
          activeOpacity={0.7}
          onPress={() => void handleStopVoiceRecording('cancel')}
          accessibilityLabel={t.chat.voiceCancelRecording}
          style={styles.capsuleIconBtn}
        >
          <Trash2 size={18} color={MOBILE_PALETTE.danger} />
        </TouchableOpacity>

        <View style={styles.timerRow}>
          <View style={styles.recordingDot} />
          <Text style={[styles.timerText, { color: colors.text }]}>
            {formatMobileVoiceDuration(Math.floor((recorderState.durationMillis || 0) / 1000))}
          </Text>
        </View>

        <View style={styles.waveRow}>
          {recordingBars.map((heightPx, idx) => (
            <View
              key={idx}
              style={[styles.waveBar, { height: heightPx }]}
            />
          ))}
        </View>

        <TouchableOpacity
          activeOpacity={0.75}
          onPress={() => void handleStopVoiceRecording('preview')}
          accessibilityLabel={t.chat.voiceStopRecording}
          style={[styles.stopBtn, { backgroundColor: colors.wash }]}
        >
          <Square size={12} color={colors.text} fill={colors.text} />
        </TouchableOpacity>
      </View>

      <TouchableOpacity
        activeOpacity={0.8}
        onPress={() => void handleStopVoiceRecording('send')}
        disabled={isSending}
        style={[styles.standaloneActionBtn, { backgroundColor: sendBtnBg }]}
        accessibilityLabel={t.chat.voiceSendAction}
      >
        {isSending ? (
          <ActivityIndicator size="small" color={sendBtnText} />
        ) : (
          <Send size={18} color={sendBtnText} />
        )}
      </TouchableOpacity>
    </>
  );
});
MobileVoiceRecorderBar.displayName = 'MobileVoiceRecorderBar';

const styles = StyleSheet.create({
  composerInputCapsule: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 22,
    borderWidth: 1,
    paddingHorizontal: 10,
    paddingVertical: 5,
    minHeight: 42,
    gap: 8,
  },
  capsuleIconBtn: {
    padding: 5,
    justifyContent: 'center',
    alignItems: 'center',
  },
  timerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  recordingDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: MOBILE_PALETTE.danger,
  },
  timerText: {
    fontSize: 13,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  waveRow: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    height: 24,
    gap: 3,
    overflow: 'hidden',
  },
  waveBar: {
    flex: 1,
    borderRadius: 999,
    backgroundColor: MOBILE_PALETTE.danger,
    opacity: 0.78,
  },
  stopBtn: {
    width: 30,
    height: 30,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
  },
  standaloneActionBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
