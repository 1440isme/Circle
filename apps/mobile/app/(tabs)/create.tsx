import React, { useState } from 'react';
import {
  Modal,
  Platform,
  ScrollView,
  StyleSheet,
  TouchableOpacity,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  AlertCircle,
  Camera,
  ChevronRight,
  KeyRound,
  PlusCircle,
  X,
} from 'lucide-react-native';
import { Text } from '../../src/components/ui/UserTypography';
import { useThemeStore } from '../../src/stores/theme.store';
import { useLanguageStore } from '../../src/stores/language.store';
import { useCircleStore } from '../../src/stores/circle.store';
import { useMyCirclesQuery } from '../../src/hooks/use-circle-queries';
import { mobileControlStyles, mobileIconButtonStyle } from '../../src/components/ui/control-styles';
import { MomentsView } from '../../src/components/moment/MomentsView';

export default function CreateScreen() {
  const insets = useSafeAreaInsets();
  const colors = useThemeStore((s) => s.colors);
  const t = useLanguageStore((s) => s.t);
  const setJoinModalVisible = useCircleStore((s) => s.setJoinModalVisible);
  const setCircleCreateModalVisible = useCircleStore((s) => s.setCreateModalVisible);
  const { data: myCircles = [] } = useMyCirclesQuery();

  const [quickMomentVisible, setQuickMomentVisible] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  const handleOpenQuickMoment = () => {
    if (myCircles.length === 0) {
      setNotice(t.composer.momentAlertDesc || t.circle.noCircleJoinedYet);
      return;
    }
    setNotice(null);
    setQuickMomentVisible(true);
  };

  return (
    <View style={[styles.container, { backgroundColor: colors.canvas }]}>
      <View
        style={[styles.headerBar, { paddingTop: insets.top + 8 }]}
        pointerEvents="box-none"
      >
        <Text style={[styles.headerTitle, { color: colors.text }]}>
          {t.composer.sheetTitle}
        </Text>
      </View>

      <ScrollView
        contentContainerStyle={[
          styles.scrollContent,
          {
            paddingBottom: Math.max(insets.bottom + 108, 110),
          },
        ]}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >

        {notice ? (
          <View
            accessibilityRole="alert"
            style={[
              styles.noticeBanner,
              { backgroundColor: colors.surface, borderColor: colors.hairline },
            ]}
          >
            <AlertCircle size={16} color={colors.sage} />
            <Text style={[styles.noticeText, { color: colors.text }]}>
              {notice}
            </Text>
          </View>
        ) : null}

        <View
          style={[
            styles.card,
            { backgroundColor: colors.surface, borderColor: colors.hairline },
          ]}
        >
          <TouchableOpacity
            style={[
              styles.optionItem,
              mobileControlStyles.separatedRow,
              { borderColor: colors.hairline },
            ]}
            accessibilityRole="button"
            activeOpacity={0.75}
            onPress={handleOpenQuickMoment}
          >
            <Camera size={20} color={colors.subtle} />
            <View style={styles.optionContent}>
              <Text style={[styles.optionTitle, { color: colors.text }]}>
                {t.composer.momentTitle}
              </Text>
            </View>
            <ChevronRight size={18} color={colors.subtle} />
          </TouchableOpacity>

          <TouchableOpacity
            style={[
              styles.optionItem,
              mobileControlStyles.separatedRow,
              { borderColor: colors.hairline },
            ]}
            accessibilityRole="button"
            activeOpacity={0.75}
            onPress={() => {
              setNotice(null);
              setJoinModalVisible(true);
            }}
          >
            <KeyRound size={20} color={colors.subtle} />
            <View style={styles.optionContent}>
              <Text style={[styles.optionTitle, { color: colors.text }]}>
                {t.home.joinWithCodeBtn}
              </Text>
            </View>
            <ChevronRight size={18} color={colors.subtle} />
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.optionItem}
            accessibilityRole="button"
            activeOpacity={0.75}
            onPress={() => {
              setNotice(null);
              setCircleCreateModalVisible(true);
            }}
          >
            <PlusCircle size={20} color={colors.subtle} />
            <View style={styles.optionContent}>
              <Text style={[styles.optionTitle, { color: colors.text }]}>
                {t.composer.newCircleTitle}
              </Text>
            </View>
            <ChevronRight size={18} color={colors.subtle} />
          </TouchableOpacity>
        </View>
      </ScrollView>

      {/* Full-screen Quick Moment Capture Modal (capture-only, no history/mine/grid) */}
      <Modal
        visible={quickMomentVisible}
        animationType="slide"
        presentationStyle="fullScreen"
        onRequestClose={() => setQuickMomentVisible(false)}
      >
        <View style={[styles.quickMomentModal, { backgroundColor: colors.canvas, paddingTop: insets.top }]}>
          <View style={styles.quickMomentHeader}>
            <View style={styles.quickMomentHeaderSpacer} />
            <Text style={[styles.quickMomentTitle, { color: colors.text }]} numberOfLines={1}>
              {t.composer.momentTitle}
            </Text>
            <TouchableOpacity
              onPress={() => setQuickMomentVisible(false)}
              style={mobileIconButtonStyle(colors)}
              accessibilityRole="button"
              accessibilityLabel={t.common.close}
            >
              <X size={18} color={colors.text} />
            </TouchableOpacity>
          </View>
          {quickMomentVisible ? (
            <MomentsView
              quickCaptureOnly
              availableCircles={myCircles}
              circleId={myCircles[0]?.id ?? ''}
              circleName={myCircles[0]?.name ?? ''}
              isActive={quickMomentVisible}
              onQuickMomentSent={() => setQuickMomentVisible(false)}
            />
          ) : null}
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  headerBar: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    zIndex: 30,
    paddingHorizontal: 20,
    paddingTop: Platform.OS === 'ios' ? 52 : 36,
    paddingBottom: 10,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  headerTitle: {
    fontSize: 22,
    fontWeight: '800',
    letterSpacing: -0.4,
  },
  scrollContent: {
    padding: 20,
    paddingTop: Platform.OS === 'ios' ? 104 : 88,
    gap: 16,
  },
  noticeBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderRadius: 14,
    borderWidth: StyleSheet.hairlineWidth,
  },
  noticeText: {
    flex: 1,
    fontSize: 13,
    fontWeight: '600',
    lineHeight: 18,
  },
  card: {
    borderRadius: 20,
    borderWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: 16,
    overflow: 'hidden',
  },
  optionItem: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 58,
    paddingVertical: 10,
    gap: 14,
  },
  optionContent: {
    flex: 1,
  },
  optionTitle: {
    fontSize: 16,
    fontWeight: '600',
  },
  quickMomentModal: {
    flex: 1,
  },
  quickMomentHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 10,
  },
  quickMomentHeaderSpacer: {
    width: 40,
  },
  quickMomentTitle: {
    flex: 1,
    fontSize: 16,
    fontWeight: '700',
    textAlign: 'center',
  },
});
