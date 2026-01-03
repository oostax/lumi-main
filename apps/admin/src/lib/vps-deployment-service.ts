/**
 * Сервис для деплоя на VPS через SSH
 */

import 'server-only';
import { Client } from 'ssh2';
import { decrypt } from './encryption';

export interface VPSConfig {
  host: string;
  user: string;
  sshKey?: string; // Незашифрованный ключ (будет расшифрован если зашифрован)
  password?: string; // Альтернатива SSH-ключу: пароль для авторизации
  port?: number; // Порт SSH (по умолчанию 22)
  baseUrl: string;
  databaseUrl: string;
  companySlug: string;
  installPackages?: {
    node?: boolean;
    postgres?: boolean;
    pm2?: boolean;
    nginx?: boolean;
  };
}

export interface DeploymentResult {
  success: boolean;
  message: string;
  logs: string[];
  error?: string;
}

export class VPSDeploymentService {
  /**
   * Выполняет команду на удаленном сервере через SSH
   */
  private async executeSSHCommand(
    config: { host: string; user: string; sshKey?: string; password?: string; port?: number },
    command: string
  ): Promise<{ stdout: string; stderr: string; code: number }> {
    return new Promise((resolve, reject) => {
      const conn = new Client();
      const logs: string[] = [];
      let stdout = '';
      let stderr = '';

      conn.on('ready', () => {
        conn.exec(command, (err, stream) => {
          if (err) {
            conn.end();
            return reject(err);
          }

          stream
            .on('close', (code: number) => {
              conn.end();
              resolve({ stdout, stderr, code });
            })
            .on('data', (data: Buffer) => {
              const output = data.toString();
              stdout += output;
              logs.push(output);
            })
            .stderr.on('data', (data: Buffer) => {
              const error = data.toString();
              stderr += error;
              logs.push(`ERROR: ${error}`);
            });
        });
      });

      conn.on('error', (err) => {
        reject(err);
      });

      // Подключаемся к серверу
      conn.connect({
        host: config.host,
        port: config.port ?? 22,
        username: config.user,
        ...(config.sshKey
          ? { privateKey: config.sshKey }
          : config.password
          ? { password: config.password }
          : {}),
        readyTimeout: 20000,
      });
    });
  }

  /**
   * Загружает файл на удаленный сервер через SCP
   */
  private async uploadFile(
    config: { host: string; user: string; sshKey: string },
    localPath: string,
    remotePath: string
  ): Promise<void> {
    // Для загрузки файлов через SSH нужно использовать scp или sftp
    // Здесь упрощенная версия через команду cat
    // В production лучше использовать библиотеку ssh2-sftp-client
    const fs = await import('fs/promises');
    const fileContent = await fs.readFile(localPath, 'utf-8');
    const base64Content = Buffer.from(fileContent).toString('base64');

    const command = `mkdir -p $(dirname ${remotePath}) && echo "${base64Content}" | base64 -d > ${remotePath}`;
    const result = await this.executeSSHCommand(config, command);

    if (result.code !== 0) {
      throw new Error(`Failed to upload file: ${result.stderr}`);
    }
  }

