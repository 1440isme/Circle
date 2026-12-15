import { Test, TestingModule } from '@nestjs/testing';
import { CircleToolsController } from './circle-tools.controller';
import { CircleToolsService } from './circle-tools.service';
import { PrismaService } from '../../database/prisma.service';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { ChatGateway } from '../chat/chat.gateway';
import { Prisma } from '@prisma/client';
import { ForbiddenException, BadRequestException, ConflictException, NotFoundException } from '@nestjs/common';

describe('CircleToolsService', () => {
  let service: CircleToolsService;
  let mockPrisma: any;
  let mockChatGateway: any;

  beforeEach(async () => {
    mockChatGateway = {
      broadcastNewMessage: jest.fn(),
      broadcastMessageUpdated: jest.fn(),
      broadcastMediaHubChanged: jest.fn(),
      broadcastCalendarEventRsvp: jest.fn(),
      broadcastSheetCellUpdated: jest.fn(),
      broadcastSheetStructureUpdated: jest.fn(),
      broadcastSheetDeleted: jest.fn(),
      broadcastLiveLocationUpdated: jest.fn(),
      broadcastLiveLocationStopped: jest.fn(),
      broadcastMeetingPointUpdated: jest.fn(),
      broadcastPollCreated: jest.fn(),
      broadcastPollVoted: jest.fn(),
      broadcastPollUpdated: jest.fn(),
      broadcastPollClosed: jest.fn(),
      broadcastPollDeleted: jest.fn(),
      broadcastWheelSpun: jest.fn(),
      broadcastWheelsUpdated: jest.fn(),
      broadcastLiveWheel: jest.fn(),
      broadcastLiveWheelStageCreated: jest.fn(),
      broadcastLiveWheelParticipants: jest.fn(),
      broadcastLiveWheelUpdated: jest.fn(),
      broadcastLiveWheelCelebrationDismissed: jest.fn(),
      broadcastLiveWheelClosed: jest.fn(),
      broadcastAnonymousPostReaction: jest.fn(),
    };

    mockPrisma = {
      circleMember: {
        findUnique: jest.fn(),
      },
      channel: {
        findFirst: jest.fn(),
      },
      message: {
        create: jest.fn(),
        findFirst: jest.fn(),
        findMany: jest.fn(),
        update: jest.fn(),
        delete: jest.fn(),
        deleteMany: jest.fn(),
      },
      sharedAlbum: {
        findMany: jest.fn(),
        findFirst: jest.fn(),
        create: jest.fn(),
        update: jest.fn(),
        delete: jest.fn(),
      },
      photo: {
        findUnique: jest.fn(),
        create: jest.fn(),
        delete: jest.fn(),
      },
      decisionWheel: {
        findMany: jest.fn(),
        findFirst: jest.fn(),
        create: jest.fn(),
        update: jest.fn(),
        delete: jest.fn(),
        deleteMany: jest.fn(),
        count: jest.fn(),
      },
      wheelOption: {
        deleteMany: jest.fn(),
        createMany: jest.fn(),
      },
      wheelFolder: {
        findMany: jest.fn(),
        findFirst: jest.fn(),
        create: jest.fn(),
        update: jest.fn(),
        delete: jest.fn(),
      },
      anonymousPost: {
        findMany: jest.fn(),
        findFirst: jest.fn(),
        create: jest.fn(),
        deleteMany: jest.fn(),
      },
      anonymousPostReaction: {
        findUnique: jest.fn(),
        create: jest.fn(),
        delete: jest.fn(),
        deleteMany: jest.fn(),
        findMany: jest.fn(),
      },
      calendarEvent: {
        findMany: jest.fn(),
        findFirst: jest.fn(),
        findUnique: jest.fn(),
        create: jest.fn(),
        update: jest.fn(),
        delete: jest.fn(),
      },
      calendarEventRsvp: {
        upsert: jest.fn(),
      },
      planningSheet: {
        findMany: jest.fn(),
        findFirst: jest.fn(),
        create: jest.fn(),
        delete: jest.fn(),
      },
      sheetColumn: {
        create: jest.fn(),
        update: jest.fn(),
        findMany: jest.fn(),
      },
      sheetRow: {
        create: jest.fn(),
      },
      sheetCell: {
        create: jest.fn(),
        findUnique: jest.fn(),
        update: jest.fn(),
      },
      liveLocationShare: {
        findMany: jest.fn(),
        findFirst: jest.fn(),
        create: jest.fn(),
        update: jest.fn(),
        updateMany: jest.fn(),
      },
      groupPoll: {
        findMany: jest.fn(),
        findFirst: jest.fn(),
        create: jest.fn(),
        update: jest.fn(),
        delete: jest.fn(),
      },
      pollOption: {
        create: jest.fn(),
        createMany: jest.fn(),
      },
      pollVote: {
        findMany: jest.fn().mockResolvedValue([]),
        createMany: jest.fn(),
        deleteMany: jest.fn(),
      },
      collabActivityLog: {
        create: jest.fn(),
        createMany: jest.fn(),
        findMany: jest.fn().mockResolvedValue([]),
      },
      $transaction: jest.fn((callback: any) => callback(mockPrisma)),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        CircleToolsService,
        {
          provide: PrismaService,
          useValue: mockPrisma,
        },
        {
          provide: ChatGateway,
          useValue: mockChatGateway,
        },
      ],
    }).compile();

    service = module.get<CircleToolsService>(CircleToolsService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  // ===========================================================================
  // 1. SHARED ALBUM (UC14)
  // ===========================================================================
  describe('media hub', () => {
    const sender = {
      id: 'member', userId: 'user', nickname: null,
      user: {
        id: 'user', passwordHash: 'fixture-hash', refreshToken: 'fixture-token', email: 'fixture@example.test',
        profile: { displayName: 'Member', avatarUrl: null, dateOfBirth: 'fixture-private-date' },
      },
    };
    const date = new Date('2026-04-01T12:00:00.000Z');
    const base = { id: 'message', channelId: 'channel', sentAt: date, sender, fileUrl: null, fileName: null, fileSize: null };

    beforeEach(() => {
      mockPrisma.circleMember.findUnique.mockResolvedValue({ id: 'member', userId: 'user' });
    });

    it('returns only public sender fields in the serialized controller response', async () => {
      mockPrisma.message.findMany.mockResolvedValueOnce([{
        ...base, fileUrl: 'https://media.example.test/clip.mp4', fileName: 'clip.mp4', content: null,
      }]);
      const response = await new CircleToolsController(service).getMediaHub('circle', 'user', { tab: 'media' });
      const json = JSON.parse(JSON.stringify(response));
      expect(json.data.media[0]).toMatchObject({ mediaKind: 'video', messageId: 'message', channelId: 'channel' });
      expect(json.data.media[0].uploader.user).toEqual({
        id: 'user', profile: { displayName: 'Member', avatarUrl: null },
      });
      expect(JSON.stringify(json)).not.toMatch(/passwordHash|refreshToken|fixture@example|dateOfBirth/);
      expect(mockPrisma.message.findMany.mock.calls[0][0].select.sender.select.user.select).toEqual({
        id: true, profile: { select: { displayName: true, avatarUrl: true } },
      });
    });

    it('serves an HTTP response without credential fields and rejects invalid pagination', async () => {
      const module = await Test.createTestingModule({
        controllers: [CircleToolsController],
        providers: [{ provide: CircleToolsService, useValue: service }],
      }).overrideGuard(JwtAuthGuard).useValue({
        canActivate: (context: { switchToHttp: () => { getRequest: () => { user?: { id: string } } } }) => {
          context.switchToHttp().getRequest().user = { id: 'user' };
          return true;
        },
      }).compile();
      const app = module.createNestApplication({ logger: false });
      try {
        await app.listen(0, '127.0.0.1');
        const url = `${await app.getUrl()}/circles/circle/media-hub`;
        mockPrisma.message.findMany.mockResolvedValueOnce([{
          ...base, fileUrl: 'https://media.example.test/report.pdf', fileName: 'report.pdf',
        }]);
        const response = await fetch(`${url}?tab=files&fileType=PDF`);
        expect(response.status).toBe(200);
        const json = await response.json();
        expect(json).toMatchObject({ data: { files: [{ sender: { user: { id: 'user', profile: { displayName: 'Member', avatarUrl: null } } } }] } });
        expect(JSON.stringify(json)).not.toMatch(/passwordHash|refreshToken|fixture@example|dateOfBirth/);

        const invalid = await fetch(`${url}?tab=files&cursor=invalid`);
        expect(invalid.status).toBe(400);
        mockPrisma.circleMember.findUnique.mockResolvedValueOnce(null);
        const forbidden = await fetch(`${url}?tab=files`);
        expect(forbidden.status).toBe(403);
      } finally {
        await app.close();
      }
    });

    it('projects album creators and uploaders without credential fields', async () => {
      mockPrisma.sharedAlbum.findMany.mockResolvedValueOnce([]);
      mockPrisma.sharedAlbum.findFirst.mockResolvedValueOnce(null);
      await service.getAlbums('circle', 'user');
      await expect(service.getAlbumById('circle', 'album', 'user')).rejects.toThrow();
      const expected = { id: true, profile: { select: { displayName: true, avatarUrl: true } } };
      expect(mockPrisma.sharedAlbum.findMany.mock.calls[0][0].include.creator.include.user.select).toEqual(expected);
      const detail = mockPrisma.sharedAlbum.findFirst.mock.calls[0][0].include;
      expect(detail.creator.include.user.select).toEqual(expected);
      expect(detail.photos.include.uploader.include.user.select).toEqual(expected);
    });

    it('seeks through older rows when a file category excludes more than 300 candidates', async () => {
      const rows = Array.from({ length: 320 }, (_, i) => ({
        ...base, id: `message-${i}`, sentAt: new Date(date.getTime() - i * 1000),
        fileUrl: 'https://media.example.test/clip.mp4', fileName: 'clip.mp4', content: null,
      }));
      mockPrisma.message.findMany
        .mockResolvedValueOnce(rows.slice(0, 64)).mockResolvedValueOnce(rows.slice(64, 128))
        .mockResolvedValueOnce(rows.slice(128, 192)).mockResolvedValueOnce(rows.slice(192, 256))
        .mockResolvedValueOnce(rows.slice(256))
        .mockResolvedValueOnce([{ ...base, id: 'older-file', sentAt: new Date(date.getTime() - 321_000), fileName: 'report.pdf', fileUrl: 'https://media.example.test/report.pdf' }]);
      const page = await service.getMediaHub('circle', 'user', {
        tab: 'files', fileType: 'PDF', q: 'report', senderId: 'user', from: '2026-04-01', to: '2026-04-02',
      });
      expect(page.files.map(({ id }) => id)).toEqual(['older-file']);
      expect(mockPrisma.message.findMany.mock.calls[5][0].where.AND[1].OR[1]).toEqual({
        sentAt: rows[319]?.sentAt,
        id: { lt: 'message-319' },
      });
      expect(mockPrisma.message.findMany).toHaveBeenCalledTimes(6);
      expect(mockPrisma.message.findMany.mock.calls[0][0].where).toMatchObject({
        channel: { circleId: 'circle' }, deletedAt: null, sender: { userId: 'user' },
        sentAt: { gte: new Date('2026-04-01'), lt: new Date('2026-04-03') },
        OR: [{ fileName: { contains: 'report' } }, { fileUrl: { contains: 'report' } }],
      });
    });

    it('continues within a message containing more links than fit on a page', async () => {
      const message = { ...base, content: Array.from({ length: 37 }, (_, i) => `https://example.test/${i}`).join(' ') };
      mockPrisma.message.findMany.mockResolvedValueOnce([message]).mockResolvedValueOnce([message]);
      const controller = new CircleToolsController(service);
      const first = (await controller.getMediaHub('circle', 'user', { tab: 'links' })).data;
      expect(first.links).toHaveLength(30);
      if (!('nextCursor' in first)) throw new Error('Expected a paginated response');
      expect(first.nextCursor).toBeTruthy();
      const second = (await controller.getMediaHub('circle', 'user', { tab: 'links', cursor: first.nextCursor })).data;
      expect(second.links.map((item) => item.id)).toEqual(Array.from({ length: 7 }, (_, index) => `message-${index + 30}`));
      expect(second).toMatchObject({ nextCursor: null });
    });

    it('keeps the legacy response shape and a single 300-message window without tab', async () => {
      const messages = Array.from({ length: 300 }, (_, index) => ({
        ...base,
        id: `legacy-${index}`,
        type: index === 299 ? 'FILE' : 'TEXT',
        content: index === 299 ? 'https://example.test/old-caption' : `https://example.test/link-${index}`,
        fileUrl: index === 299 ? 'https://media.example.test/old.pdf' : null,
        fileName: index === 299 ? 'old.pdf' : null,
      }));
      mockPrisma.message.findMany.mockResolvedValueOnce(messages);
      const response = await new CircleToolsController(service).getMediaHub('circle', 'user', {});
      const json = JSON.parse(JSON.stringify(response.data));
      expect(Object.keys(json).sort()).toEqual(['files', 'links', 'media']);
      expect(json.files.map(({ id }: { id: string }) => id)).toEqual(['legacy-299']);
      expect(json.links).toHaveLength(300);
      expect(JSON.stringify(json)).not.toMatch(/passwordHash|refreshToken/);
      expect(mockPrisma.message.findMany).toHaveBeenCalledTimes(1);
      expect(mockPrisma.message.findMany).toHaveBeenCalledWith(expect.objectContaining({
        orderBy: { sentAt: 'desc' },
        take: 300,
        where: {
          channel: { circleId: 'circle' },
          deletedAt: null,
          OR: [
            { type: 'FILE', fileUrl: { not: null } },
            { content: { contains: 'http' } },
          ],
        },
      }));
    });

    it('distinguishes an empty filtered result from a tab with no data', async () => {
      mockPrisma.message.findMany.mockResolvedValueOnce([]).mockResolvedValueOnce([{
        ...base, content: 'https://example.test/',
      }]).mockResolvedValueOnce([]);
      const filtered = await service.getMediaHub('circle', 'user', { tab: 'links', q: 'missing' });
      expect(filtered).toMatchObject({ links: [], hasAny: true });
      const empty = await service.getMediaHub('circle', 'user', { tab: 'links' });
      expect(empty).toMatchObject({ links: [], hasAny: false });
    });
  });


  describe('Shared Album (UC14)', () => {
    const member = { id: 'mem-1', circleId: 'circle-1', userId: 'user-1', role: 'MEMBER' };
    const owner = { id: 'mem-2', circleId: 'circle-1', userId: 'user-owner', role: 'OWNER' };

    it('should create an album', async () => {
      mockPrisma.circleMember.findUnique.mockResolvedValue(member);
      mockPrisma.sharedAlbum.create.mockResolvedValue({
        id: 'album-1',
        albumTitle: 'Kỷ niệm hè',
        createdById: 'mem-1',
      });

      const res = await service.createAlbum('circle-1', 'user-1', { albumTitle: 'Kỷ niệm hè' });
      expect(res.id).toBe('album-1');
      expect(mockPrisma.sharedAlbum.create).toHaveBeenCalledWith({
        data: expect.objectContaining({ albumTitle: 'Kỷ niệm hè', createdById: 'mem-1' }),
        include: expect.any(Object),
      });
    });

    it('should throw ForbiddenException if user is not member when getting albums', async () => {
      mockPrisma.circleMember.findUnique.mockResolvedValue(null);

      await expect(service.getAlbums('circle-1', 'user-unknown')).rejects.toThrow(
        ForbiddenException,
      );
    });

    it('should select only public user fields for album creators', async () => {
      mockPrisma.circleMember.findUnique.mockResolvedValue(member);
      mockPrisma.sharedAlbum.findMany.mockResolvedValue([]);

      await service.getAlbums('circle-1', 'user-1');

      expect(mockPrisma.circleMember.findUnique).toHaveBeenCalledWith(
        expect.objectContaining({
          include: {
            user: {
              select: {
                id: true,
                email: true,
                profile: { select: { displayName: true, avatarUrl: true } },
              },
            },
          },
        }),
      );
      expect(mockPrisma.sharedAlbum.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          include: expect.objectContaining({
            creator: expect.objectContaining({
              include: {
                user: {
                  select: {
                    id: true,
                    profile: { select: { displayName: true, avatarUrl: true } },
                  },
                },
              },
            }),
          }),
        }),
      );
    });

    it('should allow owner to delete another member\'s album', async () => {
      mockPrisma.circleMember.findUnique.mockResolvedValue(owner);
      mockPrisma.sharedAlbum.findFirst.mockResolvedValue({
        id: 'album-1',
        circleId: 'circle-1',
        createdById: 'mem-1', // created by someone else
      });
      mockPrisma.sharedAlbum.delete.mockResolvedValue({ id: 'album-1' });

      const res = await service.deleteAlbum('circle-1', 'album-1', 'user-owner');
      expect(res).toEqual({ success: true });
      expect(mockPrisma.sharedAlbum.delete).toHaveBeenCalledWith({ where: { id: 'album-1' } });
    });

    it('should forbid non-owner from deleting another member\'s album', async () => {
      mockPrisma.circleMember.findUnique.mockResolvedValue(member);
      mockPrisma.sharedAlbum.findFirst.mockResolvedValue({
        id: 'album-1',
        circleId: 'circle-1',
        createdById: 'mem-diff',
      });

      await expect(service.deleteAlbum('circle-1', 'album-1', 'user-1')).rejects.toThrow(
        ForbiddenException,
      );
    });

    it('should add photos to album', async () => {
      mockPrisma.circleMember.findUnique.mockResolvedValue(member);
      mockPrisma.sharedAlbum.findFirst.mockResolvedValue({ id: 'album-1', circleId: 'circle-1' });
      mockPrisma.photo.create.mockResolvedValue({ id: 'photo-1', fileUrl: 'https://cdn/p1.jpg' });
      mockPrisma.sharedAlbum.update.mockResolvedValue({ id: 'album-1' });

      const res = await service.addPhotos('circle-1', 'album-1', 'user-1', {
        photos: [{ fileUrl: 'https://cdn/p1.jpg', width: 800, height: 600 }],
      });

      expect(res).toHaveLength(1);
      expect(res[0]?.id).toBe('photo-1');
    });

    it('should throw error when adding empty photos array', async () => {
      mockPrisma.circleMember.findUnique.mockResolvedValue(member);
      mockPrisma.sharedAlbum.findFirst.mockResolvedValue({ id: 'album-1', circleId: 'circle-1' });

      await expect(
        service.addPhotos('circle-1', 'album-1', 'user-1', { photos: [] }),
      ).rejects.toThrow(BadRequestException);
    });
  });

  // ===========================================================================
  // 2. DECISION WHEEL (UC16)
  // ===========================================================================
  describe('Decision Wheel (UC16)', () => {
    const member = { id: 'mem-1', circleId: 'circle-1', userId: 'user-1', role: 'MEMBER' };

    it('should create wheel with options', async () => {
      mockPrisma.circleMember.findUnique.mockResolvedValue(member);
      mockPrisma.decisionWheel.count.mockResolvedValue(0);
      mockPrisma.decisionWheel.create.mockResolvedValue({
        id: 'wheel-1',
        title: 'Hôm nay ăn gì?',
        options: [
          { id: 'opt-1', optionLabel: 'Bún chả' },
          { id: 'opt-2', optionLabel: 'Cơm tấm' },
        ],
      });

      const res = await service.createWheel('circle-1', 'user-1', {
        title: 'Hôm nay ăn gì?',
        options: [{ optionLabel: 'Bún chả' }, { optionLabel: 'Cơm tấm' }],
      });

      expect(res.id).toBe('wheel-1');
      expect(mockPrisma.decisionWheel.create).toHaveBeenCalled();
    });

    it('should reject wheel when max 4 limit is reached', async () => {
      mockPrisma.circleMember.findUnique.mockResolvedValue(member);
      mockPrisma.decisionWheel.count.mockResolvedValue(4);

      await expect(
        service.createWheel('circle-1', 'user-1', {
          title: 'Vòng quay 5',
          options: [{ optionLabel: 'A' }, { optionLabel: 'B' }],
        }),
      ).rejects.toThrow(BadRequestException);
    });

    it('should reject wheel with less than 2 options', async () => {
      mockPrisma.circleMember.findUnique.mockResolvedValue(member);
      mockPrisma.decisionWheel.count.mockResolvedValue(1);

      await expect(
        service.createWheel('circle-1', 'user-1', {
          title: 'Ăn gì?',
          options: [{ optionLabel: 'Phở' }],
        }),
      ).rejects.toThrow(BadRequestException);
    });

    it('should update wheel title, options, and settings', async () => {
      mockPrisma.circleMember.findUnique.mockResolvedValue(member);
      mockPrisma.decisionWheel.findFirst.mockResolvedValue({
        id: 'wheel-1',
        circleId: 'circle-1',
        title: 'Cũ',
        options: [{ id: 'opt-1', optionLabel: 'A' }, { id: 'opt-2', optionLabel: 'B' }],
      });
      mockPrisma.decisionWheel.update.mockResolvedValue({
        id: 'wheel-1',
        title: 'Mới',
        soundEnabled: false,
      });

      const res = await service.updateWheel('circle-1', 'wheel-1', 'user-1', {
        title: 'Mới',
        soundEnabled: false,
        options: [{ optionLabel: 'X' }, { optionLabel: 'Y' }],
      });

      expect(res.title).toBe('Mới');
      expect(mockPrisma.wheelOption.deleteMany).toHaveBeenCalledWith({ where: { wheelId: 'wheel-1' } });
      expect(mockPrisma.wheelOption.createMany).toHaveBeenCalled();
      expect(mockPrisma.decisionWheel.update).toHaveBeenCalled();
    });

    it('should spin wheel and pick valid option randomly', async () => {
      mockPrisma.circleMember.findUnique.mockResolvedValue(member);
      const options = [
        { id: 'opt-1', optionLabel: 'Pizza' },
        { id: 'opt-2', optionLabel: 'Sushi' },
      ];
      mockPrisma.decisionWheel.findFirst.mockResolvedValue({
        id: 'wheel-1',
        circleId: 'circle-1',
        options,
      });
      mockPrisma.decisionWheel.update.mockResolvedValue({ id: 'wheel-1' });

      const res = await service.spinWheel('circle-1', 'wheel-1', 'user-1');

      expect(res.wheelId).toBe('wheel-1');
      expect(['Pizza', 'Sushi']).toContain(res.selectedOption.optionLabel);
      expect(mockPrisma.decisionWheel.update).toHaveBeenCalled();
      expect(mockChatGateway.broadcastWheelSpun).toHaveBeenCalledWith('circle-1', expect.objectContaining({ wheelId: 'wheel-1' }));
    });

    it('should spin all wheels concurrently and broadcast results', async () => {
      mockPrisma.circleMember.findUnique.mockResolvedValue(member);
      const wheels = [
        {
          id: 'wheel-1',
          options: [{ id: 'opt-1', optionLabel: 'Phở' }, { id: 'opt-2', optionLabel: 'Bún bò' }],
        },
        {
          id: 'wheel-2',
          options: [{ id: 'opt-3', optionLabel: 'Trà đào' }, { id: 'opt-4', optionLabel: 'Cà phê' }],
        },
      ];
      mockPrisma.decisionWheel.findMany.mockResolvedValue(wheels);
      mockPrisma.decisionWheel.update.mockResolvedValue({});

      const results = await service.spinAllWheels('circle-1', 'user-1');
      expect(results).toHaveLength(2);
      expect(mockChatGateway.broadcastWheelSpun).toHaveBeenCalledWith(
        'circle-1',
        expect.objectContaining({ isSpinAll: true, results: expect.any(Array) }),
      );
    });

    it('should delete wheel', async () => {
      mockPrisma.circleMember.findUnique.mockResolvedValue(member);
      mockPrisma.decisionWheel.findFirst.mockResolvedValue({
        id: 'wheel-1',
        circleId: 'circle-1',
        createdById: member.id,
      });
      mockPrisma.decisionWheel.delete.mockResolvedValue({ id: 'wheel-1' });

      const res = await service.deleteWheel('circle-1', 'wheel-1', 'user-1');
      expect(res.success).toBe(true);
      expect(mockPrisma.decisionWheel.delete).toHaveBeenCalledWith({ where: { id: 'wheel-1' } });
    });
    it('should delete all wheels in circle and recreate 1 default wheel', async () => {
      mockPrisma.circleMember.findUnique.mockResolvedValue(member);
      mockPrisma.decisionWheel.deleteMany.mockResolvedValue({ count: 3 });
      mockPrisma.decisionWheel.create.mockResolvedValue({
        id: 'wheel-default',
        title: 'Vòng quay 1',
        options: [{ id: 'opt-1', optionLabel: 'Phở bò' }],
      });

      const res = await service.deleteAllWheels('circle-1', 'user-1');
      expect(res.success).toBe(true);
      expect(mockPrisma.decisionWheel.deleteMany).toHaveBeenCalledWith({ where: { circleId: 'circle-1' } });
      expect(mockPrisma.decisionWheel.create).toHaveBeenCalled();
    });

    it('should generate default wheel title when title is not provided', async () => {
      mockPrisma.circleMember.findUnique.mockResolvedValue(member);
      mockPrisma.decisionWheel.count.mockResolvedValue(1);
      mockPrisma.decisionWheel.create.mockResolvedValue({
        id: 'wheel-2',
        title: 'Vòng quay 2',
        options: [{ id: 'opt-1', optionLabel: 'A' }, { id: 'opt-2', optionLabel: 'B' }],
      });

      const res = await service.createWheel('circle-1', 'user-1', {
        options: [{ optionLabel: 'A' }, { optionLabel: 'B' }],
      });

      expect(mockPrisma.decisionWheel.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({ title: 'Vòng quay 2' }),
        }),
      );
      expect(res.id).toBe('wheel-2');
    });

    it('should create wheel folder with current wheels snapshot', async () => {
      mockPrisma.circleMember.findUnique.mockResolvedValue(member);
      mockPrisma.decisionWheel.findMany.mockResolvedValue([
        {
          id: 'w-1',
          title: 'Ăn gì?',
          options: [{ optionLabel: 'Phở' }, { optionLabel: 'Cơm' }],
          soundEnabled: true,
          confettiEnabled: true,
          initialOptions: ['Phở', 'Cơm'],
        },
      ]);
      mockPrisma.wheelFolder.create.mockResolvedValue({
        id: 'folder-1',
        name: 'Menu ăn trưa',
        data: [{ title: 'Ăn gì?' }],
      });

      const folder = await service.createWheelFolder('circle-1', 'user-1', {
        name: 'Menu ăn trưa',
      });

      expect(folder.id).toBe('folder-1');
      expect(mockPrisma.wheelFolder.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({ name: 'Menu ăn trưa' }),
        }),
      );
    });

    it('should restore wheels from wheel folder', async () => {
      mockPrisma.circleMember.findUnique.mockResolvedValue(member);
      mockPrisma.wheelFolder.findFirst.mockResolvedValue({
        id: 'folder-1',
        circleId: 'circle-1',
        name: 'Bộ lưu',
        data: [
          {
            title: 'Vòng 1',
            options: [{ optionLabel: 'A' }, { optionLabel: 'B' }],
          },
        ],
      });
      mockPrisma.decisionWheel.findMany.mockResolvedValue([]);

      const wheels = await service.restoreWheelFolder('circle-1', 'folder-1', 'user-1');
      expect(wheels).toBeDefined();
      expect(mockPrisma.decisionWheel.deleteMany).toHaveBeenCalledWith({ where: { circleId: 'circle-1' } });
      expect(mockPrisma.decisionWheel.create).toHaveBeenCalled();
    });

    it('should update wheel folder name', async () => {
      mockPrisma.circleMember.findUnique.mockResolvedValue(member);
      mockPrisma.wheelFolder.findFirst.mockResolvedValue({ id: 'f-1', circleId: 'circle-1' });
      mockPrisma.wheelFolder.update.mockResolvedValue({ id: 'f-1', name: 'Tên mới' });

      const updated = await service.updateWheelFolder('circle-1', 'f-1', 'user-1', {
        name: 'Tên mới',
      });
      expect(updated.name).toBe('Tên mới');
    });

    it('should delete wheel folder', async () => {
      mockPrisma.circleMember.findUnique.mockResolvedValue(member);
      mockPrisma.wheelFolder.findFirst.mockResolvedValue({
        id: 'f-1',
        circleId: 'circle-1',
        createdById: member.id,
      });
      mockPrisma.wheelFolder.delete.mockResolvedValue({ id: 'f-1' });

      const res = await service.deleteWheelFolder('circle-1', 'f-1', 'user-1');
      expect(res.success).toBe(true);
      expect(mockPrisma.wheelFolder.delete).toHaveBeenCalledWith({ where: { id: 'f-1' } });
    });

    it('should share wheel results to chat channel', async () => {
      mockPrisma.circleMember.findUnique.mockResolvedValue(member);
      mockPrisma.channel.findFirst.mockResolvedValue({ id: 'chan-1', circleId: 'circle-1' });
      mockPrisma.message.create.mockResolvedValue({
        id: 'msg-1',
        channelId: 'chan-1',
        memberId: member.id,
        type: 'TEXT',
        content: '🎯 [KẾT QUẢ VÒNG QUAY MAY MẮN]\n...',
        sentAt: new Date(),
        updatedAt: new Date(),
      });

      const res = await service.shareWheelResultsToChat('circle-1', 'user-1', [
        { wheelTitle: 'Wheel 1', winner: 'Phở' },
      ]);

      expect(res.success).toBe(true);
      expect(mockPrisma.message.create).toHaveBeenCalled();
    });

    it('should start live spin wheel and broadcast session to members', async () => {
      mockPrisma.circleMember.findUnique.mockResolvedValue(member);
      mockPrisma.channel.findFirst.mockResolvedValue({ id: 'chan-1', circleId: 'circle-1' });
      mockPrisma.message.create.mockResolvedValue({
        id: 'msg-live-1',
        channelId: 'chan-1',
        memberId: member.id,
        type: 'TEXT',
        content: '🎯 [VÒNG QUAY MAY MẮN TRỰC TIẾP] ...',
        sentAt: new Date(),
        updatedAt: new Date(),
        sender: {
          id: member.id,
          circleId: 'circle-1',
          userId: 'user-1',
          role: 'MEMBER',
          nickname: 'Bình',
          joinedAt: new Date(),
          updatedAt: new Date(),
          user: {
            id: 'user-1',
            email: 'binh@circle.local',
            isActivated: true,
            globalRole: 'USER',
            createdAt: new Date(),
            updatedAt: new Date(),
            profile: {
              id: 'prof-1',
              userId: 'user-1',
              displayName: 'Bình',
              avatarUrl: null,
              bio: null,
              dateOfBirth: null,
              updatedAt: new Date(),
            },
          },
        },
      });

      const session = await service.liveSpinWheel('circle-1', 'user-1', {
        title: 'Trưa nay ăn gì?',
        options: ['Phở', 'Bún chả', 'Cơm tấm'],
      });

      expect(session.circleId).toBe('circle-1');
      expect(session.wheelTitle).toBe('Trưa nay ăn gì?');
      expect(session.options.length).toBe(3);
      expect(session.winningIndex).toBeGreaterThanOrEqual(0);
      expect(session.winningIndex).toBeLessThan(3);
      expect(session.durationMs).toBe(6000);
      expect(mockChatGateway.broadcastLiveWheel).toHaveBeenCalledWith(
        'circle-1',
        expect.objectContaining({ circleId: 'circle-1', wheelTitle: 'Trưa nay ăn gì?' }),
      );

      // getActiveLiveWheel should return this session
      const active = await service.getActiveLiveWheel('circle-1', 'user-1');
      expect(active).not.toBeNull();
      expect(active?.id).toBe(session.id);
    });

    it('should allow a member to join live wheel session and broadcast participants', async () => {
      mockPrisma.circleMember.findUnique.mockResolvedValue({
        id: 'mem-2',
        circleId: 'circle-1',
        userId: 'user-2',
        role: 'MEMBER',
        user: { profile: { displayName: 'Hạnh', avatarUrl: null } },
      });

      const joined = await service.joinLiveWheel('circle-1', 'user-2');
      expect(joined).not.toBeNull();
      expect(joined?.participants?.some((p) => p.userId === 'user-2')).toBe(true);
      expect(mockChatGateway.broadcastLiveWheelParticipants).toHaveBeenCalledWith(
        'circle-1',
        expect.objectContaining({
          sessionId: joined?.id,
          participants: expect.arrayContaining([
            expect.objectContaining({ userId: 'user-2', displayName: 'Hạnh' }),
          ]),
        }),
      );
    });

    it('should eliminate winning result from live wheel session and broadcast update', async () => {
      mockPrisma.circleMember.findUnique.mockResolvedValue({
        id: 'mem-1',
        circleId: 'circle-1',
        userId: 'user-1',
        role: 'MEMBER',
        user: { profile: { displayName: 'Bình', avatarUrl: null } },
      });
      mockPrisma.wheelOption.deleteMany = jest.fn().mockResolvedValue({ count: 1 });

      await service.createLiveWheelStage('circle-1', 'user-1');
      const updated = await service.liveRemoveResult('circle-1', 'user-1', { removeAll: true });
      expect(updated).not.toBeNull();
      expect(updated.winningOption).toBeNull();
      expect(mockChatGateway.broadcastLiveWheelUpdated).toHaveBeenCalledWith('circle-1', updated);
    });

    it('should persist single result removal in DB and broadcast both live-wheel and tools wheel updates', async () => {
      mockPrisma.circleMember.findUnique.mockResolvedValue({
        id: 'mem-1',
        circleId: 'circle-1',
        userId: 'user-1',
        role: 'MEMBER',
        user: { profile: { displayName: 'Bình', avatarUrl: null } },
      });
      mockPrisma.decisionWheel.findMany.mockResolvedValue([
        {
          id: 'wheel-1',
          circleId: 'circle-1',
          title: 'Ăn gì',
          initialOptions: ['Phở', 'Bún'],
          options: [
            { optionLabel: 'Phở', color: '#10B981' },
            { optionLabel: 'Bún', color: '#3B82F6' },
          ],
        },
      ]);
      mockPrisma.wheelOption.deleteMany = jest.fn().mockResolvedValue({ count: 1 });

      await service.createLiveWheelStage('circle-1', 'user-1');
      const updated = await service.liveRemoveResult('circle-1', 'user-1', {
        wheelId: 'wheel-1',
        optionLabel: 'Phở',
      });

      expect(mockPrisma.wheelOption.deleteMany).toHaveBeenCalledWith({
        where: { wheelId: 'wheel-1', optionLabel: 'Phở' },
      });
      expect(updated.wheels?.[0]?.options.some((o) => o.optionLabel === 'Phở')).toBe(false);
      expect(mockChatGateway.broadcastLiveWheelUpdated).toHaveBeenCalledWith('circle-1', updated);
      expect(mockChatGateway.broadcastWheelsUpdated).toHaveBeenCalledWith(
        'circle-1',
        expect.objectContaining({ circleId: 'circle-1', wheelId: 'wheel-1', action: 'UPDATED' }),
      );
    });

    it('should forbid non-host participant from removing live wheel result when allowMembersToEdit is false', async () => {
      mockPrisma.circleMember.findUnique.mockImplementation(({ where }: any) => {
        if (where.circleId_userId?.userId === 'user-1') {
          return Promise.resolve({
            id: 'mem-1',
            circleId: 'circle-1',
            userId: 'user-1',
            role: 'MEMBER',
            user: { profile: { displayName: 'Host', avatarUrl: null } },
          });
        }
        return Promise.resolve({
          id: 'mem-2',
          circleId: 'circle-1',
          userId: 'user-2',
          role: 'MEMBER',
          user: { profile: { displayName: 'Participant', avatarUrl: null } },
        });
      });

      await service.createLiveWheelStage('circle-1', 'user-1');
      await service.joinLiveWheel('circle-1', 'user-2');

      await expect(
        service.liveRemoveResult('circle-1', 'user-2', { removeAll: true }),
      ).rejects.toThrow(ForbiddenException);
    });

    it('should allow participant to remove live wheel result when allowMembersToEdit is true', async () => {
      mockPrisma.circleMember.findUnique.mockImplementation(({ where }: any) => {
        if (where.circleId_userId?.userId === 'user-1') {
          return Promise.resolve({
            id: 'mem-1',
            circleId: 'circle-1',
            userId: 'user-1',
            role: 'MEMBER',
            user: { profile: { displayName: 'Host', avatarUrl: null } },
          });
        }
        return Promise.resolve({
          id: 'mem-2',
          circleId: 'circle-1',
          userId: 'user-2',
          role: 'MEMBER',
          user: { profile: { displayName: 'Participant', avatarUrl: null } },
        });
      });
      mockPrisma.wheelOption.deleteMany = jest.fn().mockResolvedValue({ count: 1 });

      await service.createLiveWheelStage('circle-1', 'user-1');
      await service.joinLiveWheel('circle-1', 'user-2');
      await service.updateLiveWheelSettings('circle-1', 'user-1', { allowMembersToEdit: true });

      const updated = await service.liveRemoveResult('circle-1', 'user-2', { removeAll: true });
      expect(updated.winningOption).toBeNull();
    });

    it('should accumulate resultsHistory on liveSpinWheel and clear it on liveClearResults with permission enforcement', async () => {
      mockPrisma.circleMember.findUnique.mockImplementation(({ where }: any) => {
        if (where.circleId_userId?.userId === 'user-1') {
          return Promise.resolve({
            id: 'mem-1',
            circleId: 'circle-1',
            userId: 'user-1',
            role: 'MEMBER',
            user: { profile: { displayName: 'Host', avatarUrl: null } },
          });
        }
        return Promise.resolve({
          id: 'mem-2',
          circleId: 'circle-1',
          userId: 'user-2',
          role: 'MEMBER',
          user: { profile: { displayName: 'Participant', avatarUrl: null } },
        });
      });
      mockPrisma.decisionWheel.findMany.mockResolvedValue([
        {
          id: 'wheel-1',
          circleId: 'circle-1',
          title: 'Ăn gì',
          initialOptions: ['Phở', 'Bún'],
          options: [
            { optionLabel: 'Phở', color: '#10B981' },
            { optionLabel: 'Bún', color: '#3B82F6' },
          ],
        },
      ]);

      await service.createLiveWheelStage('circle-1', 'user-1');
      const spun = await service.liveSpinWheel('circle-1', 'user-1', {
        isAll: true,
        title: 'Ăn gì',
      });
      expect(spun.resultsHistory?.length).toBe(1);
      expect(mockChatGateway.broadcastLiveWheel).toHaveBeenCalledWith(
        'circle-1',
        expect.objectContaining({ resultsHistory: spun.resultsHistory }),
      );

      // Non-editor cannot clear results or restore wheel folder
      await expect(service.liveClearResults('circle-1', 'user-2')).rejects.toThrow(
        ForbiddenException,
      );
      await expect(service.restoreWheelFolder('circle-1', 'folder-1', 'user-2')).rejects.toThrow(
        ForbiddenException,
      );

      // Host can clear results and broadcast update
      const cleared = await service.liveClearResults('circle-1', 'user-1');
      expect(cleared.resultsHistory).toEqual([]);
      expect(mockChatGateway.broadcastLiveWheelUpdated).toHaveBeenCalledWith('circle-1', cleared);
    });

    it('should allow host to update live wheel settings and broadcast update', async () => {
      mockPrisma.circleMember.findUnique.mockResolvedValue({
        id: 'mem-1',
        circleId: 'circle-1',
        userId: 'user-1',
        role: 'MEMBER',
        user: { profile: { displayName: 'Bình' } },
      });

      await service.createLiveWheelStage('circle-1', 'user-1');
      const updated = await service.updateLiveWheelSettings('circle-1', 'user-1', {
        allowMembersToEdit: true,
      });

      expect(updated.allowMembersToEdit).toBe(true);
      expect(mockChatGateway.broadcastLiveWheelUpdated).toHaveBeenCalledWith('circle-1', updated);
    });

    it('should forbid non-host member from updating live wheel settings', async () => {
      mockPrisma.circleMember.findUnique.mockImplementation(({ where }: any) => {
        if (where.circleId_userId?.userId === 'user-1') {
          return Promise.resolve({ id: 'mem-1', circleId: 'circle-1', userId: 'user-1', role: 'MEMBER' });
        }
        return Promise.resolve({ id: 'mem-2', circleId: 'circle-1', userId: 'user-2', role: 'MEMBER' });
      });

      await service.createLiveWheelStage('circle-1', 'user-1');

      await expect(
        service.updateLiveWheelSettings('circle-1', 'user-2', { allowMembersToEdit: true }),
      ).rejects.toThrow(ForbiddenException);
    });

    it('should forbid non-host from modifying wheel when allowMembersToEdit is false', async () => {
      // Session created by user-1 with default allowMembersToEdit = false
      mockPrisma.circleMember.findUnique.mockImplementation(({ where }: any) => {
        if (where.circleId_userId?.userId === 'user-1') {
          return Promise.resolve({ id: 'mem-1', circleId: 'circle-1', userId: 'user-1', role: 'MEMBER' });
        }
        return Promise.resolve({ id: 'mem-2', circleId: 'circle-1', userId: 'user-2', role: 'MEMBER' });
      });

      await service.createLiveWheelStage('circle-1', 'user-1');

      await expect(
        service.updateWheel('circle-1', 'wheel-1', 'user-2', { title: 'Tên mới' }),
      ).rejects.toThrow(ForbiddenException);
    });

    it('should dismiss celebration modal and broadcast to members', async () => {
      mockPrisma.circleMember.findUnique.mockResolvedValue({
        id: 'mem-1',
        circleId: 'circle-1',
        userId: 'user-1',
        role: 'MEMBER',
        user: { profile: { displayName: 'Bình' } },
      });

      await service.createLiveWheelStage('circle-1', 'user-1');
      const res = await service.dismissLiveCelebration('circle-1', 'user-1');

      expect(res.success).toBe(true);
      expect(mockChatGateway.broadcastLiveWheelCelebrationDismissed).toHaveBeenCalledWith(
        'circle-1',
        expect.objectContaining({ circleId: 'circle-1', dismissedBy: 'user-1' }),
      );

      const active = await service.getActiveLiveWheel('circle-1', 'user-1');
      expect(active?.winningOption).toBeNull();
      expect(active?.winningIndex).toBe(-1);
    });
  });

  // ===========================================================================
  // 3. ANONYMOUS POST (UC21)
  // ===========================================================================
  describe('Anonymous Post (UC21)', () => {
    const member = { id: 'mem-1', circleId: 'circle-1', userId: 'user-1', role: 'MEMBER' };

    it('should create anonymous post without author identification', async () => {
      mockPrisma.circleMember.findUnique.mockResolvedValue(member);
      mockPrisma.anonymousPost.create.mockResolvedValue({
        id: 'post-1',
        circleId: 'circle-1',
        content: 'Cảm ơn mọi người vì một kỳ học tuyệt vời!',
        cardTheme: 'sunset',
        postedAt: new Date(),
      });

      const res = await service.createAnonymousPost('circle-1', 'user-1', {
        content: 'Cảm ơn mọi người vì một kỳ học tuyệt vời!',
        cardTheme: 'sunset',
      });

      expect(res.id).toBe('post-1');
      // Assert authorId / createdById is NOT passed into create data
      expect(mockPrisma.anonymousPost.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: {
            circleId: 'circle-1',
            content: 'Cảm ơn mọi người vì một kỳ học tuyệt vời!',
            cardTheme: 'sunset',
          },
        }),
      );
    });

    it.each(['OWNER', 'ADMIN', 'MEMBER'])('allows a Circle %s to remove an anonymous post', async (role) => {
      mockPrisma.circleMember.findUnique.mockResolvedValue({ ...member, role });
      mockPrisma.anonymousPost.deleteMany.mockResolvedValue({ count: 1 });

      await expect(service.deleteAnonymousPost('circle-1', 'post-1', 'user-1')).resolves.toEqual({ success: true });
      expect(mockPrisma.anonymousPost.deleteMany).toHaveBeenCalledWith({
        where: { id: 'post-1', circleId: 'circle-1' },
      });
    });

    it('blocks outsiders from removing anonymous posts', async () => {
      mockPrisma.circleMember.findUnique.mockResolvedValue(null);

      await expect(service.deleteAnonymousPost('circle-1', 'post-1', 'outsider')).rejects.toThrow(ForbiddenException);
      expect(mockPrisma.anonymousPost.deleteMany).not.toHaveBeenCalled();
    });

    it('returns not found when the post does not exist in the requested Circle', async () => {
      mockPrisma.circleMember.findUnique.mockResolvedValue(member);
      mockPrisma.anonymousPost.deleteMany.mockResolvedValue({ count: 0 });

      await expect(service.deleteAnonymousPost('circle-1', 'other-circle-post', 'user-1')).rejects.toThrow(NotFoundException);
    });

    it('shows stored reactors to Circle members without identifying the post author', async () => {
      mockPrisma.circleMember.findUnique.mockResolvedValue(member);
      mockPrisma.anonymousPost.findMany.mockResolvedValue([{
        id: 'post-1',
        circleId: 'circle-1',
        content: 'Anonymous post',
        authorId: 'private-author',
        reactions: [{
          id: 'rx-1',
          userId: 'user-1',
          emoji: '❤️',
          user: { profile: { displayName: 'Bình', avatarUrl: '/avatar' } },
        }],
      }]);

      const [post] = await service.getAnonymousPosts('circle-1', 'user-1');

      expect(post?.reactors).toEqual([{ id: 'rx-1', emoji: '❤️', name: 'Bình', avatarUrl: '/avatar' }]);
      expect(post?.reactions).toEqual([{ emoji: '❤️', count: 1, userReacted: true }]);
      expect(post).not.toHaveProperty('authorId');
      expect(mockPrisma.anonymousPost.findMany).toHaveBeenCalledWith(
        expect.objectContaining({ where: { circleId: 'circle-1' } }),
      );
    });

    it('blocks non-members before querying anonymous posts or their reactors', async () => {
      mockPrisma.circleMember.findUnique.mockResolvedValue(null);

      await expect(service.getAnonymousPosts('circle-1', 'outsider')).rejects.toThrow(ForbiddenException);
      expect(mockPrisma.anonymousPost.findMany).not.toHaveBeenCalled();
    });

    it('pages anonymous posts by timestamp and ID within the Circle', async () => {
      const postedAt = new Date('2026-12-04T03:00:00.000Z');
      mockPrisma.circleMember.findUnique.mockResolvedValue(member);
      mockPrisma.anonymousPost.findMany.mockResolvedValueOnce(
        Array.from({ length: 25 }, (_, index) => ({
          id: `post-${25 - index}`, circleId: 'circle-1', postedAt, reactions: [],
        })),
      ).mockResolvedValueOnce([{ id: 'post-1', circleId: 'circle-1', postedAt, reactions: [] }]);

      const first = await service.getAnonymousPostsPage('circle-1', 'user-1');
      expect(first.items).toHaveLength(24);
      expect(first.nextCursor).toBe('2026-12-04T03:00:00.000Z|post-2');
      const last = await service.getAnonymousPostsPage('circle-1', 'user-1', first.nextCursor!);
      expect(last.items.map((post) => post.id)).toEqual(['post-1']);
      expect(last.nextCursor).toBeNull();
      expect(mockPrisma.anonymousPost.findMany).toHaveBeenLastCalledWith(expect.objectContaining({
        where: { circleId: 'circle-1', OR: [{ postedAt: { lt: postedAt } }, { postedAt, id: { lt: 'post-2' } }] },
        orderBy: [{ postedAt: 'desc' }, { id: 'desc' }],
        take: 25,
      }));
    });

    it('rejects malformed anonymous post cursors before fetching posts', async () => {
      await expect(service.getAnonymousPostsPage('circle-1', 'user-1', 'invalid|post-1')).rejects.toThrow(BadRequestException);
      expect(mockPrisma.anonymousPost.findMany).not.toHaveBeenCalled();
    });

    it('should toggle reaction on anonymous post and broadcast update', async () => {
      mockPrisma.circleMember.findUnique.mockResolvedValue(member);
      mockPrisma.anonymousPost.findFirst.mockResolvedValue({ id: 'post-1', circleId: 'circle-1' });
      mockPrisma.anonymousPostReaction.findUnique.mockResolvedValue(null);
      mockPrisma.anonymousPostReaction.deleteMany.mockResolvedValue({ count: 0 });
      mockPrisma.anonymousPostReaction.create.mockResolvedValue({ id: 'rx-1', postId: 'post-1', userId: 'user-1', emoji: '❤️' });
      mockPrisma.anonymousPostReaction.findMany.mockResolvedValue([
        { emoji: '❤️', userId: 'user-1' },
      ]);

      const res = await service.toggleAnonymousPostReaction('circle-1', 'post-1', 'user-1', '❤️');
      expect(mockPrisma.$transaction).toHaveBeenCalledWith(expect.any(Function), { isolationLevel: 'Serializable' });
      expect(mockPrisma.anonymousPostReaction.deleteMany).toHaveBeenCalledWith({
        where: { postId: 'post-1', userId: 'user-1' },
      });
      expect(res.userReacted).toBe(true);
      expect(res.reactions).toEqual([{ emoji: '❤️', count: 1 }]);
      expect(mockChatGateway.broadcastAnonymousPostReaction).toHaveBeenCalledWith(
        'circle-1',
        expect.objectContaining({ postId: 'post-1', action: 'ADDED' })
      );
    });

    it('should enforce 1 reaction per user: remove old reaction when choosing a new emoji', async () => {
      mockPrisma.circleMember.findUnique.mockResolvedValue(member);
      mockPrisma.anonymousPost.findFirst.mockResolvedValue({ id: 'post-1', circleId: 'circle-1' });
      // User doesn't have 🔥 yet, but previously had ❤️
      mockPrisma.anonymousPostReaction.findUnique.mockResolvedValue(null);
      mockPrisma.anonymousPostReaction.deleteMany.mockResolvedValue({ count: 1 });
      mockPrisma.anonymousPostReaction.create.mockResolvedValue({ id: 'rx-2', postId: 'post-1', userId: 'user-1', emoji: '🔥' });
      mockPrisma.anonymousPostReaction.findMany.mockResolvedValue([
        { emoji: '🔥', userId: 'user-1' },
      ]);

      const res = await service.toggleAnonymousPostReaction('circle-1', 'post-1', 'user-1', '🔥');
      expect(mockPrisma.anonymousPostReaction.deleteMany).toHaveBeenCalledWith({
        where: { postId: 'post-1', userId: 'user-1' },
      });
      expect(res.userReacted).toBe(true);
      expect(res.toggledEmoji).toBe('🔥');
      expect(res.reactions).toEqual([{ emoji: '🔥', count: 1 }]);
    });

    it('should unreact when clicking the currently active emoji', async () => {
      mockPrisma.circleMember.findUnique.mockResolvedValue(member);
      mockPrisma.anonymousPost.findFirst.mockResolvedValue({ id: 'post-1', circleId: 'circle-1' });
      // User already has ❤️
      mockPrisma.anonymousPostReaction.findUnique.mockResolvedValue({ id: 'rx-1', postId: 'post-1', userId: 'user-1', emoji: '❤️' });
      mockPrisma.anonymousPostReaction.delete.mockResolvedValue({ id: 'rx-1' });
      mockPrisma.anonymousPostReaction.findMany.mockResolvedValue([]);

      const res = await service.toggleAnonymousPostReaction('circle-1', 'post-1', 'user-1', '❤️');
      expect(mockPrisma.anonymousPostReaction.delete).toHaveBeenCalledWith({
        where: { id: 'rx-1' },
      });
      expect(res.userReacted).toBe(false);
      expect(res.reactions).toEqual([]);
      expect(mockChatGateway.broadcastAnonymousPostReaction).toHaveBeenCalledWith(
        'circle-1',
        expect.objectContaining({ postId: 'post-1', action: 'REMOVED' })
      );
    });
  });

  // ===========================================================================
  // 4. GROUP CALENDAR & REMINDERS (UC17)
  // ===========================================================================
  describe('Group Calendar & Reminders (UC17)', () => {
    const member = {
      id: 'mem-1',
      circleId: 'circle-1',
      userId: 'user-1',
      role: 'MEMBER',
      user: {
        profile: {
          displayName: 'Bình',
        },
      },
    };

    it('should create calendar event with location and time, and broadcast to chat channel', async () => {
      mockPrisma.circleMember.findUnique.mockResolvedValue(member);
      mockPrisma.channel.findFirst.mockResolvedValue({ id: 'chan-1', circleId: 'circle-1' });
      mockPrisma.message.create.mockResolvedValue({
        id: 'msg-cal-1',
        channelId: 'chan-1',
        memberId: 'mem-1',
        type: 'TEXT',
        content: '[CALENDAR_EVENT]:{"type":"CALENDAR_EVENT"}',
        sentAt: new Date(),
        updatedAt: new Date(),
      });
      const futureStart = new Date(Date.now() + 86400000).toISOString();
      const futureEnd = new Date(Date.now() + 90000000).toISOString();

      mockPrisma.calendarEvent.create.mockResolvedValue({
        id: 'event-1',
        eventTitle: 'Họp đồ án tốt nghiệp',
        location: 'Phòng B204',
        startTime: new Date(futureStart),
        endTime: new Date(futureEnd),
      });

      const res = await service.createCalendarEvent('circle-1', 'user-1', {
        eventTitle: 'Họp đồ án tốt nghiệp',
        location: 'Phòng B204',
        startTime: futureStart,
        endTime: futureEnd,
      });

      expect(res.id).toBe('event-1');
      expect(mockPrisma.channel.findFirst).toHaveBeenCalledWith({
        where: { circleId: 'circle-1' },
        orderBy: { createdAt: 'asc' },
      });
      expect(mockPrisma.message.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            channelId: 'chan-1',
            memberId: 'mem-1',
            type: 'TEXT',
            content: expect.stringContaining('[CALENDAR_EVENT]:'),
          }),
        }),
      );
      expect(mockChatGateway.broadcastNewMessage).toHaveBeenCalledWith(
        'chan-1',
        expect.objectContaining({ id: 'msg-cal-1' }),
      );
    });

    it('should reject creating EVENT in the past', async () => {
      mockPrisma.circleMember.findUnique.mockResolvedValue(member);
      const pastStart = new Date(Date.now() - 3600000).toISOString();

      await expect(
        service.createCalendarEvent('circle-1', 'user-1', {
          eventType: 'EVENT' as any,
          eventTitle: 'Họp quá khứ',
          startTime: pastStart,
        }),
      ).rejects.toThrow(BadRequestException);
    });

    it('should create REMINDER in future without location/endTime/RSVP and reject past REMINDER', async () => {
      mockPrisma.circleMember.findUnique.mockResolvedValue(member);
      const futureRemind = new Date(Date.now() + 7200000).toISOString();
      mockPrisma.calendarEvent.create.mockResolvedValue({
        id: 'rem-1',
        circleId: 'circle-1',
        eventType: 'REMINDER',
        eventTitle: 'Đóng quỹ nhóm',
        startTime: new Date(futureRemind),
        endTime: null,
        reminderTime: new Date(futureRemind),
        isAllDay: false,
      });

      const res = await service.createCalendarEvent('circle-1', 'user-1', {
        eventType: 'REMINDER' as any,
        eventTitle: 'Đóng quỹ nhóm',
        startTime: futureRemind,
        location: 'Phòng B204',
      });
      expect(res.id).toBe('rem-1');
      expect(mockPrisma.calendarEvent.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            eventType: 'REMINDER',
            location: 'Phòng B204',
            endTime: null,
            isAllDay: false,
          }),
        }),
      );

      await expect(
        service.createCalendarEvent('circle-1', 'user-1', {
          eventType: 'REMINDER' as any,
          eventTitle: 'Quá hạn',
          startTime: new Date(Date.now() - 60000).toISOString(),
        }),
      ).rejects.toThrow(BadRequestException);
    });

    it('should create ANNIVERSARY as all-day without reminder/location/RSVP and block cancel', async () => {
      mockPrisma.circleMember.findUnique.mockResolvedValue(member);
      const annDate = '2025-05-15T00:00:00.000Z';
      mockPrisma.calendarEvent.create.mockResolvedValue({
        id: 'ann-1',
        circleId: 'circle-1',
        eventType: 'ANNIVERSARY',
        eventTitle: 'Ngày thành lập nhóm',
        startTime: new Date(annDate),
        endTime: null,
        reminderTime: null,
        isAllDay: true,
      });

      const res = await service.createCalendarEvent('circle-1', 'user-1', {
        eventType: 'ANNIVERSARY' as any,
        eventTitle: 'Ngày thành lập nhóm',
        startTime: annDate,
      });
      expect(res.id).toBe('ann-1');

      mockPrisma.calendarEvent.findFirst.mockResolvedValue({
        id: 'ann-1',
        circleId: 'circle-1',
        eventType: 'ANNIVERSARY',
        createdById: 'mem-1',
      });
      await expect(service.cancelCalendarEvent('circle-1', 'ann-1', 'user-1')).rejects.toThrow(
        BadRequestException,
      );
    });

    it('should throw BadRequestException when endTime <= startTime on create', async () => {
      mockPrisma.circleMember.findUnique.mockResolvedValue(member);
      const futureStart = new Date(Date.now() + 86400000);
      const invalidEnd = new Date(futureStart.getTime() - 1000);

      await expect(
        service.createCalendarEvent('circle-1', 'user-1', {
          eventTitle: 'Họp giờ sai',
          startTime: futureStart.toISOString(),
          endTime: invalidEnd.toISOString(),
        }),
      ).rejects.toThrow('Thời gian kết thúc phải lớn hơn thời gian bắt đầu');
    });

    it('should throw BadRequestException when endTime <= startTime on update', async () => {
      mockPrisma.circleMember.findUnique.mockResolvedValue(member);
      const futureStart = new Date(Date.now() + 86400000);
      mockPrisma.calendarEvent.findFirst.mockResolvedValue({
        id: 'event-1',
        circleId: 'circle-1',
        createdById: 'mem-1',
        startTime: futureStart,
        endTime: null,
      });

      const earlierEnd = new Date(futureStart.getTime() - 60000).toISOString();

      await expect(
        service.updateCalendarEvent('circle-1', 'event-1', 'user-1', {
          endTime: earlierEnd,
        }),
      ).rejects.toThrow('Thời gian kết thúc phải lớn hơn thời gian bắt đầu');
    });

    it('should list calendar events in circle', async () => {
      mockPrisma.circleMember.findUnique.mockResolvedValue(member);
      const events = [{ id: 'event-1', eventTitle: 'Họp nhóm' }];
      mockPrisma.calendarEvent.findMany.mockResolvedValue(events);

      const res = await service.getCalendarEvents('circle-1', 'user-1');
      expect(res).toEqual(events);
    });

    it('should cancel event and mark isCancelled true', async () => {
      mockPrisma.circleMember.findUnique.mockResolvedValue(member);
      mockPrisma.calendarEvent.findFirst.mockResolvedValue({
        id: 'event-1',
        circleId: 'circle-1',
        createdById: 'mem-1',
        isCancelled: false,
      });
      mockPrisma.calendarEvent.update.mockResolvedValue({
        id: 'event-1',
        isCancelled: true,
      });

      const res = await service.cancelCalendarEvent('circle-1', 'event-1', 'user-1');
      expect(res.isCancelled).toBe(true);
    });

    it('should delete event if user is creator', async () => {
      mockPrisma.circleMember.findUnique.mockResolvedValue(member);
      mockPrisma.calendarEvent.findFirst.mockResolvedValue({
        id: 'event-1',
        circleId: 'circle-1',
        createdById: 'mem-1',
      });
      mockPrisma.calendarEvent.delete.mockResolvedValue({ id: 'event-1' });

      const res = await service.deleteCalendarEvent('circle-1', 'event-1', 'user-1');
      expect(res).toEqual({ success: true });
    });

    it('should forbid non-creator non-owner member and allow circle OWNER to update, cancel, and delete an event', async () => {
      const otherMember = { id: 'mem-2', circleId: 'circle-1', userId: 'user-2', role: 'MEMBER' };
      const ownerMember = { id: 'mem-owner', circleId: 'circle-1', userId: 'user-owner', role: 'OWNER' };
      const futureStart = new Date(Date.now() + 86400000);
      mockPrisma.calendarEvent.findFirst.mockResolvedValue({
        id: 'event-1',
        circleId: 'circle-1',
        createdById: 'mem-1',
        eventType: 'EVENT',
        startTime: futureStart,
        isCancelled: false,
      });

      mockPrisma.circleMember.findUnique.mockResolvedValue(otherMember);
      await expect(
        service.updateCalendarEvent('circle-1', 'event-1', 'user-2', { eventTitle: 'Nope' }),
      ).rejects.toThrow(ForbiddenException);
      await expect(
        service.cancelCalendarEvent('circle-1', 'event-1', 'user-2'),
      ).rejects.toThrow(ForbiddenException);
      await expect(
        service.deleteCalendarEvent('circle-1', 'event-1', 'user-2'),
      ).rejects.toThrow(ForbiddenException);

      mockPrisma.circleMember.findUnique.mockResolvedValue(ownerMember);
      mockPrisma.calendarEvent.update.mockResolvedValue({
        id: 'event-1',
        eventTitle: 'Updated by owner',
        isCancelled: true,
      });
      mockPrisma.calendarEvent.delete.mockResolvedValue({ id: 'event-1' });

      const updated = await service.updateCalendarEvent('circle-1', 'event-1', 'user-owner', {
        eventTitle: 'Updated by owner',
      });
      expect(updated.eventTitle).toBe('Updated by owner');

      const cancelled = await service.cancelCalendarEvent('circle-1', 'event-1', 'user-owner');
      expect(cancelled.isCancelled).toBe(true);

      const deleted = await service.deleteCalendarEvent('circle-1', 'event-1', 'user-owner');
      expect(deleted).toEqual({ success: true });
    });
    it('should respond to event RSVP and broadcast socket event', async () => {
      mockPrisma.circleMember.findUnique.mockResolvedValue(member);
      mockPrisma.calendarEvent.findFirst.mockResolvedValue({
        id: 'event-1',
        circleId: 'circle-1',
        startTime: new Date(Date.now() + 86400000),
      });
      const now = new Date();
      mockPrisma.calendarEventRsvp.upsert.mockResolvedValue({
        id: 'rsvp-1',
        eventId: 'event-1',
        userId: 'user-1',
        status: 'YES',
        createdAt: now,
        updatedAt: now,
        user: {
          id: 'user-1',
          email: 'user1@circle.local',
          profile: { displayName: 'User One', avatarUrl: null },
        },
      });
      mockPrisma.calendarEvent.findUnique.mockResolvedValue({
        id: 'event-1',
        circleId: 'circle-1',
        eventTitle: 'Họp nhóm',
        rsvps: [
          {
            id: 'rsvp-1',
            userId: 'user-1',
            status: 'YES',
            user: { profile: { displayName: 'User One' } },
          },
        ],
      });

      const res = await service.respondEventRsvp('circle-1', 'event-1', 'user-1', {
        status: 'YES' as any,
      });

      expect(res.id).toBe('rsvp-1');
      expect(res.user).toEqual({
        id: 'user-1',
        profile: { displayName: 'User One', avatarUrl: null },
      });
      expect(res.user).not.toHaveProperty('email');
      expect(mockPrisma.calendarEventRsvp.upsert).toHaveBeenCalledWith(
        expect.objectContaining({
          where: {
            eventId_userId_occurrenceDate: {
              eventId: 'event-1',
              userId: 'user-1',
              occurrenceDate: expect.stringMatching(/^\d{4}-\d{2}-\d{2}$/),
            },
          },
          update: { status: 'YES' },
          create: {
            eventId: 'event-1',
            userId: 'user-1',
            occurrenceDate: expect.stringMatching(/^\d{4}-\d{2}-\d{2}$/),
            status: 'YES',
          },
          include: {
            user: {
              select: {
                id: true,
                email: true,
                profile: { select: { displayName: true, avatarUrl: true } },
              },
            },
          },
        }),
      );
      expect(mockChatGateway.broadcastCalendarEventRsvp).toHaveBeenCalledWith(
        'circle-1',
        expect.objectContaining({
          eventId: 'event-1',
          circleId: 'circle-1',
          rsvps: expect.objectContaining({
            yesCount: 1,
            noCount: 0,
            maybeCount: 0,
          }),
        }),
      );
    });

    it('updates only the original card when a member changes RSVP twice', async () => {
      const channel = { id: 'event-channel', circleId: 'circle-1' };
      const startTime = new Date(Date.now() + 86_400_000);
      const event = { id: 'event-1', circleId: 'circle-1', eventTitle: 'Team planning', startTime, rsvps: [] };
      const prefix = '[CALENDAR_EVENT]:';
      const original = {
        id: 'original-card',
        channel,
        content: prefix + JSON.stringify({ type: 'CALENDAR_EVENT', eventId: event.id, action: 'CREATED' }),
      };
      mockPrisma.circleMember.findUnique.mockResolvedValue(member);
      mockPrisma.calendarEvent.findFirst.mockResolvedValue(event);
      mockPrisma.calendarEvent.findUnique.mockResolvedValue(event);
      mockPrisma.calendarEventRsvp.upsert.mockImplementation(({ update }: { update: { status: string } }) =>
        Promise.resolve({
          id: 'rsvp-1',
          eventId: event.id,
          userId: 'user-1',
          status: update.status,
          createdAt: startTime,
          updatedAt: startTime,
        }),
      );
      mockPrisma.message.findFirst.mockResolvedValue(original);
      mockPrisma.message.update.mockImplementation(({ where, data }: { where: { id: string }; data: { content: string } }) =>
        Promise.resolve({ ...original, id: where.id, content: data.content }),
      );
      mockPrisma.message.create.mockImplementation(({ data }: { data: { content: string } }) => Promise.resolve(data));

      await service.respondEventRsvp('circle-1', event.id, 'user-1', { status: 'YES' as any });
      await service.respondEventRsvp('circle-1', event.id, 'user-1', { status: 'NO' as any });

      expect(mockPrisma.message.findFirst).toHaveBeenCalledTimes(2);
      for (const [query] of mockPrisma.message.findFirst.mock.calls) {
        expect(query.where).toMatchObject({
          channel: { circleId: 'circle-1' },
          deletedAt: null,
          content: { startsWith: prefix, contains: '"eventId":"event-1"' },
          AND: [{ content: { contains: '"action":"CREATED"' } }],
        });
      }
      for (const [index, status] of ['YES', 'NO'].entries()) {
        expect(mockPrisma.message.update).toHaveBeenNthCalledWith(
          index + 1,
          expect.objectContaining({
            where: { id: original.id },
            data: expect.objectContaining({
              content: expect.stringContaining(`"lastRsvpStatus":"${status}"`),
            }),
          }),
        );
      }
      expect(mockPrisma.message.create).not.toHaveBeenCalled();
    });

