import { randomUUID } from 'node:crypto';
import { PrismaService } from '../database/prisma.service';
import { RedisService } from '../database/redis.service';
import { ChatGateway } from '../modules/chat/chat.gateway';
import { ChatService } from '../modules/chat/chat.service';
import { CalendarEventService } from '../modules/circle-tools/services/calendar-event.service';
import { CircleToolsSupportService } from '../modules/circle-tools/services/circle-tools-support.service';
import { PollService } from '../modules/circle-tools/services/poll.service';
import { CirclesService } from '../modules/circles/circles.service';
import { ModerationService } from '../modules/moderation/moderation.service';

// Shares the disposable database that CI already provides for the moment processing test.
const databaseUrl = process.env.MOMENT_PROCESSING_TEST_DATABASE_URL;
const integration = databaseUrl ? describe : describe.skip;

integration('Core Circle flows with PostgreSQL', () => {
  const circleIds: string[] = [];
  const userIds: string[] = [];
  let prisma: PrismaService;
  let circles: CirclesService;
  let chat: ChatService;
  let polls: PollService;
  let calendar: CalendarEventService;

  // The gateway is the network boundary; every broadcast is accepted and ignored.
  const gateway = new Proxy({}, {
    get: (_target, key) => (key === 'then' ? undefined : jest.fn().mockResolvedValue(undefined)),
  }) as unknown as ChatGateway;

  // Real cache semantics without a server, so stale membership caches would surface here.
  const cache = new Map<string, string>();
  const redis = {
    get: async (key: string) => cache.get(key) ?? null,
    set: async (key: string, value: string) => void cache.set(key, value),
    del: async (key: string) => void cache.delete(key),
  } as unknown as RedisService;

  const newUser = async (name: string) => {
    const user = await prisma.user.create({ data: { email: `${name}-${randomUUID()}@example.test` } });
    userIds.push(user.id);
    return user.id;
  };

  const newCircle = async (ownerId: string, isPrivate = false) => {
    const { data } = await circles.create(ownerId, { name: 'Integration Circle', isPrivate } as never);
    circleIds.push(data.id);
    return { id: data.id, inviteCode: data.inviteCode, channelId: data.channels[0]!.id };
  };

  const join = (userId: string, inviteCode: string) => circles.joinByInviteCode(userId, { inviteCode });
  const send = (userId: string, channelId: string, content: string, replyToId?: string) =>
    chat.sendMessage(userId, channelId, { content, type: 'TEXT', replyToId } as never);
  const read = async (userId: string, channelId: string, page: object = {}) =>
    (await chat.getChannelMessages(userId, channelId, page as never)).data!;

  beforeAll(async () => {
    prisma = new PrismaService({ datasources: { db: { url: databaseUrl! } } });
    circles = new CirclesService(prisma, redis, {} as ModerationService, gateway);
    chat = new ChatService(prisma, gateway, undefined, redis, circles);
    const support = new CircleToolsSupportService(prisma, redis, circles);
    polls = new PollService(prisma, support, gateway);
    calendar = new CalendarEventService(prisma, support, gateway);
  });

  afterAll(async () => {
    await prisma.circle.deleteMany({ where: { id: { in: circleIds } } });
    await prisma.user.deleteMany({ where: { id: { in: userIds } } });
    await prisma.$disconnect();
  });

  it('creates a Circle together with its owner, default channel and membership history', async () => {
    const owner = await newUser('owner');
    const circle = await newCircle(owner);

    const stored = await prisma.circle.findUniqueOrThrow({
      where: { id: circle.id },
      include: { members: true, channels: true },
    });
    expect(stored.members).toEqual([expect.objectContaining({ userId: owner, role: 'OWNER', status: 'ACTIVE' })]);
    expect(stored.channels).toEqual([expect.objectContaining({ name: 'general', type: 'TEXT' })]);
    expect(await prisma.circleMembershipHistory.count({ where: { circleId: circle.id, action: 'JOINED' } })).toBe(1);
  });

  it('keeps a private Circle closed until its owner approves the request', async () => {
    const [owner, member, applicant] = await Promise.all([newUser('owner'), newUser('member'), newUser('applicant')]);
    const circle = await newCircle(owner, true);
    await prisma.circleMember.create({ data: { circleId: circle.id, userId: member } });

    await join(applicant, circle.inviteCode);
    await expect(read(applicant, circle.channelId)).rejects.toMatchObject({ status: 403 });
    const request = await prisma.circleJoinRequest.findFirstOrThrow({ where: { circleId: circle.id, userId: applicant } });
    expect(request.status).toBe('PENDING');

    await expect(circles.reviewJoinRequest(circle.id, member, request.id, { status: 'APPROVED' }))
      .rejects.toMatchObject({ status: 403 });
    await circles.reviewJoinRequest(circle.id, owner, request.id, { status: 'APPROVED' });

    // The refusal above was cached; approval has to clear it.
    expect((await read(applicant, circle.channelId)).messages).toEqual([]);
  });

  it('stores one membership when the same person joins twice at the same time', async () => {
    const [owner, guest] = await Promise.all([newUser('owner'), newUser('guest')]);
    const circle = await newCircle(owner);

    const results = await Promise.allSettled([join(guest, circle.inviteCode), join(guest, circle.inviteCode)]);

    expect(results.some((result) => result.status === 'fulfilled')).toBe(true);
    expect(await prisma.circleMember.count({ where: { circleId: circle.id, userId: guest } })).toBe(1);
  });

  it('leaves exactly one owner after ownership is transferred', async () => {
    const [owner, heir] = await Promise.all([newUser('owner'), newUser('heir')]);
    const circle = await newCircle(owner);
    await join(heir, circle.inviteCode);
    const target = await prisma.circleMember.findFirstOrThrow({ where: { circleId: circle.id, userId: heir } });

    await circles.transferOwnership(circle.id, owner, target.id);

    const owners = await prisma.circleMember.findMany({ where: { circleId: circle.id, role: 'OWNER' } });
    expect(owners.map((item) => item.userId)).toEqual([heir]);
    await expect(circles.transferOwnership(circle.id, owner, target.id)).rejects.toMatchObject({ status: 403 });
  });

  it('writes nothing when an outsider posts or a reply points to another Circle', async () => {
    const [owner, outsider] = await Promise.all([newUser('owner'), newUser('outsider')]);
    const [circle, other] = [await newCircle(owner), await newCircle(outsider)];
    const foreign = (await send(outsider, other.channelId, 'Private to the other Circle')).data!;

    await expect(send(outsider, circle.channelId, 'Hello')).rejects.toMatchObject({ status: 403 });
    await expect(send(owner, circle.channelId, 'Reply', foreign.id)).rejects.toMatchObject({ status: 400 });

    expect(await prisma.message.count({ where: { channelId: circle.channelId } })).toBe(0);
  });

  it('pages through message history without gaps or duplicates when timestamps are equal', async () => {
    const owner = await newUser('owner');
    const circle = await newCircle(owner);
    const member = await prisma.circleMember.findFirstOrThrow({ where: { circleId: circle.id } });
    const sentAt = new Date();
    await prisma.message.createMany({
      data: Array.from({ length: 25 }, (_, index) => ({
        channelId: circle.channelId, memberId: member.id, content: String(index), sentAt,
      })),
    });

    const seen: string[] = [];
    let cursor: string | undefined;
    do {
      const page = await read(owner, circle.channelId, { limit: 10, cursor });
      seen.push(...page.messages.map((message) => message.id));
      cursor = page.nextCursor ?? undefined;
    } while (cursor);

    expect(seen).toHaveLength(25);
    expect(new Set(seen).size).toBe(25);
  });

  it('clears chat history for one member and keeps it for the others', async () => {
    const [owner, member] = await Promise.all([newUser('owner'), newUser('member')]);
    const circle = await newCircle(owner);
    await join(member, circle.inviteCode);
    await send(owner, circle.channelId, 'Meeting at nine');
    expect((await read(member, circle.channelId)).messages).toHaveLength(1);

    await chat.clearChannelHistory(member, circle.channelId, { mode: 'FOR_ME' });

    expect((await read(member, circle.channelId)).messages).toHaveLength(0);
    expect((await read(owner, circle.channelId)).messages).toHaveLength(1);
    await expect(chat.clearChannelHistory(member, circle.channelId, { mode: 'EVERYONE' }))
      .rejects.toMatchObject({ status: 403 });
  });

  it('keeps one vote per member under concurrent voting and refuses votes after closing', async () => {
    const owner = await newUser('owner');
    const circle = await newCircle(owner);
    const poll = await polls.createPoll(circle.id, owner, { question: 'Which day?', options: ['Friday', 'Saturday'] } as never);
    const [first, second] = poll.options.map((option: { id: string }) => option.id);

    const results = await Promise.allSettled([
      polls.votePoll(circle.id, poll.id, owner, { optionId: first }),
      polls.votePoll(circle.id, poll.id, owner, { optionId: second }),
    ]);
    expect(results.some((result) => result.status === 'fulfilled')).toBe(true);
    const [vote, ...extra] = await prisma.pollVote.findMany({ where: { pollId: poll.id } });
    expect(extra).toEqual([]);

    await polls.closePoll(circle.id, poll.id, owner);
    const otherOption = vote!.optionId === first ? second : first;
    await expect(polls.votePoll(circle.id, poll.id, owner, { optionId: otherOption }))
      .rejects.toMatchObject({ status: 400 });
    expect(await prisma.pollVote.findMany({ where: { pollId: poll.id } })).toEqual([vote]);
  });

  it('stores the RSVP of each occurrence of a repeating event separately', async () => {
    const owner = await newUser('owner');
    const circle = await newCircle(owner);
    const member = await prisma.circleMember.findFirstOrThrow({ where: { circleId: circle.id } });
    const day = (offset: number) => new Date(Date.now() + offset * 86_400_000);
    const event = await prisma.calendarEvent.create({
      data: {
        circleId: circle.id, createdById: member.id, eventTitle: 'Weekly study',
        startTime: day(1), endTime: new Date(day(1).getTime() + 3_600_000),
        description: '[RECURRENCE:{"frequency":"weekly","interval":1}]',
      },
    });
    const dateKey = (date: Date) => new Date(date.getTime() + 7 * 3_600_000).toISOString().slice(0, 10);
    const [firstDate, secondDate] = [dateKey(day(1)), dateKey(day(8))];
    const respond = (occurrenceDate: string, status: 'YES' | 'NO') =>
      calendar.respondEventRsvp(circle.id, event.id, owner, { occurrenceDate, status } as never);

    await respond(firstDate, 'YES');
    await respond(secondDate, 'YES');
    await respond(secondDate, 'NO');

    const stored = await prisma.calendarEventRsvp.findMany({
      where: { eventId: event.id }, orderBy: { occurrenceDate: 'asc' },
      select: { occurrenceDate: true, status: true },
    });
    expect(stored).toEqual([
      { occurrenceDate: firstDate, status: 'YES' },
      { occurrenceDate: secondDate, status: 'NO' },
    ]);
  });
});
