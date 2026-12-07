import React, { useEffect, useRef, useState } from 'react';
import {
  StyleSheet,
  Platform,
  View,
  TouchableOpacity,
  Pressable,
  Modal,
  ScrollView,
} from 'react-native';
import { Text } from '../../src/components/ui/UserTypography';
import { Tabs, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  Home,
  User,
  Plus,
  Camera,
  X,
  Sparkles,
  AlertCircle,
  KeyRound,
} from 'lucide-react-native';
import { useThemeStore } from '../../src/stores/theme.store';
import { useLanguageStore } from '../../src/stores/language.store';
import { useCircleStore } from '../../src/stores/circle.store';
import { useMyCirclesQuery } from '../../src/hooks/use-circle-queries';
import { MobilePillNavigation } from '../../src/components/common/MobilePillNavigation';
import { mobileControlStyles, mobileIconButtonStyle } from '../../src/components/ui/control-styles';
import { AddCircleModal } from '../../src/components/circle/AddCircleModal';
import { CreateCircleModal } from '../../src/components/circle/CreateCircleModal';
import { JoinCircleModal } from '../../src/components/circle/JoinCircleModal';
import { CircleManagementModal } from '../../src/components/circle/CircleManagementModal';
import { MomentsView } from '../../src/components/moment/MomentsView';

interface CustomTabBarProps {
  state?: any;
  navigation?: any;
  descriptors?: any;
  onPressCreate: () => void;
  bottomInset: number;
}

function CustomLiquidTabBar({
  state,
  navigation,
  onPressCreate,
  bottomInset,
}: CustomTabBarProps) {
  const router = useRouter();
  const t = useLanguageStore((s) => s.t);
  const routeItems = [
    { name: 'index', label: t.common.appName || 'CIRCLE', Icon: Home },
    { name: 'profile', label: t.auth.profile, Icon: User },
  ];

  return (
    <MobilePillNavigation
      bottomInset={bottomInset}
      items={[
        ...routeItems.slice(0, 1).map((tab) => {
          const routeIndex = state?.routes?.findIndex((route: any) => route.name === tab.name) ?? -1;
          const active = state?.index === routeIndex;

          return {
            key: tab.name,
            accessibilityLabel: tab.label,
            Icon: tab.Icon,
            active,
            onPress: () => {
              if (navigation && typeof navigation.emit === 'function') {
                const event = navigation.emit({
                  type: 'tabPress',
                  target: state?.routes?.[routeIndex]?.key,
                  canPreventDefault: true,
                });
                if (event?.defaultPrevented) return;
              }
              if (!active) {
                if (navigation && typeof navigation.navigate === 'function') {
                  navigation.navigate(tab.name);
                } else {
                  router.push('/(tabs)' as any);
                }
              }
            },
          };
        }),
        {
          key: 'create',
          accessibilityLabel: t.composer.sheetTitle,
          Icon: Plus,
          primary: true,
          onPress: onPressCreate,
        },
        ...routeItems.slice(1).map((tab) => {
          const routeIndex = state?.routes?.findIndex((route: any) => route.name === tab.name) ?? -1;
          const active = state?.index === routeIndex;

          return {
            key: tab.name,
            accessibilityLabel: tab.label,
            Icon: tab.Icon,
            active,
            onPress: () => {
              if (navigation && typeof navigation.emit === 'function') {
                const event = navigation.emit({
                  type: 'tabPress',
                  target: state?.routes?.[routeIndex]?.key,
                  canPreventDefault: true,
                });
                if (event?.defaultPrevented) return;
              }
              if (!active) {
                if (navigation && typeof navigation.navigate === 'function') {
                  navigation.navigate(tab.name);
                } else {
                  router.push(`/(tabs)/${tab.name}` as any);
                }
              }
            },
          };
        }),
      ]}
    />
  );
}

