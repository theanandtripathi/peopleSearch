import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcryptjs';

const prisma = new PrismaClient();

async function run() {
  console.log('--- ADMIN SEEDING SCRIPT ---');
  const email = 'admin@peoplescope.com';
  const password = 'AdminPassword123!';
  const fullName = 'System Administrator';

  const existing = await prisma.user.findFirst({
    where: { email: email.toLowerCase() },
  });

  if (existing) {
    console.log(`User ${email} already exists. Promoting to ADMIN and ENTERPRISE...`);
    const updated = await prisma.user.update({
      where: { id: existing.id },
      data: {
        role: 'ADMIN',
        plan: 'ENTERPRISE',
        lookupsLimit: 10000,
        lookupsRemaining: 10000,
        isActive: true,
      },
    });
    console.log('✔ Promotion successful. User ID:', updated.id);
  } else {
    console.log(`Creating new Admin user: ${email}...`);
    const passwordHash = await bcrypt.hash(password, 12);
    
    // We run in a transaction to create User and UserPreference records
    const user = await prisma.$transaction(async (tx) => {
      const u = await tx.user.create({
        data: {
          email: email.toLowerCase(),
          password: passwordHash,
          fullName,
          authProvider: 'EMAIL',
          emailVerified: true,
          role: 'ADMIN',
          plan: 'ENTERPRISE',
          lookupsLimit: 10000,
          lookupsRemaining: 10000,
          isActive: true,
        },
      });

      await tx.userPreference.create({
        data: {
          userId: u.id,
          theme: 'SYSTEM',
          sidebarPosition: 'RIGHT',
          sidebarWidth: 380,
          defaultPanel: 'contacts',
          autoDetect: true,
          defaultSort: 'relevance',
        },
      });

      return u;
    });

    console.log('✔ Admin user created successfully. ID:', user.id);
  }
}

run()
  .catch((err) => console.error('❌ Seeding failed:', err))
  .finally(() => prisma.$disconnect());
