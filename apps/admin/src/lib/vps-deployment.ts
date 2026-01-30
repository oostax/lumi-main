/**
 * VPS deployment service
 * Deploys production instances on dedicated VPS
 */

import { PrismaClient, Company } from '@/generated/client';
import { Client as SSHClient } from 'ssh2';

const prisma = new PrismaClient();

export interface VPSConfig {
  provider: 'digitalocean' | 'hetzner' | 'vultr' | 'custom';
  region?: string;
  plan?: string;
  sshHost: string;
  sshUser: string;
  sshKey: string;
}

/**
 * Deploy to VPS
 * Creates PostgreSQL database, deploys app, configures Nginx
 */
export async function deployToVPS(
  companyId: string,
  vpsConfig: VPSConfig
): Promise<Company> {
  const company = await prisma.company.findUnique({
    where: { id: companyId },
  });

  if (!company) {
    throw new Error('Company not found');
  }

  console.log(`🚀 Starting VPS deployment for ${company.slug}...`);

  try {
    // 1. Update status
    await prisma.company.update({
      where: { id: companyId },
      data: {
        deploymentStage: 'MIGRATING',
        deploymentStatus: 'DEPLOYING',
      },
    });

    // 2. Connect to VPS via SSH
    const ssh = await connectSSH(vpsConfig);

    // 3. Create PostgreSQL database
    const dbUrl = await createPostgresDB(ssh, company.slug);
    console.log(`✅ Database created: ${company.slug}_prod`);

    // 4. Clone and setup application
    await setupApplication(ssh, company.slug, dbUrl);
    console.log(`✅ Application setup complete`);

    // 5. Configure Nginx
    await configureNginx(ssh, company.slug);
    console.log(`✅ Nginx configured`);

    // 6. Start application with PM2
    await startApplication(ssh, company.slug);
    console.log(`✅ Application started`);

    // 7. Update company record
    const prodUrl = `https://${company.slug}.yourdomain.com`; // TODO: use actual domain
    
    await prisma.company.update({
      where: { id: companyId },
      data: {
        hostingType: 'VPS_PROD',
        deploymentStage: 'PROD_ACTIVE',
        deploymentStatus: 'DEPLOYED',
        deploymentTarget: 'VPS',
        databaseUrl: dbUrl,
        databaseStrategy: 'DEDICATED',
        instanceUrl: prodUrl,
        prodDeployedAt: new Date(),
        vpsIpAddress: vpsConfig.sshHost,
        vpsProvider: vpsConfig.provider,
        vpsSshHost: vpsConfig.sshHost,
        vpsSshUser: vpsConfig.sshUser,
      },
    });

    ssh.end();

    console.log(`🎉 Deployment complete: ${prodUrl}`);

    return await prisma.company.findUniqueOrThrow({ where: { id: companyId } });
  } catch (error) {
    // Mark as failed
    await prisma.company.update({
      where: { id: companyId },
      data: {
        deploymentStage: company.deploymentStage, // Revert
        deploymentStatus: 'FAILED',
      },
    });

    throw error;
  }
}

/**
 * Connect to VPS via SSH
 */
function connectSSH(config: VPSConfig): Promise<SSHClient> {
  return new Promise((resolve, reject) => {
    const ssh = new SSHClient();

    ssh.on('ready', () => {
      console.log('✅ SSH connected');
      resolve(ssh);
    });

    ssh.on('error', (err) => {
      console.error('❌ SSH error:', err);
      reject(err);
    });

    ssh.connect({
      host: config.sshHost,
      port: 22,
      username: config.sshUser,
      privateKey: config.sshKey,
    });
  });
}

/**
 * Execute SSH command
 */
function execSSH(ssh: SSHClient, command: string): Promise<string> {
  return new Promise((resolve, reject) => {
    ssh.exec(command, (err, stream) => {
      if (err) {
        reject(err);
        return;
      }

      let output = '';
      let errorOutput = '';

      stream
        .on('close', (code: number) => {
          if (code !== 0) {
            reject(new Error(`Command failed: ${errorOutput}`));
          } else {
            resolve(output);
          }
        })
        .on('data', (data: Buffer) => {
          output += data.toString();
        })
        .stderr.on('data', (data: Buffer) => {
          errorOutput += data.toString();
        });
    });
  });
}

/**
 * Create PostgreSQL database
 */
async function createPostgresDB(
  ssh: SSHClient,
  slug: string
): Promise<string> {
  const dbName = `${slug}_prod`;
  const dbUser = slug.replace(/-/g, '_');
  const dbPassword = generatePassword();

  // Create database and user
  await execSSH(
    ssh,
    `sudo -u postgres psql -c "CREATE DATABASE ${dbName};"`
  );

  await execSSH(
    ssh,
    `sudo -u postgres psql -c "CREATE USER ${dbUser} WITH PASSWORD '${dbPassword}';"`
  );

  await execSSH(
    ssh,
    `sudo -u postgres psql -c "GRANT ALL PRIVILEGES ON DATABASE ${dbName} TO ${dbUser};"`
  );

  return `postgresql://${dbUser}:${dbPassword}@localhost:5432/${dbName}`;
}

