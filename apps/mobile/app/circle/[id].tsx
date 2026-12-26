import { useEffectEvent } from 'react';
import React, { useState, useRef, useEffect, useCallback } from 'react';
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
  BackHandler,
} from 'react-native';
import PagerView, {
  PagerViewOnPageScrollEvent,
  PagerViewOnPageSelectedEvent,
} from 'react-native-pager-view';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { Text } from '../../src/components/ui/UserTypography';
import { PagerLockProvider, usePagerLock } from '../../src/contexts/PagerLockContext';
import { MobileOverlayHost } from '../../src/contexts/MobileSheetPortalContext';
import { useFocusEffect, useLocalSearchParams, useRouter, Stack } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  ArrowLeft,
  MessageSquare,
  Camera,
  Layers,
  MoreVertical,
  ChevronRight,
  Radio,
  Image as ImageIcon,
  Calendar,
  Vote,
  HeartHandshake,
  FileSpreadsheet,
  Navigation,
  ChevronDown,
} from 'lucide-react-native';
import { mobileIconButtonStyle, mobileIconHitSlop, webUserRadius } from '../../src/components/ui/control-styles';
import { useThemeStore } from '../../src/stores/theme.store';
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
import { CallType, CallSessionDetailEntity, HomeSummaryResponse } from '@circle/types';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { mobileApiRequest } from '../../src/services/api';

import { CircleChatFullscreenView } from '../../src/components/chat/CircleChatFullscreenView';
import { CircleActivityHubView, ToolKey } from '../../src/components/circle/CircleActivityHubView';
import { MomentsView } from '../../src/components/moment/MomentsView';
import { MobileCallStageModal } from '../../src/components/call/MobileCallStageModal';
import { isNativeCircleCallSupported } from '../../src/hooks/use-native-circle-call';

import { MobileAlbumsView } from '../../src/components/tools/MobileAlbumsView';
import { MobileCalendarView } from '../../src/components/tools/MobileCalendarView';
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
  return (
    <PagerLockProvider>
      <CircleWorkspaceScreenContent />
    </PagerLockProvider>
  );
}

