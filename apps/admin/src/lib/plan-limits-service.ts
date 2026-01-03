/**
 * Сервис управления лимитами планов
 */

import 'server-only';
import { PrismaClient, Plan } from '@/generated/client';
import { prisma } from './prisma';

export interface CreatePlanLimitsInput {
  plan: Plan;
  maxSalons?: number;
  maxEmployees?: number;
  maxClients?: number;
  maxAppointmentsPerMonth?: number;
  maxStorageGB?: number;
  features?: Record<string, any>;
  monthlyPrice: number;
  yearlyPrice?: number;
  currency?: string;
  description?: string;
  metadata?: Record<string, any>;
}

export interface UpdatePlanLimitsInput {
  maxSalons?: number;
  maxEmployees?: number;
  maxClients?: number;
  maxAppointmentsPerMonth?: number;
  maxStorageGB?: number;
  features?: Record<string, any>;
  monthlyPrice?: number;
  yearlyPrice?: number;
  currency?: string;
  description?: string;
  isActive?: boolean;
  metadata?: Record<string, any>;
}

export interface CheckLimitsInput {
  companyId: string;
  plan: Plan;
  salonsCount?: number;
  employeesCount?: number;
  clientsCount?: number;
  appointmentsCount?: number;
  storageUsedMB?: number;
}

export interface LimitsCheckResult {
  withinLimits: boolean;
  exceeded: {
    salons?: boolean;
    employees?: boolean;
    clients?: boolean;
    appointments?: boolean;
    storage?: boolean;
  };
  limits: {
    maxSalons?: number;
    maxEmployees?: number;
    maxClients?: number;
    maxAppointmentsPerMonth?: number;
    maxStorageGB?: number;
  };
  usage: {
    salons?: number;
    employees?: number;
    clients?: number;
    appointments?: number;
    storageMB?: number;
  };
}

export class PlanLimitsService {
  /**
   * Создает или обновляет лимиты плана
   */
  async upsertPlanLimits(input: CreatePlanLimitsInput) {
    const existing = await prisma.planLimits.findUnique({
      where: { plan: input.plan },
    });

    if (existing) {
      return await prisma.planLimits.update({
        where: { plan: input.plan },
        data: {
          maxSalons: input.maxSalons,
          maxEmployees: input.maxEmployees,
          maxClients: input.maxClients,
          maxAppointmentsPerMonth: input.maxAppointmentsPerMonth,
          maxStorageGB: input.maxStorageGB,
          features: input.features,
          monthlyPrice: input.monthlyPrice,
          yearlyPrice: input.yearlyPrice,
          currency: input.currency || 'RUB',
          description: input.description,
          metadata: input.metadata,
          updatedAt: new Date(),
        },
      });
    }

    return await prisma.planLimits.create({
      data: {
        plan: input.plan,
        maxSalons: input.maxSalons,
        maxEmployees: input.maxEmployees,
        maxClients: input.maxClients,
        maxAppointmentsPerMonth: input.maxAppointmentsPerMonth,
        maxStorageGB: input.maxStorageGB,
        features: input.features,
        monthlyPrice: input.monthlyPrice,
        yearlyPrice: input.yearlyPrice,
        currency: input.currency || 'RUB',
        description: input.description,
        metadata: input.metadata,
        isActive: true,
      },
    });
  }

  /**
   * Обновляет лимиты плана
   */
  async updatePlanLimits(plan: Plan, input: UpdatePlanLimitsInput) {
    const existing = await prisma.planLimits.findUnique({
      where: { plan },
    });

    if (!existing) {
      throw new Error('Plan limits not found');
    }

    return await prisma.planLimits.update({
      where: { plan },
      data: {
        maxSalons: input.maxSalons,
        maxEmployees: input.maxEmployees,
        maxClients: input.maxClients,
        maxAppointmentsPerMonth: input.maxAppointmentsPerMonth,
        maxStorageGB: input.maxStorageGB,
        features: input.features,
        monthlyPrice: input.monthlyPrice,
        yearlyPrice: input.yearlyPrice,
        currency: input.currency,
        description: input.description,
        isActive: input.isActive,
        metadata: input.metadata,
        updatedAt: new Date(),
      },
    });
  }

  /**
   * Получает лимиты плана
   */
  async getPlanLimits(plan: Plan) {
    return await prisma.planLimits.findUnique({
      where: { plan },
    });
  }

