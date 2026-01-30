import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { db } from "@/lib/db";
import { startOfMonth, endOfMonth, subMonths, subDays } from "date-fns";
import { logger } from '@/lib/production-logger';


/**
 * GET /api/admin/dashboard/synced-records
 * Метрика "Обновленные профили" - показывает клиентов с обновленными профилями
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

    // Клиенты с обновленными профилями за месяц
    // Считаем тех, кто обновил свои данные (updatedAt в этом месяце)
    const [verifiedRecords, totalUsers, pendingUpdates] = await Promise.all([
      // Проверенные профили (обновленные за последние 7 дней)
      db.user.count({
        where: {
          role: "CLIENT",
          updatedAt: { gte: last7Days },
        },
      }),
      
      // Всего клиентов
      db.user.count({
        where: { role: "CLIENT" },
      }),
      
      // Профили с неполными данными (нет email или phone)
      db.user.count({
        where: {
          role: "CLIENT",
          OR: [
            { email: null },
            { phone: null },
          ],
        },
      }),
    ]);

    // Процент проверенных профилей
    const syncedPercentage = totalUsers > 0
      ? Math.round((verifiedRecords / totalUsers) * 100 * 100) / 100
      : 0;

    // Сравнение с прошлым месяцем
    const lastMonthStart = startOfMonth(subMonths(now, 1));
    const lastMonthEnd = endOfMonth(subMonths(now, 1));
    const lastMonth7Days = subDays(lastMonthEnd, 7);
    
    const lastMonthVerified = await db.user.count({
      where: {
        role: "CLIENT",
        updatedAt: {
          gte: lastMonth7Days,
          lte: lastMonthEnd,
        },
      },
    });

    const lastMonthTotal = await db.user.count({
      where: { role: "CLIENT" },
    });

    const lastMonthPercentage = lastMonthTotal > 0
      ? Math.round((lastMonthVerified / lastMonthTotal) * 100 * 100) / 100
      : 0;

    const growth = syncedPercentage - lastMonthPercentage;

    return NextResponse.json({
      verifiedRecords,
      totalUsers,
      pendingUpdates,
      syncedPercentage,
      lastMonthPercentage,
      growth,
      isGrowing: growth >= 0,
    });
  } catch (error) {
    logger.error("Error fetching synced records:", error);
    return NextResponse.json(
      { error: "Failed to fetch synced records" },
      { status: 500 }
    );
  }
}
