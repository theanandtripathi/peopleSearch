import { z } from 'zod';

export const CreateSupportQuerySchema = z.object({
  subject: z.string().min(3).max(255),
  message: z.string().min(5),
  email: z.string().email().optional(),
});
