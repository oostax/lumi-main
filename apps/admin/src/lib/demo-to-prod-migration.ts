/**
 * Demo to Prod migration service
 * Exports data from demo DB and imports to prod VPS DB
 */

import { PrismaClient, Company } from '@/generated/client';
import { deployToVPS, VPSConfig } from './vps-deployment';
import { exec } from 'child_process';
import { promisify } from 'util';
import * as fs from 'fs/promises';
import * as path from 'path';

const execAsync = promisify(exec);
const prisma = new PrismaClient();

export interface MigrationOptions {
  vpsConfig: VPSConfig;
  includeDemoData?: boolean; // Перенести demo данные или начать с чистого листа
  backupDemo?: boolean; // Сохранить backup demo перед удалением
}

/**
 * Main migration function: Demo → Prod
 */
export async function migrateDemoToProd(
  companyId: string,
  options: MigrationOptions
): Promise<Company> {
  const company = await prisma.company.findUnique({
    where: { id: companyId },
  });

  if (!company) {
    throw new Error('Company not found');
  }

  if (company.deploymentStage === 'PROD_ACTIVE') {
    throw new Error('Company is already on production');
  }

  if (company.deploymentStage !== 'DEMO_ACTIVE' && company.deploymentStage !== 'DEMO_EXPIRED') {
    throw new Error(`Cannot migrate from stage: ${company.deploymentStage}`);
  }

  console.log(`🔄 Starting migration: ${company.slug} (demo → prod)`);

  try {
    // 1. Export demo data
    let demoDataPath: string | null = null;
    if (options.includeDemoData) {
      demoDataPath = await exportDemoData(company.slug);
      console.log(`✅ Demo data exported: ${demoDataPath}`);
    }

    // 2. Deploy to VPS (creates DB, deploys app)
    await deployToVPS(companyId, options.vpsConfig);
    console.log(`✅ VPS deployment complete`);

    // 3. Import demo data to prod DB
    if (demoDataPath) {
      const updatedCompany = await prisma.company.findUniqueOrThrow({
        where: { id: companyId },
      });
      await importDataToProd(updatedCompany, demoDataPath);
      console.log(`✅ Data imported to prod DB`);

      // Cleanup temp file
      await fs.unlink(demoDataPath);
    }

    // 4. Backup demo if requested
    if (options.backupDemo) {
      await backupDemoData(company.slug);
      console.log(`✅ Demo backup created`);
    }

    // 5. Mark demo as migrated (don't delete immediately)
    // Admin can manually delete demo after verifying prod works

    const finalCompany = await prisma.company.findUniqueOrThrow({
      where: { id: companyId },
    });

    console.log(`🎉 Migration complete: ${finalCompany.instanceUrl}`);
    return finalCompany;
  } catch (error) {
    console.error('❌ Migration failed:', error);
    throw error;
  }
}

/**
 * Export demo data to SQL dump
 */
async function exportDemoData(tenantSlug: string): Promise<string> {
  const demoDbUrl = process.env.DEMO_DATABASE_URL;
  if (!demoDbUrl) {
    throw new Error('DEMO_DATABASE_URL not configured');
  }

  // Parse database URL
  const url = new URL(demoDbUrl);
  const [dbName, query] = url.pathname.slice(1).split('?');

  // Create temp directory
  const tmpDir = '/tmp/lumi-migrations';
  await fs.mkdir(tmpDir, { recursive: true });

  const dumpPath = path.join(tmpDir, `${tenantSlug}_${Date.now()}.sql`);

  // For shared DB with RLS, export only this tenant's data
  // pg_dump with WHERE clause for tenant_id
  const pgDumpCmd = `
    PGPASSWORD="${url.password}" pg_dump \\
      -h ${url.hostname} \\
      -p ${url.port || 5432} \\
      -U ${url.username} \\
      -d ${dbName} \\
      --data-only \\
      --inserts \\
      -f ${dumpPath} \\
      -t "public.*" \\
      --where="tenant_id='${tenantSlug}'"
  `.replace(/\s+/g, ' ').trim();

  // For schema-per-tenant, export entire schema
  const schemaName = `tenant_${tenantSlug}`;
  const pgDumpSchemaCmd = `
    PGPASSWORD="${url.password}" pg_dump \\
      -h ${url.hostname} \\
      -p ${url.port || 5432} \\
      -U ${url.username} \\
      -d ${dbName} \\
      -n ${schemaName} \\
      -f ${dumpPath}
  `.replace(/\s+/g, ' ').trim();

  // Use appropriate command based on strategy
  // For now, assume shared DB with RLS
  try {
    await execAsync(pgDumpCmd);
  } catch (error) {
    console.error('pg_dump failed, trying alternative method...');
    // Fallback: use Prisma to export data
    await exportDataViaPrisma(tenantSlug, dumpPath);
  }

  return dumpPath;
}

/**
 * Export data via Prisma (fallback method)
 */
async function exportDataViaPrisma(
  tenantSlug: string,
  outputPath: string
): Promise<void> {
  // Connect to demo DB
  const demoPrisma = new PrismaClient({
    datasources: {
      db: {
        url: process.env.DEMO_DATABASE_URL,
      },
    },
  });

  try {
    // Export all tables
    // This is simplified - you'll need to export all your models
    const users = await demoPrisma.$queryRaw`
      SELECT * FROM "User" WHERE tenant_id = ${tenantSlug}
    `;

    const appointments = await demoPrisma.$queryRaw`
      SELECT * FROM "Appointment" WHERE tenant_id = ${tenantSlug}
    `;

    // Convert to SQL INSERT statements
    const sqlStatements = [
      '-- Demo data export',
      `-- Tenant: ${tenantSlug}`,
      '-- Exported at: ' + new Date().toISOString(),
      '',
      generateInsertStatements('User', users as any[]),
      generateInsertStatements('Appointment', appointments as any[]),
      // Add more tables...
    ];

    await fs.writeFile(outputPath, sqlStatements.join('\n'));
  } finally {
    await demoPrisma.$disconnect();
  }
}

