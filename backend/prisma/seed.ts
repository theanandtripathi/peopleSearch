/**
 * prisma/seed.ts — Database Seed Script
 *
 * Populates the database with realistic development data so that the
 * Chrome Extension has real companies and contacts to display immediately
 * without needing Apollo API credits during development.
 *
 * Run with:  npm run db:seed
 * Reset+seed: npm run db:reset  (drops all data, re-runs migrations + seed)
 *
 * Design principles:
 *  - Idempotent: running seed twice does not create duplicate records.
 *    We use upsert (create-or-update) on all records.
 *  - Realistic: data mirrors what Apollo would actually return so the UI
 *    looks production-quality in development.
 *  - Relational: seed data exercises all foreign key relationships.
 */

import {
  PrismaClient,
  AuthProvider,
  UserPlan,
  Seniority,
  EmploymentStatus,
  DataProvider,
  Theme,
  SidebarPosition,
} from '@prisma/client';

const prisma = new PrismaClient();

// ─────────────────────────────────────────────────────────────────────────────
// SEED DATA
// ─────────────────────────────────────────────────────────────────────────────

const COMPANIES = [
  {
    name: 'Stripe',
    domain: 'stripe.com',
    normalizedDomain: 'stripe.com',
    description:
      'Stripe is a financial infrastructure platform for businesses. Millions of companies—from the world\'s largest enterprises to the most ambitious startups—use Stripe to accept payments, grow their revenue, and accelerate new business opportunities.',
    logoUrl: 'https://logo.clearbit.com/stripe.com',
    industry: 'Financial Services',
    subIndustry: 'Payment Processing',
    type: 'private',
    keywords: ['fintech', 'payments', 'api', 'saas'],
    techStack: ['ruby', 'javascript', 'go', 'scala', 'react', 'aws'],
    employeeCount: 8000,
    employeeRange: '5001-10000',
    revenue: 1000000000,
    revenueRange: '$1B+',
    foundedYear: 2010,
    hqCity: 'San Francisco',
    hqState: 'California',
    hqCountry: 'United States',
    hqLat: 37.7749,
    hqLng: -122.4194,
    websiteUrl: 'https://stripe.com',
    linkedinUrl: 'https://www.linkedin.com/company/stripe',
    twitterHandle: 'stripe',
    fundingStage: 'Late Stage',
    totalFunding: 2200000000,
    investors: ['Sequoia Capital', 'Andreessen Horowitz', 'General Catalyst', 'Tiger Global'],
    provider: DataProvider.APOLLO,
    providerCompanyId: 'apollo_stripe_001',
    cachedAt: new Date(),
    cacheTtlDays: 7,
    searchCount: 1240,
    isVerified: true,
    dataQualityScore: 0.97,
  },
  {
    name: 'Notion',
    domain: 'notion.so',
    normalizedDomain: 'notion.so',
    description:
      'Notion is a single space where you can think, write, and plan. Capture thoughts, manage projects, or even run an entire company — and do it exactly the way you want.',
    logoUrl: 'https://logo.clearbit.com/notion.so',
    industry: 'Software',
    subIndustry: 'Productivity Tools',
    type: 'private',
    keywords: ['productivity', 'notes', 'wiki', 'project-management', 'saas'],
    techStack: ['react', 'typescript', 'node.js', 'aws', 'postgresql'],
    employeeCount: 600,
    employeeRange: '501-1000',
    revenue: 100000000,
    revenueRange: '$100M-$500M',
    foundedYear: 2016,
    hqCity: 'San Francisco',
    hqState: 'California',
    hqCountry: 'United States',
    hqLat: 37.7749,
    hqLng: -122.4194,
    websiteUrl: 'https://notion.so',
    linkedinUrl: 'https://www.linkedin.com/company/notionhq',
    twitterHandle: 'notionhq',
    fundingStage: 'Series C',
    totalFunding: 343000000,
    investors: ['Sequoia Capital', 'Index Ventures', 'Coatue Management'],
    provider: DataProvider.APOLLO,
    providerCompanyId: 'apollo_notion_001',
    cachedAt: new Date(),
    cacheTtlDays: 7,
    searchCount: 892,
    isVerified: true,
    dataQualityScore: 0.94,
  },
  {
    name: 'Linear',
    domain: 'linear.app',
    normalizedDomain: 'linear.app',
    description:
      'Linear is the better way to build software. Designed for modern software development, Linear streamlines issues, projects, and product roadmaps.',
    logoUrl: 'https://logo.clearbit.com/linear.app',
    industry: 'Software',
    subIndustry: 'Project Management',
    type: 'private',
    keywords: ['project-management', 'engineering', 'issue-tracker', 'saas'],
    techStack: ['react', 'typescript', 'graphql', 'node.js', 'aws'],
    employeeCount: 80,
    employeeRange: '51-200',
    revenue: 10000000,
    revenueRange: '$10M-$50M',
    foundedYear: 2019,
    hqCity: 'San Francisco',
    hqState: 'California',
    hqCountry: 'United States',
    hqLat: 37.7749,
    hqLng: -122.4194,
    websiteUrl: 'https://linear.app',
    linkedinUrl: 'https://www.linkedin.com/company/linear-app',
    twitterHandle: 'linear',
    fundingStage: 'Series B',
    totalFunding: 52000000,
    investors: ['Accel', 'Sequoia Capital'],
    provider: DataProvider.APOLLO,
    providerCompanyId: 'apollo_linear_001',
    cachedAt: new Date(),
    cacheTtlDays: 7,
    searchCount: 430,
    isVerified: true,
    dataQualityScore: 0.91,
  },
];

