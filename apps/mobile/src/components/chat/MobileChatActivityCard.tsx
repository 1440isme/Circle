import { View, StyleSheet, type ViewProps } from 'react-native';
import { useThemeStore } from '../../stores/theme.store';
import { Text } from '../ui/UserTypography';

interface MobileChatActivityCardProps {
  icon?: ViewProps['children'];
  title: string;
  status?: ViewProps['children'];
  children: ViewProps['children'];
  footer?: ViewProps['children'];
}

export function MobileChatActivityCard({
  icon,
  title,
  status,
  children,
  footer,
}: MobileChatActivityCardProps) {
  const { colors } = useThemeStore();

  return (
    <View
      style={[
        styles.card,
        { backgroundColor: colors.surface, borderColor: colors.hairline },
      ]}
    >
      <View style={styles.header}>
        <View style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: 6 }}>
          {icon}
          <Text numberOfLines={2} style={[styles.title, { color: colors.text, flex: 1 }]}>
            {title}
          </Text>
        </View>
        {status ? <View style={styles.status}>{status}</View> : null}
      </View>
      <View style={styles.content}>{children}</View>
      {footer ? (
        <View style={[styles.footer, { borderTopColor: colors.hairline }]}>
          {footer}
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    width: '100%',
    maxWidth: 360,
    borderRadius: 18,
    borderWidth: StyleSheet.hairlineWidth,
    padding: 14,
    gap: 12,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 10,
  },
  title: {
    flex: 1,
    fontSize: 13,
    fontWeight: '700',
    lineHeight: 18,
  },
  status: {
    flexShrink: 0,
    alignItems: 'flex-end',
  },
  content: {
    gap: 10,
  },
  footer: {
    borderTopWidth: StyleSheet.hairlineWidth,
    paddingTop: 9,
    alignItems: 'center',
  },
});
