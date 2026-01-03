/**
 * Сервис управления промокодами
 */

import 'server-only';
import { PrismaClient, DiscountType, Plan } from '@/generated/client';
import { prisma } from './prisma';

export interface CreatePromoCodeInput {
  code: string;
  description?: string;
  discountType: DiscountType;
  discountValue: number;
  applicablePlans: Plan[] | string[];
  validFrom: Date;
  validUntil?: Date;
  maxUses?: number;
  isSingleUse?: boolean;
  metadata?: Record<string, any>;
}

export interface UpdatePromoCodeInput {
  description?: string;
  discountType?: DiscountType;
  discountValue?: number;
  applicablePlans?: Plan[];
  validFrom?: Date;
  validUntil?: Date;
  maxUses?: number;
  isActive?: boolean;
  isSingleUse?: boolean;
  metadata?: Record<string, any>;
}

export interface ValidatePromoCodeInput {
  code: string;
  plan: Plan;
  companyId?: string;
}

export class PromoCodeService {
  /**
   * Создает новый промокод
   */
  async createPromoCode(input: CreatePromoCodeInput) {
    // Проверяем уникальность кода
    const existing = await prisma.promoCode.findUnique({
      where: { code: input.code },
    });

    if (existing) {
      throw new Error('Promo code already exists');
    }

    // Валидация значения скидки
    if (input.discountType === 'PERCENTAGE' && input.discountValue > 100) {
      throw new Error('Discount percentage cannot exceed 100%');
    }

    if (input.discountValue <= 0) {
      throw new Error('Discount value must be greater than 0');
    }

    const promoCode = await prisma.promoCode.create({
      data: {
        code: input.code.toUpperCase(),
        description: input.description,
        discountType: input.discountType,
        discountValue: input.discountValue,
        applicablePlans: input.applicablePlans,
        validFrom: input.validFrom,
        validUntil: input.validUntil,
        maxUses: input.maxUses,
        isSingleUse: input.isSingleUse ?? false,
        isActive: true,
        metadata: input.metadata,
      },
    });

    return promoCode;
  }

  /**
   * Обновляет промокод
   */
  async updatePromoCode(promoCodeId: string, input: UpdatePromoCodeInput) {
    const promoCode = await prisma.promoCode.findUnique({
      where: { id: promoCodeId },
    });

    if (!promoCode) {
      throw new Error('Promo code not found');
    }

    // Валидация значения скидки
    const discountValue = input.discountValue ?? promoCode.discountValue.toNumber();
    const discountType = input.discountType ?? promoCode.discountType;

    if (discountType === 'PERCENTAGE' && discountValue > 100) {
      throw new Error('Discount percentage cannot exceed 100%');
    }

    if (discountValue <= 0) {
      throw new Error('Discount value must be greater than 0');
    }

    const updated = await prisma.promoCode.update({
      where: { id: promoCodeId },
      data: {
        description: input.description,
        discountType: input.discountType,
        discountValue: input.discountValue,
        applicablePlans: input.applicablePlans,
        validFrom: input.validFrom,
        validUntil: input.validUntil,
        maxUses: input.maxUses,
        isActive: input.isActive,
        isSingleUse: input.isSingleUse,
        metadata: input.metadata,
        updatedAt: new Date(),
      },
    });

    return updated;
  }

  /**
   * Удаляет промокод
   */
  async deletePromoCode(promoCodeId: string) {
    const promoCode = await prisma.promoCode.findUnique({
      where: { id: promoCodeId },
      include: {
        companies: {
          where: {
            status: {
              in: ['TRIAL', 'ACTIVE'],
            },
          },
        },
      },
    });

    if (!promoCode) {
      throw new Error('Promo code not found');
    }

    // Нельзя удалить промокод, если он используется в активных подписках
    if (promoCode.companies.length > 0) {
      throw new Error('Cannot delete promo code that is used in active subscriptions');
    }

    await prisma.promoCode.delete({
      where: { id: promoCodeId },
    });

    return true;
  }

  /**
   * Активирует промокод
   */
  async activatePromoCode(promoCodeId: string) {
    return await this.updatePromoCode(promoCodeId, {
      isActive: true,
    });
  }

  /**
   * Деактивирует промокод
   */
  async deactivatePromoCode(promoCodeId: string) {
    return await this.updatePromoCode(promoCodeId, {
      isActive: false,
    });
  }