const CONTACTS = [
  // ── Stripe contacts ──────────────────────────────────────────────────────
  {
    companyDomain: 'stripe.com',
    firstName: 'Patrick',
    lastName: 'Collison',
    fullName: 'Patrick Collison',
    title: 'CEO & Co-Founder',
    headline: 'CEO at Stripe. Building the economic infrastructure of the internet.',
    department: 'Executive',
    departmentCategory: 'executive',
    seniority: Seniority.C_SUITE,
    employmentStatus: EmploymentStatus.ACTIVE,
    emailPrimary: 'patrick@stripe.com',
    emailVerified: true,
    emailVerificationScore: 0.98,
    linkedinUrl: 'https://www.linkedin.com/in/patrickcollison',
    twitterHandle: 'patrickc',
    city: 'San Francisco',
    state: 'California',
    country: 'United States',
    countryCode: 'US',
    latitude: 37.7749,
    longitude: -122.4194,
    timezone: 'America/Los_Angeles',
    yearsAtCompany: 14.0,
    photoUrl: 'https://pbs.twimg.com/profile_images/609056660782571520/ALm0oTLR_400x400.jpg',
    bio: 'Co-founder and CEO of Stripe. Previously studied at MIT.',
    languages: ['en'],
    skills: ['product strategy', 'entrepreneurship', 'engineering', 'economics'],
    notablePastCompanies: [],
    provider: DataProvider.APOLLO,
    providerContactId: 'apollo_contact_001',
    isVerified: true,
    confidenceScore: 0.99,
    cachedAt: new Date(),
    cacheTtlDays: 30,
  },
  {
    companyDomain: 'stripe.com',
    firstName: 'John',
    lastName: 'Collison',
    fullName: 'John Collison',
    title: 'President & Co-Founder',
    headline: 'President at Stripe.',
    department: 'Executive',
    departmentCategory: 'executive',
    seniority: Seniority.C_SUITE,
    employmentStatus: EmploymentStatus.ACTIVE,
    emailPrimary: 'john@stripe.com',
    emailVerified: true,
    emailVerificationScore: 0.97,
    linkedinUrl: 'https://www.linkedin.com/in/johncollison',
    twitterHandle: 'collision',
    city: 'San Francisco',
    state: 'California',
    country: 'United States',
    countryCode: 'US',
    latitude: 37.7749,
    longitude: -122.4194,
    timezone: 'America/Los_Angeles',
    yearsAtCompany: 14.0,
    photoUrl: '',
    bio: 'Co-founder and President of Stripe.',
    languages: ['en'],
    skills: ['product management', 'engineering', 'entrepreneurship'],
    notablePastCompanies: [],
    provider: DataProvider.APOLLO,
    providerContactId: 'apollo_contact_002',
    isVerified: true,
    confidenceScore: 0.99,
    cachedAt: new Date(),
    cacheTtlDays: 30,
  },
  {
    companyDomain: 'stripe.com',
    firstName: 'Laila',
    lastName: 'Abudahi',
    fullName: 'Laila Abudahi',
    title: 'Head of Engineering, Payments Infrastructure',
    headline: 'Engineering Leader at Stripe',
    department: 'Engineering',
    departmentCategory: 'engineering',
    seniority: Seniority.VP,
    employmentStatus: EmploymentStatus.ACTIVE,
    emailPrimary: 'laila.abudahi@stripe.com',
    emailVerified: true,
    emailVerificationScore: 0.95,
    phonePrimary: '+14155550101',
    linkedinUrl: 'https://www.linkedin.com/in/lailaabudahi',
    city: 'Seattle',
    state: 'Washington',
    country: 'United States',
    countryCode: 'US',
    latitude: 47.6062,
    longitude: -122.3321,
    timezone: 'America/Los_Angeles',
    yearsAtCompany: 4.5,
    photoUrl: '',
    bio: '10+ years building large-scale payments infrastructure.',
    languages: ['en', 'ar'],
    skills: ['distributed systems', 'go', 'java', 'payments', 'infrastructure'],
    notablePastCompanies: ['Amazon', 'Google'],
    provider: DataProvider.APOLLO,
    providerContactId: 'apollo_contact_003',
    isVerified: true,
    confidenceScore: 0.93,
    cachedAt: new Date(),
    cacheTtlDays: 30,
  },
  {
    companyDomain: 'stripe.com',
    firstName: 'Riya',
    lastName: 'Desai',
    fullName: 'Riya Desai',
    title: 'Senior Software Engineer, Developer Platform',
    headline: 'Building developer tools at Stripe',
    department: 'Engineering',
    departmentCategory: 'engineering',
    seniority: Seniority.SENIOR,
    employmentStatus: EmploymentStatus.ACTIVE,
    emailPrimary: 'riya.desai@stripe.com',
    emailVerified: false,
    emailVerificationScore: 0.72,
    linkedinUrl: 'https://www.linkedin.com/in/riyadesai',
    city: 'Bangalore',
    state: 'Karnataka',
    country: 'India',
    countryCode: 'IN',
    latitude: 12.9716,
    longitude: 77.5946,
    timezone: 'Asia/Kolkata',
    yearsAtCompany: 2.1,
    photoUrl: '',
    bio: 'Senior engineer working on Stripe\'s developer platform and SDKs.',
    languages: ['en', 'hi'],
    skills: ['typescript', 'node.js', 'react', 'api design', 'developer experience'],
    notablePastCompanies: ['Flipkart'],
    provider: DataProvider.APOLLO,
    providerContactId: 'apollo_contact_004',
    isVerified: false,
    confidenceScore: 0.82,
    cachedAt: new Date(),
    cacheTtlDays: 30,
  },
  {
    companyDomain: 'stripe.com',
    firstName: 'Marcus',
    lastName: 'Webb',
    fullName: 'Marcus Webb',
    title: 'VP of Sales, Enterprise',
    headline: 'Enterprise Sales Leader | Fintech | B2B SaaS',
    department: 'Sales',
    departmentCategory: 'sales',
    seniority: Seniority.VP,
    employmentStatus: EmploymentStatus.ACTIVE,
    emailPrimary: 'marcus.webb@stripe.com',
    emailVerified: true,
    emailVerificationScore: 0.96,
    phonePrimary: '+14085550202',
    phoneDirect: '+14085550203',
    linkedinUrl: 'https://www.linkedin.com/in/marcuswebb',
    city: 'New York',
    state: 'New York',
    country: 'United States',
    countryCode: 'US',
    latitude: 40.7128,
    longitude: -74.0060,
    timezone: 'America/New_York',
    yearsAtCompany: 3.8,
    photoUrl: '',
    bio: '15 years in enterprise B2B sales, specializing in fintech and developer tools.',
    languages: ['en'],
    skills: ['enterprise sales', 'saas', 'fintech', 'crm', 'team leadership'],
    notablePastCompanies: ['Salesforce', 'Twilio'],
    provider: DataProvider.APOLLO,
    providerContactId: 'apollo_contact_005',
    isVerified: true,
    confidenceScore: 0.95,
    cachedAt: new Date(),
    cacheTtlDays: 30,
  },
  {
    companyDomain: 'stripe.com',
    firstName: 'Priya',
    lastName: 'Sharma',
    fullName: 'Priya Sharma',
    title: 'Director of Product Management, Billing',
    headline: 'PM Leader at Stripe — Billing & Revenue',
    department: 'Product',
    departmentCategory: 'product',
    seniority: Seniority.DIRECTOR,
    employmentStatus: EmploymentStatus.ACTIVE,
    emailPrimary: 'priya.sharma@stripe.com',
    emailVerified: true,
    emailVerificationScore: 0.93,
    linkedinUrl: 'https://www.linkedin.com/in/priyasharma',
    city: 'San Francisco',
    state: 'California',
    country: 'United States',
    countryCode: 'US',
    latitude: 37.7749,
    longitude: -122.4194,
    timezone: 'America/Los_Angeles',
    yearsAtCompany: 5.2,
    photoUrl: '',
    bio: 'Leading product for Stripe Billing. Former PM at Google and Intuit.',
    languages: ['en', 'hi'],
    skills: ['product management', 'billing', 'revenue', 'b2b saas', 'roadmap'],
    notablePastCompanies: ['Google', 'Intuit'],
    provider: DataProvider.APOLLO,
    providerContactId: 'apollo_contact_006',
    isVerified: true,
    confidenceScore: 0.94,
    cachedAt: new Date(),
    cacheTtlDays: 30,
  },
  // ── Notion contacts ──────────────────────────────────────────────────────
  {
    companyDomain: 'notion.so',
    firstName: 'Ivan',
    lastName: 'Zhao',
    fullName: 'Ivan Zhao',
    title: 'CEO & Co-Founder',
    headline: 'Building Notion — the all-in-one workspace',
    department: 'Executive',
    departmentCategory: 'executive',
    seniority: Seniority.C_SUITE,
    employmentStatus: EmploymentStatus.ACTIVE,
    emailPrimary: 'ivan@notion.so',
    emailVerified: true,
    emailVerificationScore: 0.97,
    linkedinUrl: 'https://www.linkedin.com/in/ivanz',
    twitterHandle: 'ivanhzhao',
    city: 'San Francisco',
    state: 'California',
    country: 'United States',
    countryCode: 'US',
    latitude: 37.7749,
    longitude: -122.4194,
    timezone: 'America/Los_Angeles',
    yearsAtCompany: 8.0,
    photoUrl: '',
    bio: 'Co-founder and CEO of Notion. Building tools that unlock human potential.',
    languages: ['en', 'zh'],
    skills: ['product', 'design', 'entrepreneurship', 'ux'],
    notablePastCompanies: [],
    provider: DataProvider.APOLLO,
    providerContactId: 'apollo_contact_007',
    isVerified: true,
    confidenceScore: 0.99,
    cachedAt: new Date(),
    cacheTtlDays: 30,
  },
  {
    companyDomain: 'notion.so',
    firstName: 'Akshay',
    lastName: 'Kothari',
    fullName: 'Akshay Kothari',
    title: 'COO',
    headline: 'COO at Notion. Previously LinkedIn India.',
    department: 'Executive',
    departmentCategory: 'executive',
    seniority: Seniority.C_SUITE,
    employmentStatus: EmploymentStatus.ACTIVE,
    emailPrimary: 'akshay@notion.so',
    emailVerified: true,
    emailVerificationScore: 0.96,
    linkedinUrl: 'https://www.linkedin.com/in/akshaykothari',
    twitterHandle: 'akothari',
    city: 'San Francisco',
    state: 'California',
    country: 'United States',
    countryCode: 'US',
    latitude: 37.7749,
    longitude: -122.4194,
    timezone: 'America/Los_Angeles',
    yearsAtCompany: 4.0,
    photoUrl: '',
    bio: 'COO at Notion. Former Head of LinkedIn India. Pulse co-founder.',
    languages: ['en', 'hi'],
    skills: ['operations', 'strategy', 'product', 'growth'],
    notablePastCompanies: ['LinkedIn'],
    provider: DataProvider.APOLLO,
    providerContactId: 'apollo_contact_008',
    isVerified: true,
    confidenceScore: 0.98,
    cachedAt: new Date(),
    cacheTtlDays: 30,
  },
  {
    companyDomain: 'notion.so',
    firstName: 'Jenny',
    lastName: 'Kim',
    fullName: 'Jenny Kim',
    title: 'Head of Engineering',
    headline: 'Engineering @ Notion',
    department: 'Engineering',
    departmentCategory: 'engineering',
    seniority: Seniority.VP,
    employmentStatus: EmploymentStatus.ACTIVE,
    emailPrimary: 'jenny.kim@notion.so',
    emailVerified: true,
    emailVerificationScore: 0.91,
    linkedinUrl: 'https://www.linkedin.com/in/jennykim',
    city: 'San Francisco',
    state: 'California',
    country: 'United States',
    countryCode: 'US',
    latitude: 37.7749,
    longitude: -122.4194,
    timezone: 'America/Los_Angeles',
    yearsAtCompany: 3.5,
    photoUrl: '',
    bio: 'Head of Engineering at Notion. Building the future of collaborative knowledge.',
    languages: ['en', 'ko'],
    skills: ['engineering management', 'typescript', 'react', 'distributed systems'],
    notablePastCompanies: ['Dropbox', 'Facebook'],
    provider: DataProvider.APOLLO,
    providerContactId: 'apollo_contact_009',
    isVerified: true,
    confidenceScore: 0.92,
    cachedAt: new Date(),
    cacheTtlDays: 30,
  },
  // ── Linear contacts ──────────────────────────────────────────────────────
  {
    companyDomain: 'linear.app',
    firstName: 'Karri',
    lastName: 'Saarinen',
    fullName: 'Karri Saarinen',
    title: 'CEO & Co-Founder',
    headline: 'CEO & Design at Linear',
    department: 'Executive',
    departmentCategory: 'executive',
    seniority: Seniority.C_SUITE,
    employmentStatus: EmploymentStatus.ACTIVE,
    emailPrimary: 'karri@linear.app',
    emailVerified: true,
    emailVerificationScore: 0.97,
    linkedinUrl: 'https://www.linkedin.com/in/karrisaarinen',
    twitterHandle: 'karrisaarinen',
    city: 'San Francisco',
    state: 'California',
    country: 'United States',
    countryCode: 'US',
    latitude: 37.7749,
    longitude: -122.4194,
    timezone: 'America/Los_Angeles',
    yearsAtCompany: 5.0,
    photoUrl: '',
    bio: 'Co-founder and CEO of Linear. Design & product focused.',
    languages: ['en', 'fi'],
    skills: ['design', 'product', 'entrepreneurship', 'leadership'],
    notablePastCompanies: ['Airbnb', 'Coinbase'],
    provider: DataProvider.APOLLO,
    providerContactId: 'apollo_contact_010',
    isVerified: true,
    confidenceScore: 0.99,
    cachedAt: new Date(),
    cacheTtlDays: 30,
  },
  {
    companyDomain: 'linear.app',
    firstName: 'Tuomas',
    lastName: 'Artman',
    fullName: 'Tuomas Artman',
    title: 'CTO & Co-Founder',
    headline: 'CTO at Linear',
    department: 'Engineering',
    departmentCategory: 'engineering',
    seniority: Seniority.C_SUITE,
    employmentStatus: EmploymentStatus.ACTIVE,
    emailPrimary: 'tuomas@linear.app',
    emailVerified: true,
    emailVerificationScore: 0.96,
    linkedinUrl: 'https://www.linkedin.com/in/tuomasartman',
    twitterHandle: 'artman',
    city: 'San Francisco',
    state: 'California',
    country: 'United States',
    countryCode: 'US',
    latitude: 37.7749,
    longitude: -122.4194,
    timezone: 'America/Los_Angeles',
    yearsAtCompany: 5.0,
    photoUrl: '',
    bio: 'Co-founder and CTO of Linear. Previously at Twitter and Uber.',
    languages: ['en', 'fi'],
    skills: ['typescript', 'react', 'graphql', 'distributed systems', 'architecture'],
    notablePastCompanies: ['Twitter', 'Uber'],
    provider: DataProvider.APOLLO,
    providerContactId: 'apollo_contact_011',
    isVerified: true,
    confidenceScore: 0.99,
    cachedAt: new Date(),
    cacheTtlDays: 30,
  },
];

