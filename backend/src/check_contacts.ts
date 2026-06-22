import { prisma } from './config/database';

async function run() {
  console.log('Querying database for zomato.com contacts...');
  try {
    const company = await prisma.company.findUnique({
      where: { domain: 'zomato.com' },
      include: { contacts: true }
    });

    if (!company) {
      console.log('Company zomato.com not found.');
      return;
    }

    console.log(`Found ${company.contacts.length} contacts:`);
    company.contacts.forEach((c) => {
      console.log(`- ${c.fullName}: email=${c.emailPrimary}, phone=${c.phonePrimary}`);
    });
  } catch (error) {
    console.error('DB query error:', error);
  } finally {
    await prisma.$disconnect();
  }
}

run();
