import { NextRequest, NextResponse } from 'next/server';
import { validateSupabaseCredentials } from '@/lib/supabase-api';
import { VercelAPI } from '@/lib/vercel-api';
import { syncSalonRepo } from '@/lib/repo-sync';

export async function POST(req: NextRequest) {
  try {
    const { supabaseProjectUrl, supabaseDbPassword, vercelToken, vercelTeamId, sync }: any = await req.json();

    if (!supabaseProjectUrl || !supabaseDbPassword) {
      return NextResponse.json({ error: 'Supabase credentials required' }, { status: 400 });
    }

    if (!vercelToken) {
      return NextResponse.json({ error: 'Vercel token required' }, { status: 400 });
    }

    const supa = await validateSupabaseCredentials(supabaseProjectUrl, supabaseDbPassword);
    if (!supa.valid) return NextResponse.json({ ok: false, supabase: supa }, { status: 400 });

    const vercel = new VercelAPI(vercelToken, vercelTeamId);
    const user = await vercel.getUser();

    let syncResult = null as any;
    if (sync) {
      const repoSlug = process.env.SALON_REPO_SLUG;
      const branch = process.env.SALON_REPO_BRANCH || 'release';
      const localPath = process.env.SALON_LOCAL_PATH || '../salon';
      const token = process.env.GITHUB_TOKEN || '';
      if (!repoSlug || !token) {
        return NextResponse.json({
          ok: false,
          error: 'Missing repo slug or GITHUB_TOKEN on server to sync',
        }, { status: 400 });
      }
      syncResult = await syncSalonRepo({
        repoSlug,
        branch,
        localPath,
        token,
        gitUserName: process.env.GIT_USER_NAME,
        gitUserEmail: process.env.GIT_USER_EMAIL,
      });
    }

    return NextResponse.json({ ok: true, supabase: supa, vercelUser: user.user, sync: syncResult });
  } catch (e) {
    return NextResponse.json({ ok: false, error: e instanceof Error ? e.message : String(e) }, { status: 500 });
  }
}