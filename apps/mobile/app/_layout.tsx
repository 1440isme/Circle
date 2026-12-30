import 'react-native-gesture-handler';
import React, { Suspense, useEffect, useRef, useState } from 'react';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import {
  Alert,
  Modal,
  View,
  ActivityIndicator,
  StyleSheet,
  TouchableOpacity,
  Platform,
} from 'react-native';
import { Text, UserTypographyContext } from '../src/components/ui/UserTypography';
import { useFonts } from 'expo-font';
import { Stack, useGlobalSearchParams, useRouter, useSegments } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { BlurView } from 'expo-blur';
import { SafeAreaProvider, useSafeAreaInsets } from 'react-native-safe-area-context';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { AlertCircle, Shield, Lock, LogOut, Phone, PhoneOff, Video, X } from 'lucide-react-native';
import { CallType } from '@circle/types';
import { useAuthStore } from '../src/stores/auth.store';
import { useThemeStore } from '../src/stores/theme.store';
import { useLanguageStore } from '../src/stores/language.store';
import { useCircleStore } from '../src/stores/circle.store';
import { getStorageItem } from '../src/services/storage';
import { useCircleMembershipRealtime, useMyCirclesQuery } from '../src/hooks/use-circle-queries';
import { getGlassTheme } from '../src/constants/glass-theme';
import { getMobileSocket } from '../src/services/socket';
import { isNativeCircleCallSupported } from '../src/hooks/use-native-circle-call';
import {
  isBiometricUnlockEnabled,
  authenticateWithBiometrics,
} from '../src/services/biometric.service';
import { initPushNotifications, markNotificationAsReadApi } from '../src/services/notifications.service';
import { MobileBrandLogo } from '../src/components/ui/MobileBrandLogo';
import { openMobileNotification } from '../src/services/notification-navigation';
import { CallProvider } from '../src/contexts/CallContext';
import { MobileOverlayHost } from '../src/contexts/MobileSheetPortalContext';

const JoinCircleModal = React.lazy(() =>
  import('../src/components/circle/JoinCircleModal').then((m) => ({ default: m.JoinCircleModal })),
);
const CreateCircleModal = React.lazy(() =>
  import('../src/components/circle/CreateCircleModal').then((m) => ({ default: m.CreateCircleModal })),
);
const CircleManagementModal = React.lazy(() =>
  import('../src/components/circle/CircleManagementModal').then((m) => ({ default: m.CircleManagementModal })),
);
const CircleSwitcherModal = React.lazy(() =>
  import('../src/components/circle/CircleSwitcherModal').then((m) => ({ default: m.CircleSwitcherModal })),
);

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: 1,
      staleTime: 1000 * 60 * 5, // 5 minutes
    },
  },
});

const INCOMING_CALL_TIMEOUT_MS = 45_000;

interface GlobalIncomingCallPayload {
  callSessionId: string;
  circleId: string;
  circleName?: string;
  callType: CallType;
  caller?: {
    userId: string;
    displayName?: string;
    avatarUrl?: string | null;
  };
}

