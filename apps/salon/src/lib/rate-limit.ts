import { NextRequest, NextResponse } from "next/server";

interface RateLimitStore {
  [key: string]: { count: number; resetTime: number };
}

const store: RateLimitStore = {};

export interface RateLimitConfig {
  interval: number;
  maxRequests: number;
}

export function createRateLimiter(config: RateLimitConfig) {
  return (key: string) => {
    const now = Date.now();
    const record = store[key];

    if (!record || now > record.resetTime) {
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

// Rate limiters for different endpoints
export const loginLimiter = createRateLimiter({
  interval: 15 * 60 * 1000, // 15 minutes
  maxRequests: 5,
});

export const registerLimiter = createRateLimiter({
  interval: 60 * 60 * 1000, // 1 hour
  maxRequests: 3,
});

export const apiLimiter = createRateLimiter({
  interval: 60 * 1000, // 1 minute
  maxRequests: 100,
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
