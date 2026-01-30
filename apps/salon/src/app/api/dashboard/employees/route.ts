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

    const thirtyDaysAgo = subDays(new Date(), 30);

    // Получаем всех сотрудников с их записями за последние 30 дней
    const employees = await prisma.employee.findMany({
      include: {
        appointments: {
          where: {
            createdAt: {
              gte: thirtyDaysAgo,
            },
            status: {
              in: ["CONFIRMED", "COMPLETED"],
            },
          },
          include: {
            service: true,
          },
        },
      },
    });

    // Вычисляем статистику для каждого сотрудника
    const employeeStats = employees.map((employee) => {
      const revenue = employee.appointments.reduce(
        (sum, app) => sum + (app.service?.price || 0),
        0
      );
      const appointmentsCount = employee.appointments.length;
      const completedCount = employee.appointments.filter(
        (app) => app.status === "COMPLETED"
      ).length;
      const completionRate =
        appointmentsCount > 0
          ? Math.round((completedCount / appointmentsCount) * 100)
          : 0;

      // Rating - пока mock, нужна система отзывов
      const rating = 4 + Math.random() * 1;

      return {
        id: employee.id,
        name: employee.name,
        image: employee.image,
        revenue,
        appointments: appointmentsCount,
        rating: parseFloat(rating.toFixed(1)),
        completionRate,
      };
    });

    // Сортируем по доходу и возвращаем топ-10
    const topEmployees = employeeStats
      .sort((a, b) => b.revenue - a.revenue)
      .slice(0, 10);

    return NextResponse.json(topEmployees);
  } catch (error) {
    console.error("Error fetching employee stats:", error);
    return NextResponse.json(
      { error: "Failed to fetch employee stats" },
      { status: 500 }
    );
  }
}
