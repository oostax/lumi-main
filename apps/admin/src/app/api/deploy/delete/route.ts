import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { VercelAPI } from '@/lib/vercel-api';
import { Pool } from 'pg';

export async function POST(req: NextRequest) {
  try {
    const { companyId, vercelToken, vercelTeamId } = await req.json();
    if (!companyId) return NextResponse.json({ error: 'companyId required' }, { status: 400 });
    const company = await prisma.company.findUnique({ where: { id: companyId } });
    if (!company) return NextResponse.json({ error: 'company not found' }, { status: 404 });

    // drop schema in supabase
    if (company.databaseUrl) {
      const url = new URL(company.databaseUrl);
      const host = url.hostname;
      const user = decodeURIComponent(url.username);
      const password = decodeURIComponent(url.password);
      const schema = url.searchParams.get('schema') || 'public';
      const pool = new Pool({ host, port: Number(url.port) || 5432, database: url.pathname.replace('/', ''), user, password, ssl: { rejectUnauthorized: false } });
      try {
        await pool.query(`DROP SCHEMA IF EXISTS ${schema} CASCADE`);
      } finally {
        await pool.end();
      }
    }

    // delete vercel project
    if (vercelToken && company.vercelProjectId) {
      const vercel = new VercelAPI(vercelToken, vercelTeamId || company.vercelTeamId || undefined);
      await vercel.deleteProject(company.vercelProjectId);
    }

    await prisma.company.update({ where: { id: companyId }, data: { deploymentStatus: 'PENDING', instanceUrl: null, vercelProjectId: null, vercelDeploymentUrl: null, tempAdminPassword: null } });

    return NextResponse.json({ ok: true });
  } catch (e) {
    return NextResponse.json({ ok: false, error: e instanceof Error ? e.message : String(e) }, { status: 500 });
  }
}