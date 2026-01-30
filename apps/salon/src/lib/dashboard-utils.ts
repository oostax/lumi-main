/**
 * Утилиты для работы с данными dashboard
 */

import { RevenueDataPoint } from "@/components/dashboard/revenue-chart";

/**
 * Генерирует mock данные для графика доходов
 * @param days Количество дней
 * @returns Массив данных для графика
 */
export function generateMockRevenueData(days: number = 30): RevenueDataPoint[] {
  const data: RevenueDataPoint[] = [];
  const today = new Date();

  for (let i = days - 1; i >= 0; i--) {
    const date = new Date(today);
    date.setDate(date.getDate() - i);

    // Генерируем случайные данные с трендом
    const baseRevenue = 15000 + Math.random() * 10000;
    const trend = (days - i) * 200; // Растущий тренд
    const revenue = Math.round(baseRevenue + trend);
    const appointments = Math.round(5 + Math.random() * 10);

    data.push({
      date: date.toISOString().split("T")[0],
      revenue,
      appointments,
    });
  }

  return data;
}

/**
 * Вычисляет процент изменения между двумя значениями
 * @param current Текущее значение
 * @param previous Предыдущее значение
 * @returns Процент изменения
 */
export function calculatePercentChange(current: number, previous: number): number {
  if (previous === 0) return current > 0 ? 100 : 0;
  return Math.round(((current - previous) / previous) * 100);
}

/**
 * Вычисляет статистику по данным о доходах
 * @param data Данные о доходах
 * @param previousData Данные за предыдущий период для сравнения
 * @returns Объект со статистикой
 */
export function calculateRevenueStats(
  data: RevenueDataPoint[],
  previousData?: RevenueDataPoint[]
) {
  const totalRevenue = data.reduce((sum, item) => sum + item.revenue, 0);
  const totalAppointments = data.reduce((sum, item) => sum + item.appointments, 0);
  const avgCheck = totalAppointments > 0 ? totalRevenue / totalAppointments : 0;

  let revenueChange = 0;
  let appointmentsChange = 0;
  let avgCheckChange = 0;

  if (previousData && previousData.length > 0) {
    const prevTotalRevenue = previousData.reduce((sum, item) => sum + item.revenue, 0);
    const prevTotalAppointments = previousData.reduce(
      (sum, item) => sum + item.appointments,
      0
    );
    const prevAvgCheck =
      prevTotalAppointments > 0 ? prevTotalRevenue / prevTotalAppointments : 0;

    revenueChange = calculatePercentChange(totalRevenue, prevTotalRevenue);
    appointmentsChange = calculatePercentChange(totalAppointments, prevTotalAppointments);
    avgCheckChange = calculatePercentChange(avgCheck, prevAvgCheck);
  }

  return {
    totalRevenue,
    totalAppointments,
    avgCheck,
    revenueChange,
    appointmentsChange,
    avgCheckChange,
    conversionRate: 75.5, // Mock данные
    conversionChange: 5, // Mock данные
  };
}

/**
 * Группирует данные по неделям
 * @param data Данные о доходах
 * @returns Сгруппированные данные
 */
export function groupByWeek(data: RevenueDataPoint[]): RevenueDataPoint[] {
  const weeks = new Map<string, { revenue: number; appointments: number; count: number }>();

  data.forEach((item) => {
    const date = new Date(item.date);
    const weekStart = new Date(date);
    weekStart.setDate(date.getDate() - date.getDay());
    const weekKey = weekStart.toISOString().split("T")[0];

    const existing = weeks.get(weekKey) || { revenue: 0, appointments: 0, count: 0 };
    weeks.set(weekKey, {
      revenue: existing.revenue + item.revenue,
      appointments: existing.appointments + item.appointments,
      count: existing.count + 1,
    });
  });

  return Array.from(weeks.entries()).map(([date, data]) => ({
    date,
    revenue: data.revenue,
    appointments: data.appointments,
  }));
}

/**
 * Группирует данные по месяцам
 * @param data Данные о доходах
 * @returns Сгруппированные данные
 */
export function groupByMonth(data: RevenueDataPoint[]): RevenueDataPoint[] {
  const months = new Map<string, { revenue: number; appointments: number }>();

  data.forEach((item) => {
    const date = new Date(item.date);
    const monthKey = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-01`;

    const existing = months.get(monthKey) || { revenue: 0, appointments: 0 };
    months.set(monthKey, {
      revenue: existing.revenue + item.revenue,
      appointments: existing.appointments + item.appointments,
    });
  });

  return Array.from(months.entries()).map(([date, data]) => ({
    date,
    revenue: data.revenue,
    appointments: data.appointments,
  }));
}
