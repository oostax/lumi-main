import { NextRequest, NextResponse } from "next/server";
import { ZodError } from "zod";
import { logger } from "./logger";

/**
 * Standard API response format
 */
export interface ApiResponse<T = unknown> {
  success: boolean;
  data?: T;
  error?: {
    code: string;
    message: string;
    details?: unknown;
  };
  timestamp: string;
  pagination?: {
    page: number;
    pageSize: number;
    totalCount: number;
    totalPages: number;
  };
}

/**
 * Error codes for API errors
 */
export enum ErrorCode {
  BAD_REQUEST = "BAD_REQUEST",
  UNAUTHORIZED = "UNAUTHORIZED",
  FORBIDDEN = "FORBIDDEN",
  NOT_FOUND = "NOT_FOUND",
  CONFLICT = "CONFLICT",
  VALIDATION_ERROR = "VALIDATION_ERROR",
  INTERNAL_SERVER_ERROR = "INTERNAL_SERVER_ERROR",
  SERVICE_UNAVAILABLE = "SERVICE_UNAVAILABLE",
  RATE_LIMITED = "RATE_LIMITED",
  INVALID_CREDENTIALS = "INVALID_CREDENTIALS",
  RESOURCE_EXISTS = "RESOURCE_EXISTS",
}

/**
 * API Error class
 */
export class ApiError extends Error {
  statusCode: number;
  code: string;
  details?: unknown;

  constructor(
    statusCode: number,
    message: string,
    code?: string,
    details?: unknown
  ) {
    super(message);
    this.name = "ApiError";
    this.statusCode = statusCode;
    this.code = code || this.getDefaultErrorCode(statusCode);
    this.details = details;
  }

  /**
   * Get default error code based on status code
   */
  private getDefaultErrorCode(statusCode: number): string {
    switch (statusCode) {
      case 400:
        return ErrorCode.BAD_REQUEST;
      case 401:
        return ErrorCode.UNAUTHORIZED;
      case 403:
        return ErrorCode.FORBIDDEN;
      case 404:
        return ErrorCode.NOT_FOUND;
      case 409:
        return ErrorCode.CONFLICT;
      case 422:
        return ErrorCode.VALIDATION_ERROR;
      case 429:
        return ErrorCode.RATE_LIMITED;
      case 503:
        return ErrorCode.SERVICE_UNAVAILABLE;
      default:
        return ErrorCode.INTERNAL_SERVER_ERROR;
    }
  }

  /**
   * Create a BadRequest error
   */
  static badRequest(message: string, details?: unknown): ApiError {
    return new ApiError(400, message, ErrorCode.BAD_REQUEST, details);
  }

  /**
   * Create an Unauthorized error
   */
  static unauthorized(message: string = "Unauthorized"): ApiError {
    return new ApiError(401, message, ErrorCode.UNAUTHORIZED);
  }

  /**
   * Create a Forbidden error
   */
  static forbidden(message: string = "Forbidden"): ApiError {
    return new ApiError(403, message, ErrorCode.FORBIDDEN);
  }

  /**
   * Create a NotFound error
   */
  static notFound(message: string = "Resource not found"): ApiError {
    return new ApiError(404, message, ErrorCode.NOT_FOUND);
  }

  /**
   * Create a Conflict error
   */
  static conflict(message: string, details?: unknown): ApiError {
    return new ApiError(409, message, ErrorCode.CONFLICT, details);
  }

  /**
   * Create an error from a ZodError
   */
  static fromZodError(zodError: ZodError): ApiError {
    const details = zodError.errors.map((err) => ({
      path: err.path,
      message: err.message,
    }));
    
    return new ApiError(
      422,
      "Validation error",
      ErrorCode.VALIDATION_ERROR,
      details
    );
  }

  /**
   * Create a rate limit error
   */
  static rateLimit(message: string = "Too many requests"): ApiError {
    return new ApiError(429, message, ErrorCode.RATE_LIMITED);
  }

  /**
   * Create an internal server error
   */
  static internalServerError(message: string = "Internal server error", details?: unknown): ApiError {
    return new ApiError(500, message, ErrorCode.INTERNAL_SERVER_ERROR, details);
  }
  
