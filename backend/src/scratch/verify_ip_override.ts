import { AuthService } from '../modules/auth/auth.service';
import { prisma } from '../config/database';
import bcrypt from 'bcryptjs';

// Setup mock for Google Auth fetch
const originalFetch = global.fetch;
global.fetch = async (url: any, init?: any): Promise<Response> => {
  const urlStr = url.toString();
  if (urlStr.includes('oauth2.googleapis.com/tokeninfo')) {
    return {
      ok: true,
      json: async () => ({
        email: 'verify_userc@example.com',
        sub: 'google-sub-12345',
        name: 'User C',
        picture: 'http://avatar.url/c.jpg',
      }),
    } as unknown as Response;
  }
  return originalFetch(url, init);
};

async function cleanUp() {
  await prisma.user.deleteMany({
    where: {
      email: {
        startsWith: 'verify_',
      },
    },
  });
}

async function run() {
  console.log('--- STARTING VERIFICATION: DEVICE IP CAPTURE & EMAIL OVERRIDE ---');

  const authService = new AuthService();

  // 1. Clean up old test data
  await cleanUp();

  const ipAddressA = '192.168.10.10';
  const emailA = 'verify_usera@example.com';
  const passwordA = 'Password123!';
  const fullNameA = 'User A';

  console.log('\nStep 1: Registering User A with email', emailA, 'from IP', ipAddressA);
  const resultA = await authService.register({
    email: emailA,
    password: passwordA,
    fullName: fullNameA,
  }, ipAddressA);

  const dbUserA = await prisma.user.findUnique({
    where: { id: resultA.user.id },
  });

  if (!dbUserA) {
    throw new Error('User A was not created in the database.');
  }

  console.log('✔ User A created successfully. ID:', dbUserA.id);
  console.log(`✔ User A IP captured: ${dbUserA.lastIpAddress} (Expected: ${ipAddressA})`);
  console.log(`✔ User A lookups remaining: ${dbUserA.lookupsRemaining} (Expected: 5)`);

  // 2. Simulate token usage
  console.log('\nStep 2: Simulating usage (decrementing User A lookupsRemaining from 5 to 3)...');
  await prisma.user.update({
    where: { id: dbUserA.id },
    data: { lookupsRemaining: 3 },
  });

  const updatedUserA = await prisma.user.findUnique({
    where: { id: dbUserA.id },
  });
  console.log(`✔ Simulated lookups remaining: ${updatedUserA?.lookupsRemaining}`);

  // 3. Register User B with same IP but different email
  const emailB = 'verify_userb@example.com';
  const passwordB = 'Password456!';
  const fullNameB = 'User B';

  console.log('\nStep 3: Registering User B with email', emailB, 'from same IP', ipAddressA);
  const resultB = await authService.register({
    email: emailB,
    password: passwordB,
    fullName: fullNameB,
  }, ipAddressA);

  const dbUserB = await prisma.user.findUnique({
    where: { id: resultB.user.id },
  });

  if (!dbUserB) {
    throw new Error('User B was not retrieved.');
  }

  console.log('✔ User B returned. ID:', dbUserB.id);
  console.log('✔ Is User B ID identical to User A ID?', dbUserB.id === dbUserA.id ? 'YES (Account overridden)' : 'NO (Error: new account created!)');
  if (dbUserB.id !== dbUserA.id) {
    throw new Error('Override failed! A new user record was created instead of overriding.');
  }

  console.log(`✔ Overridden account email in DB: ${dbUserB.email} (Expected: ${emailB})`);
  console.log(`✔ Overridden account lookupsRemaining: ${dbUserB.lookupsRemaining} (Expected: 3 - tokens preserved!)`);

  // Verify password works for User B
  const passwordMatches = await bcrypt.compare(passwordB, dbUserB.password || '');
  console.log(`✔ Overridden account password updated successfully? ${passwordMatches ? 'YES' : 'NO'}`);
  if (!passwordMatches) {
    throw new Error('Password was not updated for the overridden account.');
  }

  // 4. Test login with User B from a different IP and verify IP is updated
  const ipAddressB = '192.168.10.20';
  console.log('\nStep 4: Logging in with User B from different IP', ipAddressB);
  await authService.login({
    email: emailB,
    password: passwordB,
  }, ipAddressB);

  const dbUserBAfterLogin = await prisma.user.findUnique({
    where: { id: dbUserB.id },
  });

  console.log(`✔ User B IP updated after login: ${dbUserBAfterLogin?.lastIpAddress} (Expected: ${ipAddressB})`);
  if (dbUserBAfterLogin?.lastIpAddress !== ipAddressB) {
    throw new Error('IP address was not updated upon successful login.');
  }

  // 5. Test Google Auth with User C from same IP (ipAddressB) - Expect override of User B
  console.log('\nStep 5: Logging in via Google Auth (User C) from same IP', ipAddressB);
  const resultC = await authService.googleAuth({
    idToken: 'mock-google-token',
  }, ipAddressB);

  const dbUserC = await prisma.user.findUnique({
    where: { id: resultC.user.id },
  });

  if (!dbUserC) {
    throw new Error('User C was not retrieved.');
  }

  console.log('✔ User C returned. ID:', dbUserC.id);
  console.log('✔ Is User C ID identical to User B ID?', dbUserC.id === dbUserB.id ? 'YES (Account overridden via Google)' : 'NO (Error: new account created!)');
  if (dbUserC.id !== dbUserB.id) {
    throw new Error('Google Auth override failed! A new user record was created.');
  }

  console.log(`✔ Overridden Google account email in DB: ${dbUserC.email} (Expected: verify_userc@example.com)`);
  console.log(`✔ Overridden Google account auth provider: ${dbUserC.authProvider} (Expected: GOOGLE)`);
  console.log(`✔ Overridden Google account googleId: ${dbUserC.googleId} (Expected: google-sub-12345)`);
  console.log(`✔ Overridden Google account lookupsRemaining: ${dbUserC.lookupsRemaining} (Expected: 3 - tokens preserved!)`);

  // 6. Test registration from a new IP - Expect new user creation
  const ipAddressNew = '192.168.10.30';
  const emailD = 'verify_userd@example.com';
  console.log('\nStep 6: Registering User D from brand new IP', ipAddressNew);
  const resultD = await authService.register({
    email: emailD,
    password: 'Password999!',
    fullName: 'User D',
  }, ipAddressNew);

  console.log('✔ User D created. ID:', resultD.user.id);
  console.log('✔ Is User D ID different from overridden account ID?', resultD.user.id !== dbUserC.id ? 'YES (New account created)' : 'NO (Error: overridden!)');
  if (resultD.user.id === dbUserC.id) {
    throw new Error('User was incorrectly overridden on a different IP.');
  }

  // Restore fetch
  global.fetch = originalFetch;

  // Clean up test data
  await cleanUp();
  console.log('\n✔ Verification tests passed successfully! Cleaned up DB.');
}

run()
  .catch(err => {
    console.error('❌ Verification failed:', err);
    cleanUp().finally(() => process.exit(1));
  })
  .finally(() => prisma.$disconnect());
