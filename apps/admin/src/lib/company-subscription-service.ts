/**
 * Сервис управления подписками компаний (план = подписка)
 */

import 'server-only';
import { PrismaClient, Plan, Status, BillingPeriod, DiscountType } from '@/generated/client';
import { prisma } from './prisma';

export interface UpdateCompanySubscriptionInput {
  plan?: Plan;
  status?: Status;
  billingPeriod?: BillingPeriod;
  subscriptionStartDate?: Date;
  subscriptionEndDate?: Date;
  trialEndsAt?: Date;
  subscriptionPrice?: number;
  subscriptionDiscount?: number;
  subscriptionDiscountType?: DiscountType;
  subscriptionCurrency?: string;
  promoCodeId?: string | null;
  autoRenew?: boolean;
  cancelAtPeriodEnd?: boolean;
}

export interface ChangePlanInput {
  companyId: string;
  newPlan: Plan;
  newBillingPeriod?: BillingPeriod;
  prorated?: boolean; // Пересчет стоимости за оставшийся период
  promoCodeId?: string | null;
}

export class CompanySubscriptionService {
  /**
   * Вычисляет финальную цену с учетом скидки
   */
  private calculateFinalPrice(
    price: number,
    discount?: number,
    discountType?: DiscountType
  ): number {
    if (!discount || !discountType) {
      return price;
    }

    if (discountType === 'PERCENTAGE') {
      return price * (1 - discount / 100);
    } else {
      return Math.max(0, price - discount);
    }
  }

  /**
   * Обновляет подписку компании
   */
  async updateSubscription(
    companyId: string,
    input: UpdateCompanySubscriptionInput
  ) {
    const company = await prisma.company.findUnique({
      where: { id: companyId },
      include: {
        promoCode: true,
      },
    });

    if (!company) {
      throw new Error('Company not found');
    }

    // Вычисляем финальную цену если есть изменения в цене или скидке
    let finalPrice = company.subscriptionPrice?.toNumber();
    if (input.subscriptionPrice !== undefined) {
      finalPrice = this.calculateFinalPrice(
        input.subscriptionPrice,
        input.subscriptionDiscount ?? company.subscriptionDiscount?.toNumber(),
        input.subscriptionDiscountType ?? company.subscriptionDiscountType ?? undefined
      );
    }

    const updated = await prisma.company.update({
      where: { id: companyId },
      data: {
        plan: input.plan,
        status: input.status,
        billingPeriod: input.billingPeriod,
        subscriptionStartDate: input.subscriptionStartDate,
        subscriptionEndDate: input.subscriptionEndDate,
        trialEndsAt: input.trialEndsAt,
        subscriptionPrice: input.subscriptionPrice,
        subscriptionDiscount: input.subscriptionDiscount,
        subscriptionDiscountType: input.subscriptionDiscountType,
        subscriptionCurrency: input.subscriptionCurrency,
        promoCodeId: input.promoCodeId,
        autoRenew: input.autoRenew,
        cancelAtPeriodEnd: input.cancelAtPeriodEnd,
        updatedAt: new Date(),
      },
      include: {
        promoCode: true,
        invoices: {
          orderBy: { createdAt: 'desc' },
          take: 5,
        },
        payments: {
          orderBy: { createdAt: 'desc' },
          take: 5,
        },
      },
    });

    // Обновляем счетчик использований промокода если был применен новый
    if (input.promoCodeId && input.promoCodeId !== company.promoCodeId) {
      await prisma.promoCode.update({
        where: { id: input.promoCodeId },
        data: {
          currentUses: {
            increment: 1,
          },
        },
      });
    }

    return updated;
  }

  /**
   * Отменяет подписку компании
   */
  async cancelSubscription(companyId: string, cancelAtPeriodEnd = false) {
    if (cancelAtPeriodEnd) {
      // Отменяем в конце периода
      return await this.updateSubscription(companyId, {
        cancelAtPeriodEnd: true,
      });
    } else {
      // Отменяем немедленно
      return await this.updateSubscription(companyId, {
        status: 'CANCELED',
      });
    }
  }

  /**
   * Возобновляет подписку компании
   */
  async resumeSubscription(companyId: string) {
    const company = await prisma.company.findUnique({
      where: { id: companyId },
    });

    if (!company) {
      throw new Error('Company not found');
    }

    if (company.status !== 'CANCELED' && company.status !== 'SUSPENDED') {
      throw new Error('Subscription cannot be resumed');
    }

    // Проверяем, не истекла ли подписка
    const now = new Date();
    if (company.subscriptionEndDate && company.subscriptionEndDate < now) {
      throw new Error('Subscription has expired');
    }

    return await this.updateSubscription(companyId, {
      status: 'ACTIVE',
      cancelAtPeriodEnd: false,
    });
  }

