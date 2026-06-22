import { AuthService } from '../modules/auth/auth.service';
import { AdminService } from '../modules/admin/admin.service';
import { prisma } from '../config/database';
import jwt from 'jsonwebtoken';
import { env } from '../config/env';

async function run() {
  console.log('--- STARTING ADMIN ENDPOINTS VERIFICATION ---');

  const authService = new AuthService();
  const adminService = new AdminService();

  const email = 'admin@peoplescope.com';
  const password = 'AdminPassword123!';

  // 1. Authenticate Admin User
  console.log(`\nStep 1: Logging in as Admin: ${email}...`);
  const loginResult = await authService.login({ email, password }, '127.0.0.1');

  console.log('✔ Admin logged in successfully.');
  console.log(`✔ User Role in response: ${loginResult.user.role} (Expected: ADMIN)`);
  if (loginResult.user.role !== 'ADMIN') {
    throw new Error('Logged in user is not marked as ADMIN!');
  }

  // Verify JWT contains ADMIN role
  const decoded = jwt.verify(loginResult.accessToken, env.JWT_ACCESS_SECRET) as any;
  console.log(`✔ Decoded JWT role: ${decoded.role} (Expected: ADMIN)`);
  if (decoded.role !== 'ADMIN') {
    throw new Error('JWT token payload does not contain the ADMIN role.');
  }

  // 2. Fetch Dashboard Statistics
  console.log('\nStep 2: Testing AdminService.getStats()...');
  const stats = await adminService.getStats();
  console.log('✔ Stats retrieved:');
  console.log(`  - Total Users: ${stats.totalUsers}`);
  console.log(`  - Unresolved Support Count: ${stats.unresolvedSupportCount}`);
  console.log(`  - Total Sales volume: ₹${stats.totalSales}`);
  console.log(`  - Plan Distributions: ${JSON.stringify(stats.planDistribution)}`);

  // 3. Fetch Users list
  console.log('\nStep 3: Testing AdminService.getUsers()...');
  const users = await adminService.getUsers();
  console.log(`✔ Total retrieved users: ${users.length}`);
  const adminInList = users.find((u) => u.email === email);
  console.log(`✔ Admin found in users list: ${adminInList ? 'YES' : 'NO'}`);
  if (!adminInList) {
    throw new Error('Admin user was not found in the users list retrieved.');
  }

  // 4. Create and Manage a mock Support Query
  console.log('\nStep 4: Creating a test support query to verify resolution flow...');
  const testQuery = await prisma.supportQuery.create({
    data: {
      email: 'verify_query@example.com',
      subject: 'Help required with billing',
      message: 'Hello, I cannot access the PRO features.',
    },
  });
  console.log(`✔ Test query created. ID: ${testQuery.id}`);

  // Retrieve unresolved support queries
  const unresolvedQueriesBefore = await adminService.getSupportQueries(false);
  const foundQueryBefore = unresolvedQueriesBefore.find((q) => q.id === testQuery.id);
  console.log(`✔ Unresolved queries list contains test query: ${foundQueryBefore ? 'YES' : 'NO'}`);
  if (!foundQueryBefore) {
    throw new Error('Test query not found in unresolved support queries list.');
  }

  // Resolve query
  console.log('Toggle query resolution to resolved...');
  await adminService.toggleSupportQuery(testQuery.id, true);

  const unresolvedQueriesAfter = await adminService.getSupportQueries(false);
  const foundQueryAfter = unresolvedQueriesAfter.find((q) => q.id === testQuery.id);
  console.log(`✔ Unresolved queries list contains test query: ${foundQueryAfter ? 'YES' : 'NO (Successfully resolved!)'}`);
  if (foundQueryAfter) {
    throw new Error('Test query still shown as unresolved after toggle.');
  }

  // Cleanup test query
  console.log('Delete test query from database...');
  await adminService.deleteSupportQuery(testQuery.id);
  const queryRecord = await prisma.supportQuery.findUnique({
    where: { id: testQuery.id },
  });
  console.log(`✔ Test query record deleted: ${!queryRecord ? 'YES' : 'NO'}`);

  // 5. Plans CRUD Verification
  console.log('\nStep 5: Testing AdminService Plans CRUD...');
  // Create a plan
  const newPlan = await adminService.createPlan({
    name: 'Verification Premium Plan',
    slug: 'verify-premium',
    priceMonthly: 149.99,
    priceYearly: 1499.99,
    billingInterval: 'monthly',
    trialDays: 14,
    maxContacts: 1000,
    maxAiRequests: 500
  });
  console.log(`✔ Plan created with ID: ${newPlan.id}`);

  // Get plans
  const plans = await adminService.getPlans();
  const planExists = plans.some((p: any) => p.id === newPlan.id);
  console.log(`✔ Created plan is in plans list: ${planExists ? 'YES' : 'NO'}`);
  if (!planExists) {
    throw new Error('Created plan not found in plan list');
  }

  // Update plan
  const updatedPlan = await adminService.updatePlan(newPlan.id, {
    name: 'Verification Premium Plan v2',
    priceMonthly: 159.99,
    maxContacts: 1200
  });
  console.log(`✔ Plan updated. New name: ${updatedPlan.name}, priceMonthly: ${updatedPlan.priceMonthly}, maxContacts: ${updatedPlan.maxContacts}`);
  if (updatedPlan.name !== 'Verification Premium Plan v2' || Number(updatedPlan.priceMonthly) !== 159.99) {
    throw new Error('Plan updates were not applied correctly');
  }

  // Delete plan
  await adminService.deletePlan(newPlan.id);
  const plansAfterDelete = await adminService.getPlans();
  const planExistsAfter = plansAfterDelete.some((p: any) => p.id === newPlan.id);
  console.log(`✔ Plan deleted successfully (not in list): ${!planExistsAfter ? 'YES' : 'NO'}`);
  if (planExistsAfter) {
    throw new Error('Plan still exists after deletion');
  }

  // 6. Coupons CRUD Verification
  console.log('\nStep 6: Testing AdminService Coupons CRUD...');
  const newCoupon = await adminService.createCoupon({
    code: 'TESTCOUPON100',
    discountType: 'PERCENTAGE',
    discountValue: 15.00,
    expiresAt: new Date(Date.now() + 86400000), // tomorrow
    maxRedemptions: 50,
    isActive: true
  });
  console.log(`✔ Coupon created with ID: ${newCoupon.id}, code: ${newCoupon.code}`);

  const coupons = await adminService.getCoupons();
  const couponExists = coupons.some((c: any) => c.id === newCoupon.id);
  console.log(`✔ Created coupon is in coupons list: ${couponExists ? 'YES' : 'NO'}`);
  if (!couponExists) {
    throw new Error('Created coupon not found in coupon list');
  }

  const updatedCoupon = await adminService.updateCoupon(newCoupon.id, {
    discountValue: 20.00,
    isActive: false
  });
  console.log(`✔ Coupon updated. New discountValue: ${updatedCoupon.discountValue}, isActive: ${updatedCoupon.isActive}`);
  if (Number(updatedCoupon.discountValue) !== 20.00 || updatedCoupon.isActive !== false) {
    throw new Error('Coupon updates were not applied correctly');
  }

  await adminService.deleteCoupon(newCoupon.id);
  const couponsAfterDelete = await adminService.getCoupons();
  const couponExistsAfter = couponsAfterDelete.some((c: any) => c.id === newCoupon.id);
  console.log(`✔ Coupon deleted successfully (not in list): ${!couponExistsAfter ? 'YES' : 'NO'}`);
  if (couponExistsAfter) {
    throw new Error('Coupon still exists after deletion');
  }

  console.log('\n✔ All Admin backend service verifications passed successfully!');
}

run()
  .catch((err) => {
    console.error('❌ Verification failed:', err);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
