'use client';

import Link from "next/link";
import { useState, useEffect } from "react";
import { format } from "date-fns";
import { ru } from "date-fns/locale";
import { startOfMonth, subMonths, eachDayOfInterval } from "date-fns";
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
import { formatCurrency } from "@/lib/utils";
import { 
  ArrowLeft, 
  BanknoteIcon,
  ArrowUp,
  ArrowDown,
  Calendar,
  BadgeCheck,
  BarChart4
} from "lucide-react";
import { AppointmentWithRelations, EarningsByDate } from "./page";

type FinanceProps = {
  employee: any;
  salons: any[];
  currentMonthAppointments: AppointmentWithRelations[];
  lastMonthAppointments: AppointmentWithRelations[];
  appointmentsBySalon: Record<string, AppointmentWithRelations[]>;
  earningsByDate: EarningsByDate;
  maxEarningsDay: string;
  maxEarningsAmount: number;
};

export function FinanceClient({
  employee,
  salons,
  currentMonthAppointments: initialCurrentMonth,
  lastMonthAppointments: initialLastMonth,
  appointmentsBySalon,
  earningsByDate: initialEarningsByDate,
  maxEarningsDay: initialMaxDay,
  maxEarningsAmount: initialMaxAmount
}: FinanceProps) {
  const [selectedSalonId, setSelectedSalonId] = useState<string>("all");
  const [currentMonthAppointments, setCurrentMonthAppointments] = useState(initialCurrentMonth);
  const [lastMonthAppointments, setLastMonthAppointments] = useState(initialLastMonth);
  const [earningsByDate, setEarningsByDate] = useState(initialEarningsByDate);
  const [maxEarningsDay, setMaxEarningsDay] = useState(initialMaxDay);
  const [maxEarningsAmount, setMaxEarningsAmount] = useState(initialMaxAmount);

  // Safe format date function to avoid errors with empty arrays
  const formatMonthYear = (appointments: AppointmentWithRelations[]) => {
    if (appointments && appointments.length > 0) {
      return format(new Date(appointments[0].date), 'LLLL yyyy', {locale: ru});
    }
    return 'Нет данных';
  };

  // Get total appointments count across all time periods
  const totalAppointmentsCount = currentMonthAppointments.length + lastMonthAppointments.length;

  // Calculate earnings for current appointments
  const calculateEarnings = (apps: AppointmentWithRelations[]) => {
    return apps.reduce((total, app) => {
      return total + (app.price - (app.price * (employee.commission / 100)));
    }, 0);
  };

  const currentMonthEarnings = calculateEarnings(currentMonthAppointments);
  const lastMonthEarnings = calculateEarnings(lastMonthAppointments);
  const totalEarnings = currentMonthEarnings + lastMonthEarnings;

  // Handle salon change
  useEffect(() => {
    const today = new Date();
    const currentMonth = startOfMonth(today);
    const lastMonth = startOfMonth(subMonths(today, 1));

    // Get appointments for selected salon
    const salonAppointments = appointmentsBySalon[selectedSalonId];

    // Filter for current and last month
    const currentMonthApps = salonAppointments.filter(
      app => new Date(app.date) >= currentMonth
    );
    const lastMonthApps = salonAppointments.filter(
      app => new Date(app.date) >= lastMonth && new Date(app.date) < currentMonth
    );

    setCurrentMonthAppointments(currentMonthApps);
    setLastMonthAppointments(lastMonthApps);

    // Recalculate earnings by date
    const endDate = today;
    const startDate = new Date(today);
    startDate.setDate(startDate.getDate() - 13); // 14 days including today

    const last14Days = eachDayOfInterval({
      start: startDate,
      end: endDate
    });

    // Initialize last 14 days with zero earnings
    const newEarningsByDate: EarningsByDate = {};
    last14Days.forEach(day => {
      const dayStr = format(day, 'yyyy-MM-dd');
      newEarningsByDate[dayStr] = 0;
    });

    // Fill earnings data by day
    salonAppointments.forEach(app => {
      const appDate = new Date(app.date);
      if (appDate >= startDate && appDate <= endDate) {
        const dayStr = format(appDate, 'yyyy-MM-dd');
        const earnings = app.price - (app.price * (employee.commission / 100));
        newEarningsByDate[dayStr] = (newEarningsByDate[dayStr] || 0) + earnings;
      }
    });

    // Find day with maximum earnings
    let maxDay = '';
    let maxAmount = 0;

    Object.entries(newEarningsByDate).forEach(([day, amount]) => {
      if (amount > maxAmount) {
        maxDay = day;
        maxAmount = amount;
      }
    });

    setEarningsByDate(newEarningsByDate);
    setMaxEarningsDay(maxDay);
    setMaxEarningsAmount(maxAmount);
  }, [selectedSalonId, appointmentsBySalon, employee.commission]);

  return (
    <div className="flex flex-col min-h-screen">
      <div className="flex-1 space-y-4 p-6">
        <div className="flex items-center justify-between mb-8 animate-in slide-in-from-top-10 duration-1000">
          <div className="flex items-center gap-4">
            <Link href="/employee-dashboard">
              <Button variant="outline" size="icon" className="rounded-full h-10 w-10 transition-all hover:scale-105 hover:bg-primary hover:text-white">
                <ArrowLeft className="h-4 w-4" />
              </Button>
            </Link>
            <h1 className="text-2xl md:text-3xl font-bold bg-clip-text text-transparent bg-gradient-to-r from-primary to-primary/70">
              Финансы
            </h1>
          </div>

          {salons.length > 1 && (
            <div>
              <Select 
                defaultValue="all" 
                onValueChange={(value) => setSelectedSalonId(value)}
              >
                <SelectTrigger className="w-[180px]">
                  <SelectValue placeholder="Все салоны" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Все салоны</SelectItem>
                  {salons.map(salon => (
                    <SelectItem key={salon.id} value={salon.id}>
                      {salon.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          )}
        </div>
        
        {/* Сводка */}
        <div className="grid gap-4 grid-cols-1 sm:grid-cols-2 md:grid-cols-3 animate-in fade-in-0 slide-in-from-bottom-4 duration-700">
          <Card className="hover:shadow-md transition-shadow duration-200 border-green-200">
            <CardHeader className="pb-2">
              <CardTitle className="text-lg flex items-center gap-2">
                <BanknoteIcon className="h-5 w-5 text-green-500" />
                Доход за текущий месяц
              </CardTitle>
              <CardDescription>
                {formatMonthYear(currentMonthAppointments)}
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-green-600">
                {formatCurrency(currentMonthEarnings)}
              </div>
              <p className="text-xs text-muted-foreground mt-1">
                Комиссия: {employee.commission}%
              </p>
            </CardContent>
          </Card>
          
          <Card className="hover:shadow-md transition-shadow duration-200">
            <CardHeader className="pb-2">
              <CardTitle className="text-lg flex items-center gap-2">
                <Calendar className="h-5 w-5 text-blue-500" />
                Доход за прошлый месяц
              </CardTitle>
              <CardDescription>
                {formatMonthYear(lastMonthAppointments)}
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">
                {formatCurrency(lastMonthEarnings)}
              </div>
              <div className="flex items-center gap-1 mt-1">
                {currentMonthEarnings > lastMonthEarnings ? (
                  <>
                    <Badge variant="outline" className="bg-green-50 text-green-700 font-medium text-xs">
                      <ArrowUp className="h-3 w-3 mr-1" /> 
                      {lastMonthEarnings ? Math.round((currentMonthEarnings - lastMonthEarnings) / lastMonthEarnings * 100) : 100}%
                    </Badge>
                    <span className="text-xs text-muted-foreground">по сравнению с прошлым</span>
                  </>
                ) : (
                  <>
                    <Badge variant="outline" className="bg-red-50 text-red-700 font-medium text-xs">
                      <ArrowDown className="h-3 w-3 mr-1" /> 
                      {currentMonthEarnings ? Math.round((lastMonthEarnings - currentMonthEarnings) / lastMonthEarnings * 100) : 0}%
                    </Badge>
                    <span className="text-xs text-muted-foreground">по сравнению с текущим</span>
                  </>
                )}
              </div>
            </CardContent>
          </Card>
          
          <Card className="hover:shadow-md transition-shadow duration-200">
            <CardHeader className="pb-2">
              <CardTitle className="text-lg flex items-center gap-2">
                <BadgeCheck className="h-5 w-5 text-violet-500" />
                Общая статистика
              </CardTitle>
              <CardDescription>
                За последние 60 дней
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">
                {formatCurrency(totalEarnings)}
              </div>
              <div className="grid grid-cols-2 gap-2 mt-2">
                <div className="bg-muted/30 p-2 rounded-lg">
                  <p className="text-xs text-muted-foreground">Кол-во услуг</p>
                  <p className="font-semibold">{totalAppointmentsCount}</p>
                </div>
                <div className="bg-muted/30 p-2 rounded-lg">
                  <p className="text-xs text-muted-foreground">Ср. чек</p>
                  <p className="font-semibold">
                    {totalAppointmentsCount ? formatCurrency(totalEarnings / totalAppointmentsCount) : 0}
                  </p>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>
        
        {/* График и транзакции */}
        <div className="grid gap-4 grid-cols-1 md:grid-cols-7 animate-in fade-in-0 slide-in-from-bottom-8 duration-1000 delay-100">
          {/* График */}
          <Card className="col-span-1 md:col-span-4">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <BarChart4 className="h-5 w-5 text-primary" />
                Динамика дохода
              </CardTitle>
              <CardDescription>
                Заработок по дням текущего месяца
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="h-[200px] w-full flex items-end gap-[2px] sm:gap-1">
                {Object.entries(earningsByDate).map(([day, amount], index) => {
                  // Calculate bar height as percentage of max earnings (max height = 180px)
                  const maxHeight = 180;
                  const height = maxEarningsAmount ? (amount / maxEarningsAmount) * maxHeight : 0;
                  const date = new Date(day);
                  
                  return (
                    <div key={day} className="flex flex-col items-center flex-1 group relative">
                      <div 
                        className={`w-full rounded-t-sm ${day === maxEarningsDay ? 'bg-primary' : 'bg-primary/30'} transition-all duration-300 hover:bg-primary`}
                        style={{ height: `${Math.max(height, 4)}px` }}
                      >
                        {/* Tooltip */}
                        <div className="absolute bottom-full left-1/2 -translate-x-1/2 mb-2 px-2 py-1 bg-popover rounded-md text-xs opacity-0 group-hover:opacity-100 transition-opacity whitespace-nowrap shadow-sm border z-50 pointer-events-none">
                          {format(date, 'dd MMM')}: {formatCurrency(amount)}
                        </div>
                      </div>
                      <span className="text-[8px] sm:text-[9px] text-muted-foreground mt-1 rotate-45 origin-left truncate max-w-[20px]">
                        {format(date, 'dd.MM')}
                      </span>
                    </div>
                  );
                })}
              </div>
            </CardContent>
          </Card>
          
          {/* Транзакции */}
          <Card className="col-span-1 md:col-span-3">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <BanknoteIcon className="h-5 w-5 text-primary" />
                Последние операции
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-4 overflow-x-hidden">
                {currentMonthAppointments.slice(0, 5).map((appointment, index) => (
                  <div key={appointment.id} className="flex items-start justify-between pb-3 border-b last:border-0 animate-in fade-in-0 slide-in-from-bottom-4 duration-700" style={{ animationDelay: `${index * 100}ms` }}>
                    <div className="flex gap-3">
                      <div className="p-2 rounded-md bg-primary/10 text-primary">
                        <BadgeCheck className="h-4 w-4" />
                      </div>
                      <div>
                        <div className="font-medium">{appointment.service.name}</div>
                        <div className="text-sm text-muted-foreground">{format(new Date(appointment.date), 'dd MMMM, HH:mm', { locale: ru })}</div>
                      </div>
                    </div>
                    <div className="font-medium text-right">
                      +{formatCurrency(appointment.price - (appointment.price * (employee.commission / 100)))}
                    </div>
                  </div>
                ))}
                
                {currentMonthAppointments.length === 0 && (
                  <div className="flex flex-col items-center justify-center py-10 text-center">
                    <div className="bg-muted/30 p-3 rounded-full mb-3">
                      <Calendar className="h-6 w-6 text-muted-foreground" />
                    </div>
                    <h3 className="font-medium mb-1">Нет транзакций</h3>
                    <p className="text-sm text-muted-foreground px-6">
                      Транзакции появятся здесь после завершения записей
                    </p>
                  </div>
                )}
              </div>
            </CardContent>
            {currentMonthAppointments.length > 5 && (
              <CardFooter className="pt-0">
                <Button variant="outline" className="w-full">
                  Показать все транзакции ({currentMonthAppointments.length})
                </Button>
              </CardFooter>
            )}
          </Card>
        </div>
        
        {/* Табы для детальной информации */}
        <Tabs defaultValue="earnings" className="animate-in fade-in-0 slide-in-from-bottom-12 duration-1000 delay-200">
          <TabsList className="grid w-full grid-cols-2 md:w-[400px]">
            <TabsTrigger value="earnings">История заработка</TabsTrigger>
            <TabsTrigger value="commissions">Комиссия и выплаты</TabsTrigger>
          </TabsList>
          <TabsContent value="earnings" className="mt-6">
            <Card>
              <CardHeader>
                <CardTitle>История заработка</CardTitle>
                <CardDescription>
                  Полная история ваших заработков по выполненным услугам
                </CardDescription>
              </CardHeader>
              <CardContent>
                <div className="rounded-md border">
                  <div className="grid grid-cols-4 sm:grid-cols-6 p-2 sm:p-3 text-sm font-medium text-muted-foreground bg-muted/50">
                    <div className="col-span-2 sm:col-span-2 md:col-span-3">Услуга</div>
                    <div className="text-center">Дата</div>
                    <div className="text-center hidden md:block">Комиссия</div>
                    <div className="text-right">Сумма</div>
                  </div>
                  
                  <div className="divide-y">
                    {currentMonthAppointments.map((appointment) => {
                      const earnings = appointment.price - (appointment.price * (employee.commission / 100));
                      const commission = appointment.price * (employee.commission / 100);
                      
                      return (
                        <div key={appointment.id} className="grid grid-cols-4 sm:grid-cols-6 p-2 sm:p-3 text-sm hover:bg-muted/30 transition-colors">
                          <div className="col-span-2 sm:col-span-2 md:col-span-3 font-medium truncate">
                            {appointment.service.name}
                          </div>
                          <div className="text-center text-muted-foreground text-xs sm:text-sm">
                            {format(new Date(appointment.date), 'dd.MM.yyyy')}
                          </div>
                          <div className="text-center text-muted-foreground hidden md:block">
                            {formatCurrency(commission)}
                          </div>
                          <div className="text-right font-medium">
                            {formatCurrency(earnings)}
                          </div>
                        </div>
                      );
                    })}
                    
                    {currentMonthAppointments.length === 0 && (
                      <div className="p-6 text-center text-muted-foreground">
                        Нет записей для отображения
                      </div>
                    )}
                  </div>
                </div>
              </CardContent>
            </Card>
          </TabsContent>
          <TabsContent value="commissions" className="mt-6">
            <Card>
              <CardHeader>
                <CardTitle>Структура комиссий и выплат</CardTitle>
                <CardDescription>
                  Информация о вашей текущей ставке комиссии и выплатах
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-6">
                <div>
                  <h3 className="text-lg font-medium">Ваша комиссия</h3>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mt-3">
                    <Card>
                      <CardContent className="p-6">
                        <div className="flex items-center justify-between mb-3">
                          <p className="text-muted-foreground">Текущая ставка комиссии:</p>
                          <Badge className="bg-primary/10 text-primary font-medium hover:bg-primary/20 transition-colors">
                            {employee.commission}%
                          </Badge>
                        </div>
                        <p className="text-sm text-muted-foreground">
                          Это процент, который удерживается салоном с каждой оказанной вами услугой
                        </p>
                      </CardContent>
                    </Card>
                    
                    <Card>
                      <CardContent className="p-6">
                        <div className="flex items-center justify-between mb-3">
                          <p className="text-muted-foreground">Ваша доля:</p>
                          <Badge className="bg-green-100 text-green-700 font-medium">
                            {100 - employee.commission}%
                          </Badge>
                        </div>
                        <p className="text-sm text-muted-foreground">
                          Это процент, который вы получаете с каждой оказанной услугой
                        </p>
                      </CardContent>
                    </Card>
                  </div>
                </div>
                
                <div>
                  <h3 className="text-lg font-medium">Расчет за текущий месяц</h3>
                  <div className="mt-3 border rounded-lg divide-y">
                    <div className="p-4 flex justify-between">
                      <span className="text-muted-foreground">Общая сумма услуг:</span>
                      <span className="font-medium">
                        {formatCurrency(currentMonthAppointments.reduce((sum: number, app: AppointmentWithRelations) => sum + app.price, 0))}
                      </span>
                    </div>
                    <div className="p-4 flex justify-between">
                      <span className="text-muted-foreground">Комиссия салона ({employee.commission}%):</span>
                      <span className="font-medium text-red-600">
                        -{formatCurrency(currentMonthAppointments.reduce((sum: number, app: AppointmentWithRelations) => 
                          sum + (app.price * (employee.commission / 100)), 0))}
                      </span>
                    </div>
                    <div className="p-4 flex justify-between">
                      <span className="font-medium">Ваш доход:</span>
                      <span className="font-bold text-green-600">
                        {formatCurrency(currentMonthEarnings)}
                      </span>
                    </div>
                  </div>
                </div>
                
                <div>
                  <h3 className="text-lg font-medium">График выплат</h3>
                  <p className="text-sm text-muted-foreground mt-1">
                    Выплаты производятся 15-го и 30-го числа каждого месяца. Свяжитесь с администратором для получения дополнительной информации.
                  </p>
                </div>
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      </div>
    </div>
  );
} 