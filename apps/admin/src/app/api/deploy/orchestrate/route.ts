import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { setupTenantDatabase, validateSupabaseCredentials } from '@/lib/supabase-api';
import { sendWelcomeEmail } from '@/lib/email';
import { generatePassword } from '@/lib/utils';
import { VercelAPI, waitForDeploymentReady } from '@/lib/vercel-api';
import * as bcrypt from 'bcryptjs';
import { Octokit } from '@octokit/rest';
import { getAvailableVercelAccount, getAvailableSupabaseAccount, incrementVercelProjectCount, incrementSupabaseProjectCount, createDeploymentMapping } from '@/lib/accounts';
import { generateSlug } from '@/lib/slug-utils';
import { generateDemoAdminCredentials } from '@/lib/credentials';
import { createSupabaseProject, waitForProjectReady } from '@/lib/supabase-management';
import { createDeploymentJob, setJobStatus, setJobStep, appendDeploymentLog, pushDeploymentLog, setJobVercelInfo } from '@/lib/deployment-jobs';
import { executeMigrations } from '@/lib/migrations';
import { JobStatus } from '@/generated/client';

const VERCEL_TOKEN = process.env.VERCEL_TOKEN;
const VERCEL_TEAM_ID = process.env.VERCEL_TEAM_ID;
const ENCRYPTION_SECRET_KEY = process.env.ENCRYPTION_SECRET_KEY;
const BLOB_READ_WRITE_TOKEN = process.env.BLOB_READ_WRITE_TOKEN;
const DEFAULT_STORAGE_TYPE = process.env.STORAGE_TYPE || (BLOB_READ_WRITE_TOKEN ? 'vercel' : 'local');
const DEFAULT_STORAGE_PATH = process.env.STORAGE_PATH || '/tmp/uploads';

/**
 * POST /api/deploy/orchestrate
 * Main deployment orchestration endpoint
 * Flow: Create DB -> Migrate -> Create admin -> Vercel setup -> Send email
 */
