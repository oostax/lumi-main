// @ts-nocheck - отключаем проверку типов для этого файла
import { NextRequest } from "next/server";
import { createGetRoute, ApiHandler } from "@/lib/api-route";
import { serverCache } from "@/lib/server-cache";

/**
 * Health check handler that returns system status information
 */
const getHealthStatus: ApiHandler = async (req: NextRequest) => {
  // Get system health metrics
  const metrics = {
    status: "ok",
    timestamp: new Date().toISOString(),
    uptime: process.uptime(),
    memory: process.memoryUsage(),
    cacheStats: serverCache.getStats(),
    environment: process.env.NODE_ENV || "development"
  };
  
  // Return as ApiResponse format
  return {
    success: true,
    data: metrics,
    timestamp: new Date().toISOString()
  };
};

// Export the handler with the new API route pattern
export const GET = createGetRoute(getHealthStatus, {
  rateLimit: {
    lenient: true // Higher rate limit for health checks
  },
  cache: {
    enabled: true,
    ttl: 60, // 1 minute cache
    staleWhileRevalidate: true
  }
}); 