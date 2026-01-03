// @ts-nocheck - отключаем проверку типов для этого файла
import { createApiRoute, ApiHandler } from "@/lib/api-route";
import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { format } from "date-fns";
import { z } from "zod";

// Схема валидации для входящих данных
const employeeKPISchema = z.object({
  employeeId: z.string().min(1, "ID сотрудника обязателен"),
  salonId: z.string().optional(),
  kpiName: z.string().min(1, "Название KPI обязательно"),
  kpiDescription: z.string().optional(),
  targetValue: z.number().min(0, "Целевое значение не может быть отрицательным"),
  actualValue: z.number().min(0, "Фактическое значение не может быть отрицательным").optional(),
  period: z.string().regex(/^\d{4}-\d{2}$/, "Период должен быть в формате YYYY-MM"),
  achievementRate: z.number().optional(),
  notes: z.string().optional(),
});

// GET /api/finances/employee-kpi - Получение всех KPI сотрудников
export async function GET(request: NextRequest) {
  try {
    // Проверка авторизации
    const session = await auth();
    if (!session?.user || session.user.role !== "ADMIN") {
      return new NextResponse("Unauthorized", { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const employeeId = searchParams.get("employeeId");
    const salonId = searchParams.get("salonId");
    const period = searchParams.get("period") || format(new Date(), "yyyy-MM"); // Текущий месяц по умолчанию

    // Проверка существования таблицы EmployeeKPI
    const tablesInDb = await prisma.$queryRaw`
      SELECT table_name
      FROM information_schema.tables
      WHERE table_schema = 'public'
    `;

    // @ts-ignore - Проверка существования таблицы
    const employeeKPITableExists = Array.isArray(tablesInDb) && tablesInDb.some((t: unknown) => t.table_name === 'EmployeeKPI');
    
    if (!employeeKPITableExists) {
      // Если таблицы не существует, вернем пустой массив
      return NextResponse.json([]);
    }

    // Условия для запроса (фильтрация по сотруднику, салону и периоду)
    const where: any = {};
    if (employeeId && employeeId !== "all") {
      where.employeeId = employeeId;
    }
    if (salonId && salonId !== "all") {
      where.salonId = salonId;
    }
    if (period && period !== "all") {
      where.period = period;
    }

    try {
      // @ts-ignore - Получаем данные если таблица существует
      const employeeKPIs = await prisma.employeeKPI.findMany({
        where,
        orderBy: [
          { period: 'desc' },
          { employeeId: 'asc' },
          { kpiName: 'asc' }
        ],
        include: {
          employee: {
            select: {
              id: true,
              name: true,
              position: true,
              image: true
            }
          }
        }
      });
      
      return NextResponse.json(employeeKPIs);
    } catch (error) {
      console.error("Error fetching EmployeeKPI data:", error);
      return NextResponse.json([], { status: 500 });
    }
  } catch (error) {
    console.error("[EMPLOYEE_KPI_GET]", error);
    return new NextResponse("Internal error", { status: 500 });
  }
}

// POST /api/finances/employee-kpi - Создание или обновление KPI сотрудника
export async function POST(request: NextRequest) {
  try {
    // Проверка авторизации
    const session = await auth();
    if (!session?.user || session.user.role !== "ADMIN") {
      return new NextResponse("Unauthorized", { status: 401 });
    }

    // Получение и валидация входящих данных
    const data = await request.json();
    const validationResult = employeeKPISchema.safeParse(data);

    if (!validationResult.success) {
      return NextResponse.json(
        { errors: validationResult.error.format() },
        { status: 400 }
      );
    }

    const { 
      employeeId, 
      salonId, 
      kpiName, 
      kpiDescription, 
      targetValue, 
      actualValue = 0, 
      period, 
      notes 
    } = validationResult.data;
    
    // Расчет процента выполнения как отношение фактического значения к целевому
    const achievementRate = targetValue > 0 ? (actualValue / targetValue) * 100 : 0;

    // Проверка существования таблицы EmployeeKPI
    const tablesInDb = await prisma.$queryRaw`
      SELECT table_name
      FROM information_schema.tables
      WHERE table_schema = 'public'
    `;

    // @ts-ignore - Проверка существования таблицы
    const employeeKPITableExists = Array.isArray(tablesInDb) && tablesInDb.some((t: unknown) => t.table_name === 'EmployeeKPI');
    
    if (!employeeKPITableExists) {
      return NextResponse.json(
        { error: "Таблица EmployeeKPI не существует" },
        { status: 500 }
      );
    }

    try {
      // Проверка существования сотрудника
      const employee = await prisma.employee.findUnique({
        where: { id: employeeId }
      });

      if (!employee) {
        return NextResponse.json(
          { error: "Сотрудник не найден" },
          { status: 404 }
        );
      }

      // Проверка существования салона, если указан
      if (salonId) {
        const salon = await prisma.salon.findUnique({
          where: { id: salonId }
        });

        if (!salon) {
          return NextResponse.json(
            { error: "Салон не найден" },
            { status: 404 }
          );
        }
      }

      // Проверка существования записи для этого сотрудника, KPI и периода
      // @ts-ignore - Используем динамический доступ к модели
      const existingRecord = await prisma.employeeKPI.findFirst({
        where: {
          employeeId,
          kpiName,
          period,
          ...(salonId ? { salonId } : {})
        }
      });

      let result;
      
      if (existingRecord) {
        // Обновление существующей записи
        // @ts-ignore - Используем динамический доступ к модели
        result = await prisma.employeeKPI.update({
          where: {
            id: existingRecord.id
          },
          data: {
            kpiDescription: kpiDescription || existingRecord.kpiDescription,
            targetValue,
            actualValue,
            achievementRate,
            notes: notes !== undefined ? notes : existingRecord.notes,
            updatedAt: new Date()
          }
        });
      } else {
        // Создание новой записи
        // @ts-ignore - Используем динамический доступ к модели
        result = await prisma.employeeKPI.create({
          data: {
            employeeId,
            salonId,
            kpiName,
            kpiDescription,
            targetValue,
            actualValue,
            achievementRate,
            period,
            notes,
            createdAt: new Date(),
            updatedAt: new Date()
          }
        });
      }

      return NextResponse.json(result);
    } catch (error) {
      console.error("Error creating/updating EmployeeKPI:", error);
      return NextResponse.json(
        { error: "Ошибка при создании/обновлении KPI сотрудника" },
        { status: 500 }
      );
    }
  } catch (error) {
    console.error("[EMPLOYEE_KPI_POST]", error);
    return new NextResponse("Internal error", { status: 500 });
  }
} 