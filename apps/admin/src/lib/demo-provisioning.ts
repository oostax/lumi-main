/**
 * Demo provisioning service
 * Creates demo instances on Vercel multi-tenant setup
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
 * Demo will be available at: {slug}.lumi-demo.vercel.app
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
      
      // URL will be: slug.lumi-demo.vercel.app
      instanceUrl: `https://${slug}.lumi-demo.vercel.app`,
      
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
      company.name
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

  // 2. Deploy to Vercel (individual deployment per tenant)
  try {
    console.log(`[Demo] Creating Vercel deployment: ${company.slug}`);
    const { createVercelAPI } = await import('./vercel-api');
    const vercelAPI = createVercelAPI();

    const SHARED_PROJECT_ID = 'prj_t0kBbLh8M3qYBQZ3uaQ6VFDsi3aj';

    console.log(`[Demo] Getting latest deployment URL...`);
    
    // Get the latest deployment from the shared project
    // Each demo will use the same deployment but with different tenant context
    const deployments = await vercelAPI.getDeployments(SHARED_PROJECT_ID, {
      limit: 1,
      target: 'production',
      state: 'READY',
    });
    
    if (deployments.length === 0) {
      throw new Error('No ready deployment found. Please wait for the project to deploy first.');
    }
    
    const latestDeployment = deployments[0];
    
    // Generate unique URL with query parameter for tenant
    const baseUrl = `https://${latestDeployment.url}`;
    const deploymentUrl = `${baseUrl}?tenant=${company.slug}`;
    
    console.log(`[Demo] Using deployment: ${baseUrl}`);
    console.log(`[Demo] Tenant URL: ${deploymentUrl}`);

    company = await prisma.company.update({
      where: { id: company.id },
      data: {
        vercelProjectId: SHARED_PROJECT_ID,
        vercelDeploymentId: deployment.id,
        instanceUrl: deploymentUrl,
        deploymentStage: deployment.readyState === 'READY' ? 'DEMO_ACTIVE' : 'DEMO_DEPLOYING',
        deploymentStatus: deployment.readyState === 'READY' ? 'DEPLOYED' : 'DEPLOYING',
        deploymentTarget: 'VERCEL',
      },
    });

    console.log(`✅ Demo deployed: ${deploymentUrl}`);
    console.log(`   Deployment will be ready in ~2-3 minutes`);
    return company;
    
  } catch (error) {
    console.error(`[Demo] Vercel deployment failed:`, error);
    
    // Mark as active (DB is ready, just deployment failed)
    await prisma.company.update({
      where: { id: company.id },
      data: {
        deploymentStage: 'DEMO_ACTIVE',
        deploymentStatus: 'FAILED',
      },
    });

    // Don't throw - DB is provisioned, just log the Vercel error
    console.warn(`[Demo] Continuing without Vercel deployment...`);
    return company;
  }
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
