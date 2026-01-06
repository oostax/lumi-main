/**
 * Интеграция с Vercel API для управления деплоями
 */

export interface VercelProject {
  id: string;
  name: string;
  accountId: string;
  updatedAt: number;
  createdAt: number;
  target?: string;
  alias?: string[];
}

export interface VercelDeployment {
  uid: string;
  name: string;
  url: string;
  state: 'BUILDING' | 'ERROR' | 'INITIALIZING' | 'QUEUED' | 'READY' | 'CANCELED';
  type: 'LAMBDAS';
  createdAt: number;
  buildingAt?: number;
  readyAt?: number;
}

export interface VercelEnvVar {
  type: 'system' | 'secret' | 'encrypted' | 'plain';
  id: string;
  key: string;
  value: string;
  target: ('production' | 'preview' | 'development')[];
  gitBranch?: string;
  configurationId?: string;
  updatedAt?: number;
  createdAt?: number;
}

const DEFAULT_VERCEL_DEPLOY_WAIT_TIMEOUT_MS = (() => {
  const raw = process.env.VERCEL_DEPLOY_WAIT_TIMEOUT_MS;
  if (!raw) return 4 * 60 * 1000; // 4 минуты по умолчанию
  const parsed = Number.parseInt(raw, 10);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : 4 * 60 * 1000;
})();

export class VercelAPI {
  private token: string;
  private teamId?: string;
  private baseUrl = 'https://api.vercel.com';

  constructor(token: string, teamId?: string) {
    this.token = token;
    this.teamId = teamId;
  }

  /**
   * Проверяет валидность токена и возвращает пользователя
   */
  async getUser(): Promise<{ user: { id: string; email?: string; name?: string } }> {
    const url = this.teamId
      ? `${this.baseUrl}/v2/user?teamId=${this.teamId}`
      : `${this.baseUrl}/v2/user`;

    const response = await fetch(url, {
      headers: { Authorization: `Bearer ${this.token}` },
    });

    if (!response.ok) {
      const error = await response.json().catch(() => ({ error: response.statusText }));
      throw new Error(`Vercel token invalid or insufficient: ${JSON.stringify(error)}`);
    }
    return response.json();
  }

  /**
   * Получает список проектов (первую страницу, limit по умолчанию 100)
   */
  async getProjects(params?: { limit?: number; from?: number }): Promise<VercelProject[]> {
    const search = new URLSearchParams();
    if (params?.limit) search.append('limit', params.limit.toString());
    if (params?.from) search.append('from', params.from.toString());

    const url = this.teamId
      ? `${this.baseUrl}/v9/projects?teamId=${this.teamId}&${search.toString()}`
      : `${this.baseUrl}/v9/projects?${search.toString()}`;

    const response = await fetch(url, {
      headers: { Authorization: `Bearer ${this.token}` },
    });

    if (!response.ok) {
      throw new Error(`Failed to list projects: ${response.statusText}`);
    }

    const data = await response.json();
    return data.projects || [];
  }

