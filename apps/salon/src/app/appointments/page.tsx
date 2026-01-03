"use client";

// @ts-nocheck - отключаем проверку типов для этого файла
import { useEffect, useState } from "react";
import { format, isPast, isToday } from "date-fns";
import { ru } from "date-fns/locale";
import { Header } from "@/components/header";
import { CancelAppointmentDialog } from "@/components/cancel-appointment-dialog";
import { RescheduleAppointmentDialog } from "@/components/reschedule-appointment-dialog";
import { LeaveReviewDialog } from "@/components/leave-review-dialog";
import { useSession } from "next-auth/react";
import { useRouter } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
import { 
  Clock, 
  Calendar, 
  ChevronDown, 
  User, 
  Tag, 
  Scissors, 
  CheckCircle2, 
  XCircle, 
  AlertCircle, 
  RefreshCcw,
  Plus,
  ArrowRight,
  Store
} from "lucide-react";
import { 
  Tabs, 
  TabsContent, 
  TabsList, 
  TabsTrigger 
} from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { Card, CardContent } from "@/components/ui/card";
import Link from "next/link";
import { toast } from "sonner";
import { formatTimeWithTimeZone } from "@/lib/utils";
import { IconDisplay } from "@/components/admin/icon-selector";
import { useLoading } from "@/components/loading-provider";

// Define the appointment type with includes
type AppointmentWithDetails = {
  id: string;
  userId: string;
  serviceId: string;
  employeeId: string;
  salonId: string;
  date: Date;
  notes: string | null;
  status: string;
  duration: number;
  price: number;
  finalPrice?: number;
  createdAt: Date;
  updatedAt: Date;
  service: {
    id: string;
    name: string;
    description: string | null;
    duration: number;
    price: number;
    categoryId: string | null;
    salonId: string;
    category: {
      id: string;
      name: string;
      description: string | null;
      iconName: string | null;
    } | null;
  };
  employee: {
    id: string;
    name: string;
    bio: string | null;
    position: string;
    workingHours: any | null;
    salonId: string;
  };
  promoCode?: {
    discountType: string;
    discountValue: number;
  };
  salon?: {
    id: string;
    name: string;
  };
};

