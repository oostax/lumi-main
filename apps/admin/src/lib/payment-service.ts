/**
 * Сервис управления платежами
 */

import 'server-only';
import { PrismaClient, PaymentStatus, PaymentMethod } from '@/generated/client';
import { prisma } from './prisma';

export interface CreatePaymentInput {
  companyId: string;
  invoiceId?: string;
  amount: number;
  currency?: string;
  paymentMethod: PaymentMethod;
  provider?: string;
  transactionId?: string;
  providerData?: Record<string, any>;
  notes?: string;
  metadata?: Record<string, any>;
}

export interface UpdatePaymentInput {
  status?: PaymentStatus;
  transactionId?: string;
  providerData?: Record<string, any>;
  paidAt?: Date;
  notes?: string;
  metadata?: Record<string, any>;
}

export interface RefundPaymentInput {
  amount?: number; // Если не указано, возвращается полная сумма
  reason?: string;
}

export class PaymentService {
  /**
   * Создает новый платеж
   */
  async createPayment(input: CreatePaymentInput) {
    // Получаем компанию для получения валюты
    const company = await prisma.company.findUnique({
      where: { id: input.companyId },
      select: { subscriptionCurrency: true },
    });

    const currency = input.currency || company?.subscriptionCurrency || 'RUB';

    const payment = await prisma.payment.create({
      data: {
        companyId: input.companyId,
        invoiceId: input.invoiceId,
        amount: input.amount,
        currency: currency,
        paymentMethod: input.paymentMethod,
        status: 'PENDING',
        provider: input.provider,
        transactionId: input.transactionId,
        providerData: input.providerData,
        notes: input.notes,
        metadata: input.metadata,
      },
      include: {
        company: true,
        invoice: true,
      },
    });

    return payment;
  }

  /**
   * Обновляет платеж
   */
  async updatePayment(paymentId: string, input: UpdatePaymentInput) {
    const payment = await prisma.payment.findUnique({
      where: { id: paymentId },
    });

    if (!payment) {
      throw new Error('Payment not found');
    }

    const updated = await prisma.payment.update({
      where: { id: paymentId },
      data: {
        status: input.status,
        transactionId: input.transactionId,
        providerData: input.providerData,
        paidAt: input.paidAt,
        notes: input.notes,
        metadata: input.metadata,
        updatedAt: new Date(),
      },
      include: {
        company: true,
        invoice: true,
      },
    });

    // Если платеж завершен, обновляем статус инвойса и подписки компании
    if (input.status === 'COMPLETED' && payment.status !== 'COMPLETED') {
      if (payment.invoiceId) {
        await prisma.invoice.update({
          where: { id: payment.invoiceId },
          data: {
            status: 'PAID',
            paidAt: input.paidAt || new Date(),
          },
        });
      }

      await prisma.company.update({
        where: { id: payment.companyId },
        data: {
          status: 'ACTIVE',
        },
      });
    }

    return updated;
  }

  /**
   * Отмечает платеж как завершенный
   */
  async markAsCompleted(paymentId: string, paidAt?: Date) {
    return await this.updatePayment(paymentId, {
      status: 'COMPLETED',
      paidAt: paidAt || new Date(),
    });
  }

  /**
   * Отмечает платеж как неудачный
   */
  async markAsFailed(paymentId: string) {
    return await this.updatePayment(paymentId, {
      status: 'FAILED',
    });
  }