// ─────────────────────────────────────────────────────────────────────────────
// SEED FUNCTIONS
// ─────────────────────────────────────────────────────────────────────────────

async function seedUsers() {
  console.log('\n👤 Seeding users...');

  const devUser = await prisma.user.upsert({
    where: { email: 'dev@peoplescope.io' },
    update: {},
    create: {
      email: 'dev@peoplescope.io',
      password: '$2b$12$devhashplaceholder.notarealpassword', // not a real hash
      fullName: 'Dev User',
      authProvider: AuthProvider.EMAIL,
      emailVerified: true,
      emailVerifiedAt: new Date(),
      jobTitle: 'Senior SDR',
      companyName: 'Acme Corp',
      linkedinUrl: 'https://linkedin.com/in/devuser',
      timezone: 'Asia/Kolkata',
      language: 'en',
      industry: 'Software',
      plan: UserPlan.PRO,
      lookupsLimit: 500,
      lookupsRemaining: 500,
    },
  });

  const freeUser = await prisma.user.upsert({
    where: { email: 'free@peoplescope.io' },
    update: {},
    create: {
      email: 'free@peoplescope.io',
      fullName: 'Free Tester',
      authProvider: AuthProvider.GOOGLE,
      googleId: 'google_test_12345',
      emailVerified: true,
      jobTitle: 'Recruiter',
      timezone: 'America/New_York',
      plan: UserPlan.FREE,
      lookupsLimit: 5,
      lookupsRemaining: 5,
    },
  });

  console.log(`   ✓ dev@peoplescope.io (Pro) — id: ${devUser.id}`);
  console.log(`   ✓ free@peoplescope.io (Free) — id: ${freeUser.id}`);

  return { devUser, freeUser };
}

