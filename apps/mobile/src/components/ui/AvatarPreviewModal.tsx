import React, { useMemo, useState } from 'react';
import { Pressable, StyleSheet, TouchableOpacity, useWindowDimensions, View } from 'react-native';
import { MoreVertical, Trash2 } from 'lucide-react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { CircleColors } from '../../constants/theme';
import { useLanguageStore } from '../../stores/language.store';
import { useThemeStore } from '../../stores/theme.store';
import { Avatar } from './Avatar';
import { MobileMediaPreview, mobilePreviewActionStyle } from './MobileMediaPreview';
import { MobilePreviewSave } from './MobilePreviewAttachment';
import { Text } from './UserTypography';
import { webUserRadius } from './control-styles';

interface AvatarPreviewModalProps {
  visible: boolean;
  onClose: () => void;
  uri?: string | null;
  name: string;
  date?: string | Date | null;
  variant?: 'user' | 'circle';
  onRemoveAvatar?: () => Promise<void> | void;
}

function formatPreviewDate(date?: string | Date | null, locale: 'vi' | 'en' = 'vi'): string | null {
  if (!date) return null;
  try {
    const parsed = new Date(date);
    if (Number.isNaN(parsed.getTime())) return null;
    const loc = locale === 'vi' ? 'vi-VN' : 'en-US';
    const timePart = parsed.toLocaleTimeString(loc, { hour: '2-digit', minute: '2-digit' });
    const datePart = parsed.toLocaleDateString(loc, {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
    });
    return `${timePart}, ${datePart}`;
  } catch {
    return null;
  }
}

export function AvatarPreviewModal({
  visible,
  onClose,
  uri,
  name,
  date,
  variant = 'user',
  onRemoveAvatar,
}: AvatarPreviewModalProps) {
  const { t, locale } = useLanguageStore();
  const colors = useThemeStore((state) => state.colors);
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const [menuOpen, setMenuOpen] = useState(false);
  const [isRemoving, setIsRemoving] = useState(false);

  const formattedDate = useMemo(() => formatPreviewDate(date, locale), [date, locale]);

  if (!visible || !uri) return null;

  const handleClose = () => {
    setMenuOpen(false);
    onClose();
  };

  const handleRemove = async () => {
    if (!onRemoveAvatar || isRemoving) return;
    setIsRemoving(true);
    try {
      await onRemoveAvatar();
      setMenuOpen(false);
      onClose();
    } finally {
      setIsRemoving(false);
    }
  };

  const safeName = `${name || 'avatar'}.jpg`;
  const menuTop = insets.top + 64;
  const menuWidth = Math.min(220, width - 32);

  return (
    <MobileMediaPreview
      visible={visible}
      layout="contained"
      onClose={menuOpen ? () => setMenuOpen(false) : handleClose}
      source={{ kind: 'image', uri, label: name }}
      header={
        <View style={styles.senderRow}>
          <Avatar name={name} src={uri} size={36} variant={variant} />
          <View style={styles.senderText}>
            <Text numberOfLines={1} style={styles.senderName}>
              {name}
            </Text>
            {formattedDate ? (
              <Text numberOfLines={1} style={styles.senderDate}>
                {formattedDate}
              </Text>
            ) : null}
          </View>
        </View>
      }
      actions={
        <>
          <MobilePreviewSave key={uri} uri={uri} name={safeName} photo />
          {onRemoveAvatar ? (
            <TouchableOpacity
              accessibilityRole="button"
              accessibilityLabel={t.collab.moreOptions}
              accessibilityState={{ expanded: menuOpen }}
              onPress={() => setMenuOpen((prev) => !prev)}
              style={mobilePreviewActionStyle}
            >
              <MoreVertical size={20} color={CircleColors.dark.text} />
            </TouchableOpacity>
          ) : null}
        </>
      }
      overlay={
        menuOpen && onRemoveAvatar ? (
          <View style={styles.menuOverlay} accessibilityViewIsModal>
            <Pressable
              style={StyleSheet.absoluteFill}
              accessibilityRole="button"
              accessibilityLabel={t.common.close}
              onPress={() => setMenuOpen(false)}
            />
            <View
              style={[
                styles.menuCard,
                {
                  top: menuTop,
                  right: 16,
                  width: menuWidth,
                  backgroundColor: colors.elevated,
                  borderColor: colors.hairline,
                },
              ]}
            >
              <TouchableOpacity
                accessibilityRole="button"
                disabled={isRemoving}
                onPress={handleRemove}
                style={styles.menuRow}
              >
                <Trash2 size={18} color={colors.danger} />
                <Text numberOfLines={1} style={[styles.menuLabel, { color: colors.danger }]}>
                  {t.auth.removeAvatar}
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        ) : undefined
      }
    />
  );
}

const styles = StyleSheet.create({
  senderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  senderText: {
    flex: 1,
    minWidth: 0,
    gap: 2,
  },
  senderName: {
    color: CircleColors.dark.text,
    fontSize: 13,
    fontWeight: '600',
  },
  senderDate: {
    color: 'rgba(255,255,255,0.72)',
    fontSize: 11,
    fontWeight: '500',
  },
  menuOverlay: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    zIndex: 50,
    elevation: 12,
  },
  menuCard: {
    position: 'absolute',
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: webUserRadius.surface,
    padding: 6,
  },
  menuRow: {
    height: 44,
    paddingHorizontal: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  menuLabel: {
    fontSize: 13,
    fontWeight: '600',
  },
});
