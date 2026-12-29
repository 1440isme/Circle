/** Default size of a mesh call. The server can override it with MAX_MESH_PARTICIPANTS. */
export const DEFAULT_MAX_CALL_PARTICIPANTS = 12;

export interface CallSendProfile {
  videoBitrate: number;
  videoFramerate: number;
  /** Divides the captured resolution (1280x720). */
  videoScale: number;
  audioBitrate: number;
}

const CAMERA_PROFILES: ReadonlyArray<CallSendProfile & { maxPeers: number }> = [
  { maxPeers: 1, videoBitrate: 1_500_000, videoFramerate: 30, videoScale: 1, audioBitrate: 48_000 },
  { maxPeers: 3, videoBitrate: 500_000, videoFramerate: 24, videoScale: 2, audioBitrate: 40_000 },
  { maxPeers: 5, videoBitrate: 300_000, videoFramerate: 20, videoScale: 2.5, audioBitrate: 32_000 },
  { maxPeers: 8, videoBitrate: 160_000, videoFramerate: 15, videoScale: 4, audioBitrate: 24_000 },
  { maxPeers: Infinity, videoBitrate: 110_000, videoFramerate: 12, videoScale: 4, audioBitrate: 24_000 },
];

/**
 * In a mesh call every client uploads one copy of its media per peer. Lowering each copy as the
 * room grows keeps the total upload below about 2 Mbps, so the call can hold more members.
 */
export function getCallSendProfile(peerCount: number, screenSharing = false): CallSendProfile {
  const { maxPeers: _maxPeers, ...camera } =
    CAMERA_PROFILES.find((profile) => peerCount <= profile.maxPeers) ?? CAMERA_PROFILES[CAMERA_PROFILES.length - 1]!;
  if (!screenSharing) return camera;
  // Text must stay readable: spend the budget on resolution instead of motion.
  return {
    ...camera,
    videoBitrate: Math.min(1_500_000, camera.videoBitrate * 2),
    videoFramerate: 8,
    videoScale: peerCount <= 3 ? 1 : 1.5,
  };
}