async function seedUserPreferences(userId: string) {
  await prisma.userPreference.upsert({
    where: { userId },
    update: {},
    create: {
      userId,
      theme: Theme.DARK,
      sidebarPosition: SidebarPosition.RIGHT,
      sidebarWidth: 380,
      defaultPanel: 'contacts',
      autoDetect: true,
      keyboardShortcut: 'Ctrl+Shift+P',
      defaultDepartments: ['engineering', 'product'],
      defaultSeniorities: ['c_suite', 'vp', 'director'],
      defaultCountries: [],
      defaultSort: 'relevance',
      notifyContactUpdate: true,
      notifyCompanyUpdate: true,
      notifyBrowser: false,
      emailDigestFreq: 'weekly',
    },
  });
}

async function seedCompanies() {
  console.log('\n🏢 Seeding companies...');
  const seeded: Record<string, string> = {}; // domain → id

  for (const company of COMPANIES) {
    const record = await prisma.company.upsert({
      where: { domain: company.domain },
      update: {
        searchCount: company.searchCount,
        cachedAt: company.cachedAt,
      },
      create: {
        ...company,
        hqLat: company.hqLat as unknown as never,
        hqLng: company.hqLng as unknown as never,
        revenue: BigInt(company.revenue),
        totalFunding: company.totalFunding ? BigInt(company.totalFunding) : null,
        dataQualityScore: company.dataQualityScore as unknown as never,
      },
    });
    seeded[company.domain] = record.id;
    console.log(`   ✓ ${company.name} (${company.domain}) — id: ${record.id}`);
  }

  return seeded;
}

