const { test, mock, beforeEach, afterEach } = require('node:test');
const assert = require('node:assert/strict');
const { CallMesh, canCropVideo, getCallGridLayout, getCallSendProfile, getCallStageLayout, formatCallDuration } = require('../dist');

const flush = async () => { for (let i = 0; i < 60; i += 1) await Promise.resolve(); };
const tick = async (ms) => { for (let at = 0; at < ms; at += 1000) { mock.timers.tick(1000); await flush(); } };

/** Connects two fake connections when each one holds the other's current description. */
class FakeConnection {
  static byId = new Map();
  static next = 0;
  constructor() {
    this.id = String(FakeConnection.next += 1);
    FakeConnection.byId.set(this.id, this);
    Object.assign(this, { connectionState: 'new', signalingState: 'stable', remoteDescription: null, senders: [], listeners: {} });
  }
  addTrack(track) {
    const sender = { track, parameters: { encodings: [{}] }, getParameters: () => sender.parameters,
      setParameters: async (value) => { sender.parameters = value; }, replaceTrack: async (next) => { sender.track = next; },
      getStats: async () => new Map([['a', { type: 'media-source', audioLevel: 0 }]]) };
    this.senders.push(sender);
  }
  addTransceiver(kind) { this.recvOnly = kind; }
  getSenders() { return this.senders; }
  async getStats() {
    return new Map([
      ['t', { id: 't', type: 'transport', selectedCandidatePairId: 'p' }],
      ['p', { id: 'p', type: 'candidate-pair', localCandidateId: 'l', remoteCandidateId: 'r', currentRoundTripTime: 0.04 }],
      ['l', { id: 'l', type: 'local-candidate', candidateType: this.relay ? 'relay' : 'host' }],
      ['r', { id: 'r', type: 'remote-candidate', candidateType: 'srflx' }],
      ['i', { id: 'i', type: 'inbound-rtp', packetsLost: 1, packetsReceived: 199 }],
    ]);
  }
  getReceivers() { return [{ track: { kind: 'audio' }, getStats: async () => new Map([['a', { type: 'inbound-rtp', audioLevel: this.level ?? 0 }]]) }]; }
  async createOffer() { return { sdp: this.id }; }
  async createAnswer() { return { sdp: this.id }; }
  async setLocalDescription({ type }) {
    if (type === 'rollback') { assert.equal(this.signalingState, 'have-local-offer'); this.signalingState = 'stable'; return; }
    if (type === 'offer') { assert.equal(this.signalingState, 'stable'); this.signalingState = 'have-local-offer'; return; }
    assert.equal(this.signalingState, 'have-remote-offer'); this.signalingState = 'stable';
  }
  async setRemoteDescription({ type, sdp }) {
    this.remoteDescription = sdp;
    if (type === 'offer') { assert.equal(this.signalingState, 'stable'); this.signalingState = 'have-remote-offer'; return; }
    assert.equal(this.signalingState, 'have-local-offer'); this.signalingState = 'stable';
    const other = FakeConnection.byId.get(sdp);
    if (other?.remoteDescription === this.id && other.connectionState !== 'closed') { this.move('connected'); other.move('connected'); }
  }
  async addIceCandidate() {}
  addEventListener(type, listener) { this.listeners[type] = listener; }
  move(state) {
    this.connectionState = state;
    this.listeners.connectionstatechange?.({});
    if (state === 'connected') this.listeners.track?.({ streams: ['stream-' + this.remoteDescription] });
  }
  close() { this.connectionState = 'closed'; }
}

