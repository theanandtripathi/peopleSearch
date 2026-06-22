/**
 * app.error.ts — Base Application Error Class
 *
 * All custom errors in PeopleScope extend AppError.
 * This allows the error middleware to distinguish between:
 *   - AppError (known, expected — return to client with proper status code)
 *   - Error    (unknown, unexpected — log + return generic 500)
 */

export class AppError extends Error {
  public readonly statusCode: number;
  public readonly code: string;       // machine-readable, e.g. "COMPANY_NOT_FOUND"
  public readonly isOperational: boolean;

  constructor(
    message: string,
    statusCode: number,
    code: string,
    isOperational = true,
  ) {
    super(message);
    this.name = 'AppError';
    this.statusCode = statusCode;
    this.code = code;
    this.isOperational = isOperational;

    // Maintains proper stack trace in V8
    Error.captureStackTrace(this, this.constructor);
  }
}

// ── Specific error subclasses ─────────────────────────────────────────────────

export class NotFoundError extends AppError {
  constructor(resource: string) {
    super(`${resource} not found`, 404, 'NOT_FOUND');
  }
}

export class UnauthorizedError extends AppError {
  constructor(message = 'Authentication required') {
    super(message, 401, 'UNAUTHORIZED');
  }
}

export class ForbiddenError extends AppError {
  constructor(message = 'Access denied') {
    super(message, 403, 'FORBIDDEN');
  }
}

export class ValidationError extends AppError {
  public readonly details: Record<string, string[]>;

  constructor(details: Record<string, string[]>) {
    super('Validation failed', 422, 'VALIDATION_ERROR');
    this.details = details;
  }
}

export class ConflictError extends AppError {
  constructor(resource: string) {
    super(`${resource} already exists`, 409, 'CONFLICT');
  }
}

export class RateLimitError extends AppError {
  constructor(message = 'Too many requests. Please slow down.') {
    super(message, 429, 'RATE_LIMIT_EXCEEDED');
  }
}

export class ProviderError extends AppError {
  constructor(provider: string, detail?: string) {
    super(
      `Data provider (${provider}) returned an error${detail ? `: ${detail}` : ''}`,
      502,
      'PROVIDER_ERROR',
    );
  }
}

export class PlanLimitError extends AppError {
  constructor(feature: string) {
    super(
      `Your current plan does not include access to ${feature}. Upgrade to unlock.`,
      402,
      'PLAN_LIMIT_EXCEEDED',
    );
  }
}
