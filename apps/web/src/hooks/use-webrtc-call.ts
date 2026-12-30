'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import {
  CallMesh,
  type CallEndReason,
  type CallMeshSnapshot,
  type CallPeer,
  type RtcConnection,
  type RtcTrack,
} from '@circle/shared';
import { CallType, type IceServerConfig } from '@circle/types';
import { getSocket } from '../lib/socket';

export type WebCallPeer = CallPeer<MediaStream>;

export type CallFailure = Exclude<CallEndReason, 'ended'> | 'media-denied' | 'media-unsupported';

interface UseWebRTCCallOptions {
  callSessionId: string;
  callType: CallType;
  currentUserId: string;
  /** Undefined while the relay servers are loading. Connecting without them fails behind strict NAT. */
  iceServers: IceServerConfig[] | undefined;
  onCallEnded: () => void;
}

const EMPTY_SNAPSHOT: CallMeshSnapshot<MediaStream> = {
  status: 'joining',
  peers: [],
  localSpeaking: false,
  connectedAt: null,
};
const AUDIO_CONSTRAINTS: MediaTrackConstraints = { echoCancellation: true, noiseSuppression: true, autoGainControl: true };
const VIDEO_CONSTRAINTS: MediaTrackConstraints = {
  width: { ideal: 1280 },
  height: { ideal: 720 },
  frameRate: { ideal: 30, max: 30 },
  facingMode: 'user',
};

/** Keeps a video sender open for members without a camera, so they can share a screen or add a camera later. */
function createBlankVideoTrack(): MediaStreamTrack {
  const canvas = document.createElement('canvas');
  canvas.width = 16;
  canvas.height = 16;
  canvas.getContext('2d')?.fillRect(0, 0, canvas.width, canvas.height);
  return canvas.captureStream(1).getVideoTracks()[0];
}

async function captureLocalMedia(withVideo: boolean): Promise<{ audio: MediaStreamTrack; camera: MediaStreamTrack | null }> {
  if (withVideo) {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: AUDIO_CONSTRAINTS, video: VIDEO_CONSTRAINTS });
      return { audio: stream.getAudioTracks()[0], camera: stream.getVideoTracks()[0] };
    } catch (error) {
      // A missing or blocked camera must not keep a member with a working microphone out of the call.
      console.warn('[Call] Camera unavailable, joining with the microphone only:', error);
    }
  }
  const stream = await navigator.mediaDevices.getUserMedia({ audio: AUDIO_CONSTRAINTS });
  return { audio: stream.getAudioTracks()[0], camera: null };
}

