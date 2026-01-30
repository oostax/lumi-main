/**
 * Tenant management operations
 */

import type {
  Tenant,
  CreateTenantInput,
  UpdateTenantInput,
  TenantPlan,
  TenantLimits,
} from '@lumi/shared-types';

/**
 * Default limits for each plan
 */
export const PLAN_LIMITS: Record<TenantPlan, TenantLimits> = {
  basic: {
    maxUsers: 50,
    maxEmployees: 5,
    maxAppointmentsPerMonth: 500,
    maxStorageMB: 100,
    maxCustomDomains: 0,
    features: {
      whiteLabel: false,
      customDomain: false,
      api: false,
      advancedAnalytics: false,
      prioritySupport: false,
    },
  },
  pro: {
    maxUsers: 500,
    maxEmployees: 20,
    maxAppointmentsPerMonth: 5000,
    maxStorageMB: 1000,
    maxCustomDomains: 1,
    features: {
      whiteLabel: true,
      customDomain: true,
      api: true,
      advancedAnalytics: true,
      prioritySupport: false,
    },
  },
  enterprise: {
    maxUsers: -1, // Unlimited
    maxEmployees: -1,
    maxAppointmentsPerMonth: -1,
    maxStorageMB: -1,
    maxCustomDomains: -1,
    features: {
      whiteLabel: true,
      customDomain: true,
      api: true,
      advancedAnalytics: true,
      prioritySupport: true,
    },
  },
};

/**
 * Tenant manager interface
 */
export interface ITenantManager {
  createTenant(input: CreateTenantInput): Promise<Tenant>;
  getTenant(id: string): Promise<Tenant | null>;
  getTenantBySlug(slug: string): Promise<Tenant | null>;
  updateTenant(id: string, input: UpdateTenantInput): Promise<Tenant>;
  deleteTenant(id: string): Promise<void>;
  checkLimits(tenantId: string): Promise<{
    withinLimits: boolean;
    exceeded: string[];
  }>;
}

/**
 * Utility functions for tenant management
 */
export class TenantUtils {
  /**
   * Checks if a feature is enabled for tenant
   */
  static hasFeature(tenant: Tenant, feature: keyof TenantLimits['features']): boolean {
    return tenant.limits.features[feature] === true;
  }

  /**
   * Checks if tenant is within usage limits
   */
  static isWithinLimit(
    current: number,
    limit: number
  ): boolean {
    if (limit === -1) return true; // Unlimited
    return current < limit;
  }

  /**
   * Gets tenant limits based on plan
   */
  static getLimitsForPlan(plan: TenantPlan): TenantLimits {
    return PLAN_LIMITS[plan];
  }

  /**
   * Checks if tenant can upgrade to a new plan
   */
  static canUpgrade(currentPlan: TenantPlan, newPlan: TenantPlan): boolean {
    const planOrder: TenantPlan[] = ['basic', 'pro', 'enterprise'];
    const currentIndex = planOrder.indexOf(currentPlan);
    const newIndex = planOrder.indexOf(newPlan);
    return newIndex > currentIndex;
  }

  /**
   * Calculates prorated amount for plan change
   */
  static calculateProration(
    currentPlan: TenantPlan,
    newPlan: TenantPlan,
    daysRemaining: number,
    daysInMonth: number
  ): number {
    // Simplified - в реальности нужны цены планов
    const prices = { basic: 990, pro: 4990, enterprise: 19990 };
    const currentPrice = prices[currentPlan];
    const newPrice = prices[newPlan];

    const unusedAmount = (currentPrice / daysInMonth) * daysRemaining;
    const newAmount = (newPrice / daysInMonth) * daysRemaining;

    return Math.max(0, newAmount - unusedAmount);
  }
}
