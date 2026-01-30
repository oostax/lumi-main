import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { db } from "@/lib/db";
import { startOfDay, endOfDay, startOfWeek, endOfWeek, startOfMonth, endOfMonth } from "date-fns";
import { logger } from '@/lib/production-logger';


export async function GET(request: NextRequest) {
  try {
    const session = await auth();
    if (!session?.user || session.user.role !== "ADMIN") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const targetAmount = parseInt(searchParams.get("target") || "200000", 10);
    
    // Периоды для подсчета
    const now = new Date();
    const todayStart = startOfDay(now);
    const todayEnd = endOfDay(now);
    const weekStart = startOfWeek(now, { weekStartsOn: 1 });
    const weekEnd = endOfWeek(now, { weekStartsOn: 1 });
    const monthStart = startOfMonth(now);
    const monthEnd = endOfMonth(now);

    // Получаем все данные параллельно
    const [
      customerCount,
      serviceCount,
      employeeCount,
      appointmentCount,
      appointmentsToday,
      appointmentsWeek,
      appointmentsMonth,
      completedToday,
      completedWeek,
      completedMonth,
      revenueToday,
      revenueWeek,
      revenueMonth,
    ] = await Promise.all([
      // Количество клиентов
      db.user.count({ where: { role: "CLIENT" } }),
      
      // Количество услуг
      db.service.count(),
      
      // Количество сотрудников
      db.employee.count(),
      
      // Всего записей
      db.appointment.count(),
      
      // Записи сегодня
      db.appointment.findMany({
        where: { date: { gte: todayStart, lte: todayEnd } },
      }),
      
      // Записи за неделю
      db.appointment.findMany({
        where: { date: { gte: weekStart, lte: weekEnd } },
      }),
      
      // Записи за месяц
      db.appointment.findMany({
        where: { date: { gte: monthStart, lte: monthEnd } },
      }),
      
      // Завершенные сегодня
      db.appointment.findMany({
        where: { 
          status: "COMPLETED",
          date: { gte: todayStart, lte: todayEnd }
        },
      }),
      
      // Завершенные за неделю
      db.appointment.findMany({
        where: { 
          status: "COMPLETED",
          date: { gte: weekStart, lte: weekEnd }
        },
      }),
      
      // Завершенные за месяц
      db.appointment.findMany({
        where: { 
          status: "COMPLETED",
          date: { gte: monthStart, lte: monthEnd }
        },
      }),
      
      // Выручка сегодня
      db.appointment.aggregate({
        where: { 
          status: "COMPLETED",
          date: { gte: todayStart, lte: todayEnd }
        },
        _sum: { price: true },
      }),
      
      // Выручка за неделю
      db.appointment.aggregate({
        where: { 
          status: "COMPLETED",
          date: { gte: weekStart, lte: weekEnd }
        },
        _sum: { price: true },
      }),
      
      // Выручка за месяц
      db.appointment.aggregate({
        where: { 
          status: "COMPLETED",
          date: { gte: monthStart, lte: monthEnd }
        },
        _sum: { price: true },
      }),
    ]);

    // Вычисляем выручку
    const revenueTodayValue = revenueToday._sum.price || 0;
    const revenueWeekValue = revenueWeek._sum.price || 0;
    const revenueMonthValue = revenueMonth._sum.price || 0;

    // Вычисляем процент выполнения плана
    const targetCompletion = targetAmount > 0 
      ? Math.min(100, Math.round((revenueMonthValue / targetAmount) * 100))
      : 0;

    return NextResponse.json({
      customerCount,
      serviceCount,
      employeeCount,
      appointmentCount,
      revenueToday: revenueTodayValue,
      revenueWeek: revenueWeekValue,
      revenueMonth: revenueMonthValue,
      targetCompletion,
      appointmentsTodayCount: appointmentsToday.length,
      appointmentsWeekCount: appointmentsWeek.length,
      appointmentsMonthCount: appointmentsMonth.length,
      completedTodayCount: completedToday.length,
      completedWeekCount: completedWeek.length,
      completedMonthCount: completedMonth.length,
    });
  } catch (error) {
    logger.error("Error fetching dashboard stats:", error);
    return NextResponse.json(
      { error: "Failed to fetch dashboard stats" },
      { status: 500 }
    );
  }
}
