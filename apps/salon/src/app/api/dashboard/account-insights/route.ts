import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { auth } from "@/lib/auth";
import { subDays, startOfMonth, endOfMonth, subMonths } from "date-fns";

export async function GET() {
  try {
    const session = await auth();
    if (!session?.user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const now = new Date();
    const thirtyDaysAgo = subDays(now, 30);
    const currentMonthStart = startOfMonth(now);
    const currentMonthEnd = endOfMonth(now);
    const lastMonthStart = startOfMonth(subMonths(now, 1));
    const lastMonthEnd = endOfMonth(subMonths(now, 1));

    // 1. Всего пользователей (клиентов)
    const totalUsers = await prisma.user.count({
      where: {
        role: "CLIENT",
      },
    });

    // Пользователи месяц назад
    const usersLastMonth = await prisma.user.count({
      where: {
        role: "CLIENT",
        createdAt: {
          lte: lastMonthEnd,
        },
      },
    });

    const usersTrend = usersLastMonth > 0 
      ? ((totalUsers - usersLastMonth) / usersLastMonth * 100).toFixed(1)
      : "0";

    // 2. Активность - клиенты с записями за последние 30 дней
    const activeUsersCount = await prisma.user.count({
      where: {
        role: "CLIENT",
        appointments: {
          some: {
            createdAt: {
              gte: thirtyDaysAgo,
            },
          },
        },
      },
    });

    const activityRate = totalUsers > 0 
      ? ((activeUsersCount / totalUsers) * 100).toFixed(1)
      : "0";

    // Активность предыдущего месяца для тренда
    const activeUsersPrevious = await prisma.user.count({
      where: {
        role: "CLIENT",
        appointments: {
          some: {
            createdAt: {
              gte: subDays(thirtyDaysAgo, 30),
              lte: thirtyDaysAgo,
            },
          },
        },
      },
    });

    const activityTrend = activeUsersPrevious > 0
      ? (((activeUsersCount - activeUsersPrevious) / activeUsersPrevious) * 100).toFixed(1)
      : "0";

    // 3. MRR (Monthly Recurring Revenue) - доход текущего месяца
    const currentMonthRevenue = await prisma.appointment.aggregate({
      where: {
        createdAt: {
          gte: currentMonthStart,
          lte: currentMonthEnd,
        },
        status: {
          in: ["CONFIRMED", "COMPLETED"],
        },
      },
      _sum: {
        price: true,
      },
    });

    const lastMonthRevenue = await prisma.appointment.aggregate({
      where: {
        createdAt: {
          gte: lastMonthStart,
          lte: lastMonthEnd,
        },
        status: {
          in: ["CONFIRMED", "COMPLETED"],
        },
      },
      _sum: {
        price: true,
      },
    });

    const currentMRR = currentMonthRevenue._sum.price || 0;
    const lastMRR = lastMonthRevenue._sum.price || 0;
    
    const mrrTrend = lastMRR > 0
      ? (((currentMRR - lastMRR) / lastMRR) * 100).toFixed(1)
      : "0";

    // 4. Сессии/Визиты - количество записей за последние 30 дней
    const sessionsCount = await prisma.appointment.count({
      where: {
        createdAt: {
          gte: thirtyDaysAgo,
        },
      },
    });

    const sessionsPrevious = await prisma.appointment.count({
      where: {
        createdAt: {
          gte: subDays(thirtyDaysAgo, 30),
          lte: thirtyDaysAgo,
        },
      },
    });

    const sessionsTrend = sessionsPrevious > 0
      ? (((sessionsCount - sessionsPrevious) / sessionsPrevious) * 100).toFixed(1)
      : "0";

    return NextResponse.json({
      totalUsers,
      usersTrend: `${usersTrend > 0 ? '+' : ''}${usersTrend}%`,
      activityRate: `${activityRate}%`,
      activityTrend: `${activityTrend > 0 ? '+' : ''}${activityTrend}%`,
      mrr: currentMRR,
      mrrTrend: `${mrrTrend > 0 ? '+' : ''}${mrrTrend}%`,
      sessions: sessionsCount,
      sessionsTrend: `${sessionsTrend > 0 ? '+' : ''}${sessionsTrend}%`,
    });
  } catch (error) {
    console.error("Error fetching account insights:", error);
    return NextResponse.json(
      { error: "Failed to fetch account insights" },
      { status: 500 }
    );
  }
}
