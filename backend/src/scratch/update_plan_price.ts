import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function run() {
  console.log('--- UPDATING PLAN PRICE IN DATABASE ---');
  
  const updated = await prisma.plan.update({
    where: { slug: 'pro_monthly' },
    data: {
      priceMonthly: 99.00
    }
  });

  console.log(`✔ Updated Plan: ${updated.name} (slug: ${updated.slug})`);
  console.log(`- New Price Monthly: ₹${updated.priceMonthly.toString()}`);
}

run()
  .catch(err => console.error(err))
  .finally(() => prisma.$disconnect());
