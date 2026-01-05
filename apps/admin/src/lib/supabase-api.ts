// Utilities to provision per-tenant schema and user on Supabase using PostgreSQL over Session Pooler (IPv4)

export interface TenantDatabaseSetupResult {
  databaseName: string; // actually schema name
  connectionString: string; // DSN for tenant app (pointing to pooler)
  adminUser: string;
  adminPassword: string;
  error?: string;
}

function generatePassword(length: number = 20): string {
  const charset =
    "abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789!@#$%^&*";
  let out = "";
  for (let i = 0; i < length; i++) out += charset[Math.floor(Math.random() * charset.length)];
  return out;
}

export function projectRefFromUrl(supabaseUrl: string): string {
  const url = new URL(supabaseUrl);
  const host = url.hostname;

  // Case 1: Project URL like https://eahwbppfudkuirfnxutw.supabase.co
  if (host.endsWith(".supabase.co")) {
    return host.split(".")[0];
  }

  // Case 2: Dashboard URL like https://supabase.com/dashboard/project/eahwbppfudkuirfnxutw
  if (host === "supabase.com") {
    const parts = url.pathname.split("/").filter(Boolean);
    const projectIdx = parts.findIndex((p) => p === "project");
    if (projectIdx !== -1 && parts[projectIdx + 1]) {
      return parts[projectIdx + 1];
    }
  }

  throw new Error("Cannot extract Supabase project ref from URL. Please use Project URL from Supabase settings.");
}

function poolerHost(projectRef: string, customPoolerHost?: string): string {
  // If custom pooler host is provided, use it
  if (customPoolerHost) {
    return customPoolerHost;
  }

  // Supabase session pooler host pattern (IPv4) is currently
  //   aws-1-<region>.pooler.supabase.com
  // (see "Session pooler" connection string in project settings).
  // We should NOT use the project ref as a subdomain here — that leads to
  // hosts like <ref>.pooler.supabase.com which do not resolve (ENOTFOUND).

  const region = process.env.SUPABASE_REGION || "eu-central-1";

  return `aws-1-${region}.pooler.supabase.com`;
}

export async function setupTenantDatabase(
  supabaseUrl: string,
  supabaseDbPassword: string,
  companySlug: string,
  poolerHostOverride?: string
): Promise<TenantDatabaseSetupResult> {
  try {
    if (!supabaseUrl || !supabaseDbPassword || !companySlug) {
      return {
        databaseName: "",
        connectionString: "",
        adminUser: "",
        adminPassword: "",
        error: "Missing required parameters: supabaseUrl, supabaseDbPassword, or companySlug",
      };
    }

    const sanitized = companySlug.toLowerCase().replace(/[^a-z0-9_]/g, "_").slice(0, 30);
    const schemaName = `schema_${sanitized}`;

    const { Pool } = await import("pg");
    const ref = projectRefFromUrl(supabaseUrl);
    const host = poolerHost(ref, poolerHostOverride);
    // Как в Supabase Session pooler connection string:
    // user: postgres.<project-ref>, port: 5432, db: postgres
    const adminUser = `postgres.${ref}`;

    const pool = new Pool({
      host,
      port: 5432,
      database: "postgres",
      user: adminUser,
      password: supabaseDbPassword,
      ssl: { rejectUnauthorized: false },
    });

    try {
      const client = await pool.connect();
      try {
        await client.query("BEGIN");

        // создаём отдельную схему для арендатора
        await client.query(`CREATE SCHEMA IF NOT EXISTS ${schemaName}`);

        await client.query("COMMIT");
      } catch (e) {
        await client.query("ROLLBACK");
        throw e;
      } finally {
        client.release();
      }
    } finally {
      await pool.end();
    }

    // Используем того же пользователя postgres.<ref>, но фиксируем schema
    const connectionString = `postgresql://${adminUser}:${encodeURIComponent(
      supabaseDbPassword,
    )}@${host}:5432/postgres?schema=${schemaName}&sslmode=require&pgbouncer=true&connection_limit=1`;

    return {
      databaseName: schemaName,
      connectionString,
      adminUser,
      adminPassword: supabaseDbPassword,
    };
  } catch (e) {
    return {
      databaseName: "",
      connectionString: "",
      adminUser: "",
      adminPassword: "",
      error: e instanceof Error ? e.message : String(e),
    };
  }
}

export async function validateSupabaseCredentials(
  supabaseUrl: string,
  supabaseDbPassword: string,
  poolerHostOverride?: string,
  options?: { maxAttempts?: number; delayMs?: number }
): Promise<{ valid: boolean; error?: string }> {
  const maxAttempts = options?.maxAttempts ?? 20;
  const delayMs = options?.delayMs ?? 4000;

  const { Pool } = await import("pg");
  const ref = projectRefFromUrl(supabaseUrl);
  const host = poolerHost(ref, poolerHostOverride);

  let lastError: string | undefined;

  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    const pool = new Pool({
      host,
      port: 5432,
      database: "postgres",
      user: `postgres.${ref}`,
      password: supabaseDbPassword,
      ssl: { rejectUnauthorized: false },
    });

    try {
      const client = await pool.connect();
      await client.query("SELECT 1");
      client.release();
      await pool.end();
      return { valid: true };
    } catch (e) {
      await pool.end();
      const message = e instanceof Error ? e.message : String(e);
      lastError = message;

      // For freshly created projects Supavisor (pooler) can lag behind Postgres
      // provisioning. In this window the pooler returns errors like
      // "Tenant or user not found" even though the project is otherwise healthy.
      // In that case we retry for a while before giving up.
      const isTenantNotReady = /tenant/i.test(message) && /not found/i.test(message);

      if (!isTenantNotReady || attempt === maxAttempts) {
        return { valid: false, error: message };
      }

      // Wait before next attempt
      await new Promise((resolve) => setTimeout(resolve, delayMs));
    }
  }

  return {
    valid: false,
    error: lastError || "Unknown error while validating Supabase credentials",
  };
}
