import React, { useEffect, useState } from 'react';
import { ActivityIndicator, Alert, Image, Linking, ScrollView, StyleSheet, TouchableOpacity, View } from 'react-native';
import { Directory, File, Paths } from 'expo-file-system';
import { createDownloadResumable } from 'expo-file-system/legacy';
import { fetch } from 'expo/fetch';
import * as MediaLibrary from 'expo-media-library';
import * as Sharing from 'expo-sharing';
import { useVideoPlayer, VideoView } from 'expo-video';
import { Download, ExternalLink, FileText } from 'lucide-react-native';
import { useLanguageStore } from '../../stores/language.store';
import { useThemeStore } from '../../stores/theme.store';
import { CircleColors } from '../../constants/theme';
import { Text } from './UserTypography';
import { MobileTransferProgressBanner } from './MobileTransferProgressBanner';
import { useRegisterOverlayPortal } from '../../contexts/MobileSheetPortalContext';

const MAX_TEXT_BYTES = 256 * 1024;
type PreviewKind = 'image' | 'text' | 'playback' | 'document';

function previewKind(name: string, uri: string): PreviewKind {
  const extension = /\.([a-z0-9]+)$/i;
  const ext = (extension.exec(name)?.[1] ?? extension.exec(uri.split(/[?#]/)[0])?.[1])?.toLowerCase() ?? '';
  if (['jpg', 'jpeg', 'png', 'webp', 'gif', 'avif', 'heic', 'heif', 'bmp'].includes(ext)) return 'image';
  if (['txt', 'csv', 'json', 'md', 'log'].includes(ext)) return 'text';
  if (['mp4', 'webm', 'mov', 'm4v', 'mp3', 'm4a', 'wav', 'ogg', 'aac'].includes(ext)) return 'playback';
  return 'document';
}

async function readTextPreview(uri: string, signal: AbortSignal) {
  const response = await fetch(uri, { signal });
  if (!response.ok || !response.body) throw new Error('Preview request failed');

  const reader = response.body.getReader();
  const bytes = new Uint8Array(MAX_TEXT_BYTES);
  let length = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) return new TextDecoder().decode(bytes.subarray(0, length));
      if (length + value.byteLength > bytes.length) throw new Error('Preview exceeds size limit');
      bytes.set(value, length);
      length += value.byteLength;
    }
  } finally {
    if (!signal.aborted) await reader.cancel();
    reader.releaseLock();
  }
}

function AttachmentPlayer({ uri, onError }: { uri: string; onError: () => void }) {
  const player = useVideoPlayer(uri);
  useEffect(() => {
    const subscription = player.addListener('statusChange', ({ status }) => {
      if (status === 'error') onError();
    });
    if (player.status === 'error') onError();
    return () => subscription.remove();
  }, [player, onError]);

  return <VideoView player={player} nativeControls contentFit="contain" style={styles.media} />;
}

export function MobilePreviewAttachment({ uri, name }: { uri: string; name: string }) {
  const t = useLanguageStore((state) => state.t);
  const colors = useThemeStore((state) => state.colors);
  const kind = previewKind(name, uri);
  const [content, setContent] = useState<string | null>(null);
  const [previewFailed, setPreviewFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [openFailed, setOpenFailed] = useState(false);
  useEffect(() => {
    if (kind !== 'text') return;
    const controller = new AbortController();
    void readTextPreview(uri, controller.signal).then(
      (text) => { if (!controller.signal.aborted) setContent(text); },
      () => { if (!controller.signal.aborted) setPreviewFailed(true); },
    );
    return () => controller.abort();
  }, [uri, kind, attempt]);

  return (
    <View style={[styles.panel, { backgroundColor: colors.surface }]}>
      <Text numberOfLines={2} style={[styles.name, { color: colors.text }]}>{name}</Text>
      {previewFailed || kind === 'document' ? (
        <View style={styles.fallback}>
          <FileText size={32} color={colors.primary} />
          <Text accessibilityRole={previewFailed ? 'alert' : undefined} style={{ color: colors.text }}>
            {previewFailed ? t.chat.fileLoadError : t.chat.unsupportedFilePreview}
          </Text>
          {previewFailed && (
            <TouchableOpacity
              accessibilityRole="button"
              style={styles.action}
              onPress={() => {
                setPreviewFailed(false);
                setAttempt(attempt + 1);
              }}
            >
              <Text style={{ color: colors.primary }}>{t.common.retry}</Text>
            </TouchableOpacity>
          )}
        </View>
      ) : kind === 'image' ? (
        <Image key={attempt} source={{ uri }} resizeMode="contain" accessibilityLabel={name}
          onError={() => setPreviewFailed(true)} style={styles.media} />
      ) : kind === 'playback' ? (
        <AttachmentPlayer uri={uri} onError={() => setPreviewFailed(true)} />
      ) : content === null ? (
        <ActivityIndicator color={colors.primary} accessibilityRole="progressbar" />
      ) : (
        <ScrollView style={styles.textPreview}>
          <Text selectable style={{ color: colors.text }}>{content}</Text>
        </ScrollView>
      )}
      {(kind === 'document' || previewFailed) && /^https?:\/\//i.test(uri) && (
        <TouchableOpacity
          accessibilityRole="button"
          style={styles.action}
          onPress={() => {
            setOpenFailed(false);
            void Linking.openURL(uri).catch(() => setOpenFailed(true));
          }}
        >
          <ExternalLink size={18} color={colors.text} />
          <Text style={{ color: colors.text }}>{t.chat.openFileExternally}</Text>
        </TouchableOpacity>
      )}
      {openFailed && <Text accessibilityRole="alert" style={{ color: colors.danger }}>{t.chat.fileLoadError}</Text>}
    </View>
  );
}

async function withDownloadedAttachment(
  uri: string,
  name: string,
  consume: (localUri: string) => Promise<void>,
  onProgress?: (progress: number) => void,
) {
  const filename = name.replace(/[\\/:*?"<>|\u0000-\u001f]/g, '_').replace(/^\.+/, '');
  const directory = new Directory(Paths.cache, 'circle-preview', `${Date.now()}-${Math.random().toString(36).slice(2)}`);
  directory.create({ intermediates: true });
  try {
    const targetFile = new File(directory, filename || 'attachment');
    if (onProgress) {
      onProgress(0);
      const resumable = createDownloadResumable(uri, targetFile.uri, {}, (downloadProgress) => {
        const expected = downloadProgress.totalBytesExpectedToWrite;
        if (expected > 0) {
          onProgress(Math.min(1, Math.max(0, downloadProgress.totalBytesWritten / expected)));
        }
      });
      const result = await resumable.downloadAsync();
      if (!result?.uri) {
        throw new Error('Download failed');
      }
      onProgress(1);
      await consume(result.uri);
    } else {
      const localFile = await File.downloadFileAsync(uri, targetFile);
      await consume(localFile.uri);
    }
  } finally {
    if (directory.exists) directory.delete();
  }
}

export async function savePreviewFile(
  uri: string,
  name: string,
  onProgress?: (progress: number) => void,
) {
  if (!(await Sharing.isAvailableAsync())) throw new Error('File sharing unavailable');
  await withDownloadedAttachment(uri, name, (localUri) => Sharing.shareAsync(localUri), onProgress);
}

export async function savePreviewPhotos<T extends { uri: string; name: string }>(
  photos: T[],
  onSaved?: (photo: T) => void,
  onProgress?: (progress: number, index: number, total: number) => void,
) {
  const permission = await MediaLibrary.requestPermissionsAsync(true);
  if (!permission.granted) return false;

  const total = photos.length;
  for (let idx = 0; idx < total; idx++) {
    const photo = photos[idx];
    await withDownloadedAttachment(
      photo.uri,
      photo.name,
      async (localUri) => {
        await MediaLibrary.Asset.create(localUri);
      },
      onProgress
        ? (itemProgress) => {
            const overall = (idx + itemProgress) / Math.max(1, total);
            onProgress(overall, idx, total);
          }
        : undefined,
    );
    onSaved?.(photo);
  }

  return true;
}

export function MobilePreviewSave({
  uri,
  name,
  photo = false,
}: {
  uri: string;
  name: string;
  photo?: boolean;
}) {
  const t = useLanguageStore((state) => state.t);
  const [sharing, setSharing] = useState(false);
  const [downloadProgress, setDownloadProgress] = useState<number | null>(null);

  useRegisterOverlayPortal(
    sharing && downloadProgress !== null,
    <View pointerEvents="none" style={styles.progressFloatingHost}>
      <MobileTransferProgressBanner
        mode="download"
        progress={downloadProgress ?? 0}
        overlayDark
      />
    </View>,
  );

  async function saveFile() {
    if (sharing) return;
    setSharing(true);
    setDownloadProgress(0);
    try {
      if (photo) {
        if (!(await savePreviewPhotos([{ uri, name }], undefined, (progress) => setDownloadProgress(progress)))) {
          Alert.alert(t.collab.permissionDenied);
          return;
        }
        Alert.alert(t.chat.downloadImageSuccess);
      } else {
        await savePreviewFile(uri, name, (progress) => setDownloadProgress(progress));
      }
    } catch {
      Alert.alert(t.chat.fileLoadError);
    } finally {
      setSharing(false);
      setDownloadProgress(null);
    }
  }

  return (
    <TouchableOpacity
      accessibilityRole="button"
      accessibilityLabel={photo ? t.chat.downloadImage : t.chat.saveOrShareFile}
      accessibilityState={{ disabled: sharing, busy: sharing }}
      disabled={sharing}
      onPress={() => void saveFile()}
      style={styles.save}
    >
      {sharing
        ? <ActivityIndicator color={CircleColors.dark.text} />
        : <Download size={18} color={CircleColors.dark.text} />}
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  panel: { width: '90%', maxWidth: 720, maxHeight: '74%', padding: 16, borderRadius: 24, gap: 12 },
  name: { fontWeight: '700', textAlign: 'center' },
  fallback: { alignItems: 'center', gap: 12, paddingVertical: 16 },
  media: { width: '100%', height: 240, flexShrink: 1 },
  textPreview: { flexGrow: 0, flexShrink: 1 },
  save: { width: 48, height: 48, borderRadius: 24, justifyContent: 'center', alignItems: 'center', backgroundColor: CircleColors.dark.elevated },
  action: { minHeight: 48, paddingHorizontal: 16, borderRadius: 24, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 },
  progressFloatingHost: {
    position: 'absolute',
    left: 20,
    right: 20,
    bottom: 92,
    zIndex: 90,
  },
});
