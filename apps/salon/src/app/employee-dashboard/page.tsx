import Link from "next/link";
import { Card, CardContent, CardDescription, CardHeader, CardTitle, CardFooter } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { BentoGrid } from "@/components/ui/bento-grid";
import { 
  UserCircle, 
  CalendarDays, 
  Clock, 
  BanknoteIcon, 
  ChevronRight,
  Calendar,
  User,
  Star,
  CheckCircle2,
  XCircle,
  AlertCircle,
  Clock3,
  Tag
} from "lucide-react";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { formatCurrency, cn } from "@/lib/utils";
import { format } from "date-fns";
import { ru } from "date-fns/locale";
import { Appointment, Employee, AppointmentStatus } from "@/generated/client";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

type EmployeeWithRelations = Employee & {
  employeeSalons?: {
    salon: {
      id: string;
      name: string;
    }
  }[];
  appointments: (Appointment & {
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
    finalPrice?: number;
    salon: {
      id: string;
      name: string;
    };
  })[];
};

export default async function EmployeeDashboardPage() {
  const session = await auth();
  
  if (!session?.user) {
    return null;
  }
  
  // Получаем данные сотрудника
  const employee = await prisma.employee.findFirst({
    where: {
      userId: session.user.id
    },
    include: {
      employeeSalons: {
        include: {
          salon: true
        }
      },
      appointments: {
        where: {
          date: {
            gte: new Date(new Date().setHours(0, 0, 0, 0)) // Записи с начала текущего дня
          }
        },
        include: {
          user: true,
          service: true,
          salon: true
        },
        orderBy: {
          date: 'asc'
        }
      }
    }
  });
  
  if (!employee) {
    return (
      <div className="flex flex-col min-h-screen">
        <div className="flex-1 space-y-4 p-6">
          <div className="flex items-center justify-between">
            <h1 className="text-2xl font-bold">Панель сотрудника</h1>
          </div>
          <Card className="border-red-200">
            <CardHeader className="bg-red-50">
              <CardTitle className="text-red-600">Ошибка доступа</CardTitle>
              <CardDescription>
                Не удалось найти данные сотрудника. Пожалуйста, обратитесь к администратору.
              </CardDescription>
            </CardHeader>
          </Card>
        </div>
      </div>
    );
  }
  
  // Получаем основной салон сотрудника (первый в списке, если есть)
  const primarySalon = employee.employeeSalons?.[0]?.salon;
  
  // Получаем все будущие записи (не ограничиваемся сегодняшним днем)
  const allFutureAppointments = await prisma.appointment.findMany({
    where: {
      employeeId: employee.id,
      date: {
        gte: new Date() // С текущего момента
      }
    },
    include: {
      user: true,
      service: true,
      salon: true
    },
    orderBy: {
      date: 'asc'
    }
  });
  
  // Получаем историю записей (прошедшие записи)
  const pastAppointments = await prisma.appointment.findMany({
    where: {
      employeeId: employee.id,
      date: {
        lt: new Date() // До текущего момента
      }
    },
    include: {
      user: true,
      service: true,
      salon: true
    },
    orderBy: {
      date: 'desc' // От новых к старым
    },
    take: 20 // Ограничиваем количество
  });
  
  // Получаем статистику сотрудника
  const todayAppointments = allFutureAppointments.filter(appointment => 
    format(new Date(appointment.date), 'yyyy-MM-dd') === format(new Date(), 'yyyy-MM-dd')
  );
  
  const tomorrowAppointments = allFutureAppointments.filter(appointment => {
    const tomorrow = new Date();
    tomorrow.setDate(tomorrow.getDate() + 1);
    return format(new Date(appointment.date), 'yyyy-MM-dd') === format(tomorrow, 'yyyy-MM-dd');
  });
  
  // Записи, ожидающие подтверждения
  const pendingAppointments = allFutureAppointments.filter(appointment => 
    appointment.status === "PENDING"
  );
  
  // Подтвержденные ближайшие записи (на сегодня)
  const confirmedTodayAppointments = todayAppointments.filter(appointment => 
    appointment.status === "CONFIRMED"
  );
  
  // Записи, которые нужно завершить (подтвержденные на сегодня, время которых прошло)
  const needCompletionAppointments = confirmedTodayAppointments.filter(appointment => 
    new Date(appointment.date).getTime() < new Date().getTime()
  );
  
  // Получаем доход сотрудника за сегодня (условный расчет)
  const todayEarnings = todayAppointments.reduce((total, appointment) => {
    // Используем безопасный способ получения finalPrice, если он есть
    const price = 'finalPrice' in appointment && 
      typeof appointment.finalPrice === 'number' && 
      appointment.finalPrice !== appointment.price
        ? appointment.finalPrice 
        : appointment.price;
    return total + (price - (price * (employee.commission / 100)));
  }, 0);
  
  // Функция для безопасного получения цены записи
  const getAppointmentPrice = (appointment: any): number => {
    if (!appointment) return 0;
    
    if ('finalPrice' in appointment && 
        typeof appointment.finalPrice === 'number' && 
        appointment.finalPrice !== appointment.price) {
      return appointment.finalPrice;
    } 
    return appointment.price;
  };
  
  // Получаем записи на текущий месяц
  const currentMonthAppointments = await prisma.appointment.count({
    where: {
      employeeId: employee.id,
      date: {
        gte: new Date(new Date().getFullYear(), new Date().getMonth(), 1)
      },
      status: {
        not: "CANCELLED"
      }
    }
  });
  
  // Получаем отзывы для вычисления среднего рейтинга
  const reviews = await prisma.employeeReview.findMany({
    where: {
      employeeId: employee.id,
      status: "APPROVED"
    },
    select: {
      rating: true
    }
  });
  
  // Получаем количество отзывов
  const reviewsCount = reviews.length;
  
  // Вычисляем средний рейтинг на основе одобренных отзывов
  const averageRating = reviewsCount > 0 
    ? (reviews.reduce((sum, review) => sum + review.rating, 0) / reviewsCount).toFixed(1)
    : "5.0";
  
  // Данные для панели
  const bentoItems = [
    {
      title: "Записей сегодня:",
      description: todayAppointments.length > 0 ? "Ближайшая через " + getTimeUntilNext(todayAppointments) : "Нет записей на сегодня",
      icon: <Calendar className="h-4 w-4 text-blue-500" />,
      meta: String(todayAppointments.length),
      href: "/employee-dashboard/appointments",
      tags: ["CЕГОДНЯ"],
      extraContent: todayAppointments.length > 0 ? (
        <div className="mt-4 text-xs text-muted-foreground pt-4 border-t">
          <span className="font-medium">Ближайшая запись:</span> {format(new Date(todayAppointments[0].date), 'HH:mm', { locale: ru })}
        </div>
      ) : null,
    },
    {
      title: "Доход сегодня:",
      description: `Комиссия салона: ${employee.commission}%`,
      icon: <BanknoteIcon className="h-4 w-4 text-green-500" />,
      meta: formatCurrency(todayEarnings),
      href: "/employee-dashboard/finance",
      extraContent: (
        <div className="mt-4 text-xs text-muted-foreground pt-4 border-t">
          <span className="font-medium">Ваша доля:</span> {100 - employee.commission}%
        </div>
      ),
    },
    {
      title: "Ожидают подтверждения:",
      description: pendingAppointments.length > 0 ? "Записи требуют вашего внимания" : "Все записи подтверждены",
      icon: <AlertCircle className="h-4 w-4 text-yellow-500" />,
      meta: String(pendingAppointments.length),
      href: "/employee-dashboard/appointments?filter=pending",
      tags: pendingAppointments.length > 0 ? ["ВАЖНО"] : [],
      hasPersistentHover: pendingAppointments.length > 0,
      extraContent: pendingAppointments.length > 0 ? (
        <div className="mt-4">
          <Link href="/employee-dashboard/appointments?filter=pending">
            <Button size="sm" variant="outline" className="w-full text-xs text-yellow-700 border-yellow-200 bg-yellow-50 hover:bg-yellow-100">
              Подтвердить запись{pendingAppointments.length > 1 ? "и" : "ь"}
            </Button>
          </Link>
        </div>
      ) : null,
    },
    {
      title: "Отзывы:",
      description: "Средний рейтинг: " + averageRating,
      icon: <Star className="h-4 w-4 text-amber-500" />,
      meta: String(reviewsCount),
      href: "/employee-dashboard/reviews",
      tags: reviewsCount > 0 ? ["РЕЙТИНГ"] : [],
      extraContent: reviewsCount > 0 ? (
        <div className="mt-4 flex">
          {[1, 2, 3, 4, 5].map(star => (
            <Star key={star} 
              className={`h-3 w-3 ${parseFloat(averageRating) >= star ? "fill-yellow-500 text-yellow-500" : "text-muted"}`} 
            />
          ))}
        </div>
      ) : null,
    },
    {
      title: "Записи на завтра:",
      description: tomorrowAppointments.length > 0 
        ? `${tomorrowAppointments.length} ${tomorrowAppointments.length === 1 ? 'запись' : tomorrowAppointments.length < 5 ? 'записи' : 'записей'}`
        : "На завтра записей нет",
      icon: <CalendarDays className="h-4 w-4 text-indigo-500" />,
      meta: String(tomorrowAppointments.length),
      href: "/employee-dashboard/appointments?date=tomorrow",
      colSpan: 2,
      extraContent: tomorrowAppointments.length > 0 ? (
        <div className="mt-4 text-xs text-muted-foreground pt-4 border-t">
          <span className="font-medium">Первая запись:</span> {format(new Date(tomorrowAppointments[0].date), 'HH:mm', { locale: ru })} - {tomorrowAppointments[0].service.name}
        </div>
      ) : null,
    },
    {
      title: "Записи на месяц:",
      description: `Всего ${currentMonthAppointments} запис${currentMonthAppointments === 1 ? 'ь' : currentMonthAppointments < 5 ? 'и' : 'ей'} в этом месяце`,
      icon: <Clock className="h-4 w-4 text-purple-500" />,
      meta: String(currentMonthAppointments),
      href: "/employee-dashboard/appointments",
      extraContent: (
        <div className="mt-4 text-xs text-muted-foreground pt-4 border-t">
          {format(new Date(), 'LLLL yyyy', { locale: ru })}
        </div>
      ),
    },
  ];

  return (
    <div className="flex flex-col min-h-screen employee-dashboard-page">
      <div className="flex-1 space-y-6 p-2 pt-1 md:p-6 animate-in fade-in-5 duration-700">
        <div className="flex flex-col md:flex-row md:items-center justify-between p-4 md:p-6 bg-gradient-to-r from-primary/10 to-primary/5 rounded-xl mb-6 shadow-sm transition-all hover:shadow-md animate-in slide-in-from-top-10 duration-1000">
          <div>
            <h1 className="text-2xl md:text-3xl font-bold mb-2 bg-clip-text text-transparent bg-gradient-to-r from-primary to-primary/70">
              Добро пожаловать, {employee.name.split(' ')[0]}!
            </h1>
            <p className="text-muted-foreground flex flex-wrap items-center gap-2">
              {format(new Date(), 'd MMMM, EEEE', { locale: ru })}
              {primarySalon && (
                <span className="text-sm px-2 py-0.5 bg-primary/10 rounded-full">
                  Основной салон: {primarySalon.name}
                </span>
              )}
              {employee.employeeSalons && employee.employeeSalons.length > 1 && (
                <span className="text-sm px-2 py-0.5 bg-primary/5 rounded-full flex items-center">
                  +{employee.employeeSalons.length - 1} {employee.employeeSalons.length === 2 ? 'салон' : 'салона'}
                </span>
              )}
            </p>
          </div>
          <div className="flex items-center gap-4 mt-4 md:mt-0">
            <Link href="/employee-dashboard/profile">
              <Button variant="outline" className="transition-all hover:scale-105 hover:bg-primary hover:text-white animate-in fade-in-50 slide-in-from-right-10 duration-1000">
                <User className="mr-2 h-4 w-4" />
                Мой профиль
              </Button>
            </Link>
            <Link href="/employee-dashboard/schedule">
              <Button variant="outline" className="transition-all hover:scale-105 hover:bg-primary hover:text-white animate-in fade-in-50 slide-in-from-right-20 duration-1000 delay-150">
                <Clock className="mr-2 h-4 w-4" />
                Расписание
              </Button>
            </Link>
          </div>
        </div>
        
        {/* Статистика */}
        <div className="animate-in fade-in-50 slide-in-from-bottom-10">
          <BentoGrid items={bentoItems} />
        </div>
        
        {/* Нуждаются в завершении (сегодняшние записи, которые уже прошли) */}
        {needCompletionAppointments.length > 0 && (
          <Card className="overflow-hidden border-blue-200 animate-in fade-in-0 slide-in-from-bottom-10 duration-500 hover:shadow-md">
            <CardHeader className="bg-blue-50/50">
              <CardTitle className="flex items-center text-lg">
                <CheckCircle2 className="mr-2 h-5 w-5 text-blue-500" />
                Требуют завершения ({needCompletionAppointments.length})
              </CardTitle>
              <CardDescription>
                Эти посещения уже прошли и требуют отметки о завершении
              </CardDescription>
            </CardHeader>
            <CardContent className="p-0">
              <div className="divide-y">
                {needCompletionAppointments.map((appointment, index) => (
                  <div
                    key={appointment.id}
                    className="p-4 hover:bg-blue-50/30 transition-colors flex flex-col sm:flex-row sm:items-center justify-between gap-4 animate-in fade-in-0 slide-in-from-bottom-4"
                    style={{ animationDelay: `${index * 50}ms` }}
                  >
                    <div className="flex items-start gap-3">
                      <Avatar className="h-10 w-10 border border-blue-200">
                        <AvatarFallback className="bg-blue-100 text-blue-800">
                          {appointment.user.name ? getUserInitials(appointment.user.name) : "?"}
                        </AvatarFallback>
                      </Avatar>
                      <div>
                        <p className="font-medium">{appointment.service.name}</p>
                        <p className="text-sm text-muted-foreground flex flex-wrap gap-1 items-center">
                          {appointment.user.name || 'Клиент'} • {appointment.user.phone || 'Нет телефона'}
                          {appointment.salon && (
                            <span className="text-xs bg-primary/5 px-1.5 py-0.5 rounded">
                              {appointment.salon.name}
                            </span>
                          )}
                        </p>
                      </div>
                    </div>
                    <div className="flex flex-col items-end">
                      <div className="font-medium">
                        {format(new Date(appointment.date), 'HH:mm', { locale: ru })}
                      </div>
                      <div className="flex items-center gap-2 mt-1">
                        <Badge variant="outline" className="bg-blue-100/50 text-blue-700 hover:bg-blue-100">
                          {formatCurrency(getAppointmentPrice(appointment))}
                        </Badge>
                        <Link href={`/employee-dashboard/appointments?action=complete&id=${appointment.id}`}>
                          <Button size="sm" variant="outline" className="h-7 gap-1 text-xs border-blue-200 bg-blue-50 hover:bg-blue-100 text-blue-700">
                            <CheckCircle2 className="h-3 w-3" />
                            Завершить
                          </Button>
                        </Link>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
              <div className="p-4 bg-muted/10">
                <Link href="/employee-dashboard/appointments?filter=completion">
                  <Button variant="ghost" className="w-full justify-between text-muted-foreground hover:text-primary">
                    Все требующие завершения
                    <ChevronRight className="h-4 w-4" />
                  </Button>
                </Link>
              </div>
            </CardContent>
          </Card>
        )}
        
        {/* Записи */}
        <Tabs defaultValue="upcoming" className="transition-all animate-in fade-in-0 slide-in-from-bottom-20 duration-1000 delay-200">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-4">
            <div className="flex flex-col sm:flex-row gap-4">
              <TabsList className="p-1 bg-muted/50">
                <TabsTrigger value="upcoming" className="transition-all data-[state=active]:bg-primary data-[state=active]:text-primary-foreground">
                  Ближайшие
                </TabsTrigger>
                <TabsTrigger value="pending" className="transition-all data-[state=active]:bg-primary data-[state=active]:text-primary-foreground">
                  Ожидающие ({pendingAppointments.length})
                </TabsTrigger>
                <TabsTrigger value="history" className="transition-all data-[state=active]:bg-primary data-[state=active]:text-primary-foreground">
                  История
                </TabsTrigger>
              </TabsList>
              
              {employee.employeeSalons && employee.employeeSalons.length > 1 && (
                <Select defaultValue="all">
                  <SelectTrigger className="w-[180px] h-9 bg-muted/30">
                    <SelectValue placeholder="Фильтр по салону" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">Все салоны</SelectItem>
                    {employee.employeeSalons.map(({ salon }) => (
                      <SelectItem key={salon.id} value={salon.id}>
                        {salon.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}
            </div>
            
            <Link href="/employee-dashboard/appointments">
              <Button variant="outline" className="transition-all hover:bg-primary hover:text-white group w-full sm:w-auto justify-between">
                Все записи
                <ChevronRight className="h-4 w-4 ml-2 transition-transform group-hover:translate-x-1" />
              </Button>
            </Link>
          </div>
          
          {/* Ближайшие записи */}
          <TabsContent value="upcoming" className="space-y-4 transition-all animate-in fade-in-50 slide-in-from-left-8 duration-300">
            <Card className="overflow-hidden">
              <CardHeader>
                <CardTitle className="flex items-center">
                  <CalendarDays className="mr-2 h-5 w-5 text-blue-500" />
                  Ближайшие записи
                </CardTitle>
                <CardDescription>
                  Подтвержденные записи на ближайшее время
                </CardDescription>
              </CardHeader>
              <CardContent className="p-0">
                {allFutureAppointments.filter(app => app.status === "CONFIRMED").length > 0 ? (
                  <div className="divide-y">
                    {allFutureAppointments
                      .filter(app => app.status === "CONFIRMED")
                      .slice(0, 5)
                      .map((appointment, index) => {
                        const appointmentDate = new Date(appointment.date);
                        const isToday = format(appointmentDate, 'yyyy-MM-dd') === format(new Date(), 'yyyy-MM-dd');
                        
                        return (
                          <div
                            key={appointment.id}
                            className="p-4 hover:bg-muted/50 transition-colors flex flex-col sm:flex-row sm:items-center justify-between gap-4 animate-in fade-in-0 slide-in-from-bottom-4"
                            style={{ animationDelay: `${index * 50}ms` }}
                          >
                            <div className="flex items-start gap-3">
                              <Avatar className="h-10 w-10 border">
                                <AvatarFallback className={getClientAvatarColor(appointment.user.name)}>
                                  {getUserInitials(appointment.user.name)}
                                </AvatarFallback>
                              </Avatar>
                              <div>
                                <p className="font-medium">{appointment.service.name}</p>
                                <div className="flex gap-2 items-center">
                                  <p className="text-sm text-muted-foreground">
                                    {appointment.user.name || 'Клиент'}
                                  </p>
                                  {!isToday && (
                                    <Badge variant="outline" className="text-xs bg-muted/30">
                                      {format(appointmentDate, 'd MMMM', { locale: ru })}
                                    </Badge>
                                  )}
                                  {appointment.salon && (
                                    <span className="text-xs text-muted-foreground bg-primary/5 px-1.5 py-0.5 rounded">
                                      {appointment.salon.name}
                                    </span>
                                  )}
                                </div>
                              </div>
                            </div>
                            <div className="flex flex-col items-end">
                              <div className="flex items-center gap-2">
                                <Badge 
                                  className={cn(
                                    "font-medium",
                                    isToday ? "bg-blue-100 text-blue-800 hover:bg-blue-200" : "bg-muted"
                                  )}
                                >
                                  <Clock3 className="mr-1 h-3 w-3" />
                                  {format(appointmentDate, 'HH:mm', { locale: ru })}
                                </Badge>
                              </div>
                              <div className="text-sm mt-1">
                                <span className="flex items-center text-sm">
                                  <Tag className="h-3 w-3 mr-1" />
                                  {formatCurrency(getAppointmentPrice(appointment))}
                                </span>
                              </div>
                            </div>
                          </div>
                        );
                      })}
                  </div>
                ) : (
                  <div className="flex flex-col items-center justify-center py-8 px-4 text-center">
                    <Calendar className="h-12 w-12 text-muted-foreground mb-4 opacity-20" />
                    <p className="text-lg font-medium mb-1">Нет подтвержденных записей</p>
                    <p className="text-sm text-muted-foreground">У вас нет подтвержденных записей на ближайшее время.</p>
                  </div>
                )}
              </CardContent>
              {allFutureAppointments.filter(app => app.status === "CONFIRMED").length > 5 && (
                <CardFooter className="bg-muted/10 p-4">
                  <Link href="/employee-dashboard/appointments?filter=confirmed" className="w-full">
                    <Button variant="ghost" className="w-full justify-between text-muted-foreground hover:text-primary">
                      Показать все подтвержденные записи
                      <ChevronRight className="h-4 w-4" />
                    </Button>
                  </Link>
                </CardFooter>
              )}
            </Card>
          </TabsContent>
          
          {/* Ожидающие подтверждения */}
          <TabsContent value="pending" className="space-y-4 transition-all animate-in fade-in-50 slide-in-from-right-8 duration-300">
            <Card className="overflow-hidden">
              <CardHeader className={pendingAppointments.length > 0 ? "bg-yellow-50/50" : ""}>
                <CardTitle className="flex items-center">
                  <AlertCircle className="mr-2 h-5 w-5 text-yellow-500" />
                  Записи ожидающие подтверждения
                </CardTitle>
                <CardDescription>
                  Эти записи требуют вашего подтверждения
                </CardDescription>
              </CardHeader>
              <CardContent className="p-0">
                {pendingAppointments.length > 0 ? (
                  <div className="divide-y">
                    {pendingAppointments.slice(0, 5).map((appointment, index) => (
                      <div
                        key={appointment.id}
                        className="p-4 hover:bg-yellow-50/30 transition-colors flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                      >
                        <div className="flex items-start gap-3">
                          <Avatar className="h-10 w-10 border border-yellow-200">
                            <AvatarFallback className="bg-yellow-100 text-yellow-800">
                              {getUserInitials(appointment.user.name)}
                            </AvatarFallback>
                          </Avatar>
                          <div>
                            <p className="font-medium">{appointment.service.name}</p>
                            <div className="flex flex-wrap gap-2 items-center">
                              <p className="text-sm text-muted-foreground">
                                {appointment.user.name || 'Клиент'}
                              </p>
                              <Badge variant="outline" className="text-xs bg-muted/30">
                                {format(new Date(appointment.date), 'd MMMM', { locale: ru })}
                              </Badge>
                              {appointment.salon && (
                                <span className="text-xs text-muted-foreground bg-primary/5 px-1.5 py-0.5 rounded">
                                  {appointment.salon.name}
                                </span>
                              )}
                            </div>
                          </div>
                        </div>
                        <div className="flex flex-col items-end">
                          <div className="font-medium">
                            {format(new Date(appointment.date), 'HH:mm', { locale: ru })}
                          </div>
                          <div className="flex items-center gap-2 mt-1">
                            <Link href={`/employee-dashboard/appointments?action=confirm&id=${appointment.id}`}>
                              <Button size="sm" variant="outline" className="h-7 gap-1 text-xs border-green-200 bg-green-50 hover:bg-green-100 text-green-700">
                                <CheckCircle2 className="h-3 w-3" />
                                Подтвердить
                              </Button>
                            </Link>
                            <Link href={`/employee-dashboard/appointments?action=cancel&id=${appointment.id}`}>
                              <Button size="sm" variant="outline" className="h-7 gap-1 text-xs border-red-200 bg-red-50 hover:bg-red-100 text-red-700">
                                <XCircle className="h-3 w-3" />
                                Отменить
                              </Button>
                            </Link>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="flex flex-col items-center justify-center py-8 px-4 text-center">
                    <CheckCircle2 className="h-12 w-12 text-green-500 mb-4 opacity-70" />
                    <p className="text-lg font-medium mb-1">Нет ожидающих записей</p>
                    <p className="text-sm text-muted-foreground">Все ваши записи подтверждены или обработаны.</p>
                  </div>
                )}
              </CardContent>
              {pendingAppointments.length > 5 && (
                <CardFooter className="bg-muted/10 p-4">
                  <Link href="/employee-dashboard/appointments?filter=pending" className="w-full">
                    <Button variant="ghost" className="w-full justify-between text-muted-foreground hover:text-primary">
                      Показать все ожидающие записи
                      <ChevronRight className="h-4 w-4" />
                    </Button>
                  </Link>
                </CardFooter>
              )}
            </Card>
          </TabsContent>
          
          {/* История */}
          <TabsContent value="history" className="space-y-4 transition-all animate-in fade-in-50 slide-in-from-bottom-8 duration-300">
            <Card className="overflow-hidden">
              <CardHeader>
                <CardTitle className="flex items-center">
                  <Clock className="mr-2 h-5 w-5 text-gray-500" />
                  История записей
                </CardTitle>
                <CardDescription>
                  Прошедшие записи и их статусы
                </CardDescription>
              </CardHeader>
              <CardContent className="p-0">
                {pastAppointments.length > 0 ? (
                  <div className="divide-y">
                    {pastAppointments.slice(0, 5).map((appointment) => (
                      <div
                        key={appointment.id}
                        className="p-4 hover:bg-muted/50 transition-colors flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                      >
                        <div className="flex items-start gap-3">
                          <Avatar className="h-10 w-10 border">
                            <AvatarFallback className={getClientAvatarColor(appointment.user.name)}>
                              {getUserInitials(appointment.user.name)}
                            </AvatarFallback>
                          </Avatar>
                          <div>
                            <p className="font-medium">{appointment.service.name}</p>
                            <p className="text-sm text-muted-foreground">
                              {format(new Date(appointment.date), 'd MMMM, HH:mm', { locale: ru })}
                            </p>
                          </div>
                        </div>
                        <div className="flex flex-col items-end">
                          <Badge 
                            className={cn(
                              getStatusBadgeClass(appointment.status),
                              "capitalize"
                            )}
                          >
                            {getStatusText(appointment.status)}
                          </Badge>
                          <div className="text-sm mt-1">
                            <span className="flex items-center text-sm">
                              <Tag className="h-3 w-3 mr-1" />
                              {formatCurrency(getAppointmentPrice(appointment))}
                            </span>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="flex flex-col items-center justify-center py-8 px-4 text-center">
                    <Clock className="h-12 w-12 text-muted-foreground mb-4 opacity-20" />
                    <p className="text-lg font-medium mb-1">Нет прошедших записей</p>
                    <p className="text-sm text-muted-foreground">История записей пока пуста.</p>
                  </div>
                )}
              </CardContent>
              {pastAppointments.length > 0 && (
                <CardFooter className="bg-muted/10 p-4">
                  <Link href="/employee-dashboard/appointments?filter=history" className="w-full">
                    <Button variant="ghost" className="w-full justify-between text-muted-foreground hover:text-primary">
                      Показать всю историю
                      <ChevronRight className="h-4 w-4" />
                    </Button>
                  </Link>
                </CardFooter>
              )}
            </Card>
          </TabsContent>
        </Tabs>
      </div>
    </div>
  );
}

// Helper function to get user initials for avatar
function getUserInitials(name: string | null): string {
  if (!name) return "?";
  
  const parts = name.trim().split(/\s+/);
  if (parts.length === 1) return parts[0].substring(0, 2).toUpperCase();
  
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

// Helper function to get avatar color based on client name
function getClientAvatarColor(name: string | null): string {
  if (!name) return "bg-gray-200 text-gray-600";
  
  const colors = [
    "bg-pink-100 text-pink-800",
    "bg-purple-100 text-purple-800",
    "bg-blue-100 text-blue-800",
    "bg-green-100 text-green-800",
    "bg-yellow-100 text-yellow-800",
    "bg-orange-100 text-orange-800",
    "bg-red-100 text-red-800",
    "bg-teal-100 text-teal-800",
    "bg-cyan-100 text-cyan-800",
  ];
  
  const hashCode = name.split('').reduce((acc, char) => {
    return acc + char.charCodeAt(0);
  }, 0);
  
  return colors[hashCode % colors.length];
}

function getStatusText(status: string): string {
  switch (status) {
    case "PENDING":
      return "Ожидание";
    case "CONFIRMED":
      return "Подтверждено";
    case "COMPLETED":
      return "Завершено";
    case "CANCELLED":
      return "Отменено";
    case "NO_SHOW":
      return "Неявка";
    default:
      return status;
  }
}

function getStatusBadgeClass(status: string): string {
  switch (status) {
    case "PENDING":
      return "bg-yellow-100 text-yellow-800 dark:bg-yellow-900/30 dark:text-yellow-500";
    case "CONFIRMED":
      return "bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-500";
    case "COMPLETED":
      return "bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-500";
    case "CANCELLED":
      return "bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-500";
    case "NO_SHOW":
      return "bg-gray-100 text-gray-800 dark:bg-gray-900/30 dark:text-gray-500";
    default:
      return "bg-gray-100 text-gray-800 dark:bg-gray-900/30 dark:text-gray-500";
  }
}

interface AppointmentWithDate {
  date: string | Date;
  [key: string]: any;
}

function getTimeUntilNext(appointments: AppointmentWithDate[]): string {
  if (!appointments || appointments.length === 0) {
    return "нет записей";
  }

  const now = new Date();
  const upcoming = appointments.find(app => new Date(app.date) > now);
  
  if (!upcoming) {
    return "все выполнены";
  }
  
  const diff = new Date(upcoming.date).getTime() - now.getTime();
  const hours = Math.floor(diff / (1000 * 60 * 60));
  const minutes = Math.floor((diff % (1000 * 60 * 60)) / (1000 * 60));
  
  if (hours > 0) {
    return `${hours} ч. ${minutes} мин.`;
  } else {
    return `${minutes} мин.`;
  }
}

export function LoadingState() {
  return (
    <div className="flex flex-col min-h-screen">
      <div className="flex-1 space-y-4 p-6">
        <div className="flex items-center justify-between">
          <Skeleton className="h-8 w-48" />
          <div className="flex items-center gap-4">
            <Skeleton className="h-10 w-32" />
            <Skeleton className="h-10 w-32" />
          </div>
        </div>
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
          <Skeleton className="h-28" />
          <Skeleton className="h-28" />
          <Skeleton className="h-28" />
          <Skeleton className="h-28" />
        </div>
        <Skeleton className="h-64" />
      </div>
    </div>
  );
} 