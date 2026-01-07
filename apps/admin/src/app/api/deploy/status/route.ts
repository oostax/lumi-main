import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { VercelAPI } from '@/lib/vercel-api';
import { JobStatus } from '@/generated/client';
import { setJobStatus, setJobStep, appendDeploymentLog, nowIso, setJobVercelInfo } from '@/lib/deployment-jobs';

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
      if (job.status === 'RUNNING' && (job.vercelDeploymentId || job.vercelProjectId)) {
        const company = await prisma.company.findUnique({ where: { id: job.companyId } });

        if (company?.vercelToken) {
          const vercelApi = new VercelAPI(company.vercelToken, company.vercelTeamId || undefined);

          // 1) Если у нас ещё нет конкретного deploymentId (например, проект связан с Git
          //    и в момент оркестрации ещё не было ни одного продакшн-деплоя), пытаемся
          //    найти последний продакшн-деплой по projectId.
          let deploymentId: string | null = (job as any).vercelDeploymentId || null;
          let status: { state: string; url?: string; readyAt?: number } | null = null;

          if (!deploymentId && (job as any).vercelProjectId) {
            const deployments = await vercelApi.getDeployments((job as any).vercelProjectId, {
              limit: 1,
              target: 'production',
            });

            if (deployments.length === 0) {
              // Проект уже есть, но ещё ни одного продакшн-деплоя — просто логируем.
              const line = `[${nowIso()}] Vercel: no production deployments yet for project ${(job as any).vercelProjectId}`;
              await appendDeploymentLog(job.id, line);
              return NextResponse.json({ success: true, job });
            }

            const latest = deployments[0];
            deploymentId = latest.uid;
            status = {
              state: latest.state,
              url: latest.url,
              readyAt: latest.readyAt,
            };

            // Сохраняем найденный deploymentId, чтобы дальше опрашивать его напрямую.
            await setJobVercelInfo(job.id, {
              projectId: (job as any).vercelProjectId,
              deploymentId,
            });
          }

          if (!deploymentId) {
            // Ни projectId, ни deploymentId — опрашивать нечего.
            return NextResponse.json({ success: true, job });
          }

          // 2) Если статус ещё не получили через getDeployments, берём через checkDeploymentStatus
          if (!status) {
            const s = await vercelApi.checkDeploymentStatus(deploymentId);
            status = { state: s.state, url: s.url, readyAt: s.readyAt };
          }

          const line = `[${nowIso()}] Vercel deployment state: ${status.state}${
            status.url ? ` (url=https://${status.url})` : ''
          }`;
          await appendDeploymentLog(job.id, line);

          if (status.state === 'READY') {
            // Предпочитаем фактический URL последнего деплоя от Vercel.
            // Если Vercel вернул url — используем его, игнорируя старые значения в БД.
            // Это гарантирует, что мы всегда показываем реальный рабочий домен
            // (например, salon-test-delta.vercel.app), а не устаревший slug-based URL.
            const deploymentUrl = status.url
              ? status.url.startsWith('http')
                ? status.url
                : `https://${status.url}`
              : company.instanceUrl || company.vercelDeploymentUrl || undefined;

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
