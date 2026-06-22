import { z } from 'zod';
import { Seniority } from '@prisma/client';

export const FilterContactsSchema = z.object({
  companyId: z.string().uuid('Invalid company ID'),
  departmentCategory: z.string().optional(),
  seniority: z.union([z.nativeEnum(Seniority), z.array(z.nativeEnum(Seniority))]).optional(),
  countryCode: z.string().max(2).optional(),
  emailVerified: z.preprocess((val) => val === 'true' || val === true, z.boolean()).optional(),
  search: z.string().optional(),
  page: z.preprocess((val) => Number(val) || 1, z.number().int().min(1)).default(1),
  limit: z.preprocess((val) => Number(val) || 50, z.number().int().min(1).max(100)).default(50),
});

export type FilterContactsInput = z.infer<typeof FilterContactsSchema>;

export const EnrichLinkedinSchema = z.object({
  linkedinUrl: z.string().url('Invalid LinkedIn URL'),
});

export type EnrichLinkedinInput = z.infer<typeof EnrichLinkedinSchema>;
