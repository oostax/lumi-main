/**
 * Tenant utilities for API routes and server components
 */

import { headers } from 'next/headers';
import { NextRequest } from 'next/server';
import type { Tenant } from '@lumi/shared-types';

/**
 * Get tenant slug from request headers (set by middleware)
 */
export function getTenantSlug(request?: NextRequest): string | null {
  if (request) {
    // From NextRequest (in middleware or API routes with request object)
    return request.headers.get('x-tenant-slug');
  }
  
  // From Next.js headers (in API routes using next/headers)
  try {
    const headersList = headers();
    return headersList.get('x-tenant-slug');
  } catch {
    // Headers not available (probably in client component)
    return null;
  }
}

/**
 * Get tenant slug from URL query parameter (client-side)
 * Useful for client components
 */
export function getTenantSlugFromURL(): string | null {
  if (typeof window === 'undefined') return null;
  
  const params = new URLSearchParams(window.location.search);
  return params.get('tenant');
}

/**
 * Get tenant slug from either server headers or client URL
 * Works in both server and client components
 */
export function getTenantSlugUniversal(request?: NextRequest): string | null {
  // Try server-side first
  const serverSlug = getTenantSlug(request);
  if (serverSlug) return serverSlug;
  
  // Fallback to client-side
  return getTenantSlugFromURL();
}

/**
 * Get tenant resolution strategy from headers
 */
export function getTenantStrategy(request?: NextRequest): string | null {
  if (request) {
    return request.headers.get('x-tenant-resolution-strategy');
  }
  
  try {
    const headersList = headers();
    return headersList.get('x-tenant-resolution-strategy');
  } catch {
    return null;
  }
}

/**
 * Require tenant slug or throw error
 */
export function requireTenantSlug(request?: NextRequest): string {
  const tenantSlug = getTenantSlug(request);
  
  if (!tenantSlug) {
    throw new Error('Tenant not found in request headers. Ensure middleware is running.');
  }
  
  return tenantSlug;
}

/**
 * Get full tenant information from admin database
 */
export async function getTenant(tenantSlug: string): Promise<Tenant | null> {
  try {
    // Fetch from admin API (companies = tenants)
    const response = await fetch(
      `${process.env.ADMIN_API_URL || 'http://localhost:3001'}/api/companies/by-slug/${tenantSlug}`,
      {
        headers: {
          'Content-Type': 'application/json',
        },
        cache: 'no-store', // Always get fresh data
      }
    );

    if (!response.ok) {
      if (response.status === 404) {
        return null;
      }
      throw new Error(`Failed to fetch tenant: ${response.statusText}`);
    }

    const data = await response.json();
    
    if (!data.success || !data.data) {
      return null;
    }

    const company = data.data;

    // Map Company to Tenant type
    return {
      id: company.id,
      slug: company.slug,
      name: company.name,
      domain: company.instanceUrl?.replace(/^https?:\/\//, '') || undefined,
      plan: company.plan?.toLowerCase() as any || 'basic',
      status: mapCompanyStatus(company.status),
      strategy: company.databaseStrategy?.toLowerCase() as any || 'shared',
      databaseUrl: company.databaseUrl || undefined,
      schemaName: company.databaseSchemaName || undefined,
      trialEndsAt: company.trialEndsAt || undefined,
      subscriptionEndsAt: company.subscriptionEndDate || undefined,
      limits: getDefaultLimits(company.plan),
      usage: {
        users: 0, // TODO: Get from usage table
        employees: 0,
        appointmentsThisMonth: 0,
        storageMB: 0,
        apiCallsToday: 0,
      },
      metadata: {
        industry: company.industry,
      },
      createdAt: company.createdAt,
      updatedAt: company.updatedAt,
    };
  } catch (error) {
    console.error('Failed to fetch tenant:', error);
    return null;
  }
}

function mapCompanyStatus(status: string): 'active' | 'suspended' | 'trial' | 'expired' {
  switch (status) {
    case 'TRIAL':
      return 'trial';
    case 'ACTIVE':
      return 'active';
    case 'SUSPENDED':
    case 'CANCELED':
      return 'suspended';
    case 'EXPIRED':
      return 'expired';
    default:
      return 'active';
  }
}

function getDefaultLimits(plan: string) {
  const limits = {
    FREE: {
      maxUsers: 50,
      maxEmployees: 5,
      maxAppointmentsPerMonth: 500,
      maxStorageMB: 100,
      maxCustomDomains: 0,
      features: {
        whiteLabel: false,
        customDomain: false,
        api: false,
        advancedAnalytics: false,
        prioritySupport: false,
      },
    },
    PROFESSIONAL: {
      maxUsers: 500,
      maxEmployees: 20,
      maxAppointmentsPerMonth: 5000,
      maxStorageMB: 1000,
      maxCustomDomains: 1,
      features: {
        whiteLabel: true,
        customDomain: true,
        api: true,
        advancedAnalytics: true,
        prioritySupport: false,
      },
    },
    BUSINESS: {
      maxUsers: 2000,
      maxEmployees: 50,
      maxAppointmentsPerMonth: 20000,
      maxStorageMB: 5000,
      maxCustomDomains: 3,
      features: {
        whiteLabel: true,
        customDomain: true,
        api: true,
        advancedAnalytics: true,
        prioritySupport: true,
      },
    },
    ENTERPRISE: {
      maxUsers: -1,
      maxEmployees: -1,
      maxAppointmentsPerMonth: -1,
      maxStorageMB: -1,
      maxCustomDomains: -1,
      features: {
        whiteLabel: true,
        customDomain: true,
        api: true,
        advancedAnalytics: true,
        prioritySupport: true,
      },
    },
  };

  return limits[plan as keyof typeof limits] || limits.FREE;
}

/**
 * Check if current request is for a specific tenant
 */
export function isTenant(expectedSlug: string, request?: NextRequest): boolean {
  const actualSlug = getTenantSlug(request);
  return actualSlug === expectedSlug;
}

/**
 * Get tenant context for logging
 */
export function getTenantContext(request?: NextRequest): {
  tenantSlug: string | null;
  strategy: string | null;
} {
  return {
    tenantSlug: getTenantSlug(request),
    strategy: getTenantStrategy(request),
  };
}
