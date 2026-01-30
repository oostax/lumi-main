import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { auth } from "@/lib/auth";
import { subDays } from "date-fns";

export async function GET() {
  try {
    const session = await auth();
    if (!session?.user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const now = new Date();
    const thirtyDaysAgo = subDays(now, 30);
    const sixtyDaysAgo = subDays(now, 60);

    // Текущий период (последние 30 дней)
    const [currentAppointments, previousAppointments] = await Promise.all([
      prisma.appointment.findMany({
        where: {
          createdAt: {
            gte: thirtyDaysAgo,
            lte: now,
          },
          status: {
            in: ["CONFIRMED", "COMPLETED"],
          },
        },
        include: {
          service: true,
        },
      }),
      // Предыдущий период (30-60 дней назад)
      prisma.appointment.findMany({
        where: {
          createdAt: {
            gte: sixtyDaysAgo,
            lt: thirtyDaysAgo,
          },
          status: {
            in: ["CONFIRMED", "COMPLETED"],
          },
        },
        include: {
          service: true,
        },
      }),
    ]);

    // Вычисляем метрики для текущего периода
    const currentRevenue = currentAppointments.reduce(
      (sum, app) => sum + (app.service?.price || 0),
      0
    );
    const currentCount = currentAppointments.length;
    const currentAvgCheck = currentCount > 0 ? currentRevenue / currentCount : 0;

    // Вычисляем метрики для предыдущего периода
    const previousRevenue = previousAppointments.reduce(
      (sum, app) => sum + (app.service?.price || 0),
      0
    );
    const previousCount = previousAppointments.length;
    const previousAvgCheck = previousCount > 0 ? previousRevenue / previousCount : 0;

    // Вычисляем процент изменения
    const calculateChange = (current: number, previous: number) => {
      if (previous === 0) return current > 0 ? 100 : 0;
      return Math.round(((current - previous) / previous) * 100);
    };

    // Конверсия (mock пока что, нужна логика отслеживания просмотров)
    const conversionRate = 75.5;
    const conversionChange = 5;

    return NextResponse.json({
      totalRevenue: currentRevenue,
      totalAppointments: currentCount,
      avgCheck: currentAvgCheck,
      revenueChange: calculateChange(currentRevenue, previousRevenue),
      appointmentsChange: calculateChange(currentCount, previousCount),
      avgCheckChange: calculateChange(currentAvgCheck, previousAvgCheck),
      conversionRate,
      conversionChange,
    });
  } catch (error) {
    console.error("Error fetching stats:", error);
    return NextResponse.json(
      { error: "Failed to fetch stats" },
      { status: 500 }
    );
  }
}
