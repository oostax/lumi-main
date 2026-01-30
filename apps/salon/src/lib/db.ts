import { PrismaClient } from "@/generated/client";

declare global {
  // Using var is intentional here for global declaration
  var prisma: PrismaClient | undefined;
  var tenantPrismaClients: Map<string, PrismaClient> | undefined;
}

// Default Prisma client (uses public schema or default)
export const db = globalThis.prisma || new PrismaClient();
export const prisma = db;

if (process.env.NODE_ENV !== "production") globalThis.prisma = db;

// Cache for tenant-specific Prisma clients
const tenantClients = globalThis.tenantPrismaClients || new Map<string, PrismaClient>();
if (process.env.NODE_ENV !== "production") globalThis.tenantPrismaClients = tenantClients;

/**
 * Get a Prisma client configured for a specific tenant schema
 * Uses connection pooling and caching to avoid creating multiple clients
 */
export function getPrismaForTenant(tenantSlug: string | null): PrismaClient {
  // If no tenant, return default client
  if (!tenantSlug) {
    return db;
  }

  // Check if we already have a client for this tenant
  if (tenantClients.has(tenantSlug)) {
    return tenantClients.get(tenantSlug)!;
  }

  // Create a new client for this tenant with search_path set
  const schemaName = `tenant_${tenantSlug}`;
  
  // Create base client
  const baseClient = new PrismaClient({
    datasources: {
      db: {
        url: process.env.DATABASE_URL,
      },
    },
  });

  // Extend client to automatically set search_path before each query
  const tenantClient = baseClient.$extends({
    query: {
      $allModels: {
        async $allOperations({ operation, model, args, query }) {
          // Set search_path before each operation
          await baseClient.$executeRawUnsafe(`SET search_path TO "${schemaName}"`);
          return query(args);
        },
      },
    },
  }) as unknown as PrismaClient;

  // Cache the client
  tenantClients.set(tenantSlug, tenantClient);

  console.log(`[DB] Created Prisma client for tenant: ${tenantSlug} (schema: ${schemaName})`);

  return tenantClient;
}

/**
 * Execute a query with tenant context
 * Automatically sets search_path and returns the result
 */
export async function withTenantSchema<T>(
  tenantSlug: string | null,
  callback: (prisma: PrismaClient) => Promise<T>
): Promise<T> {
  const client = getPrismaForTenant(tenantSlug);
  
  if (tenantSlug) {
    const schemaName = `tenant_${tenantSlug}`;
    // Ensure search_path is set
    await client.$executeRawUnsafe(`SET search_path TO "${schemaName}"`);
  }
  
  return callback(client);
} 