import React from 'react';
import { View, TouchableOpacity, StyleSheet } from 'react-native';
import { Text } from '../ui/UserTypography';
import { Sun, Moon, Laptop } from 'lucide-react-native';
import { useThemeStore } from '../../stores/theme.store';
import { useLanguageStore } from '../../stores/language.store';
import { mobileIconButtonStyle, mobileIconHitSlop } from '../ui/control-styles';

export const HeaderControls: React.FC = () => {
  const { colors, theme, resolvedTheme, setTheme } = useThemeStore();
  const { locale, setLocale, t } = useLanguageStore();

  const isDark = resolvedTheme === 'dark';

  const cycleTheme = () => {
    if (theme === 'light') setTheme('dark');
    else if (theme === 'dark') setTheme('system');
    else setTheme('light');
  };

  const toggleLocale = () => {
    setLocale(locale === 'vi' ? 'en' : 'vi');
  };

  const renderThemeIcon = () => {
    if (theme === 'system') {
      return <Laptop size={16} color={colors.subtle} />;
    }
    return isDark ? (
      <Moon size={16} color={colors.sage} />
    ) : (
      <Sun size={16} color={colors.subtle} />
    );
  };

  return (
    <View style={styles.container}>
      {/* Theme cycle button */}
      <TouchableOpacity
        onPress={cycleTheme}
        activeOpacity={0.7}
        style={mobileIconButtonStyle(colors)}
        hitSlop={mobileIconHitSlop}
        accessibilityRole="button"
        accessibilityLabel={t.nav.appearance}
      >
        {renderThemeIcon()}
      </TouchableOpacity>

      {/* Language toggle button */}
      <TouchableOpacity
        onPress={toggleLocale}
        activeOpacity={0.7}
        style={mobileIconButtonStyle(colors)}
        hitSlop={mobileIconHitSlop}
        accessibilityRole="button"
      >
        <Text style={[styles.langText, { color: colors.text }]}>
          {locale.toUpperCase()}
        </Text>
      </TouchableOpacity>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  langText: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.3,
  },
});
