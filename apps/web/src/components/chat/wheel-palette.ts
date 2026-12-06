export const PASTEL_WHEEL_COLORS = [
  '#FFD6A5', // Pastel Warm Apricot
  '#CAFFBF', // Pastel Mint Green
  '#9BF6FF', // Pastel Sky Cyan
  '#FFADAD', // Pastel Coral Pink
  '#BDB2FF', // Pastel Soft Lavender
  '#FDFFB6', // Pastel Cream Butter
  '#A0C4FF', // Pastel Powder Blue
  '#FFC6FF', // Pastel Light Orchid
  '#B8E0D2', // Pastel Celadon Sage
  '#FED1BA', // Pastel Peach
  '#D7E3FC', // Pastel Periwinkle
  '#FDE2E4', // Pastel Rose Blossom
] as const;

export const WHEEL_CANVAS_COLORS = {
  light: {
    emptyFill: '#F8FAFC',
    emptyStroke: '#E2E8F0',
    emptyText: '#94A3B8',
    labelText: '#1E293B',
    hubFill: '#FFFFFF',
    hubStroke: '#E2E8F0',
    accent: '#0D9488',
    accentDark: '#0F766E',
  },
  dark: {
    emptyFill: '#16181B',
    emptyStroke: '#26292E',
    emptyText: '#9CA3AF',
    labelText: '#1E293B',
    hubFill: '#16181B',
    hubStroke: '#26292E',
    accent: '#0D9488',
    accentDark: '#0F766E',
  },
} as const;
