import { create } from 'zustand';
import { Appearance } from 'react-native';
import { CircleColors, ColorTheme } from '../constants/theme';
import { MessageTheme, MessageBubbleThemes } from '@circle/shared';
import { getItem, setItem } from '../services/storage';

export type AppTheme = 'light' | 'dark' | 'system';
export type { MessageTheme };
export { MessageBubbleThemes };

interface ThemeState {
  theme: AppTheme;
  resolvedTheme: 'light' | 'dark';
  colors: ColorTheme;
  uiStyle?: string;
  messageTheme: MessageTheme;
  setTheme: (theme: AppTheme) => void;
  setMessageTheme: (theme: MessageTheme) => void;
  initTheme: () => Promise<void>;
}

const THEME_KEY = 'circle_mobile_theme';
const MSG_THEME_KEY = 'circle_mobile_msg_theme';

let themeInitialized = false;
let initThemePromise: Promise<void> | null = null;

function getSystemTheme(): 'light' | 'dark' {
  return Appearance.getColorScheme() === 'dark' ? 'dark' : 'light';
}

function syncNativeAppearance(theme: AppTheme) {
  if (typeof Appearance.setColorScheme !== 'function') return;
  try {
    Appearance.setColorScheme((theme === 'system' ? 'auto' : theme) as any);
  } catch (err) {
    console.warn('Failed to sync native color scheme:', err);
  }
}

export const useThemeStore = create<ThemeState>((set) => {
  const system = getSystemTheme();

  return {
    theme: 'system',
    resolvedTheme: system,
    colors: CircleColors[system],
    uiStyle: 'flat',
    messageTheme: 'sage',

    initTheme: async () => {
      if (themeInitialized) return;
      if (initThemePromise) return initThemePromise;

      initThemePromise = (async () => {
        try {
          const [storedTheme, storedMsgTheme] = await Promise.all([
            getItem(THEME_KEY) as Promise<AppTheme | null>,
            getItem(MSG_THEME_KEY) as Promise<MessageTheme | null>,
          ]);

          const theme = storedTheme || 'system';
          syncNativeAppearance(theme);
          const resolved = theme === 'system' ? getSystemTheme() : theme;
          const messageTheme = storedMsgTheme || 'sage';

          themeInitialized = true;
          set({
            theme,
            resolvedTheme: resolved,
            colors: CircleColors[resolved],
            messageTheme,
          });
        } catch (err) {
          console.warn('Failed to initialize theme from storage:', err);
        }
      })().finally(() => {
        initThemePromise = null;
      });

      return initThemePromise;
    },

    setTheme: (theme: AppTheme) => {
      syncNativeAppearance(theme);
      const resolved = theme === 'system' ? getSystemTheme() : theme;
      themeInitialized = true;
      setItem(THEME_KEY, theme).catch(() => {});
      set({
        theme,
        resolvedTheme: resolved,
        colors: CircleColors[resolved],
      });
    },

    setMessageTheme: (messageTheme: MessageTheme) => {
      themeInitialized = true;
      setItem(MSG_THEME_KEY, messageTheme).catch(() => {});
      set({ messageTheme });
    },
  };
});

// Auto-hydrate theme & UI style from storage once on load (deduplicated against root layout initTheme)
useThemeStore.getState().initTheme().catch(() => {});

// Listen for dynamic system color scheme changes
Appearance.addChangeListener(({ colorScheme }) => {
  const state = useThemeStore.getState();
  if (state.theme === 'system') {
    const resolved = colorScheme === 'dark' ? 'dark' : 'light';
    useThemeStore.setState({
      resolvedTheme: resolved,
      colors: CircleColors[resolved],
    });
  }
});
