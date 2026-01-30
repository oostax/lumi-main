/**
 * Usage Tracking Service
 * Tracks and monitors tenant resource usage
 */

import { PrismaClient, UsagePeriodType } from '@/generated/client';
import { logger } from './logger';

const prisma = new PrismaClient();

export type PeriodType = UsagePeriodType;

export interface UsageMetrics {
  appointmentsCount: number;
  employeesCount: number;
  usersCount: number;
  storageUsedMB: number;
  apiCallsCount?: number;
  customDomainsCount?: number;
}

/**
 * Record usage for a tenant
 */
export async function recordUsage(
  companyId: string,
  periodType: PeriodType,
  metrics: UsageMetrics
): Promise<void> {
  try {
    const period = new Date().toISOString().split('T')[0]; // YYYY-MM-DD
    
    await prisma.usage.create({
      data: {
        companyId,
        period,
        periodType,
        appointmentsCount: metrics.appointmentsCount,
        employeesCount: metrics.employeesCount,
        clientsCount: metrics.usersCount,
        storageUsedMB: metrics.storageUsedMB,
        salonsCount: 0,
      },
    });

    logger.info(`Usage recorded for company ${companyId}`, { periodType, metrics });
  } catch (error) {
    logger.error(`Failed to record usage for company ${companyId}:`, error);
    throw error;
  }
}

/**
 * Get current usage for a tenant
 */
export async function getCurrentUsage(companyId: string): Promise<UsageMetrics | null> {
  try {
    const usage = await prisma.usage.findFirst({
      where: {
        companyId,
        periodType: 'MONTHLY',
      },
      orderBy: {
        createdAt: 'desc',
      },
    });

    if (!usage) {
      return null;
    }

    return {
      appointmentsCount: usage.appointmentsCount || 0,
      employeesCount: usage.employeesCount || 0,
      usersCount: usage.clientsCount || 0,
      storageUsedMB: Number(usage.storageUsedMB) || 0,
      apiCallsCount: 0,
      customDomainsCount: 0,
    };
  } catch (error) {
    logger.error(`Failed to get usage for company ${companyId}:`, error);
    return null;
  }
}

/**
 * Calculate current month usage from tenant database
 */
export async function calculateUsageFromTenantDB(
  companyId: string,
  schemaName?: string
): Promise<UsageMetrics> {
  // This would query the tenant's database to get actual counts
  // For now, return placeholder values
  
  // TODO: Implement actual queries to tenant database
  // const tenantPrisma = new PrismaClient({
  //   datasources: { db: { url: getTenantDatabaseUrl(schemaName) } }
  // });
  // 
  // const [appointments, employees, users] = await Promise.all([
  //   tenantPrisma.appointment.count({ where: { createdAt: { gte: startOfMonth } } }),
  //   tenantPrisma.employee.count({ where: { isActive: true } }),
  //   tenantPrisma.user.count(),
  // ]);

  return {
    appointmentsCount: 0,
    employeesCount: 0,
    usersCount: 0,
    storageUsedMB: 0,
    apiCallsCount: 0,
    customDomainsCount: 0,
  };
}

/**
 * Update usage statistics for all tenants (cron job)
 */
export async function updateAllTenantsUsage(): Promise<void> {
  try {
    console.log('[Usage Tracking] Starting usage update for all tenants...');

    const companies = await prisma.company.findMany({
      where: {
        isAccessible: true,
        status: { in: ['TRIAL', 'ACTIVE'] },
      },
    });

    let updated = 0;
    let failed = 0;

    for (const company of companies) {
      try {
        const metrics = await calculateUsageFromTenantDB(
          company.id,
          company.databaseSchemaName || undefined
        );

        await recordUsage(company.id, 'MONTHLY', metrics);
        
        // Update company counts
        await prisma.company.update({
          where: { id: company.id },
          data: {
            employeesCount: metrics.employeesCount,
            clientsCount: metrics.usersCount,
          },
        });

        updated++;
      } catch (error) {
        console.error(`[Usage Tracking] Failed for ${company.slug}:`, error);
        failed++;
      }
    }

    console.log(`[Usage Tracking] Updated: ${updated}, Failed: ${failed}`);
  } catch (error) {
    logger.error('Failed to update usage for all tenants:', error);
    throw error;
  }
}

/**
 * Check if tenant is within limits
 */
export async function checkTenantLimits(companyId: string): Promise<{
  withinLimits: boolean;
  exceeded: string[];
  usage: UsageMetrics | null;
}> {
  try {
    const company = await prisma.company.findUnique({
      where: { id: companyId },
    });

    if (!company) {
      throw new Error('Company not found');
    }

    const usage = await getCurrentUsage(companyId);
    
    if (!usage) {
      return { withinLimits: true, exceeded: [], usage: null };
    }

    const exceeded: string[] = [];

    // Get plan limits (simplified - should come from PlanLimits table)
    const limits = getPlanLimits(company.plan);

    if (limits.maxEmployees !== -1 && usage.employeesCount > limits.maxEmployees) {
      exceeded.push(`employees (${usage.employeesCount} / ${limits.maxEmployees})`);
    }

    if (limits.maxAppointmentsPerMonth !== -1 && usage.appointmentsCount > limits.maxAppointmentsPerMonth) {
      exceeded.push(`appointments (${usage.appointmentsCount} / ${limits.maxAppointmentsPerMonth})`);
    }

    if (limits.maxStorageMB !== -1 && usage.storageUsedMB > limits.maxStorageMB) {
      exceeded.push(`storage (${usage.storageUsedMB}MB / ${limits.maxStorageMB}MB)`);
    }

    return {
      withinLimits: exceeded.length === 0,
      exceeded,
      usage,
    };
  } catch (error) {
    logger.error(`Failed to check limits for company ${companyId}:`, error);
    throw error;
  }
}

/**
 * Get plan limits (simplified)
 */
function getPlanLimits(plan: string): {
  maxEmployees: number;
  maxAppointmentsPerMonth: number;
  maxStorageMB: number;
} {
  switch (plan) {
    case 'FREE':
      return {
        maxEmployees: 1,
        maxAppointmentsPerMonth: 50,
        maxStorageMB: 100,
      };
    case 'BASIC':
      return {
        maxEmployees: 5,
        maxAppointmentsPerMonth: 500,
        maxStorageMB: 1000,
      };
    case 'PRO':
      return {
        maxEmployees: 20,
        maxAppointmentsPerMonth: 5000,
        maxStorageMB: 10000,
      };
    case 'ENTERPRISE':
      return {
        maxEmployees: -1, // unlimited
        maxAppointmentsPerMonth: -1,
        maxStorageMB: -1,
      };
    default:
      return {
        maxEmployees: 1,
        maxAppointmentsPerMonth: 50,
        maxStorageMB: 100,
      };
  }
}
