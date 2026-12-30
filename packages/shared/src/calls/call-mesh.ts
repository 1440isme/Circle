import type {
  CallEndedPayload,
  CallJoinRequest,
  CallJoinResponse,
  CallMediaState,
  CallMediaStatePayload,
  CallQualityReport,
  CallParticipantJoinedPayload,
  CallParticipantLeftPayload,
  CallIceCandidate,
  WebRtcSignal,
  WebRtcSignalPayload,
} from '@circle/types';
import { getCallSendProfile } from './quality';
import {
  applySendProfile,
  getConnectionQuality,
  getLocalAudioLevel,
  getRemoteAudioLevel,
  replaceVideoTrack,
  type RtcConnection,
  type RtcTrack,
} from './rtc';

const TICK_MS = 1_000;
/** A connection that is only waiting for ICE usually finishes well within this time. */
const OFFER_RETRY_MS = 6_000;
const UNREACHABLE_AFTER_MS = 30_000;
const UNREACHABLE_RETRY_MS = 15_000;
const JOIN_ATTEMPTS = 5;
const JOIN_TIMEOUT_MS = 5_000;
const SPEAKING_LEVEL = 0.02;
const FIRST_REPORT_MS = 10_000;
const REPORT_EVERY_MS = 60_000;

export type CallPeerStatus = 'connecting' | 'connected' | 'reconnecting' | 'unreachable';
export type CallEndReason = 'ended' | 'full' | 'forbidden' | 'replaced' | 'failed';

export interface CallPeer<TStream> {
  userId: string;
  stream: TStream | null;
  status: CallPeerStatus;
  media: CallMediaState;
  speaking: boolean;
}

export interface CallMeshSnapshot<TStream> {
  status: 'joining' | 'joined' | 'offline';
  peers: CallPeer<TStream>[];
  localSpeaking: boolean;
  /** Time of the first media connection. The call timer starts here and survives reconnects. */
  connectedAt: number | null;
}

interface CallSocketEvents {
  connect: () => void;
  disconnect: () => void;
  'webrtc:signal': (payload: WebRtcSignalPayload) => void;
  'call:participant-joined': (payload: CallParticipantJoinedPayload) => void;
  'call:participant-left': (payload: CallParticipantLeftPayload) => void;
  'call:media-state': (payload: CallMediaStatePayload) => void;
  'call:ended': (payload: CallEndedPayload) => void;
  'call:replaced': (payload: { callSessionId: string }) => void;
}

/** Payloads are typed by CallSocketEvents. The socket library itself passes them through untyped. */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type CallSocketListener = (...args: any[]) => void;

export interface CallSocket {
  readonly connected: boolean;
  on(event: string, listener: CallSocketListener): unknown;
  off(event: string, listener: CallSocketListener): unknown;
  emit(event: string, ...args: unknown[]): unknown;
}

export interface CallMeshOptions<TStream> {
  callSessionId: string;
  userId: string;
  socket: CallSocket;
  localStream: TStream;
  localTracks: RtcTrack[];
  /** Video calls ask peers for video even when this device has no camera to send. */
  receiveVideo: boolean;
  createConnection: () => RtcConnection<TStream>;
  createStream: (track: RtcTrack) => TStream;
  onChange: (snapshot: CallMeshSnapshot<TStream>) => void;
  onEnd: (reason: CallEndReason) => void;
}

type CallDescription = Extract<WebRtcSignal, { sdp: string }>;

interface PeerEntry<TStream> extends CallPeer<TStream> {
  connection: RtcConnection<TStream>;
  connectionId: string;
  /** The connection on the other side that ours belongs to. Unknown until its first description. */
  remoteConnectionId: string | undefined;
  /** Our latest offer. Only its own answer may complete it. */
  offerId: string | undefined;
  /** Candidates that arrived before the description of their connection. */
  pendingCandidates: Array<{ candidate: CallIceCandidate; connectionId: string | undefined }>;
  /** The member joined before the server accepted us, so our offer has to wait. */
  offerAfterJoin: boolean;
  /** Serializes description changes, so an offer and an answer never interleave. */
  queue: Promise<void>;
  downSince: number;
  hasConnected: boolean;
  lastOfferAt: number;
  closed: boolean;
}

