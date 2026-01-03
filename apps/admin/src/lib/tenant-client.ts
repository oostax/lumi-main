/**
 * Dynamic Prisma Client for tenant databases
 * Creates isolated Prisma clients for each company's tenant database
 */

import { PrismaClient } from '@/generated/client';

// Cache for tenant clients to avoid recreating them
const tenantClients = new Map<string, PrismaClient>();

/**
 * Gets or creates a Prisma client for a tenant database
 * @param databaseUrl - The database connection URL for the tenant
 * @param tenantId - Unique identifier for the tenant (e.g., company slug)
 */
export function getTenantClient(databaseUrl: string, tenantId: string): PrismaClient {
  if (!tenantClients.has(tenantId)) {
    const client = new PrismaClient({
      datasources: {
        db: {
          url: databaseUrl,
        },
      },
    });

    tenantClients.set(tenantId, client);
  }

  return tenantClients.get(tenantId)!;
}

/**
 * Disconnects a tenant client and removes it from cache
 */
export async function disconnectTenantClient(tenantId: string): Promise<void> {
  const client = tenantClients.get(tenantId);
  if (client) {
    await client.$disconnect();
    tenantClients.delete(tenantId);
  }
}

/**
 * Disconnects all tenant clients
 */
export async function disconnectAllTenantClients(): Promise<void> {
  const promises = Array.from(tenantClients.values()).map((client) =>
    client.$disconnect().catch((error) => {
      console.error('Error disconnecting tenant client:', error);
    })
  );

  await Promise.all(promises);
  tenantClients.clear();
}

/**
 * Get number of cached clients (for monitoring)
 */
export function getTenantClientsCount(): number {
  return tenantClients.size;
}

/**
 * Clear all cached clients (useful for testing)
 */
export function clearTenantClientsCache(): void {
  tenantClients.forEach((client) => {
    client.$disconnect().catch((error) => {
      console.error('Error disconnecting client during cache clear:', error);
    });
  });
  tenantClients.clear();
}
