import { DataProvider, Seniority, EmploymentStatus } from '@prisma/client';

export interface ProviderCompanyResult {
  name: string;
  domain: string;
  description?: string | null;
  logoUrl?: string | null;
  industry?: string | null;
  subIndustry?: string | null;
  type?: string | null;
  keywords: string[];
  techStack: string[];
  employeeCount?: number | null;
  employeeRange?: string | null;
  revenue?: bigint | null;
  revenueRange?: string | null;
  foundedYear?: number | null;
  hqCity?: string | null;
  hqState?: string | null;
  hqCountry?: string | null;
  websiteUrl?: string | null;
  linkedinUrl?: string | null;
  twitterHandle?: string | null;
  crunchbaseUrl?: string | null;
  githubUrl?: string | null;
  fundingStage?: string | null;
  totalFunding?: bigint | null;
  lastFundingDate?: Date | null;
  lastFundingRound?: string | null;
  investors: string[];
  provider: DataProvider;
  providerCompanyId?: string | null;
  rawProviderData: any;
}

export interface ProviderContactResult {
  firstName?: string | null;
  lastName?: string | null;
  fullName?: string | null;
  title?: string | null;
  headline?: string | null;
  department?: string | null;
  departmentCategory?: string | null;
  seniority?: Seniority | null;
  employmentStatus: EmploymentStatus;
  startDate?: Date | null;
  endDate?: Date | null;
  yearsAtCompany?: number | null;
  totalYearsExp?: number | null;
  emailPrimary?: string | null;
  emailWork?: string | null;
  emailPersonal?: string | null;
  emailVerified: boolean;
  emailVerificationScore?: number | null;
  phonePrimary?: string | null;
  phoneDirect?: string | null;
  phoneMobile?: string | null;
  phoneHq?: string | null;
  linkedinUrl?: string | null;
  linkedinId?: string | null;
  githubUsername?: string | null;
  twitterHandle?: string | null;
  websiteUrl?: string | null;
  city?: string | null;
  state?: string | null;
  country?: string | null;
  countryCode?: string | null;
  latitude?: number | null;
  longitude?: number | null;
  skills: string[];
  languages: string[];
  notablePastCompanies: string[];
  provider: DataProvider;
  providerContactId?: string | null;
  rawProviderData: any;
}

export interface ProviderSearchResult {
  company: ProviderCompanyResult;
  contacts: ProviderContactResult[];
}

export interface IDataProvider {
  searchByDomain(domain: string): Promise<ProviderSearchResult>;
  searchContacts(domain: string, departmentCategory?: string): Promise<ProviderContactResult[]>;
  enrichContactByLinkedin(linkedinUrl: string): Promise<ProviderSearchResult>;
}
