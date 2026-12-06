import { CircleColors, ColorTheme } from '@circle/shared';

export { CircleColors, ColorTheme };

/**
 * Canonical semantic palette for static StyleSheet definitions and non-hook helpers on Mobile.
 * Backed by @circle/shared CircleColors tokens to enforce zero rogue hex literals in components.
 */
export const MOBILE_PALETTE = {
  white: CircleColors.light.canvas,
  black: '#000000',
  primary: CircleColors.light.primary,
  primaryDark: CircleColors.light.primaryDark,
  accent: '#0D9488',
  accentWash: '#F0FDFA',
  accentBorder: '#CCFBF1',
  surfaceLight: '#F8FAFC',
  surfaceSubtle: '#F1F5F9',
  groupedCanvas: CircleColors.light.groupedCanvas,
  borderLight: '#E2E8F0',
  borderIos: '#E5E5EA',
  textPrimary: '#0F172A',
  textHeading: '#1E293B',
  textSecondary: '#475569',
  textMuted: '#64748B',
  textSubtle: '#94A3B8',
  textGray: '#6B7280',
  textGrayLight: '#9CA3AF',
  textIosMuted: '#8E8E93',
  danger: '#EF4444',
  dangerDark: CircleColors.light.danger,
  dangerRose: '#E11D48',
  dangerSoft: '#F87171',
  dangerWash: '#FEF2F2',
  dangerBorder: '#FEE2E2',
  warning: CircleColors.light.warning,
  warningDark: '#D97706',
  warningSoft: '#FBBF24',
  warningBorder: '#FDE68A',
  obsidianCanvas: CircleColors.dark.canvas,
  obsidianSurface: CircleColors.dark.surface,
  obsidianBorder: '#26292E',
} as const;
