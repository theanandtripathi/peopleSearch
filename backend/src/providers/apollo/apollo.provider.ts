import { DataProvider, Seniority, EmploymentStatus } from '@prisma/client';
import { IDataProvider, ProviderCompanyResult, ProviderContactResult, ProviderSearchResult } from '../provider.interface';
import { env } from '@/config/env';
import { logger } from '@/config/logger';
import { NotFoundError } from '@/common/errors/app.error';

export class ApolloProvider implements IDataProvider {
  private apiKey: string | undefined;
  private baseUrl: string;

  constructor() {
    this.apiKey = env.APOLLO_API_KEY;
    this.baseUrl = env.APOLLO_API_BASE_URL;
  }

  async searchByDomain(domain: string): Promise<ProviderSearchResult> {
    const cleanDomain = this.normalizeDomain(domain);

    if (!this.apiKey || this.apiKey.trim() === '') {
      logger.info('APOLLO_API_KEY not set. Serving dynamic mock data for domain:', { domain: cleanDomain });
      return {
        company: this.generateMockData(cleanDomain).company,
        contacts: [],
      };
    }

    try {
      logger.info(`Fetching data from Apollo API for domain: ${cleanDomain}`);

      // 1. Fetch Company Enrichment (GET)
      const companyResponse = await fetch(`${this.baseUrl}organizations/enrich?domain=${encodeURIComponent(cleanDomain)}`, {
        method: 'GET',
        headers: {
          'Accept': 'application/json',
          'Cache-Control': 'no-cache',
          'Content-Type': 'application/json',
          'x-api-key': this.apiKey
        }
      });

      if (!companyResponse.ok) {
        if (companyResponse.status === 404) {
          throw new NotFoundError(`Company with domain ${cleanDomain}`);
        }
        throw new Error(`Apollo Company API error: ${companyResponse.status} ${companyResponse.statusText}`);
      }

      const companyData = (await companyResponse.json()) as any;
      const apolloOrg = companyData.organization;

      if (!apolloOrg) {
        throw new NotFoundError(`Company with domain ${cleanDomain}`);
      }

      // Map to clean structures
      const companyResult = this.mapCompany(apolloOrg, cleanDomain);

      return {
        company: companyResult,
        contacts: [],
      };
    } catch (error) {
      logger.error('Apollo API search failed', {
        domain: cleanDomain,
        error: error instanceof Error ? error.message : String(error),
      });
      throw error;
    }
  }