/** Mirrors the call rooms of the backend gateway. */
class Hub {
  constructor(limit = 12) { this.limit = limit; this.members = new Map(); this.lose = () => false; }
  send(target, event, payload) { this.members.get(target)?.receive(event, payload); }
  others(userId, event, payload) { [...this.members.keys()].filter((id) => id !== userId).forEach((id) => this.send(id, event, payload)); }
  handle(socket, event, payload, ack) {
    const { userId } = socket;
    if (event === 'call:join') {
      if (!this.members.has(userId) && this.members.size >= this.limit) return ack({ success: false, error: 'full', code: 'CALL_FULL' });
      this.members.set(userId, socket);
      this.others(userId, 'call:participant-joined', { ...payload, resumed: payload.resume, participant: { member: { userId } } });
      return ack({ success: true, participantUserIds: [...this.members.keys()] });
    }
    if (event === 'call:leave') { this.members.delete(userId); return this.others(userId, 'call:participant-left', { ...payload, userId }); }
    if (event === 'call:media-state') return this.others(userId, event, { ...payload, userId });
    if (event === 'webrtc:signal' && !this.lose(userId, payload)) this.send(payload.targetUserId, event, { ...payload, senderUserId: userId });
  }
}

class FakeSocket {
  constructor(hub, userId) { Object.assign(this, { hub, userId, connected: true, handlers: [], sent: [], reports: [] }); }
  on(event, listener) { this.handlers.push([event, listener]); }
  off(event, listener) { this.handlers = this.handlers.filter(([e, l]) => e !== event || l !== listener); }
  emit(event, payload, ack) { this.sent.push(event); if (event === 'call:quality') this.reports.push(payload); void Promise.resolve().then(() => this.hub.handle(this, event, payload, ack)); }
  receive(event, payload) { this.handlers.filter(([e]) => e === event).forEach(([, listener]) => listener(payload)); }
}

const on = { audioMuted: false, videoMuted: false, screenSharing: false };
function join(hub, userId, { tracks = [{ kind: 'audio' }, { kind: 'video' }] } = {}) {
  const client = { userId, socket: new FakeSocket(hub, userId), connections: [], snapshot: null, ended: null };
  client.mesh = new CallMesh({
    callSessionId: 'call', userId, socket: client.socket, localStream: 'local', localTracks: tracks, receiveVideo: true,
    createConnection: () => { const c = new FakeConnection(); client.connections.push(c); return c; },
    createStream: () => 'made', onChange: (s) => { client.snapshot = s; }, onEnd: (r) => { client.ended = r; },
  });
  client.mesh.start(on);
  client.states = () => Object.fromEntries(client.snapshot.peers.map((p) => [p.userId, p.status]));
  return client;
}

beforeEach(() => { mock.timers.enable({ apis: ['setInterval', 'setTimeout', 'Date'] }); mock.method(console, 'warn', () => {}); });
afterEach(() => { mock.timers.reset(); mock.restoreAll(); });

test('twelve members reach every other member and the thirteenth is told the call is full', async () => {
  const hub = new Hub();
  const clients = [];
  for (let i = 0; i < 12; i += 1) { clients.push(join(hub, 'u' + String(i).padStart(2, '0'))); await flush(); }
  for (const client of clients) {
    assert.equal(client.snapshot.peers.length, 11);
    assert.ok(client.snapshot.peers.every((p) => p.status === 'connected' && p.stream));
    assert.equal(client.connections[0].senders[1].parameters.encodings[0].maxBitrate, getCallSendProfile(11).videoBitrate);
  }
  const late = join(hub, 'late'); await flush();
  assert.equal(late.ended, 'full');
  assert.ok(!late.socket.sent.includes('call:leave') || !hub.members.has('late'));
});

test('members who join at the same moment still connect', async () => {
  const hub = new Hub();
  const [a, b] = [join(hub, 'a'), join(hub, 'b')];
  await flush();
  await tick(14_000);
  assert.deepEqual([a.states(), b.states()], [{ b: 'connected' }, { a: 'connected' }]);
});

test('a lost offer is repeated instead of leaving the member waiting', async () => {
  const hub = new Hub();
  let dropped = 0;
  hub.lose = (_from, { signal }) => signal.type === 'offer' && (dropped += 1) === 1;
  const [a, b] = [join(hub, 'a'), (await flush(), join(hub, 'b'))];
  await flush();
  assert.equal(a.states().b, 'connecting');
  await tick(14_000);
  assert.deepEqual([a.states(), b.states()], [{ b: 'connected' }, { a: 'connected' }]);
});

