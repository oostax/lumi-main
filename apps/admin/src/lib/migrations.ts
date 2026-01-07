/**
 * Execute Prisma migrations for tenant databases
 */

import { spawn } from 'child_process';
import path from 'path';

interface MigrationResult {
  success: boolean;
  message: string;
  logs: string[];
  error?: string;
}

/**
 * Executes Prisma migrations for a tenant database
 * This runs in a separate process to avoid conflicts with the main app's Prisma client
 */
export async function executeMigrations(
  databaseUrl: string,
  schemaPath: string = 'prisma/schema.prisma'
): Promise<MigrationResult> {
  const logs: string[] = [];
  
  return new Promise((resolve) => {
    // Set environment variable for the migration process
    const env = {
      ...process.env,
      DATABASE_URL: databaseUrl,
    };

    // Run prisma migrate deploy using local node_modules to avoid npm registry issues
    const prismaBinary = path.join(process.cwd(), 'node_modules', '.bin', 'prisma');
    const migrationProcess = spawn('node', [prismaBinary, 'migrate', 'deploy', '--schema', schemaPath], {
      env,
      cwd: process.cwd(),
    });

    migrationProcess.stdout.on('data', (data) => {
      const line = data.toString().trim();
      if (line) {
        logs.push(line);
        console.log(`[Migration] ${line}`);
      }
    });

    migrationProcess.stderr.on('data', (data) => {
      const line = data.toString().trim();
      if (line) {
        logs.push(`ERROR: ${line}`);
        console.error(`[Migration Error] ${line}`);
      }
    });

    migrationProcess.on('close', (code) => {
      if (code === 0) {
        resolve({
          success: true,
          message: 'Migrations applied successfully',
          logs,
        });
      } else {
        resolve({
          success: false,
          message: `Migrations failed with exit code ${code}`,
          logs,
          error: `Process exited with code ${code}`,
        });
      }
    });

    migrationProcess.on('error', (error) => {
      logs.push(`ERROR: ${error.message}`);
      resolve({
        success: false,
        message: 'Failed to execute migrations',
        logs,
        error: error.message,
      });
    });
  });
}

/**
 * Generate Prisma client for a tenant database
 * This is useful to ensure the client is up-to-date with the schema
 */
export async function generatePrismaClient(
  schemaPath: string = 'prisma/schema.prisma'
): Promise<MigrationResult> {
  const logs: string[] = [];

  return new Promise((resolve) => {
    const prismaBinary = path.join(process.cwd(), 'node_modules', '.bin', 'prisma');
    const generateProcess = spawn('node', [prismaBinary, 'generate', '--schema', schemaPath], {
      env: process.env,
      cwd: process.cwd(),
    });

    generateProcess.stdout.on('data', (data) => {
      const line = data.toString().trim();
      if (line) {
        logs.push(line);
        console.log(`[Generate] ${line}`);
      }
    });

    generateProcess.stderr.on('data', (data) => {
      const line = data.toString().trim();
      if (line) {
        logs.push(`ERROR: ${line}`);
      }
    });

    generateProcess.on('close', (code) => {
      if (code === 0) {
        resolve({
          success: true,
          message: 'Prisma client generated successfully',
          logs,
        });
      } else {
        resolve({
          success: false,
          message: `Generation failed with exit code ${code}`,
          logs,
          error: `Process exited with code ${code}`,
        });
      }
    });

    generateProcess.on('error', (error) => {
      resolve({
        success: false,
        message: 'Failed to generate Prisma client',
        logs,
        error: error.message,
      });
    });
  });
}