  /**
   * Находит проект по имени (в пределах первой страницы)
   */
  async findProjectByName(name: string): Promise<VercelProject | undefined> {
    const projects = await this.getProjects({ limit: 100 });
    return projects.find((p) => p.name === name);
  }
  /**
   * Создает новый проект на Vercel
   */
  async createProject(params: {
    name: string;
    framework?: string;
    gitRepository?: {
      type: 'github' | 'gitlab' | 'bitbucket';
      repo: string; // "owner/repo"
      branch?: string;
    };
    rootDirectory?: string; // e.g. "apps/salon" for monorepo
  }): Promise<VercelProject> {
    const url = this.teamId
      ? `${this.baseUrl}/v9/projects?teamId=${this.teamId}`
      : `${this.baseUrl}/v9/projects`;

    const response = await fetch(url, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${this.token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        name: params.name,
        framework: params.framework || 'nextjs',
        ...(params.gitRepository && {
          gitRepository: {
            type: params.gitRepository.type,
            repo: params.gitRepository.repo,
            ...(params.gitRepository.branch && {
              branch: params.gitRepository.branch,
            }),
          },
        }),
        ...(params.rootDirectory && {
          rootDirectory: params.rootDirectory,
        }),
      }),
    });

    if (!response.ok) {
      const error = await response.json().catch(() => ({ error: response.statusText }));
      throw new Error(`Vercel API error: ${JSON.stringify(error)}`);
    }

    return response.json();
  }

  /**
   * Получает информацию о проекте
   */
  async getProject(projectId: string): Promise<VercelProject> {
    const url = this.teamId
      ? `${this.baseUrl}/v9/projects/${projectId}?teamId=${this.teamId}`
      : `${this.baseUrl}/v9/projects/${projectId}`;

    const response = await fetch(url, {
      headers: {
        Authorization: `Bearer ${this.token}`,
      },
    });

    if (!response.ok) {
      throw new Error(`Failed to get project: ${response.statusText}`);
    }

    return response.json();
  }

  /**
   * Получает production URL проекта из его конфигурации
   * Пытается извлечь productionUrl из targets или из последнего deployment
   */
  async getProjectProductionUrl(projectId: string): Promise<string | undefined> {
    try {
      const project = await this.getProject(projectId);
      
      // Проверяем наличие productionUrl в объекте проекта
      if ((project as any).productionUrl) {
        return (project as any).productionUrl;
      }
      
      // Если есть targets, проверяем первый target с productionUrl
      if ((project as any).targets && Array.isArray((project as any).targets)) {
        const targetWithUrl = (project as any).targets.find(
          (t: any) => t.productionUrl
        );
        if (targetWithUrl) {
          return targetWithUrl.productionUrl;
        }
      }
      
      // Fallback: получаем последний production deployment
      const deployments = await this.getDeployments(projectId, {
        limit: 1,
        target: 'production',
      });
      
      if (deployments.length > 0) {
        return deployments[0].url;
      }
      
      return undefined;
    } catch (err) {
      console.error('Failed to get project production URL:', err);
      return undefined;
    }
  }

  /**
   * Добавляет переменную окружения в проект
   */
  async addEnvironmentVariable(
    projectId: string,
    envVar: {
      key: string;
      value: string;
      type?: 'system' | 'secret' | 'encrypted' | 'plain';
      target: readonly ('production' | 'preview' | 'development')[];
      gitBranch?: string;
    }
  ): Promise<VercelEnvVar> {
    const url = this.teamId
      ? `${this.baseUrl}/v10/projects/${projectId}/env?teamId=${this.teamId}`
      : `${this.baseUrl}/v10/projects/${projectId}/env`;

    const response = await fetch(url, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${this.token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        key: envVar.key,
        value: envVar.value,
        type: envVar.type || 'encrypted',
        target: envVar.target,
        ...(envVar.gitBranch && { gitBranch: envVar.gitBranch }),
      }),
    });

    if (!response.ok) {
      const error = await response.json().catch(() => ({ error: response.statusText }));
      throw new Error(`Failed to add env var: ${JSON.stringify(error)}`);
    }

    return response.json();
  }

  /**
   * Получает список переменных окружения проекта
   */
  async getEnvironmentVariables(projectId: string): Promise<VercelEnvVar[]> {
    const url = this.teamId
      ? `${this.baseUrl}/v10/projects/${projectId}/env?teamId=${this.teamId}`
      : `${this.baseUrl}/v10/projects/${projectId}/env`;

    const response = await fetch(url, {
      headers: {
        Authorization: `Bearer ${this.token}`,
      },
    });

    if (!response.ok) {
      throw new Error(`Failed to get env vars: ${response.statusText}`);
    }

    const data = await response.json();
    return data.envs || [];
  }

  /**
   * Удаляет переменную окружения
   */
  async deleteEnvironmentVariable(projectId: string, envVarId: string): Promise<void> {
    const url = this.teamId
      ? `${this.baseUrl}/v10/projects/${projectId}/env/${envVarId}?teamId=${this.teamId}`
      : `${this.baseUrl}/v10/projects/${projectId}/env/${envVarId}`;

    const response = await fetch(url, {
      method: 'DELETE',
      headers: {
        Authorization: `Bearer ${this.token}`,
      },
    });

    if (!response.ok) {
      throw new Error(`Failed to delete env var: ${response.statusText}`);
    }
  }

  /**
   * Создает новый деплой
   */
  async createDeployment(
    projectId: string,
    params: {
      name: string;
      files: Record<string, string>;
      target?: 'production' | 'staging';
      env?: Record<string, string>;
    }
  ): Promise<VercelDeployment> {
    const url = this.teamId
      ? `${this.baseUrl}/v13/deployments?teamId=${this.teamId}`
      : `${this.baseUrl}/v13/deployments`;

    const response = await fetch(url, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${this.token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        name: params.name,
        project: projectId,
        files: params.files,
        target: params.target || 'production',
        ...(params.env && { env: params.env }),
      }),
    });

    if (!response.ok) {
      const error = await response.json().catch(() => ({ error: response.statusText }));
      throw new Error(`Failed to create deployment: ${JSON.stringify(error)}`);
    }

    return response.json();
  }

  /**
   * Получает список деплоев проекта
   */
  async getDeployments(
    projectId: string,
    options?: {
      limit?: number;
      target?: 'production' | 'staging';
      state?: string;
    }
  ): Promise<VercelDeployment[]> {
    const params = new URLSearchParams();
    if (options?.limit) params.append('limit', options.limit.toString());
    if (options?.target) params.append('target', options.target);
    if (options?.state) params.append('state', options.state);

    const url = this.teamId
      ? `${this.baseUrl}/v6/deployments?projectId=${projectId}&teamId=${this.teamId}&${params}`
      : `${this.baseUrl}/v6/deployments?projectId=${projectId}&${params}`;

    const response = await fetch(url, {
      headers: {
        Authorization: `Bearer ${this.token}`,
      },
    });

    if (!response.ok) {
      throw new Error(`Failed to get deployments: ${response.statusText}`);
    }

    const data = await response.json();
    return data.deployments || [];
  }

  /**
   * Получает информацию о конкретном деплое
   */
  async getDeployment(deploymentId: string): Promise<VercelDeployment> {
    const url = this.teamId
      ? `${this.baseUrl}/v13/deployments/${deploymentId}?teamId=${this.teamId}`
      : `${this.baseUrl}/v13/deployments/${deploymentId}`;

    const response = await fetch(url, {
      headers: {
        Authorization: `Bearer ${this.token}`,
      },
    });

    if (!response.ok) {
      throw new Error(`Failed to get deployment: ${response.statusText}`);
    }

    return response.json();
  }

  /**
   * Получает логи деплоя
   */
  async getDeploymentLogs(deploymentId: string): Promise<string> {
    const url = this.teamId
      ? `${this.baseUrl}/v2/deployments/${deploymentId}/events?teamId=${this.teamId}`
      : `${this.baseUrl}/v2/deployments/${deploymentId}/events`;

    const response = await fetch(url, {
      headers: {
        Authorization: `Bearer ${this.token}`,
      },
    });

    if (!response.ok) {
      throw new Error(`Failed to get deployment logs: ${response.statusText}`);
    }

    const logs: string[] = [];
    const reader = response.body?.getReader();
    if (!reader) {
      return '';
    }

    // Читаем поток логов
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      const chunk = new TextDecoder().decode(value);
      logs.push(chunk);
    }

    return logs.join('');
  }

  /**
   * Удаляет проект
   */
  async deleteProject(projectId: string): Promise<void> {
    const url = this.teamId
      ? `${this.baseUrl}/v9/projects/${projectId}?teamId=${this.teamId}`
      : `${this.baseUrl}/v9/projects/${projectId}`;

    const response = await fetch(url, {
      method: 'DELETE',
      headers: {
        Authorization: `Bearer ${this.token}`,
      },
    });

    if (!response.ok) {
      throw new Error(`Failed to delete project: ${response.statusText}`);
    }
  }

  /**
   * Проверяет статус деплоя
   */
  async checkDeploymentStatus(deploymentId: string): Promise<{
    state: VercelDeployment['state'] | string;
    url?: string;
    readyAt?: number;
  }> {
    const deployment: any = await this.getDeployment(deploymentId);
    // Vercel v13 deployments API в некоторых ответах использует поле
    // `readyState` вместо `state`. Поддерживаем оба варианта.
    const state: string =
      typeof deployment.readyState === 'string'
        ? deployment.readyState
        : typeof deployment.state === 'string'
          ? deployment.state
          : 'UNKNOWN';

    return {
      state,
      url: deployment.url,
      readyAt: deployment.readyAt,
    };
  }
}

