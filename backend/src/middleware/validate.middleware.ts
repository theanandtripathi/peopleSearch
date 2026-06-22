/**
 * validate.middleware.ts — Zod Request Validation
 *
 * A factory function that returns an Express middleware which validates
 * the request body (or query / params) against a Zod schema.
 *
 * If validation fails → throws ValidationError (caught by errorMiddleware)
 * If validation passes → replaces req.body/query/params with the parsed,
 *   stripped, and typed output (unknown extra fields are removed).
 *
 * Usage:
 *   router.post('/companies/search', validate(SearchCompanySchema), controller);
 */

import { Request, Response, NextFunction } from 'express';
import { ZodSchema, ZodError } from 'zod';
import { ValidationError } from '@/common/errors/app.error';

type ValidateTarget = 'body' | 'query' | 'params';

export function validate(schema: ZodSchema, target: ValidateTarget = 'body') {
  return (req: Request, _res: Response, next: NextFunction): void => {
    const result = schema.safeParse(req[target]);

    if (!result.success) {
      const details = formatZodErrors(result.error);
      return next(new ValidationError(details));
    }

    // Replace with parsed output (strips extra fields, applies defaults)
    req[target] = result.data;
    next();
  };
}

/**
 * Converts a ZodError into a field-keyed error map:
 *   { email: ['Invalid email format'], password: ['Too short'] }
 */
function formatZodErrors(error: ZodError): Record<string, string[]> {
  const details: Record<string, string[]> = {};

  for (const issue of error.errors) {
    const field = issue.path.join('.') || 'root';
    if (!details[field]) {
      details[field] = [];
    }
    details[field].push(issue.message);
  }

  return details;
}
