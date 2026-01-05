import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { getOrganization } from '@/lib/supabase-management';

export async function GET(request: NextRequest) {
  try {
    const session = await auth();
    if (!session?.user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const accounts = await prisma.supabaseAccount.findMany({
      where: { isActive: true },
      select: {
        id: true,
        email: true,
        organizationId: true,
        projectsCount: true,
        maxProjects: true,
        isActive: true,
        createdAt: true,
      },
    });

    return NextResponse.json(accounts);
  } catch (error) {
    console.error('Error in GET /api/accounts/supabase:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const session = await auth();
    if (!session?.user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { token, organizationId, maxProjects } = await request.json();

    if (!token || !organizationId) {
      return NextResponse.json(
        { error: 'Token and organizationId are required' },
        { status: 400 }
      );
    }

    // Validate token and get organization
    const org = await getOrganization(token, organizationId);

    // Check if already exists
    const existing = await prisma.supabaseAccount.findUnique({
      where: { token },
    });

    if (existing) {
      return NextResponse.json(
        { error: 'This token is already registered' },
        { status: 409 }
      );
    }

    // Create new account
    const account = await prisma.supabaseAccount.create({
      data: {
        token,
        organizationId: org.id,
        email: org.owner_email || 'unknown',
        isActive: true,
        maxProjects: maxProjects || 3,
        projectsCount: 0,
      },
      select: {
        id: true,
        email: true,
        organizationId: true,
        projectsCount: true,
        maxProjects: true,
        isActive: true,
        createdAt: true,
      },
    });

    return NextResponse.json(account, { status: 201 });
  } catch (error) {
    console.error('Error in POST /api/accounts/supabase:', error);
    const message = error instanceof Error ? error.message : 'Internal server error';
    return NextResponse.json(
      { error: message },
      { status: 500 }
    );
  }
}

export async function DELETE(request: NextRequest) {
  try {
    const session = await auth();
    if (!session?.user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const searchParams = request.nextUrl.searchParams;
    const id = searchParams.get('id');

    if (!id) {
      return NextResponse.json(
        { error: 'Account ID is required' },
        { status: 400 }
      );
    }

    // Check if account has active deployments
    const mappings = await prisma.deploymentMapping.count({
      where: { supabaseAccountId: id },
    });

    if (mappings > 0) {
      return NextResponse.json(
        { error: 'Cannot delete account with active deployments' },
        { status: 409 }
      );
    }

    await prisma.supabaseAccount.delete({
      where: { id },
    });

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Error in DELETE /api/accounts/supabase:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}
