// @ts-nocheck - отключаем проверку типов для этого файла
import { createApiRoute, ApiHandler } from "@/lib/api-route";
import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { format } from "date-fns";
import { z } from "zod";

// Схема валидации для входящих данных
const salonFinancesSchema = z.object({
  salonId: z.string().min(1, "ID салона обязателен"),
  period: z.string().regex(/^\d{4}-\d{2}$/, "Период должен быть в формате YYYY-MM"),
  revenue: z.number().min(0, "Выручка не может быть отрицательной"),
  expenses: z.number().min(0, "Расходы не могут быть отрицательными"),
  profit: z.number().optional(),
  target: z.number().min(0, "Цель не может быть отрицательной").optional(),
  notes: z.string().optional().nullable(),
});

// GET /api/finances/salon-kpi - Получение всех финансовых данных салонов
export async function GET(request: NextRequest) {
  try {
    // Проверка авторизации
    const session = await auth();
    if (!session?.user || session.user.role !== "ADMIN") {
      return new NextResponse("Unauthorized", { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const salonId = searchParams.get("salonId");
    const period = searchParams.get("period") || format(new Date(), "yyyy-MM"); // Текущий месяц по умолчанию

    // Проверка существования таблицы SalonFinances
    const tablesInDb = await prisma.$queryRaw`
      SELECT table_name
      FROM information_schema.tables
      WHERE table_schema = 'public'
    `;

    // @ts-ignore - Проверка существования таблицы
    const salonFinancesTableExists = Array.isArray(tablesInDb) && tablesInDb.some((t: unknown) => t.table_name === 'SalonFinances');
    
    if (!salonFinancesTableExists) {
      // Если таблицы не существует, вернем пустой массив
      return NextResponse.json([]);
    }

    // Условия для запроса (фильтрация по салону и периоду)
    const where: any = {};
    if (salonId && salonId !== "all") {
      where.salonId = salonId;
    }
    if (period && period !== "all") {
      where.period = period;
    }

    try {
      // @ts-ignore - Получаем данные если таблица существует
      const salonFinances = await prisma.salonFinances.findMany({
        where,
        orderBy: { period: 'desc' }
      });
      
      // Получаем информацию о салонах отдельным запросом
      const salons = await prisma.salon.findMany({
        select: {
          id: true, 
          name: true,
          address: true
        }
      });
      
      // Создаем Map для быстрого доступа к данным салонов
      const salonMap = new Map();
      salons.forEach(salon => {
        salonMap.set(salon.id, salon);
      });
      
      // Объединяем данные
      const enrichedData = salonFinances.map(finance => {
        const salon = salonMap.get(finance.salonId);
        return {
          ...finance,
          salon: salon || null
        };
      });
      
      return NextResponse.json(enrichedData);
    } catch (error) {
      console.error("Error fetching SalonFinances data:", error);
      return NextResponse.json([], { status: 500 });
    }
  } catch (error) {
    console.error("[SALON_KPI_GET]", error);
    return new NextResponse("Internal error", { status: 500 });
  }
}

// POST /api/finances/salon-kpi - Создание или обновление финансовых данных салона
export async function POST(request: NextRequest) {
  try {
    // Проверка авторизации
    const session = await auth();
    if (!session?.user || session.user.role !== "ADMIN") {
      return new NextResponse("Unauthorized", { status: 401 });
    }

    // Получение и валидация входящих данных
    const data = await request.json();
    const validationResult = salonFinancesSchema.safeParse(data);

    if (!validationResult.success) {
      return NextResponse.json(
        { errors: validationResult.error.format() },
        { status: 400 }
      );
    }

    const { salonId, period, revenue, expenses, profit, target, notes } = validationResult.data;
    
    // Расчет прибыли как разница между доходом и расходами, если не указана явно
    const calculatedProfit = profit !== undefined ? profit : revenue - expenses;

    // Проверка существования таблицы SalonFinances
    const tablesInDb = await prisma.$queryRaw`
      SELECT table_name
      FROM information_schema.tables
      WHERE table_schema = 'public'
    `;

    // @ts-ignore - Проверка существования таблицы
    const salonFinancesTableExists = Array.isArray(tablesInDb) && tablesInDb.some((t: unknown) => t.table_name === 'SalonFinances');
    
    if (!salonFinancesTableExists) {
      return NextResponse.json(
        { error: "Таблица SalonFinances не существует" },
        { status: 500 }
      );
    }

    try {
      // Проверка существования салона
      const salon = await prisma.salon.findUnique({
        where: { id: salonId }
      });

      if (!salon) {
        return NextResponse.json(
          { error: "Салон не найден" },
          { status: 404 }
        );
      }

      // Проверка существования записи для этого салона и периода
      // @ts-ignore - Используем динамический доступ к модели
      const existingRecord = await prisma.salonFinances.findUnique({
        where: {
          salonId_period: {
            salonId,
            period
          }
        }
      });

      let result;
      
      if (existingRecord) {
        // Обновление существующей записи
        // @ts-ignore - Используем динамический доступ к модели
        result = await prisma.salonFinances.update({
          where: {
            salonId_period: {
              salonId,
              period
            }
          },
          data: {
            revenue,
            expenses,
            profit: calculatedProfit,
            target: target || existingRecord.target,
            notes: notes !== undefined ? notes : existingRecord.notes,
            updatedAt: new Date()
          }
        });
      } else {
        // Создание новой записи
        // @ts-ignore - Используем динамический доступ к модели
        result = await prisma.salonFinances.create({
          data: {
            salonId,
            period,
            revenue,
            expenses,
            profit: calculatedProfit,
            target: target || 0,
            notes,
            createdAt: new Date(),
            updatedAt: new Date()
          }
        });
      }

      return NextResponse.json(result);
    } catch (error) {
      console.error("Error creating/updating SalonFinances:", error);
      return NextResponse.json(
        { error: "Ошибка при создании/обновлении финансовых данных салона" },
        { status: 500 }
      );
    }
  } catch (error) {
    console.error("[SALON_KPI_POST]", error);
    return new NextResponse("Internal error", { status: 500 });
  }
} 