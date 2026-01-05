import { prisma } from './prisma';
import { VercelAPI } from './vercel-api';

export async function getAvailableVercelAccount() {
  const accounts = await prisma.vercelAccount.findMany({
    where: { isActive: true },
  });

  for (const account of accounts) {
    if (account.projectsCount < account.maxProjects) {
      return account;
    }
  }
  return null;
}

export async function getAvailableSupabaseAccount() {
  const accounts = await prisma.supabaseAccount.findMany({
    where: { isActive: true },
  });

  for (const account of accounts) {
    if (account.projectsCount < account.maxProjects) {
      return account;
    }
  }
  return null;
}

export async function incrementVercelProjectCount(accountId: string) {
  return prisma.vercelAccount.update({
    where: { id: accountId },
    data: { projectsCount: { increment: 1 } },
  });
}

export async function incrementSupabaseProjectCount(accountId: string) {
  return prisma.supabaseAccount.update({
    where: { id: accountId },
    data: { projectsCount: { increment: 1 } },
  });
}

export async function decrementVercelProjectCount(accountId: string) {
  return prisma.vercelAccount.update({
    where: { id: accountId },
    data: { projectsCount: { decrement: 1 } },
  });
}

export async function decrementSupabaseProjectCount(accountId: string) {
  return prisma.supabaseAccount.update({
    where: { id: accountId },
    data: { projectsCount: { decrement: 1 } },
  });
}

export async function validateVercelToken(token: string, teamId?: string) {
  try {
    const vercelAPI = new VercelAPI(token, teamId);
    const { user } = await vercelAPI.getUser();
    return {
      valid: true,
      email: user.email || user.id,
    };
  } catch (error) {
    return {
      valid: false,
      error: error instanceof Error ? error.message : String(error),
    };
  }
}

export async function validateSupabaseToken(token: string, organizationId: string) {
  try {
    const response = await fetch('https://api.supabase.com/v1/organizations', {
      headers: { Authorization: `Bearer ${token}` },
    });

    if (!response.ok) {
      throw new Error(`Supabase API returned ${response.status}`);
    }

    const data = await response.json();
    const orgs = data.organizations || [];
    const org = orgs.find((o: any) => o.id === organizationId);

    if (!org) {
      throw new Error(`Organization ${organizationId} not found`);
    }

    return { valid: true, email: org.owner_email };
  } catch (error) {
    return {
      valid: false,
      error: error instanceof Error ? error.message : String(error),
    };
  }
}

export async function createDeploymentMapping(
  companyId: string,
  vercelAccountId: string,
  supabaseAccountId: string
) {
  return prisma.deploymentMapping.upsert({
    where: { companyId },
    update: { vercelAccountId, supabaseAccountId },
    create: { companyId, vercelAccountId, supabaseAccountId },
  });
}

export async function getDeploymentMapping(companyId: string) {
  return prisma.deploymentMapping.findUnique({
    where: { companyId },
    include: { vercelAccount: true, supabaseAccount: true },
  });
}
