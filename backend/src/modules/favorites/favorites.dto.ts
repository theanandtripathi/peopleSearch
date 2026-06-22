import { z } from 'zod';

export const ToggleFavoriteSchema = z.object({
  contactId: z.string().uuid('Invalid contact ID'),
});

export type ToggleFavoriteInput = z.infer<typeof ToggleFavoriteSchema>;