  /**
   * Возвращает платеж (refund)
   */
  async refundPayment(paymentId: string, input: RefundPaymentInput = {}) {
    const payment = await prisma.payment.findUnique({
      where: { id: paymentId },
    });

    if (!payment) {
      throw new Error('Payment not found');
    }

    if (payment.status !== 'COMPLETED') {
      throw new Error('Payment must be completed to refund');
    }

    const refundAmount = input.amount ?? payment.amount.toNumber();
    const currentRefunded = payment.refundedAmount?.toNumber() ?? 0;
    const newRefundedAmount = currentRefunded + refundAmount;

    if (newRefundedAmount > payment.amount.toNumber()) {
      throw new Error('Refund amount exceeds payment amount');
    }

    const isFullyRefunded = newRefundedAmount >= payment.amount.toNumber();
    const isPartiallyRefunded = newRefundedAmount > 0 && !isFullyRefunded;

    const updated = await prisma.payment.update({
      where: { id: paymentId },
      data: {
        status: isFullyRefunded
          ? 'REFUNDED'
          : isPartiallyRefunded
            ? 'PARTIALLY_REFUNDED'
            : payment.status,
        refundedAmount: newRefundedAmount,
        refundedAt: new Date(),
        refundReason: input.reason,
        updatedAt: new Date(),
      },
      include: {
        company: true,
        invoice: true,
      },
    });

    // Если платеж полностью возвращен, обновляем статус инвойса
    if (isFullyRefunded && payment.invoiceId) {
      await prisma.invoice.update({
        where: { id: payment.invoiceId },
        data: {
          status: 'FAILED',
        },
      });
    }

    return updated;
  }

  /**
   * Получает платеж по ID
   */
  async getPayment(paymentId: string) {
    return await prisma.payment.findUnique({
      where: { id: paymentId },
      include: {
        company: {
          include: {
            promoCode: true,
          },
        },
        invoice: true,
      },
    });
  }

  /**
   * Получает все платежи компании
   */
  async getCompanyPayments(companyId: string) {
    return await prisma.payment.findMany({
      where: { companyId },
      include: {
        invoice: true,
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  /**
   * Получает все платежи инвойса
   */
  async getInvoicePayments(invoiceId: string) {
    return await prisma.payment.findMany({
      where: { invoiceId },
      include: {
        company: true,
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  /**
   * Получает все платежи с фильтрацией
   */
  async getPayments(filters?: {
    status?: PaymentStatus;
    invoiceId?: string;
    companyId?: string;
    paymentMethod?: PaymentMethod;
    search?: string;
  }) {
    const where: any = {};

    if (filters?.status) {
      where.status = filters.status;
    }

    if (filters?.companyId) {
      where.companyId = filters.companyId;
    }

    if (filters?.invoiceId) {
      where.invoiceId = filters.invoiceId;
    }

    if (filters?.paymentMethod) {
      where.paymentMethod = filters.paymentMethod;
    }

    if (filters?.search) {
      where.OR = [
        { transactionId: { contains: filters.search, mode: 'insensitive' } },
        {
          company: {
            name: { contains: filters.search, mode: 'insensitive' },
          },
        },
      ];
    }

    return await prisma.payment.findMany({
      where,
      include: {
        company: {
          select: {
            id: true,
            name: true,
            slug: true,
            adminEmail: true,
          },
        },
        invoice: true,
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  /**
   * Обрабатывает webhook от платежной системы (заглушка для будущей реализации)
   */
  async handleWebhook(
    provider: string,
    payload: Record<string, any>
  ): Promise<void> {
    // ✅ Webhook handler (базовая версия)
    // NOTE: Для production нужно добавить обработку для конкретных провайдеров
    // Поддерживаемые: Stripe, YooKassa, PayPal
    console.log(`Webhook received from ${provider}:`, payload);
    
    // Базовая обработка на основе типа события
    try {
      const eventType = payload.type || payload.event || 'unknown';
      
      switch (provider.toLowerCase()) {
        case 'stripe':
          // Обработка Stripe webhooks
          if (eventType.includes('payment_intent.succeeded')) {
            console.log('Stripe payment succeeded:', payload.id);
          }
          break;
          
        case 'yookassa':
          // Обработка YooKassa webhooks
          if (eventType === 'payment.succeeded') {
            console.log('YooKassa payment succeeded:', payload.id);
          }
          break;
          
        default:
          console.log('Unknown payment provider:', provider);
      }
    } catch (error) {
      console.error('Error processing webhook:', error);
      throw error;
    }
  }
}

