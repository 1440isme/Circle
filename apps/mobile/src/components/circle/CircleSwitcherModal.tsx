import React, { useRef } from 'react';
import {
  ActivityIndicator,
  Image as RNImage,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  TouchableOpacity,
  View,
  useWindowDimensions,
} from 'react-native';
import { Check, ChevronRight, KeyRound, Plus, X } from 'lucide-react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { CircleListItem, useMyCirclesQuery } from '../../hooks/use-circle-queries';
import { useCircleStore } from '../../stores/circle.store';
import { useLanguageStore } from '../../stores/language.store';
import { useThemeStore } from '../../stores/theme.store';
import { triggerSelectionHaptic } from '../../services/sound.service';
import { Text } from '../ui/UserTypography';
import { mobileIconButtonStyle, webUserRadius } from '../ui/control-styles';

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/);
  if (parts.length === 1) return parts[0].substring(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

export function CircleSwitcherModal() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { height: screenHeight } = useWindowDimensions();
  const { colors } = useThemeStore();
  const t = useLanguageStore((state) => state.t);
  const visible = useCircleStore((state) => state.circlePickerVisible);
  const setVisible = useCircleStore((state) => state.setCirclePickerVisible);
  const setActiveCircle = useCircleStore((state) => state.setActiveCircle);
  const setCreateModalVisible = useCircleStore((state) => state.setCreateModalVisible);
  const setJoinModalVisible = useCircleStore((state) => state.setJoinModalVisible);
  const activeCircleId = useCircleStore((state) => state.activeCircleId);
  const pendingAction = useRef<(() => void) | null>(null);
  const { data: circles = [], isLoading, isError, refetch } = useMyCirclesQuery();

  const runAfterClose = (action: () => void) => {
    if (Platform.OS === 'ios') pendingAction.current = action;
    setVisible(false);
    if (Platform.OS !== 'ios') action();
  };

  const handleSelectCircle = (circle: CircleListItem) => {
    triggerSelectionHaptic();
    setActiveCircle(circle);
    setVisible(false);
    if (circle.id !== activeCircleId) {
      router.replace({
        pathname: '/circle/[id]',
        params: { id: circle.id, tab: 'home' },
      });
    }
  };

  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      onRequestClose={() => setVisible(false)}
      onDismiss={() => {
        const action = pendingAction.current;
        pendingAction.current = null;
        action?.();
      }}
    >
      <View style={styles.overlay}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t.common.close}
          onPress={() => setVisible(false)}
          style={[StyleSheet.absoluteFill, { backgroundColor: colors.charcoal, opacity: 0.48 }]}
        />
        <View
          accessibilityViewIsModal
          style={[
            styles.sheet,
            {
              backgroundColor: colors.sheetBg,
              borderColor: colors.hairline,
              paddingBottom: Math.max(insets.bottom, 16),
              maxHeight: screenHeight * 0.84,
            },
          ]}
        >
          <View style={styles.header}>
            <Text accessibilityRole="header" style={[styles.title, { color: colors.text }]}>
              {t.nav.yourCircles}
            </Text>
            <TouchableOpacity
              accessibilityRole="button"
              accessibilityLabel={t.common.close}
              onPress={() => setVisible(false)}
              style={mobileIconButtonStyle(colors)}
            >
              <X size={18} color={colors.subtle} />
            </TouchableOpacity>
          </View>

          <ScrollView
            style={[styles.circleList, { maxHeight: screenHeight * 0.52 }]}
            contentContainerStyle={styles.circleListContent}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
          >
            {isLoading ? (
              <ActivityIndicator color={colors.primary} style={styles.status} />
            ) : isError && circles.length === 0 ? (
              <TouchableOpacity
                accessibilityRole="button"
                accessibilityLabel={t.common.retry}
                onPress={() => void refetch()}
                style={styles.status}
              >
                <Text style={[styles.statusText, { color: colors.text }]}>{t.home.circlesLoadError}</Text>
                <Text style={[styles.retryText, { color: colors.primary }]}>{t.common.retry}</Text>
              </TouchableOpacity>
            ) : circles.length === 0 ? (
              <Text style={[styles.statusText, { color: colors.subtle }]}>
                {t.home.emptyCirclesTitle}
              </Text>
            ) : (
              circles.map((circle) => {
                const selected = circle.id === activeCircleId;
                return (
                  <TouchableOpacity
                    key={circle.id}
                    activeOpacity={0.75}
                    accessibilityRole="button"
                    accessibilityLabel={circle.name}
                    accessibilityState={{ selected }}
                    onPress={() => handleSelectCircle(circle)}
                    style={[
                      styles.circleRow,
                      selected && { backgroundColor: colors.wash },
                    ]}
                  >
                    {circle.avatarUrl ? (
                      <RNImage source={{ uri: circle.avatarUrl }} style={styles.avatar} />
                    ) : (
                      <View style={[styles.avatarFallback, { backgroundColor: colors.primary }]}>
                        <Text style={[styles.avatarInitial, { color: colors.onPrimary }]}>
                          {getInitials(circle.name)}
                        </Text>
                      </View>
                    )}
                    <Text
                      style={[styles.circleName, { color: colors.text }]}
                      numberOfLines={1}
                    >
                      {circle.name}
                    </Text>
                    {selected ? (
                      <Check size={18} color={colors.primary} />
                    ) : (
                      <ChevronRight size={17} color={colors.subtle} />
                    )}
                  </TouchableOpacity>
                );
              })
            )}
          </ScrollView>

          <View style={[styles.actions, { borderTopColor: colors.hairline }]}>
            <TouchableOpacity
              activeOpacity={0.75}
              accessibilityRole="button"
              onPress={() => runAfterClose(() => setCreateModalVisible(true))}
              style={styles.actionRow}
            >
              <Plus size={18} color={colors.primary} />
              <Text style={[styles.actionLabel, { color: colors.text }]}>{t.home.createCircleBtn}</Text>
              <ChevronRight size={17} color={colors.subtle} />
            </TouchableOpacity>
            <TouchableOpacity
              activeOpacity={0.75}
              accessibilityRole="button"
              onPress={() => runAfterClose(() => setJoinModalVisible(true))}
              style={styles.actionRow}
            >
              <KeyRound size={18} color={colors.text} />
              <Text style={[styles.actionLabel, { color: colors.text }]}>{t.home.joinWithCodeBtn}</Text>
              <ChevronRight size={17} color={colors.subtle} />
            </TouchableOpacity>
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    justifyContent: 'flex-end',
  },
  sheet: {
    width: '100%',
    maxWidth: 560,
    alignSelf: 'center',
    borderWidth: StyleSheet.hairlineWidth,
    borderTopLeftRadius: webUserRadius.dialog,
    borderTopRightRadius: webUserRadius.dialog,
    paddingTop: 8,
    overflow: 'hidden',
  },
  header: {
    minHeight: 56,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
  },
  title: {
    fontSize: 17,
    fontWeight: '700',
  },
  circleList: {
    flexShrink: 1,
  },
  circleListContent: {
    paddingHorizontal: 12,
    paddingBottom: 8,
  },
  status: {
    minHeight: 72,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  statusText: {
    fontSize: 13,
    textAlign: 'center',
  },
  retryText: {
    fontSize: 13,
    fontWeight: '700',
  },
  circleRow: {
    minHeight: 56,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 10,
    borderRadius: webUserRadius.button,
  },
  avatar: {
    width: 36,
    height: 36,
    borderRadius: 18,
  },
  avatarFallback: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarInitial: {
    fontSize: 12,
    fontWeight: '700',
  },
  circleName: {
    flex: 1,
    fontSize: 14,
    fontWeight: '600',
  },
  actions: {
    borderTopWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: 20,
    paddingTop: 8,
  },
  actionRow: {
    minHeight: 48,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  actionLabel: {
    flex: 1,
    fontSize: 14,
    fontWeight: '600',
  },
});
