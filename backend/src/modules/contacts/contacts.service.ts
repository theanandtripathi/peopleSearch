import { prisma } from '@/config/database';
import { Contact, Prisma } from '@prisma/client';
import { FilterContactsInput } from './contacts.dto';
import { getProvider } from '@/providers/provider.registry';
import { NotFoundError } from '@/common/errors/app.error';
import { logger } from '@/config/logger';
import { UsageService, UsageLimitError } from '../payment/services/usage.service';

export interface PaginatedContactsResult {
  contacts: Contact[];
  total: number;
}

export class ContactsService {
  private usageService = new UsageService();
  async getContactsByCompany(filters: FilterContactsInput, userId?: string): Promise<PaginatedContactsResult> {
    const {
      companyId,
      departmentCategory,
      seniority,
      countryCode,
      emailVerified,
      search,
      page,
      limit,
    } = filters;

    // 1. Get the company to retrieve the domain
    const company = await prisma.company.findUnique({
      where: { id: companyId },
    });

    if (!company) {
      throw new NotFoundError(`Company with ID ${companyId}`);
    }

    const cleanDomain = company.domain.toLowerCase().trim();

    // 2. Build Prisma query condition
    const where: Prisma.ContactWhereInput = {
      companyId,
      deletedAt: null,
    };

    if (departmentCategory) {
      where.departmentCategory = {
        equals: departmentCategory,
        mode: 'insensitive',
      };
    }

    if (seniority) {
      if (Array.isArray(seniority)) {
        where.seniority = { in: seniority };
      } else {
        where.seniority = seniority;
      }
    }

    if (countryCode) {
      where.countryCode = {
        equals: countryCode,
        mode: 'insensitive',
      };
    }

    if (emailVerified !== undefined) {
      where.emailVerified = emailVerified;
    }

    if (search) {
      where.OR = [
        {
          fullName: {
            contains: search,
            mode: 'insensitive',
          },
        },
        {
          title: {
            contains: search,
            mode: 'insensitive',
          },
        },
      ];
    }

    // Check cache validity for this category
    const rawData = (company.rawProviderData as any) || {};
    const contactsFetchedCategories = rawData.contactsFetchedCategories || {};
    const categoryKey = departmentCategory ? departmentCategory.toLowerCase().trim() : 'all';
    const lastFetchedAt = contactsFetchedCategories[categoryKey];

    // Count existing contacts in DB matching filters
    const existingCount = await prisma.contact.count({ where });

    const isFresh = lastFetchedAt &&
      (new Date().getTime() - new Date(lastFetchedAt).getTime() < 30 * 24 * 60 * 60 * 1000);

    // 3. Fallback to Apollo if no contacts are in DB and cache is not fresh
    const shouldFetchFromApollo = existingCount < 5 && !isFresh;

    if (shouldFetchFromApollo) {
      try {
        if (userId) {
          // Check unique contact view limit first to avoid unnecessary Apollo calls
          const user = await prisma.user.findUnique({
            where: { id: userId },
            select: { plan: true }
          });
          if (user && user.plan === 'FREE') {
            const viewedEvents = await prisma.usageEvent.findMany({
              where: { userId, featureKey: 'CONTACT_VIEW' }
            });
            const viewedContactIds = new Set<string>(
              viewedEvents.map(e => (e.metadata as any)?.contactId).filter(Boolean)
            );
            if (viewedContactIds.size >= 5) {
              throw new UsageLimitError('APOLLO_REQUEST', 5);
            }
          }

          await this.usageService.checkLimit(userId, 'APOLLO_REQUEST', 1);
        }

        logger.info(`Contacts cache miss/stale for domain ${cleanDomain} and category ${categoryKey}. Fetching from Apollo...`);
        const provider = getProvider();
        let apolloContacts = await provider.searchContacts(cleanDomain, departmentCategory);

        // Keep only up to the requested limit to prevent extra caching
        const maxToCache = limit || 5;
        if (apolloContacts.length > maxToCache) {
          apolloContacts = apolloContacts.slice(0, maxToCache);
        }

        if (apolloContacts.length > 0) {
          await prisma.$transaction(async (tx) => {
            for (const contactData of apolloContacts) {
              if (!contactData.providerContactId) continue;

              await tx.contact.upsert({
                where: {
                  provider_providerContactId: {
                    provider: contactData.provider,
                    providerContactId: contactData.providerContactId,
                  },
                },
                create: {
                  companyId: company.id,
                  currentCompanyName: company.name,
                  firstName: contactData.firstName,
                  lastName: contactData.lastName,
                  fullName: contactData.fullName,
                  title: contactData.title,
                  headline: contactData.headline,
                  department: contactData.department,
                  departmentCategory: contactData.departmentCategory,
                  seniority: contactData.seniority,
                  employmentStatus: contactData.employmentStatus,
                  startDate: contactData.startDate,
                  endDate: contactData.endDate,
                  yearsAtCompany: contactData.yearsAtCompany,
                  totalYearsExp: contactData.totalYearsExp,
                  emailPrimary: contactData.emailPrimary,
                  emailWork: contactData.emailWork,
                  emailPersonal: contactData.emailPersonal,
                  emailVerified: contactData.emailVerified,
                  emailVerifiedAt: contactData.emailVerified ? new Date() : null,
                  emailVerificationScore: contactData.emailVerificationScore,
                  phonePrimary: contactData.phonePrimary,
                  phoneDirect: contactData.phoneDirect,
                  phoneMobile: contactData.phoneMobile,
                  phoneHq: contactData.phoneHq,
                  linkedinUrl: contactData.linkedinUrl,
                  linkedinId: contactData.linkedinId,
                  githubUsername: contactData.githubUsername,
                  twitterHandle: contactData.twitterHandle,
                  websiteUrl: contactData.websiteUrl,
                  city: contactData.city,
                  state: contactData.state,
                  country: contactData.country,
                  countryCode: contactData.countryCode,
                  latitude: contactData.latitude,
                  longitude: contactData.longitude,
                  skills: contactData.skills,
                  languages: contactData.languages,
                  notablePastCompanies: contactData.notablePastCompanies,
                  provider: contactData.provider,
                  providerContactId: contactData.providerContactId,
                  rawProviderData: contactData.rawProviderData,
                  cachedAt: new Date(),
                },
                update: {
                  companyId: company.id,
                  currentCompanyName: company.name,
                  firstName: contactData.firstName,
                  lastName: contactData.lastName,
                  fullName: contactData.fullName,
                  title: contactData.title,
                  headline: contactData.headline,
                  department: contactData.department,
                  departmentCategory: contactData.departmentCategory,
                  seniority: contactData.seniority,
                  employmentStatus: contactData.employmentStatus,
                  yearsAtCompany: contactData.yearsAtCompany,
                  emailPrimary: contactData.emailPrimary,
                  emailWork: contactData.emailWork,
                  emailVerified: contactData.emailVerified,
                  phonePrimary: contactData.phonePrimary,
                  linkedinUrl: contactData.linkedinUrl,
                  city: contactData.city,
                  state: contactData.state,
                  country: contactData.country,
                  latitude: contactData.latitude,
                  longitude: contactData.longitude,
                  skills: contactData.skills,
                  cachedAt: new Date(),
                },
              });
            }
          });
          logger.info(`Successfully cached ${apolloContacts.length} contacts for category ${categoryKey}.`);
        }

        // Update contactsFetchedCategories on company
        contactsFetchedCategories[categoryKey] = new Date().toISOString();
        await prisma.company.update({
          where: { id: company.id },
          data: {
            rawProviderData: {
              ...rawData,
              contactsFetchedCategories
            }
          }
        });
      } catch (err: any) {
        logger.error('Failed to fetch and cache contacts from provider:', { error: err instanceof Error ? err.message : String(err) });
      }
    } else {
      logger.info(`Contacts cache HIT for domain ${cleanDomain} and category ${categoryKey}. serving from DB.`);
    }

    // 4. Query contacts from database
    const skip = (page - 1) * limit;

    const [total, contacts] = await Promise.all([
      prisma.contact.count({ where }),
      prisma.contact.findMany({
        where,
        skip,
        take: limit,
        orderBy: {
          seniority: 'asc', // order by seniority enum index (C_SUITE first)
        },
      }),
    ]);

    if (userId && contacts.length > 0) {
      const user = await prisma.user.findUnique({
        where: { id: userId },
        select: { plan: true, lookupsRemaining: true }
      });
      if (user) {
        if (user.plan !== 'FREE') {
          if (user.lookupsRemaining < contacts.length) {
            throw new UsageLimitError('APOLLO_REQUEST', contacts.length);
          }
          await prisma.user.update({
            where: { id: userId },
            data: { lookupsRemaining: { decrement: contacts.length } }
          });
          try {
            await this.usageService.increment(userId, 'APOLLO_REQUEST', contacts.length);
          } catch (e) {
            logger.warn('Failed to increment Apollo request usage record:', e as any);
          }
        } else {
          const preViewedCount = await prisma.usageEvent.count({
            where: { userId, featureKey: 'CONTACT_VIEW' }
          });
          await this.checkAndRegisterContactViews(userId, contacts);
          const postViewedCount = await prisma.usageEvent.count({
            where: { userId, featureKey: 'CONTACT_VIEW' }
          });
          const newViews = postViewedCount - preViewedCount;
          if (newViews > 0) {
            await prisma.user.update({
              where: { id: userId },
              data: { lookupsRemaining: { decrement: newViews } }
            });
          }
        }
      }
    }

    return {
      contacts,
      total,
    };
  }

