import { useCallback, useEffect, useRef, useState } from 'react';
import { NativeModules, Platform } from 'react-native';
import type { MediaStream, MediaStreamTrack } from 'react-native-webrtc';
import {
  CallMesh,
  type CallEndReason,
  type CallMeshSnapshot,
  type CallPeer,
  type RtcConnection,
  type RtcTrack,
} from '@circle/shared';
import { CallType, type IceServerConfig } from '@circle/types';
import { setCallPictureInPicture } from '../../modules/expo-native-pip/src';
import { endCallAudioMode, setCallAudioMode } from '../services/audio-mode.service';
import { getMobileSocket } from '../services/socket';

type WebRtc = typeof import('react-native-webrtc');

export type NativeCallPeer = CallPeer<MediaStream>;
export type NativeCallFailure = Exclude<CallEndReason, 'ended'> | 'media-denied' | 'unsupported';

interface UseNativeCircleCallOptions {
  /** Null while there is no call. */
  callSessionId: string | null;
  callType: CallType;
  userId: string | undefined;
  /** Undefined while the relay servers are loading. Connecting without them fails behind strict NAT. */
  iceServers: IceServerConfig[] | undefined;
  onEnded: () => void;
}

const EMPTY_SNAPSHOT: CallMeshSnapshot<MediaStream> = {
  status: 'joining',
  peers: [],
  localSpeaking: false,
  connectedAt: null,
};

export function isNativeCircleCallSupported() {
  return (Platform.OS === 'ios' || Platform.OS === 'android') && Boolean(NativeModules.WebRTCModule);
}

function loadWebRtc(): WebRtc | null {
  if (!isNativeCircleCallSupported()) return null;
  try {
    return require('react-native-webrtc');
  } catch (error) {
    console.warn('[Call] The WebRTC module did not load:', error);
    return null;
  }
}

async function captureLocalMedia(rtc: WebRtc, withVideo: boolean): Promise<MediaStream> {
  if (withVideo) {
    try {
      return await rtc.mediaDevices.getUserMedia({ audio: true, video: { facingMode: 'user' } });
    } catch (error) {
      // A missing or blocked camera must not keep a member with a working microphone out of the call.
      console.warn('[Call] Camera unavailable, joining with the microphone only:', error);
    }
  }
  return rtc.mediaDevices.getUserMedia({ audio: true, video: false });
}

function releaseStream(stream: MediaStream | null) {
  stream?.getTracks().forEach((track) => track.stop());
  stream?.release();
}