  /**
   * Деплоит приложение на VPS
   */
  async deploy(config: VPSConfig): Promise<DeploymentResult> {
    const logs: string[] = [];
    let decryptedSshKey: string | undefined;

    try {
      // Пытаемся расшифровать SSH ключ (если он зашифрован)
      // Если не получается, считаем что ключ уже в открытом виде
      if (config.sshKey) {
        try {
          decryptedSshKey = decrypt(config.sshKey);
          logs.push('🔓 SSH key decrypted successfully');
        } catch {
          // Ключ не зашифрован, используем как есть
          decryptedSshKey = config.sshKey;
          logs.push('🔑 Using SSH key as-is (not encrypted)');
        }
      } else {
        logs.push('🔐 SSH key not provided, will use password authentication');
      }
    } catch (error) {
      return {
        success: false,
        message: 'Failed to process SSH key',
        logs,
        error: error instanceof Error ? error.message : String(error),
      };
    }

    const sshConfig = {
      host: config.host,
      user: config.user,
      sshKey: decryptedSshKey,
      password: config.password,
      port: config.port,
    };

    try {
      logs.push('🔌 Connecting to VPS server...');
      // Тест подключения
      await this.executeSSHCommand(sshConfig, 'echo "Connection test"');

      // Установка пакетов на голом сервере
      if (config.installPackages) {
        logs.push('📦 Checking and installing system packages...');
        
        // Определяем дистрибутив Linux
        const distroCheck = await this.executeSSHCommand(sshConfig, 'cat /etc/os-release | grep "^ID=" | cut -d "=" -f 2 | tr -d \'"\'');
        const distro = distroCheck.stdout.trim().toLowerCase();
        
        logs.push(`🔍 Detected OS: ${distro}`);

        // Обновление пакетного менеджера
        if (distro === 'ubuntu' || distro === 'debian') {
          logs.push('🔄 Updating package manager (apt)...');
          await this.executeSSHCommand(sshConfig, 'sudo apt-get update -y');
        } else if (distro === 'centos' || distro === 'rhel' || distro === 'fedora') {
          logs.push('🔄 Updating package manager (yum/dnf)...');
          await this.executeSSHCommand(sshConfig, 'sudo yum update -y || sudo dnf update -y');
        }

        // Установка Node.js
        if (config.installPackages.node) {
          logs.push('📦 Installing Node.js 20.x...');
          const nodeCheck = await this.executeSSHCommand(sshConfig, 'node --version || echo "not_installed"');
          if (nodeCheck.stdout.includes('not_installed')) {
            if (distro === 'ubuntu' || distro === 'debian') {
              await this.executeSSHCommand(sshConfig, 'curl -fsSL https://deb.nodesource.com/setup_20.x | sudo -E bash -');
              await this.executeSSHCommand(sshConfig, 'sudo apt-get install -y nodejs');
            } else if (distro === 'centos' || distro === 'rhel' || distro === 'fedora') {
              await this.executeSSHCommand(sshConfig, 'curl -fsSL https://rpm.nodesource.com/setup_20.x | sudo bash -');
              await this.executeSSHCommand(sshConfig, 'sudo yum install -y nodejs || sudo dnf install -y nodejs');
            }
            logs.push('✅ Node.js installed');
          } else {
            logs.push(`✅ Node.js already installed: ${nodeCheck.stdout.trim()}`);
          }
        }

        // Установка PostgreSQL
        if (config.installPackages.postgres) {
          logs.push('📦 Installing PostgreSQL...');
          const pgCheck = await this.executeSSHCommand(sshConfig, 'psql --version || echo "not_installed"');
          if (pgCheck.stdout.includes('not_installed')) {
            if (distro === 'ubuntu' || distro === 'debian') {
              await this.executeSSHCommand(sshConfig, 'sudo apt-get install -y postgresql postgresql-contrib');
              await this.executeSSHCommand(sshConfig, 'sudo systemctl start postgresql');
              await this.executeSSHCommand(sshConfig, 'sudo systemctl enable postgresql');
            } else if (distro === 'centos' || distro === 'rhel' || distro === 'fedora') {
              await this.executeSSHCommand(sshConfig, 'sudo yum install -y postgresql-server postgresql-contrib || sudo dnf install -y postgresql-server postgresql-contrib');
              await this.executeSSHCommand(sshConfig, 'sudo postgresql-setup --initdb || sudo postgresql-setup initdb');
              await this.executeSSHCommand(sshConfig, 'sudo systemctl start postgresql');
              await this.executeSSHCommand(sshConfig, 'sudo systemctl enable postgresql');
            }
            logs.push('✅ PostgreSQL installed');
          } else {
            logs.push(`✅ PostgreSQL already installed: ${pgCheck.stdout.trim()}`);
          }
        }

        // Установка PM2
        if (config.installPackages.pm2) {
          logs.push('📦 Installing PM2...');
          const pm2Check = await this.executeSSHCommand(sshConfig, 'pm2 --version || echo "not_installed"');
          if (pm2Check.stdout.includes('not_installed')) {
            await this.executeSSHCommand(sshConfig, 'sudo npm install -g pm2');
            logs.push('✅ PM2 installed');
          } else {
            logs.push(`✅ PM2 already installed: ${pm2Check.stdout.trim()}`);
          }
        }

        // Установка Git
        logs.push('📦 Installing Git...');
        const gitCheck = await this.executeSSHCommand(sshConfig, 'git --version || echo "not_installed"');
        if (gitCheck.stdout.includes('not_installed')) {
          if (distro === 'ubuntu' || distro === 'debian') {
            await this.executeSSHCommand(sshConfig, 'sudo apt-get install -y git');
          } else if (distro === 'centos' || distro === 'rhel' || distro === 'fedora') {
            await this.executeSSHCommand(sshConfig, 'sudo yum install -y git || sudo dnf install -y git');
          }
          logs.push('✅ Git installed');
        } else {
          logs.push(`✅ Git already installed: ${gitCheck.stdout.trim()}`);
        }

        // Установка Nginx
        if (config.installPackages.nginx) {
          logs.push('📦 Installing Nginx...');
          const nginxCheck = await this.executeSSHCommand(sshConfig, 'nginx -v || echo "not_installed"');
          if (nginxCheck.stdout.includes('not_installed')) {
            if (distro === 'ubuntu' || distro === 'debian') {
              await this.executeSSHCommand(sshConfig, 'sudo apt-get install -y nginx');
            } else if (distro === 'centos' || distro === 'rhel' || distro === 'fedora') {
              await this.executeSSHCommand(sshConfig, 'sudo yum install -y nginx || sudo dnf install -y nginx');
            }
            await this.executeSSHCommand(sshConfig, 'sudo systemctl start nginx');
            await this.executeSSHCommand(sshConfig, 'sudo systemctl enable nginx');
            logs.push('✅ Nginx installed');
          } else {
            logs.push(`✅ Nginx already installed: ${nginxCheck.stdout.trim()}`);
          }
        }
      }

      logs.push('📁 Creating directories...');
      await this.executeSSHCommand(
        sshConfig,
        'mkdir -p /var/www/salon-app && mkdir -p /var/www/salon-app/public/uploads && mkdir -p /var/log/salon-app'
      );

      logs.push('📦 Cloning repository...');
      // Клонируем репозиторий (нужно настроить доступ к репозиторию на сервере)
      const repoUrl = process.env.SALON_APP_REPO_URL || 'https://github.com/your-org/salon_app.git';
      await this.executeSSHCommand(
        sshConfig,
        `cd /var/www/salon-app && [ -d .git ] && git pull || git clone ${repoUrl} .`
      );

      logs.push('📦 Installing dependencies...');
      await this.executeSSHCommand(
        sshConfig,
        'cd /var/www/salon-app && npm install --production'
      );

      logs.push('⚙️ Configuring environment...');
      // Создаем .env файл
      const envContent = `DATABASE_URL="${config.databaseUrl}"
NEXTAUTH_SECRET="${generateRandomSecret()}"
NEXTAUTH_URL="${config.baseUrl}"
STORAGE_TYPE="local"
STORAGE_PATH="/var/www/salon-app/public/uploads"
NEXT_PUBLIC_APP_URL="${config.baseUrl}"
NODE_ENV=production
PORT=3000
`;

      // Сохраняем .env файл через временный файл
      const envBase64 = Buffer.from(envContent).toString('base64');
      await this.executeSSHCommand(
        sshConfig,
        `cd /var/www/salon-app && echo "${envBase64}" | base64 -d > .env`
      );

      logs.push('🔧 Generating Prisma Client...');
      await this.executeSSHCommand(
        sshConfig,
        'cd /var/www/salon-app && npx prisma generate'
      );

      logs.push('🔄 Applying database migrations...');
      await this.executeSSHCommand(
        sshConfig,
        `cd /var/www/salon-app && DATABASE_URL="${config.databaseUrl}" npx prisma migrate deploy`
      );

      logs.push('🏗️ Building application...');
      await this.executeSSHCommand(
        sshConfig,
        'cd /var/www/salon-app && npm run build'
      );

      logs.push('🔧 Setting up PM2...');
      // Создаем ecosystem.config.js
      const ecosystemConfig = `module.exports = {
  apps: [{
    name: 'salon-app-${config.companySlug}',
    script: 'node_modules/next/dist/bin/next',
    args: 'start -p 3000',
    cwd: '/var/www/salon-app',
    instances: 1,
    autorestart: true,
    watch: false,
    max_memory_restart: '1G',
    env: {
      NODE_ENV: 'production',
      PORT: 3000
    }
  }]
};
`;

      const ecosystemBase64 = Buffer.from(ecosystemConfig).toString('base64');
      await this.executeSSHCommand(
        sshConfig,
        `cd /var/www/salon-app && echo "${ecosystemBase64}" | base64 -d > ecosystem.config.js`
      );

      logs.push('▶️ Starting application with PM2...');
      await this.executeSSHCommand(
        sshConfig,
        'cd /var/www/salon-app && pm2 delete salon-app-' + config.companySlug + ' || true && pm2 start ecosystem.config.js && pm2 save'
      );

      logs.push('✅ Deployment completed successfully!');

      return {
        success: true,
        message: 'Deployment completed successfully',
        logs,
      };
    } catch (error) {
      logs.push(`❌ Deployment failed: ${error instanceof Error ? error.message : String(error)}`);
      return {
        success: false,
        message: 'Deployment failed',
        logs,
        error: error instanceof Error ? error.message : String(error),
      };
    }
  }

  /**
   * Проверяет доступность сервера
   */
  async checkServerHealth(config: VPSConfig): Promise<boolean> {
    try {
      let decryptedSshKey: string | undefined;
      if (config.sshKey) {
        try {
          decryptedSshKey = decrypt(config.sshKey);
        } catch {
          decryptedSshKey = config.sshKey;
        }
      }

      const result = await this.executeSSHCommand(
        {
          host: config.host,
          user: config.user,
          sshKey: decryptedSshKey,
          password: config.password,
          port: config.port,
        },
        'echo "OK"'
      );
      return result.code === 0;
    } catch (error) {
      return false;
    }
  }
}

function generateRandomSecret(): string {
  return require('crypto').randomBytes(32).toString('base64');
}

