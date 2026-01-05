/**
 * Supabase Management API integration
 * Reference: https://supabase.com/docs/reference/api/introduction
 */

export interface SupabaseProject {
  id: string;
  ref: string;
  name: string;
  status: string;
  organization_id: string;
  db_pass?: string;
}

export interface SupabaseOrganization {
  id: string;
  slug: string;
  name: string;
  owner_email?: string;
}

/**
 * Create a new Supabase project via Management API
 */
export async function createSupabaseProject(params: {
  token: string;
  organizationId: string;
  name: string;
  region?: string;
  dbPassword?: string;
}): Promise<{
  ref: string;
  projectUrl: string;
  dbPassword: string;
}> {
  const dbPass = params.dbPassword || generateStrongPassword(32);
  const region = params.region || 'eu-central-1';

  const response = await fetch('https://api.supabase.com/v1/projects', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${params.token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      name: params.name,
      organization_id: params.organizationId,
      db_pass: dbPass,
      region,
      plan: 'free',
    }),
  });

  if (!response.ok) {
    const error = await response.json().catch(() => ({}));
    throw new Error(
      `Failed to create Supabase project: ${response.status} ${JSON.stringify(error)}`
    );
  }

  const data = (await response.json()) as SupabaseProject;

  return {
    ref: data.ref,
    projectUrl: `https://${data.ref}.supabase.co`,
    dbPassword: dbPass,
  };
}

/**
 * Wait for a Supabase project to be ready
 */
export async function waitForProjectReady(
  token: string,
  ref: string,
  maxAttempts: number = 30,
  delayMs: number = 2000
): Promise<void> {
  let attempts = 0;

  while (attempts < maxAttempts) {
    const response = await fetch(`https://api.supabase.com/v1/projects/${ref}`, {
      headers: {
        Authorization: `Bearer ${token}`,
      },
    });

    if (response.ok) {
      const project = (await response.json()) as SupabaseProject;
      if (project.status === 'ACTIVE') {
        return;
      }
    }

    attempts++;
    if (attempts < maxAttempts) {
      await new Promise((resolve) => setTimeout(resolve, delayMs));
    }
  }

  throw new Error(
    `Supabase project ${ref} did not become ready after ${maxAttempts} attempts`
  );
}

/**
 * List organizations for a user
 */
export async function listOrganizations(
  token: string
): Promise<SupabaseOrganization[]> {
  const response = await fetch('https://api.supabase.com/v1/organizations', {
    headers: {
      Authorization: `Bearer ${token}`,
    },
  });

  if (!response.ok) {
    throw new Error(`Failed to list organizations: ${response.status}`);
  }

  const data = (await response.json()) as any;

  // New Management API returns an array of organizations, older examples used { organizations: [...] }
  if (Array.isArray(data)) {
    return data as SupabaseOrganization[];
  }
  if (data && Array.isArray(data.organizations)) {
    return data.organizations as SupabaseOrganization[];
  }

  return [];
}

/**
 * Validate token and get organization by ID or slug
 */
export async function getOrganization(
  token: string,
  idOrSlug: string
): Promise<SupabaseOrganization> {
  const orgs = await listOrganizations(token);
  const org = orgs.find((o) => o.id === idOrSlug || o.slug === idOrSlug);

  if (!org) {
    throw new Error(
      `Organization "${idOrSlug}" not found. Available: ${orgs
        .map((o) => o.slug)
        .join(', ')}`
    );
  }

  return org;
}

/**
 * Generate strong random password
 */
function generateStrongPassword(length: number = 32): string {
  const charset =
    'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789!@#$%^&*';
  let password = '';
  for (let i = 0; i < length; i++) {
    password += charset.charAt(Math.floor(Math.random() * charset.length));
  }
  return password;
}
