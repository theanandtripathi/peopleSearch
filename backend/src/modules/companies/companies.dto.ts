import { z } from 'zod';

export const SearchCompanySchema = z.object({
  domain: z
    .string()
    .min(1, 'Domain is required')
    .transform((val) => val.toLowerCase().replace(/^(https?:\/\/)?(www\.)?/, '').split('/')[0]),
  lat: z.number().min(-90).max(90).nullish(),
  lng: z.number().min(-180).max(180).nullish(),
});

export type SearchCompanyInput = z.infer<typeof SearchCompanySchema>;
