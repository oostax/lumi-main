/**
 * Tenant information API endpoint
 * Example of using tenant context in API routes
 */

import { NextRequest } from 'next/server';
import { getTenantSlug, getTenantContext } from '@/lib/tenant';
import { apiSuccess, ApiError, ErrorCode } from '@/lib/api-error';

export async function GET(request: NextRequest) {
  try {
    // Get tenant from middleware headers
    const tenantSlug = getTenantSlug(request);
    
    if (!tenantSlug) {
      throw new ApiError(
        400,
        'Tenant not found in request. Check middleware configuration.',
        ErrorCode.TENANT_NOT_FOUND
      );
    }

    // Get full tenant context
    const context = getTenantContext(request);

    // Return tenant information
    return apiSuccess({
      tenant: {
        slug: tenantSlug,
        resolutionStrategy: context.strategy,
      },
      message: `Successfully resolved tenant: ${tenantSlug}`,
    });
  } catch (error) {
    if (error instanceof ApiError) {
      return error.toResponse();
    }
    
    return new ApiError(
      500,
      'Failed to get tenant information',
      ErrorCode.INTERNAL_SERVER_ERROR
    ).toResponse();
  }
}