  /**
   * Валидирует промокод
   */
  async validatePromoCode(input: ValidatePromoCodeInput) {
    const promoCode = await prisma.promoCode.findUnique({
      where: { code: input.code.toUpperCase() },
      include: {
        companies: input.companyId
          ? {
              where: {
                id: input.companyId,
              },
            }
          : undefined,
      },
    });

    if (!promoCode) {
      return {
        valid: false,
        error: 'Promo code not found',
      };
    }

    if (!promoCode.isActive) {
      return {
        valid: false,
        error: 'Promo code is not active',
      };
    }

    // Проверяем период действия
    const now = new Date();
    if (promoCode.validFrom > now) {
      return {
        valid: false,
        error: 'Promo code is not yet valid',
      };
    }

    if (promoCode.validUntil && promoCode.validUntil < now) {
      return {
        valid: false,
        error: 'Promo code has expired',
      };
    }

    // Проверяем применимость к плану
    const applicablePlans = Array.isArray(promoCode.applicablePlans)
      ? promoCode.applicablePlans
      : (promoCode.applicablePlans as any);
    
    if (!applicablePlans.includes(input.plan)) {
      return {
        valid: false,
        error: 'Promo code is not applicable to this plan',
      };
    }

    // Проверяем лимит использований
    if (promoCode.maxUses && promoCode.currentUses >= promoCode.maxUses) {
      return {
        valid: false,
        error: 'Promo code has reached maximum uses',
      };
    }

    // Проверяем одноразовое использование
    if (promoCode.isSingleUse && input.companyId) {
      const existingCompany = promoCode.companies?.find(
        (company) => company.id === input.companyId
      );

      if (existingCompany) {
        return {
          valid: false,
          error: 'Promo code has already been used by this company',
        };
      }
    }

    return {
      valid: true,
      promoCode: {
        id: promoCode.id,
        code: promoCode.code,
        discountType: promoCode.discountType,
        discountValue: promoCode.discountValue.toNumber(),
      },
    };
  }

  /**
   * Применяет промокод к цене
   */
  applyPromoCode(price: number, promoCode: {
    discountType: DiscountType;
    discountValue: number;
  }): number {
    if (promoCode.discountType === 'PERCENTAGE') {
      return price * (1 - promoCode.discountValue / 100);
    } else {
      return Math.max(0, price - promoCode.discountValue);
    }
  }

  /**
   * Получает промокод по ID
   */
  async getPromoCode(promoCodeId: string) {
    return await prisma.promoCode.findUnique({
      where: { id: promoCodeId },
      include: {
        companies: {
          select: {
            id: true,
            name: true,
            slug: true,
            status: true,
            createdAt: true,
          },
          orderBy: { createdAt: 'desc' },
        },
      },
    });
  }

  /**
   * Получает промокод по коду
   */
  async getPromoCodeByCode(code: string) {
    return await prisma.promoCode.findUnique({
      where: { code: code.toUpperCase() },
      include: {
        companies: {
          select: {
            id: true,
            name: true,
            slug: true,
            status: true,
            createdAt: true,
          },
          orderBy: { createdAt: 'desc' },
        },
      },
    });
  }

  /**
   * Получает все промокоды с фильтрацией
   */
  async getPromoCodes(filters?: {
    isActive?: boolean;
    search?: string;
  }) {
    const where: any = {};

    if (filters?.isActive !== undefined) {
      where.isActive = filters.isActive;
    }

    if (filters?.search) {
      where.OR = [
        { code: { contains: filters.search, mode: 'insensitive' } },
        { description: { contains: filters.search, mode: 'insensitive' } },
      ];
    }

    return await prisma.promoCode.findMany({
      where,
      include: {
        companies: {
          select: {
            id: true,
            name: true,
            status: true,
            createdAt: true,
          },
        },
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  /**
   * Получает статистику использования промокода
   */
  async getPromoCodeStats(promoCodeId: string) {
    const promoCode = await prisma.promoCode.findUnique({
      where: { id: promoCodeId },
      include: {
        companies: {
          include: {
            payments: {
              where: {
                status: 'COMPLETED',
              },
            },
          },
        },
      },
    });

    if (!promoCode) {
      throw new Error('Promo code not found');
    }

    const totalUses = promoCode.companies.length;
    const activeSubscriptions = promoCode.companies.filter(
      (company) => company.status === 'ACTIVE' || company.status === 'TRIAL'
    ).length;

    const totalRevenue = promoCode.companies.reduce((sum, company) => {
      const paymentsTotal = company.payments.reduce(
        (paymentSum, payment) =>
          paymentSum + payment.amount.toNumber(),
        0
      );
      return sum + paymentsTotal;
    }, 0);

    const totalDiscount = promoCode.companies.reduce((sum, company) => {
      const discount = company.subscriptionDiscount?.toNumber() ?? 0;
      return sum + discount;
    }, 0);

    return {
      totalUses,
      activeSubscriptions,
      totalRevenue,
      totalDiscount,
      remainingUses:
        promoCode.maxUses
          ? promoCode.maxUses - promoCode.currentUses
          : null,
    };
  }
}

