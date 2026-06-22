/**
 * error.middleware.ts — Centralised Error Handler
 *
 * This is the LAST middleware registered in app.ts (after all routes).
 * Express calls it automatically when any route throws or calls next(err).
 *
 * Responsibilities:
 *   1. Distinguish operational errors (AppError) from programming bugs (Error)
 *   2. Map Prisma-specific errors to user-friendly messages
 *   3. Return a consistent ApiResponse.error() envelope in all cases
 *   4. Never leak stack traces or internal details to clients in production
 *   5. Log all errors with the request ID for traceability
 */

import { Request, Response, NextFunction } from 'express';
import { Prisma } from '@prisma/client';
import { AppError, ValidationError } from '@/common/errors/app.error';
import { ApiResponse } from '@/common/response/api-response';
import { logger } from '@/config/logger';
import { isProd } from '@/config/env';

export function errorMiddleware(
  err: unknown,
  req: Request,
  res: Response,
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  _next: NextFunction,
): void {
  const requestId = res.locals.requestId;
  const meta = { requestId };

  // ── 1. Known operational error (thrown intentionally by our code) ─────────
  const isOperationalError = err instanceof AppError ||
    (err && typeof err === 'object' && 'statusCode' in err && 'code' in err && 'isOperational' in err && (err as any).isOperational === true);

  if (isOperationalError) {
    const operationalErr = err as any;
    logger.warn('Operational error', {
      requestId,
      code: operationalErr.code,
      statusCode: operationalErr.statusCode,
      message: operationalErr.message,
      path: req.path,
    });

    if (err instanceof ValidationError) {
      res.status(422).json(
        ApiResponse.error(operationalErr.code, operationalErr.message, meta, (err as ValidationError).details),
      );
      return;
    }

    res.status(operationalErr.statusCode).json(
      ApiResponse.error(operationalErr.code, operationalErr.message, meta),
    );
    return;
  }

  // ── 2. Prisma known errors ────────────────────────────────────────────────
  if (err instanceof Prisma.PrismaClientKnownRequestError) {
    logger.warn('Prisma known error', {
      requestId,
      code: err.code,
      meta: err.meta,
      path: req.path,
    });

    switch (err.code) {
      case 'P2002': // Unique constraint violation
        res.status(409).json(
          ApiResponse.error('CONFLICT', 'A record with this value already exists.', meta),
        );
        return;

      case 'P2025': // Record not found (e.g. update/delete non-existent)
        res.status(404).json(
          ApiResponse.error('NOT_FOUND', 'The requested record was not found.', meta),
        );
        return;

      case 'P2003': // Foreign key constraint failure
        res.status(400).json(
          ApiResponse.error('INVALID_REFERENCE', 'Referenced record does not exist.', meta),
        );
        return;

      default:
        res.status(500).json(
          ApiResponse.error('DATABASE_ERROR', 'A database error occurred.', meta),
        );
        return;
    }
  }

  // ── 3. Prisma validation error (bad query construction) ───────────────────
  if (err instanceof Prisma.PrismaClientValidationError) {
    logger.error('Prisma validation error (bug in query)', {
      requestId,
      message: err.message,
      path: req.path,
    });
    res.status(500).json(
      ApiResponse.error('DATABASE_ERROR', 'A database error occurred.', meta),
    );
    return;
  }

  // ── 4. Unknown / unexpected error (programming bug) ───────────────────────
  let error: Error;
  if (err instanceof Error) {
    error = err;
  } else if (err && typeof err === 'object') {
    const details = (err as any).error?.description || (err as any).description || (err as any).message;
    if (details) {
      error = new Error(details);
    } else {
      error = new Error(JSON.stringify(err));
    }
  } else {
    error = new Error(String(err));
  }

  logger.error('Unexpected error', {
    requestId,
    message: error.message,
    stack: error.stack,
    path: req.path,
    method: req.method,
  });

  res.status(500).json(
    ApiResponse.error(
      'INTERNAL_SERVER_ERROR',
      isProd ? 'An unexpected error occurred.' : error.message,
      meta,
    ),
  );
}

/**
 * 404 handler — registered before errorMiddleware, after all valid routes.
 * Converts unmatched routes into a proper ApiResponse error.
 */
export function notFoundMiddleware(req: Request, res: Response): void {
  const requestId = res.locals.requestId;
  res.status(404).json(
    ApiResponse.error(
      'NOT_FOUND',
      `Route ${req.method} ${req.path} does not exist.`,
      { requestId },
    ),
  );
}
