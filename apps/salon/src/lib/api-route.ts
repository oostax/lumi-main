import { NextRequest, NextResponse } from "next/server";
import { ZodSchema } from "zod";
import { withErrorHandling, parseQueryParams, ApiResponse } from "./api-error";
import { rateLimiters } from "./rate-limiter";
import { logger } from "./logger";

export type HttpMethod = "GET" | "POST" | "PUT" | "DELETE" | "PATCH";

export type ApiHandler<T = unknown> = (
  req: NextRequest,
  params: Record<string, unknown>
) => Promise<ApiResponse<T>> | ApiResponse<T>;

export interface RouteConfig<T = unknown> {
  /** Handler for GET requests */
  GET?: ApiHandler<T>;
  
  /** Handler for POST requests */
  POST?: ApiHandler<T>;
  
  /** Handler for PUT requests */
  PUT?: ApiHandler<T>;
  
  /** Handler for DELETE requests */
  DELETE?: ApiHandler<T>;
  
  /** Handler for PATCH requests */
  PATCH?: ApiHandler<T>;
  
  /** Route schema for validation (optional) */
  validation?: {
    /** Query parameters validation schema */
    query?: ZodSchema;
    
    /** Request body validation schema */
    body?: ZodSchema;
  };
  
  /** Rate limit options */
  rateLimit?: {
    /** Use strict rate limiting (10 requests per minute) */
    strict?: boolean;
    
    /** Use lenient rate limiting (300 requests per minute) */
    lenient?: boolean;
    
    /** Use default rate limiting (100 requests per minute) */
    default?: boolean;
  };
  
  /** Cache options */
  cache?: {
    /** Enable caching for GET requests */
    enabled?: boolean;
    
    /** Time-to-live in seconds */
    ttl?: number;
    
    /** Revalidate data in background after % of TTL */
    staleWhileRevalidate?: boolean;
    
    /** Cache tags for invalidation */
    tags?: string[];
  };
}

/**
 * Create a standardized API route handler with built-in error handling,
 * validation, rate limiting, and response formatting
 */
export function createApiRoute<T = unknown>(config: RouteConfig<T>) {
  return async function handler(req: NextRequest) {
    // Extract dynamic route params if any
    const { params } = req as any; // NextRequest doesn't expose params directly
    
    // Get the handler for this request method
    const method = req.method as HttpMethod;
    const methodHandler = config[method];
    
    if (!methodHandler) {
      return NextResponse.json(
        {
          success: false,
          error: {
            code: "METHOD_NOT_ALLOWED",
            message: `Method ${method} not allowed`
          },
          timestamp: new Date().toISOString()
        }, 
        { status: 405 }
      );
    }
    
    // Parse and validate query params if schema provided
    let queryParams: any = {};
    if (config.validation?.query) {
      queryParams = parseQueryParams(req, config.validation.query);
    }
    
    // Parse and validate request body if schema provided
    let body: any = {};
    if (method !== "GET" && config.validation?.body) {
      try {
        const contentType = req.headers.get("content-type") || "";
        
        if (contentType.includes("application/json")) {
          const rawBody = await req.json();
          body = config.validation.body.parse(rawBody);
        } else {
          logger.warn(`Unsupported content type for validation: ${contentType}`);
        }
      } catch (err) {
        logger.error("Error parsing request body:", err);
        throw err; // Let the error handler deal with this
      }
    }
    
    // Create a function that wraps the API handler and converts ApiResponse to NextResponse
    const responseAdapter = async (request: NextRequest) => {
      // Combine route params, query params, and validated body into a single params object
      const combinedParams = {
        ...params,
        ...queryParams,
        body
      };
      
      // Call the handler
      const result = await methodHandler(request, combinedParams);
      
      // Convert ApiResponse to NextResponse
      return NextResponse.json(result);
    };
    
    // Apply rate limiting if configured
    if (config.rateLimit) {
      if (config.rateLimit.strict) {
        return withErrorHandling(rateLimiters.strict(responseAdapter))(req);
      } else if (config.rateLimit.lenient) {
        return withErrorHandling(rateLimiters.lenient(responseAdapter))(req);
      } else {
        return withErrorHandling(rateLimiters.default(responseAdapter))(req);
      }
    } else {
      // Apply error handling without rate limiting
      return withErrorHandling(responseAdapter)(req);
    }
  };
}

/**
 * Helper to simplify creating GET routes
 */
export function createGetRoute<T = unknown>(
  handler: ApiHandler<T>,
  options: Omit<RouteConfig<T>, "GET" | "POST" | "PUT" | "DELETE" | "PATCH"> = {}
) {
  return createApiRoute<T>({
    ...options,
    GET: handler
  });
}

/**
 * Helper to simplify creating POST routes
 */
export function createPostRoute<T = unknown>(
  handler: ApiHandler<T>,
  options: Omit<RouteConfig<T>, "GET" | "POST" | "PUT" | "DELETE" | "PATCH"> = {}
) {
  return createApiRoute<T>({
    ...options,
    POST: handler
  });
}

/**
 * Helper to simplify creating PUT routes
 */
export function createPutRoute<T = unknown>(
  handler: ApiHandler<T>,
  options: Omit<RouteConfig<T>, "GET" | "POST" | "PUT" | "DELETE" | "PATCH"> = {}
) {
  return createApiRoute<T>({
    ...options,
    PUT: handler
  });
}

/**
 * Helper to simplify creating DELETE routes
 */
export function createDeleteRoute<T = unknown>(
  handler: ApiHandler<T>,
  options: Omit<RouteConfig<T>, "GET" | "POST" | "PUT" | "DELETE" | "PATCH"> = {}
) {
  return createApiRoute<T>({
    ...options,
    DELETE: handler
  });
}

/**
 * Helper to simplify creating PATCH routes
 */
export function createPatchRoute<T = unknown>(
  handler: ApiHandler<T>,
  options: Omit<RouteConfig<T>, "GET" | "POST" | "PUT" | "DELETE" | "PATCH"> = {}
) {
  return createApiRoute<T>({
    ...options,
    PATCH: handler
  });
} 