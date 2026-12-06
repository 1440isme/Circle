import { StyleSheet, type ViewStyle } from 'react-native';

// Mirrors the Web User Tailwind radii used by auth, workspace, and shared dialogs.
export const webUserRadius = {
  item: 8,
  button: 12,
  surface: 16,
  dialog: 24,
  capsule: 999,
} as const;

export const mobileIconHitSlop = { top: 8, right: 6, bottom: 8, left: 6 } as const;

export const mobileControlStyles = StyleSheet.create({
  iconButton: {
    width: 36,
    height: 36,
    borderRadius: 18,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
    justifyContent: 'center',
  },
  toolbarButton: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  actionButton: {
    minHeight: 48,
    paddingHorizontal: 18,
    borderRadius: webUserRadius.capsule,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  formButton: {
    borderRadius: webUserRadius.surface,
  },
  dialogButton: {
    borderRadius: webUserRadius.button,
  },
  separatedRow: {
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
});

export function mobileIconButtonStyle(
  colors: { glass: string; hairline: string },
): ViewStyle[] {
  return [mobileControlStyles.iconButton, { backgroundColor: colors.glass, borderColor: colors.hairline }];
}
