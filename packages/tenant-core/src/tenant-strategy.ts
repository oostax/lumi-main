/**
 * Tenant isolation strategies
 */

import type { TenantPlan, TenantStrategy } from '@lumi/shared-types';

export interface TenantStrategyConfig {
  shared: {
    maxTenantsPerDatabase: number;
    enableRLS: boolean;
  };
  schema: {
    maxTenantsPerDatabase: number;
  };
  dedicated: {
    minPlan: TenantPlan;
  };
}

export const DEFAULT_STRATEGY_CONFIG: TenantStrategyConfig = {
  shared: {
    maxTenantsPerDatabase: 100,
    enableRLS: true,
  },
  schema: {
    maxTenantsPerDatabase: 50,
  },
  dedicated: {
    minPlan: 'enterprise',
  },
};

/**
 * Определяет стратегию изоляции для тенанта на основе плана и нагрузки
 */
export class TenantStrategySelector {
  constructor(private config: TenantStrategyConfig = DEFAULT_STRATEGY_CONFIG) {}

  /**
   * Выбирает оптимальную стратегию для нового тенанта
   */
  selectStrategy(
    plan: TenantPlan,
    estimatedMonthlyAppointments: number = 0
  ): TenantStrategy {
    // Enterprise клиенты всегда получают dedicated DB
    if (plan === 'enterprise') {
      return 'dedicated';
    }

    // Pro клиенты с высокой нагрузкой получают dedicated или schema
    if (plan === 'pro' && estimatedMonthlyAppointments > 10000) {
      return 'dedicated';
    }

    if (plan === 'pro' && estimatedMonthlyAppointments > 1000) {
      return 'schema';
    }

    // Basic клиенты и Pro с малой нагрузкой используют shared DB
    return 'shared';
  }

  /**
   * Определяет, нужна ли миграция стратегии
   */
  shouldMigrateStrategy(
    currentStrategy: TenantStrategy,
    currentPlan: TenantPlan,
    newPlan: TenantPlan,
    monthlyAppointments: number
  ): { shouldMigrate: boolean; newStrategy?: TenantStrategy } {
    const optimalStrategy = this.selectStrategy(newPlan, monthlyAppointments);

    // Проверяем, нужна ли миграция
    if (currentStrategy === optimalStrategy) {
      return { shouldMigrate: false };
    }

    // Миграция с shared на schema/dedicated при апгрейде
    if (currentStrategy === 'shared' && optimalStrategy !== 'shared') {
      return { shouldMigrate: true, newStrategy: optimalStrategy };
    }

    // Миграция с schema на dedicated при высокой нагрузке
    if (currentStrategy === 'schema' && optimalStrategy === 'dedicated') {
      return { shouldMigrate: true, newStrategy: optimalStrategy };
    }

    // Даунгрейд не рекомендуется, но возможен
    return { shouldMigrate: false };
  }

  /**
   * Получает конфигурацию для стратегии
   */
  getStrategyConfig(strategy: TenantStrategy) {
    return this.config[strategy];
  }
}

/**
 * Database naming utilities
 */
export class TenantDatabaseNaming {
  /**
   * Генерирует имя базы данных для dedicated стратегии
   */
  static getDedicatedDatabaseName(tenantSlug: string): string {
    return `tenant_${tenantSlug}`;
  }

  /**
   * Генерирует имя схемы для schema стратегии
   */
  static getSchemaName(tenantSlug: string): string {
    return `tenant_${tenantSlug}`;
  }

  /**
   * Генерирует connection string для тенанта
   */
  static getConnectionString(
    baseUrl: string,
    strategy: TenantStrategy,
    tenantSlug: string
  ): string {
    const url = new URL(baseUrl);

    if (strategy === 'dedicated') {
      // Заменяем имя базы данных
      const dbName = this.getDedicatedDatabaseName(tenantSlug);
      const pathParts = url.pathname.split('/');
      pathParts[pathParts.length - 1] = dbName;
      url.pathname = pathParts.join('/');
    } else if (strategy === 'schema') {
      // Добавляем параметр схемы
      url.searchParams.set('schema', this.getSchemaName(tenantSlug));
    } else {
      // Shared - добавляем параметр для RLS
      url.searchParams.set('application_name', `tenant_${tenantSlug}`);
    }

    return url.toString();
  }
}