function createId(): string {
  return Math.random().toString(36).slice(2);
}

const JOIN_ERRORS: Record<string, CallEndReason> = {
  CALL_FULL: 'full',
  CALL_ENDED: 'ended',
  FORBIDDEN: 'forbidden',
};

/**
 * One member's side of a mesh call: joining, signaling, recovery, send quality and speaking state.
 * Web and mobile share this class. They supply media capture and rendering only.
 */
export class CallMesh<TStream> {
  private readonly peers = new Map<string, PeerEntry<TStream>>();
  private readonly listeners: Array<[string, CallSocketListener]> = [];
  private media: CallMediaState = { audioMuted: false, videoMuted: false, screenSharing: false };
  private videoTrack: RtcTrack | null = null;
  private status: CallMeshSnapshot<TStream>['status'] = 'joining';
  private localSpeaking = false;
  private connectedAt: number | null = null;
  private hasJoined = false;
  private closed = false;
  private readingLevels = false;
  private joinGeneration = 0;
  private nextReportAt = Infinity;
  private timer: ReturnType<typeof setInterval> | undefined;

  constructor(private readonly options: CallMeshOptions<TStream>) {}

  start(media: CallMediaState): void {
    this.media = media;
    this.listen('connect', () => void this.join());
    this.listen('disconnect', () => {
      this.status = 'offline';
      this.notify();
    });
    this.listen('webrtc:signal', (payload) => this.onSignal(payload));
    this.listen('call:participant-joined', (payload) => this.onParticipantJoined(payload));
    this.listen('call:participant-left', (payload) => {
      if (this.isThisCall(payload)) this.dropPeer(payload.userId);
    });
    this.listen('call:media-state', (payload) => {
      if (!this.isThisCall(payload) || payload.userId === this.options.userId) return;
      // The answer to our own join can arrive before the join acknowledgement.
      const peer = this.getOrCreatePeer(payload.userId);
      const { audioMuted, videoMuted, screenSharing } = payload;
      peer.media = { audioMuted, videoMuted, screenSharing };
      this.notify();
    });
    this.listen('call:ended', (payload) => {
      if (this.isThisCall(payload)) this.end('ended');
    });
    this.listen('call:replaced', (payload) => {
      if (this.isThisCall(payload)) this.end('replaced');
    });
    this.timer = setInterval(() => this.tick(), TICK_MS);
    if (this.options.socket.connected) void this.join();
  }

  setMediaState(change: Partial<CallMediaState>): void {
    const wasSharing = this.media.screenSharing;
    this.media = { ...this.media, ...change };
    this.sendMediaState();
    if (this.media.screenSharing !== wasSharing) this.updateSendProfiles();
  }

  async setVideoTrack(track: RtcTrack): Promise<void> {
    this.videoTrack = track;
    await Promise.allSettled([...this.peers.values()].map(({ connection }) => replaceVideoTrack(connection, track)));
  }

  /** Leaves the call and releases every connection. Safe to call more than once. */
  close(): void {
    if (this.closed) return;
    this.options.socket.emit('call:leave', { callSessionId: this.options.callSessionId });
    this.dispose();
  }

  private end(reason: CallEndReason): void {
    if (this.closed) return;
    this.dispose();
    this.options.onEnd(reason);
  }

  private dispose(): void {
    this.closed = true;
    if (this.timer) clearInterval(this.timer);
    this.listeners.forEach(([event, listener]) => this.options.socket.off(event, listener));
    this.listeners.length = 0;
    this.peers.forEach((peer) => this.closePeer(peer));
    this.peers.clear();
  }

  private listen<K extends keyof CallSocketEvents>(event: K, listener: CallSocketEvents[K]): void {
    this.options.socket.on(event, listener);
    this.listeners.push([event, listener]);
  }

  private isThisCall(payload: { callSessionId: string }): boolean {
    return !this.closed && payload.callSessionId === this.options.callSessionId;
  }

