export interface ColorTokens {
  primary: string;
  primaryDark: string;
  sage: string;
  wash: string;
  canvas: string;
  surface: string;
  elevated: string;
  text: string;
  charcoal: string;
  subtle: string;
  slate: string;
  hairline: string;
  border: string;
  peach: string;
  coral: string;
  onPrimary: string;
  success: string;
  warning: string;
  info: string;
  accent: string;
  danger: string;
  glass: string;
  glassBorder: string;
  sheetBg: string;
  groupedCanvas: string;
  scrim: string;
}

export type UIStyle = 'flat' | 'glass';
export type MessageTheme = 'sage' | 'ocean' | 'lavender' | 'sunset' | 'rose' | 'minimal';

export interface BubbleModeColors {
  bg: string;
  text: string;
  border: string;
  replyBg: string;
  composerReplyBg: string;
  sendBtnBg: string;
  sendBtnText: string;
  otherBg?: string;
  otherText?: string;
  otherBorder?: string;
  otherAccent?: string;
  otherReplyBg?: string;
}

export interface BubbleThemeColors {
  name: string;
  color: string;
  light: BubbleModeColors;
  dark: BubbleModeColors;
}

type BubbleModeTuple = readonly [
  bg: string,
  text: string,
  border: string,
  replyBg: string,
  composerReplyBg: string,
  sendBtnBg: string,
  sendBtnText: string,
  otherBg: string,
  otherText: string,
  otherBorder: string,
  otherAccent: string,
  otherReplyBg: string,
];

function buildBubbleMode(t: BubbleModeTuple): BubbleModeColors {
  return {
    bg: t[0],
    text: t[1],
    border: t[2],
    replyBg: t[3],
    composerReplyBg: t[4],
    sendBtnBg: t[5],
    sendBtnText: t[6],
    otherBg: t[7],
    otherText: t[8],
    otherBorder: t[9],
    otherAccent: t[10],
    otherReplyBg: t[11],
  };
}

function buildBubbleTheme(
  name: string,
  color: string,
  light: BubbleModeTuple,
  dark: BubbleModeTuple,
): BubbleThemeColors {
  return { name, color, light: buildBubbleMode(light), dark: buildBubbleMode(dark) };
}

