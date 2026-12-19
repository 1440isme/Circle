import { Test, TestingModule } from '@nestjs/testing';
import { CallsGateway } from './calls.gateway';
import { CallsService } from './calls.service';
import { CallType } from '@circle/types';

describe('CallsGateway', () => {
  let gateway: CallsGateway;

  const mockCallsService = {
    initiateCall: jest.fn(),
    joinCall: jest.fn(),
    leaveCall: jest.fn(),
    endCall: jest.fn(),
  };

  const mockServer = {
    to: jest.fn().mockReturnThis(),
    emit: jest.fn(),
  };

  beforeEach(async () => {
    jest.clearAllMocks();
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        CallsGateway,
        { provide: CallsService, useValue: mockCallsService },
      ],
    }).compile();

    gateway = module.get<CallsGateway>(CallsGateway);
    gateway.server = mockServer as any;
  });

  it('should be defined', () => {
    expect(gateway).toBeDefined();
  });

  describe('handleInitiateCall', () => {
    it('should reject when unauthenticated or circleId missing', async () => {
      const mockSocket: any = { data: {}, join: jest.fn(), to: jest.fn().mockReturnThis() };
      const res = await gateway.handleInitiateCall(mockSocket, { circleId: '' });
      expect(res.success).toBe(false);
    });

    it('should initiate call, join room, and broadcast incoming event', async () => {
      const mockSocket: any = {
        data: { userId: 'user_1', displayName: 'Bình' },
        join: jest.fn(),
        to: jest.fn().mockReturnValue({ emit: jest.fn() }),
      };

      const mockResult: any = {
        callSession: {
          id: 'call_1',
          circleId: 'circle_1',
          callType: CallType.AUDIO,
          startedAt: new Date().toISOString(),
          circle: { name: 'Kteam' },
        },
        iceServers: [],
      };

      mockCallsService.initiateCall.mockResolvedValue(mockResult);

      const res = await gateway.handleInitiateCall(mockSocket, {
        circleId: 'circle_1',
        callType: CallType.AUDIO,
      });

      expect(res.success).toBe(true);
      expect(mockSocket.join).toHaveBeenCalledWith('call:call_1');
      expect(mockSocket.to).toHaveBeenCalledWith('circle:circle_1');
    });
  });

  describe('handleWebRtcSignal', () => {
    it('should relay signal directly to target user if specified', () => {
      const mockSocket: any = {
        data: { userId: 'user_1' },
      };

      const res = gateway.handleWebRtcSignal(mockSocket, {
        callSessionId: 'call_1',
        targetUserId: 'user_2',
        signal: { type: 'offer', sdp: 'mock-sdp' },
      });

      expect(res.success).toBe(true);
      expect(mockServer.to).toHaveBeenCalledWith('user:user_2');
      expect(mockServer.emit).toHaveBeenCalledWith(
        'webrtc:signal',
        expect.objectContaining({
          callSessionId: 'call_1',
          senderUserId: 'user_1',
        }),
      );
    });

    it('should broadcast signal to call room if targetUserId is omitted (Mesh mode)', () => {
      const mockBroadcast = { emit: jest.fn() };
      const mockSocket: any = {
        data: { userId: 'user_1' },
        to: jest.fn().mockReturnValue(mockBroadcast),
      };

      const res = gateway.handleWebRtcSignal(mockSocket, {
        callSessionId: 'call_1',
        signal: { candidate: 'mock-ice' },
      });

      expect(res.success).toBe(true);
      expect(mockSocket.to).toHaveBeenCalledWith('call:call_1');
      expect(mockBroadcast.emit).toHaveBeenCalledWith(
        'webrtc:signal',
        expect.objectContaining({
          callSessionId: 'call_1',
          senderUserId: 'user_1',
        }),
      );
    });
  });

  describe('handleLeaveCall', () => {
    it('should remove socket from room and broadcast participant left', async () => {
      const mockBroadcast = { emit: jest.fn() };
      const mockSocket: any = {
        data: { userId: 'user_1' },
        leave: jest.fn(),
        to: jest.fn().mockReturnValue(mockBroadcast),
      };

      mockCallsService.leaveCall.mockResolvedValue({
        success: true,
        isCallEnded: false,
      });

      const res = await gateway.handleLeaveCall(mockSocket, {
        callSessionId: 'call_1',
      });

      expect(res.success).toBe(true);
      expect(mockSocket.leave).toHaveBeenCalledWith('call:call_1');
      expect(mockSocket.to).toHaveBeenCalledWith('call:call_1');
      expect(mockBroadcast.emit).toHaveBeenCalledWith(
        'call:participant-left',
        expect.objectContaining({ userId: 'user_1' }),
      );
    });
  });

  describe('broadcastCallEnded (H1)', () => {
    it('emits call:ended strictly to call and circle rooms and forwards summary message when present', () => {
      gateway.broadcastCallEnded('circle_1', 'call_1', '2026-12-07T00:00:00.000Z', { id: 'm1', channelId: 'ch1' });

      expect(mockServer.to).toHaveBeenCalledWith('call:call_1');
      expect(mockServer.to).toHaveBeenCalledWith('circle:circle_1');
      expect(mockServer.to).toHaveBeenCalledWith('channel:ch1');
      expect(mockServer.emit).toHaveBeenCalledWith('chat:message', { id: 'm1', channelId: 'ch1' });
    });

    it('is a no-op when server is not initialized', () => {
      gateway.server = undefined as any;
      expect(() => gateway.broadcastCallEnded('c1', 'call1', '2026-12-07T00:00:00.000Z')).not.toThrow();
      expect(() => gateway.broadcastIncomingCall('c1', {} as any)).not.toThrow();
    });
  });

  describe('lifecycle, join, mesh-ready, broadcastIncomingCall, and end', () => {
    it('tracks connection and cleans up active call sessions on disconnect', async () => {
      const mockBroadcast = { emit: jest.fn() };
      const client: any = {
        id: 'sock-1',
        data: { userId: 'u1' },
        join: jest.fn(),
        leave: jest.fn(),
        to: jest.fn().mockReturnValue(mockBroadcast),
      };
      gateway.handleConnection(client);

      mockCallsService.joinCall.mockResolvedValue({ id: 'p1' });
      const joinRes = await gateway.handleJoinCall(client, { callSessionId: 'call_1' });
      expect(joinRes.success).toBe(true);

      mockCallsService.leaveCall.mockResolvedValue({
        isCallEnded: true,
        circleId: 'c1',
        endedAt: '2026-12-11T10:00:00.000Z',
        summaryMessage: null,
      });
      await gateway.handleDisconnect(client);
      expect(mockCallsService.leaveCall).toHaveBeenCalledWith('u1', 'call_1');
      expect(mockBroadcast.emit).toHaveBeenCalledWith('call:participant-left', { callSessionId: 'call_1', userId: 'u1' });
    });

    it('handles disconnect gracefully when unauthenticated or leaveCall throws', async () => {
      const emptyClient: any = { id: 'sock-empty', data: {} };
      gateway.handleConnection(emptyClient);
      await expect(gateway.handleDisconnect(emptyClient)).resolves.toBeUndefined();

      const errClient: any = { id: 'sock-err', data: { userId: 'u1' }, join: jest.fn(), to: jest.fn().mockReturnValue({ emit: jest.fn() }) };
      gateway.handleConnection(errClient);
      mockCallsService.joinCall.mockResolvedValue({ id: 'p2' });
      await gateway.handleJoinCall(errClient, { callSessionId: 'call_err' });
      mockCallsService.leaveCall.mockRejectedValue(new Error('db fail'));
      await expect(gateway.handleDisconnect(errClient)).resolves.toBeUndefined();
    });

    it('broadcasts incoming call with and without excluded socket and excludes muted users', async () => {
      const exceptEmit = { emit: jest.fn() };
      (mockServer as any).except = jest.fn().mockReturnValue(exceptEmit);
      const payload: any = { callSessionId: 'call_1', circleId: 'c1' };

      await gateway.broadcastIncomingCall('c1', payload);
      expect(mockServer.emit).toHaveBeenCalledWith('call:incoming', payload);

      await gateway.broadcastIncomingCall('c1', payload, 'sock-9');
      expect((mockServer as any).except).toHaveBeenCalledWith('sock-9');
      expect(exceptEmit.emit).toHaveBeenCalledWith('call:incoming', payload);

      (mockCallsService as any).getCallMutedUserIds = jest.fn().mockResolvedValue(['u-muted']);
      await gateway.broadcastIncomingCall('c1', payload, 'sock-9');
      expect((mockServer as any).except).toHaveBeenCalledWith(['sock-9', 'user:u-muted']);
      delete (mockCallsService as any).getCallMutedUserIds;
    });

    it('handles error branches in initiate, join, signal, mesh-ready, leave, and end', async () => {
      const client: any = { id: 's1', data: { userId: 'u1' }, join: jest.fn(), leave: jest.fn(), to: jest.fn().mockReturnValue({ emit: jest.fn() }) };

      mockCallsService.initiateCall.mockRejectedValueOnce(new Error('boom'));
      expect((await gateway.handleInitiateCall(client, { circleId: 'c1' })).success).toBe(false);

      expect((await gateway.handleJoinCall({ data: {} } as any, { callSessionId: '' })).success).toBe(false);
      mockCallsService.joinCall.mockRejectedValueOnce(new Error('full'));
      expect((await gateway.handleJoinCall(client, { callSessionId: 'call_1' })).success).toBe(false);

      expect(gateway.handleWebRtcSignal({ data: {} } as any, { callSessionId: '', signal: null }).success).toBe(false);
      expect(gateway.handleMeshReady(client, { callSessionId: '', userId: 'u1' }).success).toBe(false);
      expect(gateway.handleMeshReady(client, { callSessionId: 'call_1', userId: '' }).success).toBe(true);

      expect((await gateway.handleLeaveCall({ data: {} } as any, { callSessionId: '' })).success).toBe(false);
      mockCallsService.leaveCall.mockRejectedValueOnce(new Error('leave fail'));
      expect((await gateway.handleLeaveCall(client, { callSessionId: 'call_1' })).success).toBe(false);

      expect((await gateway.handleEndCall({ data: {} } as any, { callSessionId: '' })).success).toBe(false);
      mockCallsService.endCall.mockResolvedValueOnce({ circleId: 'c1', endedAt: '2026-12-11T10:00:00.000Z' });
      expect((await gateway.handleEndCall(client, { callSessionId: 'call_1' })).success).toBe(true);
      mockCallsService.endCall.mockRejectedValueOnce(new Error('end fail'));
      expect((await gateway.handleEndCall(client, { callSessionId: 'call_1' })).success).toBe(false);
    });
  });
});
