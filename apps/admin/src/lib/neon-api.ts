/**
 * Neon API integration for managing tenant databases
 * https://neon.tech/docs/reference/api-reference
 */

export interface NeonProject {
  id: string;
  name: string;
  active_time: number;
  cpu_used_sec: number;
  compute_time_seconds: number;
  org_id: string;
  created_at: string;
}

export interface NeonDatabase {
  id: string;
  name: string;
  owner_name: string;
  created_at: string;
}

export interface NeonRole {
  name: string;
  password: string;
}

export interface NeonConnectionString {
  connection_string: string;
}

export class NeonAPI {
  private apiKey: string;
  private baseUrl = 'https://console.neon.tech/api/v2';

  constructor(apiKey: string) {
    if (!apiKey) {
      throw new Error('Neon API key is required');
    }
    this.apiKey = apiKey;
  }

  /**
   * Creates a new database in a Neon project
   */
  async createDatabase(params: {
    projectId: string;
    databaseName: string;
    ownerName?: string; // If not provided, uses default role
  }): Promise<NeonDatabase> {
    const url = `${this.baseUrl}/projects/${params.projectId}/databases`;

    const response = await fetch(url, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${this.apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        database: {
          name: params.databaseName,
          ...(params.ownerName && { owner_name: params.ownerName }),
        },
      }),
    });

    if (!response.ok) {
      const error = await response.json().catch(() => ({ error: response.statusText }));
      throw new Error(`Neon API error: ${JSON.stringify(error)}`);
    }

    const data = await response.json();
    return data.database;
  }

  /**
   * Gets list of databases in a project
   */
  async getDatabases(projectId: string): Promise<NeonDatabase[]> {
    const url = `${this.baseUrl}/projects/${projectId}/databases`;

    const response = await fetch(url, {
      headers: {
        Authorization: `Bearer ${this.apiKey}`,
      },
    });

    if (!response.ok) {
      throw new Error(`Failed to get databases: ${response.statusText}`);
    }

    const data = await response.json();
    return data.databases || [];
  }

  /**
   * Deletes a database
   */
  async deleteDatabase(projectId: string, databaseId: string): Promise<void> {
    const url = `${this.baseUrl}/projects/${projectId}/databases/${databaseId}`;

    const response = await fetch(url, {
      method: 'DELETE',
      headers: {
        Authorization: `Bearer ${this.apiKey}`,
      },
    });

    if (!response.ok) {
      throw new Error(`Failed to delete database: ${response.statusText}`);
    }
  }

  /**
   * Creates a new role (user) in the project
   */
  async createRole(params: {
    projectId: string;
    roleName: string;
  }): Promise<NeonRole> {
    const url = `${this.baseUrl}/projects/${params.projectId}/roles`;

    const response = await fetch(url, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${this.apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        role: {
          name: params.roleName,
        },
      }),
    });

    if (!response.ok) {
      const error = await response.json().catch(() => ({ error: response.statusText }));
      throw new Error(`Failed to create role: ${JSON.stringify(error)}`);
    }

    const data = await response.json();
    return data.role;
  }

  /**
   * Gets connection string for a specific role and database
   */
  async getConnectionString(params: {
    projectId: string;
    databaseName: string;
    roleName: string;
  }): Promise<string> {
    const url = `${this.baseUrl}/projects/${params.projectId}/connection_string`;

    const response = await fetch(url, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${this.apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        database: params.databaseName,
        role: params.roleName,
      }),
    });

    if (!response.ok) {
      throw new Error(`Failed to get connection string: ${response.statusText}`);
    }

    const data = await response.json();
    return data.connection_string;
  }

  /**
   * Gets list of roles (users) in the project
   */
  async getRoles(projectId: string): Promise<NeonRole[]> {
    const url = `${this.baseUrl}/projects/${projectId}/roles`;

    const response = await fetch(url, {
      headers: {
        Authorization: `Bearer ${this.apiKey}`,
      },
    });

    if (!response.ok) {
      throw new Error(`Failed to get roles: ${response.statusText}`);
    }

    const data = await response.json();
    return data.roles || [];
  }

  /**
   * Complete flow: create database and return connection string
   * Works with Neon Free plan (no custom roles)
   */
  async setupTenantDatabase(params: {
    projectId: string;
    tenantSlug: string; // e.g., "company-slug"
  }): Promise<{
    databaseId: string;
    databaseName: string;
    connectionString: string;
    roleName: string;
  }> {
    const databaseName = `tenant_${params.tenantSlug}`.replace(/-/g, '_');
    const roleName = 'neon_superuser'; // Use default role for Free plan

    try {
      // Create database with default owner
      const database = await this.createDatabase({
        projectId: params.projectId,
        databaseName,
        ownerName: 'neon_superuser', // Default role
      });

      // Get connection string with default role
      const connectionString = await this.getConnectionString({
        projectId: params.projectId,
        databaseName,
        roleName,
      });

      return {
        databaseId: database.id,
        databaseName: database.name,
        connectionString,
        roleName,
      };
    } catch (error) {
      console.error('Failed to setup tenant database:', error);
      throw error;
    }
  }
}

/**
 * Factory function to create NeonAPI instance
 */
export function createNeonAPI(apiKey?: string): NeonAPI {
  const key = apiKey || process.env.NEON_API_KEY;
  if (!key) {
    throw new Error('NEON_API_KEY environment variable or apiKey parameter is required');
  }
  return new NeonAPI(key);
}
