import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { db } from "@/lib/db";
import { startOfDay, endOfDay, startOfWeek, endOfWeek, startOfMonth, endOfMonth, subDays } from "date-fns";
import { logger } from '@/lib/production-logger';


export async function GET(request: NextRequest) {
  try {
    const session = await auth();
    if (!session?.user || session.user.role !== "ADMIN") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const now = new Date();
    const todayStart = startOfDay(now);
    const todayEnd = endOfDay(now);
    const weekStart = startOfWeek(now, { weekStartsOn: 1 });
    const weekEnd = endOfWeek(now, { weekStartsOn: 1 });
    const monthStart = startOfMonth(now);
    const monthEnd = endOfMonth(now);
    const last7DaysStart = startOfDay(subDays(now, 7));

    // Получаем все данные параллельно
    const [
      appointmentsToday,
      appointmentsWeek,
      completedToday,
      completedWeek,
      cancelledToday,
      cancelledWeek,
      cancelledMonth,
      noShowToday,
      noShowWeek,
      revenueToday,
      revenueWeek,
      revenueMonth,
      clientsData,
      popularServices,
      employeeWorkload,
    ] = await Promise.all([
      // Записи сегодня
      db.appointment.findMany({
        where: { date: { gte: todayStart, lte: todayEnd } },
        include: { service: true, employee: true },
      }),
      
      // Записи за неделю
      db.appointment.findMany({
        where: { date: { gte: weekStart, lte: weekEnd } },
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
      
      // Отмененные сегодня
      db.appointment.findMany({
        where: { 
          status: "CANCELLED",
          date: { gte: todayStart, lte: todayEnd }
        },
      }),
      
      // Отмененные за неделю
      db.appointment.findMany({
        where: { 
          status: "CANCELLED",
          date: { gte: weekStart, lte: weekEnd }
        },
      }),
      
      // Отмененные за месяц
      db.appointment.findMany({
        where: { 
          status: "CANCELLED",
          date: { gte: monthStart, lte: monthEnd }
        },
      }),
      
      // Неявки сегодня
      db.appointment.findMany({
        where: { 
          status: "NO_SHOW",
          date: { gte: todayStart, lte: todayEnd }
        },
      }),
      
      // Неявки за неделю
      db.appointment.findMany({
        where: { 
          status: "NO_SHOW",
          date: { gte: weekStart, lte: weekEnd }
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
      
      // Активные клиенты (с записями за последние 30 дней)
      db.user.findMany({
        where: { role: "CLIENT" },
        include: {
          appointments: {
            where: {
              date: { gte: subDays(now, 30) },
            },
          },
          _count: {
            select: { appointments: true },
          },
        },
      }).then(clients => {
        const active = clients.filter(c => (c.appointments?.length || 0) > 0).length;
        const returning = clients.filter(c => (c._count?.appointments || 0) >= 3).length;
        return { active, returning };
      }),
      
      // Популярные услуги (топ 5 за месяц)
      db.appointment.findMany({
        where: {
          date: { gte: monthStart, lte: monthEnd },
          serviceId: { not: null },
        },
        select: { serviceId: true },
      }).then(async (appointments) => {
        // Подсчитываем количество записей по каждой услуге
        const serviceCounts: Record<string, number> = {};
        appointments.forEach(apt => {
          if (apt.serviceId) {
            serviceCounts[apt.serviceId] = (serviceCounts[apt.serviceId] || 0) + 1;
          }
        });
        
        // Сортируем по количеству и берем топ-5
        const topServices = Object.entries(serviceCounts)
          .sort((a, b) => b[1] - a[1])
          .slice(0, 5);
        
        // Получаем информацию об услугах
        const services = await Promise.all(
          topServices.map(async ([serviceId, count]) => {
            try {
              const service = await db.service.findUnique({
                where: { id: serviceId },
                select: { id: true, name: true, price: true },
              });
              return {
                id: service?.id || serviceId,
                name: service?.name || 'Неизвестная услуга',
                price: service?.price || 0,
                count,
              };
            } catch {
              return {
                id: serviceId,
                name: 'Неизвестная услуга',
                price: 0,
                count,
              };
            }
          })
        );
        return services;
      }),
      
      // Загруженность сотрудников
      db.appointment.findMany({
        where: {
          date: { gte: todayStart, lte: todayEnd },
          employeeId: { not: null },
        },
        select: { employeeId: true },
      }).then(async (appointments) => {
        // Подсчитываем количество записей по каждому сотруднику
        const employeeCounts: Record<string, number> = {};
        appointments.forEach(apt => {
          if (apt.employeeId) {
            employeeCounts[apt.employeeId] = (employeeCounts[apt.employeeId] || 0) + 1;
          }
        });
        
        // Получаем информацию о сотрудниках
        const employees = await Promise.all(
          Object.entries(employeeCounts).map(async ([employeeId, count]) => {
            try {
              const employee = await db.employee.findUnique({
                where: { id: employeeId },
                select: { id: true, name: true, position: true },
              });
              return {
                id: employee?.id || employeeId,
                name: employee?.name || 'Неизвестный сотрудник',
                position: employee?.position || '',
                appointmentsCount: count,
              };
            } catch {
              return {
                id: employeeId,
                name: 'Неизвестный сотрудник',
                position: '',
                appointmentsCount: count,
              };
            }
          })
        );
        return employees.sort((a, b) => b.appointmentsCount - a.appointmentsCount);
      }),
    ]);

    // Статистика по часам за сегодня (для графика)
    const hourlyStats = Array.from({ length: 24 }, (_, hour) => {
      const hourStart = new Date(todayStart);
      hourStart.setHours(hour);
      const hourEnd = new Date(hourStart);
      hourEnd.setHours(hour + 1);
      
      return {
        hour: `${hour}:00`,
        confirmed: appointmentsToday.filter(
          a => a.status === "CONFIRMED" && 
          new Date(a.date).getHours() === hour
        ).length,
        completed: appointmentsToday.filter(
          a => a.status === "COMPLETED" && 
          new Date(a.date).getHours() === hour
        ).length,
      };
    });

    // Расчет конверсии
    const totalToday = appointmentsToday.length;
    const conversionRate = totalToday > 0 
      ? Math.round((completedToday.length / totalToday) * 100)
      : 0;

    // Расчет процента отмен
    const cancellationRate = appointmentsWeek.length > 0
      ? Math.round((cancelledWeek.length / appointmentsWeek.length) * 100)
      : 0;

    return NextResponse.json({
      appointments: {
        today: appointmentsToday.length,
        week: appointmentsWeek.length,
        completedToday: completedToday.length,
        completedWeek: completedWeek.length,
        cancelledToday: cancelledToday.length,
        cancelledWeek: cancelledWeek.length,
        cancelledMonth: cancelledMonth.length,
        noShowToday: noShowToday.length,
        noShowWeek: noShowWeek.length,
        hourlyStats,
        conversionRate,
        cancellationRate,
      },
      revenue: {
        today: revenueToday._sum.price || 0,
        week: revenueWeek._sum.price || 0,
        month: revenueMonth._sum.price || 0,
      },
      clients: clientsData,
      popularServices,
      employeeWorkload,
    });
  } catch (error) {
    logger.error("Error fetching CRM metrics:", error);
    // Возвращаем пустые данные вместо ошибки, чтобы страница загрузилась
    return NextResponse.json({
      appointments: {
        today: 0,
        week: 0,
        completedToday: 0,
        completedWeek: 0,
        cancelledToday: 0,
        cancelledWeek: 0,
        cancelledMonth: 0,
        noShowToday: 0,
        noShowWeek: 0,
        hourlyStats: Array.from({ length: 24 }, (_, i) => ({ hour: `${i}:00`, confirmed: 0, completed: 0 })),
        conversionRate: 0,
        cancellationRate: 0,
      },
      revenue: {
        today: 0,
        week: 0,
        month: 0,
      },
      clients: {
        active: 0,
        returning: 0,
      },
      popularServices: [],
      employeeWorkload: [],
    });
  }
}
