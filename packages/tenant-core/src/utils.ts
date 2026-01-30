/**
 * Utility functions for tenant operations
 */

import type { TenantStrategy } from '@lumi/shared-types';

/**
 * Validates database connection string
 */
export function isValidDatabaseUrl(url: string): boolean {
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'postgresql:' || parsed.protocol === 'postgres:';
  } catch {
    return false;
  }
}

/**
 * Masks sensitive data in database URL
 */
export function maskDatabaseUrl(url: string): string {
  try {
    const parsed = new URL(url);
    if (parsed.password) {
      parsed.password = '****';
    }
    return parsed.toString();
  } catch {
    return '***';
  }
}

/**
 * Extracts database name from connection string
 */
export function extractDatabaseName(url: string): string | null {
  try {
    const parsed = new URL(url);
    const pathParts = parsed.pathname.split('/');
    return pathParts[pathParts.length - 1] || null;
  } catch {
    return null;
  }
}

/**
 * Generates a unique tenant ID
 */
export function generateTenantId(): string {
  const timestamp = Date.now().toString(36);
  const randomPart = Math.random().toString(36).substring(2, 9);
  return `tn_${timestamp}${randomPart}`;
}

/**
 * Estimates monthly cost based on usage
 */
export function estimateMonthlyCost(
  strategy: TenantStrategy,
  monthlyAppointments: number,
  storageMB: number
): number {
  const baseCosts = {
    shared: 5, // $5 per tenant on shared DB
    schema: 15, // $15 per tenant on schema isolation
    dedicated: 50, // $50 base for dedicated DB
  };

  let cost = baseCosts[strategy];

  // Add cost for appointments (processing)
  cost += (monthlyAppointments / 1000) * 2; // $2 per 1000 appointments

  // Add cost for storage
  cost += (storageMB / 1000) * 1; // $1 per GB

  return Math.round(cost * 100) / 100;
}

/**
 * Determines if tenant needs migration based on cost efficiency
 */
export function shouldMigrateForCost(
  currentStrategy: TenantStrategy,
  monthlyAppointments: number,
  storageMB: number
): { shouldMigrate: boolean; reason?: string; newStrategy?: TenantStrategy } {
  const currentCost = estimateMonthlyCost(
    currentStrategy,
    monthlyAppointments,
    storageMB
  );

  // Try other strategies
  const strategies: TenantStrategy[] = ['shared', 'schema', 'dedicated'];
  let bestStrategy = currentStrategy;
  let bestCost = currentCost;

  for (const strategy of strategies) {
    if (strategy === currentStrategy) continue;

    const cost = estimateMonthlyCost(strategy, monthlyAppointments, storageMB);

    if (cost < bestCost * 0.8) {
      // 20% savings threshold
      bestStrategy = strategy;
      bestCost = cost;
    }
  }

  if (bestStrategy !== currentStrategy) {
    return {
      shouldMigrate: true,
      reason: `Cost savings: $${currentCost.toFixed(2)} -> $${bestCost.toFixed(2)} (${Math.round(((currentCost - bestCost) / currentCost) * 100)}% reduction)`,
      newStrategy: bestStrategy,
    };
  }

  return { shouldMigrate: false };
}
