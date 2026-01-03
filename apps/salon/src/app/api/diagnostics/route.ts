// @ts-nocheck - отключаем проверку типов для этого файла
import { NextRequest } from "next/server";
import { createApiRoute, ApiHandler } from "@/lib/api-route";
import { ApiError, apiSuccess } from "@/lib/api-error";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { serverCache } from "@/lib/server-cache";
import { z } from "zod";

// Query parameters schema
const diagnosticsQuerySchema = z.object({
  type: z.enum(['basic', 'detailed', 'cache', 'db']).default('basic')
});

// Define response types
type BasicMetrics = {
  status: string;
  timestamp: string;
  uptime: number;
  memory: NodeJS.MemoryUsage;
  environment: string;
  nodeVersion: string;
  platform: NodeJS.Platform;
};

type DatabaseMetrics = {
  counts: {
    users: number;
    appointments: number;
    salons: number;
    employees: number;
    services: number;
  };
  performance: {
    simpleQueryTimeMs: number;
  };
  provider: string;
  url: string;
} | {
  error: string;
  available: boolean;
};

/**
 * GET handler for diagnostics
 */
const getDiagnostics: ApiHandler = async (req: NextRequest, params: any) => {
  const session = await auth();

  // Only allow admins to access diagnostics
  if (!session?.user || session.user.role !== "ADMIN") {
    throw ApiError.forbidden("Only administrators can access system diagnostics");
  }
  
  const { type } = params;
  
  // Basic diagnostics (always included)
  const basicMetrics: BasicMetrics = {
    status: "ok",
    timestamp: new Date().toISOString(),
    uptime: process.uptime(),
    memory: process.memoryUsage(),
    environment: process.env.NODE_ENV || "development",
    nodeVersion: process.version,
    platform: process.platform
  };
  
  // Return different levels of diagnostics based on the type parameter
  switch (type) {
    case 'detailed':
      // Include everything
      return {
        success: true,
        data: {
          ...basicMetrics,
          cache: serverCache.getStats(),
          database: await getDatabaseMetrics(),
          system: {
            cpuUsage: process.cpuUsage(),
            resourceUsage: process.resourceUsage(),
            arch: process.arch,
            versions: process.versions
          }
        },
        timestamp: new Date().toISOString()
      };
      
    case 'cache':
      // Focus on cache metrics
      return {
        success: true,
        data: {
          ...basicMetrics,
          cache: serverCache.getStats()
        },
        timestamp: new Date().toISOString()
      };
      
    case 'db':
      // Focus on database metrics
      return {
        success: true,
        data: {
          ...basicMetrics,
          database: await getDatabaseMetrics()
        },
        timestamp: new Date().toISOString()
      };
      
    case 'basic':
    default:
      // Just return basic metrics
      return {
        success: true,
        data: basicMetrics,
        timestamp: new Date().toISOString()
      };
  }
};

/**
 * Helper function to get database metrics
 */
async function getDatabaseMetrics(): Promise<DatabaseMetrics> {
  try {
    // Get counts of key tables
    const [
      userCount,
      appointmentCount,
      salonCount,
      employeeCount,
      serviceCount
    ] = await Promise.all([
      prisma.user.count(),
      prisma.appointment.count(),
      prisma.salon.count(),
      prisma.employee.count(),
      prisma.service.count()
    ]);
    
    // Get some timing metrics
    const startTime = Date.now();
    await prisma.$queryRaw`SELECT 1`;
    const queryTime = Date.now() - startTime;
    
    return {
      counts: {
        users: userCount,
        appointments: appointmentCount,
        salons: salonCount,
        employees: employeeCount,
        services: serviceCount
      },
      performance: {
        simpleQueryTimeMs: queryTime
      },
      provider: 'postgresql',
      url: process.env.DATABASE_URL ? 
        process.env.DATABASE_URL.replace(/\/\/.*:.*@/, '//****:****@') : // Hide credentials
        'not available'
    };
  } catch (error) {
    return {
      error: 'Failed to retrieve database metrics',
      available: false
    };
  }
}

// Export the handlers with the new API route pattern
export const GET = createApiRoute({
  GET: getDiagnostics,
  validation: {
    query: diagnosticsQuerySchema
  },
  rateLimit: {
    strict: true // Strict rate limit for admin endpoints
  }
}); 