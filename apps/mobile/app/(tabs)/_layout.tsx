import React, { useRef, useState } from 'react';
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
import { Tabs, usePathname, useRouter } from 'expo-router';
import { GestureDetector, usePanGesture } from 'react-native-gesture-handler';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  Home,
  User,
  Plus,
  Camera,
  HeartHandshake,
  Calendar,
  X,
  Sparkles,
  AlertCircle,
  ChevronDown,
  Check,
  KeyRound,
} from 'lucide-react-native';
import { useThemeStore } from '../../src/stores/theme.store';
import { useLanguageStore } from '../../src/stores/language.store';
import { useCircleStore } from '../../src/stores/circle.store';
import { useMyCirclesQuery } from '../../src/hooks/use-circle-queries';
import { MobilePillNavigation } from '../../src/components/common/MobilePillNavigation';
import { mobileControlStyles, mobileIconButtonStyle } from '../../src/components/ui/control-styles';
import { getGlassTheme } from '../../src/constants/glass-theme';
import { AddCircleModal } from '../../src/components/circle/AddCircleModal';
import { CreateCircleModal } from '../../src/components/circle/CreateCircleModal';
import { JoinCircleModal } from '../../src/components/circle/JoinCircleModal';
import { CircleManagementModal } from '../../src/components/circle/CircleManagementModal';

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
  const router = useRouter();
  const pathname = usePathname();
  const insets = useSafeAreaInsets();
  const { colors } = useThemeStore();
  const t = useLanguageStore((s) => s.t);
  const [createModalVisible, setCreateModalVisible] = useState(false);
  const [isPickingCircle, setIsPickingCircle] = useState(false);
  const [sheetNotice, setSheetNotice] = useState<string | null>(null);
  const pendingCircleAction = useRef<(() => void) | null>(null);
  const activeCircle = useCircleStore((s) => s.activeCircle);
  const setActiveCircle = useCircleStore((s) => s.setActiveCircle);
  const setJoinModalVisible = useCircleStore((s) => s.setJoinModalVisible);
  const setCircleCreateModalVisible = useCircleStore((s) => s.setCreateModalVisible);
  const setAddCircleModalVisible = useCircleStore((s) => s.setAddCircleModalVisible);
  const { data: myCircles = [] } = useMyCirclesQuery();

  const targetCircle = myCircles.find(({ id }) => id === activeCircle?.id) ?? myCircles[0];

  const closeCreateSheet = () => {
    setSheetNotice(null);
    setIsPickingCircle(false);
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

  const handleOpenCircleAction = (
    tab: 'moments' | 'tools',
    tool?: 'anonymous' | 'calendar',
    fallbackNotice?: string,
    action?: 'capture',
  ) => {
    if (!targetCircle) {
      setSheetNotice(fallbackNotice || t.circle.noCircleJoinedYet);
      return;
    }
    setSheetNotice(null);
    setCreateModalVisible(false);
    setIsPickingCircle(false);
    setActiveCircle(targetCircle);
    router.push({
      pathname: '/circle/[id]',
      params: {
        id: targetCircle.id,
        tab,
        ...(tool ? { tool } : {}),
        ...(action ? { action } : {}),
      },
    });
  };

  // Horizontal swipe switches between the two main tabs (Home / Profile),
  // mirroring the pill tab bar. It requires a deliberate fling (distance +
  // velocity) so horizontal rows inside a tab keep their own scrolling.
  const tabSwipePan = usePanGesture({
    activeOffsetX: [-24, 24],
    failOffsetY: [-20, 20],
    onDeactivate: (event) => {
      const { translationX, velocityX } = event;
      if (translationX <= -80 && velocityX <= -300 && pathname === '/') {
        router.navigate('/profile');
      } else if (translationX >= 80 && velocityX >= 300 && pathname === '/profile') {
        router.navigate('/');
      }
    },
  });

  return (
    <>
      <GestureDetector gesture={tabSwipePan}>
      <View style={{ flex: 1 }}>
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
      </View>
      </GestureDetector>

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
              {/* Target Circle Selector Chip (Mục 8 Brief: Đăng vào: [Tên nhóm] có thể đổi được) */}
              {targetCircle ? (
                <View style={{ marginBottom: 14 }}>
                  <TouchableOpacity
                    activeOpacity={0.75}
                    onPress={() => setIsPickingCircle((prev) => !prev)}
                    style={styles.targetCircle}
                    accessibilityRole="button"
                    accessibilityState={{ expanded: isPickingCircle }}
                  >
                    <Text style={[styles.targetCirclePrefix, { color: colors.subtle }]}>
                      {t.composer.postToTarget}
                    </Text>
                    <Text style={[styles.targetCircleName, { color: colors.sage }]} numberOfLines={1}>
                      {targetCircle.name}
                    </Text>
                    <ChevronDown
                      size={15}
                      color={colors.sage}
                      style={{
                        transform: [{ rotate: isPickingCircle ? '180deg' : '0deg' }],
                        marginLeft: 2,
                      }}
                    />
                  </TouchableOpacity>

                  {/* Dropdown list of circles when isPickingCircle is true */}
                  {isPickingCircle && (
                    <View>
                      <ScrollView nestedScrollEnabled style={{ maxHeight: 180 }} showsVerticalScrollIndicator={false}>
                        {myCircles.map((circle) => {
                          const isSelected = circle.id === targetCircle.id;
                          return (
                            <TouchableOpacity
                              key={circle.id}
                              activeOpacity={0.7}
                              onPress={() => {
                                setActiveCircle(circle);
                                setIsPickingCircle(false);
                              }}
                              style={[styles.circlePickerItem, mobileControlStyles.separatedRow, { borderColor: colors.hairline }]}
                              accessibilityRole="button"
                              accessibilityState={{ selected: isSelected }}
                            >
                              <Text
                                numberOfLines={1}
                                style={[
                                  styles.circlePickerItemText,
                                  {
                                    color: isSelected ? colors.sage : colors.text,
                                    fontWeight: isSelected ? '700' : '500',
                                  },
                                ]}
                              >
                                {circle.name}
                              </Text>
                              {isSelected && <Check size={16} color={colors.sage} />}
                            </TouchableOpacity>
                          );
                        })}
                      </ScrollView>
                    </View>
                  )}
                </View>
              ) : null}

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

              {/* Action Grid */}
              <View>
                {/* Option 1: Khoảnh khắc (mở thẳng camera/capture với nhóm đích) */}
                <TouchableOpacity
                  style={[styles.optionItem, mobileControlStyles.separatedRow, { borderColor: colors.hairline }]}
                  accessibilityRole="button"
                  activeOpacity={0.8}
                  onPress={() =>
                    handleOpenCircleAction('moments', undefined, t.composer.momentAlertDesc, 'capture')
                  }
                >
                  <Camera size={20} color={colors.subtle} />
                  <View style={styles.optionContent}>
                    <Text style={[styles.optionTitle, { color: colors.text }]}>
                      {t.composer.momentTitle}
                    </Text>
                  </View>
                </TouchableOpacity>

                {/* Option 2: Điều muốn nói */}
                <TouchableOpacity
                  style={[styles.optionItem, mobileControlStyles.separatedRow, { borderColor: colors.hairline }]}
                  accessibilityRole="button"
                  activeOpacity={0.8}
                  onPress={() =>
                    handleOpenCircleAction('tools', 'anonymous', t.composer.reflectionAlertDesc)
                  }
                >
                  <HeartHandshake size={20} color={colors.subtle} />
                  <View style={styles.optionContent}>
                    <Text style={[styles.optionTitle, { color: colors.text }]}>
                      {t.composer.reflectionTitle}
                    </Text>
                  </View>
                </TouchableOpacity>

                {/* Option 3: Tạo Vòng tròn mới */}
                <TouchableOpacity
                  style={[styles.optionItem, mobileControlStyles.separatedRow, { borderColor: colors.hairline }]}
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

                {/* Option 4: Lịch hẹn & Sự kiện */}
                <TouchableOpacity
                  style={[styles.optionItem, mobileControlStyles.separatedRow, { borderColor: colors.hairline }]}
                  accessibilityRole="button"
                  activeOpacity={0.8}
                  onPress={() =>
                    handleOpenCircleAction('tools', 'calendar', t.composer.eventAlertDesc)
                  }
                >
                  <Calendar size={20} color={colors.subtle} />
                  <View style={styles.optionContent}>
                    <Text style={[styles.optionTitle, { color: colors.text }]}>
                      {t.composer.eventTitle}
                    </Text>
                  </View>
                </TouchableOpacity>
                <TouchableOpacity
                  style={styles.optionItem}
                  accessibilityRole="button"
                  activeOpacity={0.8}
                  onPress={() => openCircleModal(() => setJoinModalVisible(true))}
                >
                  <KeyRound size={20} color={colors.subtle} />
                  <Text style={[styles.optionTitle, { color: colors.text }]}>{t.home.joinWithCodeBtn}</Text>
                </TouchableOpacity>
              </View>
            </ScrollView>
          </View>
        </View>
      </Modal>

      {/* Circle Core & Governance Modals */}
      <AddCircleModal />
      <CreateCircleModal />
      <JoinCircleModal />
      <CircleManagementModal />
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
  targetCircle: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 48,
    gap: 6,
  },
  targetCirclePrefix: {
    fontSize: 12,
    fontWeight: '500',
  },
  targetCircleName: {
    fontSize: 12,
    fontWeight: '700',
    maxWidth: 160,
  },
  circlePickerItem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    minHeight: 48,
    paddingVertical: 8,
  },
  circlePickerItemText: {
    fontSize: 13,
    flex: 1,
    marginRight: 8,
  },
});
