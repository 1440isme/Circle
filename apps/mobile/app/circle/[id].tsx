import React, { useState, useRef, useEffect, useMemo, useCallback } from 'react';
import {
  View,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  ActivityIndicator,
  Alert,
  Platform,
  Modal,
  LayoutAnimation,
  UIManager,
  useWindowDimensions,
  NativeSyntheticEvent,
  NativeScrollEvent,
  BackHandler,
} from 'react-native';
import { Text } from '../../src/components/ui/UserTypography';
import * as Haptics from 'expo-haptics';
import { useFocusEffect, useLocalSearchParams, useRouter, Stack } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  ArrowLeft,
  Users,
  MessageSquare,
  Camera,
  Layers,
  Sparkles,
  MoreVertical,
  ChevronRight,
  Radio,
  Image as ImageIcon,
  Calendar,
  Vote,
  HeartHandshake,
  FileSpreadsheet,
  Navigation,
  Crown,
  ChevronDown,
} from 'lucide-react-native';
import { mobileIconButtonStyle, mobileIconHitSlop, webUserRadius } from '../../src/components/ui/control-styles';
import { useThemeStore } from '../../src/stores/theme.store';
import { getGlassTheme } from '../../src/constants/glass-theme';
import { useLanguageStore } from '../../src/stores/language.store';
import { useAuthStore } from '../../src/stores/auth.store';
import { useCircleStore } from '../../src/stores/circle.store';
import {
  useCircleDetailQuery,
  useCircleMembersQuery,
} from '../../src/hooks/use-circle-queries';
import {
  useActiveCallQuery,
  useInitiateCallMutation,
} from '../../src/hooks/use-call-queries';
import { useEdgeSwipeDismiss } from '../../src/hooks/use-edge-swipe';
import { triggerSelectionHaptic, triggerSuccessHaptic } from '../../src/services/sound.service';
import { subscribeSocketConnection, getMobileSocket } from '../../src/services/socket';
import { CallType, CallSessionDetailEntity } from '@circle/types';

import { CircleChatFullscreenView } from '../../src/components/chat/CircleChatFullscreenView';
import { CircleActivityHubView, ToolKey } from '../../src/components/circle/CircleActivityHubView';
import { MomentsView } from '../../src/components/moment/MomentsView';
import { MobileCallStageModal } from '../../src/components/call/MobileCallStageModal';
import { isNativeCircleCallSupported } from '../../src/hooks/use-native-circle-call';

import { MobileAlbumsView } from '../../src/components/tools/MobileAlbumsView';
import { MobileCalendarView } from '../../src/components/tools/MobileCalendarView';
import { MobileWheelView } from '../../src/components/tools/MobileWheelView';
import { MobileAnonymousView } from '../../src/components/tools/MobileAnonymousView';
import { MobilePlanningView } from '../../src/components/tools/MobilePlanningView';
import { MobileLocationView } from '../../src/components/tools/MobileLocationView';
import { MobilePollView } from '../../src/components/tools/MobilePollView';

export type WorkspaceSection = 'home' | 'chat' | 'moments' | 'tools';
const SECTION_ORDER: WorkspaceSection[] = ['home', 'moments', 'chat', 'tools'];

if (Platform.OS === 'android' && UIManager.setLayoutAnimationEnabledExperimental) {
  UIManager.setLayoutAnimationEnabledExperimental(true);
}

