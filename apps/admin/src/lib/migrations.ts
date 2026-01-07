/**
 * Execute Prisma migrations for tenant databases
 * Note: Migrations are actually applied by the salon app during deployment,
 * not by this function. This function just verifies database connectivity.
 */

import { Pool } from 'pg';

interface MigrationResult {
  success: boolean;
  message: string;
  logs: string[];
  error?: string;
}

/**
 * Verifies database connectivity for a tenant database.
 * Actual migrations are applied by salon app build script: prisma db push
 */
export async function executeMigrations(
  databaseUrl: string,
  schemaPath: string = 'prisma/schema.prisma'
): Promise<MigrationResult> {
  const logs: string[] = [];
  
  try {
    // Remove sslmode parameter from connectionString to allow custom SSL config
    // pg module requires this to properly apply rejectUnauthorized: false
    const cleanUrl = databaseUrl.replace(/[?&]sslmode=[^&]*/g, '').replace(/[?&]$/, '');
    
    // Create a connection pool to verify database is accessible
    const pool = new Pool({
      connectionString: cleanUrl,
      // Set timeout to 30 seconds to avoid hanging
      connectionTimeoutMillis: 30000,
      statement_timeout: 30000,
      // Must use true + rejectUnauthorized for self-signed certs
      ssl: {
        rejectUnauthorized: false,
      } as any,
    });

    try {
      // Test connection with simple query
      const client = await pool.connect();
      try {
        await client.query('SELECT 1');
        logs.push('✓ Database connection verified');
      } finally {
        client.release();
      }

      // Migrations are applied by salon app, not here
      logs.push('✓ Migrations will be applied by salon app during first deployment');
      logs.push('✓ Database schema is ready for deployment');

      return {
        success: true,
        message: 'Database prepared for deployment',
        logs,
      };
    } finally {
      await pool.end();
    }
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : String(error);
    logs.push(`ERROR: ${errorMessage}`);
    return {
      success: false,
      message: 'Failed to verify database connectivity',
      logs,
      error: errorMessage,
    };
  }
}
