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
  overlayBackdrop: string;
  shadow: string;
  primarySoft: string;
  successSoft: string;
  warningSoft: string;
  infoSoft: string;
  dangerSoft: string;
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

type ColorTokenTuple = readonly [
  primary: string, primaryDark: string, sage: string, wash: string,
  canvas: string, surface: string, elevated: string, text: string,
  charcoal: string, subtle: string, slate: string, hairline: string,
  border: string, peach: string, coral: string, onPrimary: string,
  success: string, warning: string, info: string, accent: string,
  danger: string, glass: string, glassBorder: string, sheetBg: string,
  groupedCanvas: string, scrim: string,
  overlayBackdrop: string, shadow: string, primarySoft: string, successSoft: string,
  warningSoft: string, infoSoft: string, dangerSoft: string,
];

function buildColorTokens(t: ColorTokenTuple): ColorTokens {
  return {
    primary: t[0], primaryDark: t[1], sage: t[2], wash: t[3],
    canvas: t[4], surface: t[5], elevated: t[6], text: t[7],
    charcoal: t[8], subtle: t[9], slate: t[10], hairline: t[11],
    border: t[12], peach: t[13], coral: t[14], onPrimary: t[15],
    success: t[16], warning: t[17], info: t[18], accent: t[19],
    danger: t[20], glass: t[21], glassBorder: t[22], sheetBg: t[23],
    groupedCanvas: t[24], scrim: t[25],
    overlayBackdrop: t[26], shadow: t[27], primarySoft: t[28], successSoft: t[29],
    warningSoft: t[30], infoSoft: t[31], dangerSoft: t[32],
  };
}

export const CircleColors: { light: ColorTokens; dark: ColorTokens } = {
  light: buildColorTokens([
    '#10B981', '#059669', '#059669', 'rgba(16, 185, 129, 0.08)',
    '#FFFFFF', '#F5F5F6', '#FFFFFF', '#17171A',
    '#17171A', '#6E6E76', '#6E6E76', '#E3E3E8',
    '#E3E3E8', '#E89D71', '#E05A47', '#131316',
    '#166534', '#854D0E', '#1D4ED8', '#10B981',
    '#B91C1C', 'rgba(255, 255, 255, 0.88)', 'rgba(227, 227, 232, 0.80)', 'rgba(255, 255, 255, 0.96)',
    '#F2F2F7', 'rgba(0, 0, 0, 0.45)',
    'rgba(0, 0, 0, 0.50)', 'rgba(23, 23, 26, 0.08)', 'rgba(16, 185, 129, 0.10)', 'rgba(22, 101, 52, 0.10)',
    'rgba(133, 77, 14, 0.10)', 'rgba(29, 78, 216, 0.10)', 'rgba(185, 28, 28, 0.10)',
  ]),
  dark: buildColorTokens([
    '#34D399', '#10B981', '#34D399', 'rgba(52, 211, 153, 0.12)',
    '#0B0C0E', '#16181B', '#22252A', '#F9FAFB',
    '#0B0C0E', '#9CA3AF', '#9CA3AF', '#26292E',
    '#26292E', '#F4C7A1', '#E98282', '#0B0C0E',
    '#4ADE80', '#FBBF24', '#60A5FA', '#34D399',
    '#F87171', 'rgba(22, 24, 28, 0.85)', 'rgba(255, 255, 255, 0.08)', 'rgba(22, 24, 28, 0.94)',
    '#0B0C0E', 'rgba(0, 0, 0, 0.45)',
    'rgba(0, 0, 0, 0.65)', 'rgba(0, 0, 0, 0.35)', 'rgba(52, 211, 153, 0.14)', 'rgba(74, 222, 128, 0.12)',
    'rgba(251, 191, 36, 0.12)', 'rgba(96, 165, 250, 0.12)', 'rgba(248, 113, 113, 0.12)',
  ]),
};

export type ColorTheme = ColorTokens;
