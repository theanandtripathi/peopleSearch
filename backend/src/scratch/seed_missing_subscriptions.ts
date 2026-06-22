import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function run() {
  try {
    console.log('Finding FREE plan...');
    const freePlan = await prisma.plan.findUnique({
      where: { slug: 'free' }
    });

    if (!freePlan) {
      console.error('FREE plan not found in database!');
      return;
    }

    console.log('Retrieving users...');
    const users = await prisma.user.findMany({
      where: {
        deletedAt: null,
      },
      include: {
        subscriptions: true,
      }
    });

    console.log(`Total users found: ${users.length}`);

    for (const user of users) {
      if (user.subscriptions.length === 0) {
        console.log(`User ${user.email} is missing a subscription record. Creating one under plan: ${user.plan}...`);
        
        // Find corresponding plan for this user
        let targetPlan = freePlan;
        if (user.plan !== 'FREE') {
          const matchedPlan = await prisma.plan.findFirst({
            where: { slug: user.plan.toLowerCase() === 'pro' ? 'pro_monthly' : user.plan.toLowerCase() }
          });
          if (matchedPlan) {
            targetPlan = matchedPlan;
          }
        }

        const start = new Date();
        const end = new Date();
        if (targetPlan.slug === 'free') {
          end.setFullYear(end.getFullYear() + 10);
        } else {
          end.setMonth(end.getMonth() + 1);
        }

        const sub = await prisma.subscription.create({
          data: {
            userId: user.id,
            planId: targetPlan.id,
            status: 'ACTIVE',
            providerSubscriptionId: `sub_${targetPlan.slug}_${user.id}_${Math.random().toString(36).substring(7)}`,
            currentPeriodStart: start,
            currentPeriodEnd: end,
          }
        });

        console.log(`   ✓ Created active subscription ${sub.id} for user ${user.email} under plan ${targetPlan.name}`);
      } else {
        console.log(`User ${user.email} already has ${user.subscriptions.length} active/existing subscription(s). Skipping.`);
      }
    }

    console.log('Verification/Backfill completed successfully!');
  } catch (err) {
    console.error('Error executing subscription backfill:', err);
  } finally {
    await prisma.$disconnect();
  }
}

run();