  async searchContacts(domain: string, departmentCategory?: string): Promise<ProviderContactResult[]> {
    const cleanDomain = this.normalizeDomain(domain);

    if (!this.apiKey || this.apiKey.trim() === '') {
      logger.info('APOLLO_API_KEY not set. Serving mock contacts for domain:', { domain: cleanDomain, departmentCategory });
      const allMock = this.generateMockData(cleanDomain).contacts;
      if (departmentCategory && departmentCategory !== 'all' && departmentCategory !== '') {
        return allMock.filter(c => c.departmentCategory === departmentCategory);
      }
      return allMock;
    }

    try {
      logger.info(`Fetching contacts from Apollo API for domain: ${cleanDomain}, category: ${departmentCategory}`);

      const searchBody: any = {
        q_organization_domains_list: [cleanDomain],
        page: 1,
        per_page: 5
      };

      if (departmentCategory && departmentCategory !== 'all' && departmentCategory !== '') {
        const titles = this.getTitlesForCategory(departmentCategory);
        if (titles.length > 0) {
          searchBody.person_titles = titles;
        }
      }

      const peopleSearchResponse = await fetch(`${this.baseUrl}mixed_people/api_search`, {
        method: 'POST',
        headers: {
          'Accept': 'application/json',
          'Cache-Control': 'no-cache',
          'Content-Type': 'application/json',
          'x-api-key': this.apiKey as string
        },
        body: JSON.stringify(searchBody)
      });

      if (!peopleSearchResponse.ok) {
        logger.warn(`Apollo People Search API error: ${peopleSearchResponse.status} ${peopleSearchResponse.statusText}. Returning empty contacts.`);
        return [];
      }

      const searchData = (await peopleSearchResponse.json()) as any;
      const searchPeople = searchData.people || [];

      let apolloPeople: any[] = [];
      const personIds = searchPeople.map((p: any) => p.id || p.apollo_people_id).filter(Boolean);

      if (personIds.length > 0) {
        logger.info(`Enriching ${personIds.length} contacts via Apollo bulk_match in batches of 10...`);
        const chunkSize = 10;
        const batches: string[][] = [];
        for (let i = 0; i < personIds.length; i += chunkSize) {
          batches.push(personIds.slice(i, i + chunkSize));
        }

        const enrichPromises = batches.map(async (batch) => {
          try {
            const enrichmentResponse = await fetch(`${this.baseUrl}people/bulk_match?reveal_personal_emails=true&reveal_phone_number=true&webhook_url=https://example.com/webhook`, {
              method: 'POST',
              headers: {
                'Accept': 'application/json',
                'Cache-Control': 'no-cache',
                'Content-Type': 'application/json',
                'x-api-key': this.apiKey as string
              },
              body: JSON.stringify({
                details: batch.map((id) => ({ id }))
              })
            });

            if (!enrichmentResponse.ok) {
              logger.warn(`Apollo Bulk Match batch error: ${enrichmentResponse.status} ${enrichmentResponse.statusText}`);
              return [];
            }

            const enrichData = (await enrichmentResponse.json()) as any;
            return enrichData.people || enrichData.matches || enrichData.contacts || [];
          } catch (err) {
            logger.error('Error during Apollo Bulk Match batch request:', { error: err instanceof Error ? err.message : String(err) });
            return [];
          }
        });

        const results = await Promise.all(enrichPromises);
        apolloPeople = results.flat();

        if (apolloPeople.length === 0) {
          logger.warn('All Apollo Bulk Match batches failed or returned empty. Using search profiles.');
          apolloPeople = searchPeople;
        }
      } else {
        apolloPeople = searchPeople;
      }

      return apolloPeople.map((p: any) => this.mapContact(p));
    } catch (error) {
      logger.error('Apollo API contacts search failed', {
        domain: cleanDomain,
        category: departmentCategory,
        error: error instanceof Error ? error.message : String(error),
      });
      throw error;
    }
  }

