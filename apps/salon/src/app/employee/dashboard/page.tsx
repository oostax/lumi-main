// @ts-nocheck - отключаем проверку типов для этого файла
import Link from "next/link";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";
import { CalendarDays, Users, Clock, Settings, Calendar, BanknoteIcon } from "lucide-react";
import { Badge } from "@/components/ui/badge";

import { viewport } from "../../viewport";

export { viewport };

export default function EmployeeDashboardPage() {
  // Моковые данные для панели
  const stats = [
    {
      title: "Клиентов сегодня",
      value: "5",
      description: "+2 по сравнению со вчера",
      icon: <Users className="h-4 w-4 text-muted-foreground" />,
    },
    {
      title: "Заработок сегодня",
      value: "8 400 ₽",
      description: "+3 200 ₽ по сравнению со вчера",
      icon: <BanknoteIcon className="h-4 w-4 text-muted-foreground" />,
    },
    {
      title: "Записей на завтра",
      value: "6",
      description: "+2 новых записей",
      icon: <CalendarDays className="h-4 w-4 text-muted-foreground" />,
    },
    {
      title: "Общее время работы",
      value: "7ч 30м",
      description: "Сегодня",
      icon: <Clock className="h-4 w-4 text-muted-foreground" />,
    },
  ];

  const appointments = [
    {
      id: "1",
      clientName: "Ирина Смирнова",
      service: "Маникюр",
      time: "10:00 - 11:30",
      status: "upcoming",
    },
    {
      id: "2",
      clientName: "Анна Иванова",
      service: "Маникюр + Педикюр",
      time: "12:00 - 14:00",
      status: "upcoming",
    },
    {
      id: "3",
      clientName: "Елена Петрова",
      service: "Маникюр",
      time: "15:00 - 16:30",
      status: "completed",
    },
    {
      id: "4",
      clientName: "Ольга Сидорова",
      service: "Педикюр",
      time: "17:00 - 18:30",
      status: "cancelled",
    },
  ];

  return (
    <div className="flex min-h-screen flex-col">
      <div className="flex-1 space-y-4 p-6">
        <div className="flex items-center justify-between">
          <h1 className="text-2xl font-bold">Личный кабинет</h1>
          <div className="flex items-center gap-4">
            <Link href="/employee/settings">
              <Button variant="outline" size="icon">
                <Settings className="h-5 w-5" />
              </Button>
            </Link>
            <Link href="/employee/schedule">
              <Button variant="outline">
                <Calendar className="mr-2 h-4 w-4" />
                Расписание
              </Button>
            </Link>
          </div>
        </div>
        
        {/* Статистика */}
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
          {stats.map((stat, index) => (
            <Card key={index}>
              <CardHeader className="flex flex-row items-center justify-between pb-2">
                <CardTitle className="text-sm font-medium">{stat.title}</CardTitle>
                {stat.icon}
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">{stat.value}</div>
                <p className="text-xs text-muted-foreground">{stat.description}</p>
              </CardContent>
            </Card>
          ))}
        </div>
        
        {/* Записи */}
        <Tabs defaultValue="today">
          <div className="flex items-center justify-between">
            <TabsList>
              <TabsTrigger value="today">Сегодня</TabsTrigger>
              <TabsTrigger value="tomorrow">Завтра</TabsTrigger>
              <TabsTrigger value="week">Неделя</TabsTrigger>
            </TabsList>
            <Link href="/employee/appointments">
              <Button variant="outline">Все записи</Button>
            </Link>
          </div>
          <TabsContent value="today" className="space-y-4">
            <div className="grid gap-4 md:grid-cols-1">
              <Card>
                <CardHeader>
                  <CardTitle>Мои записи</CardTitle>
                  <CardDescription>Список ваших записей на сегодня</CardDescription>
                </CardHeader>
                <CardContent>
                  <div className="space-y-4">
                    {appointments.map((appointment) => (
                      <div
                        key={appointment.id}
                        className="flex items-center justify-between rounded-lg border p-4"
                      >
                        <div className="flex items-center gap-4">
                          <div className="space-y-1">
                            <p className="text-sm font-medium leading-none">{appointment.clientName}</p>
                            <p className="text-sm text-muted-foreground">{appointment.service}</p>
                          </div>
                        </div>
                        <div className="flex items-center gap-4">
                          <p className="text-sm font-medium">{appointment.time}</p>
                          <Badge
                            variant={
                              appointment.status === "upcoming"
                                ? "default"
                                : appointment.status === "completed"
                                ? "outline"
                                : "destructive"
                            }
                          >
                            {appointment.status === "upcoming"
                              ? "Предстоит"
                              : appointment.status === "completed"
                              ? "Выполнено"
                              : "Отменено"}
                          </Badge>
                          {appointment.status === "upcoming" && (
                            <Button size="sm">Начать</Button>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                </CardContent>
              </Card>
            </div>
          </TabsContent>
          <TabsContent value="tomorrow" className="space-y-4">
            <Card>
              <CardHeader>
                <CardTitle>Записи на завтра</CardTitle>
                <CardDescription>Список ваших записей на завтрашний день</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="text-center py-8 text-muted-foreground">
                  Загрузка записей на завтра...
                </div>
              </CardContent>
            </Card>
          </TabsContent>
          <TabsContent value="week" className="space-y-4">
            <Card>
              <CardHeader>
                <CardTitle>Записи на неделю</CardTitle>
                <CardDescription>Список ваших записей на текущую неделю</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="text-center py-8 text-muted-foreground">
                  Загрузка записей на неделю...
                </div>
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
        
        {/* Расписание на неделю */}
        <Card>
          <CardHeader>
            <CardTitle>Моё расписание</CardTitle>
            <CardDescription>Ваше рабочее расписание на неделю</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-7 gap-4 text-center">
              {["ПН", "ВТ", "СР", "ЧТ", "ПТ", "СБ", "ВС"].map((day, index) => (
                <div key={index} className="space-y-2">
                  <div className="font-medium">{day}</div>
                  <div className={`p-2 rounded-md ${index < 5 ? "bg-green-100 dark:bg-green-900/20" : "bg-muted"}`}>
                    {index < 5 ? "10:00 - 19:00" : "Выходной"}
                  </div>
                </div>
              ))}
            </div>
            <div className="mt-4 flex justify-end">
              <Link href="/employee/schedule/edit">
                <Button variant="outline" size="sm">
                  Изменить расписание
                </Button>
              </Link>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
} 