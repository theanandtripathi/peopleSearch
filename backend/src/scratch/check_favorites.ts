import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function run() {
  console.log('--- CHECKING FAVORITES IN DB ---');
  const favorites = await prisma.favorite.findMany({
    include: {
      contact: true,
    }
  });
  console.log(`Total favorites in DB: ${favorites.length}`);
  for (const fav of favorites) {
    console.log(`- User: ${fav.userId}, Contact: ${fav.contactId} (${fav.contact.fullName})`);
  }
}

run()
  .catch(err => console.error(err))
  .finally(() => prisma.$disconnect());
