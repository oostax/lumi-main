/**
 * Migrate demo to production
 * POST /api/demo/migrate-to-prod
 */

import { NextRequest, NextResponse } from 'next/server';
import { migrateDemoToProd } from '@/lib/demo-to-prod-migration';
import { successResponse, errorResponse } from '@lumi/shared-utils';
import { ErrorCode } from '@lumi/shared-types';

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const {
      companyId,
      vpsConfig,
      includeDemoData = true,
      backupDemo = true,
    } = body;

    // Validation
    if (!companyId || !vpsConfig) {
      return NextResponse.json(
        errorResponse(
          ErrorCode.VALIDATION_ERROR,
          'Missing required fields: companyId, vpsConfig'
        ),
        { status: 400 }
      );
    }

    if (!vpsConfig.sshHost || !vpsConfig.sshUser || !vpsConfig.sshKey) {
      return NextResponse.json(
        errorResponse(
          ErrorCode.VALIDATION_ERROR,
          'VPS config must include: sshHost, sshUser, sshKey'
        ),
        { status: 400 }
      );
    }

    // Start migration (async, can take several minutes)
    const company = await migrateDemoToProd(companyId, {
      vpsConfig,
      includeDemoData,
      backupDemo,
    });

    return NextResponse.json(
      successResponse({
        company,
        message: `Migration complete! Production available at: ${company.instanceUrl}`,
        prodUrl: company.instanceUrl,
        vpsIp: company.vpsIpAddress,
      })
    );
  } catch (error) {
    console.error('Migration failed:', error);

    return NextResponse.json(
      errorResponse(
        ErrorCode.INTERNAL_ERROR,
        'Migration failed',
        { error: error instanceof Error ? error.message : 'Unknown error' }
      ),
      { status: 500 }
    );
  }
}
