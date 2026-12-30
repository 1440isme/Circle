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
      for (const scenario of ['calendar', 'chat', 'receipts', 'audio', 'voice', 'video', 'settings', 'security', 'audit', 'workspace', 'theme', 'core', 'profile', 'toolbar', 'mini', 'crowd', 'relay', 'logout']) {
        const members = [];
        for (let index = 0; index < (scenario === 'crowd' ? 8 : 2); index++) {
          const user = await tx.user.create({data: {
            email: scenario + '-' + platform + '-' + index + '@circle.local',
            passwordHash, isActivated: true, profile: {create: {displayName: 'QA ' + index}},
          }});
          members.push({userId: user.id, role: index ? 'MEMBER' : 'OWNER', status: 'ACTIVE'});
        }
        const circle = await tx.circle.create({data: {name:'QA Circle', inviteCode:require('node:crypto').randomBytes(4).toString('hex'),
          members:{create:members}, channels:{create:{name:'general', type:'TEXT'}}}, include:{members:true}});
        if (scenario === 'toolbar') {
          const createdById = circle.members.find(m => m.role === 'OWNER').id;
          await tx.planningSheet.create({data: {circleId:circle.id, createdById, title:'QA Toolbar Planning Sheet',
            columns:{create:['Task', 'Owner', 'Due', 'Status', 'Notes'].map((columnTitle, columnIndex) => ({columnTitle, columnIndex}))},
            rows:{create:[{rowIndex:0}, {rowIndex:1}]}}});
          await tx.sharedAlbum.create({data: {circleId:circle.id, createdById, albumTitle:'QA Toolbar Album'}});
        }
      }
    }
  }, {timeout:60000});
}
seed().catch(e => {console.error(e.message);process.exitCode=1;}).finally(() => db.$disconnect());