function RootNavigator({ fontsReady }: { fontsReady: boolean }) {
  const router = useRouter();
  const segments = useSegments();
  const globalParams = useGlobalSearchParams<{ code?: string }>();
  const insets = useSafeAreaInsets();
  const { user, isAuthenticated, isLoading, pendingRedirect, setPendingRedirect, initAuth, logout } = useAuthStore();
  const { colors, resolvedTheme, uiStyle, initTheme } = useThemeStore();
  const t = useLanguageStore((s) => s.t);
  const setActiveCircle = useCircleStore((s) => s.setActiveCircle);
  const setActiveCircleId = useCircleStore((s) => s.setActiveCircleId);
  const entryRedirectConsumed = useCircleStore((s) => s.entryRedirectConsumed);
  const consumeEntryRedirect = useCircleStore((s) => s.consumeEntryRedirect);
  const revokedCircleNotice = useCircleStore((s) => s.revokedCircleNotice);
  const setRevokedCircleNotice = useCircleStore((s) => s.setRevokedCircleNotice);
  const manageModalVisible = useCircleStore((s) => s.manageModalVisible);
  const circlePickerVisible = useCircleStore((s) => s.circlePickerVisible);
  const createModalVisible = useCircleStore((s) => s.createModalVisible);
  const joinModalVisible = useCircleStore((s) => s.joinModalVisible);
  const callsMutedByCircleId = useCircleStore((s) => s.callsMutedByCircleId);
  const setCircleCallsMuted = useCircleStore((s) => s.setCircleCallsMuted);
  const segmentsRef = useRef(segments);
  segmentsRef.current = segments;

  const [isBiometricLocked, setIsBiometricLocked] = useState(false);

  const { data: myCircles = [], isLoading: isLoadingCircles } = useMyCirclesQuery({
    enabled:
      isAuthenticated &&
      !isLoading &&
      !isBiometricLocked &&
      !entryRedirectConsumed &&
      !pendingRedirect,
  });

  useCircleMembershipRealtime({
    isInCircleScreen: () =>
      segmentsRef.current[0] === 'circle' ||
      (segmentsRef.current as string[])[1] === 'messages' ||
      useCircleStore.getState().manageModalVisible,
    onEject: () => {
      router.replace('/(tabs)' as any);
    },
  });

  const isDark = resolvedTheme === 'dark';
  const glassTheme = getGlassTheme(isDark, uiStyle);

  const [hasCheckedBiometrics, setHasCheckedBiometrics] = useState(false);
  const [globalIncomingCall, setGlobalIncomingCall] =
    useState<GlobalIncomingCallPayload | null>(null);

  useEffect(() => {
    void initAuth();
    void initTheme();
  }, [initAuth, initTheme]);

  // Initialize Push Notifications (NOT-03, NOT-04, NOT-09)
  useEffect(() => {
    if (!isAuthenticated || isLoading) return;
    let cleanup: (() => void) | null = null;
    let cancelled = false;

    void initPushNotifications((data) => {
      if (cancelled) return;
      if (typeof data.notificationId === 'string') {
        void markNotificationAsReadApi(data.notificationId).catch(() => {});
      }
      openMobileNotification(router, data);
    }).then((unsub) => {
      if (cancelled) unsub?.();
      else cleanup = unsub;
    });

    return () => {
      cancelled = true;
      cleanup?.();
    };
  }, [isAuthenticated, isLoading, router]);

  // Global incoming call listener so users receive call alerts from any tab
  useEffect(() => {
    if (!isAuthenticated || isLoading || isBiometricLocked || !user?.id) {
      setGlobalIncomingCall(null);
      return;
    }

    let isCancelled = false;
    let activeSocket: Awaited<ReturnType<typeof getMobileSocket>> = null;

    const handleIncomingCall = (payload: GlobalIncomingCallPayload) => {
      if (!payload?.circleId || payload.caller?.userId === user.id || !payload.callSessionId) return;
      if (useCircleStore.getState().activeCallSession?.id === payload.callSessionId) return;
      const storeMuted = useCircleStore.getState().callsMutedByCircleId[payload.circleId];
      if (storeMuted === true) return;
      if (storeMuted === false) {
        setGlobalIncomingCall(payload);
        return;
      }
      void getStorageItem(`circle_${payload.circleId}_calls_muted`)
        .then((val) => {
          if (isCancelled) return;
          const muted = val === 'true';
          setCircleCallsMuted(payload.circleId, muted);
          if (!muted) {
            setGlobalIncomingCall(payload);
          }
        })
        .catch(() => {
          if (!isCancelled) setGlobalIncomingCall(payload);
        });
    };

    const handleCallEnded = (payload: { callSessionId?: string; circleId?: string }) => {
      setGlobalIncomingCall((prev) => {
        if (!prev) return null;
        if (
          payload?.callSessionId === prev.callSessionId ||
          payload?.circleId === prev.circleId
        ) {
          return null;
        }
        return prev;
      });
    };

    void getMobileSocket().then((socket) => {
      if (!socket || isCancelled) return;
      activeSocket = socket;
      socket.on('call:incoming', handleIncomingCall);
      socket.on('call:ended', handleCallEnded);
    });

    return () => {
      isCancelled = true;
      if (activeSocket) {
        activeSocket.off('call:incoming', handleIncomingCall);
        activeSocket.off('call:ended', handleCallEnded);
      }
    };
  }, [isAuthenticated, isLoading, isBiometricLocked, user?.id, setCircleCallsMuted]);

  useEffect(() => {
    if (globalIncomingCall && callsMutedByCircleId[globalIncomingCall.circleId] === true) {
      setGlobalIncomingCall(null);
    }
  }, [globalIncomingCall, callsMutedByCircleId]);

  // A ring that nobody answers must not stay on the screen.
  useEffect(() => {
    if (!globalIncomingCall) return;
    const timer = setTimeout(() => setGlobalIncomingCall(null), INCOMING_CALL_TIMEOUT_MS);
    return () => clearTimeout(timer);
  }, [globalIncomingCall]);

  // Check biometric unlock state upon authentication
  useEffect(() => {
    if (isLoading) return;

    async function evaluateBiometrics() {
      if (isAuthenticated && !hasCheckedBiometrics && Platform.OS !== 'web') {
        const enabled = await isBiometricUnlockEnabled();
        if (enabled) {
          setIsBiometricLocked(true);
          const success = await authenticateWithBiometrics(t.auth.biometricPrompt);
          if (success) {
            setIsBiometricLocked(false);
          }
        }
        setHasCheckedBiometrics(true);
      }
    }

    void evaluateBiometrics();
  }, [isAuthenticated, isLoading, hasCheckedBiometrics, t.auth.biometricPrompt]);

  useEffect(() => {
    if (!isLoading && !isAuthenticated) {
      queryClient.clear();
    }
  }, [isAuthenticated, isLoading]);

  useEffect(() => {
    if (isLoading || isBiometricLocked) return;

    const inAuthGroup = segments[0] === '(auth)';
    const isRoot = !segments[0] || (segments[0] as string) === 'index';

    if (!isAuthenticated && !inAuthGroup) {
      // Preserve invite-link target when redirecting unauthenticated user to login
      if (
        (segments[0] as string) === 'join' &&
        typeof globalParams.code === 'string' &&
        globalParams.code.trim()
      ) {
        setPendingRedirect(`/join/${encodeURIComponent(globalParams.code.trim())}`);
      }
      router.replace('/(auth)/login');
      return;
    }

    if (isAuthenticated) {
      if (pendingRedirect && (inAuthGroup || isRoot)) {
        const target = pendingRedirect;
        setPendingRedirect(null);
        consumeEntryRedirect();
        router.replace(target as any);
        return;
      }

      if (!entryRedirectConsumed && (inAuthGroup || isRoot)) {
        if (isLoadingCircles) return;
        consumeEntryRedirect();
        if (myCircles.length > 0) {
          setActiveCircle(myCircles[0]);
          router.replace({
            pathname: '/circle/[id]' as any,
            params: { id: myCircles[0].id, tab: 'chat' },
          });
        } else {
          router.replace('/(tabs)' as any);
        }
        return;
      }

      if (entryRedirectConsumed && (inAuthGroup || isRoot)) {
        router.replace('/(tabs)' as any);
      }
    }
  }, [
    isAuthenticated,
    isLoading,
    isBiometricLocked,
    segments,
    globalParams.code,
    pendingRedirect,
    setPendingRedirect,
    entryRedirectConsumed,
    consumeEntryRedirect,
    isLoadingCircles,
    myCircles,
    setActiveCircle,
    router,
  ]);

  const handleRetryBiometrics = async () => {
    const success = await authenticateWithBiometrics(t.auth.biometricPrompt);
    if (success) {
      setIsBiometricLocked(false);
    }
  };

  const handleLogoutFromLock = async () => {
    await logout();
    setIsBiometricLocked(false);
    setHasCheckedBiometrics(false);
    router.replace('/(auth)/login');
  };

  if (isLoading || !fontsReady) {
    return (
      <View style={[styles.loadingContainer, { backgroundColor: colors.canvas }]}>
        <MobileBrandLogo size={52} />
        <View style={styles.loadingInfo}>
          <ActivityIndicator size="small" color={colors.sage} />
          <Text style={[styles.loadingText, { color: colors.subtle }]}>
            {t.home.connectingCircle}
          </Text>
        </View>
      </View>
    );
  }

  // Biometric Unlock Screen
  if (isBiometricLocked) {
    return (
      <View style={[styles.lockContainer, { backgroundColor: colors.canvas }]}>
        <View style={[styles.lockCard, { backgroundColor: colors.surface, borderColor: colors.hairline }]}>
          <View style={[styles.lockIconWrap, { backgroundColor: `${colors.primary}20` }]}>
            <Lock size={32} color={colors.sage} />
          </View>
          <Text style={[styles.lockTitle, { color: colors.text }]}>
            {t.auth.biometricTitle}
          </Text>
          <Text style={[styles.lockDesc, { color: colors.subtle }]}>
            {t.auth.biometricPrompt}
          </Text>

          <TouchableOpacity
            onPress={handleRetryBiometrics}
            style={[styles.unlockBtn, { backgroundColor: colors.primary }]}
            activeOpacity={0.8}
          >
            <Shield size={18} color={colors.onPrimary} />
            <Text style={[styles.unlockBtnText, { color: colors.onPrimary }]}>
              {t.auth.biometricTitle}
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            onPress={handleLogoutFromLock}
            style={[styles.lockLogoutBtn, { borderColor: colors.hairline }]}
            activeOpacity={0.7}
          >
            <LogOut size={16} color={colors.coral} />
            <Text style={[styles.lockLogoutText, { color: colors.coral }]}>
              {t.auth.logout}
            </Text>
          </TouchableOpacity>
        </View>
      </View>
    );
  }

  const handleAcceptGlobalCall = () => {
    if (!globalIncomingCall) return;
    if (!isNativeCircleCallSupported()) {
      Alert.alert(t.common.appName, t.calls.nativeCallBuildRequired);
      return;
    }
    const { circleId, callSessionId } = globalIncomingCall;
    setGlobalIncomingCall(null);
    setActiveCircleId(circleId);
    router.push({
      pathname: '/circle/[id]',
      params: { id: circleId, joinCallId: callSessionId },
    });
  };

  return (
    <>
      <StatusBar style={resolvedTheme === 'dark' ? 'light' : 'dark'} />
      <Stack
        screenOptions={{
          headerShown: false,
          contentStyle: { backgroundColor: colors.canvas },
        }}
      >
        <Stack.Screen name="index" />
        <Stack.Screen name="(auth)" />
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="circle/[id]" />
        <Stack.Screen name="notifications" />
      </Stack>
      {isAuthenticated && (
        <Suspense fallback={null}>
          {manageModalVisible ? <CircleManagementModal /> : null}
          {circlePickerVisible ? <CircleSwitcherModal /> : null}
          {createModalVisible ? <CreateCircleModal /> : null}
          {joinModalVisible ? <JoinCircleModal /> : null}
        </Suspense>
      )}

      {globalIncomingCall ? (
        <View
          style={[
            styles.globalCallBannerWrap,
            { top: insets.top + 8 },
          ]}
          pointerEvents="box-none"
        >
          <View
            style={[
              styles.globalCallBanner,
              {
                backgroundColor:
                  uiStyle === 'glass' ? glassTheme.colors.glassBgSheet : colors.surface,
                borderColor:
                  uiStyle === 'glass' ? glassTheme.colors.glassBorder : colors.hairline,
              },
            ]}
          >
            {uiStyle === 'glass' ? (
              <BlurView
                intensity={glassTheme.blur.intensity}
                tint={glassTheme.blur.tint}
                style={StyleSheet.absoluteFill}
              />
            ) : null}

            <View style={styles.globalCallContent}>
              <View style={[styles.globalCallIconCircle, { backgroundColor: colors.primary }]}>
                {globalIncomingCall.callType === CallType.VIDEO ? (
                  <Video size={18} color={colors.onPrimary} />
                ) : (
                  <Phone size={18} color={colors.onPrimary} />
                )}
              </View>

              <View style={{ flex: 1 }}>
                <Text style={[styles.globalCallTitle, { color: colors.text }]} numberOfLines={1}>
                  {globalIncomingCall.callType === CallType.VIDEO
                    ? t.calls.incomingVideoCall
                    : t.calls.incomingAudioCall}
                </Text>
                <Text style={[styles.globalCallSub, { color: colors.subtle }]} numberOfLines={1}>
                  {globalIncomingCall.caller?.displayName || t.calls.circleMemberDefault} ·{' '}
                  {globalIncomingCall.circleName || t.calls.defaultCircleName}
                </Text>
              </View>

              <TouchableOpacity
                onPress={() => setGlobalIncomingCall(null)}
                hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                style={[styles.globalCallActionBtn, { backgroundColor: `${colors.coral}20` }]}
                accessibilityLabel={t.calls.ignoreCall}
              >
                <PhoneOff size={16} color={colors.coral} />
              </TouchableOpacity>

              <TouchableOpacity
                onPress={handleAcceptGlobalCall}
                hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                style={[styles.globalCallJoinBtn, { backgroundColor: colors.primary }]}
                accessibilityLabel={t.calls.joinCallAction}
              >
                <Phone size={14} color={colors.onPrimary} />
                <Text style={[styles.globalCallJoinText, { color: colors.onPrimary }]}>
                  {t.calls.joinCallAction}
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      ) : null}

      <Modal
        visible={Boolean(revokedCircleNotice)}
        transparent
        animationType="fade"
        onRequestClose={() => setRevokedCircleNotice(null)}
      >
        <View
          style={{
            flex: 1,
            backgroundColor: 'rgba(0, 0, 0, 0.55)',
            justifyContent: 'center',
            alignItems: 'center',
            paddingHorizontal: 24,
          }}
        >
          <View
            style={{
              width: '100%',
              maxWidth: 360,
              borderRadius: 20,
              padding: 24,
              backgroundColor: colors.surface,
              borderWidth: StyleSheet.hairlineWidth,
              borderColor: colors.hairline,
              alignItems: 'center',
              gap: 12,
            }}
          >
            <TouchableOpacity
              activeOpacity={0.7}
              hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
              onPress={() => setRevokedCircleNotice(null)}
              accessibilityLabel={t.common.close}
              style={{
                position: 'absolute',
                top: 14,
                right: 14,
                width: 32,
                height: 32,
                borderRadius: 16,
                backgroundColor: colors.wash,
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <X size={16} color={colors.text} />
            </TouchableOpacity>
            <View
              style={{
                width: 48,
                height: 48,
                borderRadius: 24,
                backgroundColor: `${colors.danger}18`,
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <AlertCircle size={24} color={colors.danger} />
            </View>
            <Text style={{ fontSize: 16, fontWeight: '700', color: colors.text, textAlign: 'center' }}>
              {t.notificationsCenter.events.CIRCLE_MEMBER_REMOVED.title}
            </Text>
            <Text style={{ fontSize: 14, color: colors.subtle, textAlign: 'center', lineHeight: 20 }}>
              {t.notificationsCenter.events.CIRCLE_MEMBER_REMOVED.body.replace(
                '{circle}',
                revokedCircleNotice?.circleName || '',
              )}
            </Text>
          </View>
        </View>
      </Modal>
    </>
  );
}

export default function RootLayout() {
  const [hasInter, fontError] = useFonts({ Inter: require('../assets/fonts/Inter-Variable.ttf') });
  const fontsReady = hasInter || Boolean(fontError);

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaProvider>
        <QueryClientProvider client={queryClient}>
          <UserTypographyContext.Provider value={hasInter}>
            <CallProvider>
              <MobileOverlayHost>
                <RootNavigator fontsReady={fontsReady} />
              </MobileOverlayHost>
            </CallProvider>
          </UserTypographyContext.Provider>
        </QueryClientProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}

const styles = StyleSheet.create({
  loadingContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 16,
  },
  loadingInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  loadingText: {
    fontSize: 13,
    fontWeight: '500',
  },
  lockContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
  },
  lockCard: {
    width: '100%',
    maxWidth: 360,
    borderRadius: 28,
    borderWidth: 1,
    padding: 28,
    alignItems: 'center',
    gap: 12,
  },
  lockIconWrap: {
    width: 64,
    height: 64,
    borderRadius: 32,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 8,
  },
  lockTitle: {
    fontSize: 20,
    fontWeight: '700',
    textAlign: 'center',
  },
  lockDesc: {
    fontSize: 13,
    lineHeight: 18,
    textAlign: 'center',
    marginBottom: 8,
  },
  unlockBtn: {
    width: '100%',
    height: 48,
    borderRadius: 24,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    marginTop: 8,
  },
  unlockBtnText: {
    fontSize: 15,
    fontWeight: '700',
  },
  lockLogoutBtn: {
    width: '100%',
    height: 44,
    borderRadius: 22,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  lockLogoutText: {
    fontSize: 14,
    fontWeight: '600',
  },
  globalCallBannerWrap: {
    position: 'absolute',
    left: 16,
    right: 16,
    zIndex: 999,
  },
  globalCallBanner: {
    borderRadius: 22,
    borderWidth: 1,
    overflow: 'hidden',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.22,
    shadowRadius: 14,
    elevation: 10,
  },
  globalCallContent: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingVertical: 12,
    gap: 10,
  },
  globalCallIconCircle: {
    width: 38,
    height: 38,
    borderRadius: 19,
    alignItems: 'center',
    justifyContent: 'center',
  },
  globalCallTitle: {
    fontSize: 14,
    fontWeight: '700',
  },
  globalCallSub: {
    fontSize: 12,
    fontWeight: '500',
    marginTop: 1,
  },
  globalCallActionBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  globalCallJoinBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 12,
    height: 36,
    borderRadius: 18,
  },
  globalCallJoinText: {
    fontSize: 12,
    fontWeight: '700',
  },
});
