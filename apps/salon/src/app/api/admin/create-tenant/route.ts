import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';

export async function POST(request: NextRequest) {
  try {
    const { slug, name, industry } = await request.json();
    
    if (!slug || !name) {
      return NextResponse.json({ error: 'Missing slug or name' }, { status: 400 });
    }

    const schemaName = `tenant_${slug}`;
    
    console.log(`[CREATE_TENANT] Creating schema: ${schemaName}`);
    
    // Create schema
    await db.$executeRawUnsafe(`CREATE SCHEMA IF NOT EXISTS "${schemaName}"`);
    
    // Get all tables from public
    const tables = await db.$queryRaw<{ table_name: string }[]>`
      SELECT table_name 
      FROM information_schema.tables 
      WHERE table_schema = 'public' 
      AND table_type = 'BASE TABLE'
      AND table_name != '_prisma_migrations'
    `;
    
    console.log(`[CREATE_TENANT] Copying ${tables.length} tables...`);
    
    // Copy each table
    for (const { table_name } of tables) {
      await db.$executeRawUnsafe(
        `CREATE TABLE IF NOT EXISTS "${schemaName}"."${table_name}" (LIKE public."${table_name}" INCLUDING ALL)`
      );
    }
    
    // Insert demo site settings
    await db.$executeRawUnsafe(`
      INSERT INTO "${schemaName}"."SiteSettings" (id, data, "createdAt", "updatedAt")
      VALUES (
        'default',
        '{"projectName": "${name}", "headerTitle": "${name}", "subTitle": "Premium Services", "industry": "${industry || 'GENERAL'}", "companyType": "SALON", "baseTheme": "light"}'::jsonb,
        NOW(),
        NOW()
      ) ON CONFLICT (id) DO UPDATE SET data = EXCLUDED.data, "updatedAt" = NOW()
    `);
    
    console.log(`[CREATE_TENANT] ✅ Tenant ${slug} created successfully`);
    
    return NextResponse.json({
      success: true,
      message: `Tenant ${slug} created successfully`,
      url: `https://salon-demo-dun.vercel.app?tenant=${slug}`,
      schemaName
    });
  } catch (error) {
    console.error('[CREATE_TENANT] Error:', error);
    return NextResponse.json({
      error: 'Failed to create tenant',
      details: error instanceof Error ? error.message : 'Unknown error'
    }, { status: 500 });
  }
}