async function seedContacts(companyIdMap: Record<string, string>) {
  console.log('\n👥 Seeding contacts...');
  const seededIds: string[] = [];

  for (const contact of CONTACTS) {
    const companyId = companyIdMap[contact.companyDomain];
    if (!companyId) {
      console.warn(`   ⚠ Skipping contact ${contact.fullName} — company not found`);
      continue;
    }

    // eslint-disable-next-line @typescript-eslint/no-unused-vars
    const { companyDomain, ...contactData } = contact;

    const record = await prisma.contact.upsert({
      where: {
        provider_providerContactId: {
          provider: contactData.provider,
          providerContactId: contactData.providerContactId!,
        },
      },
      update: {
        cachedAt: new Date(),
      },
      create: {
        ...contactData,
        companyId,
        currentCompanyName: COMPANIES.find((c) => c.domain === companyDomain)?.name ?? '',
        latitude: contactData.latitude as unknown as never,
        longitude: contactData.longitude as unknown as never,
        yearsAtCompany: contactData.yearsAtCompany as unknown as never,
        emailVerificationScore: contactData.emailVerificationScore as unknown as never,
        confidenceScore: contactData.confidenceScore as unknown as never,
      },
    });
    seededIds.push(record.id);
    console.log(`   ✓ ${contact.fullName} — ${contact.title} @ ${companyDomain}`);
  }

  return seededIds;
}

