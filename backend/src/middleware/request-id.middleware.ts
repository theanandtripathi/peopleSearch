/**
 * request-id.middleware.ts
 *
 * Attaches a unique request ID to every incoming request.
 *
 * Why request IDs?
 *   When a user reports "the sidebar showed an error", support needs to find
 *   the exact log entry. The request ID links the client error response to the
 *   server log line — even across multiple log entries for one request.
 *
 * The ID is:
 *   1. Read from the incoming X-Request-ID header (if set by a proxy/client)
 *   2. Generated as a UUID if not present
 *   3. Attached to res.locals.requestId (available in all subsequent middleware)
 *   4. Echoed back to the client in the X-Request-ID response header
 */

import { Request, Response, NextFunction } from 'express';
import { v4 as uuidv4 } from 'uuid';

// Augment Express types so TypeScript knows res.locals.requestId exists
declare global {
  namespace Express {
    interface Locals {
      requestId: string;
    }
  }
}

export function requestIdMiddleware(
  req: Request,
  res: Response,
  next: NextFunction,
): void {
  const requestId =
    (req.headers['x-request-id'] as string | undefined) ?? uuidv4();

  res.locals.requestId = requestId;
  res.setHeader('X-Request-ID', requestId);

  next();
}
