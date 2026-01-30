/**
 * Vercel Deployment Service
 * Creates individual deployments for each tenant
 */

import { createVercelAPI } from './vercel-api';

export interface DeploymentResult {
  url: string;
  deploymentId: string;
  readyState: string;
}

/**
 * Create a deployment for a specific tenant
 * This creates a unique Vercel deployment with its own URL
 */
export async function createTenantDeployment(
  slug: string,
  schemaName: string
): Promise<DeploymentResult> {
  const vercelAPI = createVercelAPI();
  const SHARED_PROJECT_ID = 'prj_t0kBbLh8M3qYBQZ3uaQ6VFDsi3aj';

  console.log(`[Deployment] Creating deployment for tenant: ${slug}`);

  try {
    // Create a new deployment with tenant-specific environment variables
    const deployment = await vercelAPI.createDeployment({
      name: `${slug}-demo`,
      project: SHARED_PROJECT_ID,
      target: 'production',
      gitSource: {
        type: 'github',
        repo: 'oostax/lumi-main',
        ref: 'main',
      },
      env: {
        NEXT_PUBLIC_TENANT_SLUG: slug,
        TENANT_SCHEMA: schemaName,
      },
    });

    console.log(`[Deployment] Created: ${deployment.url}`);

    return {
      url: `https://${deployment.url}`,
      deploymentId: deployment.id,
      readyState: deployment.readyState,
    };
  } catch (error) {
    console.error(`[Deployment] Failed for ${slug}:`, error);
    throw error;
  }
}

/**
 * Get deployment status
 */
export async function getDeploymentStatus(deploymentId: string): Promise<string> {
  const vercelAPI = createVercelAPI();

  try {
    const deployment = await vercelAPI.getDeployment(deploymentId);
    return deployment.readyState;
  } catch (error) {
    console.error(`[Deployment] Failed to get status for ${deploymentId}:`, error);
    throw error;
  }
}

/**
 * Delete a deployment
 */
export async function deleteDeployment(deploymentId: string): Promise<void> {
  const vercelAPI = createVercelAPI();

  try {
    await vercelAPI.deleteDeployment(deploymentId);
    console.log(`[Deployment] Deleted: ${deploymentId}`);
  } catch (error) {
    console.error(`[Deployment] Failed to delete ${deploymentId}:`, error);
    throw error;
  }
}
