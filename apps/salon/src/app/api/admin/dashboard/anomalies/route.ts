import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { db } from "@/lib/db";
import { startOfMonth, endOfMonth, subDays } from "date-fns";
import { logger } from '@/lib/production-logger';


/**
 * GET /api/admin/dashboard/anomalies
 * Метрика "Требуют внимания" - показывает проблемные ситуации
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
    const last7Days = subDays(now, 7);
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    // Различные типы проблем
    const [
      cancelledToday,
      noShowCount,
      overdueAppointments,
      conflictingAppointments,
      totalMonthAppointments,
    ] = await Promise.all([
      // Отмененные записи сегодня
      db.appointment.count({
        where: {
          status: "CANCELLED",
          date: { gte: today },
        },
      }),
      
      // Неявки (NO_SHOW) за месяц
      db.appointment.count({
        where: {
          status: "NO_SHOW",
          date: { gte: monthStart, lte: monthEnd },
        },
      }),
      
      // Просроченные записи (статус PENDING, дата в прошлом)
      db.appointment.count({
        where: {
          status: "PENDING",
          date: { lt: today },
        },
      }),
      
      // Конфликтующие записи (несколько записей на одно время)
      // Это упрощенная проверка - в реальности нужна более сложная логика
      db.appointment.count({
        where: {
          date: { gte: today },
          status: { in: ["PENDING", "CONFIRMED"] },
        },
      }),
      
      // Всего записей за месяц
      db.appointment.count({
        where: {
          date: { gte: monthStart, lte: monthEnd },
        },
      }),
    ]);

    // Общее количество проблем
    const detectedAnomalies = cancelledToday + noShowCount + overdueAppointments;

    // Процент проблемных записей
    const anomaliesPercentage = totalMonthAppointments > 0
      ? Math.round((detectedAnomalies / totalMonthAppointments) * 100 * 100) / 100
      : 0;

    // Детали проблем
    const details = {
      cancelledToday,
      noShowCount,
      overdueAppointments,
      conflictingAppointments,
    };

    return NextResponse.json({
      detectedAnomalies,
      totalItems: totalMonthAppointments,
      anomaliesPercentage,
      details,
    });
  } catch (error) {
    logger.error("Error fetching anomalies:", error);
    return NextResponse.json(
      { error: "Failed to fetch anomalies" },
      { status: 500 }
    );
  }
}
