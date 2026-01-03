// @ts-nocheck - отключаем проверку типов для этого файла
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { format, startOfMonth, endOfMonth, startOfWeek, endOfWeek, subMonths, eachDayOfInterval } from "date-fns";
import { ru } from "date-fns/locale";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  CardFooter,
} from "@/components/ui/card";
import {
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger
} from "@/components/ui/tabs";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { formatCurrency } from "@/lib/utils";
import { 
  ArrowLeft, 
  BanknoteIcon,
  ArrowUp,
  ArrowDown,
  Calendar,
  Plus,
  Search,
  BadgeCheck,
  CalendarDays,
  BarChart4
} from "lucide-react";
import { Appointment, AppointmentStatus } from "@/generated/client";
import { FinanceClient } from "@/app/employee-dashboard/finance/client";

// Types
export type AppointmentWithRelations = Appointment & {
  user: {
    id: string;
    name: string | null;
    email: string | null;
    phone: string | null;
  };
  service: {
    id: string;
    name: string;
  };
  salon: {
    id: string;
    name: string;
  };
};

export type EarningsByDate = {
  [key: string]: number;
};

export default async function EmployeeFinancePage() {
  const session = await auth();
  
  if (!session?.user) {
    return null;
  }
  
  const employee = await prisma.employee.findFirst({
    where: {
      userId: session.user.id
    },
    include: {
      employeeSalons: {
        include: {
          salon: true
        }
      }
    }
  });
  
  if (!employee) {
    return (
      <div className="flex flex-col min-h-screen">
        <div className="flex-1 space-y-4 p-6">
          <div className="flex items-center justify-between">
            <h1 className="text-2xl font-bold">Финансы</h1>
          </div>
          <div className="border border-red-200 rounded-md">
            <div className="px-4 py-3 bg-red-50">
              <h3 className="text-lg font-medium text-red-600">Ошибка доступа</h3>
              <p className="text-sm text-red-700">
                Не удалось найти данные сотрудника. Пожалуйста, обратитесь к администратору.
              </p>
            </div>
          </div>
        </div>
      </div>
    );
  }
  
  // Get salons for this employee  
  const salons = employee.employeeSalons.map(es => es.salon);
  
  // Получаем даты для фильтрации
  const today = new Date();
  const currentMonth = startOfMonth(today);
  const lastMonth = startOfMonth(subMonths(today, 1));
  
  // Получаем все завершенные записи сотрудника за текущий и прошлый месяц
  const appointments = await prisma.appointment.findMany({
    where: {
      employeeId: employee.id,
      status: 'COMPLETED',
      date: {
        gte: lastMonth
      }
    },
    include: {
      user: true,
      service: true,
      salon: true
    },
    orderBy: {
      date: 'desc'
    }
  });
  
  // Group appointments by salon
  const appointmentsBySalon: Record<string, AppointmentWithRelations[]> = {};
  salons.forEach(salon => {
    appointmentsBySalon[salon.id] = appointments.filter(app => app.salonId === salon.id);
  });
  
  // Also keep all appointments for "all salons" view
  appointmentsBySalon['all'] = appointments;
  
  // Фильтруем записи по периодам
  const currentMonthAppointments = appointments.filter(
    app => new Date(app.date) >= currentMonth
  );
  
  const lastMonthAppointments = appointments.filter(
    app => new Date(app.date) >= lastMonth && new Date(app.date) < currentMonth
  );
  
  // Готовим данные для графика по дням текущего месяца
  const earningsByDate: EarningsByDate = {};
  
  // Создаем диапазон дат за последние 14 дней вместо всего текущего месяца
  const endDate = today;
  const startDate = new Date(today);
  startDate.setDate(startDate.getDate() - 13); // 14 дней включая сегодня
  
  const last14Days = eachDayOfInterval({
    start: startDate,
    end: endDate
  });
  
  // Инициализируем последние 14 дней нулевыми доходами
  last14Days.forEach(day => {
    const dayStr = format(day, 'yyyy-MM-dd');
    earningsByDate[dayStr] = 0;
  });
  
  // Заполняем данные о доходах по дням
  appointments.forEach(app => {
    const appDate = new Date(app.date);
    // Проверяем, что дата находится в нашем диапазоне
    if (appDate >= startDate && appDate <= endDate) {
      const dayStr = format(appDate, 'yyyy-MM-dd');
      const earnings = app.price - (app.price * (employee.commission / 100));
      earningsByDate[dayStr] = (earningsByDate[dayStr] || 0) + earnings;
    }
  });
  
  // Находим день с максимальным доходом
  let maxEarningsDay = '';
  let maxEarningsAmount = 0;
  
  Object.entries(earningsByDate).forEach(([day, amount]) => {
    if (amount > maxEarningsAmount) {
      maxEarningsDay = day;
      maxEarningsAmount = amount;
    }
  });
  
  return (
    <FinanceClient
      employee={employee}
      salons={salons}
      currentMonthAppointments={currentMonthAppointments}
      lastMonthAppointments={lastMonthAppointments}
      appointmentsBySalon={appointmentsBySalon}
      earningsByDate={earningsByDate}
      maxEarningsDay={maxEarningsDay}
      maxEarningsAmount={maxEarningsAmount}
    />
  );
} 