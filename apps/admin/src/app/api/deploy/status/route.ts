import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { VercelAPI } from '@/lib/vercel-api';
import { JobStatus } from '@/generated/client';
import { setJobStatus, setJobStep, appendDeploymentLog, nowIso } from '@/lib/deployment-jobs';

export async function GET(request: NextRequest) {
  try {
    const url = new URL(request.url);
    const deploymentId = url.searchParams.get('deploymentId');
    const companyId = url.searchParams.get('companyId');

    if (!deploymentId && !companyId) {
      return NextResponse.json(
        { success: false, error: 'deploymentId or companyId is required' },
        { status: 400 }
      );
    }

    let job = null;

    if (deploymentId) {
      job = await prisma.deploymentJob.findUnique({ where: { id: deploymentId } });
    } else if (companyId) {
      job = await prisma.deploymentJob.findFirst({
        where: { companyId },
        orderBy: { createdAt: 'desc' },
      });
    }

    if (!job) {
      return NextResponse.json(
        { success: false, error: 'Deployment job not found' },
        { status: 404 }
      );
    }

    // --- Vercel polling & finalization ---
    try {
      // Используем строковый статус из БД, чтобы не завязываться
      // на конкретную реализацию enum JobStatus в сгенерированном клиенте.
      if (job.status === 'RUNNING' && job.vercelDeploymentId) {
        const company = await prisma.company.findUnique({ where: { id: job.companyId } });

        if (company?.vercelToken) {
          const vercelApi = new VercelAPI(company.vercelToken, company.vercelTeamId || undefined);
          const status = await vercelApi.checkDeploymentStatus(job.vercelDeploymentId);

          const line = `[${nowIso()}] Vercel deployment state: ${status.state}${
            status.url ? ` (url=https://${status.url})` : ''
          }`;
          await appendDeploymentLog(job.id, line);

          if (status.state === 'READY') {
            const deploymentUrl = status.url ? `https://${status.url}` : company.vercelDeploymentUrl;

            await prisma.company.update({
              where: { id: company.id },
              data: {
                deploymentStatus: 'DEPLOYED',
                instanceUrl: deploymentUrl,
                vercelDeploymentUrl: deploymentUrl,
                lastDeployedAt: new Date(),
              },
            });

            await setJobStep(job.id, 'vercel', 'done');
            await setJobStatus(job.id, JobStatus.SUCCESS);

            // Обновим job объект, чтобы фронт сразу увидел SUCCESS
            job = await prisma.deploymentJob.findUnique({ where: { id: job.id } });
          } else if (status.state === 'ERROR' || status.state === 'CANCELED') {
            const message = `Vercel deployment finished with state ${status.state}`;

            await prisma.company.update({
              where: { id: company.id },
              data: { deploymentStatus: 'FAILED' },
            });

            await setJobStep(job.id, 'vercel', 'error', message);
            await setJobStatus(job.id, JobStatus.FAILED);

            job = await prisma.deploymentJob.findUnique({ where: { id: job.id } });
          }
        }
      }
    } catch (e) {
      console.error('Error while polling Vercel deployment status:', e);
      // Ошибки опроса Vercel не должны ломать ручку статуса
    }

    return NextResponse.json({ success: true, job });
  } catch (error) {
    console.error('Error in GET /api/deploy/status:', error);
    return NextResponse.json(
      {
        success: false,
        error: 'Internal server error',
        details: error instanceof Error ? error.message : String(error),
      },
      { status: 500 }
    );
  }
}
