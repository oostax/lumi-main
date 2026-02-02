/**
 * Tenant-specific entry point
 * URL format: /lux-beauty-studio, /fitzone-gym, etc.
 * 
 * This page redirects to home with tenant context
 */

import { redirect } from 'next/navigation';
import { isValidTenantSlug } from '@lumi/tenant-core';

interface TenantPageProps {
  params: {
    tenant: string;
  };
}

export default async function TenantPage({ params }: TenantPageProps) {
  const tenantSlug = params.tenant;

  // Validate tenant slug format
  if (!isValidTenantSlug(tenantSlug)) {
    // Invalid tenant slug, redirect to home
    redirect('/');
  }

  // Don't redirect - just stay on this page
  // The middleware already set the tenant context
  // This allows the URL to remain /tenant-slug instead of /?tenant=...
  redirect('/');
}

// Generate metadata for SEO
export async function generateMetadata({ params }: TenantPageProps) {
  return {
    title: `${params.tenant} - Lumi`,
    robots: 'noindex, nofollow', // Don't index tenant entry pages
  };
}