export function useNativeCircleCall({ callSessionId, callType, userId, iceServers, onEnded }: UseNativeCircleCallOptions) {
  const isVideoCall = callType === CallType.VIDEO;
  const [RTCView, setRTCView] = useState<WebRtc['RTCView']>();
  const [localStream, setLocalStream] = useState<MediaStream | null>(null);
  const [snapshot, setSnapshot] = useState(EMPTY_SNAPSHOT);
  const [failure, setFailure] = useState<NativeCallFailure | null>(null);
  const [isAudioMuted, setIsAudioMuted] = useState(false);
  const [isVideoMuted, setIsVideoMuted] = useState(!isVideoCall);
  const [isSpeakerOn, setIsSpeakerOn] = useState(isVideoCall);
  const [isFrontCamera, setIsFrontCamera] = useState(true);
  const [attempt, setAttempt] = useState(0);

  const meshRef = useRef<CallMesh<MediaStream> | null>(null);
  const localRef = useRef<MediaStream | null>(null);
  const iceServersRef = useRef(iceServers);
  const onEndedRef = useRef(onEnded);
  useEffect(() => {
    iceServersRef.current = iceServers;
    onEndedRef.current = onEnded;
  }, [iceServers, onEnded]);

  const isReady = iceServers !== undefined;
  useEffect(() => {
    if (!callSessionId || !userId || !isReady) return;
    let isCurrent = true;
    setSnapshot(EMPTY_SNAPSHOT);
    setFailure(null);
    setIsAudioMuted(false);
    setIsVideoMuted(!isVideoCall);
    setIsSpeakerOn(isVideoCall);
    setIsFrontCamera(true);

    const release = () => {
      if (!localRef.current) return;
      releaseStream(localRef.current);
      localRef.current = null;
      setLocalStream(null);
      setCallPictureInPicture(false);
      void endCallAudioMode();
    };

    const start = async () => {
      const rtc = loadWebRtc();
      if (!rtc) {
        setFailure('unsupported');
        return;
      }
      setRTCView(() => rtc.RTCView);

      let stream: MediaStream;
      try {
        stream = await captureLocalMedia(rtc, isVideoCall);
      } catch (error) {
        console.warn('[Call] Microphone unavailable:', error);
        if (isCurrent) setFailure('media-denied');
        return;
      }
      const socket = isCurrent ? await getMobileSocket().catch(() => null) : null;
      if (!isCurrent || !socket) {
        releaseStream(stream);
        if (isCurrent) setFailure('failed');
        return;
      }

      const hasCamera = stream.getVideoTracks().length > 0;
      localRef.current = stream;
      setLocalStream(stream);
      setIsVideoMuted(!hasCamera);
      setCallPictureInPicture(true);
      void setCallAudioMode(isVideoCall);

      const mesh = new CallMesh<MediaStream>({
        callSessionId,
        userId,
        socket,
        localStream: stream,
        localTracks: stream.getTracks(),
        receiveVideo: isVideoCall,
        // The native type covers the shared subset. Only its event and overload types differ.
        createConnection: () =>
          new rtc.RTCPeerConnection({ iceServers: iceServersRef.current }) as unknown as RtcConnection<MediaStream>,
        createStream: (track: RtcTrack) => new rtc.MediaStream([track as MediaStreamTrack]),
        onChange: setSnapshot,
        onEnd: (reason) => {
          meshRef.current = null;
          release();
          if (reason === 'ended') onEndedRef.current();
          else setFailure(reason);
        },
      });
      meshRef.current = mesh;
      mesh.start({ audioMuted: false, videoMuted: !hasCamera, screenSharing: false });
    };
    void start();

    return () => {
      isCurrent = false;
      meshRef.current?.close();
      meshRef.current = null;
      release();
    };
  }, [attempt, callSessionId, isReady, isVideoCall, userId]);

  const leave = () => {
    if (meshRef.current) meshRef.current.close();
    // Whoever starts a call has a place from the first moment, before the microphone is ready.
    else if (!failure || failure === 'media-denied' || failure === 'unsupported') {
      void getMobileSocket()
        .then((socket) => socket?.emit('call:leave', { callSessionId }))
        .catch((error: unknown) => console.warn('[Call] Could not report leaving:', error));
    }
    meshRef.current = null;
  };

  const toggleAudio = useCallback(() => {
    const track = localRef.current?.getAudioTracks()[0];
    if (!track) return;
    track.enabled = !track.enabled;
    setIsAudioMuted(!track.enabled);
    meshRef.current?.setMediaState({ audioMuted: !track.enabled });
  }, []);

  const toggleVideo = useCallback(() => {
    const track = localRef.current?.getVideoTracks()[0];
    if (!track) return;
    track.enabled = !track.enabled;
    setIsVideoMuted(!track.enabled);
    meshRef.current?.setMediaState({ videoMuted: !track.enabled });
  }, []);

  const switchCamera = useCallback(async () => {
    const track = localRef.current?.getVideoTracks()[0];
    if (!track) return;
    const facingMode = track.getSettings().facingMode === 'environment' ? 'user' : 'environment';
    try {
      await track.applyConstraints({ facingMode });
      setIsFrontCamera(facingMode === 'user');
    } catch (error) {
      console.warn('[Call] Could not switch the camera:', error);
    }
  }, []);

  const toggleSpeaker = useCallback(() => {
    setIsSpeakerOn(!isSpeakerOn);
    void setCallAudioMode(!isSpeakerOn);
  }, [isSpeakerOn]);

  const retry = useCallback(() => setAttempt((current) => current + 1), []);

  return {
    ...snapshot,
    RTCView,
    failure,
    localStream,
    hasCamera: Boolean(localStream?.getVideoTracks().length),
    isAudioMuted,
    isVideoMuted,
    isSpeakerOn,
    isFrontCamera,
    toggleAudio,
    toggleVideo,
    toggleSpeaker,
    switchCamera,
    leave,
    retry,
  };
}

export type NativeCircleCall = ReturnType<typeof useNativeCircleCall>;
