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
    console.log('[DB] No tenant specified, using default client');
    return db;
  }

  // Check if we already have a client for this tenant
  if (tenantClients.has(tenantSlug)) {
    console.log(`[DB] Reusing cached Prisma client for tenant: ${tenantSlug}`);
    return tenantClients.get(tenantSlug)!;
  }

  // For now, return default client and set search_path manually in queries
  // This is simpler and more reliable than Prisma extensions
  console.log(`[DB] Using default client for tenant: ${tenantSlug} (will set search_path per query)`);
  return db;
}

/**
 * Execute a query with tenant context
 * Automatically sets search_path and returns the result
 */
export async function withTenantSchema<T>(
  tenantSlug: string | null,
  callback: (prisma: PrismaClient) => Promise<T>
): Promise<T> {
  const client = db; // Always use default client
  
  if (tenantSlug) {
    const schemaName = `tenant_${tenantSlug}`;
    console.log(`[DB] Setting search_path to: ${schemaName}`);
    // Set search_path for this connection
    await client.$executeRawUnsafe(`SET search_path TO "${schemaName}"`);
  }
  
  try {
    return await callback(client);
  } finally {
    // Reset search_path to default after query
    if (tenantSlug) {
      await client.$executeRawUnsafe(`SET search_path TO "public"`);
    }
  }
} 