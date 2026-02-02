/**
 * Tenant-specific entry point
 * URL format: /lux-beauty-studio, /fitzone-gym, etc.
 * 
 * This renders the home page with tenant context
 */

import { isValidTenantSlug } from '@lumi/tenant-core';
import { notFound } from 'next/navigation';
import HomePage from '../page';

interface TenantPageProps {
  params: {
    tenant: string;
  };
}

export default async function TenantPage({ params }: TenantPageProps) {
  const tenantSlug = params.tenant;

  // Validate tenant slug format
  if (!isValidTenantSlug(tenantSlug)) {
    // Invalid tenant slug, show 404
    notFound();
  }

  // Render the home page - tenant context is already set by middleware
  // @ts-ignore - HomePage is a client component
  return <HomePage />;
}

// Generate metadata for SEO
export async function generateMetadata({ params }: TenantPageProps) {
  return {
    title: `${params.tenant} - Lumi`,
    robots: 'noindex, nofollow', // Don't index tenant entry pages
  };
}
