// ============================================================================
// Standardized API Response Utility
// ============================================================================
// Provides consistent JSON error/success response formatting across all API routes.
// Usage:
//   import { apiSuccess, apiError, jsonResponse } from './_lib/response.js'
//   return apiError('NOT_FOUND', 'Product not found', 404)
//   return apiSuccess({ products }, 200, { 'X-Cache': 'HIT' })
// ============================================================================

export interface ApiErrorBody {
  error: {
    code: string;
    message: string;
    details?: unknown;
  };
}

export interface ApiSuccessBody<T = unknown> {
  data: T;
}

/**
 * Build a standardized error JSON response.
 * 
 * @param code    Machine-readable error code (e.g., 'NOT_FOUND', 'VALIDATION_ERROR').
 * @param message Human-readable error message.
 * @param status  HTTP status code (default: 500).
 * @param details Optional extra payload (validation errors, debug info — stripped in production).
 * @param extraHeaders Optional additional Headers object.
 */
export function apiError(
  code: string,
  message: string,
  status = 500,
  details?: unknown,
  extraHeaders?: HeadersInit,
): Response {
  const body: ApiErrorBody = {
    error: {
      code,
      message,
    },
  };
  if (details !== undefined) {
    body.error.details = details;
  }

  const headers = new Headers(extraHeaders);
  headers.set('Content-Type', 'application/json; charset=utf-8');

  return new Response(JSON.stringify(body), { status, headers });
}

/**
 * Build a standardized success JSON response.
 * 
 * @param data   The response payload (wrapped in { data }).
 * @param status HTTP status code (default: 200).
 * @param extraHeaders Optional additional Headers object or init.
 */
export function apiSuccess<T = unknown>(
  data: T,
  status = 200,
  extraHeaders?: HeadersInit,
): Response {
  const body: ApiSuccessBody<T> = { data };
  const headers = new Headers(extraHeaders);
  headers.set('Content-Type', 'application/json; charset=utf-8');

  return new Response(JSON.stringify(body), { status, headers });
}

/**
 * Generic JSON response builder with full control.
 * Use for edge cases not covered by apiError/apiSuccess.
 */
export function jsonResponse(body: unknown, status = 200, extraHeaders?: HeadersInit): Response {
  const headers = new Headers(extraHeaders);
  headers.set('Content-Type', 'application/json; charset=utf-8');
  return new Response(JSON.stringify(body), { status, headers });
}