export default function CircleWorkspaceScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { id, tab, tool, openCall, joinCallId, action, channelId, messageId, eventStart, toolTargetId } = useLocalSearchParams<{
    id: string;
    tab?: string;
    tool?: string;
    openCall?: string;
    joinCallId?: string;
    action?: string;
    channelId?: string;
    messageId?: string;
    eventStart?: string;
    toolTargetId?: string;
  }>();
  const circleId = id || '';

  const { colors, resolvedTheme, uiStyle } = useThemeStore();
  const { t, locale } = useLanguageStore();
  const user = useAuthStore((s) => s.user);
  const isDark = resolvedTheme === 'dark';
  const isGlass = uiStyle === 'glass';
  const glassTheme = getGlassTheme(isDark, uiStyle);
  const { width: screenWidth } = useWindowDimensions();

  const setActiveCircleId = useCircleStore((s) => s.setActiveCircleId);
  const setActiveCircle = useCircleStore((s) => s.setActiveCircle);
  const setManageModalVisible = useCircleStore((s) => s.setManageModalVisible);
  const setCirclePickerVisible = useCircleStore((s) => s.setCirclePickerVisible);

  // Queries
  const { data: circle, isLoading: isLoadingCircle } = useCircleDetailQuery(circleId);
  const { data: members = [] } = useCircleMembersQuery(circleId);
  const { data: activeCallSession, refetch: refetchActiveCall } = useActiveCallQuery(circleId);
  const initiateCallMutation = useInitiateCallMutation();

  const currentChannelId = circle?.channels?.find((channel) => channel.id === channelId)?.id ?? circle?.channels?.[0]?.id ?? null;

  // Section & Nav State
  const [activeSection, setActiveSection] = useState<WorkspaceSection>(() => {
    if (tab === 'chat') return 'chat';
    if (tab === 'moments') return 'moments';
    if (tab === 'tools') return 'tools';
    return 'home';
  });
  const activeSectionRef = useRef(activeSection);
  const [selectedTool, setSelectedTool] = useState<ToolKey | 'menu'>(() => (tool as ToolKey) || 'menu');
  useEffect(() => {
    if (action === 'joinRequests' && circle) {
      setActiveCircle(circle);
      setManageModalVisible(true, 'members');
    }
  }, [action, circle, setActiveCircle, setManageModalVisible]);

  const [isChatMenuOpen, setIsChatMenuOpen] = useState(false);
  const [activeCallStageSession, setActiveCallStageSession] = useState<CallSessionDetailEntity | null>(null);
  const [headerHeight, setHeaderHeight] = useState(Math.max(insets.top + 8, 16) + 44);

  // Moments filter state
  const [momentsMemberFilter, setMomentsMemberFilter] = useState<string | 'all'>('all');
  const [isMomentsHistoryActive, setIsMomentsHistoryActive] = useState(false);
  const [momentsHistoryViewMode, setMomentsHistoryViewMode] = useState<'month' | 'map'>('month');

  const horizontalPagerRef = useRef<React.ElementRef<typeof ScrollView>>(null);
  const toolSubLevelBackRef = useRef<(() => boolean) | null>(null);

  const updateActiveSection = useCallback((section: WorkspaceSection, animate = true) => {
    const previousSection = activeSectionRef.current;
    if (
      animate &&
      previousSection !== section &&
      (previousSection === 'chat' || section === 'chat')
    ) {
      LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
    }
    activeSectionRef.current = section;
    setActiveSection(section);
  }, []);

  const exitWorkspace = useCallback(() => {
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace('/(tabs)');
    }
  }, [router]);

  const openCirclePicker = () => {
    triggerSelectionHaptic();
    setCirclePickerVisible(true);
  };

  // Section switcher
  const handleSectionSelect = useCallback(
    (section: WorkspaceSection, preserveTool = false) => {
      triggerSelectionHaptic();
      updateActiveSection(section);
      setIsChatMenuOpen(false);
      if (!preserveTool) setSelectedTool('menu');
      const idx = SECTION_ORDER.indexOf(section);
      if (idx !== -1 && horizontalPagerRef.current) {
        horizontalPagerRef.current.scrollTo({ x: idx * screenWidth, animated: true });
      }
    },
    [screenWidth, updateActiveSection],
  );

  const handleHierarchicalBack = useCallback(() => {
    if (selectedTool !== 'menu') {
      if (!toolSubLevelBackRef.current?.()) setSelectedTool('menu');
      return;
    }
    if (activeSection !== 'home') {
      handleSectionSelect('home');
      return;
    }
    triggerSelectionHaptic();
    exitWorkspace();
  }, [selectedTool, activeSection, handleSectionSelect, exitWorkspace]);

  const edgePan = useEdgeSwipeDismiss({ onDismiss: handleHierarchicalBack });
  const toolEdgePan = useEdgeSwipeDismiss({ onDismiss: handleHierarchicalBack });

  useFocusEffect(useCallback(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (selectedTool === 'menu' && activeSection === 'home') return false;
      handleHierarchicalBack();
      return true;
    });
    return () => sub.remove();
  }, [handleHierarchicalBack, selectedTool, activeSection]));

  const handleHorizontalScrollEnd = useCallback(
    (e: NativeSyntheticEvent<NativeScrollEvent>) => {
      const offsetX = e.nativeEvent.contentOffset.x;
      const idx = Math.round(offsetX / screenWidth);
      const target = SECTION_ORDER[idx];
      if (target && target !== activeSectionRef.current) {
        triggerSelectionHaptic();
        updateActiveSection(target);
      }
    },
    [screenWidth, updateActiveSection],
  );

  useEffect(() => {
    const targetSection: WorkspaceSection =
      tab === 'chat'
        ? 'chat'
        : tab === 'moments' || action === 'capture'
          ? 'moments'
          : tab === 'tools'
            ? 'tools'
            : 'home';
    const idx = SECTION_ORDER.indexOf(targetSection);
    updateActiveSection(targetSection);
    if (horizontalPagerRef.current && idx >= 0) {
      setTimeout(() => {
        horizontalPagerRef.current?.scrollTo({ x: idx * screenWidth, animated: false });
      }, 50);
    }
    if (action === 'capture') {
      setIsMomentsHistoryActive(false);
    }
  }, [tab, action, screenWidth, updateActiveSection]);

  useEffect(() => {
    if (tool && tool !== 'menu') {
      setSelectedTool(tool as ToolKey);
      handleSectionSelect('tools', true);
    }
  }, [tool, handleSectionSelect]);

  useEffect(() => {
    if (openCall === 'audio' || openCall === 'video') {
      handleStartCall(openCall);
    }
  }, [openCall]);

  useFocusEffect(useCallback(() => {
    if (!joinCallId) return;
    if (!isNativeCircleCallSupported()) {
      router.setParams({ joinCallId: undefined });
      Alert.alert(t.common.appName, t.calls.nativeCallBuildRequired);
      return;
    }
    let cancelled = false;
    void refetchActiveCall().then(({ data }) => {
      if (cancelled) return;
      if (data?.id === joinCallId) {
        setActiveCallStageSession(data);
      } else {
        Alert.alert(t.calls.defaultCircleName, t.calls.connectionRecoveryFailed);
      }
      router.setParams({ joinCallId: undefined });
    });
    return () => { cancelled = true; };
  }, [
    joinCallId,
    refetchActiveCall,
    router,
    t.common.appName,
    t.calls.defaultCircleName,
    t.calls.connectionRecoveryFailed,
    t.calls.nativeCallBuildRequired,
  ]));

  // Active circle store sync
  useEffect(() => {
    if (circleId) {
      setActiveCircleId(circleId);
      if (circle) setActiveCircle(circle);
    }
  }, [circleId, circle, setActiveCircleId, setActiveCircle]);

  // Call session handling
  const handleStartCall = async (type: 'audio' | 'video') => {
    if (!isNativeCircleCallSupported()) {
      Alert.alert(t.common.appName, t.calls.nativeCallBuildRequired);
      return;
    }
    if (activeCallSession?.id) {
      setActiveCallStageSession(activeCallSession);
      return;
    }
    if (initiateCallMutation.isPending) return;
    try {
      triggerSuccessHaptic();
      const callType = type === 'video' ? CallType.VIDEO : CallType.AUDIO;
      const res: any = await initiateCallMutation.mutateAsync({ circleId, callType });
      const session = res?.callSession || res;
      if (session && session.id) {
        setActiveCallStageSession(session);
      }
    } catch (err: any) {
      console.warn('Start call error:', err);
      Alert.alert(t.calls.defaultCircleName, t.calls.connectionError);
    }
  };

  if (isLoadingCircle) {
    return (
      <View style={[styles.loadingContainer, { backgroundColor: colors.canvas }]}>
        <ActivityIndicator size="large" color={colors.primary} />
        <Text style={[styles.loadingText, { color: colors.subtle }]}>
          {t.circle.loadingCircles}
        </Text>
      </View>
    );
  }

  if (!circle) {
    return (
      <View style={[styles.loadingContainer, { backgroundColor: colors.canvas }]}>
        <Text style={[styles.notFoundText, { color: colors.text }]}>
          {t.circle.notFound}
        </Text>
        <TouchableOpacity
          onPress={() => router.replace('/(tabs)')}
          style={[styles.backBtnPill, { backgroundColor: colors.primary }]}
        >
          <Text style={[styles.backBtnText, { color: colors.onPrimary }]}>
            {t.home.backToHome}
          </Text>
        </TouchableOpacity>
      </View>
    );
  }

  const currentCircleMember = members.find((m: any) => (m.user?.id || m.userId) === user?.id);

  return (
    <View style={[styles.container, { backgroundColor: colors.canvas }]} {...edgePan.panHandlers}>
      <Stack.Screen options={{ gestureEnabled: false, headerShown: false }} />

      {/* Circle identity and direct destinations stay anchored above the workspace. */}
      <View
        style={[
          styles.workspaceHeaderWrapper,
          {
            paddingTop: Math.max(insets.top + 8, 16),
            paddingBottom: 8,
          },
        ]}
        onLayout={(e) => {
          const h = e.nativeEvent.layout.height;
          if (h > 0 && Math.abs(h - headerHeight) > 2) {
            setHeaderHeight(h);
          }
        }}
        pointerEvents="box-none"
      >
        <View style={styles.workspaceHeaderRow}>
          <TouchableOpacity
            activeOpacity={0.75}
            onPress={handleHierarchicalBack}
            accessibilityRole="button"
            accessibilityLabel={t.common.back}
            hitSlop={mobileIconHitSlop}
            style={mobileIconButtonStyle(colors)}
          >
            <ArrowLeft size={18} color={colors.text} />
          </TouchableOpacity>

          <View style={styles.headerCircleGroup}>
            <TouchableOpacity
              activeOpacity={0.75}
              onPress={() => {
                triggerSelectionHaptic();
                setActiveCircle(circle);
                setManageModalVisible(true);
              }}
              accessibilityRole="button"
              accessibilityLabel={`${circle.name}, ${t.nav.circleSettings}`}
              style={[
                styles.circleNameButton,
                {
                  backgroundColor: colors.glass,
                  borderColor: colors.hairline,
                },
              ]}
            >
              <Text style={[styles.circleNameText, { color: colors.text }]} numberOfLines={1}>
                {circle.name}
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              activeOpacity={0.75}
              hitSlop={{ top: 8, right: 2, bottom: 8, left: 2 }}
              onPress={openCirclePicker}
              style={styles.circlePickerButton}
              accessibilityRole="button"
              accessibilityLabel={t.composer.switchTargetCircle}
              accessibilityHint={t.nav.yourCircles}
            >
              <ChevronDown size={17} color={colors.text} />
            </TouchableOpacity>
          </View>

          <View style={styles.headerRightActions}>
            {(['moments', 'chat', 'tools'] as const).map((section) => {
              const isSelected = activeSection === section;
              const Icon = { moments: Camera, chat: MessageSquare, tools: Layers }[section];
              const label = {
                moments: t.moments.title,
                chat: t.chat.title,
                tools: t.nav.groupTools,
              }[section];
              return (
                <TouchableOpacity
                  key={section}
                  activeOpacity={0.75}
                  hitSlop={mobileIconHitSlop}
                  onPress={() => handleSectionSelect(section)}
                  style={[
                    mobileIconButtonStyle(colors),
                    isSelected && { backgroundColor: colors.wash },
                  ]}
                  accessibilityRole="tab"
                  accessibilityLabel={label}
                  accessibilityState={{ selected: isSelected }}
                >
                  <Icon
                    size={18}
                    color={isSelected ? colors.primary : colors.subtle}
                    strokeWidth={isSelected ? 2.3 : 1.8}
                  />
                </TouchableOpacity>
              );
            })}
            {activeSection === 'chat' && (
              <TouchableOpacity
                activeOpacity={0.75}
                hitSlop={mobileIconHitSlop}
                onPress={() => {
                  triggerSelectionHaptic();
                  setIsChatMenuOpen(true);
                }}
                style={mobileIconButtonStyle(colors)}
                accessibilityRole="button"
                accessibilityLabel={t.chat.moreChatOptions}
                accessibilityState={{ expanded: isChatMenuOpen }}
              >
                <MoreVertical size={18} color={colors.text} />
              </TouchableOpacity>
            )}
          </View>
        </View>
      </View>

      {/* Home, Moments, Chat, and Tools share one Circle workspace. */}
      <ScrollView
        ref={horizontalPagerRef}
        horizontal
        pagingEnabled
        directionalLockEnabled
        showsHorizontalScrollIndicator={false}
        onMomentumScrollEnd={handleHorizontalScrollEnd}
        keyboardShouldPersistTaps="handled"
        style={{ flex: 1 }}
        contentContainerStyle={{ flexGrow: 1 }}
      >
        {/* Home */}
        <View style={{ width: screenWidth, flex: 1 }}>
          <CircleActivityHubView
            circleId={circleId}
            circleName={circle.name}
            defaultChannelId={currentChannelId}
            onOpenChat={() => handleSectionSelect('chat')}
            onOpenMoments={() => handleSectionSelect('moments')}
            onOpenTool={(toolKey) => {
              setSelectedTool(toolKey);
              handleSectionSelect('tools', true);
            }}
            topPadding={headerHeight}
            bottomPadding={insets.bottom + 24}
          />
        </View>

        {/* Moments */}
        <View style={{ width: screenWidth, flex: 1, paddingTop: headerHeight }}>
          <MomentsView
            circleId={circleId}
            circleName={circle.name}
            isActive={activeSection === 'moments'}
            selectedMemberId={momentsMemberFilter}
            onSelectMemberId={setMomentsMemberFilter}
            isHistoryActive={isMomentsHistoryActive}
            onHistoryActiveChange={setIsMomentsHistoryActive}
            historyViewMode={momentsHistoryViewMode}
            onHistoryViewModeChange={setMomentsHistoryViewMode}
          />
        </View>

        {/* Group chat */}
        <View style={{ width: screenWidth, flex: 1 }}>
          <CircleChatFullscreenView
            key={circleId}
            circleId={circleId}
            circle={circle}
            channelId={currentChannelId}
            notificationMessageId={messageId}
            members={members}
            currentCircleMember={currentCircleMember}
            currentCircleTheme={(circle as any).themeColor || (circle as any).theme || 'sage'}
            onClose={() => handleSectionSelect('home')}
            onStartCall={handleStartCall}
            onOpenTool={(toolKey) => {
              setSelectedTool(toolKey as ToolKey);
              handleSectionSelect('tools', true);
            }}
            headerHeight={headerHeight}
            isHeaderMenuOpen={isChatMenuOpen}
            onHeaderMenuOpenChange={setIsChatMenuOpen}
          />
        </View>

        {/* Circle tools */}
        <View style={{ width: screenWidth, flex: 1, paddingTop: headerHeight }}>
          <ScrollView
            nestedScrollEnabled
            contentContainerStyle={[styles.toolsScrollContent, { paddingBottom: insets.bottom + 24 }]}
            showsVerticalScrollIndicator={false}
          >
            <View>
              {/* Tool 1: Realtime Voice Call */}
              <TouchableOpacity
                activeOpacity={0.6}
                onPress={() => handleStartCall('audio')}
                style={[styles.toolRow, { borderBottomColor: colors.hairline }]}
              >
                <Radio size={20} color={colors.text} />
                <View style={styles.toolInfo}>
                  <Text style={[styles.toolTitle, { color: colors.text }]}>
                    {t.nav.groupCall}
                  </Text>
                </View>
                <ChevronRight size={16} color={colors.subtle} />
              </TouchableOpacity>

              {/* Tool 2: Photo Album */}
              <TouchableOpacity
                activeOpacity={0.6}
                onPress={() => setSelectedTool('album')}
                style={[styles.toolRow, { borderBottomColor: colors.hairline }]}
              >
                <ImageIcon size={20} color={colors.text} />
                <View style={styles.toolInfo}>
                  <Text style={[styles.toolTitle, { color: colors.text }]}>
                    {t.nav.photoAlbum}
                  </Text>
                </View>
                <ChevronRight size={16} color={colors.subtle} />
              </TouchableOpacity>

              {/* Tool 3: Calendar */}
              <TouchableOpacity
                activeOpacity={0.6}
                onPress={() => setSelectedTool('calendar')}
                style={[styles.toolRow, { borderBottomColor: colors.hairline }]}
              >
                <Calendar size={20} color={colors.text} />
                <View style={styles.toolInfo}>
                  <Text style={[styles.toolTitle, { color: colors.text }]}>
                    {t.nav.calendarEvents}
                  </Text>
                </View>
                <ChevronRight size={16} color={colors.subtle} />
              </TouchableOpacity>

              {/* Tool 4: Planning Sheet */}
              <TouchableOpacity
                activeOpacity={0.6}
                onPress={() => setSelectedTool('planning')}
                style={[styles.toolRow, { borderBottomColor: colors.hairline }]}
              >
                <FileSpreadsheet size={20} color={colors.text} />
                <View style={styles.toolInfo}>
                  <Text style={[styles.toolTitle, { color: colors.text }]}>
                    {t.nav.planningSheet}
                  </Text>
                </View>
                <ChevronRight size={16} color={colors.subtle} />
              </TouchableOpacity>

              {/* Tool 5: Live Location */}
              <TouchableOpacity
                activeOpacity={0.6}
                onPress={() => setSelectedTool('location')}
                style={[styles.toolRow, { borderBottomColor: colors.hairline }]}
              >
                <Navigation size={20} color={colors.text} />
                <View style={styles.toolInfo}>
                  <Text style={[styles.toolTitle, { color: colors.text }]}>
                    {t.nav.liveLocation}
                  </Text>
                </View>
                <ChevronRight size={16} color={colors.subtle} />
              </TouchableOpacity>

              {/* Tool 6: Group Poll */}
              <TouchableOpacity
                activeOpacity={0.6}
                onPress={() => setSelectedTool('poll')}
                style={[styles.toolRow, { borderBottomColor: colors.hairline }]}
              >
                <Vote size={20} color={colors.text} />
                <View style={styles.toolInfo}>
                  <Text style={[styles.toolTitle, { color: colors.text }]}>
                    {t.nav.groupPoll}
                  </Text>
                </View>
                <ChevronRight size={16} color={colors.subtle} />
              </TouchableOpacity>

              {/* Tool 7: Wheel */}
              <TouchableOpacity
                activeOpacity={0.6}
                onPress={() => setSelectedTool('wheel')}
                style={[styles.toolRow, { borderBottomColor: colors.hairline }]}
              >
                <Sparkles size={20} color={colors.text} />
                <View style={styles.toolInfo}>
                  <Text style={[styles.toolTitle, { color: colors.text }]}>
                    {t.nav.luckyWheel}
                  </Text>
                </View>
                <ChevronRight size={16} color={colors.subtle} />
              </TouchableOpacity>

              {/* Tool 8: Anonymous Mailbox */}
              <TouchableOpacity
                activeOpacity={0.6}
                onPress={() => setSelectedTool('anonymous')}
                style={[styles.toolRow, { borderBottomWidth: 0 }]}
              >
                <HeartHandshake size={20} color={colors.text} />
                <View style={styles.toolInfo}>
                  <Text style={[styles.toolTitle, { color: colors.text }]}>
                    {t.nav.reflectionMailbox}
                  </Text>
                </View>
                <ChevronRight size={16} color={colors.subtle} />
              </TouchableOpacity>
            </View>
          </ScrollView>
        </View>
      </ScrollView>

      {/* =========================================================================
          FULL-SCREEN TOOL MODAL (EXPANDS EDGE-TO-EDGE WITH CONTEXTUAL BACK BUTTON)
         ========================================================================= */}
      <Modal
        visible={selectedTool !== 'menu'}
        animationType="slide"
        presentationStyle="fullScreen"
        onRequestClose={handleHierarchicalBack}
      >
        <View style={{ flex: 1, backgroundColor: colors.canvas }} {...toolEdgePan.panHandlers}>
          {selectedTool !== 'album' && selectedTool !== 'calendar' &&
            selectedTool !== 'wheel' && selectedTool !== 'anonymous' &&
            selectedTool !== 'location' && selectedTool !== 'poll' && (
            <View
              pointerEvents="box-none"
              style={{
                position: 'absolute',
                top: Math.max(insets.top + 8, 16),
                left: 14,
                zIndex: 100,
              }}
            >
              <TouchableOpacity
                activeOpacity={0.7}
                hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                onPress={handleHierarchicalBack}
                style={[
                  styles.navCircleBtn,
                  {
                    backgroundColor: isGlass
                      ? glassTheme.colors.glassBg
                      : colors.wash,
                    borderColor: isGlass
                      ? glassTheme.colors.glassBorder
                      : colors.hairline,
                  },
                ]}
                accessibilityLabel={t.common.back}
              >
                <ArrowLeft size={18} color={colors.text} />
              </TouchableOpacity>
            </View>
          )}

          <View style={{ flex: 1 }}>
            {selectedTool === 'album' ? (
              <MobileAlbumsView
                circleId={circleId}
                onBack={handleHierarchicalBack}
                onRegisterBack={(handler) => {
                  toolSubLevelBackRef.current = handler;
                }}
              />
            ) : selectedTool === 'calendar' ? (
              <MobileCalendarView
                circleId={circleId}
                notificationEventId={tool === 'calendar' ? toolTargetId : undefined}
                notificationEventStart={eventStart}
                onBack={handleHierarchicalBack}
                onRegisterBack={(handler) => {
                  toolSubLevelBackRef.current = handler;
                }}
              />
            ) : selectedTool === 'planning' ? (
              <MobilePlanningView
                circleId={circleId}
                onRegisterBack={(handler) => {
                  toolSubLevelBackRef.current = handler;
                }}
              />
            ) : selectedTool === 'location' ? (
              <MobileLocationView circleId={circleId} onBack={handleHierarchicalBack} />
            ) : selectedTool === 'poll' ? (
              <MobilePollView
                circleId={circleId}
                channelId={currentChannelId}
                onBack={handleHierarchicalBack}
                notificationPollId={tool === 'poll' ? toolTargetId : undefined}
                onRegisterBack={(handler) => {
                  toolSubLevelBackRef.current = handler;
                }}
              />
            ) : selectedTool === 'wheel' ? (
              <MobileWheelView
                circleId={circleId}
                onBack={handleHierarchicalBack}
                onRegisterBack={(handler) => {
                  toolSubLevelBackRef.current = handler;
                }}
              />
            ) : selectedTool === 'anonymous' ? (
              <MobileAnonymousView
                circleId={circleId}
                onBack={handleHierarchicalBack}
                onRegisterBack={(handler) => {
                  toolSubLevelBackRef.current = handler;
                }}
              />
            ) : null}
          </View>
        </View>
      </Modal>

      {activeCallStageSession && (
        <MobileCallStageModal
          visible
          callSession={activeCallSession?.id === activeCallStageSession.id ? activeCallSession : activeCallStageSession}
          onClose={() => setActiveCallStageSession(null)}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  loadingContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 12,
  },
  loadingText: {
    fontSize: 14,
    fontWeight: '500',
  },
  notFoundText: {
    fontSize: 16,
    fontWeight: '600',
    marginBottom: 12,
  },
  backBtnPill: {
    paddingHorizontal: 20,
    paddingVertical: 10,
    borderRadius: 20,
  },
  backBtnText: {
    fontSize: 14,
    fontWeight: '600',
  },

  // Workspace Header
  workspaceHeaderWrapper: {
    position: 'absolute',
    top: 0,
    left: 14,
    right: 14,
    zIndex: 50,
  },
  workspaceHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    minHeight: 36,
  },
  navCircleBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerCircleGroup: {
    flex: 1,
    minWidth: 0,
    maxWidth: 190,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 0,
  },
  circleNameButton: {
    minWidth: 0,
    maxWidth: 168,
    flexShrink: 1,
    minHeight: 36,
    paddingHorizontal: 10,
    justifyContent: 'center',
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: webUserRadius.capsule,
  },
  circlePickerButton: {
    width: 20,
    height: 36,
    alignItems: 'center',
    justifyContent: 'center',
  },
  circleNameText: {
    fontSize: 15,
    fontWeight: '700',
  },
  headerRightActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginLeft: 'auto',
  },

  // Tools Page
  toolsScrollContent: {
    padding: 16,
  },
  toolRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 14,
    paddingHorizontal: 16,
    borderBottomWidth: StyleSheet.hairlineWidth,
    gap: 14,
  },
  toolInfo: {
    flex: 1,
  },
  toolTitle: {
    fontSize: 14.5,
    fontWeight: '600',
  },
});
