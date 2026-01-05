import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { setupTenantDatabase, validateSupabaseCredentials } from '@/lib/supabase-api';
import { sendWelcomeEmail } from '@/lib/email';
import { generatePassword } from '@/lib/utils';
import { VercelAPI } from '@/lib/vercel-api';
import * as bcrypt from 'bcryptjs';
import { Octokit } from '@octokit/rest';
import { getAvailableVercelAccount, getAvailableSupabaseAccount, incrementVercelProjectCount, incrementSupabaseProjectCount, createDeploymentMapping } from '@/lib/accounts';
import { generateSlug } from '@/lib/slug-utils';
import { generateDemoAdminCredentials } from '@/lib/credentials';
import { createSupabaseProject, waitForProjectReady } from '@/lib/supabase-management';
import { createDeploymentJob, setJobStatus, setJobStep, appendDeploymentLog } from '@/lib/deployment-jobs';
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
    await appendDeploymentLog(
      deploymentId,
      `[${new Date().toISOString()}] Starting deployment for ${company.name}`
    );

    try {
      logs.push(`[${new Date().toISOString()}] Starting deployment for ${company.name}`);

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
          logs.push(`Using existing deployment mapping: Vercel (${vercelAcc.email}), Supabase (${supabaseAcc.email})`);
        } else {
          vercelAcc = await getAvailableVercelAccount();
          supabaseAcc = await getAvailableSupabaseAccount();

          if (!vercelAcc || !supabaseAcc) {
            return NextResponse.json(
              { error: 'No available Vercel or Supabase accounts. Please add more accounts in the admin panel.' },
              { status: 400 }
            );
          }
          logs.push(`Selected new accounts: Vercel (${vercelAcc.email}), Supabase (${supabaseAcc.email})`);
        }

        // If company doesn't have Supabase project yet, create one
        if (!company.supabaseProjectUrl) {
          logs.push('Creating new Supabase project via Management API...');

          // Use clear, predictable naming for Supabase projects to simplify
          // management in the Supabase dashboard.
          const projectName = `tenant_${company.slug}`;
          const supabaseProjectInfo = await createSupabaseProject({
            token: supabaseAcc.token,
            organizationId: supabaseAcc.organizationId,
            name: projectName,
            region: process.env.SUPABASE_REGION || 'eu-central-1',
          });

          logs.push(`✅ Supabase project created: ${supabaseProjectInfo.ref}`);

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
          logs.push('Waiting for Supabase project to become active...');
          await waitForProjectReady(supabaseAcc.token, supabaseProjectInfo.ref);
          logs.push(`✅ Supabase project is ready: ${supabaseProjectInfo.projectUrl}`);

          supabaseProjectUrl = supabaseProjectInfo.projectUrl;
          supabaseDbPassword = supabaseProjectInfo.dbPassword;
        } else {
          logs.push(`Using existing Supabase project: ${company.supabaseProjectUrl}`);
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
      logs.push('Validating Supabase credentials...');
      const credentialsValidation = await validateSupabaseCredentials(
        supabaseProjectUrl,
        supabaseDbPassword,
        supabasePoolerHost
      );

      if (!credentialsValidation.valid) {
        throw new Error(`Invalid Supabase credentials: ${credentialsValidation.error}`);
      }
      logs.push('✅ Supabase credentials validated');

      // Step 2: Create database schema on Supabase
      logs.push('Creating database schema on Supabase...');
      const databaseSetup = await setupTenantDatabase(
        supabaseProjectUrl,
        supabaseDbPassword,
        company.slug,
        supabasePoolerHost
      );

      if (databaseSetup.error) {
        throw new Error(`Failed to create database: ${databaseSetup.error}`);
      }

      logs.push(`✅ Database schema created: ${databaseSetup.databaseName}`);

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

      // Step 3: Skip migrations - they will run on Vercel during salon build
      logs.push('⚠️ Skipping migrations - will be executed by Vercel during first deployment');
      logs.push('ℹ️ Salon app will run `prisma db push` or `prisma migrate deploy` in build step');

      // Step 4: Generate demo admin credentials for the tenant
      logs.push('Generating demo admin credentials...');
      const demoCredentials = await generateDemoAdminCredentials(company.slug);
      logs.push(`✅ Demo admin email: ${demoCredentials.email}`);
      logs.push('ℹ️ Password: Will be displayed in admin panel');
      logs.push('ℹ️ Admin user will be created automatically on first login to salon app');
      
      // Store encrypted credentials in company record
      // These will be decrypted and displayed in the UI
      const adminPassword = demoCredentials.plainPassword; // For email
      const encryptedDemoPassword = demoCredentials.encryptedPassword; // For storage

      // Step 5: Deploy to Vercel (обязательно)
      logs.push('Deploying to Vercel...');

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

      // Если есть токен Vercel — по умолчанию считаем, что URL будет на Vercel
      let deploymentUrl = `https://${company.slug}.vercel.app`;

      let vercelProjectIdToStore = company.vercelProjectId;
      
      try {
        if (vercelTokenToUse) {
          const vercelAPI = new VercelAPI(vercelTokenToUse, vercelTeamIdToUse);
          // Validate token early (and resolve team context)
          const { user } = await vercelAPI.getUser();
          logs.push(`Vercel token OK. User: ${user.email || user.id}`);
          const projectName = `salon-${company.slug}`;

          // Create or get Vercel project
          let projectId = company.vercelProjectId;
          const repoSlug = process.env.SALON_REPO_SLUG || 'oostax/lumi-main';
          const repoBranch = process.env.SALON_REPO_BRANCH || 'main';
          const repoRoot = process.env.SALON_REPO_ROOT ?? 'apps/salon'; // monorepo root for salon
          let uploadFallback = false;

          if (!projectId) {
            logs.push(`Creating Vercel project: ${projectName}`);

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
              logs.push(`ℹ️ Linking GitHub repository: ${repoSlug}/${repoBranch}`);
              logs.push(`ℹ️ Root directory: ${repoRoot || 'root'}`);
            }

            try {
              const project = await vercelAPI.createProject(projectConfig);
              projectId = project.id;
              vercelProjectIdToStore = projectId;
              logs.push(`✅ Vercel project created: ${projectId}`);
            } catch (err: any) {
              const m = err instanceof Error ? err.message : String(err);

              // 1) GitHub link проблемы
              if (m.includes('GitHub') || m.includes('git') || m.includes('link')) {
                logs.push(`⚠️ Git link failed, falling back to upload deploy: ${m}`);
                const fallbackProject = await vercelAPI.createProject({
                  name: projectName,
                  framework: 'nextjs',
                  ...(repoRoot && repoRoot !== '.' ? { rootDirectory: repoRoot } : {}),
                });
                projectId = fallbackProject.id;
                vercelProjectIdToStore = projectId;
                uploadFallback = true;
                logs.push(`✅ Project created without git link: ${projectId}`);
              }
              // 2) Проект с таким именем уже есть — переиспользуем
              else if (m.includes('already exists') || m.includes('conflict')) {
                logs.push(`ℹ️ Project ${projectName} already exists, reusing`);
                const existing = await vercelAPI.findProjectByName(projectName);
                if (!existing) {
                  throw err;
                }
                projectId = existing.id;
                vercelProjectIdToStore = projectId;
                uploadFallback = true; // у существующего без деплоя делаем upload
                logs.push(`✅ Reused existing project: ${projectId}`);
              } else {
                throw err;
              }
            }
          } else {
            logs.push(`Using existing Vercel project: ${projectId}`);
          }

          // Configure environment variables
          logs.push('Configuring Vercel environment variables...');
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

          logs.push(`✅ Vercel environment variables configured`);

          // Get latest deployment or set expected URL
          const deployments = await vercelAPI.getDeployments(projectId, {
            limit: 1,
            target: 'production',
          });

          if (deployments.length > 0) {
            deploymentUrl = `https://${deployments[0].url}`;
            logs.push(`✅ Vercel deployment URL: ${deploymentUrl}`);
          } else if (uploadFallback) {
            // Do upload-based deploy (no git link)
            logs.push('No deployments found; creating upload deployment (no Git link)...');
            const uploadResult = await createUploadDeployment({
              vercelToken: vercelTokenToUse,
              vercelTeamId: vercelTeamIdToUse,
              projectId: projectId!,
              projectName,
              repoSlug,
              repoBranch,
              repoRoot,
            });
            deploymentUrl = `https://${uploadResult.url}`;
            logs.push(`✅ Upload deployment created: ${deploymentUrl}`);
          } else {
            deploymentUrl = `https://${company.slug}.vercel.app`;
            logs.push(`✅ Vercel project ready (URL will be available after first deployment)`);
          }
        } else {
          logs.push('⚠️ Vercel token not configured, skipping Vercel deployment');
        }
      } catch (vercelError) {
        const message = vercelError instanceof Error ? vercelError.message : String(vercelError);
        logs.push(`❌ Vercel deployment error: ${message}`);
        // Для админки деплой без Vercel не имеет смысла — любая ошибка критична
        throw new Error(`Vercel deployment failed: ${message}`);
      }

      // Step 6: Update final deployment status and store demo credentials
      await prisma.company.update({
        where: { id: companyId },
        data: {
          deploymentStatus: 'DEPLOYED',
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

      logs.push(`✅ Deployment status updated`);
      await setJobStep(deploymentId, 'vercel', 'done');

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
          logs.push(`✅ Deployment mapping created and counters incremented`);
        }
      }

      // Step 7: Send welcome email
      logs.push('Sending welcome email...');
      await setJobStep(deploymentId, 'email', 'running');
      const emailResult = await sendWelcomeEmail({
        adminEmail: company.adminEmail,
        adminName: company.adminName,
        companyName: company.name,
        adminPassword,
        deploymentUrl,
      });

      if (emailResult.success) {
        logs.push(`✅ Welcome email sent to ${company.adminEmail}`);
      } else {
        logs.push(
          `⚠️ Failed to send welcome email: ${emailResult.error}`
        );
      }

      logs.push(`[${new Date().toISOString()}] Deployment completed successfully!`);
      await setJobStep(deploymentId, 'email', 'done');
      await setJobStatus(deploymentId, JobStatus.SUCCESS);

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
      logs.push(`❌ Deployment failed: ${message}`);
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
