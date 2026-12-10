import React, { useEffect } from 'react';
import { Platform } from 'react-native';
import { Tabs, useRouter } from 'expo-router';
import { NativeTabs } from 'expo-router/native-tabs';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Home, Plus, User } from 'lucide-react-native';
import { useThemeStore } from '../../src/stores/theme.store';
import { useLanguageStore } from '../../src/stores/language.store';
import { useCircleStore } from '../../src/stores/circle.store';
import { useMyCirclesQuery } from '../../src/hooks/use-circle-queries';
import {
  isNativeGlassAvailable,
  MobilePillNavigation,
} from '../../src/components/common/MobilePillNavigation';
import { AddCircleModal } from '../../src/components/circle/AddCircleModal';
import { CreateCircleModal } from '../../src/components/circle/CreateCircleModal';
import { JoinCircleModal } from '../../src/components/circle/JoinCircleModal';
import { CircleManagementModal } from '../../src/components/circle/CircleManagementModal';

interface CustomTabBarProps {
  state?: any;
  navigation?: any;
  descriptors?: any;
  bottomInset: number;
}

function CustomLiquidTabBar({
  state,
  navigation,
  bottomInset,
}: CustomTabBarProps) {
  const router = useRouter();
  const t = useLanguageStore((s) => s.t);
  const routeItems = [
    {
      name: 'index',
      label: t.home.homeNav,
      Icon: Home,
      sfSymbol: 'house',
      sfSelectedSymbol: 'house.fill',
    },
    {
      name: 'create',
      label: t.common.create,
      Icon: Plus,
      sfSymbol: 'plus',
      sfSelectedSymbol: 'plus.circle.fill',
    },
    {
      name: 'profile',
      label: t.home.profileNav,
      Icon: User,
      sfSymbol: 'person',
      sfSelectedSymbol: 'person.fill',
    },
  ];

  return (
    <MobilePillNavigation
      bottomInset={bottomInset}
      items={routeItems.map((tab) => {
        const routeIndex = state?.routes?.findIndex((route: any) => route.name === tab.name) ?? -1;
        const active = state?.index === routeIndex;

        return {
          key: tab.name,
          accessibilityLabel: tab.label,
          Icon: tab.Icon,
          sfSymbol: tab.sfSymbol,
          sfSelectedSymbol: tab.sfSelectedSymbol,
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
                router.push((tab.name === 'index' ? '/(tabs)' : `/(tabs)/${tab.name}`) as any);
              }
            }
          },
        };
      })}
    />
  );
}

export default function TabsLayout() {
  const insets = useSafeAreaInsets();
  const colors = useThemeStore((s) => s.colors);
  const t = useLanguageStore((s) => s.t);
  const activeCircle = useCircleStore((s) => s.activeCircle);
  const setActiveCircle = useCircleStore((s) => s.setActiveCircle);
  const addCircleModalVisible = useCircleStore((s) => s.addCircleModalVisible);
  const circleCreateModalVisible = useCircleStore((s) => s.createModalVisible);
  const joinModalVisible = useCircleStore((s) => s.joinModalVisible);
  const manageModalVisible = useCircleStore((s) => s.manageModalVisible);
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

  // Use Apple's native iOS 26+ UITabBarController Liquid Glass floating pill on iOS 26+.
  const useIOSNativeTabs = Platform.OS === 'ios' && isNativeGlassAvailable;

  return (
    <>
      {useIOSNativeTabs ? (
        <NativeTabs
          tintColor={colors.primary}
          minimizeBehavior="never"
        >
          <NativeTabs.Trigger
            name="index"
            accessibilityLabel={t.home.homeNav}
            disableAutomaticContentInsets
          >
            <NativeTabs.Trigger.Icon sf={{ default: 'house', selected: 'house.fill' }} />
            <NativeTabs.Trigger.Label hidden />
          </NativeTabs.Trigger>
          <NativeTabs.Trigger
            name="create"
            accessibilityLabel={t.common.create}
            disableAutomaticContentInsets
          >
            <NativeTabs.Trigger.Icon sf={{ default: 'plus', selected: 'plus.circle.fill' }} />
            <NativeTabs.Trigger.Label hidden />
          </NativeTabs.Trigger>
          <NativeTabs.Trigger
            name="profile"
            accessibilityLabel={t.home.profileNav}
            disableAutomaticContentInsets
          >
            <NativeTabs.Trigger.Icon sf={{ default: 'person', selected: 'person.fill' }} />
            <NativeTabs.Trigger.Label hidden />
          </NativeTabs.Trigger>
          <NativeTabs.Trigger name="circles" hidden />
          <NativeTabs.Trigger name="messages" hidden />
        </NativeTabs>
      ) : (
        <Tabs
          tabBar={(props) => (
            <CustomLiquidTabBar
              {...props}
              bottomInset={insets.bottom}
            />
          )}
          screenOptions={{
            headerShown: false,
          }}
        >
          <Tabs.Screen name="index" />
          <Tabs.Screen name="create" />
          <Tabs.Screen name="profile" />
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
        </Tabs>
      )}

      {/* Circle Core & Governance Modals — lazy-mounted only when open */}
      {addCircleModalVisible ? <AddCircleModal /> : null}
      {circleCreateModalVisible ? <CreateCircleModal /> : null}
      {joinModalVisible ? <JoinCircleModal /> : null}
      {manageModalVisible ? <CircleManagementModal /> : null}
    </>
  );
}
