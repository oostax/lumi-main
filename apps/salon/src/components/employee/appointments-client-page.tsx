"use client";

import Link from "next/link";
import { format, isSameDay, isAfter, isBefore } from "date-fns";
import { ru } from "date-fns/locale";
import { Appointment } from "@/generated/client";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  CardFooter
} from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
  DialogFooter,
  DialogClose
} from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { formatCurrency, cn, formatTimeWithTimeZone } from "@/lib/utils";
import { 
  ArrowLeft, 
  Calendar,
  CheckCircle2,
  XCircle,
  AlertCircle,
  ChevronRight,
  Clock3,
  History
} from "lucide-react";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { useState, useEffect } from "react";
import { motion } from "framer-motion";
import { useRouter, useSearchParams } from "next/navigation";
import { toast } from "sonner";
import { BentoGrid, BentoItem } from "@/components/ui/bento-grid";

// Типы для приложения
type AppointmentWithRelations = Appointment & {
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
  salon?: {
    id: string;
    name: string;
  };
};

type AppointmentsClientPageProps = {
  searchParamsString: string | null;
  hasSearchParams?: boolean;
  pendingAppointments: AppointmentWithRelations[];
  todayAppointments: AppointmentWithRelations[];
  tomorrowAppointments: AppointmentWithRelations[];
  historyAppointments: AppointmentWithRelations[];
  allNeedCompletionAppointments: AppointmentWithRelations[];
};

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

// Function to get status text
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

// Function to get badge class based on status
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

// Function to get highlight style for appointment
function getAppointmentHighlightStyle(appointment: AppointmentWithRelations): string {
  // Определяем, нужна ли специальная подсветка для этой записи
  const now = new Date();
  const appointmentDate = new Date(appointment.date);
  
  // Если запись ожидает подтверждения
  if (appointment.status === "PENDING") {
    return "hover:bg-yellow-50/30 border-l-4 border-yellow-400 pl-3";
  }
  
  // Если запись подтверждена, но уже прошла по времени
  if (appointment.status === "CONFIRMED" && appointmentDate <= now) {
    return "hover:bg-blue-50/30 border-l-4 border-blue-400 pl-3";
  }
  
  // Если запись на ближайший час
  const oneHourFromNow = new Date(now.getTime() + 60 * 60 * 1000);
  if (appointment.status === "CONFIRMED" && appointmentDate > now && appointmentDate <= oneHourFromNow) {
    return "hover:bg-green-50/30 border-l-4 border-green-400 pl-3";
  }
  
  return "";
}

// Функция для безопасного получения цены записи
function getAppointmentPrice(appointment: AppointmentWithRelations): number {
  return appointment.finalPrice !== undefined && 
    appointment.finalPrice !== appointment.price ? 
    appointment.finalPrice : appointment.price;
}

// Convert appointment to BentoItem format for use with BentoGrid
function appointmentToBentoItem(appointment: AppointmentWithRelations): BentoItem {
  const appointmentDate = new Date(appointment.date);
  const isPassed = isBefore(appointmentDate, new Date());
  const day = format(appointmentDate, 'd', { locale: ru });
  const month = format(appointmentDate, 'MMM', { locale: ru });
  const time = formatTimeWithTimeZone(appointmentDate);
  
  // Define button content based on appointment status
  let extraContent = null;
  
  if (appointment.status === "CONFIRMED") {
    extraContent = (
      <div className="mt-4 flex flex-wrap gap-2 pt-4 border-t">
        <Link href={`/employee-dashboard/appointments?action=complete&id=${appointment.id}`}>
          <Button 
            size="sm" 
            variant="outline" 
            className="text-xs w-full text-green-700 border-green-200 bg-green-50 hover:bg-green-100"
          >
            <CheckCircle2 className="h-3.5 w-3.5 mr-1" />
            Завершить
          </Button>
        </Link>
        <Link href={`/employee-dashboard/appointments?action=cancel&id=${appointment.id}`}>
          <Button 
            size="sm" 
            variant="outline" 
            className="text-xs w-full text-red-700 border-red-200 bg-red-50 hover:bg-red-100"
          >
            <XCircle className="h-3.5 w-3.5 mr-1" />
            Отменить
          </Button>
        </Link>
      </div>
    );
  } else if (appointment.status === "PENDING") {
    extraContent = (
      <div className="mt-4 flex flex-wrap gap-2 pt-4 border-t">
        <Link href={`/employee-dashboard/appointments?action=confirm&id=${appointment.id}`}>
          <Button 
            size="sm" 
            variant="outline" 
            className="text-xs w-full text-green-700 border-green-200 bg-green-50 hover:bg-green-100"
          >
            <CheckCircle2 className="h-3.5 w-3.5 mr-1" />
            Подтвердить
          </Button>
        </Link>
        <Link href={`/employee-dashboard/appointments?action=cancel&id=${appointment.id}`}>
          <Button 
            size="sm" 
            variant="outline" 
            className="text-xs w-full text-red-700 border-red-200 bg-red-50 hover:bg-red-100"
          >
            <XCircle className="h-3.5 w-3.5 mr-1" />
            Отменить
          </Button>
        </Link>
      </div>
    );
  }
  
  // Get appropriate icon based on status
  let icon;
  switch (appointment.status) {
    case 'PENDING':
      icon = <AlertCircle className="h-4 w-4 text-yellow-500" />;
      break;
    case 'CONFIRMED':
      icon = <Calendar className="h-4 w-4 text-blue-500" />;
      break;
    case 'COMPLETED':
      icon = <CheckCircle2 className="h-4 w-4 text-green-500" />;
      break;
    case 'CANCELLED':
      icon = <XCircle className="h-4 w-4 text-red-500" />;
      break;
    case 'NO_SHOW':
      icon = <Clock3 className="h-4 w-4 text-gray-500" />;
      break;
    default:
      icon = <Calendar className="h-4 w-4 text-blue-500" />;
  }
  
  // Create tag with salon name if available
  const tags = [];
  if (appointment.salon) {
    tags.push(appointment.salon.name);
  }
  
  // Add status tag
  tags.push(getStatusText(appointment.status));
  
  return {
    title: appointment.service.name,
    description: `${appointment.user.name || 'Клиент'}${appointment.user.phone ? ` • ${appointment.user.phone}` : ''}`,
    icon,
    meta: `${day} ${month}, ${time}`,
    href: appointment.status === "PENDING" || appointment.status === "CONFIRMED" 
      ? `/employee-dashboard/appointments?action=view&id=${appointment.id}` 
      : undefined,
    tags,
    extraContent: extraContent,
    status: appointment.status === "PENDING" ? "Ожидает" : 
           (appointment.status === "CONFIRMED" && isPassed ? "Требует завершения" : ""),
    price: formatCurrency(getAppointmentPrice(appointment)),
    hasPersistentHover: appointment.status === "PENDING" || (appointment.status === "CONFIRMED" && isPassed)
  };
}

