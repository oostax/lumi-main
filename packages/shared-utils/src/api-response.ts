/**
 * Unified API response builders
 */

import type {
  ApiSuccessResponse,
  ApiErrorResponse,
  ApiError,
  ApiMeta,
  ErrorCode,
} from '@lumi/shared-types';
import { HttpStatus } from '@lumi/shared-types';

/**
 * Creates a success response
 */
export function successResponse<T>(
  data: T,
  meta?: Partial<ApiMeta>
): ApiSuccessResponse<T> {
  return {
    success: true,
    data,
    meta: {
      timestamp: new Date().toISOString(),
      ...meta,
    },
  };
}

/**
 * Creates an error response
 */
export function errorResponse(
  code: ErrorCode | string,
  message: string,
  details?: Record<string, any>,
  meta?: Partial<ApiMeta>
): ApiErrorResponse {
  const error: ApiError = {
    code,
    message,
    details,
  };

  // Add stack trace in development
  if (process.env.NODE_ENV === 'development' && details?.stack) {
    error.stack = details.stack;
  }

  return {
    success: false,
    error,
    meta: {
      timestamp: new Date().toISOString(),
      ...meta,
    },
  };
}

/**
 * Creates a paginated response
 */
export function paginatedResponse<T>(
  data: T[],
  pagination: {
    page: number;
    limit: number;
    total: number;
  }
): ApiSuccessResponse<T[]> {
  const totalPages = Math.ceil(pagination.total / pagination.limit);
  
  return {
    success: true,
    data,
    meta: {
      timestamp: new Date().toISOString(),
      pagination: {
        page: pagination.page,
        limit: pagination.limit,
        total: pagination.total,
        totalPages,
        hasNext: pagination.page < totalPages,
        hasPrev: pagination.page > 1,
      },
    },
  };
}

/**
 * HTTP status code mapping for errors
 */
export function getHttpStatusForError(code: ErrorCode | string): HttpStatus {
  const errorStatusMap: Record<string, HttpStatus> = {
    UNAUTHORIZED: HttpStatus.UNAUTHORIZED,
    FORBIDDEN: HttpStatus.FORBIDDEN,
    TOKEN_EXPIRED: HttpStatus.UNAUTHORIZED,
    INVALID_CREDENTIALS: HttpStatus.UNAUTHORIZED,
    VALIDATION_ERROR: HttpStatus.BAD_REQUEST,
    INVALID_INPUT: HttpStatus.BAD_REQUEST,
    REQUIRED_FIELD_MISSING: HttpStatus.BAD_REQUEST,
    NOT_FOUND: HttpStatus.NOT_FOUND,
    ALREADY_EXISTS: HttpStatus.CONFLICT,
    CONFLICT: HttpStatus.CONFLICT,
    TENANT_NOT_FOUND: HttpStatus.NOT_FOUND,
    TENANT_SUSPENDED: HttpStatus.FORBIDDEN,
    TENANT_LIMIT_EXCEEDED: HttpStatus.UNPROCESSABLE_ENTITY,
    RATE_LIMIT_EXCEEDED: HttpStatus.TOO_MANY_REQUESTS,
    INTERNAL_ERROR: HttpStatus.INTERNAL_SERVER_ERROR,
    SERVICE_UNAVAILABLE: HttpStatus.SERVICE_UNAVAILABLE,
    DATABASE_ERROR: HttpStatus.INTERNAL_SERVER_ERROR,
  };

  return errorStatusMap[code] || HttpStatus.INTERNAL_SERVER_ERROR;
}

/**
 * Creates a Next.js Response with proper JSON formatting
 */
export function createJsonResponse(
  data: ApiSuccessResponse<any> | ApiErrorResponse,
  status?: number
): Response {
  const statusCode = status || (data.success ? 200 : getHttpStatusForError(data.error?.code || 'INTERNAL_ERROR'));
  
  return new Response(JSON.stringify(data), {
    status: statusCode,
    headers: {
      'Content-Type': 'application/json',
    },
  });
}
