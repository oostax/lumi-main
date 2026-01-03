// @ts-nocheck - отключаем проверку типов для этого файла
import { createApiRoute, ApiHandler } from "@/lib/api-route";
import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { format, subDays, differenceInDays, parseISO } from "date-fns";
import { AppointmentStatus } from "@/generated/client";

// Define interfaces for KPI and financial data
interface EmployeeKPI {
  id: string;
  employeeId: string;
  salonId?: string | null;
  period: string;
  kpiName: string;
  targetValue: number;
  actualValue: number;
  unit: string;
  createdAt: Date;
  updatedAt: Date;
}

interface SalonFinancialData {
  id: string;
  salonId: string;
  period: string;
  revenue: number;
  expenses: number;
  profit: number;
  createdAt?: Date;
  updatedAt?: Date;
}

export async function GET(request: Request) {
  try {
    const session = await auth();

    if (!session || !session.user || session.user.role !== "ADMIN") {
      return new NextResponse("Unauthorized", { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const fromParam = searchParams.get("from");
    const toParam = searchParams.get("to");
    const employeeId = searchParams.get("employeeId");
    const salonId = searchParams.get("salonId");
    
    const fromDate = fromParam ? new Date(fromParam) : subDays(new Date(), 30);
    const toDate = toParam ? new Date(toParam) : new Date();

    // Параметры запроса для appointments
    const appointmentsWhere = {
      status: "COMPLETED" as AppointmentStatus,
      date: {
        gte: fromDate,
        lte: toDate,
      },
      ...(employeeId && employeeId !== "all" ? { employeeId } : {}),
      ...(salonId && salonId !== "all" ? { salonId } : {}),
    };

    // Get all completed appointments for the specified period, ordered by createdAt in descending order
    const appointments = await prisma.appointment.findMany({
      where: appointmentsWhere,
      include: {
        service: true,
        employee: true,
        salon: true,
        user: {
          select: {
            id: true,
            name: true,
            phone: true,
            email: true
          }
        }
      },
      orderBy: {
        createdAt: 'desc'
      }
    });

    // Calculate total revenue, appointment count, and average check
    let totalRevenue = 0;
    
    appointments.forEach(appointment => {
      totalRevenue += appointment.price;
    });

    const averageCheck = appointments.length > 0 
      ? Math.round(totalRevenue / appointments.length) 
      : 0;

    // Group appointments by employees
    const employeeMap = new Map();
    
    // Сначала загрузим всех сотрудников для получения общих сведений
    const employeeQueryParams = {};
    if (employeeId && employeeId !== "all") {
      Object.assign(employeeQueryParams, { id: employeeId });
    }
    if (salonId && salonId !== "all") {
      Object.assign(employeeQueryParams, { 
        employeeSalons: { some: { salonId } } 
      });
    }
    
    const allEmployees = await prisma.employee.findMany({
      where: employeeQueryParams,
      select: {
        id: true,
        name: true,
        image: true,
        commission: true,
      },
    });

    // Инициализируем мапу со всеми сотрудниками со значениями по умолчанию
    allEmployees.forEach(employee => {
      employeeMap.set(employee.id, {
        id: employee.id,
        name: employee.name || `Сотрудник ${employee.id}`,
        image: employee.image || null,
        appointments: 0,
        revenue: 0,
        commission: `${employee.commission || 0}%`, 
        salary: 0
      });
    });
    
    // Затем обновляем данные у сотрудников с записями
    appointments.forEach(appointment => {
      const { employeeId, employee, price } = appointment;
      
      if (!employeeMap.has(employeeId)) {
        employeeMap.set(employeeId, {
          id: employeeId,
          name: employee?.name || `Сотрудник ${employeeId}`,
          image: employee?.image || null,
          appointments: 0,
          revenue: 0,
          commission: `${employee?.commission || 0}%`, 
          salary: 0
        });
      }
      
      const employeeData = employeeMap.get(employeeId);
      employeeData.appointments += 1;
      employeeData.revenue += price;
      const commissionAmount = Math.round(employeeData.revenue * (employee?.commission / 100));
      employeeData.salary = employeeData.revenue - commissionAmount;
    });
    
    const employeeFinances = Array.from(employeeMap.values());

    // Group appointments by services
    const serviceMap = new Map();
    
    appointments.forEach(appointment => {
      const { serviceId, service, price } = appointment;
      
      if (!serviceMap.has(serviceId)) {
        serviceMap.set(serviceId, {
          id: serviceId,
          name: service?.name || 'Услуга без названия',
          count: 0,
          revenue: 0,
          averagePrice: service?.price || 0
        });
      }
      
      const serviceData = serviceMap.get(serviceId);
      serviceData.count += 1;
      serviceData.revenue += price;
      serviceData.averagePrice = Math.round(serviceData.revenue / serviceData.count);
    });
    
    const serviceFinances = Array.from(serviceMap.values());

    // Group appointments by salons
    const salonMap = new Map();
    
    appointments.forEach(appointment => {
      const { salonId, salon, price } = appointment;
      
      if (!salonMap.has(salonId)) {
        salonMap.set(salonId, {
          id: salonId,
          name: salon?.name || 'Салон без названия',
          appointments: 0,
          revenue: 0,
          expenses: 0,
          profit: 0
        });
      }
      
      const salonData = salonMap.get(salonId);
      salonData.appointments += 1;
      salonData.revenue += price;

      // Расчет затрат на зарплату сотрудникам (выплаченная сумма)
      const employeeCommission = price * (appointment.employee?.commission / 100);
      salonData.expenses += employeeCommission;
      
      // Расчет прибыли (доход - расходы)
      salonData.profit = salonData.revenue - salonData.expenses;
    });
    
    const salonFinances = Array.from(salonMap.values());

    // Get data for previous period to calculate growth
    // Calculate current period length in days
    const periodLength = differenceInDays(toDate, fromDate);
    
    // Create dates for previous period
    const previousToDate = subDays(fromDate, 1); // Previous period ends one day before current period
    const previousFromDate = subDays(previousToDate, periodLength); // And has the same length

    // Check if dates are valid
    if (isNaN(previousFromDate.getTime()) || isNaN(previousToDate.getTime())) {
      console.error("Invalid dates for previous period:", { previousFromDate, previousToDate });
      
      // Use default period instead of invalid dates
      const defaultPreviousToDate = subDays(fromDate, 1);
      const defaultPreviousFromDate = subDays(defaultPreviousToDate, 30);
      
      const previousAppointments = await prisma.appointment.findMany({
        where: {
          status: "COMPLETED" as AppointmentStatus,
          date: {
            gte: defaultPreviousFromDate,
            lte: defaultPreviousToDate,
          },
          ...(employeeId && employeeId !== "all" ? { employeeId } : {}),
          ...(salonId && salonId !== "all" ? { salonId } : {}),
        },
      });
      
      // Calculate previous revenue
      let previousRevenue = 0;
      previousAppointments.forEach(appointment => {
        previousRevenue += appointment.price;
      });
      
      // Calculate revenue growth
      let growthPercentage = 0;
      if (previousRevenue > 0) {
        growthPercentage = ((totalRevenue - previousRevenue) / previousRevenue) * 100;
      }
      
      const revenueData = {
        total: totalRevenue,
        appointments: appointments.length,
        averageCheck,
        growth: growthPercentage,
      };
      
      // Получаем данные по KPI сотрудников, если указан ID сотрудника
      let employeeKPIs: EmployeeKPI[] = [];
      if (employeeId && employeeId !== 'all') {
        // Получаем период в формате YYYY-MM для поиска в базе данных
        const currentPeriod = format(toDate, "yyyy-MM");
        
        // Проверка существования таблицы EmployeeKPI
        const tablesInDb = await prisma.$queryRaw`
          SELECT table_name
          FROM information_schema.tables
          WHERE table_schema = 'public'
        `;
        
        // @ts-ignore - Проверка существования таблицы
        const employeeKPITableExists = Array.isArray(tablesInDb) && tablesInDb.some((t: unknown) => t.table_name === 'EmployeeKPI');
        
        if (employeeKPITableExists) {
          try {
            // @ts-ignore - Получаем данные по KPI если таблица существует
            employeeKPIs = await prisma.employeeKPI.findMany({
              where: {
                employeeId,
                period: currentPeriod,
                ...(salonId && salonId !== "all" ? { salonId } : {}),
              },
              orderBy: {
                createdAt: 'desc'
              }
            });
          } catch (error) {
            console.error("Error fetching EmployeeKPI data:", error);
            employeeKPIs = [];
          }
        }
      }
      
      // Получаем финансы салонов из базы данных при запросе для конкретного салона
      let salonFinancialData: SalonFinancialData[] = [];
      if (salonId && salonId !== 'all') {
        // Получаем период в формате YYYY-MM для поиска в базе данных
        const currentPeriod = format(toDate, "yyyy-MM");
        
        // Проверка существования таблицы SalonFinances
        const tablesInDb = await prisma.$queryRaw`
          SELECT table_name
          FROM information_schema.tables
          WHERE table_schema = 'public'
        `;
        
        // @ts-ignore - Проверка существования таблицы
        const salonFinancesTableExists = Array.isArray(tablesInDb) && tablesInDb.some((t: unknown) => t.table_name === 'SalonFinances');
        
        if (salonFinancesTableExists) {
          try {
            // @ts-ignore - Получаем данные по финансам салона если таблица существует
            salonFinancialData = await prisma.salonFinances.findMany({
              where: {
                salonId,
                period: currentPeriod
              },
              orderBy: {
                period: 'desc'
              }
            });
          } catch (error) {
            console.error("Error fetching SalonFinances data:", error);
            salonFinancialData = [];
          }
        }
      }
      
      return NextResponse.json({
        revenueData,
        employeeFinances,
        serviceFinances,
        salonFinances,
        employeeKPIs: employeeKPIs || [],
        salonFinancialData: salonFinancialData || [],
        fromDate: format(fromDate, "yyyy-MM-dd"),
        toDate: format(toDate, "yyyy-MM-dd"),
      });
    }

    const previousAppointments = await prisma.appointment.findMany({
      where: {
        status: "COMPLETED" as AppointmentStatus,
        date: {
          gte: previousFromDate,
          lte: previousToDate,
        },
        ...(employeeId && employeeId !== "all" ? { employeeId } : {}),
        ...(salonId && salonId !== "all" ? { salonId } : {}),
      },
    });

    // Calculate previous revenue
    let previousRevenue = 0;
    previousAppointments.forEach(appointment => {
      previousRevenue += appointment.price;
    });

    // Calculate revenue growth
    let growthPercentage = 0;
    if (previousRevenue > 0) {
      growthPercentage = ((totalRevenue - previousRevenue) / previousRevenue) * 100;
    }

    const revenueData = {
      total: totalRevenue,
      appointments: appointments.length,
      averageCheck,
      growth: growthPercentage,
    };

    // Получаем данные по KPI сотрудников, если указан ID сотрудника
    let employeeKPIs: EmployeeKPI[] = [];
    if (employeeId && employeeId !== 'all') {
      // Получаем период в формате YYYY-MM для поиска в базе данных
      const currentPeriod = format(toDate, "yyyy-MM");
      
      // Проверка существования таблицы EmployeeKPI
      const tablesInDb = await prisma.$queryRaw`
        SELECT table_name
        FROM information_schema.tables
        WHERE table_schema = 'public'
      `;
      
      // @ts-ignore - Проверка существования таблицы
      const employeeKPITableExists = Array.isArray(tablesInDb) && tablesInDb.some((t: unknown) => t.table_name === 'EmployeeKPI');
      
      if (employeeKPITableExists) {
        try {
          // @ts-ignore - Получаем данные по KPI если таблица существует
          employeeKPIs = await prisma.employeeKPI.findMany({
            where: {
              employeeId,
              period: currentPeriod,
              ...(salonId && salonId !== "all" ? { salonId } : {}),
            },
            orderBy: {
              createdAt: 'desc'
            }
          });
        } catch (error) {
          console.error("Error fetching EmployeeKPI data:", error);
          employeeKPIs = [];
        }
      }
    }
    
    // Получаем финансы салонов из базы данных при запросе для конкретного салона
    let salonFinancialData: SalonFinancialData[] = [];
    if (salonId && salonId !== 'all') {
      // Получаем период в формате YYYY-MM для поиска в базе данных
      const currentPeriod = format(toDate, "yyyy-MM");
      
      // Проверка существования таблицы SalonFinances
      const tablesInDb = await prisma.$queryRaw`
        SELECT table_name
        FROM information_schema.tables
        WHERE table_schema = 'public'
      `;
      
      // @ts-ignore - Проверка существования таблицы
      const salonFinancesTableExists = Array.isArray(tablesInDb) && tablesInDb.some((t: unknown) => t.table_name === 'SalonFinances');
      
      if (salonFinancesTableExists) {
        try {
          // @ts-ignore - Получаем данные по финансам салона если таблица существует
          salonFinancialData = await prisma.salonFinances.findMany({
            where: {
              salonId,
              period: currentPeriod
            },
            orderBy: {
              period: 'desc'
            }
          });
        } catch (error) {
          console.error("Error fetching SalonFinances data:", error);
          salonFinancialData = [];
        }
      }
    }

    return NextResponse.json({
      revenueData,
      employeeFinances,
      serviceFinances,
      salonFinances,
      employeeKPIs: employeeKPIs || [],
      salonFinancialData: salonFinancialData || [],
      fromDate: format(fromDate, "yyyy-MM-dd"),
      toDate: format(toDate, "yyyy-MM-dd"),
    });
  } catch (error) {
    console.error("[FINANCES_GET]", error);
    return new NextResponse("Internal error", { status: 500 });
  }
} 