export function AppointmentsClientPage({
  searchParamsString,
  hasSearchParams,
  pendingAppointments,
  todayAppointments,
  tomorrowAppointments,
  historyAppointments,
  allNeedCompletionAppointments
}: AppointmentsClientPageProps) {
  const router = useRouter();
  const urlSearchParams = useSearchParams();
  const today = new Date();
  const tomorrow = new Date(today);
  tomorrow.setDate(tomorrow.getDate() + 1);
  
  // Parse searchParams from string - но если есть URL параметры, используем их
  const defaultParams = JSON.parse(searchParamsString || '{}');
  
  // Get actual filter and tab values from URL или из дефолтных значений
  const activeTab = urlSearchParams?.get('tab') || defaultParams.tab || "pending";
  const activeFilter = urlSearchParams?.get('filter') || defaultParams.filter || "all";
  
  // Process URL actions
  useEffect(() => {
    const action = urlSearchParams?.get('action');
    const appointmentId = urlSearchParams?.get('id');
    
    const processAction = async () => {
      if (!action || !appointmentId) return;
      
      console.log(`Processing action: ${action} for appointment: ${appointmentId}`);
      
      try {
        if (action === "confirm") {
          await fetch(`/api/appointments/${appointmentId}/confirm`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' }
          });
        }
        
        else if (action === "cancel") {
          await fetch(`/api/appointments/${appointmentId}/cancel`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ reason: "Отменено сотрудником" })
          });
        }
        
        else if (action === "complete") {
          await fetch(`/api/appointments/${appointmentId}`, {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ status: "COMPLETED" })
          });
        }
        
        else if (action === "no-show") {
          await fetch(`/api/appointments/${appointmentId}`, {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ status: "NO_SHOW" })
          });
        }
        
        // Clear URL parameters by refreshing the page
        router.push('/employee-dashboard/appointments');
        // Force refresh to show updated data
        router.refresh();
      } catch (error) {
        console.error("Error processing action:", error);
      }
    };
    
    processAction();
  }, [urlSearchParams, router]);

  return (
    <div className="flex flex-col min-h-screen">
      <div className="flex-1 space-y-6 p-2 pt-1 md:p-6 animate-in fade-in-5 duration-700">
        <div className="flex items-center justify-between mb-8 animate-in slide-in-from-top-10 duration-1000">
          <div className="flex items-center gap-4">
            <Link href="/employee-dashboard">
              <Button variant="outline" size="icon" className="rounded-full h-10 w-10 transition-all hover:scale-105 hover:bg-primary hover:text-white">
                <ArrowLeft className="h-4 w-4" />
              </Button>
            </Link>
            <h1 className="text-2xl md:text-3xl font-bold bg-clip-text text-transparent bg-gradient-to-r from-primary to-primary/70">
              Управление записями
            </h1>
          </div>
        </div>
        
        {/* Требуют завершения - специальный блок */}
        {allNeedCompletionAppointments.length > 0 && ((activeFilter === "all" || activeFilter === "completion")) && (
          <Card className="overflow-hidden border-blue-200 animate-in fade-in-0 slide-in-from-top-8 duration-500 hover:shadow-md mb-6">
            <CardHeader>
              <CardTitle className="flex items-center text-lg">
                <CheckCircle2 className="mr-2 h-5 w-5 text-blue-500" />
                Требуют завершения ({allNeedCompletionAppointments.length})
              </CardTitle>
              <CardDescription>
                Эти посещения уже прошли и требуют отметки о завершении
              </CardDescription>
            </CardHeader>
            <CardContent className="p-0 pt-3 px-4">
              {allNeedCompletionAppointments.length > 0 && (
                <BentoGrid items={allNeedCompletionAppointments.slice(0, 5).map(appointmentToBentoItem)} />
              )}
              
              {allNeedCompletionAppointments.length > 5 && (
                <div className="p-4 bg-muted/10">
                  <Link href="/employee-dashboard/appointments?filter=completion">
                    <Button variant="ghost" className="w-full justify-between text-muted-foreground hover:text-primary">
                      Показать все записи, требующие завершения
                      <ChevronRight className="h-4 w-4" />
                    </Button>
                  </Link>
                </div>
              )}
            </CardContent>
          </Card>
        )}
        
        {/* Основные категории записей через табы */}
        <Tabs 
          defaultValue={activeTab} 
          className="animate-in fade-in-0 slide-in-from-bottom-10 duration-700"
        >
          <TabsList className="flex w-full mb-6 p-0.5 h-10">
            <TabsTrigger value="pending" asChild className="flex-1">
              <Link href="/employee-dashboard/appointments?tab=pending" className="data-[state=active]:bg-primary data-[state=active]:text-primary-foreground px-0.5 h-full flex items-center justify-center text-xs">
                <AlertCircle className="h-3 w-3 sm:mr-1" />
                <span className="hidden sm:inline">Ожидают</span>
                {pendingAppointments.length > 0 && (
                  <span className="ml-1 rounded-full bg-red-500 px-1.5 py-0.5 text-[10px] text-white">{pendingAppointments.length}</span>
                )}
              </Link>
            </TabsTrigger>
            <TabsTrigger value="today" asChild className="flex-1">
              <Link href="/employee-dashboard/appointments?tab=today" className="data-[state=active]:bg-primary data-[state=active]:text-primary-foreground px-0.5 h-full flex items-center justify-center text-xs">
                <Calendar className="h-3 w-3 sm:mr-1" />
                <span className="hidden sm:inline">Сегодня</span>
              </Link>
            </TabsTrigger>
            <TabsTrigger value="tomorrow" asChild className="flex-1">
              <Link href="/employee-dashboard/appointments?tab=tomorrow" className="data-[state=active]:bg-primary data-[state=active]:text-primary-foreground px-0.5 h-full flex items-center justify-center text-xs">
                <Calendar className="h-3 w-3 sm:mr-1" />
                <span className="hidden sm:inline">Завтра</span>
              </Link>
            </TabsTrigger>
            <TabsTrigger value="history" asChild className="flex-1">
              <Link href="/employee-dashboard/appointments?tab=history" className="data-[state=active]:bg-primary data-[state=active]:text-primary-foreground px-0.5 h-full flex items-center justify-center text-xs">
                <History className="h-3 w-3 sm:mr-1" />
                <span className="hidden sm:inline">История</span>
              </Link>
            </TabsTrigger>
          </TabsList>
          
          {/* Неподтвержденные записи */}
          <TabsContent value="pending" className="space-y-6 animate-in fade-in-50 slide-in-from-bottom-4 duration-300">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center text-lg">
                  <AlertCircle className="mr-2 h-5 w-5 text-yellow-500" />
                  Ожидающие подтверждения
                </CardTitle>
                <CardDescription>
                  Записи, ожидающие вашего подтверждения
                </CardDescription>
              </CardHeader>
              <CardContent className="pt-3">
                {pendingAppointments.length > 0 ? (
                  <BentoGrid items={pendingAppointments.map(appointmentToBentoItem)} />
                ) : (
                  <div className="py-8 text-center">
                    <AlertCircle className="mx-auto h-12 w-12 text-muted-foreground/50" />
                    <h3 className="mt-4 text-lg font-semibold">Нет неподтвержденных записей</h3>
                    <p className="text-sm text-muted-foreground">У вас нет записей, требующих подтверждения</p>
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>
          
          {/* Записи на сегодня */}
          <TabsContent value="today" className="space-y-6 animate-in fade-in-50 slide-in-from-bottom-4 duration-300">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center text-lg">
                  <Calendar className="mr-2 h-5 w-5 text-green-500" />
                  Записи на сегодня
                </CardTitle>
                <CardDescription>
                  {format(today, 'd MMMM, EEEE', { locale: ru })}
                </CardDescription>
              </CardHeader>
              <CardContent className="pt-3">
                {todayAppointments.length > 0 ? (
                  <BentoGrid items={todayAppointments.map(appointmentToBentoItem)} />
                ) : (
                  <div className="py-8 text-center">
                    <Calendar className="mx-auto h-12 w-12 text-muted-foreground/50" />
                    <h3 className="mt-4 text-lg font-semibold">Нет записей на сегодня</h3>
                    <p className="text-sm text-muted-foreground">У вас нет записей на текущий день</p>
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>
          
          {/* Записи на завтра */}
          <TabsContent value="tomorrow" className="space-y-6 animate-in fade-in-50 slide-in-from-bottom-4 duration-300">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center text-lg">
                  <Calendar className="mr-2 h-5 w-5 text-purple-500" />
                  Записи на завтра
                </CardTitle>
                <CardDescription>
                  {format(tomorrow, 'd MMMM, EEEE', { locale: ru })}
                </CardDescription>
              </CardHeader>
              <CardContent className="pt-3">
                {tomorrowAppointments.length > 0 ? (
                  <BentoGrid items={tomorrowAppointments.map(appointmentToBentoItem)} />
                ) : (
                  <div className="py-8 text-center">
                    <Calendar className="mx-auto h-12 w-12 text-muted-foreground/50" />
                    <h3 className="mt-4 text-lg font-semibold">Нет записей на завтра</h3>
                    <p className="text-sm text-muted-foreground">У вас нет записей на завтрашний день</p>
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>
          
          {/* История записей */}
          <TabsContent value="history" className="space-y-6 animate-in fade-in-50 slide-in-from-bottom-4 duration-300">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center text-lg">
                  <History className="mr-2 h-5 w-5 text-gray-500" />
                  История записей
                </CardTitle>
                <CardDescription>
                  Завершенные и отмененные записи
                </CardDescription>
              </CardHeader>
              <CardContent className="pt-3">
                {historyAppointments.length > 0 ? (
                  <BentoGrid items={historyAppointments.slice(0, 15).map(appointmentToBentoItem)} />
                ) : (
                  <div className="py-8 text-center">
                    <History className="mx-auto h-12 w-12 text-muted-foreground/50" />
                    <h3 className="mt-4 text-lg font-semibold">История пуста</h3>
                    <p className="text-sm text-muted-foreground">У вас пока нет завершенных или отмененных записей</p>
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      </div>
    </div>
  );
}

// Компонент для отображения записи, которая требует завершения
function AppointmentCompletionItem({ appointment }: { appointment: AppointmentWithRelations }) {
  const appointmentDate = new Date(appointment.date);
  const day = format(appointmentDate, 'd', { locale: ru });
  const month = format(appointmentDate, 'MMM', { locale: ru });
  const time = formatTimeWithTimeZone(appointmentDate);
  
  return (
    <motion.div 
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      whileHover={{ y: -5 }}
      transition={{ duration: 0.3 }}
    >
      <Card className="flex flex-col h-full overflow-hidden transition-all duration-300 hover:shadow-md dark:hover:shadow-primary/5 border border-blue-200/60 hover:border-blue-300/50 bg-card/80 backdrop-blur-sm mb-4">
        <div className="absolute top-0 right-0 w-24 h-24 opacity-5 -z-0 overflow-hidden">
          <CheckCircle2 className="h-full w-full transform translate-x-6 -translate-y-6 text-primary/30" />
        </div>
        <CardHeader className="relative z-10 flex flex-row items-center pb-2">
          <div className="flex items-center gap-3">
            <div className="h-12 w-12 rounded-xl flex items-center justify-center bg-gradient-to-br from-blue-200 to-blue-100 text-blue-700 shadow-sm">
              <Avatar className="h-10 w-10 overflow-hidden">
                <AvatarFallback className="flex items-center justify-center">
                  {getUserInitials(appointment.user.name)}
                </AvatarFallback>
              </Avatar>
            </div>
            <div className="min-w-0 flex-1">
              <CardTitle className="truncate font-semibold text-foreground">{appointment.service.name}</CardTitle>
              <p className="text-sm text-muted-foreground flex flex-wrap gap-1 items-center">
                {appointment.user.name || 'Клиент'} 
                {appointment.user.phone && ` • ${appointment.user.phone}`}
                {appointment.salon && (
                  <span className="text-xs bg-primary/5 px-1.5 py-0.5 rounded">
                    {appointment.salon.name}
                  </span>
                )}
              </p>
            </div>
          </div>
        </CardHeader>
        <CardContent className="flex-grow relative z-10 pt-1">
          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold bg-blue-50 text-blue-700 border-blue-200">
              {day} {month}, {time}
            </div>
            <div className="inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs bg-green-50 text-green-700 border-green-200 font-medium">
              {formatCurrency(getAppointmentPrice(appointment))}
            </div>
          </div>
        </CardContent>
        <CardFooter className="flex justify-between items-center border-t border-border/30 p-2 py-2 sm:p-3 sm:py-3 bg-muted/20 dark:bg-card/40">
          <motion.div whileHover={{ scale: 1.05 }} whileTap={{ scale: 0.95 }}>
            <Link href={`/employee-dashboard/appointments?action=complete&id=${appointment.id}`}>
              <Button 
                variant="secondary" 
                className="h-11 md:h-12 shadow-sm px-4 md:px-5 gap-2 text-blue-700 border-blue-200 bg-blue-50 hover:bg-blue-100"
              >
                <CheckCircle2 className="h-5 w-5 md:h-6 md:w-6" />
                <span>Завершить</span>
              </Button>
            </Link>
          </motion.div>
          <motion.div whileHover={{ scale: 1.05 }} whileTap={{ scale: 0.95 }}>
            <Link href={`/employee-dashboard/appointments?action=no-show&id=${appointment.id}`}>
              <Button 
                variant="outline" 
                className="h-11 md:h-12 shadow-sm px-4 md:px-5 gap-2 text-red-700 border-red-200 bg-red-50 hover:bg-red-100"
              >
                <XCircle className="h-5 w-5 md:h-6 md:w-6" />
                <span>Неявка</span>
              </Button>
            </Link>
          </motion.div>
        </CardFooter>
      </Card>
    </motion.div>
  );
}

// Компонент для отображения записи, которая ожидает подтверждения
function AppointmentPendingItem({ appointment }: { appointment: AppointmentWithRelations }) {
  const appointmentDate = new Date(appointment.date);
  const day = format(appointmentDate, 'd', { locale: ru });
  const month = format(appointmentDate, 'MMM', { locale: ru });
  const time = formatTimeWithTimeZone(appointmentDate);
  
  return (
    <motion.div 
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      whileHover={{ y: -5 }}
      transition={{ duration: 0.3 }}
    >
      <Card className="flex flex-col h-full overflow-hidden transition-all duration-300 hover:shadow-md dark:hover:shadow-primary/5 border border-yellow-200/60 hover:border-yellow-300/50 bg-card/80 backdrop-blur-sm mb-4">
        <div className="absolute top-0 right-0 w-24 h-24 opacity-5 -z-0 overflow-hidden">
          <Clock3 className="h-full w-full transform translate-x-6 -translate-y-6 text-primary/30" />
        </div>
        <CardHeader className="relative z-10 flex flex-row items-center pb-2">
          <div className="flex items-center gap-3">
            <div className="h-12 w-12 rounded-xl flex items-center justify-center bg-gradient-to-br from-yellow-200 to-yellow-100 text-yellow-700 shadow-sm">
              <Avatar className="h-10 w-10 overflow-hidden">
                <AvatarFallback className="flex items-center justify-center">
                  {getUserInitials(appointment.user.name)}
                </AvatarFallback>
              </Avatar>
            </div>
            <div className="min-w-0 flex-1">
              <CardTitle className="truncate font-semibold text-foreground">{appointment.service.name}</CardTitle>
              <p className="text-sm text-muted-foreground flex flex-wrap gap-1 items-center">
                {appointment.user.name || 'Клиент'} 
                {appointment.user.phone && ` • ${appointment.user.phone}`}
                {appointment.salon && (
                  <span className="text-xs bg-primary/5 px-1.5 py-0.5 rounded">
                    {appointment.salon.name}
                  </span>
                )}
              </p>
            </div>
          </div>
        </CardHeader>
        <CardContent className="flex-grow relative z-10 pt-1">
          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold bg-yellow-50 text-yellow-700 border-yellow-200">
              {day} {month}, {time}
            </div>
            <div className="inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs bg-green-50 text-green-700 border-green-200 font-medium">
              {formatCurrency(getAppointmentPrice(appointment))}
            </div>
          </div>
        </CardContent>
        <CardFooter className="flex justify-between items-center border-t border-border/30 p-2 py-2 sm:p-3 sm:py-3 bg-muted/20 dark:bg-card/40">
          <motion.div whileHover={{ scale: 1.05 }} whileTap={{ scale: 0.95 }}>
            <Link href={`/employee-dashboard/appointments?action=confirm&id=${appointment.id}`}>
              <Button 
                variant="secondary" 
                className="h-11 md:h-12 shadow-sm px-4 md:px-5 gap-2 text-green-700 border-green-200 bg-green-50 hover:bg-green-100"
              >
                <CheckCircle2 className="h-5 w-5 md:h-6 md:w-6" />
                <span>Подтвердить</span>
              </Button>
            </Link>
          </motion.div>
          <motion.div whileHover={{ scale: 1.05 }} whileTap={{ scale: 0.95 }}>
            <Link href={`/employee-dashboard/appointments?action=cancel&id=${appointment.id}`}>
              <Button 
                variant="outline" 
                className="h-11 md:h-12 shadow-sm px-4 md:px-5 gap-2 text-red-700 border-red-200 bg-red-50 hover:bg-red-100"
              >
                <XCircle className="h-5 w-5 md:h-6 md:w-6" />
                <span>Отменить</span>
              </Button>
            </Link>
          </motion.div>
        </CardFooter>
      </Card>
    </motion.div>
  );
}

// Компонент для отображения записи из истории
function AppointmentHistoryItem({ appointment }: { appointment: AppointmentWithRelations }) {
  const appointmentDate = new Date(appointment.date);
  const day = format(appointmentDate, 'd', { locale: ru });
  const month = format(appointmentDate, 'MMM', { locale: ru });
  const time = formatTimeWithTimeZone(appointmentDate);
  
  // Выбираем цвет и градиент в зависимости от статуса
  const getStatusStyleProps = () => {
    switch (appointment.status) {
      case "COMPLETED":
        return {
          borderColor: 'border-green-200/60',
          hoverBorderColor: 'hover:border-green-300/50',
          shadowColor: 'hover:shadow-green-100/20',
          bgHoverColor: 'hover:bg-green-50/10',
          iconColor: 'text-green-500',
          icon: CheckCircle2
        };
      case "CANCELLED":
        return {
          borderColor: 'border-red-200/60',
          hoverBorderColor: 'hover:border-red-300/40',
          shadowColor: 'hover:shadow-red-100/20',
          bgHoverColor: 'hover:bg-red-50/10',
          iconColor: 'text-red-500',
          icon: XCircle
        };
      case "NO_SHOW":
        return {
          borderColor: 'border-gray-200/60',
          hoverBorderColor: 'hover:border-gray-300/50',
          shadowColor: 'hover:shadow-gray-100/20',
          bgHoverColor: 'hover:bg-gray-100/10',
          iconColor: 'text-gray-500',
          icon: AlertCircle
        };
      default:
        return {
          borderColor: 'border-gray-200/60',
          hoverBorderColor: 'hover:border-gray-300/40',
          shadowColor: 'hover:shadow-gray-100/10',
          bgHoverColor: 'hover:bg-gray-50/10',
          iconColor: 'text-gray-500',
          icon: History
        };
    }
  };
  
  const statusStyle = getStatusStyleProps();
  const StatusIcon = statusStyle.icon;
  
  return (
    <motion.div 
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      whileHover={{ y: -3 }}
      transition={{ duration: 0.3 }}
    >
      <Card className={`flex flex-col h-full overflow-hidden transition-all duration-300 hover:shadow-md dark:hover:shadow-primary/5 ${statusStyle.borderColor} ${statusStyle.hoverBorderColor} bg-card/80 backdrop-blur-sm mb-4 ${statusStyle.bgHoverColor}`}>
        <div className="absolute top-0 right-0 w-24 h-24 opacity-5 -z-0 overflow-hidden">
          <StatusIcon className="h-full w-full transform translate-x-6 -translate-y-6 text-primary/30" />
        </div>
        <CardHeader className="relative z-10 flex flex-row items-center pb-2">
          <div className="flex items-center gap-3">
            <div className={`h-12 w-12 rounded-xl flex items-center justify-center bg-gradient-to-br from-muted/40 to-muted/20 shadow-sm ${statusStyle.iconColor}`}>
              <Avatar className="h-10 w-10 overflow-hidden">
                <AvatarFallback className={getClientAvatarColor(appointment.user.name)}>
                  {getUserInitials(appointment.user.name)}
                </AvatarFallback>
              </Avatar>
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2 flex-wrap">
                <CardTitle className="truncate font-semibold text-foreground/90">{appointment.service.name}</CardTitle>
                <Badge 
                  className={cn(
                    getStatusBadgeClass(appointment.status),
                    "font-medium shadow-sm text-center whitespace-nowrap"
                  )}
                >
                  {getStatusText(appointment.status)}
                </Badge>
              </div>
              <p className="text-sm text-muted-foreground flex flex-wrap gap-1 items-center">
                {appointment.user.name || 'Клиент'} 
                {appointment.user.phone && ` • ${appointment.user.phone}`}
                {appointment.salon && (
                  <span className="text-xs bg-primary/5 px-1.5 py-0.5 rounded">
                    {appointment.salon.name}
                  </span>
                )}
              </p>
            </div>
          </div>
        </CardHeader>
        <CardContent className="flex-grow relative z-10 pt-1">
          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold text-muted-foreground border-muted/30">
              {day} {month}, {time}
            </div>
            <div className="inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs bg-muted/30 text-muted-foreground border-muted/50 font-medium">
              {formatCurrency(getAppointmentPrice(appointment))}
            </div>
          </div>
        </CardContent>
      </Card>
    </motion.div>
  );
}

// Универсальный компонент для отображения записи
function AppointmentItem({ appointment, highlightStyle }: { 
  appointment: AppointmentWithRelations,
  highlightStyle?: string 
}) {
  const appointmentDate = new Date(appointment.date);
  const isPassed = isBefore(appointmentDate, new Date());
  const day = format(appointmentDate, 'd', { locale: ru });
  const month = format(appointmentDate, 'MMM', { locale: ru });
  const time = formatTimeWithTimeZone(appointmentDate);
  const [isCompletingAppointment, setIsCompletingAppointment] = useState(false);

  // Function to handle completing an appointment
  const handleCompleteAppointment = async () => {
    try {
      setIsCompletingAppointment(true);
      
      const response = await fetch(`/api/appointments/${appointment.id}/complete`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        }
      });
      
      if (!response.ok) {
        throw new Error('Failed to complete appointment');
      }
      
      toast.success('Запись успешно завершена');
      // Reload page to update UI
      window.location.reload();
    } catch (error) {
      console.error('Error completing appointment:', error);
      toast.error('Не удалось завершить запись');
    } finally {
      setIsCompletingAppointment(false);
    }
  };
  
  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      whileHover={{ y: -5 }}
      transition={{ duration: 0.3 }}
    >
      <Card className={cn(
        "flex flex-col h-full overflow-hidden transition-all duration-300 hover:shadow-md dark:hover:shadow-primary/5 border border-border/40 hover:border-primary/30 dark:hover:border-primary/20 bg-card/80 backdrop-blur-sm mb-4",
        highlightStyle && highlightStyle.includes("border-") ? highlightStyle : ""
      )}>
        <div className="absolute top-0 right-0 w-24 h-24 opacity-5 -z-0 overflow-hidden">
          <Calendar className="h-full w-full transform translate-x-6 -translate-y-6 text-primary/30" />
        </div>
        <CardHeader className="relative z-10 flex flex-row items-center pb-2">
          <div className="flex items-center gap-3">
            <div className="h-12 w-12 rounded-xl flex items-center justify-center bg-gradient-to-br from-primary/20 to-primary/5 dark:from-primary/30 dark:to-primary/10 text-primary shadow-sm">
              <Avatar className="h-10 w-10 overflow-hidden">
                <AvatarFallback className={getClientAvatarColor(appointment.user.name)}>
                  {getUserInitials(appointment.user.name)}
                </AvatarFallback>
              </Avatar>
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2">
                <CardTitle className="truncate font-semibold text-foreground">{appointment.service.name}</CardTitle>
              </div>
              <p className="text-sm text-muted-foreground flex flex-wrap gap-1 items-center">
                {appointment.user.name || 'Клиент'} 
                {appointment.user.phone && ` • ${appointment.user.phone}`}
                {appointment.salon && (
                  <span className="text-xs bg-primary/5 px-1.5 py-0.5 rounded">
                    {appointment.salon.name}
                  </span>
                )}
              </p>
              <div className="mt-1">
                <Badge 
                  className={cn(getStatusBadgeClass(appointment.status), "text-center min-w-[60px] whitespace-nowrap")}
                >
                  {getStatusText(appointment.status)}
                </Badge>
              </div>
            </div>
          </div>
        </CardHeader>
        <CardContent className="flex-grow relative z-10 pt-1">
          <div className="flex flex-wrap items-center gap-2">
            <div className={cn(
              "inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium gap-1 whitespace-nowrap",
              isPassed
                ? "bg-gray-100 text-gray-800 border-gray-200 dark:bg-gray-800/50 dark:text-gray-200" 
                : "bg-blue-100 text-blue-800 border-blue-200 dark:bg-blue-900/30 dark:text-blue-200"
            )}>
              <Clock3 className="h-3 w-3 flex-shrink-0" />
              <span>{day} {month}, {time}</span>
            </div>
            <div className="inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs bg-green-50 text-green-700 border-green-200 font-medium">
              {formatCurrency(getAppointmentPrice(appointment))}
            </div>
          </div>
        </CardContent>
        {appointment.status === "CONFIRMED" && (
          <CardFooter className="flex justify-between items-center border-t border-border/30 p-2 py-2 sm:p-3 sm:py-3 bg-muted/20 dark:bg-card/40">
            <div className="flex flex-wrap gap-2 mt-1 sm:mt-0 w-full sm:w-auto justify-end">
              {isPassed ? (
                <motion.div whileHover={{ scale: 1.05 }} whileTap={{ scale: 0.95 }}>
                  <Button 
                    variant="secondary" 
                    className="h-11 md:h-12 shadow-sm px-4 md:px-5 gap-2"
                    onClick={handleCompleteAppointment}
                    disabled={isCompletingAppointment}
                  >
                    {isCompletingAppointment ? (
                      <>
                        <div className="h-5 w-5 md:h-6 md:w-6 animate-spin rounded-full border-2 border-current border-t-transparent" />
                        <span>Завершение...</span>
                      </>
                    ) : (
                      <>
                        <CheckCircle2 className="h-5 w-5 md:h-6 md:w-6" />
                        <span>Завершить</span>
                      </>
                    )}
                  </Button>
                </motion.div>
              ) : (
                <>
                  <motion.div whileHover={{ scale: 1.05 }} whileTap={{ scale: 0.95 }}>
                    <Button 
                      variant="secondary" 
                      className="h-11 md:h-12 shadow-sm px-4 md:px-5 gap-2 text-green-700 border-green-200 bg-green-50 hover:bg-green-100"
                      onClick={handleCompleteAppointment}
                      disabled={isCompletingAppointment}
                    >
                      {isCompletingAppointment ? (
                        <>
                          <div className="h-5 w-5 md:h-6 md:w-6 animate-spin rounded-full border-2 border-current border-t-transparent" />
                          <span>Завершение...</span>
                        </>
                      ) : (
                        <>
                          <CheckCircle2 className="h-5 w-5 md:h-6 md:w-6" />
                          <span>Завершить раньше</span>
                        </>
                      )}
                    </Button>
                  </motion.div>
                  <motion.div whileHover={{ scale: 1.05 }} whileTap={{ scale: 0.95 }}>
                    <CancellationDialog appointment={appointment} />
                  </motion.div>
                </>
              )}
            </div>
          </CardFooter>
        )}
        {appointment.status === "PENDING" && (
          <CardFooter className="flex justify-end items-center border-t border-border/30 p-2 py-2 sm:p-3 sm:py-3 bg-muted/20 dark:bg-card/40">
            <div className="flex gap-2">
              <motion.div whileHover={{ scale: 1.05 }} whileTap={{ scale: 0.95 }}>
                <Link href={`/employee-dashboard/appointments?action=confirm&id=${appointment.id}`}>
                  <Button 
                    variant="secondary" 
                    className="h-11 md:h-12 shadow-sm px-4 md:px-5 gap-2 text-green-700 border-green-200 bg-green-50 hover:bg-green-100"
                  >
                    <CheckCircle2 className="h-5 w-5 md:h-6 md:w-6" />
                    <span>Подтвердить</span>
                  </Button>
                </Link>
              </motion.div>
              <motion.div whileHover={{ scale: 1.05 }} whileTap={{ scale: 0.95 }}>
                <Link href={`/employee-dashboard/appointments?action=cancel&id=${appointment.id}`}>
                  <Button 
                    variant="outline" 
                    className="h-11 md:h-12 shadow-sm px-4 md:px-5 gap-2 text-red-700 border-red-200 bg-red-50 hover:bg-red-100"
                  >
                    <XCircle className="h-5 w-5 md:h-6 md:w-6" />
                    <span>Отменить</span>
                  </Button>
                </Link>
              </motion.div>
            </div>
          </CardFooter>
        )}
      </Card>
    </motion.div>
  );
}

// Компонент диалога отмены записи с указанием причины
function CancellationDialog({ appointment }: { appointment: AppointmentWithRelations }) {
  const appointmentDate = new Date(appointment.date);
  const [isSubmitting, setIsSubmitting] = useState(false);
  
  // Handle form submission with animation
  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setIsSubmitting(true);
    
    // Get form data
    const formData = new FormData(e.currentTarget);
    
    try {
      // Submit the form
      const response = await fetch(`/api/appointments/${appointment.id}/cancel`, {
        method: 'POST',
        body: formData
      });
      
      if (!response.ok) {
        throw new Error('Failed to cancel appointment');
      }
      
      // Redirect to the same page after successful cancellation
      window.location.href = '/employee-dashboard/appointments';
    } catch (error) {
      console.error('Error cancelling appointment:', error);
      setIsSubmitting(false);
    }
  };
  
  return (
    <Dialog>
      <DialogTrigger asChild>
        <Button
          size="sm"
          variant="outline"
          className="h-7 gap-1 text-xs border-red-200 bg-red-50 hover:bg-red-100 text-red-700"
        >
          <XCircle className="h-3 w-3" />
          <span className="whitespace-nowrap">Отменить</span>
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-md">
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: 10 }}
          transition={{ duration: 0.3 }}
        >
          <DialogHeader>
            <DialogTitle>Отмена записи</DialogTitle>
            <DialogDescription>
              Пожалуйста, укажите причину отмены записи клиента {appointment.user.name} на {format(appointmentDate, 'd MMMM', { locale: ru })}, {formatTimeWithTimeZone(appointmentDate)}
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleSubmit} className="space-y-4 py-3">
            <div className="space-y-2">
              <Label htmlFor="cancellationReason" className="text-sm font-medium">
                Причина отмены <span className="text-red-500">*</span>
              </Label>
              <Textarea
                id="cancellationReason"
                name="cancellationReason"
                placeholder="Укажите причину отмены записи"
                required
                className="min-h-[100px]"
                disabled={isSubmitting}
              />
              <p className="text-xs text-muted-foreground">
                Администратор увидит эту причину отмены в своем интерфейсе
              </p>
            </div>
            <input type="hidden" name="redirectUrl" value="/employee-dashboard/appointments" />
            <DialogFooter className="sm:justify-between">
              <DialogClose asChild>
                <Button type="button" variant="secondary" disabled={isSubmitting}>
                  Отмена
                </Button>
              </DialogClose>
              <Button 
                type="submit" 
                variant="destructive"
                disabled={isSubmitting}
              >
                {isSubmitting ? (
                  <motion.div 
                    className="flex items-center gap-2" 
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                  >
                    <span className="h-4 w-4 rounded-full border-2 border-current border-r-transparent animate-spin"></span>
                    <span>Отменяется...</span>
                  </motion.div>
                ) : (
                  "Подтвердить отмену"
                )}
              </Button>
            </DialogFooter>
          </form>
        </motion.div>
      </DialogContent>
    </Dialog>
  );
}