  private notify(): void {
    if (this.closed) return;
    this.options.onChange({
      status: this.status,
      localSpeaking: this.localSpeaking,
      connectedAt: this.connectedAt,
      peers: [...this.peers.values()].map(({ userId, stream, status, media, speaking }) => ({
        userId,
        stream,
        status,
        media,
        speaking,
      })),
    });
  }

  private requestJoin(): Promise<CallJoinResponse> {
    return new Promise((resolve) => {
      const timeout = setTimeout(
        () => resolve({ success: false, error: 'timeout', code: 'UNKNOWN' }),
        JOIN_TIMEOUT_MS,
      );
      const request: CallJoinRequest = { callSessionId: this.options.callSessionId, resume: this.hasJoined };
      this.options.socket.emit('call:join', request, (response: CallJoinResponse) => {
        clearTimeout(timeout);
        resolve(response);
      });
    });
  }

  private async join(): Promise<void> {
    const generation = ++this.joinGeneration;
    const isCurrent = () => !this.closed && generation === this.joinGeneration;
    for (let attempt = 0; attempt < JOIN_ATTEMPTS; attempt += 1) {
      const response = await this.requestJoin();
      if (!isCurrent()) return;
      if (response.success) {
        this.onJoined(response.participantUserIds ?? []);
        return;
      }
      const reason = JOIN_ERRORS[response.code];
      if (reason) {
        this.end(reason);
        return;
      }
      // The server finishes authenticating the socket shortly after it connects.
      await new Promise((resolve) => setTimeout(resolve, 200 * 2 ** attempt));
      // After a disconnect the next connect event starts a new join.
      if (!isCurrent() || !this.options.socket.connected) return;
    }
    this.end('failed');
  }

  private onJoined(participantUserIds: string[]): void {
    this.hasJoined = true;
    this.status = 'joined';
    const present = new Set(participantUserIds);
    if (present.size > 0) {
      [...this.peers.keys()].filter((userId) => !present.has(userId)).forEach((userId) => this.dropPeer(userId));
    }
    present.forEach((userId) => {
      if (userId !== this.options.userId) this.getOrCreatePeer(userId);
    });
    this.sendMediaState();
    this.peers.forEach((peer) => {
      if (!peer.offerAfterJoin) return;
      peer.offerAfterJoin = false;
      void this.negotiate(peer, false);
    });
    this.notify();
  }

  private onParticipantJoined(payload: CallParticipantJoinedPayload): void {
    const userId = payload.participant?.member?.userId;
    if (!this.isThisCall(payload) || !userId || userId === this.options.userId) return;
    // A fresh client cannot continue the encryption session of its earlier connection.
    // A connection that is still being set up may already belong to the fresh client, so that one stays.
    if (payload.resumed === false && this.peers.get(userId)?.status !== 'connecting') this.dropPeer(userId);
    const peer = this.getOrCreatePeer(userId);
    if (this.status !== 'joined') {
      peer.offerAfterJoin = true;
      return;
    }
    this.sendMediaState();
    if (peer.status !== 'connected') void this.negotiate(peer, peer.status !== 'connecting');
  }

  private onSignal({ callSessionId, senderUserId, signal }: WebRtcSignalPayload): void {
    if (!signal || !senderUserId || senderUserId === this.options.userId || !this.isThisCall({ callSessionId })) return;
    if ('candidate' in signal) {
      const peer = this.peers.get(senderUserId);
      if (peer) void this.enqueue(peer, () => this.addCandidate(peer, signal.candidate, signal.connectionId));
      return;
    }
    const peer = signal.type === 'offer' ? this.getOrCreatePeer(senderUserId) : this.peers.get(senderUserId);
    if (!peer) return;
    void this.enqueue(peer, () => (signal.type === 'offer' ? this.acceptOffer(peer, signal) : this.acceptAnswer(peer, signal)));
  }

