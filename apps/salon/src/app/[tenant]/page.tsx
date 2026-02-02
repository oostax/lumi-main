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

  // Redirect to home with tenant in query parameter
  // Middleware will set the cookie automatically
  redirect(`/?tenant=${tenantSlug}`);
}

// Generate metadata for SEO
export async function generateMetadata({ params }: TenantPageProps) {
  return {
    title: `${params.tenant} - Lumi`,
    robots: 'noindex, nofollow', // Don't index tenant entry pages
  };
}
