import { Test, TestingModule } from '@nestjs/testing';
import { JwtService } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';
import { ChatGateway } from './chat.gateway';
import { PrismaService } from '../../database/prisma.service';

describe('ChatGateway', () => {
  let gateway: ChatGateway;

  const mockPrisma = {
    user: { findUnique: jest.fn() },
    circleMember: {
      findMany: jest.fn(),
      findFirst: jest.fn(),
    },
    channel: {
      findUnique: jest.fn(),
    },
    messageReceipt: {
      upsert: jest.fn(),
    },
  };

  const mockJwtService = {
    verifyAsync: jest.fn(),
  };

  const mockConfigService = {
    get: jest.fn((_key: string, defaultVal?: string) => defaultVal || 'test-jwt-access-secret-32-chars-key'),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        ChatGateway,
        { provide: PrismaService, useValue: mockPrisma },
        { provide: JwtService, useValue: mockJwtService },
        { provide: ConfigService, useValue: mockConfigService },
      ],
    }).compile();

    gateway = module.get<ChatGateway>(ChatGateway);
  });

  it('should be defined', () => {
    expect(gateway).toBeDefined();
  });

  describe('handleConnection', () => {
    it('should reject client when token is missing', async () => {
      const mockSocket: any = {
        id: 'sock_1',
        handshake: { auth: {}, headers: {} },
        disconnect: jest.fn(),
        join: jest.fn(),
        data: {},
      };

      await gateway.handleConnection(mockSocket);
      expect(mockSocket.disconnect).toHaveBeenCalled();
    });

    it('should authenticate client, join user and circle rooms, and track presence', async () => {
      const mockSocket: any = {
        id: 'sock_2',
        handshake: { auth: { token: 'valid-jwt-token' } },
        disconnect: jest.fn(),
        join: jest.fn(),
        to: jest.fn().mockReturnValue({ emit: jest.fn() }),
        data: {},
      };

      mockJwtService.verifyAsync.mockResolvedValue({ sub: 'user_1', email: 'test@circle.vn' });
      mockPrisma.user.findUnique.mockResolvedValue({ isActivated: true });
      mockPrisma.circleMember.findMany.mockResolvedValue([{ circleId: 'circle_1' }, { circleId: 'circle_2' }]);

      await gateway.handleConnection(mockSocket);

      expect(mockSocket.join).toHaveBeenCalledWith('user:user_1');
      expect(mockSocket.join).toHaveBeenCalledWith('circle:circle_1');
      expect(mockSocket.join).toHaveBeenCalledWith('circle:circle_2');
      expect(gateway.isUserOnline('user_1')).toBe(true);
    });
  });

  describe('handleGetCircleOnline', () => {
    it('should return list of online user IDs in a circle', async () => {
      const mockSocket: any = {
        id: 'sock_3',
        data: { userId: 'user_1' },
      };

      mockPrisma.circleMember.findMany.mockResolvedValue([
        { userId: 'user_1' },
        { userId: 'user_2' },
        { userId: 'user_3' },
      ]);

      const res = await gateway.handleGetCircleOnline(mockSocket, { circleId: 'circle_1' });
      expect(res.success).toBe(true);
      expect(res.circleId).toBe('circle_1');
      expect(Array.isArray(res.onlineUserIds)).toBe(true);
    });

    it('should reject when requester is not a member of the circle', async () => {
      const mockSocket: any = {
        id: 'sock_stranger',
        data: { userId: 'stranger_99' },
      };

      mockPrisma.circleMember.findMany.mockResolvedValue([
        { userId: 'user_1' },
        { userId: 'user_2' },
      ]);

      const res = await gateway.handleGetCircleOnline(mockSocket, { circleId: 'circle_1' });
      expect(res.success).toBe(false);
      expect(res.error).toContain('Forbidden');
    });
  });

  describe('handleTyping', () => {
    it('should broadcast user typing status to channel room with userName', () => {
      const mockTo = { emit: jest.fn() };
      const mockSocket: any = {
        id: 'sock_4',
        data: { userId: 'user_1', user: { email: 'test@circle.vn' } },
        rooms: new Set(['sock_4', 'channel:chan_1']),
        to: jest.fn().mockReturnValue(mockTo),
      };

      gateway.handleTyping(mockSocket, { channelId: 'chan_1', isTyping: true, userName: 'Công Bình' });

      expect(mockSocket.to).toHaveBeenCalledWith('channel:chan_1');
      expect(mockTo.emit).toHaveBeenCalledWith('chat:user-typing', {
        channelId: 'chan_1',
        userId: 'user_1',
        userName: 'Công Bình',
        isTyping: true,
      });
    });
  });

  describe('G5/C4/H2 presence, O(1) chat:read, and feature rooms', () => {
    it('G5: only broadcasts ONLINE on first socket and uses cached circleIds on disconnect (0 DB queries)', async () => {
      const mockTo1 = { emit: jest.fn() };
      const mockTo2 = { emit: jest.fn() };
      const sock1: any = {
        id: 'sock_a',
        handshake: { auth: { token: 't1' } },
        disconnect: jest.fn(),
        join: jest.fn(),
        to: jest.fn().mockReturnValue(mockTo1),
        data: {},
      };
      const sock2: any = {
        id: 'sock_b',
        handshake: { auth: { token: 't1' } },
        disconnect: jest.fn(),
        join: jest.fn(),
        to: jest.fn().mockReturnValue(mockTo2),
        data: {},
      };

      mockJwtService.verifyAsync.mockResolvedValue({ sub: 'user_multi', email: 'u@circle.vn' });
      mockPrisma.user.findUnique.mockResolvedValue({ isActivated: true });
      mockPrisma.circleMember.findMany.mockResolvedValue([{ circleId: 'circle_9' }]);

      await gateway.handleConnection(sock1);
      await gateway.handleConnection(sock2);

      expect(mockTo1.emit).toHaveBeenCalledWith('presence:user-status', expect.objectContaining({ status: 'ONLINE' }));
      expect(mockTo2.emit).not.toHaveBeenCalled();

      mockPrisma.circleMember.findMany.mockClear();
      const serverTo = { emit: jest.fn() };
      gateway.server = { to: jest.fn().mockReturnValue(serverTo) } as any;

      await gateway.handleDisconnect(sock1);
      expect(serverTo.emit).not.toHaveBeenCalled();

      await gateway.handleDisconnect(sock2);
      expect(mockPrisma.circleMember.findMany).not.toHaveBeenCalled();
      expect(gateway.server.to).toHaveBeenCalledWith('circle:circle_9');
      expect(serverTo.emit).toHaveBeenCalledWith('presence:user-status', expect.objectContaining({ status: 'OFFLINE' }));
    });

    it('C4: verifies chat:read membership in O(1) via client.rooms without channel.findUnique', async () => {
      mockPrisma.channel.findUnique.mockClear();
      mockPrisma.messageReceipt.upsert.mockResolvedValue({
        readAt: new Date('2026-12-07T00:00:00.000Z'),
      });
      const roomEmit = { emit: jest.fn() };
      gateway.server = { to: jest.fn().mockReturnValue(roomEmit) } as any;

      const outsideSocket: any = {
        id: 'sock_out',
        data: { userId: 'user_1', displayName: 'Binh' },
        rooms: new Set(['sock_out']),
      };
      await gateway.handleMessageRead(outsideSocket, { channelId: 'ch_1', messageId: 'm_1' });
      expect(mockPrisma.messageReceipt.upsert).not.toHaveBeenCalled();

      const memberSocket: any = {
        id: 'sock_in',
        data: { userId: 'user_1', displayName: 'Binh', avatarUrl: 'https://a.jpg' },
        rooms: new Set(['sock_in', 'channel:ch_1']),
      };
      await gateway.handleMessageRead(memberSocket, { channelId: 'ch_1', messageId: 'm_1' });
      expect(mockPrisma.channel.findUnique).not.toHaveBeenCalled();
      expect(mockPrisma.messageReceipt.upsert).toHaveBeenCalledTimes(1);
      expect(roomEmit.emit).toHaveBeenCalledWith('chat:user-read', expect.objectContaining({ messageId: 'm_1' }));
    });

    it('H2: joins/leaves feature rooms and scopes location/sheet updates to feature rooms', async () => {
      const serverEmit = { emit: jest.fn() };
      gateway.server = { to: jest.fn().mockReturnValue(serverEmit) } as any;
      const client: any = {
        id: 'sock_feat',
        data: { userId: 'user_1', circleIds: ['c1'] },
        rooms: new Set(['sock_feat', 'circle:c1']),
        join: jest.fn(),
        leave: jest.fn(),
      };

      const joined = await gateway.handleJoinFeature(client, { circleId: 'c1', feature: 'location' });
      expect(joined).toEqual({ success: true, room: 'circle:c1:feature:location' });
      expect(client.join).toHaveBeenCalledWith('circle:c1:feature:location');

      gateway.broadcastLiveLocationUpdated('c1', { lat: 10 });
      expect(gateway.server.to).toHaveBeenCalledWith('circle:c1:feature:location');

      gateway.broadcastSheetCellUpdated('c1', { sheetId: 's1', cellId: 'cell1' });
      expect(gateway.server.to).toHaveBeenCalledWith('circle:c1:feature:sheet:s1');

      gateway.broadcastWheelsUpdated('c1', { circleId: 'c1', action: 'UPDATED' });
      expect(gateway.server.to).toHaveBeenCalledWith('circle:c1');
      expect(serverEmit.emit).toHaveBeenCalledWith('circle:wheels-updated', { circleId: 'c1', action: 'UPDATED' });

      gateway.broadcastCalendarEventChanged('c1', { eventId: 'ev1', circleId: 'c1', action: 'UPDATED' });
      expect(serverEmit.emit).toHaveBeenCalledWith('circle:calendar-event-updated', {
        eventId: 'ev1',
        circleId: 'c1',
        action: 'UPDATED',
      });

      const left = gateway.handleLeaveFeature(client, { circleId: 'c1', feature: 'location' });
      expect(left).toEqual({ success: true, room: 'circle:c1:feature:location' });
      expect(client.leave).toHaveBeenCalledWith('circle:c1:feature:location');
    });
  });
});
