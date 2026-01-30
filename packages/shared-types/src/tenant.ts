/**
 * Multi-tenant types
 */

import { ID, Timestamp } from './common';

export type TenantPlan = 'basic' | 'pro' | 'enterprise';
export type TenantStatus = 'active' | 'suspended' | 'trial' | 'expired';
export type TenantStrategy = 'shared' | 'schema' | 'dedicated';

export interface Tenant {
  id: ID;
  slug: string;
  name: string;
  domain?: string;
  plan: TenantPlan;
  status: TenantStatus;
  strategy: TenantStrategy;
  
  // Database info
  databaseUrl?: string;
  schemaName?: string;
  
  // Subscription
  trialEndsAt?: Timestamp;
  subscriptionEndsAt?: Timestamp;
  
  // Limits based on plan
  limits: TenantLimits;
  
  // Usage statistics
  usage: TenantUsage;
  
  // Metadata
  metadata?: Record<string, any>;
  createdAt: Timestamp;
  updatedAt: Timestamp;
}

export interface TenantLimits {
  maxUsers: number;
  maxEmployees: number;
  maxAppointmentsPerMonth: number;
  maxStorageMB: number;
  maxCustomDomains: number;
  features: {
    whiteLabel: boolean;
    customDomain: boolean;
    api: boolean;
    advancedAnalytics: boolean;
    prioritySupport: boolean;
  };
}

export interface TenantUsage {
  users: number;
  employees: number;
  appointmentsThisMonth: number;
  storageMB: number;
  apiCallsToday: number;
}

export interface TenantContext {
  tenant: Tenant;
  userId?: ID;
  userRole?: string;
}

export interface CreateTenantInput {
  slug: string;
  name: string;
  plan: TenantPlan;
  ownerId: ID;
  domain?: string;
  metadata?: Record<string, any>;
}

export interface UpdateTenantInput {
  name?: string;
  domain?: string;
  status?: TenantStatus;
  plan?: TenantPlan;
  metadata?: Record<string, any>;
}
