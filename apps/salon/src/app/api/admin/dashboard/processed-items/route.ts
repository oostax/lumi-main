import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { db } from "@/lib/db";
import { startOfMonth, endOfMonth, subMonths } from "date-fns";
import { logger } from '@/lib/production-logger';


/**
 * GET /api/admin/dashboard/processed-items
 * Метрика "Автоматизированные операции" - показывает автоматически обработанные записи
 */
export async function GET(request: NextRequest) {
  try {
    const session = await auth();
    if (!session?.user || session.user.role !== "ADMIN") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const now = new Date();
    const monthStart = startOfMonth(now);
    const monthEnd = endOfMonth(now);

    // Автоматически обработанные записи - это записи со статусом COMPLETED
    // которые были созданы через систему (не вручную) или подтверждены автоматически
    // Считаем все завершенные записи за месяц
    const [processedItems, totalItems, pendingItems] = await Promise.all([
      // Автоматически обработанные (завершенные за месяц)
      db.appointment.count({
        where: {
          status: "COMPLETED",
          date: { gte: monthStart, lte: monthEnd },
        },
      }),
      
      // Всего записей за месяц (любой статус)
      db.appointment.count({
        where: {
          date: { gte: monthStart, lte: monthEnd },
        },
      }),
      
      // Ожидающие проверки (PENDING)
      db.appointment.count({
        where: {
          status: "PENDING",
          date: { gte: monthStart, lte: monthEnd },
        },
      }),
    ]);

    // Процент автоматически обработанных
    const processedPercentage = totalItems > 0
      ? Math.round((processedItems / totalItems) * 100 * 100) / 100 // Округляем до 2 знаков
      : 0;

    // Сравнение с прошлым месяцем
    const lastMonthStart = startOfMonth(subMonths(now, 1));
    const lastMonthEnd = endOfMonth(subMonths(now, 1));
    
    const lastMonthProcessed = await db.appointment.count({
      where: {
        status: "COMPLETED",
        date: { gte: lastMonthStart, lte: lastMonthEnd },
      },
    });

    const lastMonthTotal = await db.appointment.count({
      where: {
        date: { gte: lastMonthStart, lte: lastMonthEnd },
      },
    });

    const lastMonthPercentage = lastMonthTotal > 0
      ? Math.round((lastMonthProcessed / lastMonthTotal) * 100 * 100) / 100
      : 0;

    const growth = processedPercentage - lastMonthPercentage;

    return NextResponse.json({
      processedItems,
      totalItems,
      pendingItems,
      processedPercentage,
      lastMonthPercentage,
      growth,
      isGrowing: growth >= 0,
    });
  } catch (error) {
    logger.error("Error fetching processed items:", error);
    return NextResponse.json(
      { error: "Failed to fetch processed items" },
      { status: 500 }
    );
  }
}