  private async addCandidate(
    peer: PeerEntry<TStream>,
    candidate: CallIceCandidate,
    connectionId: string | undefined,
  ): Promise<void> {
    if (!peer.connection.remoteDescription) peer.pendingCandidates.push({ candidate, connectionId });
    else if (connectionId === peer.remoteConnectionId) await peer.connection.addIceCandidate(candidate);
  }

  private async acceptOffer(peer: PeerEntry<TStream>, { sdp, offerId, connectionId }: CallDescription): Promise<void> {
    // Both sides offered at once: the member with the higher id keeps its own offer.
    if (peer.connection.signalingState !== 'stable' && this.leads(peer)) return;
    if (this.isOtherConnection(peer, connectionId)) this.startOver(peer);
    const { connection } = peer;
    if (connection.signalingState !== 'stable') await connection.setLocalDescription({ type: 'rollback', sdp: '' });
    await this.setRemoteDescription(peer, 'offer', sdp, connectionId);
    const answer = await connection.createAnswer();
    await connection.setLocalDescription({ type: 'answer', sdp: answer.sdp ?? '' });
    this.sendSignal(peer, { type: 'answer', sdp: answer.sdp ?? '', offerId });
  }

  private async acceptAnswer(peer: PeerEntry<TStream>, { sdp, offerId, connectionId }: CallDescription): Promise<void> {
    if (peer.connection.signalingState !== 'have-local-offer') return;
    // Members on an earlier app version send no ids.
    if (offerId !== undefined && offerId !== peer.offerId) return;
    if (this.isOtherConnection(peer, connectionId)) {
      this.startOver(peer);
      await this.sendOffer(peer, false);
      return;
    }
    await this.setRemoteDescription(peer, 'answer', sdp, connectionId);
  }

  private async setRemoteDescription(
    peer: PeerEntry<TStream>,
    type: 'offer' | 'answer',
    sdp: string,
    connectionId: string | undefined,
  ): Promise<void> {
    await peer.connection.setRemoteDescription({ type, sdp });
    peer.remoteConnectionId = connectionId;
    const candidates = peer.pendingCandidates.splice(0).filter((pending) => pending.connectionId === connectionId);
    await Promise.allSettled(candidates.map(({ candidate }) => peer.connection.addIceCandidate(candidate)));
  }

  /** Two connections share one encryption session, so ours cannot continue with a different one. */
  private isOtherConnection(peer: PeerEntry<TStream>, connectionId: string | undefined): boolean {
    return peer.connection.remoteDescription !== null && peer.remoteConnectionId !== connectionId;
  }

  /** Replaces our connection. The other side notices the new id and replaces its own. */
  private startOver(peer: PeerEntry<TStream>): void {
    peer.connection.close();
    this.openConnection(peer);
    peer.stream = null;
    peer.speaking = false;
    if (peer.status === 'connected') {
      peer.status = 'reconnecting';
      peer.downSince = Date.now();
    }
    this.notify();
  }

  private negotiate(peer: PeerEntry<TStream>, iceRestart: boolean): Promise<void> {
    peer.lastOfferAt = Date.now();
    return this.enqueue(peer, () => this.sendOffer(peer, iceRestart));
  }

  private async sendOffer(peer: PeerEntry<TStream>, iceRestart: boolean): Promise<void> {
    const { connection } = peer;
    if (connection.signalingState === 'have-local-offer') {
      // The earlier offer or its answer was lost while a socket was down.
      await connection.setLocalDescription({ type: 'rollback', sdp: '' });
    }
    if (connection.signalingState !== 'stable') return;
    if (this.options.receiveVideo && !this.sendsVideo() && !connection.getReceivers().some(({ track }) => track?.kind === 'video')) {
      connection.addTransceiver('video', { direction: 'recvonly' });
    }
    const offer = await connection.createOffer({ iceRestart });
    await connection.setLocalDescription({ type: 'offer', sdp: offer.sdp ?? '' });
    peer.offerId = createId();
    this.sendSignal(peer, { type: 'offer', sdp: offer.sdp ?? '', offerId: peer.offerId });
  }

