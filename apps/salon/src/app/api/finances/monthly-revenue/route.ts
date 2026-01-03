// @ts-nocheck - отключаем проверку типов для этого файла
import { createApiRoute, ApiHandler } from "@/lib/api-route";
import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { addMonths, format, parseISO, subMonths } from "date-fns";
import { ru } from "date-fns/locale";

export async function GET(request: Request) {
  try {
    // Проверка авторизации
    const session = await auth();
    
    if (!session?.user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    
    // Получаем параметры запроса
    const { searchParams } = new URL(request.url);
    const fromParam = searchParams.get("from");
    const toParam = searchParams.get("to");
    const salonId = searchParams.get("salonId");
    
    console.log("Monthly revenue API called with params:", { 
      from: fromParam, 
      to: toParam, 
      salonId 
    });
    
    // Если даты не указаны, используем последние 6 месяцев
    const today = new Date();
    const defaultStartDate = subMonths(today, 6);
    
    // Парсим даты из параметров или используем значения по умолчанию
    const fromDate = fromParam ? parseISO(fromParam) : defaultStartDate;
    const toDate = toParam ? parseISO(toParam) : today;
    
    console.log("Date range for monthly revenue:", { 
      fromDate: fromDate.toISOString(), 
      toDate: toDate.toISOString() 
    });
    
    // Получаем все завершенные записи за указанный период
    const appointments = await prisma.appointment.findMany({
      where: {
        status: "COMPLETED",
        date: {
          gte: fromDate,
          lte: toDate,
        },
        ...(salonId && salonId !== "all" ? { salonId: salonId } : {}),
      },
      include: {
        service: true,
      },
    });
    
    console.log(`Found ${appointments.length} completed appointments in date range`);
    
    // Создаем массив месяцев за указанный период
    const monthlyRevenueMap = new Map();
    let currentMonth = new Date(fromDate);
    
    // Инициализируем все месяцы в диапазоне с нулевым доходом
    while (currentMonth <= toDate) {
      const monthKey = format(currentMonth, "yyyy-MM");
      // Используем номер месяца для получения названия в именительном падеже
      const monthIndex = currentMonth.getMonth();
      const monthNames = ['Янв', 'Фев', 'Мар', 'Апр', 'Май', 'Июн', 'Июл', 'Авг', 'Сен', 'Окт', 'Ноя', 'Дек'];
      const monthName = monthNames[monthIndex];
      
      monthlyRevenueMap.set(monthKey, {
        month: monthName,
        revenue: 0
      });
      
      currentMonth = addMonths(currentMonth, 1);
    }
    
    console.log(`Initialized ${monthlyRevenueMap.size} months in revenue map`);
    
    // Считаем доход по месяцам
    for (const appointment of appointments) {
      // Получаем месяц записи в формате "yyyy-MM"
      const appointmentMonth = format(new Date(appointment.date), "yyyy-MM");
      
      // Если месяц есть в нашем диапазоне, добавляем доход
      if (monthlyRevenueMap.has(appointmentMonth)) {
        // Добавляем доход за запись к соответствующему месяцу
        const monthData = monthlyRevenueMap.get(appointmentMonth);
        monthData.revenue += appointment.price;
        monthlyRevenueMap.set(appointmentMonth, monthData);
      }
    }
    
    // Проверяем, что хотя бы в одном месяце есть данные о доходах
    let hasData = false;
    monthlyRevenueMap.forEach((data) => {
      if (data.revenue > 0) {
        hasData = true;
      }
    });
    
    console.log(`Monthly revenue has data: ${hasData}`);
    
    // Если данных нет, возвращаем пустой массив
    if (!hasData) {
      console.warn("No revenue data found for any month in date range");
      return NextResponse.json([]);
    }
    
    // Преобразуем Map в массив и сортируем по месяцам
    const monthlyRevenue = Array.from(monthlyRevenueMap.entries())
      .map(([key, value]) => {
        console.log(`Month ${key}: ${value.month} - Revenue: ${value.revenue}`);
        return value;
      })
      .sort((a, b) => {
        // Определяем порядок месяцев
        const months = ['Янв', 'Фев', 'Мар', 'Апр', 'Май', 'Июн', 'Июл', 'Авг', 'Сен', 'Окт', 'Ноя', 'Дек'];
        return months.indexOf(a.month) - months.indexOf(b.month);
      });
    
    console.log("Returning monthly revenue data:", monthlyRevenue);
    
    // Возвращаем данные о месячных доходах
    return NextResponse.json(monthlyRevenue);
  } catch (error) {
    console.error("Error fetching monthly revenue:", error);
    return NextResponse.json(
      { error: "Failed to fetch monthly revenue data" },
      { status: 500 }
    );
  }
} 