  /**
   * Приостанавливает подписку компании
   */
  async suspendSubscription(companyId: string) {
    return await this.updateSubscription(companyId, {
      status: 'SUSPENDED',
    });
  }

  /**
   * Изменяет план компании
   */
  async changePlan(input: ChangePlanInput) {
    const company = await prisma.company.findUnique({
      where: { id: input.companyId },
    });

    if (!company) {
      throw new Error('Company not found');
    }

    // Получаем лимиты нового плана
    const newPlanLimits = await prisma.planLimits.findUnique({
      where: { plan: input.newPlan },
    });

    if (!newPlanLimits) {
      throw new Error('Plan limits not found');
    }

    // Вычисляем новую цену
    let newPrice = newPlanLimits.monthlyPrice.toNumber();
    if (input.newBillingPeriod === 'YEARLY' && newPlanLimits.yearlyPrice) {
      newPrice = newPlanLimits.yearlyPrice.toNumber();
    }

    // Если нужен пересчет за оставшийся период
    if (input.prorated && company.subscriptionEndDate) {
      const now = new Date();
      const daysRemaining =
        (company.subscriptionEndDate.getTime() - now.getTime()) /
        (1000 * 60 * 60 * 24);
      const totalDays =
        company.billingPeriod === 'MONTHLY' ? 30 : 365;
      const proratedAmount = (newPrice * daysRemaining) / totalDays;
      newPrice = proratedAmount;
    }

    // Применяем промокод если указан
    let discount: number | undefined;
    let discountType: DiscountType | undefined;
    if (input.promoCodeId) {
      const promoCode = await prisma.promoCode.findUnique({
        where: { id: input.promoCodeId },
      });

      if (promoCode) {
        discount = promoCode.discountValue.toNumber();
        discountType = promoCode.discountType;
      }
    }

    return await this.updateSubscription(input.companyId, {
      plan: input.newPlan,
      billingPeriod: input.newBillingPeriod,
      subscriptionPrice: newPrice,
      subscriptionDiscount: discount,
      subscriptionDiscountType: discountType,
      promoCodeId: input.promoCodeId,
    });
  }

  /**
   * Продлевает триал компании
   */
  async extendTrial(companyId: string, days: number) {
    const company = await prisma.company.findUnique({
      where: { id: companyId },
    });

    if (!company) {
      throw new Error('Company not found');
    }

    if (company.status !== 'TRIAL') {
      throw new Error('Company is not in trial');
    }

    const newTrialEndsAt = company.trialEndsAt
      ? new Date(
          company.trialEndsAt.getTime() + days * 24 * 60 * 60 * 1000
        )
      : new Date(Date.now() + days * 24 * 60 * 60 * 1000);

    return await this.updateSubscription(companyId, {
      trialEndsAt: newTrialEndsAt,
    });
  }

  /**
   * Получает компанию с подпиской
   */
  async getCompanySubscription(companyId: string) {
    return await prisma.company.findUnique({
      where: { id: companyId },
      include: {
        promoCode: true,
        invoices: {
          orderBy: { createdAt: 'desc' },
        },
        payments: {
          orderBy: { createdAt: 'desc' },
        },
      },
    });
  }

  /**
   * Получает все компании с подписками (фильтрация)
   */
  async getCompaniesWithSubscriptions(filters?: {
    status?: Status;
    plan?: Plan;
    search?: string;
  }) {
    const where: any = {};

    if (filters?.status) {
      where.status = filters.status;
    }

    if (filters?.plan) {
      where.plan = filters.plan;
    }

    if (filters?.search) {
      where.OR = [
        { name: { contains: filters.search, mode: 'insensitive' } },
        { slug: { contains: filters.search, mode: 'insensitive' } },
        { adminEmail: { contains: filters.search, mode: 'insensitive' } },
      ];
    }

    return await prisma.company.findMany({
      where,
      include: {
        promoCode: true,
        invoices: {
          orderBy: { createdAt: 'desc' },
          take: 1,
        },
        payments: {
          orderBy: { createdAt: 'desc' },
          take: 1,
        },
      },
      orderBy: { createdAt: 'desc' },
    });
  }
}



