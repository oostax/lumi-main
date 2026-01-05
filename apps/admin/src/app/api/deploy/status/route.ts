import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';

export async function GET(request: NextRequest) {
  try {
    const url = new URL(request.url);
    const deploymentId = url.searchParams.get('deploymentId');
    const companyId = url.searchParams.get('companyId');

    if (!deploymentId && !companyId) {
      return NextResponse.json(
        { success: false, error: 'deploymentId or companyId is required' },
        { status: 400 }
      );
    }

    let job = null;

    if (deploymentId) {
      job = await prisma.deploymentJob.findUnique({ where: { id: deploymentId } });
    } else if (companyId) {
      job = await prisma.deploymentJob.findFirst({
        where: { companyId },
        orderBy: { createdAt: 'desc' },
      });
    }

    if (!job) {
      return NextResponse.json(
        { success: false, error: 'Deployment job not found' },
        { status: 404 }
      );
    }

    return NextResponse.json({ success: true, job });
  } catch (error) {
    console.error('Error in GET /api/deploy/status:', error);
    return NextResponse.json(
      {
        success: false,
        error: 'Internal server error',
        details: error instanceof Error ? error.message : String(error),
      },
      { status: 500 }
    );
  }
}
