import { createApiRoute, ApiHandler } from "@/lib/api-route";
import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { format, subDays, differenceInDays, subMonths } from "date-fns";

// @ts-nocheck - отключаем проверку типов для этого файла
export async function GET(
  request: Request,
  context: { params: { employeeId: string } }
) {
  try {
    const session = await auth();
    const employeeId = context.params.employeeId;

    if (!session || !session.user || session.user.role !== "ADMIN") {
      return new NextResponse("Unauthorized", { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const fromParam = searchParams.get("from");
    const toParam = searchParams.get("to");
    
    // If dates aren't provided, use a very wide range to include all completed appointments
    // including future ones
    const fromDate = fromParam ? new Date(fromParam) : new Date(2000, 0, 1); // Jan 1, 2000
    
    // Set toDate to end of the day (23:59:59.999) to include all appointments on that day
    const toDate = toParam ? new Date(toParam) : new Date(2100, 0, 1);
    if (toParam) {
      toDate.setHours(23, 59, 59, 999);
    }
    
    console.log(`[DEBUG] Date range: ${fromDate.toISOString()} - ${toDate.toISOString()}`);

    // Get employee details
    const employee = await prisma.employee.findUnique({
      where: {
        id: employeeId
      }
    });

    if (!employee) {
      return new NextResponse("Employee not found", { status: 404 });
    }

    // Get all completed appointments for this employee in the specified period
    const appointments = await prisma.appointment.findMany({
      where: {
        status: "COMPLETED",
        employeeId: employeeId,
        date: {
          gte: fromDate.toISOString(),
          lte: toDate.toISOString()
        }
      },
      include: {
        service: true,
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
    
    console.log(`[DEBUG] Employee ${employee.name} has ${appointments.length} appointments in date range`);
    appointments.forEach(app => {
      console.log(`[DEBUG] Appointment: ${app.date} (${new Date(app.date).toISOString()})`);
    });

    // Calculate revenue metrics
    let totalRevenue = 0;
    
    appointments.forEach(appointment => {
      totalRevenue += appointment.price;
    });

    const averageAppointment = appointments.length > 0 
      ? Math.round(totalRevenue / appointments.length) 
      : 0;

    // Use the actual employee commission from the database
    const commission = `${employee.commission || 0}%`;
    
    // Вычисляем выплату: Выручка - Комиссия салона (вместо расчета комиссии)
    // Ранее: salary = выручка * комиссия/100, что неверно
    // Правильно: salary = выручка - (выручка * комиссия/100)
    const commissionAmount = Math.round(totalRevenue * (employee.commission / 100));
    const salary = totalRevenue - commissionAmount;

    // Group appointments by services
    const serviceMap = new Map();
    
    appointments.forEach(appointment => {
      const { serviceId, service, price } = appointment;
      
      if (!serviceMap.has(serviceId)) {
        serviceMap.set(serviceId, {
          name: service.name,
          count: 0,
          revenue: 0
        });
      }
      
      const serviceData = serviceMap.get(serviceId);
      serviceData.count += 1;
      serviceData.revenue += price;
    });
    
    const serviceBreakdown = Array.from(serviceMap.values()).map(service => {
      const percentage = Math.round((service.revenue / totalRevenue) * 100) || 0;
      return {
        ...service,
        revenue: `${service.revenue.toLocaleString('ru-RU')} ₽`,
        percentage
      };
    });

    // Generate monthly revenue data for the chart (instead of yearly)
    const monthlyData = [];
    const currentDate = new Date();
    
    // Get data for last 30 days, divided into daily intervals
    for (let i = 29; i >= 0; i--) {
      const day = subDays(currentDate, i);
      const dayStart = new Date(new Date(day).setHours(0, 0, 0, 0));
      const dayEnd = new Date(new Date(day).setHours(23, 59, 59, 999));
      
      // Get daily appointments
      const dailyAppointments = await prisma.appointment.findMany({
        where: {
          status: "COMPLETED",
          date: {
            gte: dayStart.toISOString(),
            lte: dayEnd.toISOString(),
          },
          employeeId: employeeId
        }
      });
      
      // Calculate daily revenue
      let dailyRevenue = 0;
      dailyAppointments.forEach(appointment => {
        dailyRevenue += appointment.price;
      });
      
      monthlyData.push({
        day: format(dayStart, "dd.MM"),
        revenue: dailyRevenue
      });
    }

    // Get payment history (simulated for now)
    const paymentHistory = [];
    const currentMonth = new Date();
    
    for (let i = 0; i < 5; i++) {
      const paymentMonth = subMonths(currentMonth, i);
      const monthStart = new Date(paymentMonth.getFullYear(), paymentMonth.getMonth(), 1, 0, 0, 0, 0);
      const monthEnd = new Date(paymentMonth.getFullYear(), paymentMonth.getMonth() + 1, 0, 23, 59, 59, 999);
      
      // Get monthly appointments for this payment period
      const paymentAppointments = await prisma.appointment.findMany({
        where: {
          status: "COMPLETED",
          date: {
            gte: monthStart.toISOString(),
            lte: monthEnd.toISOString(),
          },
          employeeId: employeeId
        }
      });
      
      // Calculate payment amount
      let paymentRevenue = 0;
      paymentAppointments.forEach(appointment => {
        paymentRevenue += appointment.price;
      });
      
      // Вычисляем выплату: Выручка - Комиссия салона
      const paymentCommissionAmount = Math.round(paymentRevenue * (employee.commission / 100));
      const paymentAmount = paymentRevenue - paymentCommissionAmount;
      
      // Get month name in Russian
      const monthNames = [
        "Январь", "Февраль", "Март", "Апрель", "Май", "Июнь", 
        "Июль", "Август", "Сентябрь", "Октябрь", "Ноябрь", "Декабрь"
      ];
      
      // Only add payments with non-zero amounts
      if (paymentAmount > 0) {
        paymentHistory.push({
          id: `payment-${i}`,
          period: `${monthNames[paymentMonth.getMonth()]} ${paymentMonth.getFullYear()}`,
          date: format(monthEnd, "yyyy-MM-dd"),
          amount: `${paymentAmount.toLocaleString('ru-RU')} ₽`,
          status: i === 0 ? "pending" : "paid"
        });
      }
    }

    // Construct the response data
    const responseData = {
      id: employee.id,
      name: employee.name,
      position: employee.position || "",
      image: employee.image || "/placeholders/user.svg",
      stats: {
        revenue: `${totalRevenue.toLocaleString('ru-RU')} ₽`,
        appointments: appointments.length,
        averageAppointment: `${averageAppointment.toLocaleString('ru-RU')} ₽`,
        commission,
        salary: `${salary.toLocaleString('ru-RU')} ₽`
      },
      monthlyData,
      serviceBreakdown,
      paymentHistory
    };

    return NextResponse.json(responseData);
  } catch (error) {
    console.error("[EMPLOYEE_FINANCES_GET]", error);
    return new NextResponse("Internal error", { status: 500 });
  }
} 