/**
 * api-response.ts — Standardised API Response Envelope
 *
 * Every response from the PeopleScope API follows the same shape:
 *
 *   Success:  { success: true,  data: T,    error: null, meta: {...} }
 *   Error:    { success: false, data: null, error: {...}, meta: {...} }
 *
 * Why an envelope?
 *   - The extension client can always check `response.success` first
 *   - Error details are always in the same place (`response.error.code`)
 *   - Metadata (requestId, cached, cacheAge) can be added without changing DTOs
 *   - Consistent shape makes logging and monitoring trivial
 *
 * Usage:
 *   return res.status(200).json(ApiResponse.success(company, { cached: true }));
 *   return res.status(404).json(ApiResponse.error('COMPANY_NOT_FOUND', 'Company not found'));
 */

export interface ResponseMeta {
  requestId?: string;
  cached?: boolean;
  cacheAge?: number;      // seconds since data was cached
  provider?: string;      // 'apollo' | 'db' | 'redis'
  page?: number;
  limit?: number;
  total?: number;
  hasMore?: boolean;
}

export interface ErrorDetail {
  code: string;           // machine-readable, e.g. 'COMPANY_NOT_FOUND'
  message: string;        // human-readable
  details?: Record<string, string[]>; // validation field errors
  requestId?: string;
}

export interface SuccessResponse<T> {
  success: true;
  data: T;
  error: null;
  meta: ResponseMeta;
}

export interface ErrorResponse {
  success: false;
  data: null;
  error: ErrorDetail;
  meta: ResponseMeta;
}

export type ApiResponse<T> = SuccessResponse<T> | ErrorResponse;

export const ApiResponse = {
  /**
   * Build a success response envelope.
   */
  success<T>(data: T, meta: ResponseMeta = {}): SuccessResponse<T> {
    return {
      success: true,
      data,
      error: null,
      meta,
    };
  },

  /**
   * Build an error response envelope.
   */
  error(
    code: string,
    message: string,
    meta: ResponseMeta = {},
    details?: Record<string, string[]>,
  ): ErrorResponse {
    return {
      success: false,
      data: null,
      error: { code, message, details, requestId: meta.requestId },
      meta,
    };
  },

  /**
   * Build a paginated success response.
   */
  paginated<T>(
    items: T[],
    total: number,
    page: number,
    limit: number,
    meta: ResponseMeta = {},
  ): SuccessResponse<T[]> {
    return {
      success: true,
      data: items,
      error: null,
      meta: {
        ...meta,
        page,
        limit,
        total,
        hasMore: page * limit < total,
      },
    };
  },
};
