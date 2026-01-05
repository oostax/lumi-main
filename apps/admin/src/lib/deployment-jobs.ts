import { prisma } from '@/lib/prisma';
import { JobStatus } from '@/generated/client';

export type DeploymentStepId =
  | 'accounts'
  | 'supabase-create'
  | 'supabase-wait'
  | 'db-setup'
  | 'vercel'
  | 'email';

export type DeploymentStepStatus = 'pending' | 'running' | 'done' | 'error';

export interface DeploymentStepState {
  id: DeploymentStepId;
  label: string;
  status: DeploymentStepStatus;
  startedAt?: string;
  finishedAt?: string;
  error?: string;
}

export const DEPLOYMENT_STEPS: DeploymentStepState[] = [
  { id: 'accounts', label: 'Выбор аккаунтов Vercel и Supabase', status: 'pending' },
  { id: 'supabase-create', label: 'Создание проекта Supabase', status: 'pending' },
  { id: 'supabase-wait', label: 'Ожидание готовности Supabase', status: 'pending' },
  { id: 'db-setup', label: 'Настройка схемы и подключения', status: 'pending' },
  { id: 'vercel', label: 'Деплой на Vercel', status: 'pending' },
  { id: 'email', label: 'Welcome-письмо администратору', status: 'pending' },
];

export function nowIso() {
  return new Date().toISOString();
}

/**
 * Удобный хелпер для логирования шага деплоя.
 *
 * 1) Добавляет сообщение в локальный массив logs (для ответа API)
 * 2) Асинхронно пишет его в DeploymentJob.logs (для realtime UI)
 */
export function pushDeploymentLog(
  logs: string[],
  message: string,
  jobId?: string
) {
  const line = `[${nowIso()}] ${message}`;
  logs.push(line);
  if (jobId) {
    // fire-and-forget, чтобы не блокировать основной поток
    void appendDeploymentLog(jobId, line);
  }
}

export async function createDeploymentJob(companyId: string) {
  const job = await prisma.deploymentJob.create({
    data: {
      companyId,
      status: JobStatus.PENDING,
      currentStep: 'accounts',
      // Prisma Json поле — приводим тип вручную
      steps: DEPLOYMENT_STEPS as unknown as any,
      logs: [] as unknown as any,
    },
  });

  return job;
}

export async function appendDeploymentLog(jobId: string, message: string) {
  try {
    const job = await prisma.deploymentJob.findUnique({ where: { id: jobId } });
    const existingLogs = (job?.logs as string[] | null) ?? [];
    const nextLogs = [...existingLogs, message];

    await prisma.deploymentJob.update({
      where: { id: jobId },
      data: { logs: nextLogs },
    });
  } catch (e) {
    // Логирование прогресса не должно ломать основной процесс деплоя
    console.error('Failed to appendDeploymentLog', e);
  }
}

export async function setJobStatus(jobId: string, status: JobStatus) {
  await prisma.deploymentJob.update({
    where: { id: jobId },
    data: { status },
  });
}

export async function setJobVercelInfo(
  jobId: string,
  params: { projectId?: string | null; deploymentId?: string | null }
) {
  const { projectId, deploymentId } = params;
  try {
    await prisma.deploymentJob.update({
      where: { id: jobId },
      data: {
        vercelProjectId: projectId ?? null,
        vercelDeploymentId: deploymentId ?? null,
      },
    });
  } catch (e) {
    console.error('Failed to set Vercel info on DeploymentJob', e);
  }
}

export async function setJobStep(
  jobId: string,
  stepId: DeploymentStepId,
  status: DeploymentStepStatus,
  error?: string
) {
  try {
    const job = await prisma.deploymentJob.findUnique({ where: { id: jobId } });
    const steps = (job?.steps as unknown as DeploymentStepState[] | null) ?? DEPLOYMENT_STEPS;

    const now = nowIso();

    const nextSteps = steps.map((step) => {
      if (step.id !== stepId) return step;

      const update: DeploymentStepState = {
        ...step,
        status,
      };

      if (status === 'running' && !step.startedAt) {
        update.startedAt = now;
      }
      if (status === 'done' || status === 'error') {
        update.finishedAt = now;
      }
      if (error) {
        update.error = error;
      }

      return update;
    });

    await prisma.deploymentJob.update({
      where: { id: jobId },
      data: {
        currentStep: stepId,
        steps: nextSteps as unknown as any,
      },
    });
  } catch (e) {
    console.error('Failed to update deployment job step', e);
  }
}