function CircleWorkspaceScreenContent() {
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

  const { colors } = useThemeStore();
  const { t } = useLanguageStore();
  const user = useAuthStore((s) => s.user);

  const setActiveCircleId = useCircleStore((s) => s.setActiveCircleId);
  const setActiveCircle = useCircleStore((s) => s.setActiveCircle);
  const setManageModalVisible = useCircleStore((s) => s.setManageModalVisible);
  const setCirclePickerVisible = useCircleStore((s) => s.setCirclePickerVisible);

  // Queries
  const { data: circle, isLoading: isLoadingCircle } = useCircleDetailQuery(circleId);
  const { data: members = [] } = useCircleMembersQuery(circleId);
  const { data: activeCallSession, refetch: refetchActiveCall } = useActiveCallQuery(circleId);
  const initiateCallMutation = useInitiateCallMutation();

  const [targetMomentId, setTargetMomentId] = useState<{
    id: string;
    request: number;
  } | null>(null);
  const [toolMessageTarget, setToolMessageTarget] = useState<{ id: string; channelId?: string | null; request: number } | null>(null);
  const requestedChannelId = toolMessageTarget?.channelId ?? channelId;
  const currentChannelId = circle?.channels?.find((channel) => channel.id === requestedChannelId)?.id ?? circle?.channels?.[0]?.id ?? null;

  useEffect(() => {
    setToolMessageTarget(null);
  }, [circleId, channelId, messageId]);

  // Section & Nav State
  const initialSection: WorkspaceSection =
    tab === 'chat'
      ? 'chat'
      : tab === 'moments' || action === 'capture'
        ? 'moments'
        : tab === 'tools'
          ? 'tools'
          : 'home';
  const [activeSection, setActiveSection] = useState<WorkspaceSection>(initialSection);
  const activeSectionRef = useRef(activeSection);
  // Lazy-mount workspace pager sections: only mount each section once visited
  const [visitedSections, setVisitedSections] = useState<Partial<Record<WorkspaceSection, boolean>>>(
    () => ({ [initialSection]: true }),
  );
  const { isPagerLocked, setPagerLocked } = usePagerLock();

  const markSectionVisited = useCallback((section: WorkspaceSection) => {
    setVisitedSections((prev) => (prev[section] ? prev : { ...prev, [section]: true }));
  }, []);

  const handleHorizontalScrollLockChange = useCallback(
    (locked: boolean) => {
      setPagerLocked('workspace-child', locked);
    },
    [setPagerLocked],
  );

  useEffect(() => {
    setVisitedSections({ [activeSectionRef.current]: true });
    setPagerLocked('workspace-child', false);
  }, [circleId, setPagerLocked]);
  const [selectedTool, setSelectedTool] = useState<ToolKey | 'menu'>(() => (tool as ToolKey) || 'menu');
  const [hubToolTarget, setHubToolTarget] = useState<{
    tool: ToolKey;
    id?: string;
    eventStart?: string;
  } | null>(null);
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
  const circleQueryClient = useQueryClient();
  const { data: homeSummary } = useQuery({
    queryKey: ['mobile-home-summary'],
    queryFn: async () => (await mobileApiRequest<HomeSummaryResponse>('/circles/home-summary')).data,
    staleTime: 20_000,
    refetchInterval: 30_000,
    refetchIntervalInBackground: false,
  });
  const circleSummary = homeSummary?.circles?.find((c) => c.circleId === circleId);
  const unreadChatCount = activeSection === 'chat' ? 0 : circleSummary?.unreadChatCount ?? 0;
  const unreadMomentCount = activeSection === 'moments' ? 0 : circleSummary?.unreadMomentCount ?? 0;

  useEffect(() => {
    if (!circleId) return;
    const scope = activeSection === 'chat' ? 'chat' : activeSection === 'moments' ? 'moments' : null;
    if (!scope) return;
    circleQueryClient.setQueryData<HomeSummaryResponse>(['mobile-home-summary'], (prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        circles: prev.circles.map((c) =>
          c.circleId === circleId
            ? scope === 'chat'
              ? { ...c, unreadChatCount: 0 }
              : { ...c, unreadMomentCount: 0 }
            : c,
        ),
      };
    });
    void mobileApiRequest(`/circles/${circleId}/mark-seen`, {
      method: 'POST',
      body: JSON.stringify({ scope }),
    }).catch(() => {});
  }, [activeSection, circleId, circleQueryClient]);

  const [momentsMemberFilter, setMomentsMemberFilter] = useState<string | 'all'>('all');
  const [isMomentsHistoryActive, setIsMomentsHistoryActive] = useState(false);
  const [momentsHistoryViewMode, setMomentsHistoryViewMode] = useState<'month' | 'map'>('month');

  const horizontalPagerRef = useRef<PagerView>(null);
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
    markSectionVisited(section);
    setPagerLocked('workspace-child', false);
    if (section !== 'moments') {
      setPagerLocked('moment-camera', false);
    }
  }, [markSectionVisited, setPagerLocked]);

  const exitWorkspace = useCallback(() => {
    setSelectedTool('menu');
    setIsChatMenuOpen(false);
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
      const wasActive = activeSectionRef.current === section;
      updateActiveSection(section);
      setIsChatMenuOpen(false);
      if (!preserveTool) setSelectedTool('menu');
      const idx = SECTION_ORDER.indexOf(section);
      if (idx !== -1 && horizontalPagerRef.current && !wasActive) {
        horizontalPagerRef.current.setPage(idx);
      }
      // Refresh latest data silently when switching to or re-tapping a section.
      void circleQueryClient.invalidateQueries({ queryKey: ['mobile-home-summary'] });
      if (circleId) {
        if (section === 'home') {
          void circleQueryClient.invalidateQueries({ queryKey: ['circle-hub', circleId] });
        } else if (section === 'moments') {
          void circleQueryClient.invalidateQueries({ queryKey: ['moments', circleId] });
        } else if (section === 'chat' && currentChannelId) {
          void circleQueryClient.invalidateQueries({ queryKey: ['chat', 'messages', currentChannelId] });
        }
      }
    },
    [circleId, circleQueryClient, currentChannelId, updateActiveSection],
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

  const handlePageScroll = useCallback(
    (e: PagerViewOnPageScrollEvent) => {
      const { position, offset } = e.nativeEvent;
      if (offset > 0.2) {
        const nextSection = SECTION_ORDER[Math.min(SECTION_ORDER.length - 1, position + 1)];
        if (nextSection) markSectionVisited(nextSection);
      }
      if (position >= 0 && position < SECTION_ORDER.length) {
        const currentSection = SECTION_ORDER[position];
        if (currentSection) markSectionVisited(currentSection);
      }
    },
    [markSectionVisited],
  );

  const handlePageSelected = useCallback(
    (e: PagerViewOnPageSelectedEvent) => {
      const idx = e.nativeEvent.position;
      const target = SECTION_ORDER[idx];
      if (target && target !== activeSectionRef.current) {
        triggerSelectionHaptic();
        updateActiveSection(target);
      }
    },
    [updateActiveSection],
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
      horizontalPagerRef.current.setPageWithoutAnimation(idx);
    }
    if (action === 'capture') {
      setIsMomentsHistoryActive(false);
    }
  }, [tab, action, updateActiveSection]);

  useEffect(() => {
    if (tool && tool !== 'menu') {
      setSelectedTool(tool as ToolKey);
      handleSectionSelect('tools', true);
    }
  }, [tool, handleSectionSelect]);

  const onHandleStartCallRequested = useEffectEvent((...args: Parameters<typeof handleStartCall>) => handleStartCall(...args));

  useEffect(() => {
    if (openCall === 'audio' || openCall === 'video') {
      void onHandleStartCallRequested(openCall);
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
                  {section === 'chat' && unreadChatCount > 0 ? (
                    <View style={[styles.headerUnreadBadge, { backgroundColor: colors.coral }]}>
                      <Text style={styles.headerUnreadBadgeText}>
                        {unreadChatCount > 99 ? '99+' : unreadChatCount}
                      </Text>
                    </View>
                  ) : null}
                  {section === 'moments' && unreadMomentCount > 0 ? (
                    <View style={[styles.headerUnreadBadge, { backgroundColor: colors.coral }]}>
                      <Text style={styles.headerUnreadBadgeText}>
                        {unreadMomentCount > 99 ? '99+' : unreadMomentCount}
                      </Text>
                    </View>
                  ) : null}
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

      {/* Home, Moments, Chat, and Tools share one native PagerView workspace (lazy-mounted per visited section). */}
      <PagerView
        ref={horizontalPagerRef}
        style={{ flex: 1 }}
        initialPage={Math.max(0, SECTION_ORDER.indexOf(initialSection))}
        scrollEnabled={!isPagerLocked}
        offscreenPageLimit={1}
        overdrag={false}
        overScrollMode="never"
        onPageScroll={handlePageScroll}
        onPageSelected={handlePageSelected}
      >
        {/* Home */}
        <View key="home" style={{ flex: 1 }}>
          {visitedSections.home ? (
            <CircleActivityHubView
              circleId={circleId}
              circleName={circle.name}
              defaultChannelId={currentChannelId}
              onOpenChat={() => handleSectionSelect('chat')}
              onOpenMoments={(momentId) => {
                if (momentId) {
                  setTargetMomentId((previous) => ({
                    id: momentId,
                    request: (previous?.request ?? 0) + 1,
                  }));
                }
                handleSectionSelect('moments');
              }}
              onOpenTool={(toolKey, targetId) => {
                setHubToolTarget(targetId ? { tool: toolKey, id: targetId } : null);
                setSelectedTool(toolKey);
                handleSectionSelect('tools', true);
              }}
              onOpenEventContext={(eventId, start) => {
                setHubToolTarget({ tool: 'calendar', id: eventId, eventStart: start });
                setSelectedTool('calendar');
                handleSectionSelect('tools', true);
              }}
              onJumpToMessage={(targetMessageId) => {
                setToolMessageTarget((previous) => ({
                  id: targetMessageId,
                  channelId: currentChannelId || undefined,
                  request: (previous?.request ?? 0) + 1,
                }));
                handleSectionSelect('chat');
              }}
              topPadding={headerHeight}
              bottomPadding={insets.bottom + 24}
            />
          ) : null}
        </View>

        {/* Moments */}
        <View key="moments" style={{ flex: 1, paddingTop: headerHeight }}>
          {visitedSections.moments ? (
            <MomentsView
              circleId={circleId}
              circleName={circle.name}
              isActive={activeSection === 'moments'}
              targetMomentId={targetMomentId}
              selectedMemberId={momentsMemberFilter}
              onSelectMemberId={setMomentsMemberFilter}
              isHistoryActive={isMomentsHistoryActive}
              onHistoryActiveChange={setIsMomentsHistoryActive}
              historyViewMode={momentsHistoryViewMode}
              onHistoryViewModeChange={setMomentsHistoryViewMode}
              onHorizontalScrollLockChange={(locked) => setPagerLocked('moment-camera', locked)}
            />
          ) : null}
        </View>

        {/* Group chat */}
        <View key="chat" style={{ flex: 1 }}>
          {visitedSections.chat ? (
            <CircleChatFullscreenView
              key={circleId}
              circleId={circleId}
              circle={circle}
              channelId={currentChannelId}
              notificationMessageId={toolMessageTarget?.id ?? messageId}
              messageJumpRequest={toolMessageTarget?.request}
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
              onHorizontalScrollLockChange={handleHorizontalScrollLockChange}
            />
          ) : null}
        </View>

        {/* Circle tools */}
        <View key="tools" style={{ flex: 1, paddingTop: headerHeight }}>
          {visitedSections.tools ? (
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

              {/* Tool 7: Anonymous Mailbox */}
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
          ) : null}
        </View>
      </PagerView>

      {/* =========================================================================
          FULL-SCREEN TOOL MODAL (EXPANDS EDGE-TO-EDGE WITH CONTEXTUAL BACK BUTTON)
         ========================================================================= */}
      <Modal
        visible={selectedTool !== 'menu'}
        animationType="slide"
        presentationStyle="fullScreen"
        onRequestClose={handleHierarchicalBack}
      >
        <GestureHandlerRootView style={{ flex: 1, backgroundColor: colors.canvas }}>
          <MobileOverlayHost isModal>
          <View style={{ flex: 1, backgroundColor: colors.canvas }} {...toolEdgePan.panHandlers}>
          <View style={{ flex: 1 }}>
            {selectedTool === 'album' ? (
              <MobileAlbumsView
                circleId={circleId}
                channelIds={circle?.channels?.map((channel) => channel.id)}
                onBack={handleHierarchicalBack}
                onViewSource={(sourceMessageId, sourceChannelId) => {
                  setToolMessageTarget((previous) => ({
                    id: sourceMessageId,
                    channelId: sourceChannelId,
                    request: (previous?.request ?? 0) + 1,
                  }));
                  handleSectionSelect('chat');
                }}
                onRegisterBack={(handler) => {
                  toolSubLevelBackRef.current = handler;
                }}
              />
            ) : selectedTool === 'calendar' ? (
              <MobileCalendarView
                circleId={circleId}
                notificationEventId={
                  hubToolTarget?.tool === 'calendar'
                    ? hubToolTarget.id
                    : tool === 'calendar'
                      ? toolTargetId
                      : undefined
                }
                notificationEventStart={
                  hubToolTarget?.tool === 'calendar' ? hubToolTarget.eventStart : eventStart
                }
                onBack={handleHierarchicalBack}
                onRegisterBack={(handler) => {
                  toolSubLevelBackRef.current = handler;
                }}
              />
            ) : selectedTool === 'planning' ? (
              <MobilePlanningView
                circleId={circleId}
                onBack={handleHierarchicalBack}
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
                notificationPollId={
                  hubToolTarget?.tool === 'poll'
                    ? hubToolTarget.id
                    : tool === 'poll'
                      ? toolTargetId
                      : undefined
                }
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
          </MobileOverlayHost>
        </GestureHandlerRootView>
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
  headerUnreadBadge: {
    position: 'absolute',
    top: -3,
    right: -3,
    minWidth: 16,
    height: 16,
    borderRadius: 8,
    paddingHorizontal: 3,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerUnreadBadgeText: {
    color: '#FFFFFF',
    fontSize: 9,
    fontWeight: '700',
    lineHeight: 11,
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
