import React from 'react';
import {
  ActivityIndicator,
  StyleSheet,
  TouchableOpacity,
  View,
} from 'react-native';
import { Check, ChevronRight, KeyRound, Plus } from 'lucide-react-native';
import { useRouter } from 'expo-router';
import { CircleListItem, useMyCirclesQuery } from '../../hooks/use-circle-queries';
import { useCircleStore } from '../../stores/circle.store';
import { useLanguageStore } from '../../stores/language.store';
import { useThemeStore } from '../../stores/theme.store';
import { triggerSelectionHaptic } from '../../services/sound.service';
import { Avatar } from '../ui/Avatar';
import { Text } from '../ui/UserTypography';
import { MobileCompactSheetModal } from '../common/MobileCompactSheetModal';

export function CircleSwitcherModal() {
  const router = useRouter();
  const { colors } = useThemeStore();
  const t = useLanguageStore((state) => state.t);
  const visible = useCircleStore((state) => state.circlePickerVisible);
  const setVisible = useCircleStore((state) => state.setCirclePickerVisible);
  const setActiveCircle = useCircleStore((state) => state.setActiveCircle);
  const setCreateModalVisible = useCircleStore((state) => state.setCreateModalVisible);
  const setJoinModalVisible = useCircleStore((state) => state.setJoinModalVisible);
  const activeCircleId = useCircleStore((state) => state.activeCircleId);
  const { data: circles = [], isLoading, isError, refetch } = useMyCirclesQuery();

  const handleClose = () => setVisible(false);

  const handleOpenCreate = () => {
    triggerSelectionHaptic();
    setVisible(false);
    setCreateModalVisible(true);
  };

  const handleOpenJoin = () => {
    triggerSelectionHaptic();
    setVisible(false);
    setJoinModalVisible(true);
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
    <MobileCompactSheetModal
      visible={visible}
      onClose={handleClose}
      title={t.nav.yourCircles}
    >
      <View
        style={[
          styles.card,
          {
            backgroundColor: colors.wash,
            borderColor: colors.hairline,
          },
        ]}
      >
        {isLoading ? (
          <View style={styles.status}>
            <ActivityIndicator color={colors.primary} />
          </View>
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
          <View style={styles.status}>
            <Text style={[styles.statusText, { color: colors.subtle }]}>
              {t.home.emptyCirclesTitle}
            </Text>
          </View>
        ) : (
          circles.map((circle, index) => {
            const selected = circle.id === activeCircleId;
            const isLast = index === circles.length - 1;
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
                  !isLast && {
                    borderBottomWidth: StyleSheet.hairlineWidth,
                    borderBottomColor: colors.hairline,
                  },
                ]}
              >
                <Avatar name={circle.name} src={circle.avatarUrl} size={36} variant="circle" />
                <View style={styles.circleInfo}>
                  <Text
                    style={[
                      styles.circleName,
                      { color: colors.text },
                      selected && styles.circleNameSelected,
                    ]}
                    numberOfLines={1}
                  >
                    {circle.name}
                  </Text>
                </View>
                {selected ? (
                  <Check size={18} color={colors.primary} />
                ) : (
                  <ChevronRight size={17} color={colors.subtle} />
                )}
              </TouchableOpacity>
            );
          })
        )}
      </View>

      <View
        style={[
          styles.card,
          {
            backgroundColor: colors.wash,
            borderColor: colors.hairline,
          },
        ]}
      >
        <TouchableOpacity
          activeOpacity={0.75}
          accessibilityRole="button"
          onPress={handleOpenCreate}
          style={[
            styles.actionRow,
            {
              borderBottomWidth: StyleSheet.hairlineWidth,
              borderBottomColor: colors.hairline,
            },
          ]}
        >
          <Plus size={18} color={colors.primary} />
          <Text style={[styles.actionLabel, { color: colors.text }]}>
            {t.home.createCircleBtn}
          </Text>
          <ChevronRight size={17} color={colors.subtle} />
        </TouchableOpacity>
        <TouchableOpacity
          activeOpacity={0.75}
          accessibilityRole="button"
          onPress={handleOpenJoin}
          style={styles.actionRow}
        >
          <KeyRound size={18} color={colors.text} />
          <Text style={[styles.actionLabel, { color: colors.text }]}>
            {t.home.joinWithCodeBtn}
          </Text>
          <ChevronRight size={17} color={colors.subtle} />
        </TouchableOpacity>
      </View>
    </MobileCompactSheetModal>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: 16,
    borderWidth: StyleSheet.hairlineWidth,
    overflow: 'hidden',
  },
  status: {
    minHeight: 72,
    paddingHorizontal: 16,
    paddingVertical: 16,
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
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  circleInfo: {
    flex: 1,
    minWidth: 0,
  },
  circleName: {
    fontSize: 15,
    fontWeight: '500',
  },
  circleNameSelected: {
    fontWeight: '700',
  },
  actionRow: {
    minHeight: 52,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 14,
  },
  actionLabel: {
    flex: 1,
    fontSize: 15,
    fontWeight: '600',
  },
});
