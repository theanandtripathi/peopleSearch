import { prisma } from './config/database';

async function run() {
  console.log('Querying Ferrari contacts...');
  const contacts = await prisma.contact.findMany({
    where: { currentCompanyName: 'Ferrari' },
    orderBy: { cachedAt: 'asc' }
  });

  console.log(`Total Ferrari contacts in DB: ${contacts.length}`);
  contacts.forEach((c, idx) => {
    console.log(`${idx + 1}. ${c.fullName} (${c.title}) - CachedAt: ${c.cachedAt?.toISOString()}`);
  });

  await prisma.$disconnect();
}

run();
