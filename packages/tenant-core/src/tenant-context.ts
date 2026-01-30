/**
 * Tenant context management
 */

import type { TenantContext } from '@lumi/shared-types';

/**
 * Async local storage for tenant context (Node.js)
 */
let asyncLocalStorage: any;

if (typeof AsyncLocalStorage !== 'undefined') {
  asyncLocalStorage = new AsyncLocalStorage<TenantContext>();
}

/**
 * Gets current tenant context from async storage
 */
export function getCurrentTenantContext(): TenantContext | undefined {
  if (!asyncLocalStorage) {
    return undefined;
  }
  return asyncLocalStorage.getStore();
}

/**
 * Runs a function with tenant context
 */
export function runWithTenantContext<T>(
  context: TenantContext,
  fn: () => T
): T {
  if (!asyncLocalStorage) {
    return fn();
  }
  return asyncLocalStorage.run(context, fn);
}

/**
 * React context for tenant (client-side)
 */
export const TenantContextSymbol = Symbol('TenantContext');

/**
 * Stores tenant context in request/response (for Edge runtime)
 */
export function setTenantContextInHeaders(
  headers: Headers,
  context: TenantContext
): void {
  headers.set('x-tenant-id', context.tenant.id);
  headers.set('x-tenant-slug', context.tenant.slug);
  if (context.userId) {
    headers.set('x-user-id', context.userId);
  }
  if (context.userRole) {
    headers.set('x-user-role', context.userRole);
  }
}

/**
 * Retrieves tenant context from headers
 */
export function getTenantContextFromHeaders(
  headers: Headers
): Partial<TenantContext> {
  return {
    tenant: {
      id: headers.get('x-tenant-id') || '',
      slug: headers.get('x-tenant-slug') || '',
    } as any,
    userId: headers.get('x-user-id') || undefined,
    userRole: headers.get('x-user-role') || undefined,
  };
}
