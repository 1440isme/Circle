import { createContext, useContext, useEffect, useId, useState, useSyncExternalStore } from 'react';
import { Keyboard, StyleSheet, View, type ViewProps } from 'react-native';
import { useQueryClient } from '@tanstack/react-query';
import { CallType } from '@circle/types';
import { addPictureInPictureListener } from '../../modules/expo-native-pip/src';
import { MobileCallOverlay } from '../components/call/MobileCallOverlay';
import { CALL_KEYS, useIceServersQuery } from '../hooks/use-call-queries';
import { useNativeCircleCall } from '../hooks/use-native-circle-call';
import { useAuthStore } from '../stores/auth.store';
import { useCircleStore } from '../stores/circle.store';

type CallNode = ViewProps['children'];

const CallOverlayContext = createContext<CallNode>(null);

/** Overlay hosts from bottom to top. A native modal opens its own window, so the call moves into the top one. */
let hosts: string[] = [];
const hostListeners = new Set<() => void>();

function setHosts(next: string[]) {
  hosts = next;
  hostListeners.forEach((listener) => listener());
}

function subscribeToHosts(listener: () => void) {
  hostListeners.add(listener);
  return () => void hostListeners.delete(listener);
}

export function CallOverlayOutlet() {
  const id = useId();
  const overlay = useContext(CallOverlayContext);
  const topHost = useSyncExternalStore(subscribeToHosts, () => hosts[hosts.length - 1]);

  useEffect(() => {
    setHosts([...hosts, id]);
    return () => setHosts(hosts.filter((host) => host !== id));
  }, [id]);

  if (!overlay || topHost !== id) return null;
  return (
    <View style={[StyleSheet.absoluteFill, styles.outlet]} pointerEvents="box-none" collapsable={false}>
      {overlay}
    </View>
  );
}

/** Owns the current call above all screens, so navigation and minimizing never interrupt it. */
export function CallProvider({ children }: { children: CallNode }) {
  const queryClient = useQueryClient();
  const userId = useAuthStore((s) => s.user?.id);
  const session = useCircleStore((s) => s.activeCallSession);
  const setSession = useCircleStore((s) => s.setActiveCallSession);
  const [isInPictureInPicture, setIsInPictureInPicture] = useState(false);
  const { data: iceServers, isPending: isLoadingIceServers } = useIceServersQuery(session !== null);

  const close = () => {
    if (session) void queryClient.invalidateQueries({ queryKey: CALL_KEYS.active(session.circleId) });
    setSession(null);
  };
  const call = useNativeCircleCall({
    callSessionId: session?.id ?? null,
    callType: session?.callType ?? CallType.AUDIO,
    userId,
    iceServers: isLoadingIceServers ? undefined : (iceServers ?? []),
    onEnded: close,
  });

  useEffect(() => addPictureInPictureListener(setIsInPictureInPicture), []);
  useEffect(() => {
    if (!userId) setSession(null);
  }, [userId, setSession]);
  useEffect(() => {
    if (session?.id) Keyboard.dismiss();
  }, [session?.id]);

  const overlay = session && userId && (
    <MobileCallOverlay
      key={session.id}
      session={session}
      call={call}
      isInPictureInPicture={isInPictureInPicture}
      onLeave={() => {
        call.leave();
        close();
      }}
    />
  );
  return <CallOverlayContext.Provider value={overlay}>{children}</CallOverlayContext.Provider>;
}

const styles = StyleSheet.create({
  outlet: {
    zIndex: 10000,
    elevation: 10000,
  },
});
