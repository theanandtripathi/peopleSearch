/**
 * env.ts — Environment Variable Validation
 *
 * All environment variables are validated at startup using Zod.
 * If any required variable is missing, the server exits immediately with
 * a clear error message — no silent failures or undefined values at runtime.
 *
 * Usage:
 *   import { env } from '@/config/env';
 *   const port = env.PORT;  // fully typed, guaranteed to exist
 */

import { z } from 'zod';
import dotenv from 'dotenv';

// Load .env file before validation
dotenv.config();

const envSchema = z.object({
  // ── Server ──────────────────────────────────────────────────────────────
  NODE_ENV: z
    .enum(['development', 'staging', 'production', 'test'])
    .default('development'),
  PORT: z.coerce.number().int().min(1).max(65535).default(4000),
  API_VERSION: z.string().default('v1'),

  // ── Database ─────────────────────────────────────────────────────────────
  // This is the ONLY thing that changes when moving from local → cloud.
  DATABASE_URL: z
    .string()
    .url()
    .refine((url) => url.startsWith('postgresql://') || url.startsWith('postgres://'), {
      message: 'DATABASE_URL must be a valid PostgreSQL connection string',
    }),

  // ── JWT ───────────────────────────────────────────────────────────────────
  JWT_ACCESS_SECRET: z.string().min(32, 'JWT_ACCESS_SECRET must be at least 32 characters'),
  JWT_REFRESH_SECRET: z.string().min(32, 'JWT_REFRESH_SECRET must be at least 32 characters'),
  JWT_ACCESS_EXPIRES_IN: z.string().default('15m'),
  JWT_REFRESH_EXPIRES_IN: z.string().default('30d'),

  // ── Google OAuth ──────────────────────────────────────────────────────────
  GOOGLE_CLIENT_ID: z.string().optional(),
  GOOGLE_CLIENT_SECRET: z.string().optional(),

  // ── Apollo.io ────────────────────────────────────────────────────────────
  APOLLO_API_KEY: z.string().optional(),
  APOLLO_API_BASE_URL: z.string().url().default('https://api.apollo.io/v1'),

  // ── OpenAI ───────────────────────────────────────────────────────────────
  OPENAI_API_KEY: z.string().optional(),
  OPENAI_MODEL: z.string().default('gpt-4o'),
  OPENAI_MODEL_MINI: z.string().default('gpt-4o-mini'),

  // ── Redis ────────────────────────────────────────────────────────────────
  REDIS_URL: z.string().default('redis://localhost:6379'),

  // ── CORS ─────────────────────────────────────────────────────────────────
  CHROME_EXTENSION_ID: z.string().optional(),
  ALLOWED_ORIGINS: z.string().default('http://localhost:3000,http://localhost:4000'),

  // ── Rate Limiting ─────────────────────────────────────────────────────────
  RATE_LIMIT_WINDOW_MS: z.coerce.number().int().positive().default(60_000),
  RATE_LIMIT_MAX_REQUESTS: z.coerce.number().int().positive().default(60),

  // ── Logging ───────────────────────────────────────────────────────────────
  LOG_LEVEL: z.enum(['error', 'warn', 'info', 'debug']).default('debug'),

  // ── Razorpay Payments ─────────────────────────────────────────────────────
  RAZORPAY_KEY_ID: z.string().optional(),
  RAZORPAY_KEY_SECRET: z.string().optional(),
  RAZORPAY_WEBHOOK_SECRET: z.string().optional(),
  DEFAULT_CURRENCY: z.string().default('INR'),
});

// Parse and validate — throws ZodError with a clear message on failure
const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
  console.error('\n❌ Invalid environment variables:\n');
  parsed.error.errors.forEach((err) => {
    console.error(`  ${err.path.join('.')} — ${err.message}`);
  });
  console.error('\nCheck your .env file against .env.example\n');
  process.exit(1);
}

export const env = parsed.data;

// Convenience exports
export const isDev = env.NODE_ENV === 'development';
export const isTest = env.NODE_ENV === 'test';
export const isProd = env.NODE_ENV === 'production';
