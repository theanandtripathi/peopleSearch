/**
 * database.ts — Prisma Client Singleton
 *
 * Why a singleton?
 *   Prisma Client maintains a connection pool internally. Creating multiple
 *   instances (e.g. one per request) would exhaust PostgreSQL connections fast.
 *   A singleton ensures the entire application shares a single pool.
 *
 * Why the globalThis trick in development?
 *   ts-node-dev hot-reloads modules on file changes. Without this, each reload
 *   would create a new PrismaClient instance, leaving the old one's connections
 *   open and orphaned. Attaching to globalThis persists across hot reloads.
 *
 * Usage:
 *   import { prisma } from '@/config/database';
 *   const user = await prisma.user.findUnique({ where: { id } });
 */

import { PrismaClient } from '@prisma/client';
import { env, isDev } from './env';

declare global {
  // eslint-disable-next-line no-var
  var __prisma: PrismaClient | undefined;
}

function createPrismaClient(): PrismaClient {
  return new PrismaClient({
    log: isDev
      ? [
          { emit: 'event', level: 'query' },   // log SQL in dev
          { emit: 'event', level: 'warn' },
          { emit: 'event', level: 'error' },
        ]
      : [
          { emit: 'event', level: 'warn' },
          { emit: 'event', level: 'error' },
        ],
    datasources: {
      db: {
        url: env.DATABASE_URL,
      },
    },
  });
}

// Singleton: reuse existing client across hot reloads in development
export const prisma: PrismaClient =
  globalThis.__prisma ?? createPrismaClient();

if (isDev) {
  globalThis.__prisma = prisma;

  // Log queries in development so developers can see what SQL Prisma generates
  (prisma as PrismaClient & {
    $on: (event: string, cb: (e: { query: string; duration: number }) => void) => void;
  }).$on('query', (e) => {
    if (env.LOG_LEVEL === 'debug') {
      console.log(`\n🗄  [Prisma Query] ${e.duration}ms`);
      console.log(`   ${e.query}\n`);
    }
  });
}

/**
 * Gracefully disconnect Prisma on process exit.
 * Called from server.ts shutdown handler.
 */
export async function disconnectDatabase(): Promise<void> {
  await prisma.$disconnect();
}