  async enrichLinkedin(linkedinUrl: string, userId?: string): Promise<Contact> {
    const cleanUrl = this.normalizeLinkedinUrl(linkedinUrl);

    // 1. Search database first
    const existingContact = await prisma.contact.findFirst({
      where: {
        linkedinUrl: {
          contains: cleanUrl,
          mode: 'insensitive',
        },
        deletedAt: null,
      },
    });

    if (existingContact) {
      logger.info('LinkedIn Profile Cache HIT — serving contact from database', { linkedinUrl, cleanUrl });
      if (userId) {
        const user = await prisma.user.findUnique({
          where: { id: userId },
          select: { plan: true, lookupsRemaining: true }
        });
        if (user) {
          if (user.plan !== 'FREE') {
            if (user.lookupsRemaining < 1) {
              throw new UsageLimitError('APOLLO_REQUEST', 1);
            }
            await prisma.user.update({
              where: { id: userId },
              data: { lookupsRemaining: { decrement: 1 } }
            });
            try {
              await this.usageService.increment(userId, 'APOLLO_REQUEST', 1);
            } catch (e) {
              logger.warn('Failed to increment Apollo request usage record:', e as any);
            }
          } else {
            const preViewedCount = await prisma.usageEvent.count({
              where: { userId, featureKey: 'CONTACT_VIEW' }
            });
            await this.checkAndRegisterContactViews(userId, [existingContact]);
            const postViewedCount = await prisma.usageEvent.count({
              where: { userId, featureKey: 'CONTACT_VIEW' }
            });
            const newViews = postViewedCount - preViewedCount;
            if (newViews > 0) {
              await prisma.user.update({
                where: { id: userId },
                data: { lookupsRemaining: { decrement: newViews } }
              });
            }
          }
        }
      }
      return existingContact;
    }

    logger.info('LinkedIn Profile Cache MISS — querying provider', { linkedinUrl, cleanUrl });

    if (userId) {
      const user = await prisma.user.findUnique({
        where: { id: userId },
        select: { lookupsRemaining: true }
      });
      if (user && user.lookupsRemaining < 1) {
        throw new UsageLimitError('APOLLO_REQUEST', 1);
      }
    }

    // 2. Query Apollo
    const provider = getProvider();
    const result = await provider.enrichContactByLinkedin(linkedinUrl);

    if (result.contacts.length === 0) {
      throw new NotFoundError(`LinkedIn contact at ${linkedinUrl}`);
    }

    const contactData = result.contacts[0];

    // 3. Write/Save to DB inside a transaction
    const savedContact = await prisma.$transaction(async (tx) => {
      // Upsert company
      const company = await tx.company.upsert({
        where: { domain: result.company.domain },
        create: {
          name: result.company.name,
          domain: result.company.domain,
          normalizedDomain: result.company.domain,
          description: result.company.description,
          logoUrl: result.company.logoUrl,
          industry: result.company.industry,
          subIndustry: result.company.subIndustry,
          type: result.company.type,
          keywords: result.company.keywords,
          techStack: result.company.techStack,
          employeeCount: result.company.employeeCount,
          employeeRange: result.company.employeeRange,
          revenue: result.company.revenue,
          revenueRange: result.company.revenueRange,
          foundedYear: result.company.foundedYear,
          hqCity: result.company.hqCity,
          hqState: result.company.hqState,
          hqCountry: result.company.hqCountry,
          websiteUrl: result.company.websiteUrl,
          linkedinUrl: result.company.linkedinUrl,
          twitterHandle: result.company.twitterHandle,
          crunchbaseUrl: result.company.crunchbaseUrl,
          fundingStage: result.company.fundingStage,
          totalFunding: result.company.totalFunding,
          lastFundingDate: result.company.lastFundingDate,
          lastFundingRound: result.company.lastFundingRound,
          investors: result.company.investors,
          provider: result.company.provider,
          providerCompanyId: result.company.providerCompanyId,
          rawProviderData: result.company.rawProviderData,
          cachedAt: new Date(),
          searchCount: 1,
        },
        update: {
          name: result.company.name,
          description: result.company.description,
          logoUrl: result.company.logoUrl,
          industry: result.company.industry,
          subIndustry: result.company.subIndustry,
          type: result.company.type,
          keywords: result.company.keywords,
          techStack: result.company.techStack,
          employeeCount: result.company.employeeCount,
          employeeRange: result.company.employeeRange,
          revenue: result.company.revenue,
          revenueRange: result.company.revenueRange,
          hqCity: result.company.hqCity,
          hqState: result.company.hqState,
          hqCountry: result.company.hqCountry,
          websiteUrl: result.company.websiteUrl,
          linkedinUrl: result.company.linkedinUrl,
          twitterHandle: result.company.twitterHandle,
          crunchbaseUrl: result.company.crunchbaseUrl,
          fundingStage: result.company.fundingStage,
          totalFunding: result.company.totalFunding,
          lastFundingDate: result.company.lastFundingDate,
          lastFundingRound: result.company.lastFundingRound,
          investors: result.company.investors,
          provider: result.company.provider,
          providerCompanyId: result.company.providerCompanyId,
          rawProviderData: result.company.rawProviderData,
          cachedAt: new Date(),
          searchCount: { increment: 1 },
        },
      });

      // Upsert contact
      return tx.contact.upsert({
        where: {
          provider_providerContactId: {
            provider: contactData.provider,
            providerContactId: contactData.providerContactId || '',
          },
        },
        create: {
          companyId: company.id,
          currentCompanyName: company.name,
          firstName: contactData.firstName,
          lastName: contactData.lastName,
          fullName: contactData.fullName,
          title: contactData.title,
          headline: contactData.headline,
          department: contactData.department,
          departmentCategory: contactData.departmentCategory,
          seniority: contactData.seniority,
          employmentStatus: contactData.employmentStatus,
          startDate: contactData.startDate,
          endDate: contactData.endDate,
          yearsAtCompany: contactData.yearsAtCompany,
          totalYearsExp: contactData.totalYearsExp,
          emailPrimary: contactData.emailPrimary,
          emailWork: contactData.emailWork,
          emailPersonal: contactData.emailPersonal,
          emailVerified: contactData.emailVerified,
          emailVerifiedAt: contactData.emailVerified ? new Date() : null,
          emailVerificationScore: contactData.emailVerificationScore,
          phonePrimary: contactData.phonePrimary,
          phoneDirect: contactData.phoneDirect,
          phoneMobile: contactData.phoneMobile,
          phoneHq: contactData.phoneHq,
          linkedinUrl: contactData.linkedinUrl,
          linkedinId: contactData.linkedinId,
          githubUsername: contactData.githubUsername,
          twitterHandle: contactData.twitterHandle,
          websiteUrl: contactData.websiteUrl,
          city: contactData.city,
          state: contactData.state,
          country: contactData.country,
          countryCode: contactData.countryCode,
          latitude: contactData.latitude,
          longitude: contactData.longitude,
          skills: contactData.skills,
          languages: contactData.languages,
          notablePastCompanies: contactData.notablePastCompanies,
          provider: contactData.provider,
          providerContactId: contactData.providerContactId,
          rawProviderData: contactData.rawProviderData,
          cachedAt: new Date(),
        },
        update: {
          companyId: company.id,
          currentCompanyName: company.name,
          firstName: contactData.firstName,
          lastName: contactData.lastName,
          fullName: contactData.fullName,
          title: contactData.title,
          headline: contactData.headline,
          department: contactData.department,
          departmentCategory: contactData.departmentCategory,
          seniority: contactData.seniority,
          employmentStatus: contactData.employmentStatus,
          yearsAtCompany: contactData.yearsAtCompany,
          emailPrimary: contactData.emailPrimary,
          emailWork: contactData.emailWork,
          emailVerified: contactData.emailVerified,
          phonePrimary: contactData.phonePrimary,
          linkedinUrl: contactData.linkedinUrl,
          city: contactData.city,
          state: contactData.state,
          country: contactData.country,
          latitude: contactData.latitude,
          longitude: contactData.longitude,
          skills: contactData.skills,
          cachedAt: new Date(),
        },
      });
    });

    if (userId) {
      const user = await prisma.user.findUnique({
        where: { id: userId },
        select: { plan: true }
      });
      if (user && user.plan !== 'FREE') {
        await prisma.user.update({
          where: { id: userId },
          data: { lookupsRemaining: { decrement: 1 } }
        });
        try {
          await this.usageService.increment(userId, 'APOLLO_REQUEST', 1);
        } catch (e) {
          logger.warn('Failed to increment Apollo request usage record:', e as any);
        }
      } else {
        const preViewedCount = await prisma.usageEvent.count({
          where: { userId, featureKey: 'CONTACT_VIEW' }
        });
        await this.checkAndRegisterContactViews(userId, [savedContact]);
        const postViewedCount = await prisma.usageEvent.count({
          where: { userId, featureKey: 'CONTACT_VIEW' }
        });
        const newViews = postViewedCount - preViewedCount;
        if (newViews > 0) {
          await prisma.user.update({
            where: { id: userId },
            data: { lookupsRemaining: { decrement: newViews } }
          });
        }
      }
    }
    return savedContact;
  }

  private normalizeLinkedinUrl(url: string): string {
    return url.toLowerCase().trim()
      .replace(/^(https?:\/\/)?(www\.)?/, '')
      .split('?')[0]
      .replace(/\/$/, '');
  }

  private async checkAndRegisterContactViews(userId: string, contacts: Contact[]): Promise<void> {
    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: { plan: true }
    });

    if (!user || user.plan !== 'FREE') {
      return; // Only enforce unique contact limit on Free users
    }

    const viewedEvents = await prisma.usageEvent.findMany({
      where: {
        userId,
        featureKey: 'CONTACT_VIEW',
      }
    });

    const viewedContactIds = new Set<string>(
      viewedEvents.map(e => (e.metadata as any)?.contactId).filter(Boolean)
    );

    for (const contact of contacts) {
      if (!viewedContactIds.has(contact.id)) {
        if (viewedContactIds.size >= 5) {
          throw new UsageLimitError('APOLLO_REQUEST', 5);
        }

        await prisma.usageEvent.create({
          data: {
            userId,
            featureKey: 'CONTACT_VIEW',
            quantity: 1,
            metadata: { contactId: contact.id }
          }
        });
        viewedContactIds.add(contact.id);
      }
    }
  }
}
