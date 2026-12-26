// Run only against a fresh local E2E database, after prisma db push.
const { PrismaClient } = require('@prisma/client');
const bcrypt = require('bcryptjs');
const db = new PrismaClient();

async function seed() {
  const url = new URL(process.env.DATABASE_URL);
  if (!['localhost', '127.0.0.1'].includes(url.hostname) ||
      process.env.CIRCLE_E2E_ISOLATED !== '1' || !process.env.CIRCLE_E2E_PASSWORD) {
    throw new Error('Use an isolated local database with an E2E password');
  }
  if (await db.user.count() || await db.circle.count()) throw new Error('Expected an empty database');
  const passwordHash = await bcrypt.hash(process.env.CIRCLE_E2E_PASSWORD, 10);
  await db.$transaction(async tx => {
    for (const platform of ['chromium-desktop', 'mobile-chrome']) {
      for (const scenario of ['calendar', 'chat', 'receipts', 'audio', 'voice', 'video', 'settings', 'security', 'audit', 'workspace', 'theme', 'core', 'profile']) {
        const members = [];
        for (const index of [0, 1]) {
          const user = await tx.user.create({data: {
            email: scenario + '-' + platform + '-' + index + '@circle.local',
            passwordHash, isActivated: true, profile: {create: {displayName: 'QA ' + index}},
          }});
          members.push({userId: user.id, role: index ? 'MEMBER' : 'OWNER', status: 'ACTIVE'});
        }
        await tx.circle.create({data: {name:'QA Circle', inviteCode:require('node:crypto').randomBytes(4).toString('hex'),
          members:{create:members}, channels:{create:{name:'general', type:'TEXT'}}}});
      }
    }
  }, {timeout:60000});
}
seed().catch(e => {console.error(e.message);process.exitCode=1;}).finally(() => db.$disconnect());
