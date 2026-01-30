import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { db } from "@/lib/db";
import { startOfMonth, endOfMonth, subMonths, eachDayOfInterval, format } from "date-fns";
import { logger } from '@/lib/production-logger';


/**
 * GET /api/admin/dashboard/performance
 * Performance Charts - Utilization и Timely Closures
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
    const lastMonthStart = startOfMonth(subMonths(now, 1));
    const lastMonthEnd = endOfMonth(subMonths(now, 1));

    // Utilization метрики
    const [
      totalAppointments,
      completedAppointments,
      fetchedAppointments, // Записи, которые были "вытащены" (viewed) администратором
      manualAppointments,
      autoSyncAppointments,
      doneAppointments,
      activeAppointments,
    ] = await Promise.all([
      // Всего записей за месяц
      db.appointment.count({
        where: { date: { gte: monthStart, lte: monthEnd } },
      }),
      
      // Завершенные записи
      db.appointment.count({
        where: {
          status: "COMPLETED",
          date: { gte: monthStart, lte: monthEnd },
        },
      }),
      
      // Записи, которые были просмотрены (пример - записи с обновленным updatedAt)
      db.appointment.count({
        where: {
          updatedAt: { gte: monthStart, lte: monthEnd },
          date: { gte: monthStart, lte: monthEnd },
        },
      }),
      
      // Ручные записи (PENDING)
      db.appointment.count({
        where: {
          status: "PENDING",
          date: { gte: monthStart, lte: monthEnd },
        },
      }),
      
      // Автоматически синхронизированные (CONFIRMED автоматически)
      db.appointment.count({
        where: {
          status: "CONFIRMED",
          createdAt: { gte: monthStart, lte: monthEnd },
          date: { gte: monthStart, lte: monthEnd },
        },
      }),
      
      // Выполненные записи
      db.appointment.count({
        where: {
          status: "COMPLETED",
          date: { gte: monthStart, lte: monthEnd },
        },
      }),
      
      // Активные записи (CONFIRMED на будущее)
      db.appointment.count({
        where: {
          status: "CONFIRMED",
          date: { gte: now, lte: monthEnd },
        },
      }),
    ]);

    // Utilization процент (синхронизированные / все записи)
    const syncsPercentage = totalAppointments > 0
      ? Math.round((completedAppointments / totalAppointments) * 100)
      : 0;

    const fetchesPercentage = totalAppointments > 0
      ? Math.round((fetchedAppointments / totalAppointments) * 100)
      : 0;

    const averageUtilization = Math.round((syncsPercentage + fetchesPercentage) / 2);

    // Timely Closures метрики
    const manualPercentage = totalAppointments > 0
      ? Math.round((manualAppointments / totalAppointments) * 100)
      : 0;

    const autoSyncPercentage = totalAppointments > 0
      ? Math.round((autoSyncAppointments / totalAppointments) * 100)
      : 0;

    const doneCount = doneAppointments;
    const activePercentage = totalAppointments > 0
      ? Math.round((activeAppointments / totalAppointments) * 100)
      : 0;

    const averageTimelyClosures = totalAppointments > 0
      ? Math.round(((doneAppointments / totalAppointments) * 100 * 10) / 10)
      : 0;

    // Данные для графика по дням
    const days = eachDayOfInterval({ start: monthStart, end: monthEnd });
    const dailyData = await Promise.all(
      days.map(async (day) => {
        const dayStart = new Date(day);
        dayStart.setHours(0, 0, 0, 0);
        const dayEnd = new Date(day);
        dayEnd.setHours(23, 59, 59, 999);

        const dayCompleted = await db.appointment.count({
          where: {
            status: "COMPLETED",
            date: { gte: dayStart, lte: dayEnd },
          },
        });

        const dayTotal = await db.appointment.count({
          where: { date: { gte: dayStart, lte: dayEnd } },
        });

        return {
          date: format(day, "MMM d"),
          completed: dayCompleted,
          total: dayTotal,
          percentage: dayTotal > 0 ? Math.round((dayCompleted / dayTotal) * 100) : 0,
        };
      })
    );

    return NextResponse.json({
      utilization: {
        syncsPercentage,
        fetchesPercentage,
        averageUtilization,
        totalAppointments,
        completedAppointments,
        fetchedAppointments,
      },
      timelyClosures: {
        manualPercentage,
        autoSyncPercentage,
        doneCount,
        activePercentage,
        averageTimelyClosures,
        totalAppointments,
        manualAppointments,
        autoSyncAppointments,
        activeAppointments,
      },
      dailyData,
    });
  } catch (error) {
    logger.error("Error fetching performance data:", error);
    return NextResponse.json(
      { error: "Failed to fetch performance data" },
      { status: 500 }
    );
  }
}
