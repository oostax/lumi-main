import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { Client } from 'ssh2';

export async function POST(req: NextRequest) {
  try {
    const { companyId } = await req.json();
    if (!companyId) return NextResponse.json({ error: 'companyId required' }, { status: 400 });
    const company = await prisma.company.findUnique({ where: { id: companyId } });
    if (!company) return NextResponse.json({ error: 'company not found' }, { status: 404 });

    if (!company.vpsSshHost || !company.vpsSshUser || !company.vpsSshKey) {
      return NextResponse.json({ error: 'VPS credentials missing in company' }, { status: 400 });
    }

    // Mark migrating
    await prisma.company.update({ where: { id: companyId }, data: { deploymentStatus: 'MIGRATING' } });

    // Minimal remote script: create folder and write .env (you can extend later)
    const conn = new Client();
    const commands = [
      `mkdir -p ~/salon-${company.slug}`,
      `cat > ~/salon-${company.slug}/.env << 'EOF'\nDATABASE_URL=${company.databaseUrl || ''}\nNEXTAUTH_SECRET=${process.env.NEXTAUTH_SECRET || ''}\nCOMPANY_SLUG=${company.slug}\nEOF`,
    ].join(' && ');

    await new Promise<void>((resolve, reject) => {
      conn
        .on('ready', () => {
          conn.exec(commands, (err, stream) => {
            if (err) return reject(err);
            stream.on('close', (code) => {
              conn.end();
              code === 0 ? resolve() : reject(new Error(`ssh exit ${code}`));
            });
          });
        })
        .on('error', reject)
        .connect({ host: company.vpsSshHost, username: company.vpsSshUser, privateKey: company.vpsSshKey });
    });

    await prisma.company.update({ where: { id: companyId }, data: { deploymentStatus: 'DEPLOYED', instanceUrl: company.vpsServerUrl || company.instanceUrl } });

    return NextResponse.json({ ok: true });
  } catch (e) {
    return NextResponse.json({ ok: false, error: e instanceof Error ? e.message : String(e) }, { status: 500 });
  }
}