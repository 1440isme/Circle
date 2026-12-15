import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  Modal,
  PanResponder,
  StyleSheet,
  TouchableOpacity,
  useWindowDimensions,
  View,
} from 'react-native';
import { ZoomIn, ZoomOut } from 'lucide-react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Circle, Defs, Mask, Rect } from 'react-native-svg';
import { captureRef } from 'react-native-view-shot';
import { useLanguageStore } from '../../stores/language.store';
import { useThemeStore } from '../../stores/theme.store';
import { Text } from './UserTypography';
import { webUserRadius } from './control-styles';

interface SquareImageCropperModalProps {
  visible: boolean;
  uri?: string | null;
  cropShape?: 'circle' | 'square';
  onCancel: () => void;
  onConfirm: (croppedUri: string) => Promise<void> | void;
}

export function SquareImageCropperModal({
  visible,
  uri,
  cropShape = 'circle',
  onCancel,
  onConfirm,
}: SquareImageCropperModalProps) {
  const t = useLanguageStore((s) => s.t);
  const colors = useThemeStore((s) => s.colors);
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();

  const viewportSize = Math.min(width - 48, 320);
  const captureViewRef = useRef<React.ComponentRef<typeof View>>(null);

  const [naturalSize, setNaturalSize] = useState<{ width: number; height: number } | null>(null);
  const [zoom, setZoom] = useState(1);
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  const [isExporting, setIsExporting] = useState(false);

  const stateRef = useRef({ zoom: 1, offset: { x: 0, y: 0 }, naturalSize: null as { width: number; height: number } | null });
  stateRef.current = { zoom, offset, naturalSize };

  useEffect(() => {
    if (!visible || !uri) return;
    setZoom(1);
    setOffset({ x: 0, y: 0 });
    setNaturalSize(null);
    let cancelled = false;
    Image.getSize(
      uri,
      (w, h) => {
        if (!cancelled && w > 0 && h > 0) {
          setNaturalSize({ width: w, height: h });
        }
      },
      () => {},
    );
    return () => {
      cancelled = true;
    };
  }, [visible, uri]);

  const clampOffset = useCallback(
    (x: number, y: number, targetZoom: number, nat = stateRef.current.naturalSize) => {
      if (!nat) return { x: 0, y: 0 };
      const targetScale = Math.max(viewportSize / nat.width, viewportSize / nat.height) * targetZoom;
      const maxX = Math.max(0, (nat.width * targetScale - viewportSize) / 2);
      const maxY = Math.max(0, (nat.height * targetScale - viewportSize) / 2);
      return {
        x: Math.min(maxX, Math.max(-maxX, x)),
        y: Math.min(maxY, Math.max(-maxY, y)),
      };
    },
    [viewportSize],
  );

  const updateZoom = useCallback(
    (nextZoom: number) => {
      const clampedZoom = Math.min(3, Math.max(1, nextZoom));
      setZoom(clampedZoom);
      setOffset((prev) => clampOffset(prev.x, prev.y, clampedZoom));
    },
    [clampOffset],
  );

  const dragStartRef = useRef<{ offsetX: number; offsetY: number } | null>(null);
  const pinchStartRef = useRef<{ distance: number; zoom: number } | null>(null);

  const panResponder = useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: () => Boolean(stateRef.current.naturalSize) && !isExporting,
        onMoveShouldSetPanResponder: () => Boolean(stateRef.current.naturalSize) && !isExporting,
        onPanResponderGrant: (evt) => {
          const touches = evt.nativeEvent.touches;
          if (touches.length >= 2) {
            const dx = touches[0].pageX - touches[1].pageX;
            const dy = touches[0].pageY - touches[1].pageY;
            pinchStartRef.current = {
              distance: Math.hypot(dx, dy) || 1,
              zoom: stateRef.current.zoom,
            };
          } else {
            dragStartRef.current = {
              offsetX: stateRef.current.offset.x,
              offsetY: stateRef.current.offset.y,
            };
          }
        },
        onPanResponderMove: (evt, gesture) => {
          const touches = evt.nativeEvent.touches;
          if (touches.length >= 2) {
            const dx = touches[0].pageX - touches[1].pageX;
            const dy = touches[0].pageY - touches[1].pageY;
            const dist = Math.hypot(dx, dy) || 1;
            if (!pinchStartRef.current) {
              pinchStartRef.current = { distance: dist, zoom: stateRef.current.zoom };
            }
            const nextZoom = pinchStartRef.current.zoom * (dist / pinchStartRef.current.distance);
            updateZoom(nextZoom);
          } else if (dragStartRef.current) {
            const next = clampOffset(
              dragStartRef.current.offsetX + gesture.dx,
              dragStartRef.current.offsetY + gesture.dy,
              stateRef.current.zoom,
            );
            setOffset(next);
          }
        },
        onPanResponderRelease: () => {
          dragStartRef.current = null;
          pinchStartRef.current = null;
        },
        onPanResponderTerminate: () => {
          dragStartRef.current = null;
          pinchStartRef.current = null;
        },
      }),
    [clampOffset, isExporting, updateZoom],
  );

  const handleConfirm = async () => {
    if (!captureViewRef.current || !naturalSize || isExporting) return;
    setIsExporting(true);
    try {
      const outputSize = Math.min(
        1920,
        Math.max(512, Math.round(viewportSize / (Math.max(viewportSize / naturalSize.width, viewportSize / naturalSize.height) * zoom))),
      );
      const croppedUri = await captureRef(captureViewRef, {
        format: 'jpg',
        quality: 0.92,
        width: outputSize,
        height: outputSize,
        result: 'tmpfile',
      });
      await onConfirm(croppedUri);
    } finally {
      setIsExporting(false);
    }
  };

  if (!visible || !uri) return null;

  const baseScale = naturalSize
    ? Math.max(viewportSize / naturalSize.width, viewportSize / naturalSize.height)
    : 1;
  const scale = baseScale * zoom;
  const imgWidth = naturalSize ? naturalSize.width * scale : viewportSize;
  const imgHeight = naturalSize ? naturalSize.height * scale : viewportSize;

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onCancel}>
      <View
        style={[
          styles.backdrop,
          {
            paddingTop: insets.top + 16,
            paddingBottom: insets.bottom + 16,
          },
        ]}
      >
        <View
          style={[
            styles.card,
            {
              backgroundColor: colors.surface,
              borderColor: colors.hairline,
            },
          ]}
        >
          <Text style={[styles.title, { color: colors.text }]}>{t.auth.cropAvatarTitle}</Text>

          <View
            style={[
              styles.frameWrapper,
              {
                width: viewportSize,
                height: viewportSize,
                borderColor: colors.hairline,
              },
            ]}
            {...panResponder.panHandlers}
          >
            <View
              ref={captureViewRef}
              collapsable={false}
              style={{
                width: viewportSize,
                height: viewportSize,
                overflow: 'hidden',
                backgroundColor: '#000000',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <Image
                source={{ uri }}
                onLoad={(e) => {
                  const src = e.nativeEvent?.source;
                  if (src?.width && src?.height && !naturalSize) {
                    setNaturalSize({ width: src.width, height: src.height });
                  }
                }}
                style={{
                  width: imgWidth,
                  height: imgHeight,
                  transform: [{ translateX: offset.x }, { translateY: offset.y }],
                }}
                resizeMode="cover"
              />
            </View>

            {cropShape === 'circle' ? (
              <View pointerEvents="none" style={StyleSheet.absoluteFill}>
                <Svg width={viewportSize} height={viewportSize}>
                  <Defs>
                    <Mask id="avatarCropMask">
                      <Rect width={viewportSize} height={viewportSize} fill="#ffffff" />
                      <Circle cx={viewportSize / 2} cy={viewportSize / 2} r={viewportSize / 2 - 1} fill="#000000" />
                    </Mask>
                  </Defs>
                  <Rect
                    width={viewportSize}
                    height={viewportSize}
                    fill="rgba(0,0,0,0.48)"
                    mask="url(#avatarCropMask)"
                  />
                  <Circle
                    cx={viewportSize / 2}
                    cy={viewportSize / 2}
                    r={viewportSize / 2 - 1}
                    stroke="rgba(255,255,255,0.8)"
                    strokeWidth={1.5}
                    fill="none"
                  />
                </Svg>
              </View>
            ) : null}
          </View>

          <View style={styles.zoomRow}>
            <TouchableOpacity
              accessibilityRole="button"
              accessibilityLabel={t.auth.zoomOut}
              onPress={() => updateZoom(zoom - 0.2)}
              style={[styles.zoomBtn, { backgroundColor: colors.wash }]}
            >
              <ZoomOut size={16} color={colors.text} />
            </TouchableOpacity>
            <View style={[styles.zoomTrack, { backgroundColor: colors.wash }]}>
              <View
                style={[
                  styles.zoomFill,
                  {
                    width: `${((zoom - 1) / 2) * 100}%`,
                    backgroundColor: colors.primary,
                  },
                ]}
              />
            </View>
            <TouchableOpacity
              accessibilityRole="button"
              accessibilityLabel={t.auth.zoomIn}
              onPress={() => updateZoom(zoom + 0.2)}
              style={[styles.zoomBtn, { backgroundColor: colors.wash }]}
            >
              <ZoomIn size={16} color={colors.text} />
            </TouchableOpacity>
          </View>

          <View style={[styles.actions, { borderTopColor: colors.hairline }]}>
            <TouchableOpacity
              accessibilityRole="button"
              disabled={isExporting}
              onPress={onCancel}
              style={[
                styles.actionBtn,
                { backgroundColor: colors.wash, borderColor: colors.hairline },
              ]}
            >
              <Text style={[styles.cancelText, { color: colors.text }]}>{t.common.cancel}</Text>
            </TouchableOpacity>
            <TouchableOpacity
              accessibilityRole="button"
              disabled={!naturalSize || isExporting}
              onPress={handleConfirm}
              style={[styles.actionBtn, { backgroundColor: colors.primary, borderColor: colors.primary }]}
            >
              {isExporting ? (
                <ActivityIndicator size="small" color={colors.onPrimary} />
              ) : (
                <Text style={[styles.confirmText, { color: colors.onPrimary }]}>{t.common.confirm}</Text>
              )}
            </TouchableOpacity>
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.72)',
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 16,
  },
  card: {
    width: '100%',
    maxWidth: 360,
    borderRadius: webUserRadius.surface,
    borderWidth: StyleSheet.hairlineWidth,
    padding: 16,
    alignItems: 'center',
    gap: 16,
  },
  title: {
    fontSize: 15,
    fontWeight: '700',
  },
  frameWrapper: {
    borderRadius: 16,
    overflow: 'hidden',
    borderWidth: StyleSheet.hairlineWidth,
  },
  zoomRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    width: '100%',
    maxWidth: 260,
  },
  zoomBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  zoomTrack: {
    flex: 1,
    height: 6,
    borderRadius: 3,
    overflow: 'hidden',
  },
  zoomFill: {
    height: '100%',
    borderRadius: 3,
  },
  actions: {
    width: '100%',
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 10,
    paddingTop: 12,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  actionBtn: {
    minWidth: 88,
    height: 38,
    paddingHorizontal: 16,
    borderRadius: 10,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cancelText: {
    fontSize: 13,
    fontWeight: '600',
  },
  confirmText: {
    fontSize: 13,
    fontWeight: '700',
  },
});
