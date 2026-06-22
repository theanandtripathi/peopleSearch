import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function run() {
  console.log('--- CURRENT PLANS IN DATABASE ---');
  const plans = await prisma.plan.findMany({
    include: {
      features: true
    }
  });

  for (const p of plans) {
    console.log(`\nPlan: ${p.name} (slug: ${p.slug})`);
    console.log(`- Price Monthly: ₹${p.priceMonthly.toString()}`);
    console.log(`- Price Yearly: ₹${p.priceYearly.toString()}`);
    console.log(`- Max Contacts: ${p.maxContacts}`);
    console.log(`- Features:`, p.features.map(f => `${f.label}=${f.value}`).join(', '));
  }
}

run()
  .catch(err => console.error(err))
  .finally(() => prisma.$disconnect());