export async function POST(request: NextRequest) {
  try {
    const session = await auth();
    if (!session?.user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const body = await request.json();
    const { companyId, supabaseProjectUrl: manualSupabaseUrl, supabaseDbPassword: manualDbPassword, supabasePoolerHost, vercelToken, vercelTeamId, useAutoAccounts = true } = body;

    if (!companyId) {
      return NextResponse.json(
        { error: 'Company ID is required' },
        { status: 400 }
      );
    }

    if (!ENCRYPTION_SECRET_KEY) {
      return NextResponse.json(
        { error: 'ENCRYPTION_SECRET_KEY must be set on the admin instance before deploying salons' },
        { status: 500 }
      );
    }

    // Get company
    const company = await prisma.company.findUnique({
      where: { id: companyId },
    });

    if (!company) {
      return NextResponse.json(
        { error: 'Company not found' },
        { status: 404 }
      );
    }

    // simple guard against double-clicks / parallel runs
    if (company.deploymentStatus === 'DEPLOYING') {
      return NextResponse.json(
        { error: 'Deployment is already in progress' },
        { status: 409 }
      );
    }

    // Start deployment job
    const job = await createDeploymentJob(companyId);
    const deploymentId = job.id;
    const logs: string[] = [];

    await setJobStatus(deploymentId, JobStatus.RUNNING);
    await setJobStep(deploymentId, 'accounts', 'running');
    pushDeploymentLog(logs, `Starting deployment for ${company.name}`, deploymentId);

    try {

      // Check if using auto accounts or manual credentials
      let vercelAcc: any = null;
      let supabaseAcc: any = null;
      let supabaseProjectUrl = manualSupabaseUrl;
      let supabaseDbPassword = manualDbPassword;

      if (useAutoAccounts) {
        // Find available accounts
        const mapping = await prisma.deploymentMapping.findUnique({
          where: { companyId },
          include: { vercelAccount: true, supabaseAccount: true },
        });

        if (mapping && mapping.vercelAccount && mapping.supabaseAccount) {
          vercelAcc = mapping.vercelAccount;
          supabaseAcc = mapping.supabaseAccount;
          pushDeploymentLog(
            logs,
            `Using existing deployment mapping: Vercel (${vercelAcc.email}), Supabase (${supabaseAcc.email})`,
            deploymentId
          );
          // Аккаунты успешно выбраны
          await setJobStep(deploymentId, 'accounts', 'done');
        } else {
          vercelAcc = await getAvailableVercelAccount();
          supabaseAcc = await getAvailableSupabaseAccount();

          if (!vercelAcc || !supabaseAcc) {
            pushDeploymentLog(
              logs,
              'Failed to select auto-accounts: no available Vercel or Supabase accounts',
              deploymentId
            );
            return NextResponse.json(
              { error: 'No available Vercel or Supabase accounts. Please add more accounts in the admin panel.' },
              { status: 400 }
            );
          }
          pushDeploymentLog(
            logs,
            `Selected new accounts: Vercel (${vercelAcc.email}), Supabase (${supabaseAcc.email})`,
            deploymentId
          );
          // Аккаунты успешно выбраны
          await setJobStep(deploymentId, 'accounts', 'done');
        }

        // If company doesn't have Supabase project yet, create one
        if (!company.supabaseProjectUrl) {
          await setJobStep(deploymentId, 'supabase-create', 'running');
          pushDeploymentLog(
            logs,
            'Creating new Supabase project via Management API...',
            deploymentId
          );

          // Use clear, predictable naming for Supabase projects to simplify
          // management in the Supabase dashboard.
          const projectName = `tenant_${company.slug}`;
          const supabaseProjectInfo = await createSupabaseProject({
            token: supabaseAcc.token,
            organizationId: supabaseAcc.organizationId,
            name: projectName,
            region: process.env.SUPABASE_REGION || 'eu-central-1',
          });

          pushDeploymentLog(
            logs,
            `✅ Supabase project created: ${supabaseProjectInfo.ref}`,
            deploymentId
          );
          await setJobStep(deploymentId, 'supabase-create', 'done');

          // Immediately persist project URL and DB password on the company so
          // that even if subsequent steps fail, we will not accidentally create
          // a second Supabase project on the next deployment attempt.
          await prisma.company.update({
            where: { id: companyId },
            data: {
              supabaseProjectUrl: supabaseProjectInfo.projectUrl,
              supabaseDbPassword: supabaseProjectInfo.dbPassword,
            },
          });

          // Wait for project to be ready (ACTIVE_HEALTHY) before touching DB
          await setJobStep(deploymentId, 'supabase-wait', 'running');
          pushDeploymentLog(
            logs,
            'Waiting for Supabase project to become active...',
            deploymentId
          );
          await waitForProjectReady(supabaseAcc.token, supabaseProjectInfo.ref);
          pushDeploymentLog(
            logs,
            `✅ Supabase project is ready: ${supabaseProjectInfo.projectUrl}`,
            deploymentId
          );
          await setJobStep(deploymentId, 'supabase-wait', 'done');

          supabaseProjectUrl = supabaseProjectInfo.projectUrl;
          supabaseDbPassword = supabaseProjectInfo.dbPassword;
        } else {
          pushDeploymentLog(
            logs,
            `Using existing Supabase project: ${company.supabaseProjectUrl}`,
            deploymentId
          );
          supabaseProjectUrl = company.supabaseProjectUrl;
          supabaseDbPassword = company.supabaseDbPassword || supabaseDbPassword;
        }
      } else {
        // Manual mode requires credentials
        if (!manualSupabaseUrl || !manualDbPassword) {
          return NextResponse.json(
            { error: 'Supabase Project URL and DB password are required' },
            { status: 400 }
          );
        }
      }

      // Step 1: Validate Supabase credentials
      await setJobStep(deploymentId, 'db-setup', 'running');
      pushDeploymentLog(logs, 'Validating Supabase credentials...', deploymentId);
      const credentialsValidation = await validateSupabaseCredentials(
        supabaseProjectUrl,
        supabaseDbPassword,
        supabasePoolerHost
      );

      if (!credentialsValidation.valid) {
        throw new Error(`Invalid Supabase credentials: ${credentialsValidation.error}`);
      }
      pushDeploymentLog(logs, '✅ Supabase credentials validated', deploymentId);

      // Step 2: Create database schema on Supabase
      pushDeploymentLog(logs, 'Creating database schema on Supabase...', deploymentId);
      const databaseSetup = await setupTenantDatabase(
        supabaseProjectUrl,
        supabaseDbPassword,
        company.slug,
        supabasePoolerHost
      );

      if (databaseSetup.error) {
        throw new Error(`Failed to create database: ${databaseSetup.error}`);
      }

      pushDeploymentLog(
        logs,
        `✅ Database schema created: ${databaseSetup.databaseName}`,
        deploymentId
      );
      await setJobStep(deploymentId, 'db-setup', 'done');

      // Update company with database info and credentials
      await prisma.company.update({
        where: { id: companyId },
        data: {
          databaseUrl: databaseSetup.connectionString,
          supabaseProjectUrl: supabaseProjectUrl,
          supabaseDbPassword: supabaseDbPassword,
          deploymentStatus: 'DEPLOYING',
        },
      });

      // Step 3: Execute Prisma migrations on tenant database
      await setJobStep(deploymentId, 'migrations', 'running');
      pushDeploymentLog(
        logs,
        'Running Prisma migrations on tenant database...',
        deploymentId
      );
      
      const migrationResult = await executeMigrations(
        databaseSetup.connectionString,
        'apps/salon/prisma/schema.prisma'
      );
      
      if (!migrationResult.success) {
        throw new Error(`Failed to execute migrations: ${migrationResult.error}`);
      }
      
      pushDeploymentLog(
        logs,
        `✅ Prisma migrations executed successfully`,
        deploymentId
      );
      
      migrationResult.logs.forEach(log => {
        pushDeploymentLog(logs, `  ${log}`, deploymentId);
      });
      
      await setJobStep(deploymentId, 'migrations', 'done');

      // Step 4: Generate demo admin credentials for the tenant
      pushDeploymentLog(logs, 'Generating demo admin credentials...', deploymentId);
      const demoCredentials = await generateDemoAdminCredentials(company.slug);
      pushDeploymentLog(
        logs,
        `✅ Demo admin email: ${demoCredentials.email}`,
        deploymentId
      );
      pushDeploymentLog(logs, 'ℹ️ Password: Will be displayed in admin panel', deploymentId);
      pushDeploymentLog(
        logs,
        'ℹ️ Admin user will be created automatically on first login to salon app',
        deploymentId
      );
      
      // Store encrypted credentials in company record
      // These will be decrypted and displayed in the UI
      const adminPassword = demoCredentials.plainPassword; // For email
      const encryptedDemoPassword = demoCredentials.encryptedPassword; // For storage

      // Step 5: Deploy to Vercel (обязательно)
      pushDeploymentLog(logs, 'Deploying to Vercel...', deploymentId);
      await setJobStep(deploymentId, 'vercel', 'running');

      // Vercel токен и teamId:
      // 1) Явно переданные из мастера развертывания
      // 2) Сохранённые на компании (предыдущее развертывание)
      // 3) При авто‑аккаунтах — из выбранного VercelAccount
      const vercelTokenToUse =
        vercelToken ||
        company.vercelToken ||
        (useAutoAccounts && vercelAcc ? vercelAcc.token : undefined);

      const vercelTeamIdToUse =
        vercelTeamId ||
        company.vercelTeamId ||
        (useAutoAccounts && vercelAcc ? vercelAcc.teamId || undefined : undefined);

      if (!vercelTokenToUse) {
        throw new Error('Vercel token is required for deployment. Заполните Vercel Access Token в мастере развертывания.');
      }

      // Человекочитаемый URL инстанса, который будем показывать в админке и письмах.
      // По умолчанию ориентируемся на slug компании, но позже постараемся заменить
      // его на основной домен проекта с Vercel (alias), если он есть.
      let deploymentUrl = `https://${company.slug}.vercel.app`;

      let vercelProjectIdToStore = company.vercelProjectId;
      let vercelDeploymentIdForStatus: string | undefined;
      
      try {
        if (vercelTokenToUse) {
          const vercelAPI = new VercelAPI(vercelTokenToUse, vercelTeamIdToUse);
          // Validate token early (and resolve team context)
          const { user } = await vercelAPI.getUser();
          pushDeploymentLog(
            logs,
            `Vercel token OK. User: ${user.email || user.id}`,
            deploymentId
          );
          const projectName = `salon-${company.slug}`;

          // Create or get Vercel project
          let projectId = company.vercelProjectId;
          const repoSlug = process.env.SALON_REPO_SLUG || 'oostax/lumi-main';
          const repoBranch = process.env.SALON_REPO_BRANCH || 'main';
          const repoRoot = process.env.SALON_REPO_ROOT ?? 'apps/salon'; // monorepo root for salon
          let uploadFallback = false;
          // Основной домен проекта на Vercel (alias или <projectName>.vercel.app)
          let projectMainHost: string | null = null;

          if (!projectId) {
            pushDeploymentLog(
              logs,
              `Creating Vercel project: ${projectName}`,
              deploymentId
            );

            const projectConfig: any = {
              name: projectName,
              framework: 'nextjs',
            };

            // Try to link GitHub repo
            if (repoSlug) {
              projectConfig.gitRepository = {
                type: 'github',
                repo: repoSlug,
                branch: repoBranch,
              };
              if (repoRoot && repoRoot !== '.') {
                projectConfig.rootDirectory = repoRoot;
              }
              pushDeploymentLog(
                logs,
                `ℹ️ Linking GitHub repository: ${repoSlug}/${repoBranch}`,
                deploymentId
              );
              pushDeploymentLog(
                logs,
                `ℹ️ Root directory: ${repoRoot || 'root'}`,
                deploymentId
              );
            }

            try {
              const project = await vercelAPI.createProject(projectConfig);
              projectId = project.id;
              vercelProjectIdToStore = projectId;
              // Основной домен проекта: alias[0] или <name>.vercel.app
              if (Array.isArray((project as any).alias) && (project as any).alias.length > 0) {
                projectMainHost = (project as any).alias[0] as string;
              } else if (project.name) {
                projectMainHost = `${project.name}.vercel.app`;
              }
              pushDeploymentLog(
                logs,
                `✅ Vercel project created: ${projectId}`,
                deploymentId
              );
            } catch (err: any) {
              const m = err instanceof Error ? err.message : String(err);

              // 1) GitHub link проблемы
              if (m.includes('GitHub') || m.includes('git') || m.includes('link')) {
                pushDeploymentLog(
                  logs,
                  `⚠️ Git link failed, falling back to upload deploy: ${m}`,
                  deploymentId
                );
                const fallbackProject = await vercelAPI.createProject({
                  name: projectName,
                  framework: 'nextjs',
                  ...(repoRoot && repoRoot !== '.' ? { rootDirectory: repoRoot } : {}),
                });
                projectId = fallbackProject.id;
                vercelProjectIdToStore = projectId;
                uploadFallback = true;
                if (Array.isArray((fallbackProject as any).alias) && (fallbackProject as any).alias.length > 0) {
                  projectMainHost = (fallbackProject as any).alias[0] as string;
                } else if (fallbackProject.name) {
                  projectMainHost = `${fallbackProject.name}.vercel.app`;
                }
                pushDeploymentLog(
                  logs,
                  `✅ Project created without git link: ${projectId}`,
                  deploymentId
                );
              }
              // 2) Проект с таким именем уже есть — переиспользуем
              else if (m.includes('already exists') || m.includes('conflict')) {
                pushDeploymentLog(
                  logs,
                  `ℹ️ Project ${projectName} already exists, reusing`,
                  deploymentId
                );
                const existing = await vercelAPI.findProjectByName(projectName);
                if (!existing) {
                  throw err;
                }
                projectId = existing.id;
                vercelProjectIdToStore = projectId;
                uploadFallback = true; // у существующего без деплоя делаем upload
                pushDeploymentLog(
                  logs,
                  `✅ Reused existing project: ${projectId}`,
                  deploymentId
                );
              } else {
                throw err;
              }
            }
          } else {
            pushDeploymentLog(
              logs,
              `Using existing Vercel project: ${projectId}`,
              deploymentId
            );
            try {
              const existingProject = await vercelAPI.getProject(projectId);
              if (
                Array.isArray(existingProject.alias) &&
                existingProject.alias.length > 0
              ) {
                projectMainHost = existingProject.alias[0];
              } else if (existingProject.name) {
                projectMainHost = `${existingProject.name}.vercel.app`;
              }
              
              // Fallback: try to get production URL from project if alias is not available
              if (!projectMainHost) {
                const productionUrl = await vercelAPI.getProjectProductionUrl(projectId);
                if (productionUrl) {
                  projectMainHost = productionUrl;
                  pushDeploymentLog(
                    logs,
                    `✅ Resolved project production URL: ${projectMainHost}`,
                    deploymentId
                  );
                }
              }
            } catch (projectInfoError) {
              pushDeploymentLog(
                logs,
                `⚠️ Failed to resolve primary Vercel domain, falling back to deployment URL: ${
                  projectInfoError instanceof Error
                    ? projectInfoError.message
                    : String(projectInfoError)
                }`,
                deploymentId
              );
            }
          }

          // Если нам удалось вычислить основной домен проекта — используем его
          // как человекочитаемый URL инстанса (а не одноразовый deployment URL).
          if (projectMainHost) {
            deploymentUrl = projectMainHost.startsWith('http')
              ? projectMainHost
              : `https://${projectMainHost}`;
          }

          // Configure environment variables
          pushDeploymentLog(logs, 'Configuring Vercel environment variables...', deploymentId);
          const envVars = [
            {
              key: 'DATABASE_URL',
              value: databaseSetup.connectionString,
              type: 'encrypted' as const,
              target: ['production', 'preview', 'development'] as const,
            },
            {
              key: 'NEXTAUTH_SECRET',
              value: generatePassword(32),
              type: 'encrypted' as const,
              target: ['production', 'preview', 'development'] as const,
            },
            {
              key: 'NEXTAUTH_URL',
              value: `https://${company.slug}.vercel.app`,
              type: 'encrypted' as const,
              target: ['production'] as const,
            },
            {
              key: 'NEXT_PUBLIC_APP_URL',
              value: `https://${company.slug}.vercel.app`,
              type: 'plain' as const,
              target: ['production', 'preview', 'development'] as const,
            },
            {
              key: 'COMPANY_SLUG',
              value: company.slug,
              type: 'plain' as const,
              target: ['production', 'preview', 'development'] as const,
            },
            {
              key: 'COMPANY_INDUSTRY',
              value: company.industry || 'GENERAL',
              type: 'plain' as const,
              target: ['production', 'preview', 'development'] as const,
            },
            {
              key: 'BOOTSTRAP_ADMIN_EMAIL',
              value: company.adminEmail,
              type: 'encrypted' as const,
              target: ['production', 'preview', 'development'] as const,
            },
            {
              key: 'BOOTSTRAP_ADMIN_PASSWORD',
              value: adminPassword,
              type: 'encrypted' as const,
              target: ['production', 'preview', 'development'] as const,
            },
            {
              key: 'BOOTSTRAP_ADMIN_NAME',
              value: company.adminName,
              type: 'encrypted' as const,
              target: ['production', 'preview', 'development'] as const,
            },
            {
              key: 'ENCRYPTION_SECRET_KEY',
              value: ENCRYPTION_SECRET_KEY,
              type: 'encrypted' as const,
              target: ['production', 'preview', 'development'] as const,
            },
            {
              key: 'STORAGE_TYPE',
              value: DEFAULT_STORAGE_TYPE,
              type: 'plain' as const,
              target: ['production', 'preview', 'development'] as const,
            },
            {
              key: 'STORAGE_PATH',
              value: DEFAULT_STORAGE_PATH,
              type: 'plain' as const,
              target: ['production', 'preview', 'development'] as const,
            },
          ];

          if (BLOB_READ_WRITE_TOKEN) {
            envVars.push({
              key: 'BLOB_READ_WRITE_TOKEN',
              value: BLOB_READ_WRITE_TOKEN,
              type: 'encrypted' as const,
              target: ['production', 'preview', 'development'] as const,
            });
          }

          // Get existing env vars and remove conflicts
          const existingEnvVars = await vercelAPI.getEnvironmentVariables(projectId);
          const existingKeys = new Set(existingEnvVars.map((v) => v.key));

          for (const envVar of envVars) {
            if (existingKeys.has(envVar.key)) {
              const existingVar = existingEnvVars.find((v) => v.key === envVar.key);
              if (existingVar) {
                await vercelAPI.deleteEnvironmentVariable(projectId, existingVar.id);
              }
            }
            await vercelAPI.addEnvironmentVariable(projectId, envVar);
          }

          pushDeploymentLog(logs, `✅ Vercel environment variables configured`, deploymentId);

          // Get latest deployment or set expected URL
          const deployments = await vercelAPI.getDeployments(projectId, {
            limit: 1,
            target: 'production',
          });

          if (deployments.length > 0) {
            const latestDeploymentHost = deployments[0].url;
            vercelDeploymentIdForStatus = deployments[0].uid;
            // Если мы ещё не знаем основной домен проекта, используем URL последнего деплоя.
            if (!projectMainHost) {
              deploymentUrl = `https://${latestDeploymentHost}`;
            }
            pushDeploymentLog(
              logs,
              `✅ Vercel deployment URL: ${deploymentUrl}`,
              deploymentId
            );
          } else if (uploadFallback) {
            // Do upload-based deploy (no git link)
            const uploadResult = await createUploadDeployment({
              vercelToken: vercelTokenToUse,
              vercelTeamId: vercelTeamIdToUse,
              projectId: projectId!,
              projectName,
              repoSlug,
              repoBranch,
              repoRoot,
            });
            vercelDeploymentIdForStatus = uploadResult.uid;
            if (!projectMainHost) {
              deploymentUrl = `https://${uploadResult.url}`;
            }
            pushDeploymentLog(
              logs,
              `✅ Upload deployment created: ${deploymentUrl}`,
              deploymentId
            );
          } else {
            // Проект есть, но ещё нет продакшн-деплоя
            pushDeploymentLog(
              logs,
              'Vercel project is ready; first production deployment will be created on push',
              deploymentId
            );
          }

          // Сохраняем связь джобы с Vercel-проектом/деплоем для последующего
          // асинхронного трекинга через /api/deploy/status
          await setJobVercelInfo(deploymentId, {
            projectId: projectId!,
            deploymentId: vercelDeploymentIdForStatus,
          });

          if (vercelDeploymentIdForStatus) {
            pushDeploymentLog(
              logs,
              `📦 Vercel deployment queued (projectId=${projectId}, deploymentId=${vercelDeploymentIdForStatus}). Build may take several minutes; progress will be tracked automatically.`,
              deploymentId
            );
          } else {
            pushDeploymentLog(
              logs,
              'ℹ️ Vercel project configured. Waiting for first production deployment to be created on push.',
              deploymentId
            );
          }
        }
      } catch (vercelError) {
        const message = vercelError instanceof Error ? vercelError.message : String(vercelError);
        pushDeploymentLog(logs, `❌ Vercel deployment error: ${message}`, deploymentId);
        await setJobStep(deploymentId, 'vercel', 'error', message);
        // Для админки деплой без Vercel не имеет смысла — любая ошибка критична
        throw new Error(`Vercel deployment failed: ${message}`);
      }

      // Step 6: Update company with deployment metadata and store demo credentials
      await prisma.company.update({
        where: { id: companyId },
        data: {
          // На этом этапе все шаги кроме фактического Vercel READY выполнены;
          // сам деплой может ещё собираться. Считаем компанию DEPLOYING,
          // статус будет обновлён в /api/deploy/status, когда Vercel
          // вернёт READY.
          deploymentStatus: 'DEPLOYING',
          instanceUrl: deploymentUrl,
          lastDeployedAt: new Date(),
          // Store encrypted demo admin credentials
          demoAdminEmail: demoCredentials.email,
          demoAdminPassword: encryptedDemoPassword,
          demoAdminCreatedAt: new Date(),
          // сохраняем персонифицированные Vercel креды компании
          vercelToken: vercelTokenToUse || company.vercelToken,
          vercelTeamId: vercelTeamIdToUse || company.vercelTeamId,
          vercelProjectId: vercelProjectIdToStore,
          vercelDeploymentUrl: deploymentUrl,
        },
      });

      pushDeploymentLog(logs, `✅ Company deployment metadata updated (status=DEPLOYING)`, deploymentId);
      // Шаг Vercel остаётся в статусе running до финализации в /api/deploy/status

      // Step 6.5: Create deployment mapping and increment counters if using auto accounts
      if (useAutoAccounts && vercelAcc && supabaseAcc) {
        const existingMapping = await prisma.deploymentMapping.findUnique({
          where: { companyId },
        });
        
        if (!existingMapping) {
          // New mapping - create it and increment counters
          await createDeploymentMapping(companyId, vercelAcc.id, supabaseAcc.id);
          await incrementVercelProjectCount(vercelAcc.id);
          await incrementSupabaseProjectCount(supabaseAcc.id);
          pushDeploymentLog(
            logs,
            `✅ Deployment mapping created and counters incremented`,
            deploymentId
          );
        }
      }

      // Step 7: Send welcome email
      pushDeploymentLog(logs, 'Sending welcome email...', deploymentId);
      await setJobStep(deploymentId, 'email', 'running');
      const emailResult = await sendWelcomeEmail({
        adminEmail: company.adminEmail,
        adminName: company.adminName,
        companyName: company.name,
        adminPassword,
        deploymentUrl,
      });

      if (emailResult.success) {
        pushDeploymentLog(
          logs,
          `✅ Welcome email sent to ${company.adminEmail}`,
          deploymentId
        );
      } else {
        pushDeploymentLog(
          logs,
          `⚠️ Failed to send welcome email: ${emailResult.error}`,
          deploymentId
        );
      }

      pushDeploymentLog(logs, 'Deployment orchestration finished. Waiting for Vercel build to complete...', deploymentId);
      await setJobStep(deploymentId, 'email', 'done');
      // Job остаётся RUNNING, пока Vercel не станет READY; это произойдёт
      // асинхронно в /api/deploy/status.

      return NextResponse.json({
        success: true,
        deploymentId,
        deploymentUrl,
        adminPassword, // вернуть для мгновенной выдачи демо-доступа
        demoAdminEmail: demoCredentials.email,
        demoAdminPassword: demoCredentials.plainPassword, // IMPORTANT: Only in response, never stored plaintext
        message: 'Deployment completed successfully',
        logs,
      });
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      pushDeploymentLog(logs, `❌ Deployment failed: ${message}`, deploymentId);
      await setJobStatus(deploymentId, JobStatus.FAILED);
      await setJobStep(deploymentId, 'email', 'error', message);

      // Update status to FAILED
      await prisma.company.update({
        where: { id: companyId },
        data: {
          deploymentStatus: 'FAILED',
        },
      });

      return NextResponse.json(
        {
          success: false,
          deploymentId,
          error: error instanceof Error ? error.message : 'Unknown error',
          logs,
        },
        { status: 500 }
      );
    }
  } catch (error) {
    console.error('Error in deployment orchestration:', error);
    return NextResponse.json(
      {
        error: 'Internal server error',
        details: error instanceof Error ? error.message : String(error),
      },
      { status: 500 }
    );
  }
}

/**
 * Upload-based deployment without Git link.
 * Fetches files from GitHub (via GITHUB_TOKEN) and posts them to Vercel Deploy API.
 */
async function createUploadDeployment(params: {
  vercelToken: string;
  vercelTeamId?: string;
  projectId: string;
  projectName: string;
  repoSlug: string;
  repoBranch: string;
  repoRoot: string;
}): Promise<{ url: string; uid: string }> {
  if (!process.env.GITHUB_TOKEN) {
    throw new Error('GITHUB_TOKEN is required for upload deployment fallback');
  }

  const [owner, repo] = params.repoSlug.split('/');
  const octokit = new Octokit({ auth: process.env.GITHUB_TOKEN });
  const shouldSkip = (path: string) => {
    const skipDirs = [
      '.git/',
      '.github/',
      '.vercel/',
      '.next/',
      'node_modules/',
      '.turbo/',
      '.vscode/',
      'coverage/',
      'dist/',
      'build/',
      // reduce payload size
      'src/generated/',
      'prisma/generated/',
      'public/uploads/',
      'public/export/',
      'public/files/',
    ];
    if (skipDirs.some((d) => path.startsWith(d))) return true;
    const skipExt = ['.log', '.zip', '.tar', '.gz', '.png', '.jpg', '.jpeg', '.webp', '.mp4', '.mov', '.pdf'];
    if (skipExt.some((ext) => path.toLowerCase().endsWith(ext))) return true;
    return false;
  };

  // Fetch git tree
  const tree = await octokit.git.getTree({
    owner,
    repo,
    tree_sha: params.repoBranch,
    recursive: 'true',
  });

  if (!tree.data.tree) {
    throw new Error('Failed to fetch Git tree for upload deployment');
  }

  const prefix = params.repoRoot.replace(/\\/g, '/').replace(/\/$/, '') + '/';
  const blobs = tree.data.tree.filter((item) => {
    if (!(item.type === 'blob' && item.path && item.path.startsWith(prefix))) return false;
    const relativeForSkip = item.path.substring(prefix.length);
    return !shouldSkip(relativeForSkip);
  });

  const files: { file: string; data: string }[] = [];
  let totalBytes = 0;

  for (const blobRef of blobs) {
    if (!blobRef.path || !blobRef.sha) continue;
    const blob = await octokit.git.getBlob({
      owner,
      repo,
      file_sha: blobRef.sha,
    });
    if (blob.data.encoding !== 'base64') {
      throw new Error(`Unexpected blob encoding: ${blob.data.encoding}`);
    }
    // Keep repoRoot prefix so uploaded tree contains the rootDirectory path
    const relPath = blobRef.path;
    // skip blobs larger than 1.5MB (base64 ~2MB)
    const rawLen = (blob.data.content.length * 3) / 4;
    if (rawLen > 1.5 * 1024 * 1024) continue;

    const encodedSize = Buffer.byteLength(blob.data.content, 'utf8');
    totalBytes += encodedSize;
    if (totalBytes > 9 * 1024 * 1024) {
      throw new Error('Upload payload exceeds 9MB. Connect GitHub to Vercel for this account or reduce repo size.');
    }
    files.push({
      file: relPath,
      data: blob.data.content,
    });
  }

  const payload: any = {
    name: params.projectName,
    project: params.projectId,
    target: 'production',
    files: files.map((f) => ({
      file: f.file,
      data: f.data,
      encoding: 'base64',
    })),
  };
  if (params.repoRoot && params.repoRoot !== '.' && params.repoRoot !== '') {
    payload.projectSettings = { rootDirectory: params.repoRoot };
  }

  const qs = params.vercelTeamId ? `?teamId=${params.vercelTeamId}` : '';
  const resp = await fetch(`https://api.vercel.com/v13/deployments${qs}`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${params.vercelToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(payload),
  });

  if (!resp.ok) {
    const txt = await resp.text();
    throw new Error(`Vercel upload deploy failed: ${resp.status} ${resp.statusText} ${txt}`);
  }

  const data = await resp.json();
  return { url: data.url, uid: data.uid };
}
