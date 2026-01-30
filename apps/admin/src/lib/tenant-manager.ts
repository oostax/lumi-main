/**
 * Tenant (Company) management service
 * Handles tenant CRUD, strategy selection, and database provisioning
 */

import { PrismaClient, Plan, TenantStrategy, Company, Status } from '@/generated/client';
import { TenantStrategySelector } from '@lumi/tenant-core';

const prisma = new PrismaClient();
const strategySelector = new TenantStrategySelector();

export interface CreateTenantInput {
  name: string;
  slug: string;
  plan: Plan;
  industry?: string;
  estimatedMonthlyAppointments?: number;
  adminName: string;
  adminEmail: string;
  adminPhone?: string;
}

export interface UpdateTenantInput {
  name?: string;
  plan?: Plan;
  status?: Status;
  databaseUrl?: string;
  instanceUrl?: string;
}

/**
 * Create a new tenant (company)
 */
export async function createTenant(input: CreateTenantInput): Promise<Company> {
  // Determine optimal database strategy based on plan and estimated load
  const strategy = strategySelector.selectStrategy(
    input.plan as any,
    input.estimatedMonthlyAppointments || 0
  );

  // Create tenant in admin database
  const company = await prisma.company.create({
    data: {
      name: input.name,
      slug: input.slug,
      plan: input.plan,
      adminName: input.adminName,
      adminEmail: input.adminEmail,
      adminPhone: input.adminPhone || '',
      databaseStrategy: strategy.toUpperCase() as TenantStrategy,
      status: 'TRIAL',
      trialStartedAt: new Date(),
      trialEndsAt: new Date(Date.now() + 14 * 24 * 60 * 60 * 1000), // 14 days
    },
  });

  // Provision database based on strategy
  try {
    const { provisionTenantDatabase } = await import('./database-provisioning');
    const provisionResult = await provisionTenantDatabase(
      company.id,
      company.slug,
      company.databaseStrategy,
      company.name
    );

    // Update company with provisioning results
    if (provisionResult.schemaName || provisionResult.databaseUrl) {
      await prisma.company.update({
        where: { id: company.id },
        data: {
          databaseSchemaName: provisionResult.schemaName,
          databaseUrl: provisionResult.databaseUrl,
        },
      });
      
      return await prisma.company.findUnique({ where: { id: company.id } }) as Company;
    }
  } catch (error) {
    console.error(`Failed to provision database for tenant ${company.slug}:`, error);
    // Don't fail the entire creation, but log the error
    // The provisioning can be retried later
  }

  return company;
}

/**
 * Get tenant by slug
 */
export async function getTenantBySlug(slug: string): Promise<Company | null> {
  return prisma.company.findUnique({
    where: { slug },
  });
}

/**
 * Get tenant by ID
 */
export async function getTenant(id: string): Promise<Company | null> {
  return prisma.company.findUnique({
    where: { id },
  });
}

/**
 * Update tenant
 */
export async function updateTenant(
  id: string,
  data: UpdateTenantInput
): Promise<Company> {
  return prisma.company.update({
    where: { id },
    data,
  });
}

/**
 * Delete tenant (soft delete - mark as canceled)
 */
export async function deleteTenant(id: string): Promise<Company> {
  return prisma.company.update({
    where: { id },
    data: {
      status: 'CANCELED',
      isAccessible: false,
    },
  });
}

/**
 * Check if tenant should migrate to different strategy
 */
export async function checkTenantMigration(id: string): Promise<{
  shouldMigrate: boolean;
  currentStrategy: TenantStrategy;
  recommendedStrategy?: TenantStrategy;
  reason?: string;
}> {
  const company = await getTenant(id);
  if (!company) {
    throw new Error('Tenant not found');
  }

  // Get usage statistics
  const usage = await prisma.usage.findFirst({
    where: {
      companyId: id,
      periodType: 'MONTHLY',
    },
    orderBy: {
      createdAt: 'desc',
    },
  });

  const monthlyAppointments = usage?.appointmentsCount || 0;
  const currentStrategy = company.databaseStrategy;

  // Check if migration is needed
  const result = strategySelector.shouldMigrateStrategy(
    currentStrategy.toLowerCase() as any,
    company.plan as any,
    company.plan as any,
    monthlyAppointments
  );

  return {
    shouldMigrate: result.shouldMigrate,
    currentStrategy,
    recommendedStrategy: result.newStrategy?.toUpperCase() as TenantStrategy,
    reason: result.newStrategy
      ? `Based on ${monthlyAppointments} appointments/month, recommend ${result.newStrategy}`
      : undefined,
  };
}

/**
 * List all tenants with pagination
 */
export async function listTenants(params: {
  page?: number;
  limit?: number;
  status?: string;
  plan?: Plan;
}): Promise<{
  tenants: Company[];
  total: number;
  page: number;
  totalPages: number;
}> {
  const page = params.page || 1;
  const limit = params.limit || 20;
  const skip = (page - 1) * limit;

  const where: any = {};
  if (params.status) where.status = params.status;
  if (params.plan) where.plan = params.plan;

  const [tenants, total] = await Promise.all([
    prisma.company.findMany({
      where,
      skip,
      take: limit,
      orderBy: { createdAt: 'desc' },
    }),
    prisma.company.count({ where }),
  ]);

  return {
    tenants,
    total,
    page,
    totalPages: Math.ceil(total / limit),
  };
}