/**
 * Setup application on VPS
 */
async function setupApplication(
  ssh: SSHClient,
  slug: string,
  dbUrl: string
): Promise<void> {
  const appDir = `/var/www/${slug}`;

  // Create directory
  await execSSH(ssh, `mkdir -p ${appDir}`);

  // Clone repository
  const repoUrl = process.env.GITHUB_REPO_URL || 'https://github.com/yourusername/lumi-main.git';
  await execSSH(ssh, `cd ${appDir} && git clone ${repoUrl} .`);

  // Install dependencies
  await execSSH(ssh, `cd ${appDir}/apps/salon && pnpm install`);

  // Create .env file
  const envContent = `
DATABASE_URL="${dbUrl}"
NEXTAUTH_SECRET="${generatePassword()}"
NEXTAUTH_URL="https://${slug}.yourdomain.com"
ADMIN_API_URL="https://admin.yourdomain.com"
  `.trim();

  await execSSH(ssh, `echo '${envContent}' > ${appDir}/apps/salon/.env`);

  // Build application
  await execSSH(ssh, `cd ${appDir}/apps/salon && pnpm build`);

  // Run migrations
  await execSSH(ssh, `cd ${appDir}/apps/salon && pnpm prisma migrate deploy`);
}

/**
 * Configure Nginx
 */
async function configureNginx(ssh: SSHClient, slug: string): Promise<void> {
  const port = 3000 + Math.floor(Math.random() * 1000); // Random port
  const domain = `${slug}.yourdomain.com`; // TODO: use actual domain

  const nginxConfig = `
server {
    listen 80;
    server_name ${domain};

    location / {
        proxy_pass http://localhost:${port};
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host $host;
        proxy_cache_bypass $http_upgrade;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
    }
}
  `.trim();

  await execSSH(
    ssh,
    `echo '${nginxConfig}' | sudo tee /etc/nginx/sites-available/${slug}`
  );

  await execSSH(
    ssh,
    `sudo ln -sf /etc/nginx/sites-available/${slug} /etc/nginx/sites-enabled/${slug}`
  );

  await execSSH(ssh, `sudo nginx -t && sudo nginx -s reload`);

  // Store port for PM2
  await execSSH(ssh, `echo ${port} > /var/www/${slug}/.port`);
}

/**
 * Start application with PM2
 */
async function startApplication(ssh: SSHClient, slug: string): Promise<void> {
  const appDir = `/var/www/${slug}/apps/salon`;
  const port = await execSSH(ssh, `cat /var/www/${slug}/.port`);

  const pm2Config = {
    name: slug,
    cwd: appDir,
    script: 'pnpm',
    args: 'start',
    env: {
      PORT: port.trim(),
      NODE_ENV: 'production',
    },
  };

  await execSSH(
    ssh,
    `cd ${appDir} && pm2 start '${JSON.stringify(pm2Config)}'`
  );

  await execSSH(ssh, `pm2 save`);
}

/**
 * Generate secure password
 */
function generatePassword(length: number = 32): string {
  const chars =
    'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789!@#$%^&*';
  let password = '';
  for (let i = 0; i < length; i++) {
    password += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return password;
}

/**
 * Stop VPS application
 */
export async function stopVPSApp(companyId: string): Promise<void> {
  const company = await prisma.company.findUnique({
    where: { id: companyId },
  });

  if (!company || !company.vpsSshHost) {
    throw new Error('VPS configuration not found');
  }

  const ssh = await connectSSH({
    provider: company.vpsProvider as any || 'custom',
    sshHost: company.vpsSshHost,
    sshUser: company.vpsSshUser || 'root',
    sshKey: company.vpsSshKey || process.env.VPS_SSH_KEY || '',
  });

  await execSSH(ssh, `pm2 stop ${company.slug}`);
  ssh.end();

  await prisma.company.update({
    where: { id: companyId },
    data: {
      deploymentStage: 'PROD_SUSPENDED',
    },
  });
}

/**
 * Restart VPS application
 */
export async function restartVPSApp(companyId: string): Promise<void> {
  const company = await prisma.company.findUnique({
    where: { id: companyId },
  });

  if (!company || !company.vpsSshHost) {
    throw new Error('VPS configuration not found');
  }

  const ssh = await connectSSH({
    provider: company.vpsProvider as any || 'custom',
    sshHost: company.vpsSshHost,
    sshUser: company.vpsSshUser || 'root',
    sshKey: company.vpsSshKey || process.env.VPS_SSH_KEY || '',
  });

  await execSSH(ssh, `pm2 restart ${company.slug}`);
  ssh.end();
}
