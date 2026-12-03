import React, { useState, type ReactNode } from 'react';
import { Image, Modal, StyleSheet, TouchableOpacity, useWindowDimensions, View } from 'react-native';
import { ExternalLink, FileText, X } from 'lucide-react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useLanguageStore } from '../../stores/language.store';
import { useThemeStore } from '../../stores/theme.store';
import { MomentVideoPlayer } from '../moment/MomentVideoPlayer';
import { Text } from './UserTypography';

type PreviewSource =
  | { kind: 'image' | 'video'; uri: string; label?: string; square?: boolean }
  | { kind: 'file'; name: string; onOpen: () => void; error?: string | null };

interface MobileMediaPreviewProps {
  visible: boolean;
  onClose: () => void;
  layout?: 'fullscreen' | 'card';
  source?: PreviewSource;
  header?: ReactNode;
  actions?: ReactNode;
  mediaOverlay?: (size: number) => ReactNode;
  children?: ReactNode;
  closeDisabled?: boolean;
}

export function MobileMediaPreview({
  visible,
  onClose,
  layout = 'fullscreen',
  source,
  header,
  actions,
  mediaOverlay,
  children,
  closeDisabled = false,
}: MobileMediaPreviewProps) {
  const t = useLanguageStore((state) => state.t);
  const colors = useThemeStore((state) => state.colors);
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const [failedImageUri, setFailedImageUri] = useState<string | null>(null);
  const card = layout === 'card';
  const size = Math.max(1, Math.min(width - 32, height - insets.top - insets.bottom - 112, 420));

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={closeDisabled ? () => {} : onClose}>
      <View style={styles.backdrop} accessibilityViewIsModal>
        <View style={card ? styles.card : styles.fullscreen}>
          <View
            style={[
              styles.header,
              card
                ? { width: width - 36, marginBottom: 12 }
                : [styles.floatingHeader, { top: insets.top + 12 }],
            ]}
          >
            <View style={styles.headerContent}><>{header}</></View>
            <View style={styles.actions}>
              <>{actions}</>
              <TouchableOpacity
                accessibilityRole="button"
                accessibilityLabel={t.common.close}
                disabled={closeDisabled}
                onPress={onClose}
                style={mobilePreviewActionStyle}
              >
                <X size={20} color="#FFFFFF" />
              </TouchableOpacity>
            </View>
          </View>
          {source?.kind === 'file' ? (
            <View style={[styles.fileCard, { backgroundColor: colors.surface }]}>
              <FileText size={36} color={colors.primary} />
              <Text style={[styles.fileName, { color: colors.text }]} numberOfLines={3}>{source.name}</Text>
              <TouchableOpacity
                accessibilityRole="button"
                onPress={source.onOpen}
                style={[styles.fileButton, { backgroundColor: colors.wash }]}
              >
                <ExternalLink size={16} color={colors.text} />
                <Text style={{ color: colors.text }}>{t.chat.openDocument}</Text>
              </TouchableOpacity>
              {source.error && <Text accessibilityRole="alert" style={{ color: colors.danger }}>{source.error}</Text>}
            </View>
          ) : source ? (
            <View style={source.square ? [styles.squareMedia, { width: size, height: size }] : styles.media}>
              {source.kind === 'video' ? (
                <MomentVideoPlayer uri={source.uri} style={styles.mediaFill} />
              ) : failedImageUri === source.uri ? (
                <Text accessibilityRole="alert" style={styles.mediaError}>{t.chat.fileLoadError}</Text>
              ) : (
                <Image
                  source={{ uri: source.uri }}
                  accessibilityLabel={source.label}
                  onError={() => setFailedImageUri(source.uri)}
                  resizeMode={source.square ? 'cover' : 'contain'}
                  style={styles.mediaFill}
                />
              )}
              <>{mediaOverlay?.(size)}</>
            </View>
          ) : null}
          <>{children}</>
        </View>
      </View>
    </Modal>
  );
}

export const mobilePreviewActionStyle = {
  width: 44,
  height: 44,
  borderRadius: 22,
  alignItems: 'center',
  justifyContent: 'center',
  backgroundColor: 'rgba(255,255,255,0.16)',
} as const;

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.94)', justifyContent: 'center' },
  fullscreen: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  card: { width: '100%', alignItems: 'center' },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  floatingHeader: { position: 'absolute', left: 16, right: 16, zIndex: 10 },
  headerContent: { minWidth: 0, flex: 1 },
  actions: { flexDirection: 'row', gap: 8 },
  media: { width: '100%', height: '76%' },
  squareMedia: { borderRadius: 28, overflow: 'hidden' },
  mediaError: { color: '#FFFFFF', textAlign: 'center', margin: 16 },
  mediaFill: { width: '100%', height: '100%' },
  fileCard: { width: '86%', maxWidth: 420, padding: 24, borderRadius: 24, gap: 16, alignItems: 'center' },
  fileName: { fontSize: 16, fontWeight: '700', textAlign: 'center' },
  fileButton: { minHeight: 44, paddingHorizontal: 16, borderRadius: 22, flexDirection: 'row', alignItems: 'center', gap: 8 },
});
