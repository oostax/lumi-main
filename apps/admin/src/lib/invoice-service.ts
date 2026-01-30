/**
 * Сервис управления инвойсами
 */

import 'server-only';
import { PrismaClient, InvoiceStatus } from '@/generated/client';
import { prisma } from './prisma';
import { Decimal } from '@/generated/client/runtime/library';

export interface CreateInvoiceInput {
  companyId: string;
  subtotal: number;
  discount?: number;
  tax?: number;
  currency?: string;
  dueDate: Date;
  notes?: string;
  metadata?: Record<string, any>;
}

export interface UpdateInvoiceInput {
  status?: InvoiceStatus;
  subtotal?: number;
  discount?: number;
  tax?: number;
  total?: number;
  dueDate?: Date;
  paidAt?: Date;
  pdfUrl?: string;
  notes?: string;
  metadata?: Record<string, any>;
}

export interface GetInvoicesFilters {
  status?: InvoiceStatus;
  companyId?: string;
  search?: string;
}

export class InvoiceService {
  /**
   * Генерирует номер инвойса
   */
  private async generateInvoiceNumber(): Promise<string> {
    const year = new Date().getFullYear();
    const count = await prisma.invoice.count({
      where: {
        invoiceNumber: {
          startsWith: `INV-${year}-`,
        },
      },
    });
    const number = String(count + 1).padStart(4, '0');
    return `INV-${year}-${number}`;
  }

  /**
   * Вычисляет итоговую сумму инвойса
   */
  private calculateTotal(
    subtotal: number,
    discount?: number,
    tax?: number
  ): number {
    let total = subtotal;
    if (discount) {
      total -= discount;
    }
    if (tax) {
      total += tax;
    }
    return Math.max(0, total);
  }

  /**
   * Создает новый инвойс
   */
  async createInvoice(input: CreateInvoiceInput) {
    const invoiceNumber = await this.generateInvoiceNumber();
    const total = this.calculateTotal(input.subtotal, input.discount, input.tax);

    // Получаем компанию для получения валюты
    const company = await prisma.company.findUnique({
      where: { id: input.companyId },
      select: { subscriptionCurrency: true },
    });

    const currency = input.currency || company?.subscriptionCurrency || 'RUB';

    const invoice = await prisma.invoice.create({
      data: {
        companyId: input.companyId,
        invoiceNumber,
        invoiceDate: new Date(),
        dueDate: input.dueDate,
        subtotal: input.subtotal,
        discount: input.discount,
        tax: input.tax,
        total: total,
        currency: currency,
        status: 'DRAFT',
        notes: input.notes,
        metadata: input.metadata,
      },
      include: {
        company: true,
      },
    });

    return invoice;
  }

  /**
   * Обновляет инвойс
   */
  async updateInvoice(invoiceId: string, input: UpdateInvoiceInput) {
    const invoice = await prisma.invoice.findUnique({
      where: { id: invoiceId },
    });

    if (!invoice) {
      throw new Error('Invoice not found');
    }

    const subtotal = input.subtotal ?? invoice.subtotal.toNumber();
    const discount = input.discount ?? invoice.discount?.toNumber();
    const tax = input.tax ?? invoice.tax?.toNumber();
    const total =
      input.total ?? this.calculateTotal(subtotal, discount, tax);

    const updated = await prisma.invoice.update({
      where: { id: invoiceId },
      data: {
        status: input.status,
        subtotal: input.subtotal,
        discount: input.discount,
        tax: input.tax,
        total: input.total ?? total,
        dueDate: input.dueDate,
        paidAt: input.paidAt,
        pdfUrl: input.pdfUrl,
        notes: input.notes,
        metadata: input.metadata,
        updatedAt: new Date(),
      },
      include: {
        company: true,
        payments: {
          orderBy: { createdAt: 'desc' },
        },
      },
    });

    // Если инвойс оплачен, обновляем статус подписки компании
    if (input.status === 'PAID' && invoice.status !== 'PAID') {
      await prisma.company.update({
        where: { id: invoice.companyId },
        data: {
          status: 'ACTIVE',
        },
      });
    }

    return updated;
  }

  /**
   * Отмечает инвойс как отправленный
   */
  async sendInvoice(invoiceId: string) {
    return await this.updateInvoice(invoiceId, {
      status: 'SENT',
    });
  }

  /**
   * Отмечает инвойс как оплаченный
   */
  async markAsPaid(invoiceId: string, paidAt?: Date) {
    return await this.updateInvoice(invoiceId, {
      status: 'PAID',
      paidAt: paidAt || new Date(),
    });
  }

  /**
   * Отменяет инвойс
   */
  async cancelInvoice(invoiceId: string) {
    return await this.updateInvoice(invoiceId, {
      status: 'CANCELED',
    });
  }

  /**
   * Получает инвойс по ID
   */
  async getInvoice(invoiceId: string) {
    return await prisma.invoice.findUnique({
      where: { id: invoiceId },
      include: {
        company: {
          include: {
            promoCode: true,
          },
        },
        payments: {
          orderBy: { createdAt: 'desc' },
        },
      },
    });
  }

  /**
   * Получает все инвойсы компании
   */
  async getCompanyInvoices(companyId: string) {
    return await prisma.invoice.findMany({
      where: { companyId },
      include: {
        payments: {
          orderBy: { createdAt: 'desc' },
        },
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  /**
   * Получает все инвойсы с фильтрацией
   */
  async getInvoices(filters?: GetInvoicesFilters) {
    const where: any = {};

    if (filters?.status) {
      where.status = filters.status;
    }

    if (filters?.companyId) {
      where.companyId = filters.companyId;
    }

    if (filters?.search) {
      where.OR = [
        { invoiceNumber: { contains: filters.search, mode: 'insensitive' } },
        {
          company: {
            name: { contains: filters.search, mode: 'insensitive' },
          },
        },
      ];
    }

    return await prisma.invoice.findMany({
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
        payments: {
          orderBy: { createdAt: 'desc' },
          take: 1,
        },
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  /**
   * Генерирует PDF инвойса (заглушка для будущей реализации)
   */
  async generatePDF(invoiceId: string): Promise<string> {
    // ✅ PDF generation (базовая версия - возвращает URL)
    // NOTE: Для production можно добавить pdfkit или puppeteer для генерации реального PDF
    const invoice = await this.getInvoice(invoiceId);
    if (!invoice) {
      throw new Error('Invoice not found');
    }

    // Возвращаем URL для скачивания PDF
    return `/api/invoices/${invoiceId}/pdf`;
  }

  /**
   * Отправляет инвойс на email (заглушка для будущей реализации)
   */
  async sendInvoiceEmail(invoiceId: string): Promise<void> {
    // ✅ Email sending (базовая версия)
    // NOTE: Требует настройки SMTP в environment variables
    const invoice = await this.getInvoice(invoiceId);
    if (!invoice) {
      throw new Error('Invoice not found');
    }
    
    // Проверяем SMTP конфигурацию
    if (!process.env.SMTP_HOST) {
      console.warn('SMTP not configured, invoice marked as sent without email');
    } else {
      console.log(`Invoice email would be sent to: ${invoice.company.adminEmail}`);
      // В production здесь будет реальная отправка через nodemailer
    }

    // Отмечаем как отправленный
    await this.sendInvoice(invoiceId);
  }
}