  /**
   * Create a NextResponse from the API error
   */
  toResponse(): NextResponse {
    const errorResponse: ApiResponse<null> = {
      success: false,
      error: {
        code: this.code,
        message: this.message,
        details: this.details,
      },
      timestamp: new Date().toISOString()
    };
    
    // Не логируем 401, 403 и 404 ошибки как error, только как info
    if ([401, 403, 404].includes(this.statusCode)) {
      logger.info(`API ${this.code}: ${this.message}`);
    } else {
      logger.error(`API Error: ${this.code} - ${this.message}`, { 
        statusCode: this.statusCode,
        details: this.details
      });
    }
    
    return NextResponse.json(errorResponse, { status: this.statusCode });
  }
}

/**
 * Create a success response
 */
export function createSuccessResponse<T>(
  data: T,
  pagination?: ApiResponse["pagination"]
): ApiResponse<T> {
  return {
    success: true,
    data,
    timestamp: new Date().toISOString(),
    ...(pagination && { pagination }),
  };
}

/**
 * Middleware to handle API route errors with a consistent format
 */
export function withErrorHandling(
  handler: (req: NextRequest) => Promise<Response> | Response
) {
  return async (req: NextRequest): Promise<Response> => {
    try {
      // Добавляем базовую защиту от CSRF
      const origin = req.headers.get('origin');
      const referer = req.headers.get('referer');
      
      // Проверка только для небезопасных методов (POST, PUT, DELETE)
      const method = req.method.toUpperCase();
      if (['POST', 'PUT', 'DELETE', 'PATCH'].includes(method)) {
        // Проверка на отсутствие заголовков для защиты от CSRF
        if (!origin && !referer) {
          return new ApiError(
            403, 
            "CSRF protection: Missing origin or referer header",
            ErrorCode.FORBIDDEN
          ).toResponse();
        }
      }
      
      return await handler(req);
    } catch (error: unknown) {
      if (error instanceof ApiError) {
        return error.toResponse();
      }
      
      if (error instanceof ZodError) {
        return ApiError.fromZodError(error).toResponse();
      }
      
      // Обработка ошибок Prisma
      const prismaError = error as { code?: string; meta?: any; message?: string };
      if (prismaError.code && typeof prismaError.code === 'string' && prismaError.code.startsWith('P')) {
        // Prisma error codes
        switch (prismaError.code) {
          case 'P2002': // Unique constraint failed
            return new ApiError(
              409, 
              "A record with this data already exists",
              ErrorCode.RESOURCE_EXISTS,
              { fields: prismaError.meta?.target || [] }
            ).toResponse();
          case 'P2025': // Record not found
            return new ApiError(
              404, 
              "Record not found",
              ErrorCode.NOT_FOUND
            ).toResponse();
          default:
            // Log detailed Prisma error but return generic message
            logger.error("Prisma error:", { 
              code: prismaError.code, 
              message: prismaError.message,
              meta: prismaError.meta
            });
            return new ApiError(
              500, 
              "Database operation failed",
              ErrorCode.INTERNAL_SERVER_ERROR
            ).toResponse();
        }
      }
      
      // Handle unexpected errors
      const err = error as Error;
      logger.error("Unhandled API error", { 
        name: err.name || 'UnknownError',
        message: err.message || 'No error message',
        stack: err.stack || 'No stack trace'
      });
      
      return new ApiError(
        500, 
        "An unexpected error occurred",
        ErrorCode.INTERNAL_SERVER_ERROR
      ).toResponse();
    }
  };
}

/**
 * Create a successful response with consistent format
 */
export function apiSuccess<T>(
  data: T, 
  options: {
    status?: number;
    page?: number;
    pageSize?: number;
    totalCount?: number;
    totalPages?: number;
  } = {}
): NextResponse<ApiResponse<T>> {
  const response: ApiResponse<T> = {
    success: true,
    data,
    timestamp: new Date().toISOString()
  };

  // Add pagination if provided
  if (options.page !== undefined) {
    response.pagination = {
      page: options.page,
      pageSize: options.pageSize || 10,
      totalCount: options.totalCount || 0,
      totalPages: options.totalPages || 0
    };
  }

  return NextResponse.json(response, { status: options.status || 200 });
}

/**
 * Parse and validate query parameters from a NextRequest
 */
export function parseQueryParams<T>(
  req: NextRequest,
  schema: unknown
): T {
  try {
    const url = new URL(req.url);
    const params: Record<string, string> = {};
    
    // Get all search params
    url.searchParams.forEach((value, key) => {
      params[key] = value;
    });
    
    // Validate with Zod schema
    return (schema as any).parse(params) as T;
  } catch (error) {
    if (error instanceof ZodError) {
      throw ApiError.fromZodError(error);
    }
    throw error;
  }
} 