/**
 * Tenant resolution from requests
 */

import type { Tenant } from '@lumi/shared-types';

export type TenantResolutionStrategy = 'subdomain' | 'domain' | 'header' | 'path';

export interface TenantResolverConfig {
  strategy: TenantResolutionStrategy[];
  baseDomain?: string;
  headerName?: string;
}

export interface TenantResolverResult {
  tenantSlug?: string;
  strategy?: TenantResolutionStrategy;
}

/**
 * Resolves tenant from various sources
 */
export class TenantResolver {
  constructor(private config: TenantResolverConfig) {}

  /**
   * Извлекает slug тенанта из запроса
   */
  resolve(request: {
    hostname: string;
    headers: Record<string, string | undefined>;
    pathname: string;
  }): TenantResolverResult {
    for (const strategy of this.config.strategy) {
      const result = this.resolveByStrategy(strategy, request);
      if (result.tenantSlug) {
        return result;
      }
    }

    return {};
  }

  private resolveByStrategy(
    strategy: TenantResolutionStrategy,
    request: {
      hostname: string;
      headers: Record<string, string | undefined>;
      pathname: string;
    }
  ): TenantResolverResult {
    switch (strategy) {
      case 'subdomain':
        return this.resolveFromSubdomain(request.hostname);
      case 'domain':
        return this.resolveFromDomain(request.hostname);
      case 'header':
        return this.resolveFromHeader(request.headers);
      case 'path':
        return this.resolveFromPath(request.pathname);
      default:
        return {};
    }
  }

  /**
   * Извлекает tenant из поддомена (salon.lumi.app -> salon)
   */
  private resolveFromSubdomain(hostname: string): TenantResolverResult {
    if (!this.config.baseDomain) {
      return {};
    }

    // Убираем www если есть
    const cleanHostname = hostname.replace(/^www\./, '');

    // Проверяем, является ли это поддоменом базового домена
    if (!cleanHostname.endsWith(`.${this.config.baseDomain}`)) {
      return {};
    }

    // Извлекаем поддомен
    const subdomain = cleanHostname.replace(`.${this.config.baseDomain}`, '');

    // Игнорируем некоторые системные поддомены
    if (['www', 'admin', 'api', 'app'].includes(subdomain)) {
      return {};
    }

    return {
      tenantSlug: subdomain,
      strategy: 'subdomain',
    };
  }

  /**
   * Извлекает tenant из кастомного домена
   */
  private resolveFromDomain(hostname: string): TenantResolverResult {
    // Кастомный домен - нужно искать в БД
    // Здесь только возвращаем hostname для дальнейшего поиска
    if (this.config.baseDomain && !hostname.endsWith(this.config.baseDomain)) {
      return {
        tenantSlug: hostname, // Будет заменено на реальный slug после lookup
        strategy: 'domain',
      };
    }

    return {};
  }

  /**
   * Извлекает tenant из заголовка
   */
  private resolveFromHeader(
    headers: Record<string, string | undefined>
  ): TenantResolverResult {
    const headerName = this.config.headerName || 'x-tenant-slug';
    const tenantSlug = headers[headerName.toLowerCase()];

    if (tenantSlug) {
      return {
        tenantSlug,
        strategy: 'header',
      };
    }

    return {};
  }

  /**
   * Извлекает tenant из пути (/t/salon/dashboard)
   */
  private resolveFromPath(pathname: string): TenantResolverResult {
    const match = pathname.match(/^\/t\/([^\/]+)/);

    if (match) {
      return {
        tenantSlug: match[1],
        strategy: 'path',
      };
    }

    return {};
  }
}

/**
 * Validates tenant slug format
 */
export function isValidTenantSlug(slug: string): boolean {
  // Only lowercase letters, numbers, and hyphens
  // Must start with a letter
  // Must be between 3 and 63 characters
  const regex = /^[a-z][a-z0-9-]{2,62}$/;
  return regex.test(slug);
}

/**
 * Generates a tenant slug from a name
 */
export function generateTenantSlug(name: string): string {
  return name
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, '') // Remove special characters
    .replace(/\s+/g, '-') // Replace spaces with hyphens
    .replace(/-+/g, '-') // Replace multiple hyphens with single
    .replace(/^-|-$/g, '') // Remove leading/trailing hyphens
    .substring(0, 63); // Limit length
}
