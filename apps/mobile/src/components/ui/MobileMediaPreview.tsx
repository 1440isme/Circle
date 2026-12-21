import React, { useMemo, useState, type ReactNode } from 'react';
import { Image, Modal, PanResponder, StyleSheet, TouchableOpacity, useWindowDimensions, View } from 'react-native';
import { X } from 'lucide-react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { CircleColors } from '../../constants/theme';
import { mediaHubExtension } from '@circle/shared';
import { useLanguageStore } from '../../stores/language.store';
import { MomentVideoPlayer } from '../moment/MomentVideoPlayer';
import { Text } from './UserTypography';
import { MobilePreviewAttachment, MobilePreviewSave } from './MobilePreviewAttachment';
import { SvgUri } from 'react-native-svg';
import { MobileOverlayHost } from '../../contexts/MobileSheetPortalContext';

import { MOBILE_PALETTE } from '../../constants/theme';

type PreviewSource =
  | { kind: 'image' | 'video'; uri: string; label?: string; square?: boolean }
  | { kind: 'file'; name: string; uri: string };

interface MobileMediaPreviewProps {
  visible: boolean;
  onClose: () => void;
  presentation?: 'modal' | 'inline';
  layout?: 'fullscreen' | 'card' | 'contained';
  source?: PreviewSource;
  header?: ReactNode;
  actions?: ReactNode;
  onPrevious?: () => void;
  onNext?: () => void;
  footer?: ReactNode;
  overlay?: ReactNode;
  mediaOverlay?: (size: number) => ReactNode;
  children?: ReactNode;
  closeDisabled?: boolean;
}