export function useWebRTCCall({ callSessionId, callType, currentUserId, iceServers, onCallEnded }: UseWebRTCCallOptions) {
  const isVideoCall = callType === CallType.VIDEO;
  const [snapshot, setSnapshot] = useState(EMPTY_SNAPSHOT);
  const [failure, setFailure] = useState<CallFailure | null>(null);
  const [localVideo, setLocalVideo] = useState<MediaStream | null>(null);
  const [isAudioMuted, setIsAudioMuted] = useState(false);
  const [isVideoMuted, setIsVideoMuted] = useState(!isVideoCall);
  const [isScreenSharing, setIsScreenSharing] = useState(false);
  const [cameraUnavailable, setCameraUnavailable] = useState(false);
  const [attempt, setAttempt] = useState(0);

  const meshRef = useRef<CallMesh<MediaStream> | null>(null);
  const audioRef = useRef<MediaStreamTrack | null>(null);
  const cameraRef = useRef<MediaStreamTrack | null>(null);
  const screenRef = useRef<MediaStreamTrack | null>(null);
  const blankRef = useRef<MediaStreamTrack | null>(null);
  const iceServersRef = useRef(iceServers);
  const onCallEndedRef = useRef(onCallEnded);
  useEffect(() => {
    iceServersRef.current = iceServers;
    onCallEndedRef.current = onCallEnded;
  }, [iceServers, onCallEnded]);

  const attachCamera = useCallback((camera: MediaStreamTrack) => {
    cameraRef.current = camera;
    setCameraUnavailable(false);
    setIsVideoMuted(false);
    if (!screenRef.current) setLocalVideo(new MediaStream([camera]));
    camera.onended = () => {
      cameraRef.current = null;
      setCameraUnavailable(true);
      setIsVideoMuted(true);
      meshRef.current?.setMediaState({ videoMuted: true });
    };
  }, []);

  const isReady = iceServers !== undefined;
  useEffect(() => {
    if (!isReady || !callSessionId || !currentUserId) return;
    let isCurrent = true;
    setFailure(null);
    setSnapshot(EMPTY_SNAPSHOT);
    setIsAudioMuted(false);
    setIsVideoMuted(!isVideoCall);
    setCameraUnavailable(false);

    const releaseMedia = () => {
      for (const ref of [audioRef, cameraRef, screenRef, blankRef]) {
        if (ref.current) ref.current.onended = null;
        ref.current?.stop();
        ref.current = null;
      }
      setLocalVideo(null);
      setIsScreenSharing(false);
    };

    const start = async () => {
      if (!navigator.mediaDevices?.getUserMedia || typeof RTCPeerConnection === 'undefined') {
        setFailure('media-unsupported');
        return;
      }
      let media: Awaited<ReturnType<typeof captureLocalMedia>>;
      try {
        media = await captureLocalMedia(isVideoCall);
      } catch (error) {
        console.warn('[Call] Microphone unavailable:', error);
        if (isCurrent) setFailure('media-denied');
        return;
      }
      const socket = getSocket();
      if (!isCurrent || !socket) {
        media.audio.stop();
        media.camera?.stop();
        if (isCurrent) setFailure('failed');
        return;
      }

      audioRef.current = media.audio;
      const localStream = new MediaStream([media.audio]);
      if (isVideoCall) {
        if (media.camera) attachCamera(media.camera);
        else {
          blankRef.current = createBlankVideoTrack();
          setIsVideoMuted(true);
          setCameraUnavailable(true);
        }
        localStream.addTrack(media.camera ?? blankRef.current!);
      }

      const mesh = new CallMesh<MediaStream>({
        callSessionId,
        userId: currentUserId,
        socket,
        localStream,
        localTracks: localStream.getTracks(),
        receiveVideo: isVideoCall,
        // The browser type is a superset of the shared subset. Only its overloads differ.
        createConnection: () =>
          new RTCPeerConnection({ iceServers: iceServersRef.current }) as unknown as RtcConnection<MediaStream>,
        createStream: (track: RtcTrack) => new MediaStream([track as MediaStreamTrack]),
        onChange: setSnapshot,
        onEnd: (reason) => {
          meshRef.current = null;
          releaseMedia();
          if (reason === 'ended') onCallEndedRef.current();
          else setFailure(reason);
        },
      });
      meshRef.current = mesh;
      mesh.start({ audioMuted: false, videoMuted: !media.camera, screenSharing: false });
    };
    void start();

    // Without this, closing the tab leaves the member visible in the call until the server timeout.
    const leaveOnUnload = () => leaveRef.current();
    const confirmUnload = (event: BeforeUnloadEvent) => {
      if (meshRef.current) event.preventDefault();
    };
    window.addEventListener('pagehide', leaveOnUnload);
    window.addEventListener('beforeunload', confirmUnload);
    return () => {
      isCurrent = false;
      window.removeEventListener('pagehide', leaveOnUnload);
      window.removeEventListener('beforeunload', confirmUnload);
      meshRef.current?.close();
      meshRef.current = null;
      releaseMedia();
    };
  }, [attempt, callSessionId, currentUserId, isReady, isVideoCall, attachCamera]);

  const leave = () => {
    if (meshRef.current) meshRef.current.close();
    // Whoever starts a call has a place from the first moment, before the microphone is ready.
    else if (!failure || failure === 'media-denied' || failure === 'media-unsupported') {
      getSocket()?.emit('call:leave', { callSessionId });
    }
    meshRef.current = null;
  };
  const leaveRef = useRef(leave);
  useEffect(() => {
    leaveRef.current = leave;
  });

  const toggleAudio = useCallback(() => {
    const track = audioRef.current;
    if (!track) return;
    track.enabled = !track.enabled;
    setIsAudioMuted(!track.enabled);
    meshRef.current?.setMediaState({ audioMuted: !track.enabled });
  }, []);

  const toggleVideo = useCallback(async () => {
    const camera = cameraRef.current;
    const mesh = meshRef.current;
    if (camera) {
      camera.enabled = !camera.enabled;
      setIsVideoMuted(!camera.enabled);
      mesh?.setMediaState({ videoMuted: !camera.enabled });
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: VIDEO_CONSTRAINTS });
      const [track] = stream.getVideoTracks();
      if (!mesh || meshRef.current !== mesh) {
        track.stop();
        return;
      }
      attachCamera(track);
      if (!screenRef.current) await mesh.setVideoTrack(track);
      mesh.setMediaState({ videoMuted: false });
    } catch (error) {
      console.warn('[Call] Camera unavailable:', error);
      setCameraUnavailable(true);
    }
  }, [attachCamera]);

  const stopScreenShare = useCallback(async () => {
    const screen = screenRef.current;
    if (!screen) return;
    screen.onended = null;
    screen.stop();
    screenRef.current = null;
    setIsScreenSharing(false);
    setLocalVideo(cameraRef.current ? new MediaStream([cameraRef.current]) : null);
    const fallback = cameraRef.current ?? (blankRef.current ??= createBlankVideoTrack());
    await meshRef.current?.setVideoTrack(fallback);
    meshRef.current?.setMediaState({ screenSharing: false });
  }, []);

  const toggleScreenShare = useCallback(async () => {
    if (screenRef.current) {
      await stopScreenShare();
      return;
    }
    const mesh = meshRef.current;
    if (!mesh) return;
    try {
      const stream = await navigator.mediaDevices.getDisplayMedia({ video: { frameRate: { max: 15 } }, audio: false });
      const [screen] = stream.getVideoTracks();
      if (meshRef.current !== mesh) {
        screen.stop();
        return;
      }
      screen.contentHint = 'detail';
      screen.onended = () => void stopScreenShare();
      screenRef.current = screen;
      setIsScreenSharing(true);
      setLocalVideo(new MediaStream([screen]));
      await mesh.setVideoTrack(screen);
      mesh.setMediaState({ screenSharing: true });
    } catch (error) {
      // Closing the browser's screen picker also ends up here.
      console.warn('[Call] Screen sharing did not start:', error);
    }
  }, [stopScreenShare]);

  const retry = useCallback(() => setAttempt((current) => current + 1), []);

  return {
    ...snapshot,
    failure,
    localVideo,
    isAudioMuted,
    isVideoMuted,
    isScreenSharing,
    cameraUnavailable,
    toggleAudio,
    toggleVideo,
    toggleScreenShare,
    leave,
    retry,
  };
}