test('a late answer to an older offer does not complete a newer one', async () => {
  const hub = new Hub();
  const held = [];
  // The first answer is slow, and nothing gets through after it.
  hub.lose = (from, payload) => {
    if (payload.signal.type === 'answer') held.push({ ...payload, senderUserId: from });
    return held.length > 0;
  };
  const a = join(hub, 'a'); await flush(); const b = join(hub, 'b'); await flush();
  await tick(7_000);
  hub.lose = () => false;
  const [late] = held;
  const target = [a, b].find(({ userId }) => userId === late.targetUserId);
  const connection = target.connections.at(-1);
  assert.equal(connection.signalingState, 'have-local-offer');
  target.socket.receive('webrtc:signal', late); await flush();
  assert.equal(connection.signalingState, 'have-local-offer');
  await tick(14_000);
  assert.deepEqual([a.states(), b.states()], [{ b: 'connected' }, { a: 'connected' }]);
});

test('a connection that failed for good is replaced on both sides', async () => {
  const hub = new Hub();
  const a = join(hub, 'a'); await flush(); const b = join(hub, 'b'); await flush();
  a.connections[0].move('failed'); b.connections[0].move('failed');
  await tick(14_000);
  assert.deepEqual([a.states(), b.states()], [{ b: 'connected' }, { a: 'connected' }]);
  assert.ok(a.connections.length > 1 && b.connections.length > 1);
  assert.equal(a.connections[0].connectionState, 'closed');
});

test('a dropped connection recovers and the call timer keeps its start time', async () => {
  const hub = new Hub();
  const a = join(hub, 'a'); await flush(); const b = join(hub, 'b'); await flush();
  const { connectedAt } = a.snapshot;
  a.connections[0].move('disconnected'); b.connections[0].move('disconnected');
  assert.equal(a.states().b, 'reconnecting');
  await tick(14_000);
  assert.deepEqual([a.states().b, b.states().a, a.snapshot.connectedAt], ['connected', 'connected', connectedAt]);
});

test('an unreachable member does not end the call for the others', async () => {
  const hub = new Hub();
  hub.lose = (from, { targetUserId }) => [from, targetUserId].includes('c');
  const a = join(hub, 'a'); await flush(); join(hub, 'b'); await flush(); join(hub, 'c'); await flush();
  await tick(32_000);
  assert.deepEqual(a.states(), { b: 'connected', c: 'unreachable' });
  assert.equal(a.ended, null);
});

test('a member who reloads gets a new connection, a resumed member keeps theirs', async () => {
  const hub = new Hub();
  const a = join(hub, 'a'); await flush(); const b = join(hub, 'b'); await flush();
  b.socket.receive('disconnect'); b.socket.receive('connect'); await flush();
  assert.equal(a.connections.length, 1);
  const reloaded = join(hub, 'b'); await flush();
  assert.equal(a.connections.length, 2);
  assert.equal(a.connections[0].connectionState, 'closed');
  assert.deepEqual([a.states(), reloaded.states()], [{ b: 'connected' }, { a: 'connected' }]);
});

test('newcomers learn who is muted, and speaking follows the audio level', async () => {
  const hub = new Hub();
  const a = join(hub, 'a'); await flush();
  a.mesh.setMediaState({ videoMuted: true });
  const b = join(hub, 'b'); await flush();
  assert.equal(b.snapshot.peers[0].media.videoMuted, true);
  b.connections[0].level = 0.4; await tick(1000);
  assert.equal(b.snapshot.peers[0].speaking, true);
  a.mesh.setMediaState({ audioMuted: true }); await flush(); await tick(1000);
  assert.equal(b.snapshot.peers[0].speaking, false);
});

