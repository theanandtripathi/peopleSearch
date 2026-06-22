/**
 * app.ts — Express Application Factory
 *
 * This file creates and configures the Express application.
 * It does NOT start the HTTP server — that is server.ts's job.
 *
 * Separation of app creation from server startup is important for testing:
 *   - Tests import `app` directly and use supertest (no real port needed)
 *   - server.ts handles the actual port binding and process lifecycle
 *
 * Middleware order matters in Express. This is the correct order:
 *   1. Security headers (helmet)
 *   2. CORS (must come before any route that sends a response)
 *   3. Request ID (before logging so ID appears in every log)
 *   4. Request logging (morgan)
 *   5. Body parsing (express.json)
 *   6. Compression
 *   7. Routes
 *   8. 404 handler (after routes, before error handler)
 *   9. Error handler (always last)
 */

import express, { Application } from 'express';
import helmet from 'helmet';
import cors from 'cors';
import morgan from 'morgan';
import compression from 'compression';
import path from 'path';

import { env, isDev } from '@/config/env';
import { requestIdMiddleware } from '@/middleware/request-id.middleware';
import { errorMiddleware, notFoundMiddleware } from '@/middleware/error.middleware';
import { requireAdmin } from '@/middleware/admin.middleware';
import { healthRouter } from '@/modules/health/health.router';
import { authRouter } from '@/modules/auth/auth.router';
import { adminRouter } from '@/modules/admin/admin.router';
import { companiesRouter } from '@/modules/companies/companies.router';
import { contactsRouter } from '@/modules/contacts/contacts.router';
import { favoritesRouter } from '@/modules/favorites/favorites.router';
import { planRouter } from '@/modules/payment/routes/plan.routes';
import { paymentRouter } from '@/modules/payment/routes/payment.routes';
import { subscriptionRouter } from '@/modules/payment/routes/subscription.routes';
import { couponRouter } from '@/modules/payment/routes/coupon.routes';
import { webhookRouter } from '@/modules/payment/routes/webhook.routes';
import { supportRouter } from '@/modules/support/support.router';

export function createApp(): Application {
  const app = express();

  // ── 1. Security Headers ───────────────────────────────────────────────────
  // helmet sets ~15 security-related HTTP headers (X-Frame-Options, CSP, etc.)
  // We relax Content-Security-Policy in development for easier debugging.
  app.use(
    helmet({
      contentSecurityPolicy: isDev ? false : undefined,
    }),
  );

  // ── 2. CORS ───────────────────────────────────────────────────────────────
  // Only allow requests from known origins (the Chrome extension or local dev).
  const allowedOrigins = env.ALLOWED_ORIGINS.split(',').map((o) => o.trim());

  // In development, also allow the extension origin dynamically.
  if (env.CHROME_EXTENSION_ID) {
    allowedOrigins.push(`chrome-extension://${env.CHROME_EXTENSION_ID}`);
  }

  app.use(
    cors({
      origin: (origin, callback) => {
        // Allow requests with no origin (same-origin, Postman, curl in dev)
        if (!origin || isDev) return callback(null, true);

        if (allowedOrigins.includes(origin)) {
          return callback(null, true);
        }

        callback(new Error(`CORS: Origin '${origin}' is not allowed.`));
      },
      credentials: true,
      methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
      allowedHeaders: ['Authorization', 'Content-Type', 'X-Request-ID'],
      exposedHeaders: ['X-Request-ID', 'X-RateLimit-Limit', 'X-RateLimit-Remaining'],
      maxAge: 86_400, // browser caches preflight for 24h
    }),
  );

  // ── 3. Request ID ─────────────────────────────────────────────────────────
  app.use(requestIdMiddleware);

  // ── 4. Request Logging ────────────────────────────────────────────────────
  // Use concise 'dev' format in development, combined Apache log in production.
  // Skip logging for /health endpoints to avoid noise.
  app.use(
    morgan(isDev ? 'dev' : 'combined', {
      skip: (req) => req.path.startsWith('/health'),
    }),
  );

  // ── 5. Body Parsing ───────────────────────────────────────────────────────
  app.use(
    express.json({
      limit: '1mb',
      verify: (req: any, _res, buf) => {
        req.rawBody = buf;
      },
    }),
  );        // parse JSON bodies
  app.use(express.urlencoded({ extended: true, limit: '1mb' })); // parse form bodies

  // ── 6. Compression ────────────────────────────────────────────────────────
  // Gzip responses > 1KB — reduces payload by 60-80% for contact lists.
  app.use(compression());

  // ── 7. Routes ─────────────────────────────────────────────────────────────
  const apiPrefix = `/api/${env.API_VERSION}`;

  // Serve admin frontend statically
  app.use('/admin', express.static(path.join(__dirname, '../../admin')));

  // Health check (no auth required)
  app.use('/health', healthRouter);

  // Versioned API routes
  app.use(`${apiPrefix}/auth`,          authRouter);
  app.use(`${apiPrefix}/companies`,     companiesRouter);
  app.use(`${apiPrefix}/contacts`,      contactsRouter);
  app.use(`${apiPrefix}/favorites`,     favoritesRouter);
  app.use(`${apiPrefix}/plans`,         planRouter);
  app.use(`${apiPrefix}/payments`,      paymentRouter);
  app.use(`${apiPrefix}/payments`,      webhookRouter);
  app.use(`${apiPrefix}/subscriptions`, subscriptionRouter);
  app.use(`${apiPrefix}/coupons`,       couponRouter);
  app.use(`${apiPrefix}/support`,       supportRouter);
  app.use(`${apiPrefix}/admin`,         requireAdmin, adminRouter);

  // API root — useful sanity check
  app.get(apiPrefix, (_req, res) => {
    res.json({
      name: 'PeopleScope API',
      version: env.API_VERSION,
      status: 'running',
      docs: `${apiPrefix}/docs`,
    });
  });

  // ── 8. 404 Handler ────────────────────────────────────────────────────────
  app.use(notFoundMiddleware);

  // ── 9. Error Handler ──────────────────────────────────────────────────────
  // Must be last. The 4-parameter signature is how Express recognises it.
  app.use(errorMiddleware);

  return app;
}
