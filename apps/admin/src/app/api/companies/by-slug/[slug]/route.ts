/**
 * Get company (tenant) by slug
 * Used by salon app to resolve tenant information
 */

import { NextRequest, NextResponse } from 'next/server';
import { getTenantBySlug } from '@/lib/tenant-manager';
import { successResponse, errorResponse } from '@lumi/shared-utils';
import { ErrorCode } from '@lumi/shared-types';

export async function GET(
  request: NextRequest,
  { params }: { params: { slug: string } }
) {
  try {
    const tenant = await getTenantBySlug(params.slug);

    if (!tenant) {
      return NextResponse.json(
        errorResponse(ErrorCode.NOT_FOUND, `Tenant '${params.slug}' not found`),
        { status: 404 }
      );
    }

    // Don't expose sensitive information
    const publicTenantData = {
      id: tenant.id,
      slug: tenant.slug,
      name: tenant.name,
      plan: tenant.plan,
      status: tenant.status,
      databaseUrl: tenant.databaseUrl,
      databaseStrategy: tenant.databaseStrategy,
      databaseSchemaName: tenant.databaseSchemaName,
      instanceUrl: tenant.instanceUrl,
      industry: tenant.industry,
      trialEndsAt: tenant.trialEndsAt,
      subscriptionStartDate: tenant.subscriptionStartDate,
      subscriptionEndDate: tenant.subscriptionEndDate,
      createdAt: tenant.createdAt,
      updatedAt: tenant.updatedAt,
    };

    return NextResponse.json(successResponse(publicTenantData));
  } catch (error) {
    console.error('Failed to get tenant by slug:', error);
    return NextResponse.json(
      errorResponse(
        ErrorCode.INTERNAL_ERROR,
        'Failed to get tenant',
        { error: error instanceof Error ? error.message : 'Unknown error' }
      ),
      { status: 500 }
    );
  }
}
