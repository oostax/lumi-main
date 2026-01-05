import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { VercelAPI } from '@/lib/vercel-api';
import { Pool } from 'pg';
import { projectRefFromUrl } from '@/lib/supabase-api';
import { deleteSupabaseProject } from '@/lib/supabase-management';
import { decrementVercelProjectCount, decrementSupabaseProjectCount } from '@/lib/accounts';

export async function POST(req: NextRequest) {
  try {
    const { companyId, vercelToken, vercelTeamId } = await req.json();
    if (!companyId) {
      return NextResponse.json({ error: 'companyId required' }, { status: 400 });
    }

    const company = await prisma.company.findUnique({ where: { id: companyId } });
    if (!company) {
      return NextResponse.json({ error: 'company not found' }, { status: 404 });
    }

    const vercelTokenToUse = vercelToken || company.vercelToken || undefined;
    const vercelTeamIdToUse = vercelTeamId || company.vercelTeamId || undefined;

    // Заранее подгружаем mapping, чтобы знать, с какими аккаунтами связана компания
    const mapping = await prisma.deploymentMapping.findUnique({
      where: { companyId },
      include: { vercelAccount: true, supabaseAccount: true },
    });

    // 1) Drop tenant schema in Supabase (если использовали отдельную схему)
    if (company.databaseUrl) {
      const url = new URL(company.databaseUrl);
      const host = url.hostname;
      const user = decodeURIComponent(url.username);
      const password = decodeURIComponent(url.password);
      const schema = url.searchParams.get('schema') || 'public';
      const pool = new Pool({
        host,
        port: Number(url.port) || 5432,
        database: url.pathname.replace('/', ''),
        user,
        password,
        ssl: { rejectUnauthorized: false },
      });
      try {
        await pool.query(`DROP SCHEMA IF EXISTS ${schema} CASCADE`);
      } finally {
        await pool.end();
      }
    }

    // 2) Удаляем сам Supabase-проект (для авто-аккаунтов)
    if (company.supabaseProjectUrl && mapping?.supabaseAccount?.token) {
      try {
        const ref = projectRefFromUrl(company.supabaseProjectUrl);
        await deleteSupabaseProject({
          token: mapping.supabaseAccount.token,
          ref,
        });
        if (mapping.supabaseAccountId) {
          await decrementSupabaseProjectCount(mapping.supabaseAccountId);
        }
      } catch (err) {
        const message = err instanceof Error ? err.message : String(err);
        return NextResponse.json(
          { error: `Failed to delete Supabase project: ${message}` },
          { status: 500 }
        );
      }
    }

    // 3) Удаляем проект на Vercel
    if (company.vercelProjectId) {
      if (!vercelTokenToUse) {
        return NextResponse.json(
          {
            error:
              'Vercel token is required to delete project. Укажите token в форме или сохраните его в компании.',
          },
          { status: 400 }
        );
      }
      const vercel = new VercelAPI(vercelTokenToUse, vercelTeamIdToUse);
      await vercel.deleteProject(company.vercelProjectId);
      if (mapping?.vercelAccountId) {
        await decrementVercelProjectCount(mapping.vercelAccountId);
      }
    }

    // 4) Удаляем mapping между компанией и аккаунтами
    if (mapping) {
      await prisma.deploymentMapping.delete({ where: { companyId } });
    }

    // 5) Сбрасываем поля деплоя у компании
    await prisma.company.update({
      where: { id: companyId },
      data: {
        deploymentStatus: 'PENDING',
        instanceUrl: null,
        vercelProjectId: null,
        vercelDeploymentUrl: null,
        vercelDeploymentId: null,
        tempAdminPassword: null,
        lastDeployedAt: null,
        databaseUrl: null,
        supabaseProjectUrl: null,
        supabaseDbPassword: null,
      },
    });

    return NextResponse.json({ ok: true });
  } catch (e) {
    return NextResponse.json(
      { ok: false, error: e instanceof Error ? e.message : String(e) },
      { status: 500 }
    );
  }
}