it('should throw BadRequestException if event has already started when responding RSVP', async () => {
      mockPrisma.circleMember.findUnique.mockResolvedValue(member);
      mockPrisma.calendarEvent.findFirst.mockResolvedValue({
        id: 'event-1',
        circleId: 'circle-1',
        startTime: new Date(Date.now() - 3600000), // 1 hour ago
      });

      await expect(
        service.respondEventRsvp('circle-1', 'event-1', 'user-1', {
          status: 'YES' as any,
        }),
      ).rejects.toThrow(BadRequestException);
    });

    it('should allow RSVP and cancel when event is ongoing (started but not yet ended)', async () => {
      const startTime = new Date(Date.now() - 3600000);
      const endTime = new Date(Date.now() + 7200000);
      mockPrisma.circleMember.findUnique.mockResolvedValue(member);
      mockPrisma.calendarEvent.findFirst.mockResolvedValue({
        id: 'event-ongoing',
        circleId: 'circle-1',
        createdById: 'mem-1',
        eventType: 'EVENT',
        startTime,
        endTime,
        isCancelled: false,
      });
      const now = new Date();
      mockPrisma.calendarEventRsvp.upsert.mockResolvedValue({
        id: 'rsvp-ongoing',
        eventId: 'event-ongoing',
        userId: 'user-1',
        status: 'YES',
        createdAt: now,
        updatedAt: now,
        user: { id: 'user-1', email: 'u1@c.local', profile: { displayName: 'U1', avatarUrl: null } },
      });
      mockPrisma.calendarEvent.findUnique.mockResolvedValue({
        id: 'event-ongoing',
        circleId: 'circle-1',
        eventTitle: 'Ongoing Event',
        startTime,
        endTime,
        rsvps: [{ id: 'rsvp-ongoing', userId: 'user-1', status: 'YES', user: { profile: { displayName: 'U1' } } }],
      });
      mockPrisma.calendarEvent.update.mockResolvedValue({
        id: 'event-ongoing',
        isCancelled: true,
      });

      const rsvpRes = await service.respondEventRsvp('circle-1', 'event-ongoing', 'user-1', {
        status: 'YES' as any,
      });
      expect(rsvpRes.id).toBe('rsvp-ongoing');

      const cancelRes = await service.cancelCalendarEvent('circle-1', 'event-ongoing', 'user-1');
      expect(cancelRes.isCancelled).toBe(true);
    });

    it('should normalize occurrenceDate to event start VN date key for non-recurring events', async () => {
      const startTime = new Date('2027-03-15T10:00:00.000Z');
      const endTime = new Date('2027-03-15T12:00:00.000Z');
      const now = new Date();
      mockPrisma.circleMember.findUnique.mockResolvedValue(member);
      mockPrisma.calendarEvent.findFirst.mockResolvedValue({
        id: 'event-single',
        circleId: 'circle-1',
        eventType: 'EVENT',
        startTime,
        endTime,
        description: 'No recurrence',
        isCancelled: false,
      });
      mockPrisma.calendarEventRsvp.upsert.mockResolvedValue({
        id: 'rsvp-single',
        eventId: 'event-single',
        userId: 'user-1',
        status: 'YES',
        createdAt: now,
        updatedAt: now,
        user: { id: 'user-1', email: 'u1@c.local', profile: { displayName: 'U1', avatarUrl: null } },
      });
      mockPrisma.calendarEvent.findUnique.mockResolvedValue({
        id: 'event-single',
        circleId: 'circle-1',
        eventTitle: 'Single Event',
        startTime,
        endTime,
        rsvps: [],
      });

      await service.respondEventRsvp('circle-1', 'event-single', 'user-1', {
        status: 'YES' as any,
        occurrenceDate: '2027-03-20',
      });

      expect(mockPrisma.calendarEventRsvp.upsert).toHaveBeenCalledWith(
        expect.objectContaining({
          where: {
            eventId_userId_occurrenceDate: {
              eventId: 'event-single',
              userId: 'user-1',
              occurrenceDate: '2027-03-15',
            },
          },
          create: expect.objectContaining({
            occurrenceDate: '2027-03-15',
          }),
        }),
      );
    });

    it('should throw BadRequestException if event is cancelled or not EVENT type when responding RSVP', async () => {
      mockPrisma.circleMember.findUnique.mockResolvedValue(member);
      mockPrisma.calendarEvent.findFirst.mockResolvedValueOnce({
        id: 'event-cancelled',
        circleId: 'circle-1',
        eventType: 'EVENT',
        isCancelled: true,
        startTime: new Date(Date.now() + 86400000),
      });
      await expect(
        service.respondEventRsvp('circle-1', 'event-cancelled', 'user-1', { status: 'YES' as any }),
      ).rejects.toThrow(BadRequestException);

      mockPrisma.calendarEvent.findFirst.mockResolvedValueOnce({
        id: 'rem-1',
        circleId: 'circle-1',
        eventType: 'REMINDER',
        isCancelled: false,
        startTime: new Date(Date.now() + 86400000),
      });
      await expect(
        service.respondEventRsvp('circle-1', 'rem-1', 'user-1', { status: 'YES' as any }),
      ).rejects.toThrow(BadRequestException);
    });

    it('should throw NotFoundException if event does not exist when responding RSVP', async () => {
      mockPrisma.circleMember.findUnique.mockResolvedValue(member);
      mockPrisma.calendarEvent.findFirst.mockResolvedValue(null);

      await expect(
        service.respondEventRsvp('circle-1', 'event-not-found', 'user-1', {
          status: 'NO' as any,
        }),
      ).rejects.toThrow();
    });

    it('should return upcoming calendar events', async () => {
      mockPrisma.circleMember.findUnique.mockResolvedValue(member);
      mockPrisma.calendarEvent.findMany.mockResolvedValue([
        { id: 'ev-upcoming-1', eventTitle: 'Họp nhóm CIRCLE', startTime: new Date(Date.now() + 86400000) },
      ]);

      const upcoming = await service.getUpcomingCalendarEvents('circle-1', 'user-1');
      expect(upcoming).toHaveLength(1);
      expect(upcoming[0]!.eventTitle).toBe('Họp nhóm CIRCLE');
    });

    it('should share calendar event into general chat channel', async () => {
      mockPrisma.circleMember.findUnique.mockResolvedValue(member);
      mockPrisma.calendarEvent.findFirst.mockResolvedValue({
        id: 'event-1',
        circleId: 'circle-1',
        eventTitle: 'Buổi thuyết trình',
        startTime: new Date(),
        rsvps: [],
      });
      mockPrisma.channel.findFirst.mockResolvedValue({ id: 'chan-1' });
      mockPrisma.message.create.mockResolvedValue({ id: 'msg-1', createdAt: new Date(), updatedAt: new Date(), sender: { user: { profile: { displayName: 'User 1' } } }, reactions: [] });

      const res = await service.shareCalendarEventToChat('circle-1', 'event-1', 'user-1');
      expect(res).toEqual({ success: true });
      expect(mockPrisma.message.create).toHaveBeenCalled();
    });
  });

  // ===========================================================================
  // 5. PLANNING SHEET (UC18)
  // ===========================================================================
  describe('Planning Sheet (UC18)', () => {
    const member = { id: 'mem-1', circleId: 'circle-1', userId: 'user-1', role: 'MEMBER' };

    it.each([
      {
        locale: 'vi' as const,
        dateColumn: 'Ngày',
        otherDateColumn: 'Date',
        location: 'TP.HCM → Vũng Tàu',
      },
      {
        locale: 'en' as const,
        dateColumn: 'Date',
        otherDateColumn: 'Ngày',
        location: 'Ho Chi Minh City → Vung Tau',
      },
    ])('creates localized template content for $locale', async ({
      locale,
      dateColumn,
      otherDateColumn,
      location,
    }) => {
      mockPrisma.circleMember.findUnique.mockResolvedValue(member);
      mockPrisma.planningSheet.create.mockResolvedValue({
        id: 'sheet-1',
        title: 'Activity Itinerary',
      });
      mockPrisma.sheetColumn.create.mockResolvedValue({ id: 'col-1' });
      mockPrisma.sheetRow.create.mockResolvedValue({ id: 'row-1' });
      mockPrisma.sheetCell.create.mockResolvedValue({ id: 'cell-1' });
      mockPrisma.planningSheet.findFirst.mockResolvedValue({
        id: 'sheet-1',
        title: 'Activity Itinerary',
        columns: [],
        rows: [],
      });

      await service.createPlanningSheet('circle-1', 'user-1', {
        title: 'Activity Itinerary',
        templateType: 'trip',
        locale,
      });

      const columnTitles = mockPrisma.sheetColumn.create.mock.calls.map(
        (call: [{ data: { columnTitle: string } }]) => call[0].data.columnTitle,
      );
      const cellValues = mockPrisma.sheetCell.create.mock.calls.map(
        (call: [{ data: { cellValue: string } }]) => call[0].data.cellValue,
      );

      expect(columnTitles).toContain(dateColumn);
      expect(columnTitles).not.toContain(otherDateColumn);
      expect(cellValues).toContain(location);
      expect(cellValues).toContain('450000');
      expect([...columnTitles, ...cellValues].every(
        (value: string) => !value.includes(' / '),
      )).toBe(true);
    });

    it('should create planning sheet with columns and initial cells', async () => {
      mockPrisma.circleMember.findUnique.mockResolvedValue(member);
      mockPrisma.planningSheet.create.mockResolvedValue({ id: 'sheet-1', title: 'Kế hoạch Tuần 10' });
      mockPrisma.sheetColumn.create.mockResolvedValue({ id: 'col-1' });
      mockPrisma.sheetRow.create.mockResolvedValue({ id: 'row-1' });
      mockPrisma.sheetCell.create.mockResolvedValue({ id: 'cell-1' });

      mockPrisma.planningSheet.findFirst.mockResolvedValue({
        id: 'sheet-1',
        title: 'Kế hoạch Tuần 10',
        columns: [{ id: 'col-1', columnTitle: 'Nhiệm vụ', columnIndex: 0 }],
        rows: [{ id: 'row-1', rowIndex: 0, cells: [] }],
      });

      const res = await service.createPlanningSheet('circle-1', 'user-1', {
        title: 'Kế hoạch Tuần 10',
      });

      expect(res.id).toBe('sheet-1');
      expect(mockChatGateway.broadcastSheetStructureUpdated).toHaveBeenCalledWith('circle-1', expect.any(Object));
    });

    it('should update cell value and broadcast event', async () => {
      mockPrisma.circleMember.findUnique.mockResolvedValue(member);
      mockPrisma.planningSheet.findFirst.mockResolvedValue({ id: 'sheet-1', circleId: 'circle-1' });
      mockPrisma.sheetCell.findUnique.mockResolvedValue({
        id: 'cell-1',
        row: { sheetId: 'sheet-1' },
      });
      mockPrisma.sheetCell.update.mockResolvedValue({
        id: 'cell-1',
        cellValue: 'Đang triển khai',
        lastEditedBy: { id: 'mem-1' },
      });

      const res = await service.updateSheetCell('circle-1', 'sheet-1', 'cell-1', 'user-1', {
        cellValue: 'Đang triển khai',
      });

      expect(res.cellValue).toBe('Đang triển khai');
      expect(mockChatGateway.broadcastSheetCellUpdated).toHaveBeenCalledWith('circle-1', expect.objectContaining({
        cellValue: 'Đang triển khai',
      }));
    });

    it('should reject cross-circle planning sheet mutations with NotFoundException', async () => {
      mockPrisma.circleMember.findUnique.mockResolvedValue(member);
      mockPrisma.planningSheet.findFirst.mockResolvedValue(null);

      await expect(
        service.updateSheetColumn('circle-1', 'other-circle-sheet', 'col-1', 'user-1', { columnTitle: 'Hacked' }),
      ).rejects.toThrow(NotFoundException);
      await expect(
        service.deleteSheetColumn('circle-1', 'other-circle-sheet', 'col-1', 'user-1'),
      ).rejects.toThrow(NotFoundException);
      await expect(
        service.deleteSheetRow('circle-1', 'other-circle-sheet', 'row-1', 'user-1'),
      ).rejects.toThrow(NotFoundException);
      await expect(
        service.updateSheetCell('circle-1', 'other-circle-sheet', 'cell-1', 'user-1', { cellValue: 'x' }),
      ).rejects.toThrow(NotFoundException);

      expect(mockPrisma.planningSheet.findFirst).toHaveBeenCalledTimes(4);
      expect(mockPrisma.$transaction).not.toHaveBeenCalled();
    });

    it('should reorder sheet columns with two-phase index assignment and log the action', async () => {
      mockPrisma.circleMember.findUnique.mockResolvedValue(member);
      const sheetShape = {
        id: 'sheet-1',
        circleId: 'circle-1',
        title: 'Kế hoạch',
        templateType: 'custom',
        createdById: 'mem-1',
        columns: [
          { id: 'col-1', columnTitle: 'A', columnIndex: 0, columnType: 'text' },
          { id: 'col-2', columnTitle: 'B', columnIndex: 1, columnType: 'text' },
          { id: 'col-3', columnTitle: 'C', columnIndex: 2, columnType: 'text' },
        ],
        rows: [],
      };
      mockPrisma.planningSheet.findFirst.mockResolvedValue(sheetShape);
      mockPrisma.sheetColumn.update.mockResolvedValue({});

      await service.reorderSheetColumns('circle-1', 'sheet-1', 'user-1', {
        columnIds: ['col-3', 'col-1', 'col-2'],
      });

      const updates = mockPrisma.sheetColumn.update.mock.calls.map(
        (call: [{ where: { id: string }; data: { columnIndex: number } }]) => [
          call[0].where.id,
          call[0].data.columnIndex,
        ],
      );
      // Phase 1 parks every column at a negative index (unique constraint),
      // phase 2 assigns the final order col-3=0, col-1=1, col-2=2.
      expect(updates).toEqual([
        ['col-3', -1],
        ['col-1', -2],
        ['col-2', -3],
        ['col-3', 0],
        ['col-1', 1],
        ['col-2', 2],
      ]);
      expect(mockPrisma.collabActivityLog.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({ action: 'SHEET_COLUMNS_REORDERED' }),
        }),
      );
      expect(mockChatGateway.broadcastSheetStructureUpdated).toHaveBeenCalled();
    });

    it('should reject a reorder that is not an exact permutation of the sheet columns', async () => {
      mockPrisma.circleMember.findUnique.mockResolvedValue(member);
      mockPrisma.planningSheet.findFirst.mockResolvedValue({
        id: 'sheet-1',
        circleId: 'circle-1',
        columns: [
          { id: 'col-1', columnIndex: 0 },
          { id: 'col-2', columnIndex: 1 },
        ],
        rows: [],
      });

      await expect(
        service.reorderSheetColumns('circle-1', 'sheet-1', 'user-1', {
          columnIds: ['col-1', 'col-1'],
        }),
      ).rejects.toThrow('Thứ tự cột không hợp lệ');
      await expect(
        service.reorderSheetColumns('circle-1', 'sheet-1', 'user-1', {
          columnIds: ['col-1'],
        }),
      ).rejects.toThrow('Thứ tự cột không hợp lệ');
      expect(mockPrisma.sheetColumn.update).not.toHaveBeenCalled();
    });

    it('should validate the reorder against the column set read inside the transaction (concurrent add/remove)', async () => {
      mockPrisma.circleMember.findUnique.mockResolvedValue(member);
      // Simulates a concurrent column add: by the time the transaction
      // reads the sheet, a fourth column exists that the reorder request
      // (built from the older 3-column snapshot) does not include.
      mockPrisma.planningSheet.findFirst.mockResolvedValue({
        id: 'sheet-1',
        circleId: 'circle-1',
        columns: [
          { id: 'col-1', columnIndex: 0 },
          { id: 'col-2', columnIndex: 1 },
          { id: 'col-3', columnIndex: 2 },
          { id: 'col-4', columnIndex: 3 },
        ],
        rows: [],
      });

      await expect(
        service.reorderSheetColumns('circle-1', 'sheet-1', 'user-1', {
          columnIds: ['col-3', 'col-1', 'col-2'],
        }),
      ).rejects.toThrow('Thứ tự cột không hợp lệ');
      expect(mockPrisma.$transaction).toHaveBeenCalledWith(expect.any(Function), {
        isolationLevel: 'Serializable',
      });
      expect(mockPrisma.sheetColumn.update).not.toHaveBeenCalled();
    });

    it('should surface a serialization conflict during reorder as a retryable ConflictException', async () => {
      mockPrisma.circleMember.findUnique.mockResolvedValue(member);
      const { Prisma } = require('@prisma/client');
      mockPrisma.$transaction.mockRejectedValueOnce(
        new Prisma.PrismaClientKnownRequestError('conflict', { code: 'P2034', clientVersion: 'test' }),
      );

      await expect(
        service.reorderSheetColumns('circle-1', 'sheet-1', 'user-1', {
          columnIds: ['col-2', 'col-1'],
        }),
      ).rejects.toThrow('Bảng kế hoạch vừa thay đổi. Vui lòng thử lại.');
    });

    it('should delete planning sheet if owner or creator', async () => {
      mockPrisma.circleMember.findUnique.mockResolvedValue(member);
      mockPrisma.planningSheet.findFirst.mockResolvedValue({
        id: 'sheet-1',
        circleId: 'circle-1',
        createdById: 'mem-1',
      });
      mockPrisma.planningSheet.delete.mockResolvedValue({ id: 'sheet-1' });

      const res = await service.deletePlanningSheet('circle-1', 'sheet-1', 'user-1');
      expect(res).toEqual({ success: true });
    });
  });

  // ===========================================================================
  // 6. LIVE LOCATION SHARING (UC19)
  // ===========================================================================
  describe('Live Location Sharing (UC19)', () => {
    const member = { id: 'mem-1', circleId: 'circle-1', userId: 'user-1', role: 'MEMBER' };

    it('should start live location sharing and broadcast update', async () => {
      mockPrisma.circleMember.findUnique.mockResolvedValue(member);
      mockPrisma.liveLocationShare.findFirst.mockResolvedValue(null);
      mockPrisma.liveLocationShare.create.mockResolvedValue({
        id: 'loc-1',
        circleId: 'circle-1',
        memberId: 'mem-1',
        latitude: 10.762622,
        longitude: 106.660172,
        shareDuration: 30,
        isActive: true,
      });

      const res = await service.startLiveLocation('circle-1', 'user-1', {
        latitude: 10.762622,
        longitude: 106.660172,
        shareDuration: 30,
      });

      expect(res.isActive).toBe(true);
      expect(mockChatGateway.broadcastLiveLocationUpdated).toHaveBeenCalledWith('circle-1', expect.any(Object));
    });

    it('should update active live location', async () => {
      mockPrisma.circleMember.findUnique.mockResolvedValue(member);
      mockPrisma.liveLocationShare.findFirst.mockResolvedValue({
        id: 'loc-1',
        circleId: 'circle-1',
        memberId: 'mem-1',
        isActive: true,
        expiresAt: new Date(Date.now() + 100000),
      });
      mockPrisma.liveLocationShare.update.mockResolvedValue({
        id: 'loc-1',
        latitude: 10.777777,
        longitude: 106.688888,
      });

      const res = await service.updateLiveLocation('circle-1', 'user-1', {
        latitude: 10.777777,
        longitude: 106.688888,
      });

      expect(res.latitude).toBe(10.777777);
      expect(mockChatGateway.broadcastLiveLocationUpdated).toHaveBeenCalledWith('circle-1', expect.any(Object));
    });

    it('should stop live location sharing', async () => {
      mockPrisma.circleMember.findUnique.mockResolvedValue(member);
      mockPrisma.liveLocationShare.updateMany.mockResolvedValue({ count: 1 });

      const res = await service.stopLiveLocation('circle-1', 'user-1');

      expect(res).toEqual({ success: true, stopped: true });
      expect(mockChatGateway.broadcastLiveLocationStopped).toHaveBeenCalledWith('circle-1', {
        circleId: 'circle-1',
        memberId: 'mem-1',
      });
    });
  });

  // ===========================================================================
  // 7. GROUP POLL (UC15)
  // ===========================================================================
  describe('Group Poll (UC15)', () => {
    const member = { id: 'mem-1', circleId: 'circle-1', userId: 'user-1', role: 'MEMBER' };

    it('should create poll with options and broadcast', async () => {
      mockPrisma.circleMember.findUnique.mockResolvedValue(member);
      mockPrisma.groupPoll.create.mockResolvedValue({ id: 'poll-1' });
      mockPrisma.pollOption.create.mockResolvedValue({ id: 'opt-1' });

      mockPrisma.groupPoll.findFirst.mockResolvedValue({
        id: 'poll-1',
        question: 'Đi ăn ở đâu tối nay?',
        isClosed: false,
        options: [
          { id: 'opt-1', optionText: 'Lẩu Haidilao', orderIndex: 0, votes: [] },
          { id: 'opt-2', optionText: 'Nướng Gogi', orderIndex: 1, votes: [] },
        ],
        votes: [],
      });

      const res = await service.createPoll('circle-1', 'user-1', {
        question: 'Đi ăn ở đâu tối nay?',
        options: ['Lẩu Haidilao', 'Nướng Gogi'],
      });

      expect(res.id).toBe('poll-1');
      expect(mockChatGateway.broadcastPollCreated).toHaveBeenCalledWith('circle-1', expect.any(Object));
    });

    it('defaults the poll deadline to 7 days when the deadline is omitted', async () => {
      mockPrisma.circleMember.findUnique.mockResolvedValue(member);
      mockPrisma.groupPoll.create.mockResolvedValue({ id: 'poll-1' });
      mockPrisma.pollOption.create.mockResolvedValue({ id: 'opt-1' });
      mockPrisma.groupPoll.findFirst.mockResolvedValue({
        id: 'poll-1',
        question: 'Đi ăn ở đâu tối nay?',
        isClosed: false,
        options: [],
        votes: [],
      });

      const before = Date.now();
      await service.createPoll('circle-1', 'user-1', {
        question: 'Đi ăn ở đâu tối nay?',
        options: ['Lẩu Haidilao', 'Nướng Gogi'],
      });
      const after = Date.now();

      const createArg = mockPrisma.groupPoll.create.mock.calls[0]?.[0] as {
        data: { deadline: Date | null };
      };
      const sevenDaysMs = 7 * 24 * 60 * 60 * 1000;
      expect(createArg.data.deadline).toBeInstanceOf(Date);
      const deadlineMs = (createArg.data.deadline as Date).getTime();
      expect(deadlineMs).toBeGreaterThanOrEqual(before + sevenDaysMs - 1000);
      expect(deadlineMs).toBeLessThanOrEqual(after + sevenDaysMs + 1000);
    });

    it('keeps the poll open-ended when the deadline is explicitly null', async () => {
      mockPrisma.circleMember.findUnique.mockResolvedValue(member);
      mockPrisma.groupPoll.create.mockResolvedValue({ id: 'poll-1' });
      mockPrisma.pollOption.create.mockResolvedValue({ id: 'opt-1' });
      mockPrisma.groupPoll.findFirst.mockResolvedValue({
        id: 'poll-1',
        question: 'Đi ăn ở đâu tối nay?',
        isClosed: false,
        options: [],
        votes: [],
      });

      await service.createPoll('circle-1', 'user-1', {
        question: 'Đi ăn ở đâu tối nay?',
        options: ['Lẩu Haidilao', 'Nướng Gogi'],
        // CreatePollDto types deadline as string, but a JSON null still reaches
        // the service at runtime and must stay an open-ended poll.
        deadline: null as unknown as string,
      });

      const createArg = mockPrisma.groupPoll.create.mock.calls[0]?.[0] as {
        data: { deadline: Date | null };
      };
      expect(createArg.data.deadline).toBeNull();
    });

    it('should vote in poll and calculate percentages', async () => {
      mockPrisma.circleMember.findUnique.mockResolvedValue(member);
      mockPrisma.groupPoll.findFirst
        .mockResolvedValueOnce({
          id: 'poll-1',
          circleId: 'circle-1',
          isClosed: false,
          options: [{ id: 'opt-1' }, { id: 'opt-2' }],
        })
        .mockResolvedValueOnce({
          id: 'poll-1',
          question: 'Đi ăn ở đâu?',
          isClosed: false,
          options: [
            { id: 'opt-1', optionText: 'Lẩu', orderIndex: 0, votes: [{ id: 'v-1', memberId: 'mem-1' }] },
            { id: 'opt-2', optionText: 'Nướng', orderIndex: 1, votes: [] },
          ],
          votes: [{ id: 'v-1', memberId: 'mem-1', optionId: 'opt-1' }],
        });

      const res = await service.votePoll('circle-1', 'poll-1', 'user-1', { optionId: 'opt-1' });

      expect(mockPrisma.$transaction).toHaveBeenCalledWith(expect.any(Function), {
        isolationLevel: 'Serializable',
      });
      expect(res.totalVotes).toBe(1);
      expect(res.options?.[0]?.percentage).toBe(100);
      expect(res.userVotedOptionId).toBe('opt-1');
      expect(mockChatGateway.broadcastPollVoted).toHaveBeenCalledWith('circle-1', expect.any(Object));
    });

    it('changes an existing vote by replacing the previous ballot', async () => {
      mockPrisma.circleMember.findUnique.mockResolvedValue(member);
      mockPrisma.groupPoll.findFirst
        .mockResolvedValueOnce({
          id: 'poll-1',
          circleId: 'circle-1',
          isClosed: false,
          deadline: null,
          isMultipleChoice: false,
          options: [{ id: 'opt-1' }, { id: 'opt-2' }],
        })
        .mockResolvedValueOnce({
          id: 'poll-1',
          question: 'Đi ăn ở đâu?',
          isClosed: false,
          options: [
            { id: 'opt-1', optionText: 'Lẩu', orderIndex: 0, votes: [] },
            { id: 'opt-2', optionText: 'Nướng', orderIndex: 1, votes: [{ id: 'v-2', memberId: 'mem-1' }] },
          ],
          votes: [{ id: 'v-2', memberId: 'mem-1', optionId: 'opt-2' }],
        });
      mockPrisma.pollVote.findMany.mockResolvedValue([{ optionId: 'opt-1' }]);

      const res = await service.votePoll('circle-1', 'poll-1', 'user-1', { optionId: 'opt-2' });

      expect(mockPrisma.pollVote.deleteMany).toHaveBeenCalledWith({
        where: { pollId: 'poll-1', memberId: 'mem-1' },
      });
      expect(mockPrisma.pollVote.createMany).toHaveBeenCalledWith({
        data: [{ pollId: 'poll-1', optionId: 'opt-2', memberId: 'mem-1' }],
      });
      expect(res.totalVotes).toBe(1);
      expect(res.userVotedOptionId).toBe('opt-2');
      expect(mockChatGateway.broadcastPollVoted).toHaveBeenCalledWith('circle-1', expect.any(Object));
    });

    it('treats re-submitting the identical ballot as a no-op', async () => {
      mockPrisma.circleMember.findUnique.mockResolvedValue(member);
      mockPrisma.groupPoll.findFirst
        .mockResolvedValueOnce({
          id: 'poll-1',
          circleId: 'circle-1',
          isClosed: false,
          deadline: null,
          isMultipleChoice: false,
          options: [{ id: 'opt-1' }, { id: 'opt-2' }],
        })
        .mockResolvedValueOnce({
          id: 'poll-1',
          question: 'Đi ăn ở đâu?',
          isClosed: false,
          options: [
            { id: 'opt-1', optionText: 'Lẩu', orderIndex: 0, votes: [{ id: 'v-1', memberId: 'mem-1' }] },
            { id: 'opt-2', optionText: 'Nướng', orderIndex: 1, votes: [] },
          ],
          votes: [{ id: 'v-1', memberId: 'mem-1', optionId: 'opt-1' }],
        });
      mockPrisma.pollVote.findMany.mockResolvedValue([{ optionId: 'opt-1' }]);

      const res = await service.votePoll('circle-1', 'poll-1', 'user-1', { optionId: 'opt-1' });

      expect(mockPrisma.pollVote.deleteMany).not.toHaveBeenCalled();
      expect(mockPrisma.pollVote.createMany).not.toHaveBeenCalled();
      expect(mockChatGateway.broadcastPollVoted).not.toHaveBeenCalled();
      expect(res.userVotedOptionId).toBe('opt-1');
    });

    it.each([
      ['closed', true, null],
      ['expired', false, new Date(0)],
    ])('rejects changing a vote on a %s poll', async (_status, isClosed, deadline) => {
      mockPrisma.circleMember.findUnique.mockResolvedValue(member);
      mockPrisma.groupPoll.findFirst.mockResolvedValue({
        id: 'poll-1',
        circleId: 'circle-1',
        isClosed,
        deadline,
        isMultipleChoice: false,
        options: [{ id: 'opt-1' }, { id: 'opt-2' }],
      });
      mockPrisma.pollVote.findMany.mockResolvedValue([{ optionId: 'opt-1' }]);

      await expect(service.votePoll('circle-1', 'poll-1', 'user-1', { optionId: 'opt-2' }))
        .rejects.toBeInstanceOf(BadRequestException);
      expect(mockPrisma.pollVote.deleteMany).not.toHaveBeenCalled();
      expect(mockPrisma.pollVote.createMany).not.toHaveBeenCalled();
    });

    const editablePoll = {
      id: 'poll-1',
      circleId: 'circle-1',
      createdById: member.id,
      question: 'Where?',
      deadline: null,
      deadlineChanges: null,
      isClosed: false,
      _count: { votes: 0 },
      options: [],
      votes: [],
    };

    it('updates a vote-free poll and replaces its options in one transaction', async () => {
      mockPrisma.circleMember.findUnique.mockResolvedValue(member);
      mockPrisma.groupPoll.findFirst
        .mockResolvedValueOnce(editablePoll)
        .mockResolvedValueOnce({ ...editablePoll, question: 'When?' });

      const result = await service.updatePoll('circle-1', 'poll-1', 'user-1', {
        question: ' When? ',
        options: [' First ', 'Second'],
        isMultipleChoice: true,
      });

      expect(result.question).toBe('When?');
      expect(result.canManage).toBe(true);
      expect(mockPrisma.$transaction).toHaveBeenCalledWith(expect.any(Function), {
        isolationLevel: 'Serializable',
      });
      expect(mockPrisma.groupPoll.update).toHaveBeenCalledWith({
        where: { id: 'poll-1' },
        data: {
          question: 'When?',
          isMultipleChoice: true,
          options: {
            deleteMany: {},
            create: [
              { optionText: 'First', orderIndex: 0 },
              { optionText: 'Second', orderIndex: 1 },
            ],
          },
        },
      });
      expect(mockChatGateway.broadcastPollUpdated).toHaveBeenCalledWith('circle-1', 'poll-1');
    });

    it.each([
      ['expired', new Date(0), false],
      ['closed', null, true],
    ])('rejects all changes to a %s poll without votes', async (_status, deadline, isClosed) => {
      mockPrisma.circleMember.findUnique.mockResolvedValue(member);
      mockPrisma.groupPoll.findFirst.mockResolvedValue({ ...editablePoll, deadline, isClosed });

      await expect(service.updatePoll('circle-1', 'poll-1', 'user-1', {
        question: 'Updated',
        options: ['A', 'B'],
        isMultipleChoice: true,
      })).rejects.toBeInstanceOf(ConflictException);
      await expect(service.updatePoll('circle-1', 'poll-1', 'user-1', {
        deadline: new Date(Date.now() + 60_000).toISOString(),
      })).rejects.toBeInstanceOf(ConflictException);

      expect(mockPrisma.groupPoll.update).not.toHaveBeenCalled();
      expect(mockChatGateway.broadcastPollUpdated).not.toHaveBeenCalled();
    });

    it('rejects a content edit after a vote and keeps the original options', async () => {
      mockPrisma.circleMember.findUnique.mockResolvedValue(member);
      mockPrisma.groupPoll.findFirst.mockResolvedValue({
        ...editablePoll,
        _count: { votes: 1 },
      });

      await expect(service.updatePoll('circle-1', 'poll-1', 'user-1', { options: ['A', 'B'], isMultipleChoice: true }))
        .rejects.toBeInstanceOf(ConflictException);
      expect(mockPrisma.groupPoll.update).not.toHaveBeenCalled();
      expect(mockChatGateway.broadcastPollUpdated).not.toHaveBeenCalled();
    });

    const votedPoll = {
      ...editablePoll,
      question: 'Where?',
      isMultipleChoice: false,
      _count: { votes: 1 },
      options: [
        { id: 'opt-1', optionText: 'A', orderIndex: 0 },
        { id: 'opt-2', optionText: 'B', orderIndex: 1 },
      ],
    };

    it('appends new options after votes without touching the existing ones', async () => {
      mockPrisma.circleMember.findUnique.mockResolvedValue(member);
      mockPrisma.groupPoll.findFirst
        .mockResolvedValueOnce(votedPoll)
        .mockResolvedValueOnce({
          ...votedPoll,
          options: votedPoll.options.map((option) => ({ ...option, votes: [] })),
          votes: [],
        });

      await service.updatePoll('circle-1', 'poll-1', 'user-1', { options: ['A', 'B', 'C'] });

      expect(mockPrisma.groupPoll.update).toHaveBeenCalledWith({
        where: { id: 'poll-1' },
        data: {},
      });
      expect(mockPrisma.pollOption.createMany).toHaveBeenCalledWith({
        data: [{ pollId: 'poll-1', optionText: 'C', orderIndex: 2 }],
      });
      expect(mockChatGateway.broadcastPollUpdated).toHaveBeenCalledWith('circle-1', 'poll-1');
    });

    it('rejects editing an existing option text after votes', async () => {
      mockPrisma.circleMember.findUnique.mockResolvedValue(member);
      mockPrisma.groupPoll.findFirst.mockResolvedValue(votedPoll);

      await expect(service.updatePoll('circle-1', 'poll-1', 'user-1', { options: ['A', 'B2'] }))
        .rejects.toBeInstanceOf(ConflictException);
      expect(mockPrisma.pollOption.createMany).not.toHaveBeenCalled();
      expect(mockChatGateway.broadcastPollUpdated).not.toHaveBeenCalled();
    });

    it('rejects removing an existing option after votes', async () => {
      mockPrisma.circleMember.findUnique.mockResolvedValue(member);
      mockPrisma.groupPoll.findFirst.mockResolvedValue({
        ...votedPoll,
        options: [
          { id: 'opt-1', optionText: 'A', orderIndex: 0 },
          { id: 'opt-2', optionText: 'B', orderIndex: 1 },
          { id: 'opt-3', optionText: 'C', orderIndex: 2 },
        ],
      });

      await expect(service.updatePoll('circle-1', 'poll-1', 'user-1', { options: ['A', 'B'] }))
        .rejects.toBeInstanceOf(ConflictException);
      expect(mockPrisma.pollOption.createMany).not.toHaveBeenCalled();
      expect(mockChatGateway.broadcastPollUpdated).not.toHaveBeenCalled();
    });

    it('rejects changing the question after votes', async () => {
      mockPrisma.circleMember.findUnique.mockResolvedValue(member);
      mockPrisma.groupPoll.findFirst.mockResolvedValue(votedPoll);

      await expect(service.updatePoll('circle-1', 'poll-1', 'user-1', { question: 'When?' }))
        .rejects.toBeInstanceOf(ConflictException);
      expect(mockPrisma.groupPoll.update).not.toHaveBeenCalled();
      expect(mockChatGateway.broadcastPollUpdated).not.toHaveBeenCalled();
    });

    it('rejects appending duplicate option text (case-insensitive) to a voted poll', async () => {
      mockPrisma.circleMember.findUnique.mockResolvedValue(member);
      mockPrisma.groupPoll.findFirst.mockResolvedValue(votedPoll);

      await expect(service.updatePoll('circle-1', 'poll-1', 'user-1', { options: ['A', 'B', 'a'] }))
        .rejects.toBeInstanceOf(BadRequestException);
      expect(mockPrisma.pollOption.createMany).not.toHaveBeenCalled();
      expect(mockChatGateway.broadcastPollUpdated).not.toHaveBeenCalled();
    });

    it('rejects appending options beyond the 10-option limit on a voted poll', async () => {
      mockPrisma.circleMember.findUnique.mockResolvedValue(member);
      mockPrisma.groupPoll.findFirst.mockResolvedValue(votedPoll);

      const elevenOptions = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'I', 'J', 'K'];
      await expect(service.updatePoll('circle-1', 'poll-1', 'user-1', { options: elevenOptions }))
        .rejects.toBeInstanceOf(BadRequestException);
      expect(mockPrisma.pollOption.createMany).not.toHaveBeenCalled();
      expect(mockChatGateway.broadcastPollUpdated).not.toHaveBeenCalled();
    });

    it('appends new options and updates deadline together on a voted poll', async () => {
      const deadline = new Date(Date.now() + 120_000);
      mockPrisma.circleMember.findUnique.mockResolvedValue({ ...member, id: 'admin-1', role: 'ADMIN' });
      mockPrisma.groupPoll.findFirst
        .mockResolvedValueOnce(votedPoll)
        .mockResolvedValueOnce({
          ...votedPoll,
          deadline,
          options: [
            ...votedPoll.options.map((option) => ({ ...option, votes: [] })),
            { id: 'opt-3', optionText: 'C', orderIndex: 2, votes: [] },
            { id: 'opt-4', optionText: 'D', orderIndex: 3, votes: [] },
          ],
          votes: [],
        });

      await service.updatePoll('circle-1', 'poll-1', 'user-1', {
        options: ['A', 'B', 'C', 'D'],
        deadline: deadline.toISOString(),
      });

      expect(mockPrisma.groupPoll.update).toHaveBeenCalledWith({
        where: { id: 'poll-1' },
        data: {
          deadline,
          deadlineChanges: [{ changedAt: expect.any(String), deadline: deadline.toISOString() }],
        },
      });
      expect(mockPrisma.pollOption.createMany).toHaveBeenCalledWith({
        data: [
          { pollId: 'poll-1', optionText: 'C', orderIndex: 2 },
          { pollId: 'poll-1', optionText: 'D', orderIndex: 3 },
        ],
      });
      expect(mockChatGateway.broadcastPollUpdated).toHaveBeenCalledWith('circle-1', 'poll-1');
    });

    it('rejects concurrent poll writes that fail serialization', async () => {
      mockPrisma.circleMember.findUnique.mockResolvedValue(member);
      mockPrisma.$transaction.mockRejectedValueOnce(new Prisma.PrismaClientKnownRequestError('conflict', {
        code: 'P2034',
        clientVersion: '5.22.0',
      }));

      await expect(service.updatePoll('circle-1', 'poll-1', 'user-1', { question: 'New question' }))
        .rejects.toBeInstanceOf(ConflictException);
      expect(mockChatGateway.broadcastPollUpdated).not.toHaveBeenCalled();
    });

    it('records a deadline change after voting without changing the options', async () => {
      const deadline = new Date(Date.now() + 60_000);
      const previousChange = { changedAt: '2026-11-25T01:00:00.000Z', deadline: null };
      mockPrisma.circleMember.findUnique.mockResolvedValue({ ...member, id: 'admin-1', role: 'ADMIN' });
      mockPrisma.groupPoll.findFirst.mockResolvedValue({
        ...editablePoll,
        _count: { votes: 1 },
        deadlineChanges: [previousChange],
      });

      await service.updatePoll('circle-1', 'poll-1', 'user-1', { deadline: deadline.toISOString() });

      expect(mockPrisma.groupPoll.update).toHaveBeenCalledWith({
        where: { id: 'poll-1' },
        data: {
          question: undefined,
          deadline,
          deadlineChanges: [previousChange, { changedAt: expect.any(String), deadline: deadline.toISOString() }],
        },
      });
    });

    it('rejects updates by an ordinary member who did not create the poll', async () => {
      mockPrisma.circleMember.findUnique.mockResolvedValue({ ...member, id: 'another-member' });
      mockPrisma.groupPoll.findFirst.mockResolvedValue(editablePoll);

      await expect(service.updatePoll('circle-1', 'poll-1', 'user-1', { question: 'New question' }))
        .rejects.toBeInstanceOf(ForbiddenException);
      expect(mockPrisma.groupPoll.update).not.toHaveBeenCalled();
    });

    it('keeps anonymous voters out of poll list and detail responses', async () => {
      const vote = { id: 'v-1', memberId: member.id, optionId: 'opt-1', votedAt: new Date() };
      const poll = {
        ...editablePoll,
        isAnonymous: true,
        votes: [vote],
        options: [{ id: 'opt-1', votes: [vote] }],
      };
      mockPrisma.circleMember.findUnique.mockResolvedValue(member);
      mockPrisma.groupPoll.findFirst.mockResolvedValue(poll);
      mockPrisma.groupPoll.findMany.mockResolvedValue([poll]);

      const detail = await service.getPollById('circle-1', 'poll-1', 'user-1');
      const [listed] = await service.getPolls('circle-1', 'user-1');
      for (const result of [detail, listed]) {
        expect(result).not.toHaveProperty('votes');
        expect(result!.options[0]!.votes).toEqual([
          { id: vote.id, votedAt: vote.votedAt, isAnonymous: true },
        ]);
      }
    });

    it('should close poll if owner or creator', async () => {
      mockPrisma.circleMember.findUnique.mockResolvedValue(member);
      mockPrisma.groupPoll.findFirst
        .mockResolvedValueOnce({
          id: 'poll-1',
          circleId: 'circle-1',
          createdById: 'mem-1',
        })
        .mockResolvedValueOnce({
          id: 'poll-1',
          question: 'Bình chọn',
          isClosed: true,
          options: [],
          votes: [],
        });

      mockPrisma.groupPoll.update.mockResolvedValue({ id: 'poll-1', isClosed: true });

      const res = await service.closePoll('circle-1', 'poll-1', 'user-1');
      expect(res.isClosed).toBe(true);
      expect(mockChatGateway.broadcastPollClosed).toHaveBeenCalledWith('circle-1', expect.any(Object));
    });

    it('allows any active circle member (non-creator, non-admin) to add a new option to an open poll', async () => {
      const regularMember = { id: 'mem-regular', circleId: 'circle-1', userId: 'user-2', role: 'MEMBER' };
      mockPrisma.circleMember.findUnique.mockResolvedValue(regularMember);
      mockPrisma.groupPoll.findFirst
        .mockResolvedValueOnce({
          id: 'poll-1',
          circleId: 'circle-1',
          createdById: 'mem-1',
          isClosed: false,
          deadline: null,
          options: [
            { id: 'opt-1', optionText: 'Phở', orderIndex: 0 },
            { id: 'opt-2', optionText: 'Bún bò', orderIndex: 1 },
          ],
        })
        .mockResolvedValueOnce({
          id: 'poll-1',
          circleId: 'circle-1',
          createdById: 'mem-1',
          question: 'Ăn gì?',
          isClosed: false,
          options: [
            { id: 'opt-1', optionText: 'Phở', orderIndex: 0, votes: [] },
            { id: 'opt-2', optionText: 'Bún bò', orderIndex: 1, votes: [] },
            { id: 'opt-3', optionText: 'Cơm tấm', orderIndex: 2, votes: [] },
          ],
        });
      mockPrisma.pollOption.create.mockResolvedValue({ id: 'opt-3', optionText: 'Cơm tấm', orderIndex: 2 });

      const res = await service.addPollOption('circle-1', 'poll-1', 'user-2', { optionText: '  Cơm tấm  ' });

      expect(mockPrisma.pollOption.create).toHaveBeenCalledWith({
        data: { pollId: 'poll-1', optionText: 'Cơm tấm', orderIndex: 2 },
      });
      expect(mockChatGateway.broadcastPollUpdated).toHaveBeenCalledWith('circle-1', 'poll-1');
      expect(res.options).toHaveLength(3);
    });

    it('rejects duplicate option (case-insensitive) in addPollOption', async () => {
      const regularMember = { id: 'mem-regular', circleId: 'circle-1', userId: 'user-2', role: 'MEMBER' };
      mockPrisma.circleMember.findUnique.mockResolvedValue(regularMember);
      mockPrisma.groupPoll.findFirst.mockResolvedValueOnce({
        id: 'poll-1',
        circleId: 'circle-1',
        createdById: 'mem-1',
        isClosed: false,
        deadline: null,
        options: [
          { id: 'opt-1', optionText: 'Phở', orderIndex: 0 },
          { id: 'opt-2', optionText: 'Bún bò', orderIndex: 1 },
        ],
      });

      await expect(
        service.addPollOption('circle-1', 'poll-1', 'user-2', { optionText: 'phở' }),
      ).rejects.toThrow(BadRequestException);
    });

    it('rejects addPollOption when poll is closed or reached max 10 options', async () => {
      const regularMember = { id: 'mem-regular', circleId: 'circle-1', userId: 'user-2', role: 'MEMBER' };
      mockPrisma.circleMember.findUnique.mockResolvedValue(regularMember);
      mockPrisma.groupPoll.findFirst.mockResolvedValueOnce({
        id: 'poll-1',
        circleId: 'circle-1',
        createdById: 'mem-1',
        isClosed: true,
        deadline: null,
        options: [{ id: 'opt-1', optionText: 'A', orderIndex: 0 }],
      });

      await expect(
        service.addPollOption('circle-1', 'poll-1', 'user-2', { optionText: 'B' }),
      ).rejects.toThrow(ConflictException);
    });

    it('rejects addPollOption when optionText is empty or poll already has 10 options', async () => {
      const regularMember = { id: 'mem-regular', circleId: 'circle-1', userId: 'user-2', role: 'MEMBER' };
      mockPrisma.circleMember.findUnique.mockResolvedValue(regularMember);

      await expect(
        service.addPollOption('circle-1', 'poll-1', 'user-2', { optionText: '   ' }),
      ).rejects.toThrow(BadRequestException);

      mockPrisma.groupPoll.findFirst.mockResolvedValueOnce({
        id: 'poll-1',
        circleId: 'circle-1',
        createdById: 'mem-1',
        isClosed: false,
        deadline: null,
        options: Array.from({ length: 10 }, (_, idx) => ({
          id: `opt-${idx}`,
          optionText: `Opt ${idx}`,
          orderIndex: idx,
        })),
      });

      await expect(
        service.addPollOption('circle-1', 'poll-1', 'user-2', { optionText: 'Opt 10' }),
      ).rejects.toThrow(BadRequestException);
    });
  });

  describe('Collab Activity Log (#148)', () => {
    it('scopes activity reads by circleId with newest-first ordering (issue #245)', async () => {
      mockPrisma.circleMember.findUnique.mockResolvedValue({
        id: 'mem-1',
        userId: 'user-1',
        role: 'MEMBER',
        status: 'ACTIVE',
      });
      mockPrisma.planningSheet.findFirst.mockResolvedValue({
        id: 'sheet-1',
        circleId: 'circle-1',
        title: 'Quỹ nhóm',
        columns: [],
        rows: [],
      });
      mockPrisma.collabActivityLog.findMany.mockResolvedValue([
        {
          id: 'log-2',
          circleId: 'circle-1',
          entityType: 'PLANNING_SHEET',
          entityId: 'sheet-1',
          actorUserId: 'user-1',
          actorName: 'An',
          action: 'SHEET_ROW_ADDED',
          detail: { rowIndex: 1 },
          createdAt: new Date('2026-12-06T10:01:00.000Z'),
        },
        {
          id: 'log-1',
          circleId: 'circle-1',
          entityType: 'PLANNING_SHEET',
          entityId: 'sheet-1',
          actorUserId: 'user-1',
          actorName: 'An',
          action: 'SHEET_SHARED',
          detail: { title: 'Quỹ nhóm' },
          createdAt: new Date('2026-12-06T10:00:00.000Z'),
        },
      ]);

      const sheet = await service.getPlanningSheetById('circle-1', 'sheet-1', 'user-1');

      expect(mockPrisma.collabActivityLog.findMany).toHaveBeenCalledWith({
        where: { circleId: 'circle-1', entityType: 'PLANNING_SHEET', entityId: 'sheet-1' },
        orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
        take: 50,
      });
      expect(sheet.activity.map((entry: any) => entry.id)).toEqual(['log-2', 'log-1']);
    });

    it('bulk-inserts anonymous poll activity without actor identity and masks POLL_VOTED on read', async () => {
      mockPrisma.circleMember.findUnique.mockResolvedValue({
        id: 'mem-1',
        userId: 'user-1',
        role: 'MEMBER',
        status: 'ACTIVE',
        user: { profile: { displayName: 'An' } },
      });
      mockPrisma.groupPoll.findFirst
        .mockResolvedValueOnce({
          id: 'poll-anon',
          circleId: 'circle-1',
          isClosed: false,
          isMultipleChoice: false,
          isAnonymous: true,
          deadline: null,
          options: [{ id: 'opt-1', optionText: 'Cà phê' }],
        })
        .mockResolvedValueOnce({
          id: 'poll-anon',
          circleId: 'circle-1',
          isClosed: false,
          isMultipleChoice: false,
          isAnonymous: true,
          deadline: null,
          deadlineChanges: [{ changedAt: '2026-12-06T10:05:00.000Z', deadline: '2026-12-08T10:00:00.000Z' }],
          options: [{ id: 'opt-1', optionText: 'Cà phê', votes: [{ id: 'v-1', votedAt: new Date() }] }],
          votes: [{ id: 'v-1', memberId: 'mem-1', optionId: 'opt-1' }],
        });
      mockPrisma.pollVote.findMany.mockResolvedValue([]);
      mockPrisma.pollVote.createMany.mockResolvedValue({ count: 1 });
      mockPrisma.collabActivityLog.createMany.mockResolvedValue({ count: 1 });
      mockPrisma.collabActivityLog.findMany.mockResolvedValue([
        {
          id: 'log-vote',
          circleId: 'circle-1',
          entityType: 'POLL',
          entityId: 'poll-anon',
          actorUserId: null,
          actorName: null,
          action: 'POLL_VOTED',
          detail: { optionId: 'opt-1', optionText: 'Cà phê' },
          createdAt: new Date('2026-12-06T10:00:00.000Z'),
        },
      ]);

      const updated = await service.votePoll('circle-1', 'poll-anon', 'user-1', { optionIds: ['opt-1'] });

      expect(mockPrisma.collabActivityLog.createMany).toHaveBeenCalledWith({
        data: [
          {
            circleId: 'circle-1',
            entityType: 'POLL',
            entityId: 'poll-anon',
            actorUserId: null,
            actorName: null,
            action: 'POLL_VOTED',
            detail: { optionId: 'opt-1', optionText: 'Cà phê' },
          },
        ],
      });
      expect(updated.activity).toEqual([
        {
          id: 'deadline-0-2026-12-06T10:05:00.000Z',
          entityType: 'POLL',
          entityId: 'poll-anon',
          actorUserId: null,
          actorName: null,
          action: 'POLL_DEADLINE_CHANGED',
          detail: { deadline: '2026-12-08T10:00:00.000Z' },
          createdAt: '2026-12-06T10:05:00.000Z',
        },
      ]);
    });

    it('fails the RSVP transaction when activity logging fails and keeps stored RSVP message lean', async () => {
      mockPrisma.circleMember.findUnique.mockResolvedValue({
        id: 'mem-1',
        userId: 'user-1',
        role: 'MEMBER',
        status: 'ACTIVE',
      });
      mockPrisma.calendarEvent.findFirst.mockResolvedValue({
        id: 'event-1',
        circleId: 'circle-1',
        eventTitle: 'Họp nhóm',
        startTime: new Date(Date.now() + 86400000),
        endTime: null,
        description: '[RECURRENCE:weekly]',
      });
      mockPrisma.calendarEventRsvp.upsert.mockResolvedValue({
        id: 'rsvp-1',
        eventId: 'event-1',
        userId: 'user-1',
        status: 'YES',
        createdAt: new Date(),
        updatedAt: new Date(),
        user: { id: 'user-1', email: 'an@circle.app', profile: { displayName: 'An', avatarUrl: null } },
      });
      mockPrisma.collabActivityLog.create.mockRejectedValueOnce(new Error('db write failed'));

      await expect(
        service.respondEventRsvp('circle-1', 'event-1', 'user-1', { status: 'YES' as any }),
      ).rejects.toThrow('db write failed');
      expect(mockChatGateway.broadcastCalendarEventRsvp).not.toHaveBeenCalled();
    });

    it('returns calendar event detail with circle-scoped activity', async () => {
      mockPrisma.circleMember.findUnique.mockResolvedValue({
        id: 'mem-1',
        userId: 'user-1',
        role: 'MEMBER',
        status: 'ACTIVE',
      });
      mockPrisma.calendarEvent.findFirst.mockResolvedValue({
        id: 'event-1',
        circleId: 'circle-1',
        eventTitle: 'Họp nhóm',
        rsvps: [],
      });
      mockPrisma.collabActivityLog.findMany.mockResolvedValue([
        {
          id: 'rsvp-log-1',
          circleId: 'circle-1',
          entityType: 'CALENDAR_EVENT',
          entityId: 'event-1',
          actorUserId: 'user-1',
          actorName: 'An',
          action: 'EVENT_RSVP',
          detail: { status: 'YES' },
          createdAt: new Date('2026-12-06T10:00:00.000Z'),
        },
      ]);

      const detail = await service.getCalendarEventById('circle-1', 'event-1', 'user-1');

      expect(mockPrisma.collabActivityLog.findMany).toHaveBeenCalledWith({
        where: { circleId: 'circle-1', entityType: 'CALENDAR_EVENT', entityId: 'event-1' },
        orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
        take: 50,
      });
      expect(detail.activity).toHaveLength(1);
      expect(detail.activity[0]!.action).toBe('EVENT_RSVP');
    });
  });

  describe('K1/K5/E6 performance optimizations', () => {
    it('K1: batch-resolves moment media in MediaHub without N+1 calls', async () => {
      mockPrisma.circleMember.findUnique.mockResolvedValue({ id: 'mem-1', userId: 'user-1', status: 'ACTIVE' });
      const mockImageKit = {
        resolveMomentMediaBatch: jest.fn().mockResolvedValue(
          new Map([
            ['/api/v1/storage/private-media/moments/u1/11111111-1111-4111-8111-111111111111.jpg', 'https://ik.example/signed-1.jpg'],
          ]),
        ),
        resolveMomentMedia: jest.fn(),
        signCircleAttachment: jest.fn((u: string) => u),
        signPrivateMedia: jest.fn((u: string) => u),
      };
      const svc = new CircleToolsService(mockPrisma, mockChatGateway, undefined, mockImageKit as any);
      mockPrisma.message.findMany.mockResolvedValueOnce([
        {
          id: 'msg-mom-1',
          type: 'FILE',
          channelId: 'ch-1',
          fileUrl: '/api/v1/storage/private-media/moments/u1/11111111-1111-4111-8111-111111111111.jpg',
          fileName: '[MOMENT_REPLY]:{}',
          fileSize: 0,
          content: 'Nice',
          sentAt: new Date('2026-12-07T00:00:00.000Z'),
          sender: { id: 'mem-1', userId: 'user-1', nickname: null, user: { id: 'user-1', profile: { displayName: 'Binh', avatarUrl: null } } },
        },
      ]);

      const page = await svc.getMediaHub('circle-1', 'user-1', { tab: 'media' });
      expect(mockImageKit.resolveMomentMediaBatch).toHaveBeenCalledTimes(1);
      expect(mockImageKit.resolveMomentMedia).not.toHaveBeenCalled();
      expect(page.media[0]!.fileUrl).toBe('https://ik.example/signed-1.jpg');
    });

    it('K5: uses lean scalar cell select + optional row pagination on planning sheets and bounds getCalendarEvents to 500', async () => {
      mockPrisma.circleMember.findUnique.mockResolvedValue({ id: 'mem-1', userId: 'user-1', status: 'ACTIVE' });
      mockPrisma.planningSheet.findFirst.mockResolvedValueOnce({ id: 'sheet-1', columns: [], rows: [] });

      await service.getPlanningSheetById('circle-1', 'sheet-1', 'user-1', { limit: 25, offset: 50 });
      expect(mockPrisma.planningSheet.findFirst).toHaveBeenCalledWith(
        expect.objectContaining({
          include: expect.objectContaining({
            rows: expect.objectContaining({
              take: 25,
              skip: 50,
              include: {
                cells: {
                  select: {
                    id: true,
                    rowId: true,
                    columnId: true,
                    cellValue: true,
                    lastEditedById: true,
                    updatedAt: true,
                  },
                },
              },
            }),
          }),
        }),
      );

      mockPrisma.calendarEvent.findMany.mockResolvedValueOnce([]);
      await service.getCalendarEvents('circle-1', 'user-1');
      expect(mockPrisma.calendarEvent.findMany).toHaveBeenCalledWith(
        expect.objectContaining({ take: 500 }),
      );
    });

    it('E6: coalesces live location DB writes within 30s via Redis while broadcasting immediately', async () => {
      const store = new Map<string, string>();
      const mockRedis = {
        get: jest.fn(async (k: string) => store.get(k) ?? null),
        set: jest.fn(async (k: string, v: string) => { store.set(k, v); }),
        del: jest.fn(async (k: string) => { store.delete(k); }),
      };
      const svc = new CircleToolsService(mockPrisma, mockChatGateway, undefined, undefined, mockRedis as any);
      mockPrisma.circleMember.findUnique.mockResolvedValue({
        id: 'mem-1',
        userId: 'user-1',
        status: 'ACTIVE',
        user: { id: 'user-1', profile: { displayName: 'Binh', avatarUrl: null } },
      });
      mockPrisma.liveLocationShare.findFirst.mockResolvedValue({
        id: 'loc-1',
        circleId: 'circle-1',
        memberId: 'mem-1',
        isActive: true,
        expiresAt: new Date(Date.now() + 600_000),
      });
      mockPrisma.liveLocationShare.update.mockResolvedValue({
        id: 'loc-1',
        circleId: 'circle-1',
        memberId: 'mem-1',
        latitude: 10.1,
        longitude: 106.1,
        isActive: true,
        expiresAt: new Date(Date.now() + 600_000),
      });

      await svc.updateLiveLocation('circle-1', 'user-1', { latitude: 10.1, longitude: 106.1 });
      await svc.updateLiveLocation('circle-1', 'user-1', { latitude: 10.2, longitude: 106.2 });

      expect(mockPrisma.liveLocationShare.update).toHaveBeenCalledTimes(1);
      expect(mockChatGateway.broadcastLiveLocationUpdated).toHaveBeenCalledTimes(2);
      expect(mockChatGateway.broadcastLiveLocationUpdated).toHaveBeenLastCalledWith(
        'circle-1',
        expect.objectContaining({ latitude: 10.2, longitude: 106.2 }),
      );
    });
  });

  describe('Sonar coverage for wheel randomness and media hub link trimming', () => {
    it('spins all active wheels using crypto randomInt', async () => {
      mockPrisma.circleMember.findUnique.mockResolvedValue({
        id: 'mem-1',
        userId: 'user-1',
        status: 'ACTIVE',
        user: { id: 'user-1', profile: { displayName: 'Binh', avatarUrl: null } },
      });
      mockPrisma.decisionWheel.findMany.mockResolvedValue([
        {
          id: 'w1',
          circleId: 'circle-1',
          title: 'Lunch',
          options: [
            { id: 'o1', optionLabel: 'Pho', color: '#fff', sortOrder: 0 },
            { id: 'o2', optionLabel: 'Bun', color: '#eee', sortOrder: 1 },
          ],
        },
      ]);
      mockPrisma.decisionWheel.update.mockResolvedValue({ id: 'w1', lastResult: 'Pho' });

      const results = await service.spinAllWheels('circle-1', 'user-1');
      expect(results).toHaveLength(1);
      expect(mockChatGateway.broadcastWheelSpun).toHaveBeenCalledTimes(1);
    });

    it('creates a live wheel stage session with crypto UUID sessionId', async () => {
      mockPrisma.circleMember.findUnique.mockResolvedValue({
        id: 'mem-1',
        userId: 'user-1',
        status: 'ACTIVE',
        user: { id: 'user-1', profile: { displayName: 'Binh', avatarUrl: null } },
      });
      mockPrisma.channel.findFirst.mockResolvedValue({ id: 'ch-1' });
      mockPrisma.message.create.mockResolvedValue({
        id: 'msg-lw-1',
        channelId: 'ch-1',
        content: '[]',
        sentAt: new Date(),
        sender: { id: 'mem-1', userId: 'user-1', user: { id: 'user-1', profile: { displayName: 'Binh' } } },
      });

      const session = await service.createLiveWheelStage('circle-1', 'user-1');
      expect(session.id).toMatch(/^live-wheel-stage-/);
      expect(mockChatGateway.broadcastLiveWheelStageCreated).toHaveBeenCalledTimes(1);
    });

    it('strips trailing punctuation from chat links in paginated media hub', async () => {
      mockPrisma.circleMember.findUnique.mockResolvedValue({
        id: 'mem-1',
        userId: 'user-1',
        status: 'ACTIVE',
      });
      mockPrisma.message.findMany.mockResolvedValue([
        {
          id: 'm-link-1',
          channelId: 'ch-1',
          content: 'Check https://joincircle.live/docs... and (https://example.com/a).',
          fileUrl: null,
          fileName: null,
          fileSize: null,
          sentAt: new Date('2026-12-11T10:00:00.000Z'),
          sender: { id: 'mem-1', userId: 'user-1', user: { id: 'user-1', profile: { displayName: 'Binh' } } },
        },
      ]);

      const page: any = await service.getMediaHub('circle-1', 'user-1', { tab: 'links' });
      expect(page.links).toHaveLength(2);
      expect(page.links[0].url).toBe('https://joincircle.live/docs');
      expect(page.links[1].url).toBe('https://example.com/a');
    });

    it('rejects invalid startTime and endTime on createCalendarEvent and updateCalendarEvent', async () => {
      mockPrisma.circleMember.findUnique.mockResolvedValue({
        id: 'mem-1',
        userId: 'user-1',
        role: 'OWNER',
        status: 'ACTIVE',
      });
      const futureIso = new Date(Date.now() + 86_400_000).toISOString();

      await expect(
        service.createCalendarEvent('circle-1', 'user-1', { eventTitle: 'Bad', startTime: 'not-a-date' } as any),
      ).rejects.toThrow(BadRequestException);
      await expect(
        service.createCalendarEvent('circle-1', 'user-1', { eventTitle: 'Bad', eventType: 'EVENT', startTime: futureIso, endTime: 'not-a-date' } as any),
      ).rejects.toThrow(BadRequestException);
      await expect(
        service.createCalendarEvent('circle-1', 'user-1', { eventTitle: 'Bad', eventType: 'ANNIVERSARY', startTime: futureIso, endTime: 'not-a-date' } as any),
      ).rejects.toThrow(BadRequestException);

      mockPrisma.calendarEvent.findFirst.mockResolvedValue({
        id: 'ev-1',
        circleId: 'circle-1',
        createdById: 'user-1',
        eventType: 'EVENT',
        startTime: new Date(futureIso),
        endTime: null,
        isAllDay: false,
      });
      await expect(
        service.updateCalendarEvent('circle-1', 'ev-1', 'user-1', { startTime: 'not-a-date' } as any),
      ).rejects.toThrow(BadRequestException);
      await expect(
        service.updateCalendarEvent('circle-1', 'ev-1', 'user-1', { endTime: 'not-a-date' } as any),
      ).rejects.toThrow(BadRequestException);

      mockPrisma.calendarEvent.findFirst.mockResolvedValue({
        id: 'ev-2',
        circleId: 'circle-1',
        createdById: 'user-1',
        eventType: 'ANNIVERSARY',
        startTime: new Date(futureIso),
        endTime: null,
        isAllDay: true,
      });
      await expect(
        service.updateCalendarEvent('circle-1', 'ev-2', 'user-1', { endTime: 'not-a-date' } as any),
      ).rejects.toThrow(BadRequestException);

      await expect(
        service.createPoll('circle-1', 'user-1', {
          question: 'Lunch?',
          options: ['Pho', 'Bun'],
          deadline: 12345 as any,
        }),
      ).rejects.toThrow(BadRequestException);
    });
  });
});