/**
 * Generate SQL INSERT statements from data
 */
function generateInsertStatements(tableName: string, rows: any[]): string {
  if (rows.length === 0) return '';

  const statements: string[] = [];

  for (const row of rows) {
    const columns = Object.keys(row).filter(k => row[k] !== undefined);
    const values = columns.map(col => {
      const val = row[col];
      if (val === null) return 'NULL';
      if (typeof val === 'string') return `'${val.replace(/'/g, "''")}'`;
      if (val instanceof Date) return `'${val.toISOString()}'`;
      if (typeof val === 'boolean') return val ? 'TRUE' : 'FALSE';
      return val;
    });

    statements.push(
      `INSERT INTO "${tableName}" (${columns.map(c => `"${c}"`).join(', ')}) VALUES (${values.join(', ')});`
    );
  }

  return statements.join('\n');
}

/**
 * Import data to prod DB via SSH
 */
async function importDataToProd(
  company: Company,
  dumpPath: string
): Promise<void> {
  if (!company.vpsSshHost || !company.databaseUrl) {
    throw new Error('VPS or database configuration missing');
  }

  // Read dump file
  const dumpContent = await fs.readFile(dumpPath, 'utf-8');

  // Parse prod database URL
  const dbUrl = new URL(company.databaseUrl);
  const dbName = dbUrl.pathname.slice(1);

  // Execute via SSH
  const sshCmd = `
    ssh ${company.vpsSshUser || 'root'}@${company.vpsSshHost} \\
      "PGPASSWORD='${dbUrl.password}' psql \\
        -h localhost \\
        -U ${dbUrl.username} \\
        -d ${dbName} \\
        -c '${dumpContent.replace(/'/g, "''")}'
      "
  `.replace(/\s+/g, ' ').trim();

  try {
    await execAsync(sshCmd);
  } catch (error) {
    console.error('SSH import failed, trying alternative...');
    // Alternative: copy file to VPS and import there
    await importViaSCP(company, dumpPath);
  }
}

/**
 * Import via SCP (copy file then import)
 */
async function importViaSCP(company: Company, dumpPath: string): Promise<void> {
  const remotePath = `/tmp/${path.basename(dumpPath)}`;
  const sshHost = `${company.vpsSshUser || 'root'}@${company.vpsSshHost}`;

  // Copy file
  await execAsync(`scp ${dumpPath} ${sshHost}:${remotePath}`);

  // Import
  const dbUrl = new URL(company.databaseUrl!);
  const dbName = dbUrl.pathname.slice(1);

  await execAsync(`
    ssh ${sshHost} \\
      "PGPASSWORD='${dbUrl.password}' psql \\
        -h localhost \\
        -U ${dbUrl.username} \\
        -d ${dbName} \\
        -f ${remotePath} && rm ${remotePath}"
  `);
}

/**
 * Backup demo data
 */
async function backupDemoData(tenantSlug: string): Promise<void> {
  const backupDir = '/var/backups/lumi-demos';
  await fs.mkdir(backupDir, { recursive: true });

  const backupPath = path.join(
    backupDir,
    `${tenantSlug}_${Date.now()}.sql.gz`
  );

  const dumpPath = await exportDemoData(tenantSlug);

  // Compress backup
  await execAsync(`gzip -c ${dumpPath} > ${backupPath}`);

  // Cleanup temp dump
  await fs.unlink(dumpPath);

  console.log(`✅ Backup saved: ${backupPath}`);
}

/**
 * Delete demo data (after successful migration and verification)
 */
export async function deleteDemoData(companyId: string): Promise<void> {
  const company = await prisma.company.findUnique({
    where: { id: companyId },
  });

  if (!company) {
    throw new Error('Company not found');
  }

  if (company.deploymentStage !== 'PROD_ACTIVE') {
    throw new Error('Can only delete demo after successful prod deployment');
  }

  // Delete from shared demo DB
  const demoPrisma = new PrismaClient({
    datasources: {
      db: {
        url: process.env.DEMO_DATABASE_URL,
      },
    },
  });

  try {
    // Delete all data for this tenant
    // This is simplified - delete from all tables
    await demoPrisma.$executeRaw`
      DELETE FROM "User" WHERE tenant_id = ${company.slug}
    `;

    await demoPrisma.$executeRaw`
      DELETE FROM "Appointment" WHERE tenant_id = ${company.slug}
    `;

    // Add more tables...

    console.log(`🗑️ Demo data deleted for ${company.slug}`);
  } finally {
    await demoPrisma.$disconnect();
  }
}

/**
 * Rollback: Prod → Demo (if prod deployment failed)
 */
export async function rollbackToProd(companyId: string): Promise<void> {
  const company = await prisma.company.findUnique({
    where: { id: companyId },
  });

  if (!company) {
    throw new Error('Company not found');
  }

  // Revert to demo state
  await prisma.company.update({
    where: { id: companyId },
    data: {
      deploymentStage: 'DEMO_ACTIVE',
      deploymentStatus: 'DEPLOYED',
      hostingType: 'VERCEL_DEMO',
      // Keep prod fields for debugging
    },
  });

  console.log(`↩️ Rolled back to demo: ${company.slug}`);
}