  /**
   * Получает все лимиты планов
   */
  async getAllPlanLimits(activeOnly = false) {
    const where = activeOnly ? { isActive: true } : {};

    return await prisma.planLimits.findMany({
      where,
      orderBy: {
        monthlyPrice: 'asc',
      },
    });
  }

  /**
   * Проверяет, не превышены ли лимиты (пока безлимитно, но структура заложена)
   */
  async checkLimits(input: CheckLimitsInput): Promise<LimitsCheckResult> {
    const limits = await this.getPlanLimits(input.plan);

    if (!limits) {
      // Если лимиты не настроены, считаем что безлимитно
      return {
        withinLimits: true,
        exceeded: {},
        limits: {},
        usage: {
          salons: input.salonsCount,
          employees: input.employeesCount,
          clients: input.clientsCount,
          appointments: input.appointmentsCount,
          storageMB: input.storageUsedMB,
        },
      };
    }

    const exceeded: LimitsCheckResult['exceeded'] = {};
    let withinLimits = true;

    // Проверяем лимиты (только если они установлены)
    if (limits.maxSalons !== null && input.salonsCount !== undefined) {
      if (input.salonsCount > limits.maxSalons) {
        exceeded.salons = true;
        withinLimits = false;
      }
    }

    if (limits.maxEmployees !== null && input.employeesCount !== undefined) {
      if (input.employeesCount > limits.maxEmployees) {
        exceeded.employees = true;
        withinLimits = false;
      }
    }

    if (limits.maxClients !== null && input.clientsCount !== undefined) {
      if (input.clientsCount > limits.maxClients) {
        exceeded.clients = true;
        withinLimits = false;
      }
    }

    if (
      limits.maxAppointmentsPerMonth !== null &&
      input.appointmentsCount !== undefined
    ) {
      if (input.appointmentsCount > limits.maxAppointmentsPerMonth) {
        exceeded.appointments = true;
        withinLimits = false;
      }
    }

    if (limits.maxStorageGB !== null && input.storageUsedMB !== undefined) {
      const storageGB = input.storageUsedMB / 1024;
      if (storageGB > limits.maxStorageGB) {
        exceeded.storage = true;
        withinLimits = false;
      }
    }

    return {
      withinLimits,
      exceeded,
      limits: {
        maxSalons: limits.maxSalons ?? undefined,
        maxEmployees: limits.maxEmployees ?? undefined,
        maxClients: limits.maxClients ?? undefined,
        maxAppointmentsPerMonth: limits.maxAppointmentsPerMonth ?? undefined,
        maxStorageGB: limits.maxStorageGB ?? undefined,
      },
      usage: {
        salons: input.salonsCount,
        employees: input.employeesCount,
        clients: input.clientsCount,
        appointments: input.appointmentsCount,
        storageMB: input.storageUsedMB,
      },
    };
  }

  /**
   * Инициализирует лимиты для всех планов (с дефолтными значениями безлимитно)
   */
  async initializeDefaultLimits() {
    const plans: Plan[] = ['FREE', 'PROFESSIONAL', 'BUSINESS', 'ENTERPRISE'];
    const defaultPrices = {
      FREE: { monthly: 0, yearly: 0 },
      PROFESSIONAL: { monthly: 0, yearly: 0 },
      BUSINESS: { monthly: 0, yearly: 0 },
      ENTERPRISE: { monthly: 0, yearly: 0 },
    };

    for (const plan of plans) {
      const existing = await prisma.planLimits.findUnique({
        where: { plan },
      });

      if (!existing) {
        await prisma.planLimits.create({
          data: {
            plan,
            // Все лимиты null = безлимитно
            maxSalons: null,
            maxEmployees: null,
            maxClients: null,
            maxAppointmentsPerMonth: null,
            maxStorageGB: null,
            monthlyPrice: defaultPrices[plan].monthly,
            yearlyPrice: defaultPrices[plan].yearly,
            currency: 'RUB',
            isActive: true,
          },
        });
      }
    }
  }

  /**
   * Активирует план
   */
  async activatePlan(plan: Plan) {
    return await this.updatePlanLimits(plan, {
      isActive: true,
    });
  }

  /**
   * Деактивирует план
   */
  async deactivatePlan(plan: Plan) {
    return await this.updatePlanLimits(plan, {
      isActive: false,
    });
  }
}