export const MessageBubbleThemes: Record<MessageTheme, BubbleThemeColors> = {
  sage: buildBubbleTheme(
    'Xanh Mint Pastel',
    '#34D399',
    ['#D1FAE5', '#065F46', '#A7F3D0', 'rgba(6, 95, 70, 0.08)', '#ECFDF5', '#10B981', '#FFFFFF', '#F4FBF7', '#1C1917', '#D1FAE5', '#059669', 'rgba(5, 150, 105, 0.08)'],
    ['#064E3B', '#ECFDF5', '#047857', 'rgba(255, 255, 255, 0.12)', '#064E3B', '#34D399', '#131316', '#15221B', '#F3F4F6', '#1E3A2B', '#34D399', 'rgba(52, 211, 153, 0.1)'],
  ),
  ocean: buildBubbleTheme(
    'Xanh Biển Pastel',
    '#38BDF8',
    ['#E0F2FE', '#075985', '#BAE6FD', 'rgba(7, 89, 133, 0.08)', '#F0F9FF', '#0284C7', '#FFFFFF', '#F0F9FF', '#1C1917', '#BAE6FD', '#0284C7', 'rgba(2, 132, 199, 0.08)'],
    ['#0C4A6E', '#F0F9FF', '#0369A1', 'rgba(255, 255, 255, 0.12)', '#0C4A6E', '#38BDF8', '#131316', '#0F1F2C', '#F3F4F6', '#133954', '#38BDF8', 'rgba(56, 189, 248, 0.1)'],
  ),
  lavender: buildBubbleTheme(
    'Tím Oải Hương Pastel',
    '#C084FC',
    ['#F3E8FF', '#6B21A8', '#E9D5FF', 'rgba(107, 33, 168, 0.08)', '#FAF5FF', '#9333EA', '#FFFFFF', '#FAF5FF', '#1C1917', '#E9D5FF', '#7C3AED', 'rgba(124, 58, 237, 0.08)'],
    ['#581C87', '#FAF5FF', '#7E22CE', 'rgba(255, 255, 255, 0.12)', '#581C87', '#C084FC', '#131316', '#1F1528', '#F3F4F6', '#3B2054', '#C084FC', 'rgba(192, 132, 252, 0.1)'],
  ),
  sunset: buildBubbleTheme(
    'Cam Đào Pastel',
    '#FB923C',
    ['#FFEDD5', '#9A3412', '#FED7AA', 'rgba(154, 52, 18, 0.08)', '#FFF7ED', '#EA580C', '#FFFFFF', '#FFF7ED', '#1C1917', '#FED7AA', '#EA580C', 'rgba(234, 88, 12, 0.08)'],
    ['#7C2D12', '#FFF7ED', '#C2410C', 'rgba(255, 255, 255, 0.12)', '#7C2D12', '#FB923C', '#131316', '#271711', '#F3F4F6', '#4A2315', '#FB923C', 'rgba(251, 146, 60, 0.1)'],
  ),
  rose: buildBubbleTheme(
    'Hồng Phấn Pastel',
    '#F472B6',
    ['#FCE7F3', '#9D174D', '#FBCFE8', 'rgba(157, 23, 77, 0.08)', '#FDF2F8', '#DB2777', '#FFFFFF', '#FFF1F2', '#1C1917', '#FECDD3', '#E11D48', 'rgba(225, 29, 72, 0.08)'],
    ['#831843', '#FDF2F8', '#BE185D', 'rgba(255, 255, 255, 0.12)', '#831843', '#F472B6', '#131316', '#271219', '#F3F4F6', '#4C1628', '#FB7185', 'rgba(251, 113, 133, 0.1)'],
  ),
  minimal: buildBubbleTheme(
    'Xám Tối Giản Pastel',
    '#94A3B8',
    ['#F1F5F9', '#1E293B', '#E2E8F0', 'rgba(30, 41, 59, 0.08)', '#F8FAFC', '#475569', '#FFFFFF', '#F8FAFC', '#1C1917', '#E2E8F0', '#475569', 'rgba(71, 85, 105, 0.08)'],
    ['#1E293B', '#F8FAFC', '#334155', 'rgba(255, 255, 255, 0.12)', '#1E293B', '#94A3B8', '#131316', '#14171F', '#F3F4F6', '#262B38', '#94A3B8', 'rgba(148, 163, 184, 0.1)'],
  ),
};

export const CircleColors: { light: ColorTokens; dark: ColorTokens } = {
  light: {
    primary: '#10B981',
    primaryDark: '#059669',
    sage: '#059669',
    wash: 'rgba(16, 185, 129, 0.08)',
    canvas: '#FFFFFF',
    surface: '#F5F5F6',
    elevated: '#FFFFFF',
    text: '#17171A',
    charcoal: '#17171A',
    subtle: '#6E6E76',
    slate: '#6E6E76',
    hairline: '#E3E3E8',
    border: '#E3E3E8',
    peach: '#E89D71',
    coral: '#E05A47',
    onPrimary: '#131316',
    success: '#166534',
    warning: '#854D0E',
    info: '#1D4ED8',
    accent: '#10B981',
    danger: '#B91C1C',
    glass: 'rgba(255, 255, 255, 0.88)',
    glassBorder: 'rgba(227, 227, 232, 0.80)',
    sheetBg: 'rgba(255, 255, 255, 0.96)',
    groupedCanvas: '#F2F2F7',
    scrim: 'rgba(0, 0, 0, 0.45)',
  },
  dark: {
    primary: '#34D399',
    primaryDark: '#10B981',
    sage: '#34D399',
    wash: 'rgba(52, 211, 153, 0.12)',
    canvas: '#0B0C0E',
    surface: '#16181B',
    elevated: '#22252A',
    text: '#F9FAFB',
    charcoal: '#0B0C0E',
    subtle: '#9CA3AF',
    slate: '#9CA3AF',
    hairline: '#26292E',
    border: '#26292E',
    peach: '#F4C7A1',
    coral: '#E98282',
    onPrimary: '#0B0C0E',
    success: '#4ADE80',
    warning: '#FBBF24',
    info: '#60A5FA',
    accent: '#34D399',
    danger: '#F87171',
    glass: 'rgba(22, 24, 28, 0.85)',
    glassBorder: 'rgba(255, 255, 255, 0.08)',
    sheetBg: 'rgba(22, 24, 28, 0.94)',
    groupedCanvas: '#0B0C0E',
    scrim: 'rgba(0, 0, 0, 0.45)',
  },
};

export type ColorTheme = ColorTokens;
