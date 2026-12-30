import { randomUUID } from 'node:crypto';
import { ConfigService } from '@nestjs/config';
import { DEFAULT_MAX_CALL_PARTICIPANTS } from '@circle/shared';
import { CallType } from '@circle/types';
import { PrismaService } from '../../database/prisma.service';
import { CallsService } from './calls.service';

// Set by CI for every PostgreSQL integration spec.
const databaseUrl = process.env.MOMENT_PROCESSING_TEST_DATABASE_URL;
const integration = databaseUrl ? describe : describe.skip;

integration('Calls with PostgreSQL', () => {
  let prisma: PrismaService;
  let calls: CallsService;
  const memberCount = DEFAULT_MAX_CALL_PARTICIPANTS + 3;
  let circleId: string;
  let userIds: string[];

  beforeAll(() => {
    prisma = new PrismaService({ datasources: { db: { url: databaseUrl! } } });
    calls = new CallsService(prisma, new ConfigService({}));
  });

  beforeEach(async () => {
    const fixture = randomUUID();
    userIds = Array.from({ length: memberCount }, (_, index) => `${fixture}-${index}`);
    await prisma.user.createMany({ data: userIds.map((id) => ({ id, email: `${id}@example.test` })) });
    const circle = await prisma.circle.create({
      data: {
        name: 'Call Circle',
        inviteCode: fixture,
        members: { create: userIds.map((userId, index) => ({ userId, role: index === 0 ? 'OWNER' : 'MEMBER' })) },
        channels: { create: { name: 'general', type: 'TEXT' } },
      },
    });
    circleId = circle.id;
  });

  afterEach(async () => {
    await prisma.circle.delete({ where: { id: circleId } });
    await prisma.user.deleteMany({ where: { id: { in: userIds } } });
  });
  afterAll(() => prisma.$disconnect());

  it('puts members who start a call at the same time into one session', async () => {
    const started = await Promise.all(userIds.slice(0, 5).map((id) => calls.initiateCall(id, circleId, CallType.VIDEO)));
    expect(new Set(started.map(({ callSession }) => callSession.id)).size).toBe(1);
    expect(started.filter(({ isNewCall }) => isNewCall)).toHaveLength(1);
  });

  it('fills every place exactly once when everyone joins together', async () => {
    const { callSession } = await calls.initiateCall(userIds[0]!, circleId);
    // Each member joins twice, as a client does when it retries after a lost response.
    const joins = await Promise.allSettled([...userIds, ...userIds].map((id) => calls.joinCall(id, callSession.id)));
    const present = await prisma.callParticipant.findMany({ where: { callSessionId: callSession.id, leftAt: null } });
    expect(present).toHaveLength(DEFAULT_MAX_CALL_PARTICIPANTS);
    expect(new Set(present.map(({ memberId }) => memberId)).size).toBe(DEFAULT_MAX_CALL_PARTICIPANTS);
    expect(joins.filter(({ status }) => status === 'rejected')).toHaveLength((memberCount - DEFAULT_MAX_CALL_PARTICIPANTS) * 2);
  });

  it('ends the call and writes one summary when the last members leave together', async () => {
    const { callSession } = await calls.initiateCall(userIds[0]!, circleId);
    await calls.joinCall(userIds[1]!, callSession.id);
    await prisma.circleMember.updateMany({ where: { circleId, userId: userIds[1] }, data: { status: 'REMOVED' } });
    const left = await Promise.all([0, 1, 0].map((index) => calls.leaveCall(userIds[index]!, callSession.id)));
    expect(left.filter(({ summaryMessage }) => summaryMessage)).toHaveLength(1);
    expect(await calls.getActiveCall(userIds[0]!, circleId)).toBeNull();
    await expect(calls.joinCall(userIds[2]!, callSession.id)).rejects.toMatchObject({ response: { code: 'CALL_ENDED' } });
  });
});
