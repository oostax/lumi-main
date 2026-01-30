/**
 * Create demo instance
 * POST /api/demo/create
 */

import { NextRequest, NextResponse } from 'next/server';
import { createDemo } from '@/lib/demo-provisioning';
import { successResponse, errorResponse } from '@lumi/shared-utils';
import { ErrorCode } from '@lumi/shared-types';

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { name, slug, industry, ownerEmail } = body;

    // Validation
    if (!name || !slug || !ownerEmail) {
      return NextResponse.json(
        errorResponse(
          ErrorCode.VALIDATION_ERROR,
          'Missing required fields: name, slug, ownerEmail'
        ),
        { status: 400 }
      );
    }

    // Create demo
    const company = await createDemo({
      name,
      slug,
      industry,
      ownerEmail,
    });

    return NextResponse.json(
      successResponse({
        company,
        url: company.instanceUrl,
        expiresAt: company.demoExpiresAt,
        message: `Demo created successfully. Available at: ${company.instanceUrl}`,
      }),
      { status: 201 }
    );
  } catch (error) {
    console.error('Failed to create demo:', error);

    if (error instanceof Error && error.message.includes('already taken')) {
      return NextResponse.json(
        errorResponse(ErrorCode.ALREADY_EXISTS, error.message),
        { status: 409 }
      );
    }

    return NextResponse.json(
      errorResponse(
        ErrorCode.INTERNAL_ERROR,
        'Failed to create demo',
        { error: error instanceof Error ? error.message : 'Unknown error' }
      ),
      { status: 500 }
    );
  }
}
