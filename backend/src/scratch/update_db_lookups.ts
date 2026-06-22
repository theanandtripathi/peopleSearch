import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function run() {
  console.log('--- UPDATING PLAN LOOKUP LIMITS IN DATABASE ---');
  
  const updatedMonthly = await prisma.plan.update({
    where: { slug: 'pro_monthly' },
    data: {
      maxContacts: 60
    }
  });
  console.log(`✔ Updated Monthly Plan: ${updatedMonthly.name} (maxContacts: ${updatedMonthly.maxContacts})`);

  const updatedYearly = await prisma.plan.update({
    where: { slug: 'pro_yearly' },
    data: {
      maxContacts: 800
    }
  });
  console.log(`✔ Updated Yearly Plan: ${updatedYearly.name} (maxContacts: ${updatedYearly.maxContacts})`);
}

run()
  .catch(err => console.error(err))
  .finally(() => prisma.$disconnect());
