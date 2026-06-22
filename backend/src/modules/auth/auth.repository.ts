import { prisma } from '@/config/database';
import { User, AuthProvider } from '@prisma/client';

export class AuthRepository {
  async findByEmail(email: string): Promise<User | null> {
    return prisma.user.findFirst({
      where: {
        email: email.toLowerCase(),
        deletedAt: null,
      },
    });
  }

  async findById(id: string): Promise<User | null> {
    return prisma.user.findFirst({
      where: {
        id,
        deletedAt: null,
      },
    });
  }

  async findByGoogleId(googleId: string): Promise<User | null> {
    return prisma.user.findFirst({
      where: {
        googleId,
        deletedAt: null,
      },
    });
  }

  async findByIp(ip: string): Promise<User | null> {
    if (!ip) return null;
    return prisma.user.findFirst({
      where: {
        lastIpAddress: ip,
        deletedAt: null,
      },
      orderBy: {
        lastLoginAt: 'desc',
      },
    });
  }

  async createUser(data: {
    email: string;
    password?: string;
    fullName: string;
    authProvider: AuthProvider;
    googleId?: string;
    emailVerified?: boolean;
    avatarUrl?: string;
    lastIpAddress?: string;
  }): Promise<User> {
    // Run creation in a transaction to guarantee both User and UserPreference records are created
    return prisma.$transaction(async (tx) => {
      const user = await tx.user.create({
        data: {
          email: data.email.toLowerCase(),
          password: data.password || null,
          fullName: data.fullName,
          authProvider: data.authProvider,
          googleId: data.googleId || null,
          emailVerified: data.emailVerified ?? false,
          avatarUrl: data.avatarUrl || null,
          lastIpAddress: data.lastIpAddress || null,
        },
      });

      // Initialize default preferences for the user
      await tx.userPreference.create({
        data: {
          userId: user.id,
          theme: 'SYSTEM',
          sidebarPosition: 'RIGHT',
          sidebarWidth: 380,
          defaultPanel: 'contacts',
          autoDetect: true,
          defaultSort: 'relevance',
          notifyContactUpdate: true,
          notifyCompanyUpdate: true,
          notifyBrowser: false,
          analyticsOptOut: false,
          searchHistoryTrack: true,
        },
      });

      // Automatically assign a FREE active subscription to the user on registration
      const freePlan = await tx.plan.findUnique({
        where: { slug: 'free' }
      });
      if (freePlan) {
        const start = new Date();
        const end = new Date();
        end.setFullYear(end.getFullYear() + 10);

        await tx.subscription.create({
          data: {
            userId: user.id,
            planId: freePlan.id,
            status: 'ACTIVE',
            providerSubscriptionId: `sub_free_${user.id}_${Math.random().toString(36).substring(7)}`,
            currentPeriodStart: start,
            currentPeriodEnd: end,
          }
        });
      }

      return user;
    });
  }

  async updateLastLoginAndIp(id: string, ip: string): Promise<void> {
    await prisma.user.update({
      where: { id },
      data: {
        lastLoginAt: new Date(),
        lastIpAddress: ip,
      },
    });
  }
}
