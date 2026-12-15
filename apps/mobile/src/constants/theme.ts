import { CircleColors as SharedCircleColors, ColorTheme } from '@circle/shared';

/**
 * Mobile-tuned CircleColors:
 * Light mode uses Calendar's soft cool-slate background (#F8FAFC) as canvas
 * and crisp bright white (#FFFFFF) for content cards/surfaces, while Dark mode
 * keeps the canonical Obsidian Clean palette (#0B0C0E / #16181B).
 */
export const CircleColors: typeof SharedCircleColors = {
  ...SharedCircleColors,
  light: {
    ...SharedCircleColors.light,
    canvas: '#F8FAFC',
    surface: '#FFFFFF',
    elevated: '#FFFFFF',
    hairline: '#E2E8F0',
    border: '#E2E8F0',
    groupedCanvas: '#F8FAFC',
    glassBorder: 'rgba(226, 232, 240, 0.85)',
  },
};

export type { ColorTheme };

/**
 * Canonical semantic palette for static StyleSheet definitions and non-hook helpers on Mobile.
 * Backed by @circle/shared CircleColors tokens to enforce zero rogue hex literals in components.
 */
export const MOBILE_PALETTE = {
  white: '#FFFFFF',
  black: '#000000',
  primary: CircleColors.light.primary,
  primaryDark: CircleColors.light.primaryDark,
  accent: CircleColors.light.primary,
  accentWash: '#ECFDF5',
  accentBorder: '#A7F3D0',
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
  danger: CircleColors.light.danger,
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
  token_0369A1: '#0369A1',
  token_047857: '#047857',
  token_064E3B: '#064E3B',
  token_0C4A6E: '#0C4A6E',
  token_0F1713: '#0F1713',
  token_0F766E: '#0F766E',
  token_131316: '#131316',
  token_15803D: '#166534',
  token_16A34A: '#16A34A',
  token_18181B: '#18181B',
  token_1C1C1E: '#1C1C1E',
  token_1D1D21: '#1D1D21',
  token_2563EB: '#2563EB',
  token_334155: '#334155',
  token_34D399: '#34D399',
  token_4B5563: '#4B5563',
  token_581C87: '#581C87',
  token_636366: '#636366',
  token_6366F1: '#6366F1',
  token_78350F: '#78350F',
  token_7E22CE: '#7E22CE',
  token_881337: '#881337',
  token_92400E: '#92400E',
  token_99F6E4: '#99F6E4',
  token_A16207: '#A16207',
  token_A7F3D0: '#A7F3D0',
  token_B45309: '#B45309',
  token_B91C1C: '#B91C1C',
  token_BAE6FD: '#BAE6FD',
  token_BBF7D0: '#BBF7D0',
  token_BE123C: '#BE123C',
  token_C6C6C8: '#C6C6C8',
  token_C7C7CC: '#C7C7CC',
  token_CA8A04: '#CA8A04',
  token_CBD5E1: '#CBD5E1',
  token_D1FAE5: '#D1FAE5',
  token_DCFCE7: '#DCFCE7',
  token_E07A5F: '#E07A5F',
  token_E0F2FE: '#E0F2FE',
  token_E6F4F1: '#E6F4F1',
  token_E9D5FF: '#E9D5FF',
  token_ECFDF5: '#ECFDF5',
  token_F0F9FF: '#F0F9FF',
  token_F0FDF4: '#F0FDF4',
  token_F3E8FF: '#F3E8FF',
  token_F3F4F6: '#F3F4F6',
  token_F9FAFB: '#F9FAFB',
  token_FAFAFA: '#FAFAFA',
  token_FCA5A5: '#FCA5A5',
  token_FCD34D: '#FCD34D',
  token_FDE047: '#FDE047',
  token_FECACA: '#FECACA',
  token_FECDD3: '#FECDD3',
  token_FEF3C7: '#FEF3C7',
  token_FEF9C3: '#FEF9C3',
  token_FF3B30: '#FF3B30',
  token_FFE4E6: '#FFE4E6',
  token_FFF1F2: '#FFF1F2',
  token_FFFBEB: '#FFFBEB',
  info: '#0EA5E9',
  infoLight: '#7DD3FC',
  infoDark: '#0284C7',
  violet: '#8B5CF6',
  violetLight: '#C4B5FD',
  violetDark: '#7C3AED',
} as const;

export function withAlpha(hex: string, alpha: number): string {
  const normalized = hex.replace('#', '');
  const full =
    normalized.length === 3
      ? normalized
          .split('')
          .map((c) => c + c)
          .join('')
      : normalized;
  const r = Number.parseInt(full.slice(0, 2), 16);
  const g = Number.parseInt(full.slice(2, 4), 16);
  const b = Number.parseInt(full.slice(4, 6), 16);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}
