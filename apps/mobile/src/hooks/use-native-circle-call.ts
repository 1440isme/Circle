import { useEffect, useRef, useState } from 'react';
import { NativeModules, Platform } from 'react-native';
import type { MediaStream, RTCIceCandidate, RTCPeerConnection } from 'react-native-webrtc';
import { setAudioModeAsync } from 'expo-audio';
import { CallType, type IceServerConfig } from '@circle/types';
import { setCallPipAutoEnterEnabled } from '../../modules/expo-native-pip/src';
import { getMobileSocket } from '../services/socket';

type WebRtc = typeof import('react-native-webrtc');
type ConnectionState = 'connecting' | 'waiting' | 'connected' | 'unsupported' | 'media-error' | 'connection-error';
type Signal =
  | { type: 'offer' | 'answer'; sdp: string }
  | { candidate: ReturnType<RTCIceCandidate['toJSON']> };
type RoomEvent = { callSessionId: string; userId?: string };
type Peer = { connection: RTCPeerConnection; pending: RTCIceCandidate[]; offering: boolean };

export function isNativeCircleCallSupported() {
  return (Platform.OS === 'ios' || Platform.OS === 'android') && Boolean(NativeModules.WebRTCModule);
}

function loadWebRtc(): WebRtc | null {
  if (!isNativeCircleCallSupported()) return null;
  try {
    return require('react-native-webrtc');
  } catch {
    return null;
  }
}

