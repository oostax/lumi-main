import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { VercelAPI } from '@/lib/vercel-api';

export async function GET(request: NextRequest) {
  try {
    const session = await auth();
    if (!session?.user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const accounts = await prisma.vercelAccount.findMany({
      where: { isActive: true },
      select: {
        id: true,
        email: true,
        teamId: true,
        projectsCount: true,
        maxProjects: true,
        isActive: true,
        createdAt: true,
      },
    });

    return NextResponse.json(accounts);
  } catch (error) {
    console.error('Error in GET /api/accounts/vercel:', error);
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

    const { token, teamId, maxProjects } = await request.json();

    if (!token) {
      return NextResponse.json(
        { error: 'Vercel token is required' },
        { status: 400 }
      );
    }

    // Validate token
    const vercelAPI = new VercelAPI(token, teamId);
    const { user } = await vercelAPI.getUser();

    // Check if already exists
    const existing = await prisma.vercelAccount.findUnique({
      where: { token },
    });

    if (existing) {
      return NextResponse.json(
        { error: 'This token is already registered' },
        { status: 409 }
      );
    }

    // Create new account
    const account = await prisma.vercelAccount.create({
      data: {
        token,
        teamId: teamId || null,
        email: user.email || user.id,
        isActive: true,
        maxProjects: maxProjects || 3,
        projectsCount: 0,
      },
      select: {
        id: true,
        email: true,
        teamId: true,
        projectsCount: true,
        maxProjects: true,
        isActive: true,
        createdAt: true,
      },
    });

    return NextResponse.json(account, { status: 201 });
  } catch (error) {
    console.error('Error in POST /api/accounts/vercel:', error);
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
      where: { vercelAccountId: id },
    });

    if (mappings > 0) {
      return NextResponse.json(
        { error: 'Cannot delete account with active deployments' },
        { status: 409 }
      );
    }

    await prisma.vercelAccount.delete({
      where: { id },
    });

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Error in DELETE /api/accounts/vercel:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}