test('a member without a camera still asks for video, and leaving closes everything', async () => {
  const hub = new Hub();
  const a = join(hub, 'a', { tracks: [{ kind: 'audio' }] }); await flush(); const b = join(hub, 'b'); await flush();
  assert.equal(a.connections[0].recvOnly, 'video');
  a.mesh.close(); a.mesh.close(); await flush();
  assert.equal(a.socket.sent.filter((e) => e === 'call:leave').length, 1);
  assert.equal(a.socket.handlers.length, 0);
  assert.equal(a.connections[0].connectionState, 'closed');
  assert.deepEqual(b.snapshot.peers, []);
});

const STAGES = [[1280, 640], [844, 390], [390, 844], [360, 560], [288, 180]];

function assertTiled(tiles, count, width, height) {
  const label = `${count} members on ${width}x${height}`;
  assert.equal(tiles.length, count, label);
  for (const [index, tile] of tiles.entries()) {
    assert.ok(tile.width > 0 && tile.height > 0, label);
    assert.ok(tile.x >= -0.01 && tile.y >= -0.01, label);
    assert.ok(tile.x + tile.width <= width + 0.01 && tile.y + tile.height <= height + 0.01, label);
    for (const other of tiles.slice(index + 1)) {
      const isApart =
        tile.x + tile.width <= other.x + 0.01 ||
        other.x + other.width <= tile.x + 0.01 ||
        tile.y + tile.height <= other.y + 0.01 ||
        other.y + other.height <= tile.y + 0.01;
      assert.ok(isApart, `${label}: tiles overlap`);
    }
  }
}

test('total upload stays bounded', () => {
  for (let peers = 1; peers <= 11; peers += 1) {
    const { videoBitrate, audioBitrate } = getCallSendProfile(peers);
    assert.ok(peers * (videoBitrate + audioBitrate) <= 2_000_000, String(peers));
  }
  assert.deepEqual([formatCallDuration(65), formatCallDuration(3661)], ['01:05', '1:01:01']);
});

test('every member count fits the stage and fills an upright phone', () => {
  for (const [width, height] of STAGES) {
    for (let count = 1; count <= 12; count += 1) assertTiled(getCallGridLayout(count, width, height), count, width, height);
  }
  assert.deepEqual(getCallGridLayout(1, 390, 844), [{ x: 0, y: 0, width: 390, height: 844 }]);
  const rows = getCallGridLayout(4, 390, 844).map(({ y }) => y);
  assert.equal(new Set(rows).size, 2, 'four members form two rows of two');
  for (let count = 2; count <= 12; count += 1) {
    const covered = getCallGridLayout(count, 390, 844).reduce((sum, tile) => sum + tile.width * tile.height, 0);
    assert.ok(covered / (390 * 844) > 0.97, `${count} members cover ${covered / (390 * 844)}`);
  }
});

test('a shared screen takes most of the stage and everyone still fits', () => {
  for (const [width, height] of STAGES) {
    for (const count of [3, 12]) {
      const tiles = getCallStageLayout(count, 1, width, height);
      assertTiled(tiles, count, width, height);
      assert.ok((tiles[1].width * tiles[1].height) / (width * height) > 0.7);
    }
  }
  assert.deepEqual(getCallStageLayout(4, -1, 390, 640), getCallGridLayout(4, 390, 640));
});

test('a camera fills its tile unless that would cut off the head', () => {
  const [phone, webcam] = [9 / 16, 16 / 9];
  assert.ok(canCropVideo(phone, 390 / 844) && canCropVideo(webcam, 390 / 844));
  assert.ok(!canCropVideo(phone, 1280 / 720));
});

test('each member reports whether the media goes through the relay', async () => {
  const hub = new Hub();
  const a = join(hub, 'a'); await flush(); join(hub, 'b'); await flush(); join(hub, 'c'); await flush();
  a.connections[1].relay = true;
  await tick(9_000);
  assert.deepEqual(a.socket.reports, []);
  await tick(3_000);
  assert.deepEqual(a.socket.reports, [{ callSessionId: 'call', peers: 2, relayed: 1, averageRttMs: 40, packetLossPercent: 0.5 }]);
  await tick(60_000);
  assert.equal(a.socket.reports.length, 2);
});
