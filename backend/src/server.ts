/**
 * server.ts — HTTP Server Entry Point
 *
 * This file is responsible for:
 *   1. Creating the Express app
 *   2. Verifying database connectivity before accepting traffic
 *   3. Starting the HTTP server
 *   4. Handling graceful shutdown (SIGTERM, SIGINT)
 *
 * Graceful shutdown:
 *   When the process receives SIGTERM (e.g. from `kill` or a restart):
 *     1. Stop accepting new connections (server.close)
 *     2. Let in-flight requests finish (30s timeout)
 *     3. Disconnect from the database cleanly
 *     4. Exit with code 0
 *
 *   This prevents data corruption and "connection reset" errors on deploys.
 */

import { createApp } from './app';
import { env } from '@/config/env';
import { prisma, disconnectDatabase } from '@/config/database';
import { logger } from '@/config/logger';

// Prevent JSON.stringify serialization errors for BigInt numbers returned by Prisma
(BigInt.prototype as any).toJSON = function () {
  return this.toString();
};

async function main(): Promise<void> {
  // ── 1. Verify database connection before starting ─────────────────────────
  logger.info('Connecting to database...', { url: maskDatabaseUrl(env.DATABASE_URL) });

  try {
    await prisma.$connect();
    logger.info('✅ Database connection established');
  } catch (err) {
    logger.error('❌ Failed to connect to database', {
      error: err instanceof Error ? err.message : String(err),
      hint: 'Check that PostgreSQL is running and DATABASE_URL is correct in .env',
    });
    process.exit(1);
  }

  // ── 2. Create Express app ─────────────────────────────────────────────────
  const app = createApp();

  // ── 3. Start HTTP server ──────────────────────────────────────────────────
  const server = app.listen(env.PORT, () => {
    logger.info(`🚀 PeopleScope API is running`, {
      port: env.PORT,
      env: env.NODE_ENV,
      api: `http://localhost:${env.PORT}/api/${env.API_VERSION}`,
      health: `http://localhost:${env.PORT}/health`,
    });
  });

  // ── 4. Graceful shutdown ──────────────────────────────────────────────────
  async function shutdown(signal: string): Promise<void> {
    logger.info(`Received ${signal} — starting graceful shutdown`);

    // Stop accepting new connections
    server.close(async () => {
      logger.info('HTTP server closed — all connections drained');

      // Disconnect from database cleanly
      await disconnectDatabase();
      logger.info('Database disconnected');

      logger.info('Shutdown complete ✓');
      process.exit(0);
    });

    // Force exit after 30 seconds if graceful shutdown hangs
    setTimeout(() => {
      logger.error('Graceful shutdown timed out — forcing exit');
      process.exit(1);
    }, 30_000);
  }

  process.on('SIGTERM', () => void shutdown('SIGTERM'));
  process.on('SIGINT',  () => void shutdown('SIGINT'));

  // Catch unhandled promise rejections (programming errors)
  process.on('unhandledRejection', (reason) => {
    logger.error('Unhandled promise rejection', {
      reason: reason instanceof Error ? reason.message : String(reason),
      stack: reason instanceof Error ? reason.stack : undefined,
    });
    // Don't exit in development — makes debugging easier
    if (env.NODE_ENV === 'production') {
      void shutdown('unhandledRejection');
    }
  });
}

/**
 * Masks the password in a PostgreSQL connection URL for safe logging.
 * postgresql://user:SECRET@host/db → postgresql://user:***@host/db
 */
function maskDatabaseUrl(url: string): string {
  return url.replace(/:([^@]+)@/, ':***@');
}

// Start the server
main().catch((err) => {
  logger.error('Failed to start server', {
    error: err instanceof Error ? err.message : String(err),
  });
  process.exit(1);
});
