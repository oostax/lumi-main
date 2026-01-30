import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { db } from "@/lib/db";
import { startOfMonth, endOfMonth } from "date-fns";
import { logger } from '@/lib/production-logger';


export async function GET(request: NextRequest) {
  try {
    const session = await auth();
    if (!session?.user || session.user.role !== "ADMIN") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const now = new Date();
    const monthStart = startOfMonth(now);
    const monthEnd = endOfMonth(now);
    const lastMonthStart = startOfMonth(new Date(now.getFullYear(), now.getMonth() - 1));
    const lastMonthEnd = endOfMonth(new Date(now.getFullYear(), now.getMonth() - 1));

    // Получаем записи текущего месяца
    const currentMonthAppointments = await db.appointment.findMany({
      where: {
        date: { gte: monthStart, lte: monthEnd },
        status: { not: "CANCELLED" },
      },
      include: {
        service: {
          select: {
            id: true,
            name: true,
          },
        },
      },
    });

    // Получаем записи прошлого месяца для сравнения
    const lastMonthAppointments = await db.appointment.findMany({
      where: {
        date: { gte: lastMonthStart, lte: lastMonthEnd },
        status: { not: "CANCELLED" },
      },
      include: {
        service: {
          select: {
            id: true,
            name: true,
          },
        },
      },
    });

    // Подсчитываем популярность услуг в текущем месяце
    const serviceCounts = new Map<string, { name: string; count: number }>();
    currentMonthAppointments.forEach((appointment) => {
      const serviceId = appointment.serviceId;
      const serviceName = appointment.service.name;
      const current = serviceCounts.get(serviceId) || { name: serviceName, count: 0 };
      serviceCounts.set(serviceId, { name: serviceName, count: current.count + 1 });
    });

    // Подсчитываем популярность услуг в прошлом месяце
    const lastMonthServiceCounts = new Map<string, number>();
    lastMonthAppointments.forEach((appointment) => {
      const serviceId = appointment.serviceId;
      const current = lastMonthServiceCounts.get(serviceId) || 0;
      lastMonthServiceCounts.set(serviceId, current + 1);
    });

    // Преобразуем в массив и сортируем по популярности
    const services = Array.from(serviceCounts.entries())
      .map(([id, data]) => ({
        id,
        name: data.name,
        count: data.count,
      }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 10); // Топ 10

    // Вычисляем процент роста
    const totalCurrent = currentMonthAppointments.length;
    const totalLast = lastMonthAppointments.length;
    
    const growthPercentage = totalLast > 0
      ? ((totalCurrent - totalLast) / totalLast) * 100
      : totalCurrent > 0 ? 100 : 0;

    const isGrowing = growthPercentage >= 0;

    return NextResponse.json({
      services,
      growthPercentage: Math.abs(growthPercentage),
      isGrowing,
    });
  } catch (error) {
    logger.error("Error fetching service popularity:", error);
    return NextResponse.json(
      { error: "Failed to fetch service popularity" },
      { status: 500 }
    );
  }
}
