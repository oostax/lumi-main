/**
 * User and authentication types
 */

import { ID, Timestamp } from './common';

export type UserRole = 'superadmin' | 'admin' | 'manager' | 'employee' | 'client';
export type UserStatus = 'active' | 'inactive' | 'suspended' | 'pending_verification';

export interface User {
  id: ID;
  email: string;
  name: string;
  phone?: string;
  avatar?: string;
  role: UserRole;
  status: UserStatus;
  emailVerified: boolean;
  phoneVerified: boolean;
  twoFactorEnabled: boolean;
  tenantId?: ID;
  metadata?: Record<string, any>;
  lastLoginAt?: Timestamp;
  createdAt: Timestamp;
  updatedAt: Timestamp;
}

export interface AuthSession {
  userId: ID;
  tenantId?: ID;
  role: UserRole;
  expiresAt: Timestamp;
}

export interface LoginInput {
  email: string;
  password: string;
  tenantSlug?: string;
  twoFactorCode?: string;
}

export interface RegisterInput {
  email: string;
  password: string;
  name: string;
  phone?: string;
  tenantSlug?: string;
}

export interface UpdateUserInput {
  name?: string;
  phone?: string;
  avatar?: string;
  metadata?: Record<string, any>;
}
