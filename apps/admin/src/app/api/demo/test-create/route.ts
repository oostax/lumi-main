/**
 * Test demo creation endpoint
 * GET /api/demo/test-create
 */

import { NextRequest, NextResponse } from 'next/server';
import { createDemo } from '@/lib/demo-provisioning';
import { successResponse, errorResponse } from '@lumi/shared-utils';
import { ErrorCode } from '@lumi/shared-types';

export async function GET(request: NextRequest) {
  try {
    // Create test demo
    const testSlug = `test-salon-${Date.now()}`;
    
    const company = await createDemo({
      name: 'Test Beauty Salon',
      slug: testSlug,
      industry: 'BEAUTY',
      ownerEmail: 'test@example.com',
    });

    return NextResponse.json(
      successResponse({
        success: true,
        company: {
          id: company.id,
          name: company.name,
          slug: company.slug,
          url: company.instanceUrl,
          expiresAt: company.demoExpiresAt,
          stage: company.deploymentStage,
          status: company.deploymentStatus,
        },
        message: 'Demo created successfully (async provisioning in progress)',
      })
    );
  } catch (error) {
    console.error('Test failed:', error);

    return NextResponse.json(
      errorResponse(
        ErrorCode.INTERNAL_ERROR,
        'Test failed',
        { error: error instanceof Error ? error.message : 'Unknown error' }
      ),
      { status: 500 }
    );
  }
}