  async enrichContactByLinkedin(linkedinUrl: string): Promise<ProviderSearchResult> {
    const match = linkedinUrl.match(/\/in\/([^\/\?#]+)/i);
    const handle = match ? match[1] : 'unknown-linkedin';

    if (!this.apiKey || this.apiKey.trim() === '') {
      logger.info('APOLLO_API_KEY not set. Serving mock LinkedIn enrichment data for:', { linkedinUrl, handle });
      
      const nameParts = handle.split(/[-_]/).map(s => s.charAt(0).toUpperCase() + s.slice(1));
      const firstName = nameParts[0] || 'Sneha';
      const lastName = nameParts[1] || 'Kannojiya';
      const fullName = `${firstName} ${lastName}`;
      const domain = 'picks_pool.com';
      const companyName = 'PicksPool';

      const mockCompany: ProviderCompanyResult = {
        name: companyName,
        domain: domain,
        description: `${companyName} is a leading digital platform providing innovative solutions at scale.`,
        logoUrl: `https://logo.clearbit.com/${domain}`,
        industry: 'Technology',
        subIndustry: 'Software',
        type: 'Private',
        keywords: ['SaaS', 'Cloud', 'Automation', 'Enterprise'],
        techStack: ['React', 'TypeScript', 'Node.js', 'PostgreSQL', 'AWS'],
        employeeCount: 250,
        employeeRange: '101-500',
        revenue: BigInt(50000000),
        revenueRange: '$10M-$50M',
        foundedYear: 2018,
        hqCity: 'San Francisco',
        hqState: 'California',
        hqCountry: 'United States',
        websiteUrl: `https://${domain}`,
        linkedinUrl: `https://linkedin.com/company/${companyName.toLowerCase()}`,
        twitterHandle: companyName.toLowerCase(),
        crunchbaseUrl: null,
        githubUrl: null,
        fundingStage: 'Series B',
        totalFunding: BigInt(35000000),
        lastFundingDate: new Date('2024-02-15'),
        lastFundingRound: 'Series B',
        investors: ['Sequoia Capital', 'Andreessen Horowitz'],
        provider: DataProvider.APOLLO,
        providerCompanyId: `mock-comp-${domain}`,
        rawProviderData: { isMock: true },
      };

      const mockContact: ProviderContactResult = {
        firstName: firstName,
        lastName: lastName,
        fullName: fullName,
        title: 'Software Developer SDE 1',
        headline: `Software Developer SDE 1 @ ${companyName} | Backend Developer | Java`,
        department: 'Engineering',
        departmentCategory: 'engineering',
        seniority: Seniority.MID,
        employmentStatus: EmploymentStatus.ACTIVE,
        yearsAtCompany: 1.5,
        emailPrimary: `${firstName.toLowerCase()}.${lastName.toLowerCase()}@${domain}`,
        emailWork: `${firstName.toLowerCase()}.${lastName.toLowerCase()}@${domain}`,
        emailVerified: true,
        emailVerificationScore: 0.99,
        phonePrimary: '+919876543210',
        phoneDirect: '+919876543210',
        linkedinUrl: linkedinUrl,
        linkedinId: handle,
        githubUsername: firstName.toLowerCase(),
        twitterHandle: firstName.toLowerCase(),
        city: 'Noida',
        state: 'Uttar Pradesh',
        country: 'India',
        countryCode: 'IN',
        latitude: 28.5355,
        longitude: 77.3910,
        skills: ['Java', 'Spring Boot', 'TypeScript', 'PostgreSQL'],
        languages: ['English', 'Hindi'],
        notablePastCompanies: [],
        provider: DataProvider.APOLLO,
        providerContactId: `mock-linkedin-${handle}`,
        rawProviderData: { isMock: true },
      };

      return {
        company: mockCompany,
        contacts: [mockContact]
      };
    }

    try {
      logger.info(`Fetching LinkedIn profile enrichment from Apollo API for URL: ${linkedinUrl}`);

      const response = await fetch(`${this.baseUrl}people/match?reveal_personal_emails=true&reveal_phone_number=true&webhook_url=https://example.com/webhook`, {
        method: 'POST',
        headers: {
          'Accept': 'application/json',
          'Cache-Control': 'no-cache',
          'Content-Type': 'application/json',
          'x-api-key': this.apiKey as string
        },
        body: JSON.stringify({
          linkedin_url: linkedinUrl
        })
      });

      if (!response.ok) {
        if (response.status === 404) {
          throw new NotFoundError(`LinkedIn contact at ${linkedinUrl}`);
        }
        throw new Error(`Apollo People Match API error: ${response.status} ${response.statusText}`);
      }

      const data = (await response.json()) as any;
      const person = data.person;
      if (!person) {
        throw new NotFoundError(`LinkedIn contact at ${linkedinUrl}`);
      }

      let org = person.organization;
      if (!org) {
        logger.info('Apollo matched person does not have organization metadata. Generating placeholder company info.', {
          company_name: person.company_name,
          company_domain: person.company_domain
        });
        org = {
          id: `placeholder-${person.company_id || 'independent'}`,
          name: person.company_name || 'Independent Professional',
          primary_domain: person.company_domain || 'independent-professional.com',
          website_url: person.company_domain ? `https://${person.company_domain}` : 'https://independent-professional.com',
          short_description: 'Independent professional or placeholder organization.',
          industry: 'Professional Services'
        };
      }

      const domain = org.primary_domain || this.normalizeDomain(org.website_url || '') || 'unknown.com';
      const companyResult = this.mapCompany(org, domain);
      const contactResult = this.mapContact(person);
      contactResult.linkedinUrl = person.linkedin_url || linkedinUrl;

      return {
        company: companyResult,
        contacts: [contactResult]
      };
    } catch (error) {
      logger.error('Apollo API LinkedIn match failed', {
        linkedinUrl,
        error: error instanceof Error ? error.message : String(error),
      });
      throw error;
    }
  }

  private getTitlesForCategory(category: string): string[] {
    const cat = category.toLowerCase().trim();
    if (cat === 'engineering') {
      return ['engineer', 'developer', 'cto', 'architect', 'software', 'programmer'];
    }
    if (cat === 'sales') {
      return ['sales', 'account executive', 'business development', 'sdr', 'bdr', 'account manager'];
    }
    if (cat === 'marketing') {
      return ['marketing', 'growth', 'seo', 'brand', 'cmo', 'social media'];
    }
    if (cat === 'product') {
      return ['product manager', 'pm', 'cpo', 'product designer', 'designer'];
    }
    if (cat === 'hr') {
      return ['hr', 'human resources', 'recruiter', 'talent', 'people operations'];
    }
    if (cat === 'finance') {
      return ['finance', 'accounting', 'treasury', 'cfo', 'accountant', 'controller'];
    }
    if (cat === 'operations') {
      return ['operations', 'ops', 'admin', 'support', 'coo', 'customer success'];
    }
    return [];
  }

  private normalizeDomain(domain: string): string {
    return domain.toLowerCase().replace(/^(https?:\/\/)?(www\.)?/, '').split('/')[0];
  }

  private mapCompany(org: any, domain: string): ProviderCompanyResult {
    const parseBigInt = (val: any): bigint | null => {
      if (!val) return null;
      try {
        return BigInt(Math.floor(Number(val)));
      } catch {
        return null;
      }
    };

    return {
      name: org.name || this.capitalize(domain.split('.')[0]),
      domain: domain,
      description: org.short_description || org.description || null,
      logoUrl: org.logo_url || `https://logo.clearbit.com/${domain}`,
      industry: org.industry || null,
      subIndustry: org.sub_industry || null,
      type: org.type || null,
      keywords: org.keywords || [],
      techStack: org.technology_names || org.tech_stack || [],
      employeeCount: org.estimated_num_employees || org.employee_count || null,
      employeeRange: org.employee_count_range || null,
      revenue: parseBigInt(org.annual_revenue),
      revenueRange: org.revenue_range || null,
      foundedYear: org.founded_year || null,
      hqCity: (typeof org.locality === 'string' ? org.locality : null) || (typeof org.location_city === 'string' ? org.location_city : null) || (typeof org.city === 'string' ? org.city : null) || null,
      hqState: (typeof org.state === 'string' ? org.state : null) || (typeof org.location_state === 'string' ? org.location_state : null) || null,
      hqCountry: (typeof org.country === 'string' ? org.country : null) || (typeof org.location_country === 'string' ? org.location_country : null) || null,
      websiteUrl: org.website_url || `https://${domain}`,
      linkedinUrl: org.linkedin_url || null,
      twitterHandle: org.twitter_url ? org.twitter_url.split('/').pop() : null,
      crunchbaseUrl: org.crunchbase_url || null,
      githubUrl: null,
      fundingStage: org.funding_stage || null,
      totalFunding: parseBigInt(org.total_funding),
      lastFundingDate: org.latest_funding_round_date ? new Date(org.latest_funding_round_date) : null,
      lastFundingRound: org.latest_funding_round_stage || null,
      investors: org.investor_names || [],
      provider: DataProvider.APOLLO,
      providerCompanyId: String(org.id || ''),
      rawProviderData: org,
    };
  }

  private mapContact(person: any): ProviderContactResult {
    // Seniority mapping
    let seniority: Seniority = Seniority.MID;
    const title = (person.title || '').toLowerCase();
    if (title.includes('ceo') || title.includes('cto') || title.includes('cfo') || title.includes('cpo') || title.includes('coo') || title.includes('cmo') || title.includes('founder') || title.includes('president') || title.includes('chief')) {
      seniority = Seniority.C_SUITE;
    } else if (title.includes('vp') || title.includes('vice president') || title.includes('head of')) {
      seniority = Seniority.VP;
    } else if (title.includes('director')) {
      seniority = Seniority.DIRECTOR;
    } else if (title.includes('manager') || title.includes('lead') || title.includes('group manager')) {
      seniority = Seniority.MANAGER;
    } else if (title.includes('senior') || title.includes('sr.') || title.includes('staff') || title.includes('principal') || title.includes('architect')) {
      seniority = Seniority.SENIOR;
    } else if (title.includes('junior') || title.includes('jr.') || title.includes('associate') || title.includes('intern') || title.includes('analyst')) {
      seniority = Seniority.ENTRY;
    }

    // Department mapping
    let deptCategory = 'other';
    const dept = (person.departments || []).join(' ').toLowerCase() + ' ' + title;
    if (dept.includes('engineering') || dept.includes('software') || dept.includes('developer') || dept.includes('tech') || dept.includes('architect')) {
      deptCategory = 'engineering';
    } else if (dept.includes('sales') || dept.includes('account executive') || dept.includes('business development') || dept.includes('sdr') || dept.includes('bdr')) {
      deptCategory = 'sales';
    } else if (dept.includes('marketing') || dept.includes('growth') || dept.includes('seo') || dept.includes('brand')) {
      deptCategory = 'marketing';
    } else if (dept.includes('product') || dept.includes('pm')) {
      deptCategory = 'product';
    } else if (dept.includes('human resources') || dept.includes('hr') || dept.includes('recruiting') || dept.includes('talent') || dept.includes('people')) {
      deptCategory = 'hr';
    } else if (dept.includes('finance') || dept.includes('accounting') || dept.includes('treasury')) {
      deptCategory = 'finance';
    } else if (dept.includes('operation') || dept.includes('ops') || dept.includes('admin') || dept.includes('support')) {
      deptCategory = 'operations';
    }

    return {
      firstName: person.first_name || null,
      lastName: person.last_name || null,
      fullName: person.name || `${person.first_name || ''} ${person.last_name || ''}`.trim() || null,
      title: person.title || null,
      headline: person.headline || null,
      department: person.departments?.[0] || deptCategory,
      departmentCategory: deptCategory,
      seniority: seniority,
      employmentStatus: EmploymentStatus.ACTIVE,
      startDate: null,
      endDate: null,
      yearsAtCompany: person.years_at_company ? Number(person.years_at_company) : null,
      totalYearsExp: null,
      emailPrimary: person.email || null,
      emailWork: person.email || null,
      emailPersonal: null,
      emailVerified: person.email_status === 'verified',
      emailVerificationScore: person.email_status === 'verified' ? 1.0 : null,
      phonePrimary: person.phone_number || (person.phone_numbers && person.phone_numbers[0] ? person.phone_numbers[0].number : null) || person.phone || null,
      phoneDirect: person.phone_number || (person.phone_numbers && person.phone_numbers[0] ? person.phone_numbers[0].number : null) || person.phone || null,
      phoneMobile: null,
      phoneHq: null,
      linkedinUrl: person.linkedin_url || null,
      linkedinId: person.linkedin_id || null,
      githubUsername: person.github_url ? person.github_url.split('/').pop() : null,
      twitterHandle: person.twitter_url ? person.twitter_url.split('/').pop() : null,
      websiteUrl: null,
      city: person.city || null,
      state: person.state || null,
      country: person.country || null,
      countryCode: person.country_code || null,
      skills: person.skills || [],
      languages: [],
      notablePastCompanies: [],
      provider: DataProvider.APOLLO,
      providerContactId: String(person.id || ''),
      rawProviderData: person,
    };
  }

  private capitalize(s: string): string {
    return s.charAt(0).toUpperCase() + s.slice(1);
  }

  private generateMockData(domain: string): ProviderSearchResult {
    const name = this.capitalize(domain.split('.')[0]);
    const mockCompany: ProviderCompanyResult = {
      name: name,
      domain: domain,
      description: `${name} is a leading digital platform providing innovative solutions at scale. Built with a modern tech stack to serve customers globally.`,
      logoUrl: `https://logo.clearbit.com/${domain}`,
      industry: 'Technology',
      subIndustry: 'Software',
      type: 'Private',
      keywords: ['SaaS', 'Cloud', 'Automation', 'Enterprise'],
      techStack: ['React', 'TypeScript', 'Node.js', 'PostgreSQL', 'AWS'],
      employeeCount: 250,
      employeeRange: '101-500',
      revenue: BigInt(50000000),
      revenueRange: '$10M-$50M',
      foundedYear: 2018,
      hqCity: 'San Francisco',
      hqState: 'California',
      hqCountry: 'United States',
      websiteUrl: `https://${domain}`,
      linkedinUrl: `https://linkedin.com/company/${name.toLowerCase()}`,
      twitterHandle: name.toLowerCase(),
      crunchbaseUrl: null,
      githubUrl: null,
      fundingStage: 'Series B',
      totalFunding: BigInt(35000000),
      lastFundingDate: new Date('2024-02-15'),
      lastFundingRound: 'Series B',
      investors: ['Sequoia Capital', 'Andreessen Horowitz', 'Y Combinator'],
      provider: DataProvider.APOLLO,
      providerCompanyId: `mock-comp-${domain}`,
      rawProviderData: { isMock: true },
    };

    const firstNames = ['Sarah', 'David', 'Elena', 'Michael', 'James', 'Aria', 'Robert', 'Chloe', 'Daniel', 'Sophia'];
    const lastNames = ['Chen', 'Miller', 'Rodriguez', 'Taylor', 'Smith', 'Patel', 'Jones', 'Kim', 'O\'Connor', 'Davies'];

    const mockContacts: ProviderContactResult[] = [
      {
        firstName: 'Alex',
        lastName: 'Mercer',
        fullName: 'Alex Mercer',
        title: 'Chief Technology Officer & Co-Founder',
        headline: 'CTO @ ' + name + ' | Building the future of SaaS',
        department: 'Engineering',
        departmentCategory: 'engineering',
        seniority: Seniority.C_SUITE,
        employmentStatus: EmploymentStatus.ACTIVE,
        yearsAtCompany: 5.2,
        emailPrimary: `alex.mercer@${domain}`,
        emailWork: `alex.mercer@${domain}`,
        emailVerified: true,
        emailVerificationScore: 0.98,
        phonePrimary: '+14155551201',
        phoneDirect: '+14155551201',
        linkedinUrl: 'https://linkedin.com/in/alexmercer-mock',
        city: 'San Francisco',
        state: 'California',
        country: 'United States',
        countryCode: 'US',
        latitude: 37.7749,
        longitude: -122.4194,
        skills: ['Software Architecture', 'System Design', 'Cloud Computing', 'Scalability'],
        languages: ['en'],
        notablePastCompanies: ['Google', 'Stripe'],
        provider: DataProvider.APOLLO,
        providerContactId: `mock-cto-${domain}`,
        rawProviderData: { isMock: true },
      },
      {
        firstName: 'Elena',
        lastName: 'Rostova',
        fullName: 'Elena Rostova',
        title: 'VP of Human Resources',
        headline: 'VP People & Culture @ ' + name,
        department: 'HR',
        departmentCategory: 'hr',
        seniority: Seniority.VP,
        employmentStatus: EmploymentStatus.ACTIVE,
        yearsAtCompany: 3.5,
        emailPrimary: `elena.rostova@${domain}`,
        emailWork: `elena.rostova@${domain}`,
        emailVerified: true,
        emailVerificationScore: 0.95,
        phonePrimary: '+14155551202',
        phoneDirect: '+14155551202',
        linkedinUrl: 'https://linkedin.com/in/elenarostova-mock',
        city: 'San Francisco',
        state: 'California',
        country: 'United States',
        countryCode: 'US',
        latitude: 37.7749,
        longitude: -122.4194,
        skills: ['Talent Acquisition', 'Employee Engagement', 'HR Strategy', 'Organizational Development'],
        languages: ['en', 'ru'],
        notablePastCompanies: ['Meta'],
        provider: DataProvider.APOLLO,
        providerContactId: `mock-hr-${domain}`,
        rawProviderData: { isMock: true },
      },
      {
        firstName: 'Marcus',
        lastName: 'Vance',
        fullName: 'Marcus Vance',
        title: 'Lead Software Engineer',
        headline: 'Lead Engineer @ ' + name + ' | React & Node Expert',
        department: 'Engineering',
        departmentCategory: 'engineering',
        seniority: Seniority.SENIOR,
        employmentStatus: EmploymentStatus.ACTIVE,
        yearsAtCompany: 2.1,
        emailPrimary: `marcus.vance@${domain}`,
        emailWork: `marcus.vance@${domain}`,
        emailVerified: true,
        emailVerificationScore: 0.99,
        phonePrimary: '+14155551203',
        linkedinUrl: 'https://linkedin.com/in/marcusvance-mock',
        city: 'Oakland',
        state: 'California',
        country: 'United States',
        countryCode: 'US',
        latitude: 37.8044,
        longitude: -122.2712,
        skills: ['React', 'TypeScript', 'Node.js', 'PostgreSQL', 'GraphQL'],
        languages: ['en'],
        notablePastCompanies: ['Uber', 'Slack'],
        provider: DataProvider.APOLLO,
        providerContactId: `mock-eng-${domain}`,
        rawProviderData: { isMock: true },
      },
      {
        firstName: 'Sarah',
        lastName: 'Jenkins',
        fullName: 'Sarah Jenkins',
        title: 'Senior Technical Recruiter',
        headline: 'Recruiting for Tech & Product roles @ ' + name,
        department: 'HR',
        departmentCategory: 'hr',
        seniority: Seniority.SENIOR,
        employmentStatus: EmploymentStatus.ACTIVE,
        yearsAtCompany: 1.8,
        emailPrimary: `sarah.jenkins@${domain}`,
        emailWork: `sarah.jenkins@${domain}`,
        emailVerified: false,
        emailVerificationScore: 0.70,
        phonePrimary: '+14155551204',
        linkedinUrl: 'https://linkedin.com/in/sarahjenkins-mock',
        city: 'San Jose',
        state: 'California',
        country: 'United States',
        countryCode: 'US',
        latitude: 37.3382,
        longitude: -121.8863,
        skills: ['Technical Recruiting', 'Sourcing', 'Interviewing', 'Negotiation'],
        languages: ['en'],
        notablePastCompanies: ['Amazon'],
        provider: DataProvider.APOLLO,
        providerContactId: `mock-recruiter-${domain}`,
        rawProviderData: { isMock: true },
      },
      {
        firstName: 'Aria',
        lastName: 'Gupta',
        fullName: 'Aria Gupta',
        title: 'Senior Product Manager',
        headline: 'Product @ ' + name + ' | Ex-Founder',
        department: 'Product',
        departmentCategory: 'product',
        seniority: Seniority.SENIOR,
        employmentStatus: EmploymentStatus.ACTIVE,
        yearsAtCompany: 2.8,
        emailPrimary: `aria.gupta@${domain}`,
        emailWork: `aria.gupta@${domain}`,
        emailVerified: true,
        emailVerificationScore: 0.97,
        phonePrimary: '+14155551205',
        linkedinUrl: 'https://linkedin.com/in/ariagupta-mock',
        city: 'San Francisco',
        state: 'California',
        country: 'United States',
        countryCode: 'US',
        latitude: 37.7749,
        longitude: -122.4194,
        skills: ['Product Strategy', 'Roadmapping', 'User Research', 'Agile'],
        languages: ['en', 'hi'],
        notablePastCompanies: ['Atlassian'],
        provider: DataProvider.APOLLO,
        providerContactId: `mock-pm-${domain}`,
        rawProviderData: { isMock: true },
      },
    ];

    // Generate remaining 15 generic contacts to have a rich page list
    for (let i = 0; i < 15; i++) {
      const fName = firstNames[i % firstNames.length];
      const lName = lastNames[(i + 3) % lastNames.length];
      const fullName = `${fName} ${lName}`;
      const email = `${fName.toLowerCase()}.${lName.toLowerCase()}@${domain}`;

      const titles = [
        'Software Engineer II',
        'Account Executive',
        'Sales Development Representative',
        'Customer Success Manager',
        'UX Designer',
        'Marketing Manager',
        'Data Scientist',
        'DevOps Engineer',
      ];
      const depts = [
        { name: 'Engineering', cat: 'engineering' },
        { name: 'Sales', cat: 'sales' },
        { name: 'Sales', cat: 'sales' },
        { name: 'Operations', cat: 'operations' },
        { name: 'Product', cat: 'product' },
        { name: 'Marketing', cat: 'marketing' },
        { name: 'Engineering', cat: 'engineering' },
        { name: 'Engineering', cat: 'engineering' },
      ];

      const index = i % titles.length;
      const title = titles[index];
      const dept = depts[index];

      // Distribute coordinates across multiple locations
      let city = 'San Francisco';
      let state = 'California';
      let country = 'United States';
      let countryCode = 'US';
      let lat = 37.7749;
      let lng = -122.4194;

      if (i % 4 === 1) {
        city = 'Seattle';
        state = 'Washington';
        lat = 47.6062;
        lng = -122.3321;
      } else if (i % 4 === 2) {
        city = 'New York';
        state = 'New York';
        lat = 40.7128;
        lng = -74.0060;
      } else if (i % 4 === 3) {
        city = 'New Delhi';
        state = 'Delhi';
        country = 'India';
        countryCode = 'IN';
        lat = 28.6139;
        lng = 77.2090;
      }

      mockContacts.push({
        firstName: fName,
        lastName: lName,
        fullName: fullName,
        title: title,
        headline: `${title} at ${name}`,
        department: dept.name,
        departmentCategory: dept.cat,
        seniority: Seniority.MID,
        employmentStatus: EmploymentStatus.ACTIVE,
        yearsAtCompany: Number((Math.random() * 4 + 0.5).toFixed(1)),
        emailPrimary: email,
        emailWork: email,
        emailVerified: Math.random() > 0.3,
        emailVerificationScore: 0.85,
        phonePrimary: `+1415555${1300 + i}`,
        linkedinUrl: `https://linkedin.com/in/${fName.toLowerCase()}${lName.toLowerCase()}-mock`,
        city: city,
        state: state,
        country: country,
        countryCode: countryCode,
        latitude: lat,
        longitude: lng,
        skills: ['Technology', 'Communication'],
        languages: ['en'],
        notablePastCompanies: [],
        provider: DataProvider.APOLLO,
        providerContactId: `mock-contact-${i}-${domain}`,
        rawProviderData: { isMock: true },
      });
    }

    return {
      company: mockCompany,
      contacts: mockContacts,
    };
  }
}