  /** ICE can be restarted on a connection that worked before. One that never worked is replaced. */
  private recover(peer: PeerEntry<TStream>): void {
    peer.lastOfferAt = Date.now();
    void this.enqueue(peer, async () => {
      if (peer.status === 'connected') return;
      const { connectionState } = peer.connection;
      const canRestart = peer.hasConnected && connectionState !== 'failed';
      if (!canRestart && peer.remoteConnectionId !== undefined) this.startOver(peer);
      await this.sendOffer(peer, canRestart);
    });
  }

  private enqueue(peer: PeerEntry<TStream>, task: () => Promise<void>): Promise<void> {
    peer.queue = peer.queue.then(async () => {
      if (peer.closed) return;
      try {
        await task();
      } catch (error) {
        // The recovery tick makes a new offer, so one failed step does not end the call.
        if (!peer.closed) console.warn('[Call] Signaling step failed:', error);
      }
    });
    return peer.queue;
  }

  private sendsVideo(): boolean {
    return this.options.localTracks.some(({ kind }) => kind === 'video');
  }

  private leads(peer: PeerEntry<TStream>): boolean {
    return this.options.userId > peer.userId;
  }

  private getOrCreatePeer(userId: string): PeerEntry<TStream> {
    const existing = this.peers.get(userId);
    if (existing) return existing;
    const peer: PeerEntry<TStream> = {
      userId,
      ...this.createLink(),
      stream: null,
      status: 'connecting',
      media: { audioMuted: false, videoMuted: false, screenSharing: false },
      speaking: false,
      pendingCandidates: [],
      offerAfterJoin: false,
      queue: Promise.resolve(),
      downSince: Date.now(),
      lastOfferAt: Date.now(),
      hasConnected: false,
      closed: false,
    };
    this.peers.set(userId, peer);
    this.attach(peer);
    this.updateSendProfiles();
    this.notify();
    return peer;
  }

  private createLink(): Pick<PeerEntry<TStream>, 'connection' | 'connectionId' | 'remoteConnectionId' | 'offerId'> {
    return {
      connection: this.options.createConnection(),
      connectionId: createId(),
      remoteConnectionId: undefined,
      offerId: undefined,
    };
  }

  private openConnection(peer: PeerEntry<TStream>): void {
    Object.assign(peer, this.createLink(), { hasConnected: false });
    this.attach(peer);
  }

  private attach(peer: PeerEntry<TStream>): void {
    const { createStream, localStream, localTracks } = this.options;
    const { connection } = peer;
    const isCurrent = () => !peer.closed && peer.connection === connection;
    localTracks.forEach((track) => {
      connection.addTrack(track.kind === 'video' && this.videoTrack ? this.videoTrack : track, localStream);
    });
    connection.addEventListener('icecandidate', ({ candidate }) => {
      if (candidate && isCurrent()) this.sendSignal(peer, { candidate: candidate.toJSON() });
    });
    connection.addEventListener('track', ({ streams, track }) => {
      const stream = streams?.[0] ?? (track ? createStream(track) : null);
      if (!stream || !isCurrent()) return;
      peer.stream = stream;
      this.notify();
    });
    connection.addEventListener('connectionstatechange', () => {
      if (isCurrent()) this.onConnectionState(peer);
    });
  }

  private onConnectionState(peer: PeerEntry<TStream>): void {
    const { connectionState } = peer.connection;
    if (connectionState === 'connected') {
      peer.status = 'connected';
      peer.hasConnected = true;
      this.connectedAt ??= Date.now();
      if (this.nextReportAt === Infinity) this.nextReportAt = Date.now() + FIRST_REPORT_MS;
      this.updateSendProfiles();
    } else if ((connectionState === 'disconnected' || connectionState === 'failed') && peer.status === 'connected') {
      peer.status = 'reconnecting';
      peer.speaking = false;
      peer.downSince = Date.now();
    } else {
      return;
    }
    this.notify();
  }

  private dropPeer(userId: string): void {
    const peer = this.peers.get(userId);
    if (!peer) return;
    this.peers.delete(userId);
    this.closePeer(peer);
    this.updateSendProfiles();
    this.notify();
  }

  private closePeer(peer: PeerEntry<TStream>): void {
    peer.closed = true;
    peer.connection.close();
  }

