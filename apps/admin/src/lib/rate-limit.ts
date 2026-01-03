import { NextRequest, NextResponse } from "next/server";

// Simple in-memory rate limiter
// In production, use Redis for distributed rate limiting

interface RateLimitStore {
  [key: string]: { count: number; resetTime: number };
}

const store: RateLimitStore = {};

export interface RateLimitConfig {
  interval: number; // milliseconds
  maxRequests: number;
}

export function createRateLimiter(config: RateLimitConfig) {
  return (key: string) => {
    const now = Date.now();
    const record = store[key];

    if (!record || now > record.resetTime) {
      // Reset or create new record
      store[key] = {
        count: 1,
        resetTime: now + config.interval,
      };
      return { allowed: true, remaining: config.maxRequests - 1 };
    }

    if (record.count >= config.maxRequests) {
      return { allowed: false, remaining: 0 };
    }

    record.count++;
    return { allowed: true, remaining: config.maxRequests - record.count };
  };
}

// Predefined rate limiters
export const loginLimiter = createRateLimiter({
  interval: 15 * 60 * 1000, // 15 minutes
  maxRequests: 5,
});

export const apiLimiter = createRateLimiter({
  interval: 60 * 1000, // 1 minute
  maxRequests: 60,
});

export const strictLimiter = createRateLimiter({
  interval: 60 * 1000, // 1 minute
  maxRequests: 10,
});

export function getClientIp(request: NextRequest): string {
  return (
    request.headers.get("x-forwarded-for")?.split(",")[0].trim() ||
    request.headers.get("x-real-ip") ||
    request.headers.get("cf-connecting-ip") ||
    "unknown"
  );
}

export function rateLimitResponse(remaining: number = 0) {
  return NextResponse.json(
    {
      error: "Too many requests. Please try again later.",
      remaining,
    },
    {
      status: 429,
      headers: {
        "Retry-After": "60",
        "X-RateLimit-Remaining": remaining.toString(),
      },
    }
  );
}
