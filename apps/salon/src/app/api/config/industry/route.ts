import { NextResponse } from 'next/server';
import { getIndustryConfig } from '@/lib/industry-config';
import { logger } from '@/lib/production-logger';


export async function GET() {
  try {
    const industry = process.env.COMPANY_INDUSTRY || 'GENERAL';
    const config = getIndustryConfig(industry);

    return NextResponse.json({
      success: true,
      config,
      industry,
    });
  } catch (error) {
    logger.error('Error getting industry config:', error);
    return NextResponse.json(
      { error: 'Failed to get industry configuration' },
      { status: 500 }
    );
  }
}
