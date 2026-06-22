import { PrismaClient } from '@prisma/client';
import { CouponService } from '../modules/payment/services/coupon.service';
import { WebhookService } from '../modules/payment/services/webhook.service';

const prisma = new PrismaClient();
const couponService = new CouponService();
const webhookService = new WebhookService();

async function run() {
  console.log('--- RUNNING BILLING FLOW TESTS ---');

  // 1. Get dev user
  const user = await prisma.user.findUnique({
    where: { email: 'dev@peoplescope.io' }
  });
  if (!user) {
    console.error('dev@peoplescope.io user not found. Please run seed script first.');
    return;
  }
  console.log(`Found dev user: ${user.fullName} (${user.id})`);

  // 2. Create a test coupon in the database if it doesn't exist
  const couponCode = 'SAVE20';
  const coupon = await prisma.coupon.upsert({
    where: { code: couponCode },
    update: {},
    create: {
      code: couponCode,
      discountType: 'PERCENTAGE',
      discountValue: 20 as any,
      isActive: true,
    }
  });
  console.log(`Seeded/Found Coupon: ${coupon.code} (${coupon.discountValue}%)`);

  // 3. Get Pro plan ID
  const proPlan = await prisma.plan.findFirst({
    where: { slug: 'pro_monthly' }
  });
  if (!proPlan) {
    console.error('Pro monthly plan not found in database.');
    return;
  }
  console.log(`Found plan: ${proPlan.name} (${proPlan.id})`);

  // 4. Validate coupon for Pro plan (9.99 * 0.8 = 7.99)
  const validation = await couponService.validateCoupon(couponCode, proPlan.id);
  console.log('Coupon validation result:', validation);
  if (!validation.valid || validation.discountedPrice !== '7.99') {
    throw new Error(`Validation failed. Expected discounted price 7.99, got ${validation.discountedPrice}`);
  }
  console.log('✓ Coupon validation succeeded.');

  // 5. Test Webhook Processing for subscription activation
  console.log('Simulating Razorpay subscription.activated webhook...');
  const eventId = `evt_test_${Math.random().toString(36).substring(7)}`;
  const mockSubscriptionId = `sub_test_${Math.random().toString(36).substring(7)}`;
  
  const mockCustomerId = `cus_test_${Math.random().toString(36).substring(7)}`;
  await prisma.user.update({
    where: { id: user.id },
    data: { stripeCustomerId: mockCustomerId }
  });

  const eventPayload = {
    id: eventId,
    type: 'subscription.activated',
    data: {
      subscription: {
        entity: {
          id: mockSubscriptionId,
          customer_id: mockCustomerId,
          status: 'active',
          plan_id: 'plan_mock_monthly_id',
          current_start: Math.floor(Date.now() / 1000),
          current_end: Math.floor((Date.now() + 30 * 24 * 60 * 60 * 1000) / 1000),
          cancel_at_cycle_end: false
        }
      }
    }
  };

  const result = await webhookService.processEvent(eventPayload as any);
  console.log('Webhook process result:', result);

  // 6. Verify User's subscription in DB
  const updatedUser = await prisma.user.findUnique({
    where: { id: user.id },
    include: {
      subscriptions: {
        include: { plan: true }
      }
    }
  });

  console.log('Updated user plan:', updatedUser?.plan);
  console.log('Updated user subscriptions count:', updatedUser?.subscriptions.length);
  const activeSub = updatedUser?.subscriptions.find(s => s.status === 'ACTIVE');
  console.log('Active subscription plan:', activeSub?.plan.slug);

  if (updatedUser?.plan !== 'PRO' || activeSub?.plan.slug !== 'pro_monthly') {
    throw new Error('Verification failed. User did not get upgraded to PRO plan.');
  }

  console.log('✓ Webhook processing and subscription creation succeeded.');
  console.log('--- ALL TESTS COMPLETED SUCCESSFULLY ---');
}

run()
  .catch(err => {
    console.error('Test run failed:', err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
