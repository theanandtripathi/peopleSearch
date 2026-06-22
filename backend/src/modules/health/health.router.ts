/**
 * health.router.ts — Health Check Endpoints
 *
 * Three endpoints following the Kubernetes / cloud health check convention:
 *
 *   GET /health       → full status (database + all external deps)
 *   GET /health/live  → is the process alive? (liveness probe)
 *   GET /health/ready → is the process ready to serve traffic? (readiness probe)
 *
 * The liveness probe (/live) is intentionally simple — it should NEVER check
 * external dependencies. If it did, a database outage would cause Kubernetes
 * to restart every pod, making things worse instead of better.
 *
 * The readiness probe (/ready) checks that the database connection is up.
 * If it fails, the load balancer stops routing traffic to this instance.
 */

import { Router, Request, Response } from 'express';
import { prisma } from '@/config/database';
import { logger } from '@/config/logger';

const router = Router();

// ── GET /health/live ──────────────────────────────────────────────────────────
// Liveness: Is the Node.js process running and responsive?
// Never checks external deps — only the process itself.
router.get('/live', (_req: Request, res: Response) => {
  res.status(200).json({ status: 'alive', timestamp: new Date().toISOString() });
});

// ── GET /health/ready ─────────────────────────────────────────────────────────
// Readiness: Can this instance accept traffic?
// Checks database connectivity.
router.get('/ready', async (_req: Request, res: Response) => {
  try {
    await prisma.$queryRaw`SELECT 1`;
    res.status(200).json({
      status: 'ready',
      database: 'ok',
      timestamp: new Date().toISOString(),
    });
  } catch (err) {
    logger.error('Readiness check failed — database unreachable', {
      error: err instanceof Error ? err.message : String(err),
    });
    res.status(503).json({
      status: 'not_ready',
      database: 'error',
      timestamp: new Date().toISOString(),
    });
  }
});

// ── GET /health ───────────────────────────────────────────────────────────────
// Full health: Aggregates all dependency checks.
// Returns 200 if healthy, 503 if degraded.
router.get('/', async (_req: Request, res: Response) => {
  const checks: Record<string, 'ok' | 'error'> = {};
  let isHealthy = true;

  // Database check
  try {
    await prisma.$queryRaw`SELECT 1`;
    checks['database'] = 'ok';
  } catch {
    checks['database'] = 'error';
    isHealthy = false;
  }

  const status = isHealthy ? 'healthy' : 'degraded';
  const statusCode = isHealthy ? 200 : 503;

  res.status(statusCode).json({
    status,
    version: process.env['npm_package_version'] ?? '0.1.0',
    uptime: Math.floor(process.uptime()),
    timestamp: new Date().toISOString(),
    checks,
  });
});

export { router as healthRouter };