export function useNativeCircleCall(
  callSessionId: string | null,
  callType: CallType,
  userId: string | undefined,
  iceServers: IceServerConfig[] | undefined,
  onEnded: () => void,
) {
  const [RTCView, setRTCView] = useState<WebRtc['RTCView']>();
  const [localStream, setLocalStream] = useState<MediaStream | null>(null);
  const [remoteStreams, setRemoteStreams] = useState<Record<string, MediaStream>>({});
  const [connectionState, setConnectionState] = useState<ConnectionState>('connecting');
  const [isAudioMuted, setIsAudioMuted] = useState(false);
  const [isVideoMuted, setIsVideoMuted] = useState(callType === CallType.AUDIO);
  const endRef = useRef(onEnded);
  const iceServersRef = useRef(iceServers);
  endRef.current = onEnded;
  iceServersRef.current = iceServers;

  useEffect(() => {
    if (!callSessionId || !userId) return;
    setConnectionState('connecting');
    setIsAudioMuted(false);
    setIsVideoMuted(callType === CallType.AUDIO);
    const rtc = loadWebRtc();
    if (!rtc) {
      setConnectionState('unsupported');
      return;
    }
    setRTCView(() => rtc.RTCView);

    let cancelled = false;
    let local: MediaStream | null = null;
    let unsubscribe: (() => void) | undefined;
    const peers = new Map<string, Peer>();

    const start = async () => {
      try {
        await setAudioModeAsync({
          allowsRecording: true,
          playsInSilentMode: true,
          shouldPlayInBackground: true,
          interruptionMode: 'doNotMix',
          shouldRouteThroughEarpiece: callType === CallType.AUDIO,
        });
      } catch {
        // Non-fatal fallback if audio mode API is unavailable on current runtime
      }
      if (callType === CallType.VIDEO) {
        setCallPipAutoEnterEnabled(true, 9, 16);
      }
      try {
        local = await rtc.mediaDevices.getUserMedia({
          audio: true,
          video: callType === CallType.VIDEO ? { facingMode: 'user' } : false,
        });
      } catch {
        if (!cancelled) setConnectionState('media-error');
        return;
      }
      if (cancelled) {
        local.getTracks().forEach((track) => track.stop());
        local.release();
        return;
      }
      const stream = local;
      setLocalStream(stream);
      const socket = await getMobileSocket().catch(() => null);
      if (cancelled) return;
      if (!socket) {
        setConnectionState('connection-error');
        return;
      }

      const send = (targetUserId: string, signal: Signal) => {
        if (!cancelled && socket.connected) {
          socket.emit('webrtc:signal', { callSessionId, targetUserId, signal });
        }
      };
      const getPeer = (peerId: string) => {
        const existing = peers.get(peerId);
        if (existing) return existing;
        const servers = iceServersRef.current;
        const connection = new rtc.RTCPeerConnection({
          iceServers: servers?.length ? servers : [{ urls: 'stun:stun.l.google.com:19302' }],
        });
        const peer: Peer = { connection, pending: [], offering: false };
        peers.set(peerId, peer);
        stream.getTracks().forEach((track) => connection.addTrack(track, stream));
        connection.addEventListener('icecandidate', ({ candidate }) => {
          if (candidate) send(peerId, { candidate: candidate.toJSON() });
        });
        connection.addEventListener('track', ({ streams, track }) => {
          if (cancelled || peers.get(peerId) !== peer) return;
          const media = streams[0] ?? (track ? new rtc.MediaStream([track]) : null);
          if (media) setRemoteStreams((current) => ({ ...current, [peerId]: media }));
        });
        connection.onconnectionstatechange = () => {
          if (cancelled || peers.get(peerId) !== peer) return;
          if (connection.connectionState === 'connected') setConnectionState('connected');
          if (connection.connectionState === 'failed') setConnectionState('connection-error');
        };
        return peer;
      };
      const dropPeer = (peerId: string) => {
        const peer = peers.get(peerId);
        peers.delete(peerId);
        peer?.connection.close();
        setRemoteStreams((current) => {
          const next = { ...current };
          delete next[peerId];
          return next;
        });
        if (peers.size === 0) setConnectionState('waiting');
      };
      const onSignal = async (event: RoomEvent & { senderUserId: string; signal: Signal }) => {
        const { senderUserId, signal } = event;
        if (cancelled || event.callSessionId !== callSessionId || !senderUserId || senderUserId === userId || !signal) return;
        try {
          const peer = getPeer(senderUserId);
          const connection = peer.connection;
          if ('candidate' in signal) {
            const candidate = new rtc.RTCIceCandidate(signal.candidate);
            if (connection.remoteDescription) await connection.addIceCandidate(candidate);
            else peer.pending.push(candidate);
            return;
          }
          if (signal.type === 'offer' && (peer.offering || connection.signalingState !== 'stable')) {
            if (userId.localeCompare(senderUserId) >= 0) return;
            await connection.setLocalDescription({ type: 'rollback', sdp: '' });
          }
          if (signal.type === 'answer' && connection.signalingState !== 'have-local-offer') return;
          await connection.setRemoteDescription(signal);
          for (const candidate of peer.pending.splice(0)) {
            await connection.addIceCandidate(candidate).catch(() => undefined);
          }
          if (signal.type === 'offer') {
            const answer = await connection.createAnswer();
            await connection.setLocalDescription(answer);
            send(senderUserId, { type: 'answer', sdp: answer.sdp });
          }
        } catch {
          if (!cancelled) setConnectionState('connection-error');
        }
      };
      const onPeerJoined = async (event: RoomEvent & { participant?: { member?: { userId?: string } } }) => {
        const peerId = event.participant?.member?.userId;
        if (cancelled || event.callSessionId !== callSessionId || !peerId || peerId === userId) return;
        const peer = getPeer(peerId);
        const connection = peer.connection;
        if (peer.offering || connection.signalingState !== 'stable' || connection.connectionState === 'connected') return;
        peer.offering = true;
        try {
          const offer = await connection.createOffer({ iceRestart: connection.connectionState === 'failed' });
          if (connection.signalingState !== 'stable' || cancelled) return;
          await connection.setLocalDescription(offer);
          send(peerId, { type: 'offer', sdp: offer.sdp });
        } catch {
          if (!cancelled) setConnectionState('connection-error');
        } finally {
          peer.offering = false;
        }
      };
      const onPeerLeft = (event: RoomEvent) => {
        if (event.callSessionId === callSessionId && event.userId) dropPeer(event.userId);
      };
      const onCallEnded = (event: RoomEvent) => {
        if (event.callSessionId === callSessionId) endRef.current();
      };
      const onDisconnect = () => setConnectionState('connecting');
      const join = async () => {
        try {
          const result = await socket.timeout(5000).emitWithAck('call:join', { callSessionId });
          if (!cancelled) setConnectionState((current) => current === 'connected' ? current : result?.success ? 'waiting' : 'connection-error');
        } catch {
          if (!cancelled) setConnectionState('connection-error');
        }
      };
      socket.on('webrtc:signal', onSignal);
      socket.on('call:participant-joined', onPeerJoined);
      socket.on('call:participant-left', onPeerLeft);
      socket.on('call:ended', onCallEnded);
      socket.on('disconnect', onDisconnect);
      socket.on('connect', join);
      if (socket.connected) void join();
      unsubscribe = () => {
        socket.off('webrtc:signal', onSignal);
        socket.off('call:participant-joined', onPeerJoined);
        socket.off('call:participant-left', onPeerLeft);
        socket.off('call:ended', onCallEnded);
        socket.off('disconnect', onDisconnect);
        socket.off('connect', join);
      };
    };

    void start();
    return () => {
      cancelled = true;
      if (callType === CallType.VIDEO) {
        setCallPipAutoEnterEnabled(false);
      }
      unsubscribe?.();
      peers.forEach(({ connection }) => connection.close());
      local?.getTracks().forEach((track) => track.stop());
      local?.release();
      setLocalStream(null);
      setRemoteStreams({});
    };
  }, [callSessionId, callType, userId]);

  const toggleAudio = () => {
    const track = localStream?.getAudioTracks()[0];
    if (!track) return;
    track.enabled = !track.enabled;
    setIsAudioMuted(!track.enabled);
  };

  const toggleVideo = () => {
    const track = localStream?.getVideoTracks()[0];
    if (!track) return;
    track.enabled = !track.enabled;
    setIsVideoMuted(!track.enabled);
  };

  return { RTCView, localStream, remoteStreams, connectionState, isAudioMuted, isVideoMuted, toggleAudio, toggleVideo };
}
