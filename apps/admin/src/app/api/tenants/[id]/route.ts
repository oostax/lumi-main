/**
 * Single Tenant API
 * GET /api/tenants/:id - Get tenant details
 * PUT /api/tenants/:id - Update tenant
 * DELETE /api/tenants/:id - Delete tenant (soft delete)
 */

import { NextRequest, NextResponse } from 'next/server';
import { getTenant, updateTenant, deleteTenant, checkTenantMigration } from '@/lib/tenant-manager';
import { successResponse, errorResponse } from '@lumi/shared-utils';
import { ErrorCode } from '@lumi/shared-types';

export async function GET(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const tenant = await getTenant(params.id);

    if (!tenant) {
      return NextResponse.json(
        errorResponse(ErrorCode.NOT_FOUND, 'Tenant not found'),
        { status: 404 }
      );
    }

    // Check if migration is recommended
    const migrationCheck = await checkTenantMigration(params.id);

    return NextResponse.json(
      successResponse({
        ...tenant,
        migrationRecommendation: migrationCheck.shouldMigrate
          ? {
              recommended: true,
              currentStrategy: migrationCheck.currentStrategy,
              recommendedStrategy: migrationCheck.recommendedStrategy,
              reason: migrationCheck.reason,
            }
          : null,
      })
    );
  } catch (error) {
    console.error('Failed to get tenant:', error);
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

export async function PUT(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const body = await request.json();

    const tenant = await updateTenant(params.id, body);

    return NextResponse.json(successResponse(tenant));
  } catch (error) {
    console.error('Failed to update tenant:', error);
    
    if (error instanceof Error && error.message.includes('not found')) {
      return NextResponse.json(
        errorResponse(ErrorCode.NOT_FOUND, 'Tenant not found'),
        { status: 404 }
      );
    }

    return NextResponse.json(
      errorResponse(
        ErrorCode.INTERNAL_ERROR,
        'Failed to update tenant',
        { error: error instanceof Error ? error.message : 'Unknown error' }
      ),
      { status: 500 }
    );
  }
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const tenant = await deleteTenant(params.id);

    return NextResponse.json(
      successResponse({
        id: tenant.id,
        slug: tenant.slug,
        status: tenant.status,
        message: 'Tenant marked as canceled',
      })
    );
  } catch (error) {
    console.error('Failed to delete tenant:', error);
    
    if (error instanceof Error && error.message.includes('not found')) {
      return NextResponse.json(
        errorResponse(ErrorCode.NOT_FOUND, 'Tenant not found'),
        { status: 404 }
      );
    }

    return NextResponse.json(
      errorResponse(
        ErrorCode.INTERNAL_ERROR,
        'Failed to delete tenant',
        { error: error instanceof Error ? error.message : 'Unknown error' }
      ),
      { status: 500 }
    );
  }
}
