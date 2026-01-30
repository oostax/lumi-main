import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { db } from "@/lib/db";
import { startOfMonth, endOfMonth, subMonths, startOfDay, endOfDay } from "date-fns";
import { logger } from '@/lib/production-logger';


/**
 * GET /api/admin/dashboard/account-insights
 * ВАУ ФИШКА: Account Insights - показывает экономию времени благодаря автоматизации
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
    const todayStart = startOfDay(now);
    const todayEnd = endOfDay(now);

    // Получаем данные для расчета экономии времени
    const [
      automatedAppointments,
      manualAppointments,
      completedAppointments,
      automatedToday,
      totalAppointmentsToday,
      lastMonthAutomated,
      lastMonthTotal,
    ] = await Promise.all([
      // Автоматически созданные записи через систему (не вручную)
      // Считаем записи, созданные через API (с createdAt в этом месяце)
      db.appointment.count({
        where: {
          createdAt: { gte: monthStart, lte: monthEnd },
          status: { in: ["CONFIRMED", "COMPLETED"] },
        },
      }),
      
      // Ручные записи (статус PENDING или созданные старым способом)
      db.appointment.count({
        where: {
          createdAt: { gte: monthStart, lte: monthEnd },
          status: "PENDING",
        },
      }),
      
      // Завершенные записи за месяц
      db.appointment.count({
        where: {
          status: "COMPLETED",
          date: { gte: monthStart, lte: monthEnd },
        },
      }),
      
      // Автоматически обработанные сегодня
      db.appointment.count({
        where: {
          createdAt: { gte: todayStart, lte: todayEnd },
          status: { in: ["CONFIRMED", "COMPLETED"] },
        },
      }),
      
      // Всего записей сегодня
      db.appointment.count({
        where: {
          createdAt: { gte: todayStart, lte: todayEnd },
        },
      }),
      
      // Автоматизированные за прошлый месяц
      db.appointment.count({
        where: {
          createdAt: { gte: lastMonthStart, lte: lastMonthEnd },
          status: { in: ["CONFIRMED", "COMPLETED"] },
        },
      }),
      
      // Всего за прошлый месяц
      db.appointment.count({
        where: {
          createdAt: { gte: lastMonthStart, lte: lastMonthEnd },
        },
      }),
    ]);

    // Расчет экономии времени
    // Предполагаем, что автоматическая обработка одной записи экономит ~3 минуты
    const TIME_SAVED_PER_AUTOMATED_APPOINTMENT = 3; // минуты
    
    // Экономия времени за месяц (в часах)
    const timeSavedMinutes = automatedAppointments * TIME_SAVED_PER_AUTOMATED_APPOINTMENT;
    const timeSavedHours = Math.round((timeSavedMinutes / 60) * 10) / 10; // Округляем до 1 знака

    // Рост автоматизации
    const automationRate = totalAppointmentsToday > 0
      ? Math.round((automatedToday / totalAppointmentsToday) * 100 * 10) / 10
      : 0;

    const lastMonthAutomationRate = lastMonthTotal > 0
      ? Math.round((lastMonthAutomated / lastMonthTotal) * 100 * 10) / 10
      : 0;

    const automationGrowth = automationRate - lastMonthAutomationRate;
    const isAutomationGrowing = automationGrowth >= 0;

    // Прогноз экономии времени в следующем месяце
    const predictedTimeSaved = isAutomationGrowing
      ? Math.round(timeSavedHours * 1.1 * 10) / 10 // +10% если растет
      : timeSavedHours;

    // Эффективность системы
    const efficiencyRate = (automatedAppointments + completedAppointments) > 0
      ? Math.round(((automatedAppointments + completedAppointments) / (automatedAppointments + manualAppointments + completedAppointments)) * 100 * 10) / 10
      : 0;

    return NextResponse.json({
      timeSavedHours,
      timeSavedMinutes,
      automatedAppointments,
      manualAppointments,
      completedAppointments,
      automationRate,
      lastMonthAutomationRate,
      automationGrowth,
      isAutomationGrowing,
      predictedTimeSaved,
      efficiencyRate,
      message: `За прошлый месяц автоматизация сэкономила вам ${timeSavedHours} часов времени`,
    });
  } catch (error) {
    logger.error("Error fetching account insights:", error);
    return NextResponse.json(
      { error: "Failed to fetch account insights" },
      { status: 500 }
    );
  }
}