async function seedFavorites(userId: string, contactIds: string[]) {
  console.log('\n⭐ Seeding favorites...');

  // Favorite the first 3 contacts for the dev user
  const toFavorite = contactIds.slice(0, 3);

  for (const contactId of toFavorite) {
    const contact = await prisma.contact.findUnique({ where: { id: contactId } });
    if (!contact) continue;

    await prisma.favorite.upsert({
      where: { userId_contactId: { userId, contactId } },
      update: {},
      create: {
        userId,
        contactId,
        companyId: contact.companyId,
        notes: 'Added during seed — good prospect for Q3 outreach',
        tags: ['warm-lead', 'q3-target'],
      },
    });
    console.log(`   ✓ Favorited: ${contact.fullName}`);
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// BILLING SEED FUNCTIONS
// ─────────────────────────────────────────────────────────────────────────────

async function seedPlans() {
  console.log('\n💳 Seeding billing plans...');
  const slugToIdMap: Record<string, string> = {};

  const plans = [
    {
      name: 'Free Plan',
      slug: 'free',
      priceMonthly: 0.00,
      priceYearly: 0.00,
      billingInterval: 'MONTHLY',
      trialDays: 0,
      maxContacts: 5,
      maxAiRequests: 5,
      features: [
        { key: 'csv_export', value: 'false', label: 'CSV Export' },
        { key: 'priority_support', value: 'false', label: 'Priority Support' }
      ]
    },
    {
      name: 'Pro Monthly',
      slug: 'pro_monthly',
      priceMonthly: 99.00,
      priceYearly: 0.00,
      billingInterval: 'MONTHLY',
      trialDays: 14,
      maxContacts: 60,
      maxAiRequests: 200,
      features: [
        { key: 'csv_export', value: 'true', label: 'CSV Export' },
        { key: 'priority_support', value: 'true', label: 'Priority Support' }
      ]
    },
    {
      name: 'Pro Yearly',
      slug: 'pro_yearly',
      priceMonthly: 0.00,
      priceYearly: 99.00,
      billingInterval: 'YEARLY',
      trialDays: 14,
      maxContacts: 800,
      maxAiRequests: 2000,
      features: [
        { key: 'csv_export', value: 'true', label: 'CSV Export' },
        { key: 'priority_support', value: 'true', label: 'Priority Support' }
      ]
    }
  ];

  for (const p of plans) {
    const { features, ...planData } = p;
    const plan = await prisma.plan.upsert({
      where: { slug: planData.slug },
      update: {
        name: planData.name,
        priceMonthly: planData.priceMonthly as unknown as never,
        priceYearly: planData.priceYearly as unknown as never,
        billingInterval: planData.billingInterval,
        trialDays: planData.trialDays,
        maxContacts: planData.maxContacts,
        maxAiRequests: planData.maxAiRequests
      },
      create: {
        ...planData,
        priceMonthly: planData.priceMonthly as unknown as never,
        priceYearly: planData.priceYearly as unknown as never
      }
    });

    slugToIdMap[plan.slug] = plan.id;

    for (const f of features) {
      await prisma.planFeature.upsert({
        where: {
          planId_key: {
            planId: plan.id,
            key: f.key
          }
        },
        update: {
          value: f.value,
          label: f.label
        },
        create: {
          planId: plan.id,
          key: f.key,
          value: f.value,
          label: f.label
        }
      });
    }

    console.log(`   ✓ Plan seeded: ${plan.name} (${plan.slug}) — id: ${plan.id}`);
  }

  return slugToIdMap;
}

async function seedUserSubscriptions(devUserId: string, freeUserId: string, planSlugToId: Record<string, string>) {
  console.log('\n📅 Seeding user subscriptions...');

  // Dev user -> Pro Monthly subscription
  const proPlanId = planSlugToId['pro_monthly'];
  if (proPlanId) {
    const start = new Date();
    const end = new Date();
    end.setMonth(end.getMonth() + 1);

    await prisma.subscription.upsert({
      where: { providerSubscriptionId: 'sub_dev_user_stripe_mock' },
      update: {
        status: 'ACTIVE',
        currentPeriodStart: start,
        currentPeriodEnd: end,
      },
      create: {
        userId: devUserId,
        planId: proPlanId,
        status: 'ACTIVE',
        providerSubscriptionId: 'sub_dev_user_stripe_mock',
        currentPeriodStart: start,
        currentPeriodEnd: end,
      }
    });
    console.log('   ✓ Dev user linked to Pro Monthly subscription');
  }

  // Free user -> Free Plan subscription
  const freePlanId = planSlugToId['free'];
  if (freePlanId) {
    const start = new Date();
    const end = new Date();
    end.setFullYear(end.getFullYear() + 10); // free plan is practically perpetual

    await prisma.subscription.upsert({
      where: { providerSubscriptionId: 'sub_free_user_stripe_mock' },
      update: {
        status: 'ACTIVE',
        currentPeriodStart: start,
        currentPeriodEnd: end,
      },
      create: {
        userId: freeUserId,
        planId: freePlanId,
        status: 'ACTIVE',
        providerSubscriptionId: 'sub_free_user_stripe_mock',
        currentPeriodStart: start,
        currentPeriodEnd: end,
      }
    });
    console.log('   ✓ Free user linked to Free subscription');
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// MAIN
// ─────────────────────────────────────────────────────────────────────────────

async function main() {
  console.log('🌱 PeopleScope — Database Seed');
  console.log('══════════════════════════════');

  const planSlugToId = await seedPlans();

  const { devUser, freeUser } = await seedUsers();
  await seedUserPreferences(devUser.id);
  console.log('   ✓ User preferences seeded for dev user');

  await seedUserSubscriptions(devUser.id, freeUser.id, planSlugToId);

  const companyIdMap = await seedCompanies();
  const contactIds = await seedContacts(companyIdMap);
  await seedFavorites(devUser.id, contactIds);

  console.log('\n══════════════════════════════');
  console.log('✅ Seed complete!');
  console.log('\nTest accounts:');
  console.log('  📧 dev@peoplescope.io  (Pro plan)');
  console.log('  📧 free@peoplescope.io (Free plan)');
  console.log('\nCompanies seeded:', COMPANIES.length);
  console.log('Contacts seeded: ', CONTACTS.length);
  console.log('\nStart the server: npm run dev');
  console.log('View DB in browser: npm run db:studio\n');
}

main()
  .catch((e) => {
    console.error('\n❌ Seed failed:', e);
    process.exit(1);
  })
  .finally(() => {
    void prisma.$disconnect();
  });