  private sendSignal(peer: PeerEntry<TStream>, signal: WebRtcSignal): void {
    const { socket, callSessionId } = this.options;
    if (socket.connected) {
      socket.emit('webrtc:signal', {
        callSessionId,
        targetUserId: peer.userId,
        signal: { ...signal, connectionId: peer.connectionId },
      });
    }
  }

  private sendMediaState(): void {
    const { socket, callSessionId } = this.options;
    if (!this.closed && this.hasJoined && socket.connected) {
      socket.emit('call:media-state', { callSessionId, ...this.media });
    }
  }

  private updateSendProfiles(): void {
    const profile = getCallSendProfile(this.peers.size, this.media.screenSharing);
    this.peers.forEach((peer) => {
      if (peer.status === 'connected') void applySendProfile(peer.connection, profile, this.media.screenSharing);
    });
  }

  private tick(): void {
    void this.readSpeaking();
    const now = Date.now();
    if (now >= this.nextReportAt) {
      this.nextReportAt = now + REPORT_EVERY_MS;
      void this.reportQuality();
    }
    this.peers.forEach((peer) => {
      if (peer.status === 'connected') return;
      const downFor = now - peer.downSince;
      if (downFor >= UNREACHABLE_AFTER_MS && peer.status !== 'unreachable') {
        peer.status = 'unreachable';
        this.notify();
      }
      if (this.status !== 'joined') return;
      // One side recovers first. The other takes over when the first does not see the outage.
      const patience = this.leads(peer) ? OFFER_RETRY_MS / 2 : OFFER_RETRY_MS;
      const retryAfter = peer.status === 'unreachable' ? UNREACHABLE_RETRY_MS : OFFER_RETRY_MS;
      if (downFor >= patience && now - peer.lastOfferAt >= retryAfter) this.recover(peer);
    });
  }

  /** Tells the server how this call travels: directly or through the relay, with which delay and loss. */
  private async reportQuality(): Promise<void> {
    const connected = [...this.peers.values()].filter(({ status }) => status === 'connected');
    const results = await Promise.all(connected.map(({ connection }) => getConnectionQuality(connection).catch(() => null)));
    const routes = results.filter((route) => route !== null);
    const { socket, callSessionId } = this.options;
    if (this.closed || !socket.connected || routes.length === 0) return;
    const delays = routes.map(({ rttMs }) => rttMs).filter((rtt) => rtt !== null);
    const lost = routes.reduce((total, { packetsLost }) => total + packetsLost, 0);
    const expected = routes.reduce((total, { packetsReceived }) => total + packetsReceived, lost);
    const report: CallQualityReport = {
      callSessionId,
      peers: routes.length,
      relayed: routes.filter(({ relayed }) => relayed).length,
      averageRttMs: delays.length ? Math.round(delays.reduce((a, b) => a + b, 0) / delays.length) : null,
      packetLossPercent: expected ? Math.round((lost / expected) * 1000) / 10 : null,
    };
    socket.emit('call:quality', report);
  }

  private async readSpeaking(): Promise<void> {
    const connected = [...this.peers.values()].filter(({ status }) => status === 'connected');
    if (this.readingLevels || connected.length === 0) return;
    this.readingLevels = true;
    try {
      const [local, ...remote] = await Promise.all([
        this.media.audioMuted ? 0 : getLocalAudioLevel(connected[0]!.connection).catch(() => 0),
        ...connected.map(({ connection }) => getRemoteAudioLevel(connection).catch(() => 0)),
      ]);
      const localSpeaking = local >= SPEAKING_LEVEL;
      let changed = localSpeaking !== this.localSpeaking;
      this.localSpeaking = localSpeaking;
      connected.forEach((peer, index) => {
        const speaking = !peer.media.audioMuted && (remote[index] ?? 0) >= SPEAKING_LEVEL;
        changed ||= speaking !== peer.speaking;
        peer.speaking = speaking;
      });
      if (changed) this.notify();
    } finally {
      this.readingLevels = false;
    }
  }
}
