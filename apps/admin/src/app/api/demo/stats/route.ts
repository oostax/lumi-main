/**
 * Get demo statistics
 * GET /api/demo/stats
 */

import { NextRequest, NextResponse } from 'next/server';
import { getDemoStats } from '@/lib/demo-provisioning';
import { successResponse, errorResponse } from '@lumi/shared-utils';
import { ErrorCode } from '@lumi/shared-types';

export async function GET(request: NextRequest) {
  try {
    const stats = await getDemoStats();

    return NextResponse.json(
      successResponse({
        stats,
        summary: {
          total: stats.total,
          active: stats.active,
          expired: stats.expired,
          converted: stats.migrated,
          conversionRate: `${stats.conversionRate.toFixed(1)}%`,
        },
      })
    );
  } catch (error) {
    console.error('Failed to get demo stats:', error);

    return NextResponse.json(
      errorResponse(
        ErrorCode.INTERNAL_ERROR,
        'Failed to get statistics',
        { error: error instanceof Error ? error.message : 'Unknown error' }
      ),
      { status: 500 }
    );
  }
}
