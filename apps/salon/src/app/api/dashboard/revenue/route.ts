import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { auth } from "@/lib/auth";
import { startOfDay, endOfDay, subDays, format } from "date-fns";

export async function GET(request: Request) {
  try {
    const session = await auth();
    if (!session?.user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const days = parseInt(searchParams.get("days") || "30");

    // Получаем дату начала периода
    const endDate = new Date();
    const startDate = subDays(endDate, days);

    // Получаем все записи за период
    const appointments = await prisma.appointment.findMany({
      where: {
        createdAt: {
          gte: startDate,
          lte: endDate,
        },
        status: {
          in: ["CONFIRMED", "COMPLETED"],
        },
      },
      include: {
        service: true,
      },
      orderBy: {
        createdAt: "asc",
      },
    });

    // Группируем по дням
    const revenueByDay = new Map<string, { revenue: number; appointments: number }>();

    appointments.forEach((appointment) => {
      const dateKey = format(startOfDay(appointment.createdAt), "yyyy-MM-dd");
      const existing = revenueByDay.get(dateKey) || { revenue: 0, appointments: 0 };

      revenueByDay.set(dateKey, {
        revenue: existing.revenue + (appointment.service?.price || 0),
        appointments: existing.appointments + 1,
      });
    });

    // Заполняем пропущенные дни нулями
    const data = [];
    for (let i = 0; i < days; i++) {
      const date = subDays(endDate, days - i - 1);
      const dateKey = format(startOfDay(date), "yyyy-MM-dd");
      const dayData = revenueByDay.get(dateKey) || { revenue: 0, appointments: 0 };

      data.push({
        date: dateKey,
        revenue: dayData.revenue,
        appointments: dayData.appointments,
      });
    }

    return NextResponse.json(data);
  } catch (error) {
    console.error("Error fetching revenue data:", error);
    return NextResponse.json(
      { error: "Failed to fetch revenue data" },
      { status: 500 }
    );
  }
}
