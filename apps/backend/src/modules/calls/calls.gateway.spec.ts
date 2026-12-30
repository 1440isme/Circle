import { BadRequestException, NotFoundException } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { CallType } from '@circle/types';
import { CallsGateway, RECONNECT_GRACE_MS, STALE_PARTICIPANT_MS } from './calls.gateway';
import { CallsService } from './calls.service';

interface Sent {
  rooms: string[];
  except: string[];
  event: string;
  payload: unknown;
}

describe('CallsGateway', () => {
  let gateway: CallsGateway;
  let sent: Sent[];
  let sockets: any[];

  const service = {
    initiateCall: jest.fn(),
    joinCall: jest.fn(),
    leaveCall: jest.fn(),
    endCall: jest.fn(),
    getCallMutedUserIds: jest.fn(),
    listActiveParticipants: jest.fn(),
  };

  const send = (rooms: string | string[], except: string[] = []): any => ({
    except: (excluded: string[]) => send(rooms, excluded),
    emit: (event: string, payload: unknown) => sent.push({ rooms: [rooms].flat(), except, event, payload }),
  });
  const eventsNamed = (name: string) => sent.filter(({ event }) => event === name);

  function connect(id: string, userId?: string) {
    const client: any = {
      id,
      data: userId ? { userId, displayName: userId } : {},
      rooms: new Set<string>(),
      join: jest.fn(async (room: string) => void client.rooms.add(room)),
      leave: jest.fn(async (room: string) => void client.rooms.delete(room)),
      emit: jest.fn(),
      to: (rooms: string | string[]) => send(rooms, [id]),
    };
    sockets.push(client);
    gateway.handleConnection(client);
    return client;
  }

  function disconnect(client: any) {
    sockets = sockets.filter((socket) => socket !== client);
    gateway.handleDisconnect(client);
  }

  beforeEach(async () => {
    jest.useFakeTimers();
    jest.resetAllMocks();
    sent = [];
    sockets = [];
    service.getCallMutedUserIds.mockResolvedValue([]);
    service.listActiveParticipants.mockResolvedValue([]);
    service.joinCall.mockResolvedValue({ circleId: 'c1', participant: { id: 'p1' }, participantUserIds: ['u1', 'u2'] });
    service.leaveCall.mockResolvedValue({ circleId: 'c1', isCallEnded: false });
    const module = await Test.createTestingModule({
      providers: [CallsGateway, { provide: CallsService, useValue: service }],
    }).compile();
    gateway = module.get(CallsGateway);
    gateway.server = {
      to: (rooms: string | string[]) => send(rooms),
      in: (room: string) => ({ fetchSockets: async () => sockets.filter((socket) => socket.rooms.has(room)) }),
    } as any;
  });

  afterEach(() => {
    gateway.onModuleDestroy();
    jest.useRealTimers();
  });

  describe('starting a call', () => {
    const session = { id: 'call_1', callType: CallType.AUDIO, startedAt: '2026-12-29T00:00:00.000Z', circle: { name: 'Kteam' } };

    it('rings the Circle except the caller and members who muted calls', async () => {
      service.initiateCall.mockResolvedValue({ callSession: session, isNewCall: true });
      service.getCallMutedUserIds.mockResolvedValue(['u-muted']);
      const client = connect('s1', 'u1');

      expect((await gateway.handleInitiateCall(client, { circleId: 'c1' })).success).toBe(true);
      expect(client.join).toHaveBeenCalledWith('call:call_1');
      expect(eventsNamed('call:incoming')).toEqual([
        expect.objectContaining({ rooms: ['circle:c1'], except: ['user:u-muted', 's1'] }),
      ]);
    });

    it('does not ring again when the call is already running', async () => {
      service.initiateCall.mockResolvedValue({ callSession: session, isNewCall: false });
      await gateway.handleInitiateCall(connect('s1', 'u1'), { circleId: 'c1' });
      expect(sent).toEqual([]);
    });

    it('reports missing data and failures', async () => {
      expect((await gateway.handleInitiateCall(connect('s0'), { circleId: 'c1' })).success).toBe(false);
      service.initiateCall.mockRejectedValue(new Error('boom'));
      await expect(gateway.handleInitiateCall(connect('s1', 'u1'), { circleId: 'c1' })).resolves.toEqual({
        success: false,
        error: 'boom',
      });
    });
  });

  describe('joining a call', () => {
    it('tells the call and the Circle, and returns who is present', async () => {
      const client = connect('s1', 'u1');
      await expect(gateway.handleJoinCall(client, { callSessionId: 'call_1', resume: false })).resolves.toEqual({
        success: true,
        participant: { id: 'p1' },
        participantUserIds: ['u1', 'u2'],
      });
      expect(eventsNamed('call:participant-joined')).toEqual([
        expect.objectContaining({
          rooms: ['call:call_1', 'circle:c1'],
          payload: { callSessionId: 'call_1', participant: { id: 'p1' }, resumed: false },
        }),
      ]);
    });

    it('moves the call to the newest device of the same member', async () => {
      const phone = connect('phone', 'u1');
      const other = connect('other', 'u2');
      await gateway.handleJoinCall(phone, { callSessionId: 'call_1', resume: false });
      await gateway.handleJoinCall(other, { callSessionId: 'call_1', resume: false });
      await gateway.handleJoinCall(connect('laptop', 'u1'), { callSessionId: 'call_1', resume: false });

      expect(phone.emit).toHaveBeenCalledWith('call:replaced', { callSessionId: 'call_1' });
      expect(phone.rooms.has('call:call_1')).toBe(false);
      expect(other.emit).not.toHaveBeenCalled();
    });

    it.each([
      [new BadRequestException({ message: 'full', code: 'CALL_FULL' }), 'CALL_FULL'],
      [new NotFoundException({ message: 'ended', code: 'CALL_ENDED' }), 'CALL_ENDED'],
      [new Error('database'), 'UNKNOWN'],
    ])('returns a code the client can explain (%s)', async (error, code) => {
      service.joinCall.mockRejectedValue(error);
      await expect(gateway.handleJoinCall(connect('s1', 'u1'), { callSessionId: 'call_1' })).resolves.toMatchObject({
        success: false,
        code,
      });
      await expect(gateway.handleJoinCall(connect('s0'), { callSessionId: 'call_1' })).resolves.toMatchObject({
        code: 'UNKNOWN',
      });
    });
  });

  describe('losing the connection', () => {
    it('keeps the place of a member who reconnects in time', async () => {
      const client = connect('s1', 'u1');
      await gateway.handleJoinCall(client, { callSessionId: 'call_1' });
      disconnect(client);
      await jest.advanceTimersByTimeAsync(RECONNECT_GRACE_MS - 1);
      await gateway.handleJoinCall(connect('s2', 'u1'), { callSessionId: 'call_1', resume: true });
      await jest.advanceTimersByTimeAsync(RECONNECT_GRACE_MS);
      expect(service.leaveCall).not.toHaveBeenCalled();
    });

    it('removes the member after the grace period and ends an empty call', async () => {
      service.leaveCall.mockResolvedValue({
        circleId: 'c1',
        isCallEnded: true,
        endedAt: '2026-12-29T00:01:00.000Z',
        summaryMessage: { id: 'm1', channelId: 'ch1' },
      });
      const client = connect('s1', 'u1');
      await gateway.handleJoinCall(client, { callSessionId: 'call_1' });
      disconnect(client);
      expect(service.leaveCall).not.toHaveBeenCalled();
      await jest.advanceTimersByTimeAsync(RECONNECT_GRACE_MS);

      expect(service.leaveCall).toHaveBeenCalledWith('u1', 'call_1');
      expect(eventsNamed('call:participant-left')[0]).toMatchObject({ rooms: ['call:call_1', 'circle:c1'] });
      expect(eventsNamed('call:ended')[0]).toMatchObject({ rooms: ['call:call_1', 'circle:c1'] });
      expect(eventsNamed('chat:message')[0]).toMatchObject({ rooms: ['channel:ch1'] });
    });

    it('survives a failing cleanup and an unauthenticated client', async () => {
      expect(() => disconnect(connect('s0'))).not.toThrow();
      service.leaveCall.mockRejectedValue(new Error('db'));
      const client = connect('s1', 'u1');
      await gateway.handleJoinCall(client, { callSessionId: 'call_1' });
      disconnect(client);
      await expect(jest.advanceTimersByTimeAsync(RECONNECT_GRACE_MS)).resolves.not.toThrow();
    });

    it('frees places left behind by a server restart, but keeps members with a live socket', async () => {
      service.listActiveParticipants.mockResolvedValue([
        { callSessionId: 'call_1', userId: 'ghost' },
        { callSessionId: 'call_1', userId: 'u1' },
      ]);
      await gateway.handleJoinCall(connect('s1', 'u1'), { callSessionId: 'call_1' });
      gateway.onModuleInit();
      await jest.advanceTimersByTimeAsync(STALE_PARTICIPANT_MS);
      expect(service.leaveCall.mock.calls).toEqual([['ghost', 'call_1']]);

      service.listActiveParticipants.mockRejectedValue(new Error('db'));
      await expect(gateway.removeStaleParticipants()).resolves.toBeUndefined();
    });
  });

  describe('relaying between members', () => {
    const signal = { type: 'offer' as const, sdp: 'mock-sdp' };

    it('relays signals only for members inside the call', async () => {
      const client = connect('s1', 'u1');
      expect(gateway.handleWebRtcSignal(client, { callSessionId: 'call_1', targetUserId: 'u2', signal }).success).toBe(false);
      expect(sent).toEqual([]);

      await gateway.handleJoinCall(client, { callSessionId: 'call_1' });
      gateway.handleWebRtcSignal(client, { callSessionId: 'call_1', targetUserId: 'u2', signal });
      gateway.handleWebRtcSignal(client, { callSessionId: 'call_1', signal });
      const payload = { callSessionId: 'call_1', senderUserId: 'u1', signal };
      expect(eventsNamed('webrtc:signal')).toEqual([
        { rooms: ['user:u2'], except: [], event: 'webrtc:signal', payload },
        { rooms: ['call:call_1'], except: ['s1'], event: 'webrtc:signal', payload },
      ]);
      expect(gateway.handleWebRtcSignal(connect('s0'), { callSessionId: '', signal }).success).toBe(false);
    });

    it('relays the media state with the identity of the sender', async () => {
      const state = { callSessionId: 'call_1', audioMuted: true, videoMuted: false, screenSharing: false };
      const client = connect('s1', 'u1');
      expect(gateway.handleMediaState(client, state).success).toBe(false);
      await gateway.handleJoinCall(client, { callSessionId: 'call_1' });
      expect(gateway.handleMediaState(client, { ...state, userId: 'someone-else' } as any).success).toBe(true);
      expect(eventsNamed('call:media-state')[0]?.payload).toEqual({ ...state, userId: 'u1' });
    });
  });

  describe('leaving and ending', () => {
    it('leaves the room and tells the others', async () => {
      const client = connect('s1', 'u1');
      await gateway.handleJoinCall(client, { callSessionId: 'call_1' });
      await expect(gateway.handleLeaveCall(client, { callSessionId: 'call_1' })).resolves.toEqual({
        success: true,
        isCallEnded: false,
      });
      expect(client.leave).toHaveBeenCalledWith('call:call_1');
      expect(eventsNamed('call:participant-left')[0]?.payload).toEqual({ callSessionId: 'call_1', userId: 'u1' });
    });

    it('keeps the device that is in the call when another device of the member gives up', async () => {
      await gateway.handleJoinCall(connect('phone', 'u1'), { callSessionId: 'call_1' });
      await expect(gateway.handleLeaveCall(connect('laptop', 'u1'), { callSessionId: 'call_1' })).resolves.toEqual({
        success: true,
        isCallEnded: false,
      });
      expect(service.leaveCall).not.toHaveBeenCalled();
    });

    it('frees the place of a caller who gives up before joining', async () => {
      await gateway.handleLeaveCall(connect('s1', 'u1'), { callSessionId: 'call_1' });
      expect(service.leaveCall).toHaveBeenCalledWith('u1', 'call_1');
    });

    it('ends the call for everyone', async () => {
      service.endCall.mockResolvedValue({ circleId: 'c1', endedAt: '2026-12-29T00:01:00.000Z' });
      await expect(gateway.handleEndCall(connect('s1', 'u1'), { callSessionId: 'call_1' })).resolves.toEqual({ success: true });
      expect(eventsNamed('call:ended')).toHaveLength(1);
    });

    it('reports missing data and failures', async () => {
      const client = connect('s1', 'u1');
      service.leaveCall.mockRejectedValue(new Error('leave'));
      service.endCall.mockRejectedValue(new Error('end'));
      expect((await gateway.handleLeaveCall(client, { callSessionId: '' })).success).toBe(false);
      expect((await gateway.handleLeaveCall(client, { callSessionId: 'call_1' })).error).toBe('leave');
      expect((await gateway.handleEndCall(client, { callSessionId: '' })).success).toBe(false);
      expect((await gateway.handleEndCall(client, { callSessionId: 'call_1' })).error).toBe('end');
    });

    it('logs the route of a call only for members who are in it', async () => {
      const log = jest.spyOn((gateway as any).logger, 'log').mockImplementation(() => undefined);
      const client = connect('s1', 'u1');
      const report = { callSessionId: 'call_1', peers: 2, relayed: 1, averageRttMs: 40, packetLossPercent: null };
      expect(gateway.handleQualityReport(client, report)).toEqual({ success: false });
      await gateway.handleJoinCall(client, { callSessionId: 'call_1' });
      expect(gateway.handleQualityReport(client, report)).toEqual({ success: true });
      expect(log.mock.calls).toEqual([['Call quality call_1: peers=2 relayed=1 rttMs=40 lossPercent=-']]);
    });

    it('does nothing before the socket server is ready', async () => {
      gateway.server = undefined as any;
      expect(() => gateway.broadcastCallEnded('c1', 'call_1', '2026-12-29T00:00:00.000Z')).not.toThrow();
      await expect(gateway.broadcastIncomingCall('c1', {} as any)).resolves.toBeUndefined();
      await expect(gateway.removeStaleParticipants()).resolves.toBeUndefined();
    });
  });
});