export default function AppointmentsPage() {
  const { data: session, status: authStatus } = useSession();
  const router = useRouter();
  const [appointments, setAppointments] = useState<AppointmentWithDetails[]>([]);
  const [loading, setLoading] = useState(false);
  const [activeTab, setActiveTab] = useState("upcoming");
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [statusFilter, setStatusFilter] = useState<string | null>(null);
  const [reviewedAppointments, setReviewedAppointments] = useState<string[]>([]);
  const [redirectAttempted, setRedirectAttempted] = useState(false);
  const { isLoading: isPageTransitioning } = useLoading();
  
  // Fetch data
  useEffect(() => {
    let isMounted = true;
    
    const loadData = async () => {
      // Если статус все еще загружается, просто ждем
      if (authStatus === 'loading') {
        return;
      }
      
      // Пользователь не аутентифицирован и мы еще не пробовали перенаправить
      if (!session?.user && !redirectAttempted) {
        console.log("User not authenticated, redirecting to login");
        setRedirectAttempted(true);
        router.push("/login?callbackUrl=" + encodeURIComponent("/appointments"));
        return;
      }
      
      // Пользователь авторизован, загружаем данные
      if (session?.user) {
        console.log("User authenticated, fetching appointments");
        // Сбрасываем флаг перенаправления если пользователь авторизован
        if (redirectAttempted) {
          setRedirectAttempted(false);
        }
        
        // Only set loading if we're not already in a page transition
        // This prevents duplicate loading indicators
        if (isMounted && !isPageTransitioning) setLoading(true);
        
        try {
          // Load all data in parallel
          await Promise.all([
            fetchAppointments(),
            fetchReviewedAppointments()
          ]);
        } catch (error) {
          console.error("Error loading data:", error);
        } finally {
          // Only update state if component is still mounted
          if (isMounted) setLoading(false);
        }
      }
    };
    
    loadData();
    
    // Cleanup function to prevent state updates on unmounted component
    return () => {
      isMounted = false;
    };
  }, [session, authStatus, router, redirectAttempted, isPageTransitioning]);
  
  const fetchAppointments = async () => {
    try {
      const response = await fetch('/api/appointments/my');
      const data = await response.json();
      setAppointments(data);
      return data;
    } catch (error) {
      console.error("Error fetching appointments:", error);
      toast.error("Не удалось загрузить ваши записи");
      return [];
    }
  };

  // Получить список ID записей, для которых пользователь уже оставил отзывы
  const fetchReviewedAppointments = async () => {
    try {
      const response = await fetch('/api/reviews/my');
      if (response.ok) {
        const data = await response.json();
        console.log("Reviews data received:", data);
        if (Array.isArray(data) && data.length > 0) {
          const appointmentIds = data.map((review: unknown) => {
            if (review && typeof review === 'object' && 'appointmentId' in review) {
              return review.appointmentId;
            }
            return null;
          }).filter(Boolean) as string[];
          console.log("Appointment IDs with reviews:", appointmentIds);
          setReviewedAppointments(appointmentIds);
          return appointmentIds;
        } else {
          console.log("No reviews found or empty array received");
          setReviewedAppointments([]);
          return [];
        }
      } else {
        console.error("Error response from reviews API:", response.status);
        setReviewedAppointments([]);
        return [];
      }
    } catch (error) {
      console.error("Error fetching reviewed appointments:", error);
      setReviewedAppointments([]);
      return [];
    }
  };

  // Function to handle appointment cancellation client-side
  const handleAppointmentCancel = (appointmentId: string) => {
    setAppointments(prev => 
      prev.map(appointment => 
        appointment.id === appointmentId 
          ? { ...appointment, status: "CANCELLED" } 
          : appointment
      )
    );
  };
  
  // Function to handle appointment reschedule client-side
  const handleAppointmentReschedule = (appointmentId: string, newDate: Date) => {
    setAppointments(prev => 
      prev.map(appointment => 
        appointment.id === appointmentId 
          ? { ...appointment, date: newDate } 
          : appointment
      )
    );
  };

  // Функция для фильтрации записей по статусу
  const filterAppointmentsByStatus = (appointments: AppointmentWithDetails[]) => {
    if (!statusFilter) return appointments;
    return appointments.filter(app => app.status === statusFilter);
  };

  // Функция для сортировки записей по дате (от новых к старым)
  const sortAppointmentsByDate = (appointments: AppointmentWithDetails[]) => {
    return [...appointments].sort((a, b) => {
      return new Date(b.date).getTime() - new Date(a.date).getTime();
    });
  };
  
  if (!isPageTransitioning && (authStatus === 'loading' || (loading && appointments.length === 0))) {
    return (
      <div className="fixed inset-0 flex items-center justify-center bg-background">
        <div className="flex flex-col items-center gap-3 text-center">
          <div className="relative h-16 w-16">
            <div className="absolute inset-0 h-full w-full animate-spin rounded-full border-4 border-primary border-r-transparent"></div>
          </div>
          <p className="text-muted-foreground animate-pulse">Загрузка записей...</p>
        </div>
      </div>
    );
  }
  
  if (!session?.user) {
    return null; // This should never render as we redirect above
  }

  // Group appointments by status
  const upcoming = appointments.filter(
    (appointment) => 
      new Date(appointment.date) > new Date() && 
      appointment.status !== "CANCELLED" &&
      appointment.status !== "COMPLETED"
  );
  
  const past = appointments.filter(
    (appointment) => 
      new Date(appointment.date) <= new Date() || 
      appointment.status === "CANCELLED" ||
      appointment.status === "COMPLETED"
  );

  // Сортируем и фильтруем записи
  const filteredUpcoming = filterAppointmentsByStatus(sortAppointmentsByDate(upcoming));
  const filteredPast = filterAppointmentsByStatus(sortAppointmentsByDate(past));

  // Get upcoming appointments count by status
  const pendingCount = upcoming.filter(app => app.status === "PENDING").length;
  const confirmedCount = upcoming.filter(app => app.status === "CONFIRMED").length;
  const completedCount = past.filter(app => app.status === "COMPLETED").length;
  const cancelledCount = past.filter(app => app.status === "CANCELLED").length;

  // Функция проверки, нужно ли оставить отзыв для записи
  const needsReview = (appointmentId: string) => {
    return !reviewedAppointments.includes(appointmentId);
  };

  // Изменяем метод getStatusDetails, чтобы добавить индикатор для записей без отзыва
  const getStatusDetails = (status: string, appointmentId: string) => {
    switch(status) {
      case "PENDING":
        return { 
          icon: <AlertCircle className="h-3 w-3 mr-1" />, 
          text: "Ожидает подтверждения", 
          color: "bg-amber-100 text-amber-700 dark:bg-amber-900/40 dark:text-amber-400"
        };
      case "CONFIRMED":
        return { 
          icon: <CheckCircle2 className="h-3 w-3 mr-1" />, 
          text: "Подтверждено", 
          color: "bg-emerald-100 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-400" 
        };
      case "CANCELLED":
        return { 
          icon: <XCircle className="h-3 w-3 mr-1" />, 
          text: "Отменено", 
          color: "bg-red-100 text-red-700 dark:bg-red-900/40 dark:text-red-400" 
        };
      case "COMPLETED":
        // Для завершенных записей всегда показываем статус "Завершено"
        // Индикатор отзыва будет отображаться отдельно внизу карточки
        return { 
          icon: <CheckCircle2 className="h-3 w-3 mr-1" />, 
          text: "Завершено", 
          color: "bg-blue-100 text-blue-700 dark:bg-blue-900/40 dark:text-blue-400" 
        };
      default:
        return { 
          icon: <AlertCircle className="h-3 w-3 mr-1" />, 
          text: status, 
          color: "bg-gray-100 text-gray-700 dark:bg-gray-800 dark:text-gray-400" 
        };
    }
  };

  // Функция для безопасного получения цены записи с учетом промокода
  const getAppointmentPrice = (appointment: AppointmentWithDetails): number => {
    if (!appointment) return 0;
    
    // Проверяем, есть ли у записи связанный промокод
    if (appointment.promoCode) {
      const promoCode = appointment.promoCode;
      let discountAmount = 0;
      
      // Рассчитываем скидку в зависимости от типа промокода
      if (promoCode.discountType === "PERCENTAGE") {
        discountAmount = (appointment.price * promoCode.discountValue) / 100;
      } else {
        discountAmount = promoCode.discountValue;
      }
      
      // Ограничиваем скидку ценой услуги
      discountAmount = Math.min(discountAmount, appointment.price);
      
      // Возвращаем цену со скидкой
      return appointment.price - discountAmount;
    }
    
    // Если нет промокода, возвращаем обычную цену
    return appointment.price;
  };

  const appointmentVariants = {
    hidden: { opacity: 0, y: 20 },
    visible: (i: number) => ({
      opacity: 1,
      y: 0,
      transition: {
        delay: i * 0.1,
        duration: 0.4,
        ease: "easeOut"
      }
    }),
    exit: { 
      opacity: 0, 
      x: -10,
      transition: { duration: 0.2 }
    }
  };

  return (
    <div className="flex-1 flex-col min-h-screen">
      <Header />
      
      <main className="flex-1 px-4 sm:px-6 pb-6 max-w-5xl mx-auto w-full">

        
        <motion.div
          initial={{ opacity: 0, y: -20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5 }}
          className="mb-6 pt-4 flex justify-between items-center flex-wrap gap-y-4"
        >
          <div>
            <h1 className="text-xl sm:text-2xl font-bold">Мои записи</h1>
            <p className="text-sm text-muted-foreground mt-1">
              Управляйте своими записями на салонные услуги
            </p>
          </div>
          
          <div className="flex items-center gap-2">
            <Link href="/booking">
              <Button className="py-2 px-4 h-auto text-sm">
                <Plus className="h-4 w-4 mr-1 sm:mr-2" />
                <span>Новая запись</span>
              </Button>
            </Link>
            
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                // This is just for refreshing data, not initial loading
                setIsRefreshing(true);
                Promise.all([fetchAppointments(), fetchReviewedAppointments()])
                  .finally(() => setIsRefreshing(false));
              }}
              className="text-xs sm:text-sm h-8 px-2 sm:px-3"
              disabled={isRefreshing || loading}
            >
              <RefreshCcw className={`h-3 w-3 mr-1 sm:mr-2 ${isRefreshing ? 'animate-spin' : ''}`} />
              <span>{isRefreshing ? 'Обновление...' : 'Обновить'}</span>
            </Button>
          </div>
        </motion.div>
        
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 0.5, delay: 0.2 }}
        >
          <Tabs defaultValue="upcoming" value={activeTab} onValueChange={(value) => {
            setActiveTab(value);
            setStatusFilter(null); // Сбрасываем фильтр при переключении вкладок
          }} className="w-full">
            <div className="flex items-center justify-between mb-4 flex-wrap gap-4">
              <TabsList className="grid grid-cols-2 w-full sm:w-auto min-w-[240px] md:min-w-[320px]">
                <TabsTrigger value="upcoming" className="flex items-center justify-center">
                  <Calendar className="h-4 w-4 mr-2" />
                  <span>Предстоящие</span>
                  {upcoming.length > 0 && (
                    <span className="ml-2 rounded-full bg-primary/15 px-2 py-0.5 text-xs text-primary">
                      {upcoming.length}
                    </span>
                  )}
                </TabsTrigger>
                <TabsTrigger value="past" className="flex items-center justify-center">
                  <Clock className="h-4 w-4 mr-2" />
                  <span>История</span>
                </TabsTrigger>
              </TabsList>
            </div>
            
            {/* Фильтр по статусу */}
            <div className="flex items-center gap-2 mb-4 flex-wrap">
              <span className="text-sm text-muted-foreground">Фильтр:</span>
              <div className="flex flex-wrap gap-2">
                <Button 
                  variant={statusFilter === null ? "secondary" : "outline"} 
                  size="sm" 
                  className="h-8 text-xs"
                  onClick={() => setStatusFilter(null)}
                >
                  Все статусы
                </Button>
                {activeTab === "upcoming" && (
                  <>
                    <Button 
                      variant={statusFilter === "PENDING" ? "secondary" : "outline"} 
                      size="sm" 
                      className="h-8 text-xs"
                      onClick={() => setStatusFilter("PENDING")}
                    >
                      <AlertCircle className="h-3 w-3 mr-1" />
                      Ожидает подтверждения
                      {pendingCount > 0 && (
                        <span className="ml-1 rounded-full bg-primary/15 px-1.5 py-0.5 text-[10px] text-primary">
                          {pendingCount}
                        </span>
                      )}
                    </Button>
                    <Button 
                      variant={statusFilter === "CONFIRMED" ? "secondary" : "outline"} 
                      size="sm" 
                      className="h-8 text-xs"
                      onClick={() => setStatusFilter("CONFIRMED")}
                    >
                      <CheckCircle2 className="h-3 w-3 mr-1" />
                      Подтверждено
                      {confirmedCount > 0 && (
                        <span className="ml-1 rounded-full bg-primary/15 px-1.5 py-0.5 text-[10px] text-primary">
                          {confirmedCount}
                        </span>
                      )}
                    </Button>
                  </>
                )}
                {activeTab === "past" && (
                  <>
                    <Button 
                      variant={statusFilter === "COMPLETED" ? "secondary" : "outline"} 
                      size="sm" 
                      className="h-8 text-xs"
                      onClick={() => setStatusFilter("COMPLETED")}
                    >
                      <CheckCircle2 className="h-3 w-3 mr-1" />
                      Завершено
                      {completedCount > 0 && (
                        <span className="ml-1 rounded-full bg-primary/15 px-1.5 py-0.5 text-[10px] text-primary">
                          {completedCount}
                        </span>
                      )}
                    </Button>
                    <Button 
                      variant={statusFilter === "CANCELLED" ? "secondary" : "outline"} 
                      size="sm" 
                      className="h-8 text-xs"
                      onClick={() => setStatusFilter("CANCELLED")}
                    >
                      <XCircle className="h-3 w-3 mr-1" />
                      Отменено
                      {cancelledCount > 0 && (
                        <span className="ml-1 rounded-full bg-primary/15 px-1.5 py-0.5 text-[10px] text-primary">
                          {cancelledCount}
                        </span>
                      )}
                    </Button>
                  </>
                )}
              </div>
            </div>
            
            <TabsContent value="upcoming" className="mt-0">
              <AnimatePresence>
                {filteredUpcoming.length > 0 ? (
                  <motion.div 
                    className="grid gap-4"
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                  >
                    {filteredUpcoming.map((appointment, i) => {
                      const statusDetails = getStatusDetails(appointment.status, appointment.id);
                      const isToday = new Date(appointment.date).toDateString() === new Date().toDateString();
                      
                      return (
                        <motion.div
                          key={appointment.id}
                          custom={i}
                          variants={appointmentVariants}
                          initial="hidden"
                          animate="visible"
                          exit="exit"
                          layoutId={`appointment-${appointment.id}`}
                          whileHover={{ y: -5, transition: { duration: 0.2 } }}
                        >
                          <Card className={cn(
                            "flex flex-col h-full overflow-hidden transition-all duration-300 hover:shadow-md dark:hover:shadow-primary/5 border border-border/40 hover:border-primary/30 dark:hover:border-primary/20 bg-card/80 backdrop-blur-sm relative", 
                            isToday && "border-primary/30 bg-primary/[0.03] dark:bg-primary/[0.02]"
                          )}>
                            {isToday && (
                              <div className="absolute top-0 right-0 z-10">
                                <div className="bg-primary text-primary-foreground text-xs py-1 px-2 rounded-bl-md">
                                  Сегодня
                                </div>
                              </div>
                            )}
                            
                            <div className="absolute top-0 right-0 w-24 h-24 opacity-5 -z-0 overflow-hidden">
                              <Calendar className="h-full w-full transform translate-x-6 -translate-y-6 text-primary/30" />
                            </div>
                            
                            <CardContent className="p-4 sm:p-6 relative z-10">
                              <div className="flex flex-col gap-3">
                                <div className="flex flex-col sm:flex-row lg:items-center justify-between gap-2">
                                  <div className="flex items-center gap-2">
                                    <div className="h-12 w-12 rounded-xl flex items-center justify-center bg-gradient-to-br from-primary/20 to-primary/5 dark:from-primary/30 dark:to-primary/10 text-primary shadow-sm">
                                      {appointment.service.category && appointment.service.category.iconName ? (
                                        <IconDisplay name={appointment.service.category.iconName} className="h-6 w-6" />
                                      ) : (
                                        <Scissors className="h-6 w-6" />
                                      )}
                                    </div>
                                    <div className="flex flex-col">
                                      <h3 className="font-semibold text-base sm:text-lg leading-tight text-foreground">
                                        {appointment.service.name}
                                      </h3>
                                      <div className="flex items-center mt-1">
                                        <span className="inline-flex items-center text-xs text-muted-foreground">
                                          <Clock className="h-3 w-3 mr-1 opacity-70" />
                                          {appointment.service.duration} мин
                                        </span>
                                      </div>
                                    </div>
                                    <span className="ml-3 text-base sm:text-lg md:text-xl font-semibold bg-primary/10 text-primary px-4 py-1 rounded-full shadow-sm">
                                      {getAppointmentPrice(appointment)} ₽
                                    </span>
                                  </div>
                                  
                                  <div className="flex items-center mt-2 sm:mt-0 gap-3 lg:gap-4">
                                    <div className={`px-2.5 py-1 rounded-full text-xs inline-flex items-center ${statusDetails.color}`}>
                                      {statusDetails.icon}
                                      <span>{statusDetails.text}</span>
                                    </div>
                                  </div>
                                </div>
                                
                                <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-2 sm:gap-4 mt-1.5 bg-background/50 backdrop-blur-sm rounded-lg p-3 border border-border/20">
                                  <div className="flex items-center gap-2 text-sm">
                                    <div className="bg-primary/10 text-primary p-1.5 rounded-full shadow-sm">
                                      <Calendar className="h-3.5 w-3.5" />
                                    </div>
                                    <div className="flex flex-col">
                                      <span className="text-xs text-muted-foreground">Дата и время</span>
                                      <span className="font-medium">
                                        {format(new Date(appointment.date), "d MMMM", { locale: ru })} • {formatTimeWithTimeZone(new Date(appointment.date))}
                                      </span>
                                    </div>
                                  </div>
                                  
                                  <div className="flex items-center gap-2 text-sm">
                                    <div className="bg-primary/10 text-primary p-1.5 rounded-full shadow-sm">
                                      <User className="h-3.5 w-3.5" />
                                    </div>
                                    <div className="flex flex-col">
                                      <span className="text-xs text-muted-foreground">Мастер</span>
                                      <span className="font-medium">{appointment.employee.name}</span>
                                    </div>
                                  </div>
                                  
                                  <div className="flex items-center gap-2 text-sm">
                                    <div className="bg-primary/10 text-primary p-1.5 rounded-full shadow-sm">
                                      <Store className="h-3.5 w-3.5" />
                                    </div>
                                    <div className="flex flex-col">
                                      <span className="text-xs text-muted-foreground">Салон</span>
                                      <span className="font-medium">{appointment.salon?.name || "Не указан"}</span>
                                    </div>
                                  </div>
                                  
                                  {appointment.notes && (
                                    <div className="flex items-center col-span-1 sm:col-span-2 xl:col-span-1 mt-1 sm:mt-0 bg-background/80 text-sm p-2 rounded-md shadow-sm border border-border/20">
                                      <p className="text-xs text-muted-foreground">
                                        <span className="font-medium">
                                          {appointment.status === "CANCELLED" ? "Причина отмены:" : "Примечание:"}
                                        </span> {appointment.notes}
                                      </p>
                                    </div>
                                  )}
                                </div>
                                
                                <div className="flex items-center justify-end lg:justify-start xl:justify-end gap-2 mt-2 pt-2 border-t border-border/30">
                                  <RescheduleAppointmentDialog 
                                    appointmentId={appointment.id}
                                    serviceName={appointment.service.name}
                                    employeeId={appointment.employee.id}
                                    serviceId={appointment.service.id}
                                    currentDateTime={new Date(appointment.date)}
                                    serviceDuration={appointment.service.duration}
                                    onReschedule={(newDate) => handleAppointmentReschedule(appointment.id, newDate)}
                                  />
                                  <CancelAppointmentDialog 
                                    appointmentId={appointment.id} 
                                    serviceName={appointment.service.name}
                                    onCancel={() => handleAppointmentCancel(appointment.id)}
                                  />
                                </div>
                              </div>
                            </CardContent>
                          </Card>
                        </motion.div>
                      )
                    })}
                  </motion.div>
                ) : (
                  <motion.div 
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="flex flex-col items-center justify-center text-center py-12 sm:py-16"
                  >
                    <div className="p-3 sm:p-4 bg-muted/60 rounded-full mb-4">
                      <Calendar className="h-8 w-8 sm:h-10 sm:w-10 text-muted-foreground" />
                    </div>
                    <h3 className="text-base sm:text-lg font-medium mb-2">Нет предстоящих записей</h3>
                    <p className="text-sm text-muted-foreground max-w-md mb-6">
                      У вас нет активных записей. Запишитесь на услугу, выбрав подходящее время в наших салонах.
                    </p>
                    <Link href="/booking">
                      <Button>
                        <Calendar className="h-4 w-4 mr-2" />
                        <span>Записаться на услугу</span>
                      </Button>
                    </Link>
                  </motion.div>
                )}
              </AnimatePresence>
            </TabsContent>
            
            <TabsContent value="past" className="mt-0">
              <AnimatePresence>
                {filteredPast.length > 0 ? (
                  <motion.div 
                    className="grid gap-4"
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                  >
                    {filteredPast.map((appointment, i) => {
                      const statusDetails = getStatusDetails(appointment.status, appointment.id);
                      
                      return (
                        <motion.div
                          key={appointment.id}
                          custom={i}
                          variants={appointmentVariants}
                          initial="hidden"
                          animate="visible"
                          exit="exit"
                          layoutId={`appointment-${appointment.id}`}
                          whileHover={{ y: -5, transition: { duration: 0.2 } }}
                        >
                          <Card className={cn(
                            "flex flex-col h-full overflow-hidden transition-all duration-300 hover:shadow-md dark:hover:shadow-primary/5 border border-border/40 hover:border-primary/30 dark:hover:border-primary/20 bg-card/80 backdrop-blur-sm relative"
                          )}>
                            <div className="absolute top-0 right-0 w-24 h-24 opacity-5 -z-0 overflow-hidden">
                              <Calendar className="h-full w-full transform translate-x-6 -translate-y-6 text-primary/30" />
                            </div>
                            
                            <CardContent className="p-4 sm:p-6 relative z-10">
                              <div className="flex flex-col gap-3">
                                <div className="flex flex-col sm:flex-row justify-between gap-2 sm:items-center">
                                  <div className="flex items-center gap-2">
                                    <div className="h-12 w-12 rounded-xl flex items-center justify-center bg-gradient-to-br from-primary/20 to-primary/5 dark:from-primary/30 dark:to-primary/10 text-primary shadow-sm">
                                      {appointment.service.category && appointment.service.category.iconName ? (
                                        <IconDisplay name={appointment.service.category.iconName} className="h-6 w-6" />
                                      ) : (
                                        <Scissors className="h-6 w-6" />
                                      )}
                                    </div>
                                    <div className="flex flex-col">
                                      <h3 className="font-medium text-base sm:text-lg leading-tight text-foreground">
                                        {appointment.service.name}
                                      </h3>
                                      <div className="flex items-center mt-1">
                                        <span className="inline-flex items-center text-xs text-muted-foreground">
                                          <Clock className="h-3 w-3 mr-1 opacity-70" />
                                          {appointment.service.duration} мин
                                        </span>
                                      </div>
                                    </div>
                                    <span className="ml-3 text-base sm:text-lg md:text-xl font-semibold bg-primary/10 text-primary px-4 py-1 rounded-full shadow-sm">
                                      {getAppointmentPrice(appointment)} ₽
                                    </span>
                                  </div>
                                  
                                  <div className="mt-1 sm:mt-0">
                                    <div className={`px-2.5 py-1 rounded-full text-xs inline-flex items-center ${statusDetails.color}`}>
                                      {statusDetails.icon}
                                      <span>{statusDetails.text}</span>
                                    </div>
                                  </div>
                                </div>
                                
                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 sm:gap-4 mt-1.5 bg-background/50 backdrop-blur-sm rounded-lg p-3 border border-border/20">
                                  <div className="flex items-center gap-2 text-sm">
                                    <div className="bg-primary/10 text-primary p-1.5 rounded-full shadow-sm">
                                      <Calendar className="h-3.5 w-3.5" />
                                    </div>
                                    <div className="flex flex-col">
                                      <span className="text-xs text-muted-foreground">Дата и время</span>
                                      <span className="font-medium">
                                        {format(new Date(appointment.date), "d MMMM", { locale: ru })} • {formatTimeWithTimeZone(new Date(appointment.date))}
                                      </span>
                                    </div>
                                  </div>
                                  
                                  <div className="flex items-center gap-2 text-sm">
                                    <div className="bg-primary/10 text-primary p-1.5 rounded-full shadow-sm">
                                      <User className="h-3.5 w-3.5" />
                                    </div>
                                    <div className="flex flex-col">
                                      <span className="text-xs text-muted-foreground">Мастер</span>
                                      <span className="font-medium">{appointment.employee.name}</span>
                                    </div>
                                  </div>

                                  <div className="flex items-center gap-2 text-sm">
                                    <div className="bg-primary/10 text-primary p-1.5 rounded-full shadow-sm">
                                      <Store className="h-3.5 w-3.5" />
                                    </div>
                                    <div className="flex flex-col">
                                      <span className="text-xs text-muted-foreground">Салон</span>
                                      <span className="font-medium">{appointment.salon?.name || "Не указан"}</span>
                                    </div>
                                  </div>
                                </div>
                                
                                {appointment.notes && (
                                  <div className="flex items-center mt-2 bg-background/80 text-sm p-2 rounded-md shadow-sm border border-border/20">
                                    <p className="text-xs text-muted-foreground">
                                      <span className="font-medium">
                                        {appointment.status === "CANCELLED" ? "Причина отмены:" : "Примечание:"}
                                      </span> {appointment.notes}
                                    </p>
                                  </div>
                                )}
                                
                                {appointment.status === "COMPLETED" && (
                                  <div className="flex justify-end mt-2 pt-2 border-t border-border/30">
                                    {needsReview(appointment.id) ? (
                                      <LeaveReviewDialog 
                                        employeeId={appointment.employee.id}
                                        employeeName={appointment.employee.name}
                                        appointmentId={appointment.id}
                                        serviceName={appointment.service.name}
                                      />
                                    ) : (
                                      <div className="bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400 px-3 py-1 rounded-full text-xs flex items-center">
                                        <CheckCircle2 className="h-3 w-3 mr-1" />
                                        <span>Вы оставили отзыв</span>
                                      </div>
                                    )}
                                  </div>
                                )}
                              </div>
                            </CardContent>
                          </Card>
                        </motion.div>
                      )
                    })}
                  </motion.div>
                ) : (
                  <motion.div 
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="flex flex-col items-center justify-center text-center py-12 sm:py-16"
                  >
                    <div className="p-3 sm:p-4 bg-muted/60 rounded-full mb-4">
                      <Clock className="h-8 w-8 sm:h-10 sm:w-10 text-muted-foreground" />
                    </div>
                    <h3 className="text-base sm:text-lg font-medium mb-2">История записей пуста</h3>
                    <p className="text-sm text-muted-foreground max-w-md">
                      У вас нет завершенных или отмененных записей. После посещения салона или отмены записи они будут отображаться здесь.
                    </p>
                  </motion.div>
                )}
              </AnimatePresence>
            </TabsContent>
          </Tabs>
        </motion.div>
      </main>
    </div>
  );
} 