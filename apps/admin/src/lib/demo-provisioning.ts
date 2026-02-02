/**
 * Demo provisioning service
 * Creates demo instances with path-based routing on shared Vercel project
 * URL format: lumi-demo.vercel.app/{tenant-slug}
 */

import { PrismaClient, Company, DeploymentStage, HostingType, CompanyIndustry } from '@/generated/client';

const prisma = new PrismaClient();

export interface CreateDemoInput {
  name: string;
  slug: string;
  industry?: CompanyIndustry;
  ownerEmail: string;
}

/**
 * Create demo instance
 * Demo will be available at: lumi-demo.vercel.app/{slug}
 * All demos share the same Vercel deployment with tenant isolation via database schemas
 */
export async function createDemo(input: CreateDemoInput): Promise<Company> {
  const { name, slug, industry, ownerEmail } = input;

  // Check if slug is available
  const existing = await prisma.company.findUnique({
    where: { slug },
  });

  if (existing) {
    throw new Error(`Slug '${slug}' is already taken`);
  }

  // Calculate demo expiration (7 days)
  const now = new Date();
  const expiresAt = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000);

  // Create company record
  let company = await prisma.company.create({
    data: {
      name,
      slug,
      plan: 'FREE',
      status: 'TRIAL',
      industry,
      
      // Admin/Owner info
      adminName: name, // Will be updated on first login
      adminEmail: ownerEmail,
      adminPhone: '', // Optional, can be set later
      
      // Demo configuration
      hostingType: 'VERCEL_DEMO',
      deploymentStage: 'DEMO_PENDING',
      deploymentStatus: 'PENDING',
      demoCreatedAt: now,
      demoExpiresAt: expiresAt,
      
      // Database: schema-per-tenant in demo DB (simpler than RLS)
      databaseStrategy: 'SCHEMA',
      databaseUrl: process.env.DEMO_DATABASE_URL,
      databaseSchemaName: `tenant_${slug}`,
      
      // Path-based URL: lumi-demo.vercel.app/slug
      instanceUrl: `https://lumi-demo.vercel.app/${slug}`,
      
      // Trial dates
      trialStartedAt: now,
      trialEndsAt: expiresAt,
      
      isAccessible: true,
    },
  });

  // 1. Provision database for the demo tenant
  try {
    console.log(`[Demo] Provisioning database for: ${company.slug}`);
    const { provisionTenantDatabase } = await import('./database-provisioning');
    const provisionResult = await provisionTenantDatabase(
      company.id,
      company.slug,
      company.databaseStrategy,
      company.name,
      company.industry
    );

    // Update company with provisioning results
    if (provisionResult.schemaName || provisionResult.databaseUrl) {
      company = await prisma.company.update({
        where: { id: company.id },
        data: {
          databaseSchemaName: provisionResult.schemaName,
          databaseUrl: provisionResult.databaseUrl,
        },
      });
    }
  } catch (error) {
    console.error(`[Demo] Failed to provision database for ${company.slug}:`, error);
    await prisma.company.update({
      where: { id: company.id },
      data: {
        deploymentStage: 'DEMO_PENDING',
        deploymentStatus: 'FAILED',
      },
    });
    throw error;
  }

  // 2. Mark demo as active
  // All demos use the same Vercel project (lumi-demo) with path-based routing
  // No separate deployment needed per tenant
  console.log(`[Demo] Demo created successfully: ${company.instanceUrl}`);
  
  company = await prisma.company.update({
    where: { id: company.id },
    data: {
      deploymentStage: 'DEMO_ACTIVE',
      deploymentStatus: 'DEPLOYED',
    },
  });

  console.log(`✅ Demo is ready: ${company.instanceUrl}`);
  console.log(`   Database provisioned with ${company.industry} data`);
  console.log(`   Expires in 7 days`);
  
  return company;
}

/**
 * Check and expire old demos
 * Run this as a cron job
 */
export async function expireOldDemos(): Promise<void> {
  const now = new Date();

  const expired = await prisma.company.findMany({
    where: {
      deploymentStage: 'DEMO_ACTIVE',
      demoExpiresAt: {
        lte: now,
      },
    },
  });

  for (const company of expired) {
    await prisma.company.update({
      where: { id: company.id },
      data: {
        deploymentStage: 'DEMO_EXPIRED',
        isAccessible: false,
      },
    });

    console.log(`⏰ Demo expired: ${company.slug}`);
  }

  console.log(`✅ Expired ${expired.length} demos`);
}

/**
 * Delete demo (cleanup)
 */
export async function deleteDemo(companyId: string): Promise<void> {
  const company = await prisma.company.findUnique({
    where: { id: companyId },
  });

  if (!company) {
    throw new Error('Company not found');
  }

  if (company.deploymentStage === 'PROD_ACTIVE') {
    throw new Error('Cannot delete active prod deployment. Suspend first.');
  }

  // Mark as deleted (soft delete)
  await prisma.company.update({
    where: { id: companyId },
    data: {
      deploymentStage: 'PROD_DELETED',
      deploymentStatus: 'FAILED',
      isAccessible: false,
    },
  });

  // Cleanup tenant database resources
  try {
    const { cleanupTenantDatabase } = await import('./database-provisioning');
    await cleanupTenantDatabase(
      company.slug,
      company.databaseStrategy,
      company.databaseSchemaName || undefined
    );
  } catch (error) {
    console.error(`Failed to cleanup database for ${company.slug}:`, error);
  }

  console.log(`🗑️ Demo deleted: ${company.slug}`);
}

/**
 * Get demo statistics
 */
export async function getDemoStats() {
  const [total, active, expired, migrated] = await Promise.all([
    prisma.company.count({
      where: { hostingType: 'VERCEL_DEMO' },
    }),
    prisma.company.count({
      where: { deploymentStage: 'DEMO_ACTIVE' },
    }),
    prisma.company.count({
      where: { deploymentStage: 'DEMO_EXPIRED' },
    }),
    prisma.company.count({
      where: { deploymentStage: 'PROD_ACTIVE' },
    }),
  ]);

  return {
    total,
    active,
    expired,
    migrated,
    conversionRate: total > 0 ? (migrated / total) * 100 : 0,
  };
}
