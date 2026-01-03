import { NextRequest, NextResponse } from "next/server";
import NodeCache from "node-cache";
import { ApiError } from "./api-error";
import { logger } from "./logger";

// Create a global rate limiter instance
const globalForRateLimiter = global as unknown as { 
  rateLimiterCache: NodeCache;
};

// Initialize the cache with a 1-minute default key TTL
const rateLimiterCache = globalForRateLimiter.rateLimiterCache || 
  (globalForRateLimiter.rateLimiterCache = new NodeCache({
    stdTTL: 60, // 60 seconds
    checkperiod: 30, // Check for expired keys every 30 seconds
  }));

// Ensure we don't create a new cache on every module reload in development
if (process.env.NODE_ENV !== "production") {
  globalForRateLimiter.rateLimiterCache = rateLimiterCache;
}

// Rate limiter options
export interface RateLimitOptions {
  limit: number;       // Maximum number of requests
  windowMs: number;    // Time window in milliseconds
  identifier?: string; // Custom identifier (defaults to IP address)
  message?: string;    // Custom error message
}

/**
 * Default rate limit options (100 requests per minute)
 */
const DEFAULT_OPTIONS: RateLimitOptions = {
  limit: 100,
  windowMs: 60 * 1000,
  message: "Too many requests, please try again later"
};

/**
 * Rate limiter middleware for API routes
 * @param options Rate limiting options
 */
export function withRateLimit(
  handler: (req: NextRequest) => Promise<Response> | Response,
  options: Partial<RateLimitOptions> = {}
) {
  const opts: RateLimitOptions = { ...DEFAULT_OPTIONS, ...options };
  
  return async (req: NextRequest): Promise<Response> => {
    try {
      // Get client identifier (IP address by default)
      const identifier = opts.identifier || getClientIp(req) || "unknown";
      const key = `rate-limit:${req.nextUrl.pathname}:${identifier}`;
      
      // Get current request count
      const current = rateLimiterCache.get<number>(key) || 0;
      
      // If over the limit, reject the request
      if (current >= opts.limit) {
        logger.warn(`Rate limit exceeded for ${identifier} on ${req.nextUrl.pathname}`);
        
        // Set the Retry-After header for client guidance
        const retryAfterSeconds = Math.ceil(opts.windowMs / 1000);
        
        // Return rate limit error with a guaranteed non-undefined message
        return new ApiError(429, "Too many requests, please try again later").toResponse();
      }
      
      // Update the counter
      rateLimiterCache.set(key, current + 1, Math.ceil(opts.windowMs / 1000));
      
      // Add rate limit headers
      const response = await handler(req);
      
      // Create a new response with rate limit headers
      const newResponse = NextResponse.json(
        await response.json(),
        { status: response.status, statusText: response.statusText }
      );
      
      // Add rate limit headers
      newResponse.headers.set("X-RateLimit-Limit", opts.limit.toString());
      newResponse.headers.set("X-RateLimit-Remaining", Math.max(0, opts.limit - current - 1).toString());
      
      return newResponse;
    } catch (error) {
      // If error occurs in the rate limiter, still call the handler but log the error
      logger.error("Rate limiter error:", error);
      return handler(req);
    }
  };
}

/**
 * Helper to extract client IP from request
 */
function getClientIp(req: NextRequest): string | undefined {
  // Try various headers that might contain the client IP
  const forwardedFor = req.headers.get("x-forwarded-for");
  if (forwardedFor) {
    // x-forwarded-for may contain multiple IPs - we want the first one
    return forwardedFor.split(",")[0].trim();
  }
  
  // Fall back to real IP if available
  const realIp = req.headers.get("x-real-ip");
  if (realIp) {
    return realIp;
  }
  
  // Try to get connection info from NextRequest
  if (req.nextUrl && req.nextUrl.origin) {
    return req.nextUrl.hostname;
  }
  
  return undefined;
}

/**
 * Creates specialized rate limiters for different API endpoints
 */
export const rateLimiters = {
  /**
   * Strict rate limiter for sensitive operations (authentication, etc.)
   */
  strict: (handler: (req: NextRequest) => Promise<Response> | Response) => 
    withRateLimit(handler, { limit: 10, windowMs: 60 * 1000 }),
  
  /**
   * Default rate limiter for general API endpoints
   */
  default: (handler: (req: NextRequest) => Promise<Response> | Response) => 
    withRateLimit(handler, { limit: 100, windowMs: 60 * 1000 }),
  
  /**
   * Lenient rate limiter for endpoints that can handle more load
   */
  lenient: (handler: (req: NextRequest) => Promise<Response> | Response) => 
    withRateLimit(handler, { limit: 300, windowMs: 60 * 1000 }),
}; 