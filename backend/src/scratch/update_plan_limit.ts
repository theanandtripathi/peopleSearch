import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function run() {
  try {
    console.log('Updating Free Plan limit to 5 contacts in database...');
    const result = await prisma.plan.update({
      where: { slug: 'free' },
      data: { maxContacts: 5 },
    });
    console.log('Update successful! New plan details:', result);
  } catch (err) {
    console.error('Failed to update plan limit in database:', err);
  } finally {
    await prisma.$disconnect();
  }
}

run();
