import { CallType } from '@circle/types';
import { CallsController } from './calls.controller';

describe(CallsController.name, () => {
  let controller: CallsController;
  let callsService: any;
  let callsGateway: any;

  const user = {
    id: 'u1',
    email: 'alice@circle.local',
    profile: { displayName: 'Alice', avatarUrl: 'https://cdn.example/a.png' },
  } as any;

  beforeEach(() => {
    callsService = {
      getIceServers: jest.fn().mockReturnValue({ iceServers: [{ urls: 'stun:stun.l.google.com:19302' }] }),
      initiateCall: jest.fn(),
      getActiveCall: jest.fn().mockResolvedValue({ active: null }),
      getCallHistory: jest.fn().mockResolvedValue([]),
      joinCall: jest.fn().mockResolvedValue({ joined: true }),
      leaveCall: jest.fn(),
      endCall: jest.fn(),
    };
    callsGateway = {
      broadcastIncomingCall: jest.fn(),
      broadcastCallEnded: jest.fn(),
    };
    controller = new CallsController(callsService, callsGateway);
  });

  it('returns ICE servers', () => {
    expect(controller.getIceServers()).toEqual({
      iceServers: [{ urls: 'stun:stun.l.google.com:19302' }],
    });
  });

  it('initiates a call with default AUDIO type and broadcasts incoming call using participant profile', async () => {
    callsService.initiateCall.mockResolvedValue({
      callSession: {
        id: 'call-1',
        callType: CallType.AUDIO,
        startedAt: '2026-12-11T10:00:00.000Z',
        circle: { name: 'Family' },
        participants: [
          {
            member: {
              userId: 'u1',
              user: { profile: { displayName: 'Alice P', avatarUrl: 'https://cdn.example/p.png' } },
            },
          },
        ],
      },
    });

    const res = await controller.initiateCall(user, 'c1');
    expect(callsService.initiateCall).toHaveBeenCalledWith('u1', 'c1', CallType.AUDIO);
    expect(callsGateway.broadcastIncomingCall).toHaveBeenCalledWith('c1', {
      callSessionId: 'call-1',
      circleId: 'c1',
      circleName: 'Family',
      callType: CallType.AUDIO,
      caller: {
        userId: 'u1',
        displayName: 'Alice P',
        avatarUrl: 'https://cdn.example/p.png',
      },
      startedAt: '2026-12-11T10:00:00.000Z',
    });
    expect(res.callSession.id).toBe('call-1');
  });

  it('initiates a VIDEO call and falls back to email prefix / defaults when profile and circle name are absent', async () => {
    callsService.initiateCall.mockResolvedValue({
      callSession: {
        id: 'call-2',
        callType: CallType.VIDEO,
        startedAt: '2026-12-11T10:00:00.000Z',
        participants: [],
      },
    });

    await controller.initiateCall({ id: 'u2', email: 'bob@circle.local' } as any, 'c2', CallType.VIDEO);
    expect(callsService.initiateCall).toHaveBeenCalledWith('u2', 'c2', CallType.VIDEO);
    expect(callsGateway.broadcastIncomingCall).toHaveBeenCalledWith('c2', expect.objectContaining({
      circleName: 'Vòng tròn',
      caller: { userId: 'u2', displayName: 'bob', avatarUrl: null },
    }));

    await controller.initiateCall({ id: 'u3' } as any, 'c2', CallType.VIDEO);
    expect(callsGateway.broadcastIncomingCall).toHaveBeenLastCalledWith('c2', expect.objectContaining({
      caller: { userId: 'u3', displayName: 'Thành viên', avatarUrl: null },
    }));
  });

  it('delegates getActiveCall, getCallHistory (with/without limit), and joinCall', async () => {
    await controller.getActiveCall(user, 'c1');
    expect(callsService.getActiveCall).toHaveBeenCalledWith('u1', 'c1');

    await controller.getCallHistory(user, 'c1');
    expect(callsService.getCallHistory).toHaveBeenCalledWith('u1', 'c1', 20);

    await controller.getCallHistory(user, 'c1', '50');
    expect(callsService.getCallHistory).toHaveBeenCalledWith('u1', 'c1', 50);

    await controller.joinCall(user, 'call-1');
    expect(callsService.joinCall).toHaveBeenCalledWith('u1', 'call-1');
  });

  it('leaves a call and broadcasts ended only when isCallEnded is true', async () => {
    callsService.leaveCall.mockResolvedValueOnce({ isCallEnded: false, circleId: 'c1' });
    await controller.leaveCall(user, 'call-1');
    expect(callsGateway.broadcastCallEnded).not.toHaveBeenCalled();

    callsService.leaveCall.mockResolvedValueOnce({
      isCallEnded: true,
      circleId: 'c1',
      endedAt: '2026-12-11T11:00:00.000Z',
      summaryMessage: { id: 'm1' },
    });
    await controller.leaveCall(user, 'call-1');
    expect(callsGateway.broadcastCallEnded).toHaveBeenCalledWith('c1', 'call-1', '2026-12-11T11:00:00.000Z', { id: 'm1' });

    callsService.leaveCall.mockResolvedValueOnce({ isCallEnded: true, circleId: 'c1' });
    await controller.leaveCall(user, 'call-2');
    expect(callsGateway.broadcastCallEnded).toHaveBeenLastCalledWith('c1', 'call-2', expect.any(String), undefined);
  });

  it('ends a call and broadcasts call ended', async () => {
    callsService.endCall.mockResolvedValue({
      circleId: 'c1',
      endedAt: '2026-12-11T12:00:00.000Z',
      summaryMessage: { id: 'm2' },
    });
    const res = await controller.endCall(user, 'call-1');
    expect(callsGateway.broadcastCallEnded).toHaveBeenCalledWith('c1', 'call-1', '2026-12-11T12:00:00.000Z', { id: 'm2' });
    expect(res.circleId).toBe('c1');
  });
});
