import type { CallIceCandidate } from '@circle/types';
import type { CallSendProfile } from './quality';

/**
 * The parts of WebRTC that browsers and react-native-webrtc both provide.
 * Each platform casts its own objects to these types once, so the call logic exists only here.
 */
export interface RtcTrack {
  kind: string;
}

export interface RtcSender {
  track: RtcTrack | null;
  getParameters(): RtcSendParameters;
  setParameters(parameters: RtcSendParameters): Promise<unknown>;
  replaceTrack(track: RtcTrack | null): Promise<unknown>;
  getStats(): Promise<RtcStats>;
}

export interface RtcSendParameters {
  encodings?: Array<{ maxBitrate?: number | null; maxFramerate?: number | null; scaleResolutionDownBy?: number | null }>;
  degradationPreference?: string | null;
}

export interface RtcReceiver {
  track: RtcTrack | null;
  getStats(): Promise<RtcStats>;
}

export interface RtcStats {
  forEach(callback: (row: unknown) => void): void;
}

export interface RtcDescription {
  type: 'offer' | 'answer' | 'rollback';
  sdp: string;
}

export interface RtcEvent<TStream> {
  candidate?: { toJSON(): CallIceCandidate } | null;
  streams?: readonly TStream[];
  track?: RtcTrack | null;
}

export interface RtcConnection<TStream> {
  readonly connectionState: string;
  readonly signalingState: string;
  readonly remoteDescription: unknown;
  getStats(): Promise<RtcStats>;
  addTrack(track: RtcTrack, stream: TStream): unknown;
  addTransceiver(kind: 'audio' | 'video', init: { direction: 'recvonly' }): unknown;
  getSenders(): RtcSender[];
  getReceivers(): RtcReceiver[];
  createOffer(options: { iceRestart: boolean }): Promise<{ sdp?: string }>;
  createAnswer(): Promise<{ sdp?: string }>;
  setLocalDescription(description: RtcDescription): Promise<unknown>;
  setRemoteDescription(description: RtcDescription): Promise<unknown>;
  addIceCandidate(candidate: CallIceCandidate): Promise<unknown>;
  addEventListener(type: string, listener: (event: RtcEvent<TStream>) => void): void;
  close(): void;
}

function findSender<TStream>(connection: RtcConnection<TStream>, kind: string): RtcSender | undefined {
  return connection.getSenders().find((sender) => sender.track?.kind === kind);
}

export async function applySendProfile<TStream>(
  connection: RtcConnection<TStream>,
  profile: CallSendProfile,
  keepResolution: boolean,
): Promise<void> {
  const update = async (kind: 'audio' | 'video') => {
    const sender = findSender(connection, kind);
    const parameters = sender?.getParameters();
    const encoding = parameters?.encodings?.[0];
    if (!sender || !parameters || !encoding) return;
    if (kind === 'audio') {
      encoding.maxBitrate = profile.audioBitrate;
    } else {
      encoding.maxBitrate = profile.videoBitrate;
      encoding.maxFramerate = profile.videoFramerate;
      encoding.scaleResolutionDownBy = profile.videoScale;
      parameters.degradationPreference = keepResolution ? 'maintain-resolution' : 'maintain-framerate';
    }
    await sender.setParameters(parameters);
  };
  // A rejected limit is not a call failure: the browser then keeps its own bandwidth estimate.
  await Promise.allSettled([update('audio'), update('video')]);
}

export async function replaceVideoTrack<TStream>(
  connection: RtcConnection<TStream>,
  track: RtcTrack,
): Promise<void> {
  await findSender(connection, 'video')?.replaceTrack(track);
}

function readAudioLevel(stats: RtcStats, type: string): number {
  let level = 0;
  stats.forEach((row) => {
    const { type: rowType, audioLevel } = row as { type?: string; audioLevel?: number };
    if (rowType === type && typeof audioLevel === 'number') level = Math.max(level, audioLevel);
  });
  return level;
}

export async function getRemoteAudioLevel<TStream>(connection: RtcConnection<TStream>): Promise<number> {
  const receiver = connection.getReceivers().find(({ track }) => track?.kind === 'audio');
  return receiver ? readAudioLevel(await receiver.getStats(), 'inbound-rtp') : 0;
}

export async function getLocalAudioLevel<TStream>(connection: RtcConnection<TStream>): Promise<number> {
  const sender = findSender(connection, 'audio');
  return sender ? readAudioLevel(await sender.getStats(), 'media-source') : 0;
}

export interface ConnectionQuality {
  relayed: boolean;
  rttMs: number | null;
  packetsLost: number;
  packetsReceived: number;
}

interface StatsRow {
  id?: string;
  type?: string;
  state?: string;
  nominated?: boolean;
  selectedCandidatePairId?: string;
  localCandidateId?: string;
  remoteCandidateId?: string;
  candidateType?: string;
  currentRoundTripTime?: number;
  packetsLost?: number;
  packetsReceived?: number;
}

/** Reads the route in use. Returns null until the connection has chosen one. */
export async function getConnectionQuality<TStream>(
  connection: RtcConnection<TStream>,
): Promise<ConnectionQuality | null> {
  const rows: StatsRow[] = [];
  (await connection.getStats()).forEach((row) => rows.push(row as StatsRow));
  const find = (id?: string) => (id ? rows.find((row) => row.id === id) : undefined);
  const pair =
    find(rows.find(({ type }) => type === 'transport')?.selectedCandidatePairId) ??
    rows.find(({ type, state, nominated }) => type === 'candidate-pair' && state === 'succeeded' && nominated);
  if (!pair) return null;
  const inbound = rows.filter(({ type }) => type === 'inbound-rtp');
  const sum = (key: 'packetsLost' | 'packetsReceived') =>
    inbound.reduce((total, row) => total + Math.max(0, row[key] ?? 0), 0);
  return {
    relayed: [pair.localCandidateId, pair.remoteCandidateId].some((id) => find(id)?.candidateType === 'relay'),
    rttMs: typeof pair.currentRoundTripTime === 'number' ? Math.round(pair.currentRoundTripTime * 1000) : null,
    packetsLost: sum('packetsLost'),
    packetsReceived: sum('packetsReceived'),
  };
}
