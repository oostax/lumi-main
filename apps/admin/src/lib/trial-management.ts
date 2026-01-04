import { prisma } from "./prisma";
import { addDays } from "date-fns";

export async function createCompanyTrial(
  companyId: string,
  trialDaysCount: number = 7
) {
  const now = new Date();
  const trialEndsAt = addDays(now, trialDaysCount);

  return prisma.company.update({
    where: { id: companyId },
    data: {
      status: "TRIAL",
      trialStartedAt: now,
      trialEndsAt,
      isAccessible: true,
      lastStatusCheckAt: now,
    },
  });
}

export async function extendCompanyTrial(
  companyId: string,
  additionalDays: number = 7
) {
  const company = await prisma.company.findUnique({
    where: { id: companyId },
  });

  if (!company) {
    throw new Error(`Company ${companyId} not found`);
  }

  const currentTrialEnds = company.trialEndsAt || new Date();
  const newTrialEndsAt = addDays(currentTrialEnds, additionalDays);

  return prisma.company.update({
    where: { id: companyId },
    data: {
      trialEndsAt: newTrialEndsAt,
      lastStatusCheckAt: new Date(),
    },
  });
}

export async function upgradeToPro(
  companyId: string,
  plan: "PROFESSIONAL" | "BUSINESS" | "ENTERPRISE" = "PROFESSIONAL"
) {
  const now = new Date();

  return prisma.company.update({
    where: { id: companyId },
    data: {
      status: "ACTIVE",
      plan,
      planUpgradedAt: now,
      trialEndsAt: null,
      isAccessible: true,
      subscriptionStartDate: now,
      lastStatusCheckAt: now,
    },
  });
}

export async function changeCompanyStatus(
  companyId: string,
  newStatus: "TRIAL" | "ACTIVE" | "PAST_DUE" | "SUSPENDED" | "CANCELED" | "EXPIRED",
  reason?: string,
  manualOverride?: boolean
) {
  const company = await prisma.company.findUnique({
    where: { id: companyId },
  });

  if (!company) {
    throw new Error(`Company ${companyId} not found`);
  }

  return prisma.company.update({
    where: { id: companyId },
    data: {
      status: newStatus,
      manualStatusOverride: manualOverride
        ? reason || "Manual override by admin"
        : null,
      lastStatusCheckAt: new Date(),
    },
  });
}

export async function toggleCompanyAccess(
  companyId: string,
  isAccessible: boolean
) {
  return prisma.company.update({
    where: { id: companyId },
    data: {
      isAccessible,
      lastStatusCheckAt: new Date(),
    },
  });
}

export async function logAdminAction(
  userId: string,
  action: string,
  companyId: string | null,
  resourceType: string,
  resourceId: string | null,
  oldValues?: any,
  newValues?: any,
  reason?: string,
  ipAddress?: string,
  userAgent?: string
) {
  return prisma.adminLog.create({
    data: {
      userId,
      action: action as any,
      companyId,
      resourceType,
      resourceId,
      oldValues,
      newValues,
      reason,
      ipAddress,
      userAgent,
      status: "SUCCESS",
    },
  });
}

export async function getAdminLogs(filters?: {
  userId?: string;
  action?: string;
  companyId?: string;
  limit?: number;
  offset?: number;
}) {
  const limit = Math.min(filters?.limit || 100, 500);
  const offset = Math.max(filters?.offset || 0, 0);

  const where: any = {};
  if (filters?.userId) where.userId = filters.userId;
  if (filters?.action) where.action = filters.action;
  if (filters?.companyId) where.companyId = filters.companyId;

  return prisma.adminLog.findMany({
    where,
    orderBy: { createdAt: "desc" },
    take: limit,
    skip: offset,
  });
}

export async function findTrialsExpiringWithinDays(daysUntilExpiry: number = 1) {
  const now = new Date();
  const expiryDate = addDays(now, daysUntilExpiry);

  return prisma.company.findMany({
    where: {
      status: "TRIAL",
      trialEndsAt: {
        lte: expiryDate,
        gt: now,
      },
    },
  });
}

export async function findExpiredTrials() {
  const now = new Date();

  return prisma.company.findMany({
    where: {
      status: "TRIAL",
      trialEndsAt: {
        lt: now,
      },
    },
  });
}

export async function disableExpiredTrials() {
  const expiredTrials = await findExpiredTrials();

  for (const company of expiredTrials) {
    await changeCompanyStatus(
      company.id,
      "EXPIRED",
      "Trial period has expired",
      false
    );
    await toggleCompanyAccess(company.id, false);
  }

  return expiredTrials.length;
}