export default function TabsLayout() {
  const insets = useSafeAreaInsets();
  const colors = useThemeStore((s) => s.colors);
  const t = useLanguageStore((s) => s.t);
  const [createModalVisible, setCreateModalVisible] = useState(false);
  const [quickMomentVisible, setQuickMomentVisible] = useState(false);
  const [sheetNotice, setSheetNotice] = useState<string | null>(null);
  const pendingCircleAction = useRef<(() => void) | null>(null);
  const activeCircle = useCircleStore((s) => s.activeCircle);
  const setActiveCircle = useCircleStore((s) => s.setActiveCircle);
  const addCircleModalVisible = useCircleStore((s) => s.addCircleModalVisible);
  const circleCreateModalVisible = useCircleStore((s) => s.createModalVisible);
  const joinModalVisible = useCircleStore((s) => s.joinModalVisible);
  const manageModalVisible = useCircleStore((s) => s.manageModalVisible);
  const setJoinModalVisible = useCircleStore((s) => s.setJoinModalVisible);
  const setCircleCreateModalVisible = useCircleStore((s) => s.setCreateModalVisible);
  const setManageModalVisible = useCircleStore((s) => s.setManageModalVisible);
  const { data: myCircles = [], isLoading: isLoadingCircles } = useMyCirclesQuery();

  useEffect(() => {
    if (!activeCircle || isLoadingCircles) return;
    const latest = myCircles.find((c) => c.id === activeCircle.id);
    if (!latest) {
      setManageModalVisible(false);
      setActiveCircle(null);
      return;
    }
    if (
      latest.role !== activeCircle.role ||
      latest.name !== activeCircle.name ||
      latest.avatarUrl !== activeCircle.avatarUrl ||
      latest.memberCount !== activeCircle.memberCount ||
      latest.maxMembers !== activeCircle.maxMembers ||
      latest.isPrivate !== activeCircle.isPrivate
    ) {
      setActiveCircle(latest);
    }
  }, [activeCircle, myCircles, isLoadingCircles, setActiveCircle, setManageModalVisible]);

  const closeCreateSheet = () => {
    setSheetNotice(null);
    setCreateModalVisible(false);
  };

  const openCircleModal = (open: () => void) => {
    closeCreateSheet();
    if (Platform.OS === 'ios') {
      pendingCircleAction.current = open;
    } else {
      open();
    }
  };

  const handleOpenQuickMoment = () => {
    if (myCircles.length === 0) {
      setSheetNotice(t.composer.momentAlertDesc || t.circle.noCircleJoinedYet);
      return;
    }
    openCircleModal(() => setQuickMomentVisible(true));
  };

  return (
    <>
      <Tabs
        tabBar={(props) => (
          <CustomLiquidTabBar
            {...props}
            onPressCreate={() => {
              setSheetNotice(null);
              setCreateModalVisible(true);
            }}
            bottomInset={insets.bottom}
          />
        )}
        screenOptions={{
          headerShown: false,
        }}
      >
        <Tabs.Screen name="index" />
        <Tabs.Screen
          name="circles"
          options={{
            href: null,
          }}
        />
        <Tabs.Screen
          name="messages"
          options={{
            href: null,
          }}
        />
        <Tabs.Screen name="profile" />
        <Tabs.Screen
          name="create"
          options={{
            href: null, // Hide from default drawer/routing lists
          }}
        />
      </Tabs>

      <Modal
        visible={createModalVisible}
        transparent
        animationType="fade"
        onRequestClose={closeCreateSheet}
        onDismiss={() => {
          const open = pendingCircleAction.current;
          pendingCircleAction.current = null;
          open?.();
        }}
      >
        <View style={styles.modalBackdrop}>
          <Pressable accessible={false} style={StyleSheet.absoluteFill} onPress={closeCreateSheet} />
          <View
            accessibilityViewIsModal
            style={[
              styles.sheetContainer,
              { backgroundColor: colors.surface, borderColor: colors.hairline, paddingBottom: Math.max(insets.bottom, 12) },
            ]}
          >
            {/* Sheet Handle */}
            <View style={[styles.sheetHandle, { backgroundColor: colors.hairline }]} />

            {/* Title & Close */}
            <View style={styles.sheetHeader}>
              <View style={{ flex: 1, paddingRight: 12 }}>
                <Text style={[styles.sheetTitle, { color: colors.text }]}>
                  {t.composer.sheetTitle}
                </Text>
              </View>
              <TouchableOpacity
                onPress={closeCreateSheet}
                style={mobileIconButtonStyle(colors)}
                accessibilityRole="button"
                accessibilityLabel={t.common.close}
              >
                <X size={18} color={colors.subtle} />
              </TouchableOpacity>
            </View>

            <ScrollView keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
              {/* Inline Info Notice when no Circle is joined */}
              {sheetNotice ? (
                <View
                  accessibilityRole="alert"
                  style={styles.inlineNoticeBanner}
                >
                  <AlertCircle size={16} color={colors.sage} />
                  <Text style={[styles.inlineNoticeText, { color: colors.text }]}>
                    {sheetNotice}
                  </Text>
                </View>
              ) : null}

              {/* Action List: Quick Moment, Join by Invite Code, Create Circle */}
              <View>
                {/* Option 1: Quick Moment (capture-only camera with post-capture multi-circle selector) */}
                <TouchableOpacity
                  style={[styles.optionItem, mobileControlStyles.separatedRow, { borderColor: colors.hairline }]}
                  accessibilityRole="button"
                  activeOpacity={0.8}
                  onPress={handleOpenQuickMoment}
                >
                  <Camera size={20} color={colors.subtle} />
                  <View style={styles.optionContent}>
                    <Text style={[styles.optionTitle, { color: colors.text }]}>
                      {t.composer.momentTitle}
                    </Text>
                  </View>
                </TouchableOpacity>

                {/* Option 2: Join with invite code */}
                <TouchableOpacity
                  style={[styles.optionItem, mobileControlStyles.separatedRow, { borderColor: colors.hairline }]}
                  accessibilityRole="button"
                  activeOpacity={0.8}
                  onPress={() => openCircleModal(() => setJoinModalVisible(true))}
                >
                  <KeyRound size={20} color={colors.subtle} />
                  <View style={styles.optionContent}>
                    <Text style={[styles.optionTitle, { color: colors.text }]}>
                      {t.home.joinWithCodeBtn}
                    </Text>
                  </View>
                </TouchableOpacity>

                {/* Option 3: Create Circle */}
                <TouchableOpacity
                  style={styles.optionItem}
                  accessibilityRole="button"
                  activeOpacity={0.8}
                  onPress={() => openCircleModal(() => setCircleCreateModalVisible(true))}
                >
                  <Sparkles size={20} color={colors.subtle} />
                  <View style={styles.optionContent}>
                    <Text style={[styles.optionTitle, { color: colors.text }]}>
                      {t.composer.newCircleTitle}
                    </Text>
                  </View>
                </TouchableOpacity>
              </View>
            </ScrollView>
          </View>
        </View>
      </Modal>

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

      {/* Circle Core & Governance Modals — lazy-mounted only when open */}
      {addCircleModalVisible ? <AddCircleModal /> : null}
      {circleCreateModalVisible ? <CreateCircleModal /> : null}
      {joinModalVisible ? <JoinCircleModal /> : null}
      {manageModalVisible ? <CircleManagementModal /> : null}
    </>
  );
}

const styles = StyleSheet.create({
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.45)',
    justifyContent: 'flex-end',
    alignItems: 'center',
  },
  sheetContainer: {
    width: '100%',
    maxWidth: 560,
    maxHeight: '85%',
    borderTopLeftRadius: 26,
    borderTopRightRadius: 26,
    paddingHorizontal: 20,
    paddingTop: 10,
    borderTopWidth: StyleSheet.hairlineWidth,
    overflow: 'hidden',
  },
  sheetHandle: {
    width: 36,
    height: 4,
    borderRadius: 2,
    alignSelf: 'center',
    marginBottom: 16,
  },
  sheetHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  sheetTitle: {
    fontSize: 18,
    fontWeight: '800',
    letterSpacing: -0.3,
  },
  inlineNoticeBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingVertical: 8,
  },
  inlineNoticeText: {
    flex: 1,
    fontSize: 12,
    fontWeight: '600',
    lineHeight: 17,
  },
  optionItem: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 54,
    paddingVertical: 8,
    gap: 12,
  },
  optionContent: {
    flex: 1,
  },
  optionTitle: {
    fontSize: 15,
    fontWeight: '700',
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
