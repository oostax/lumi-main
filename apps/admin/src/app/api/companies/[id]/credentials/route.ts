import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { generateDemoAdminCredentials, decryptSensitive } from '@/lib/credentials';

/**
 * GET /api/companies/[id]/credentials
 * Retrieve demo admin credentials for a company
 * Returns encrypted password decrypted in response only
 */
export async function GET(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const session = await auth();
    if (!session?.user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const company = await prisma.company.findUnique({
      where: { id: params.id },
      select: {
        id: true,
        slug: true,
        name: true,
        demoAdminEmail: true,
        demoAdminPassword: true,
        demoAdminCreatedAt: true,
      },
    });

    if (!company) {
      return NextResponse.json(
        { error: 'Company not found' },
        { status: 404 }
      );
    }

    // If no credentials exist, return null
    if (!company.demoAdminEmail || !company.demoAdminPassword) {
      return NextResponse.json({
        success: true,
        credentials: null,
        message: 'No demo admin credentials set yet',
      });
    }

    // Decrypt password for display
    let decryptedPassword: string | null = null;
    try {
      decryptedPassword = decryptSensitive(company.demoAdminPassword);
    } catch (error) {
      console.error('Failed to decrypt password:', error);
      return NextResponse.json(
        { error: 'Failed to decrypt credentials' },
        { status: 500 }
      );
    }

    return NextResponse.json({
      success: true,
      credentials: {
        email: company.demoAdminEmail,
        password: decryptedPassword,
        createdAt: company.demoAdminCreatedAt,
      },
    });
  } catch (error) {
    console.error('Error retrieving credentials:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}

/**
 * POST /api/companies/[id]/credentials/regenerate
 * Regenerate new demo admin credentials for a company
 * This creates new credentials and returns them
 */
export async function POST(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const session = await auth();
    if (!session?.user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const company = await prisma.company.findUnique({
      where: { id: params.id },
      select: { id: true, slug: true },
    });

    if (!company) {
      return NextResponse.json(
        { error: 'Company not found' },
        { status: 404 }
      );
    }

    // Generate new credentials
    const newCredentials = await generateDemoAdminCredentials(company.slug);

    // Update company with new credentials
    await prisma.company.update({
      where: { id: company.id },
      data: {
        demoAdminEmail: newCredentials.email,
        demoAdminPassword: newCredentials.encryptedPassword,
        demoAdminCreatedAt: new Date(),
      },
    });

    return NextResponse.json({
      success: true,
      credentials: {
        email: newCredentials.email,
        password: newCredentials.plainPassword,
        createdAt: new Date(),
      },
      message: 'Demo admin credentials regenerated successfully',
    });
  } catch (error) {
    console.error('Error regenerating credentials:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}
