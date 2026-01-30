/**
 * Tenants (Companies) API
 * GET /api/tenants - List all tenants
 * POST /api/tenants - Create new tenant
 */

import { NextRequest, NextResponse } from 'next/server';
import { createTenant, listTenants } from '@/lib/tenant-manager';
import { successResponse, errorResponse } from '@lumi/shared-utils';
import { ErrorCode } from '@lumi/shared-types';

export async function GET(request: NextRequest) {
  try {
    const searchParams = request.nextUrl.searchParams;
    const page = parseInt(searchParams.get('page') || '1');
    const limit = parseInt(searchParams.get('limit') || '20');
    const status = searchParams.get('status') || undefined;
    const plan = searchParams.get('plan') || undefined;

    const result = await listTenants({
      page,
      limit,
      status,
      plan: plan as any,
    });

    const totalPages = Math.ceil(result.total / limit);
    
    return NextResponse.json(
      successResponse(result.tenants, {
        pagination: {
          page: result.page,
          limit,
          total: result.total,
          totalPages,
          hasNext: result.page < totalPages,
          hasPrev: result.page > 1,
        },
      })
    );
  } catch (error) {
    console.error('Failed to list tenants:', error);
    return NextResponse.json(
      errorResponse(
        ErrorCode.INTERNAL_ERROR,
        'Failed to list tenants',
        { error: error instanceof Error ? error.message : 'Unknown error' }
      ),
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { name, slug, plan, industry, estimatedMonthlyAppointments, adminName, adminEmail, adminPhone } = body;

    // Validation
    if (!name || !slug || !plan || !adminName || !adminEmail) {
      return NextResponse.json(
        errorResponse(
          ErrorCode.VALIDATION_ERROR,
          'Missing required fields: name, slug, plan, adminName, adminEmail'
        ),
        { status: 400 }
      );
    }

    // Check if slug is available
    const { getTenantBySlug } = await import('@/lib/tenant-manager');
    const existing = await getTenantBySlug(slug);
    if (existing) {
      return NextResponse.json(
        errorResponse(
          ErrorCode.ALREADY_EXISTS,
          `Tenant with slug '${slug}' already exists`
        ),
        { status: 409 }
      );
    }

    // Create tenant
    const tenant = await createTenant({
      name,
      slug,
      plan,
      industry,
      estimatedMonthlyAppointments,
      adminName,
      adminEmail,
      adminPhone,
    });

    return NextResponse.json(successResponse(tenant), { status: 201 });
  } catch (error) {
    console.error('Failed to create tenant:', error);
    return NextResponse.json(
      errorResponse(
        ErrorCode.INTERNAL_ERROR,
        'Failed to create tenant',
        { error: error instanceof Error ? error.message : 'Unknown error' }
      ),
      { status: 500 }
    );
  }
}