export function MobileMediaPreview({
  visible,
  onClose,
  presentation = 'modal',
  layout = 'fullscreen',
  source,
  header,
  actions,
  onPrevious,
  onNext,
  footer,
  overlay,
  mediaOverlay,
  children,
  closeDisabled = false,
}: MobileMediaPreviewProps) {
  const t = useLanguageStore((state) => state.t);
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const [failedImageUri, setFailedImageUri] = useState<string | null>(null);
  const card = layout === 'card';
  const contained = layout === 'contained';
  const size = Math.max(1, Math.min(width - 32, height - insets.top - insets.bottom - 112, 420));

  const canSwipe = !closeDisabled && Boolean(onPrevious || onNext);
  const swipe = useMemo(() => {
    const shouldSwipe = (_: unknown, { dx, dy, numberActiveTouches }: { dx: number; dy: number; numberActiveTouches: number }) =>
      canSwipe && numberActiveTouches === 1 && Math.abs(dx) >= 10 && Math.abs(dx) > Math.abs(dy) * 1.4;
    return PanResponder.create({
      onMoveShouldSetPanResponder: shouldSwipe,
      onMoveShouldSetPanResponderCapture: shouldSwipe,
      onPanResponderTerminationRequest: () => false,
      onPanResponderRelease: (_, { dx, dy, vx }) => {
        if (Math.abs(dx) <= Math.abs(dy)) return;
        if (Math.abs(dx) < 32 && (Math.abs(dx) < 14 || Math.abs(vx) < 0.35)) return;
        if (dx < 0) onNext?.();
        else onPrevious?.();
      },
    });
  }, [canSwipe, onNext, onPrevious]);

  const content = (
    <>
      {source?.kind === 'file' ? (
        visible && <MobilePreviewAttachment key={source.uri} uri={source.uri} name={source.name} />
      ) : source ? (
        <View style={source.square ? [styles.squareMedia, { width: size, height: size }] : contained ? styles.containedMedia : styles.media}>
          {source.kind === 'video' ? (
            <MomentVideoPlayer
              uri={source.uri}
              style={styles.mediaFill}
              isMuted={Boolean(source.square)}
              nativeControls={!source.square}
              contentFit={source.square ? 'cover' : 'contain'}
              allowsFullscreen={!source.square}
            />
          ) : failedImageUri === source.uri ? (
            <Text accessibilityRole="alert" style={styles.mediaError}>{t.chat.fileLoadError}</Text>
          ) : mediaHubExtension(source.label, source.uri) === 'SVG' ? (
            <SvgUri
              uri={source.uri}
              width="100%"
              height="100%"
              preserveAspectRatio={source.square ? 'xMidYMid slice' : 'xMidYMid meet'}
              onError={() => setFailedImageUri(source.uri)}
            />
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
    </>
  );

  const preview = (
    <View style={styles.backdrop} accessibilityViewIsModal>
      <View style={[
        card ? styles.card : styles.fullscreen,
        contained && { paddingTop: insets.top, paddingBottom: insets.bottom },
      ]}>
        <View
          style={[
            styles.header,
            card
              ? { width: width - 36, marginBottom: 12 }
              : contained ? styles.containedHeader : [styles.floatingHeader, { top: insets.top + 12 }],
          ]}
        >
          <View style={styles.headerContent}><>{header}</></View>
          <View style={styles.actions}>
            {visible && source?.kind === 'file' && (
              <MobilePreviewSave key={source.uri} uri={source.uri} name={source.name} />
            )}
            <>{actions}</>
            <TouchableOpacity
              accessibilityRole="button"
              accessibilityLabel={t.common.close}
              accessibilityActions={[
                ...(onPrevious ? [{ name: 'previous', label: t.collab.previousAttachment }] : []),
                ...(onNext ? [{ name: 'next', label: t.collab.nextAttachment }] : []),
              ]}
              onAccessibilityAction={({ nativeEvent: { actionName } }) => {
                if (actionName === 'previous') onPrevious?.();
                if (actionName === 'next') onNext?.();
              }}
              disabled={closeDisabled}
              onPress={onClose}
              style={mobilePreviewActionStyle}
            >
              <X size={20} color={CircleColors.dark.text} />
            </TouchableOpacity>
          </View>
        </View>
        {contained ? (
          <View collapsable={false} style={styles.body} {...(canSwipe ? swipe.panHandlers : undefined)}>
            {content}
          </View>
        ) : content}
        {footer != null && <View style={styles.footer}><>{footer}</></View>}
        {overlay != null && <View style={StyleSheet.absoluteFill} accessibilityViewIsModal><>{overlay}</></View>}
      </View>
    </View>
  );

  if (presentation === 'inline') {
    return visible ? <View style={styles.inline}>{preview}</View> : null;
  }

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={closeDisabled ? () => {} : onClose}>
      <MobileOverlayHost isModal>
        {preview}
      </MobileOverlayHost>
    </Modal>
  );
}

export const mobilePreviewActionStyle = {
  width: 48,
  height: 48,
  borderRadius: 24,
  alignItems: 'center',
  justifyContent: 'center',
  backgroundColor: 'rgba(255,255,255,0.16)',
} as const;

const styles = StyleSheet.create({
  inline: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, zIndex: 100, elevation: 100 },
  backdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.94)', justifyContent: 'center' },
  fullscreen: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  card: { width: '100%', alignItems: 'center' },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  floatingHeader: { position: 'absolute', left: 16, right: 16, zIndex: 10 },
  containedHeader: { alignSelf: 'stretch', paddingHorizontal: 16, paddingVertical: 8 },
  body: { flex: 1, minHeight: 0, width: '100%', overflow: 'hidden', alignItems: 'center', justifyContent: 'center' },
  containedMedia: { width: '100%', flex: 1, minHeight: 0 },
  footer: { alignSelf: 'stretch', paddingHorizontal: 20, paddingVertical: 12 },
  headerContent: { minWidth: 0, flex: 1 },
  actions: { flexDirection: 'row', gap: 8 },
  media: { width: '100%', height: '76%' },
  squareMedia: { borderRadius: 28, overflow: 'hidden' },
  mediaError: { color: MOBILE_PALETTE.white, textAlign: 'center', margin: 16 },
  mediaFill: { width: '100%', height: '100%' },
});
