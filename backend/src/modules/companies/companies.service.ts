import { prisma } from '@/config/database';
import { getProvider } from '@/providers/provider.registry';
import { Company, Contact } from '@prisma/client';
import { logger } from '@/config/logger';

export interface CompanySearchResult {
  company: Company & { founderName?: string | null };
  contacts: Contact[];
  meta: {
    cached: boolean;
    provider: string;
    totalContacts: number;
  };
}

export class CompaniesService {
  async searchOrIngest(domain: string, lat?: number | null, lng?: number | null): Promise<CompanySearchResult> {
    const cleanDomain = domain.toLowerCase().trim();

    // 1. Check local PostgreSQL cache
    const existingCompany = await prisma.company.findUnique({
      where: { domain: cleanDomain },
    });

    if (existingCompany) {
      const isFresh = this.isCacheFresh(existingCompany.cachedAt, existingCompany.cacheTtlDays);
      if (isFresh) {
        logger.info('Cache HIT — serving company from database', { domain: cleanDomain, lat, lng });

        // Increment search count asynchronously
        prisma.company.update({
          where: { id: existingCompany.id },
          data: { searchCount: { increment: 1 } },
        }).catch((err) => logger.warn('Failed to increment search count', { error: err }));

        // Detect founder from DB
        const founder = await prisma.contact.findFirst({
          where: {
            companyId: existingCompany.id,
            deletedAt: null,
            OR: [
              { title: { contains: 'founder', mode: 'insensitive' } },
              { title: { contains: 'co-founder', mode: 'insensitive' } }
            ]
          }
        });

        return {
          company: {
            ...existingCompany,
            founderName: founder ? founder.fullName : null,
          },
          contacts: [], // return empty array on company load
          meta: {
            cached: true,
            provider: 'database',
            totalContacts: 0,
          },
        };
      }
      logger.info('Cache STALE — refreshing company data', { domain: cleanDomain });
    } else {
      logger.info('Cache MISS — querying provider for company', { domain: cleanDomain });
    }

    // 2. Fetch from active provider (Apollo)
    const provider = getProvider();
    const result = await provider.searchByDomain(cleanDomain);

    // 3. Write/Update in database using a transaction
    return prisma.$transaction(async (tx) => {
      // Upsert company
      const company = await tx.company.upsert({
        where: { domain: cleanDomain },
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
          searchCount: existingCompany ? existingCompany.searchCount + 1 : 1,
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

      // Detect founder from DB if any exists from previous queries
      const founder = await tx.contact.findFirst({
        where: {
          companyId: company.id,
          deletedAt: null,
          OR: [
            { title: { contains: 'founder', mode: 'insensitive' } },
            { title: { contains: 'co-founder', mode: 'insensitive' } }
          ]
        }
      });

      return {
        company: {
          ...company,
          founderName: founder ? founder.fullName : null,
        },
        contacts: [],
        meta: {
          cached: false,
          provider: company.provider,
          totalContacts: 0,
        },
      };
    });
  }

  private isCacheFresh(cachedAt: Date | null, ttlDays: number): boolean {
    if (!cachedAt) return false;
    const now = new Date();
    const expiry = new Date(cachedAt.getTime() + ttlDays * 24 * 60 * 60 * 1000);
    return expiry > now;
  }
}