/**
 * Ожидает, пока последний продакшн-деплой проекта не станет READY или ERROR/таймаут.
 */
export async function waitForDeploymentReady(params: {
  api: VercelAPI;
  projectId: string;
  deploymentId?: string;
  timeoutMs?: number;
  pollIntervalMs?: number;
}): Promise<{
  state: VercelDeployment['state'];
  deploymentId?: string;
  url?: string;
  readyAt?: number;
  timedOut: boolean;
  }> {
  const { api, projectId } = params;
  // Важно держаться ниже 300 секунд лимита Vercel для API-роутов,
  // поэтому по умолчанию ждём не более ~4 минут. При необходимости
  // таймаут можно переопределить через переменную окружения
  // VERCEL_DEPLOY_WAIT_TIMEOUT_MS или параметр функции.
  const timeoutMs = params.timeoutMs ?? DEFAULT_VERCEL_DEPLOY_WAIT_TIMEOUT_MS;
  const pollIntervalMs = params.pollIntervalMs ?? 5000; // 5 секунд

  const start = Date.now();
  let deploymentId = params.deploymentId;
  let lastState: VercelDeployment['state'] | string = 'QUEUED';
  let lastUrl: string | undefined;
  let lastReadyAt: number | undefined;

  while (Date.now() - start < timeoutMs) {
    // Если ещё нет deploymentId — пытаемся найти последний продакшн-деплой
    if (!deploymentId) {
      const deployments = await api.getDeployments(projectId, {
        limit: 1,
        target: 'production',
      });
      if (deployments.length === 0) {
        await new Promise((resolve) => setTimeout(resolve, pollIntervalMs));
        continue;
      }
      deploymentId = deployments[0].uid;
      lastState = deployments[0].state;
      lastUrl = deployments[0].url;
      lastReadyAt = deployments[0].readyAt;

      if (lastState === 'READY' || lastState === 'ERROR' || lastState === 'CANCELED') {
        return {
          state: lastState,
          deploymentId,
          url: lastUrl,
          readyAt: lastReadyAt,
          timedOut: false,
        };
      }
    }

    const status = await api.checkDeploymentStatus(deploymentId);
    lastState = status.state as any;
    lastUrl = status.url;
    lastReadyAt = status.readyAt;

    if (lastState === 'READY' || lastState === 'ERROR' || lastState === 'CANCELED') {
      return {
        state: lastState,
        deploymentId,
        url: lastUrl,
        readyAt: lastReadyAt,
        timedOut: false,
      };
    }

    await new Promise((resolve) => setTimeout(resolve, pollIntervalMs));
  }

  return {
    state: lastState as any,
    deploymentId,
    url: lastUrl,
    readyAt: lastReadyAt,
    timedOut: true,
  };
}

/**
 * Создает экземпляр VercelAPI из переменных окружения
 */
export function createVercelAPI(): VercelAPI {
  const token = process.env.VERCEL_TOKEN;
  if (!token) {
    throw new Error('VERCEL_TOKEN environment variable is required');
  }

  const teamId = process.env.VERCEL_TEAM_ID;
  return new VercelAPI(token, teamId);
}



