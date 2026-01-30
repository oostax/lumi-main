"use client";

// Removed unused import: Link
import { format } from "date-fns";
import { ru } from "date-fns/locale";
import { useState, useEffect, useCallback } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Button } from "@/components/ui/button";
import { 
  Card, 
  CardContent, 
  CardHeader,
  CardTitle,
  CardFooter 
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
// Removed unused import: Tabs, TabsContent, TabsList, TabsTrigger
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
// Removed unused import: Badge
import { toast } from "sonner";
import { 
  Dialog, 
  DialogContent, 
  DialogDescription, 
  DialogFooter, 
  DialogHeader, 
  DialogTitle 
} from "@/components/ui/dialog";
import {
  Alert,
  AlertDescription,
  AlertTitle,
} from "@/components/ui/alert";
import { 
  UserIcon, 
  CalendarIcon, 
  Clock8Icon,
  BadgeCheckIcon,
  XIcon,
  RefreshCwIcon,
  CheckCircle2Icon,
  XCircleIcon,
  ScissorsIcon,
  BuildingIcon,
  ChevronsLeftIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  ChevronsRightIcon,
  ListIcon,
  CalendarDaysIcon,
  LayoutGridIcon,
} from "lucide-react";
import { DraggableCalendar } from "@/components/calendar/DraggableCalendar";

interface User {
  id: string;
  name: string;
  email: string;
  phone: string;
}

interface Service {
  id: string;
  name: string;
  price: number;
  duration: number;
}

interface Employee {
  id: string;
  name: string;
  position: string;
}

interface Salon {
  id: string;
  name: string;
  address: string;
}

interface Appointment {
  id: string;
  date: string;
  status: string;
  notes?: string;
  user: User;
  service: Service;
  employee: Employee;
  salon: Salon;
}

interface SortOption {
  value: string;
  label: string;
}

// Removed unused variable: statuses
// If needed in future, uncomment:
// const statuses = [
//   { value: "all", label: "Все статусы" },
//   { value: "PENDING", label: "Ожидает" },
//   { value: "CONFIRMED", label: "Подтверждено" },
//   { value: "COMPLETED", label: "Завершено" },
//   { value: "CANCELLED", label: "Отменено" },
//   { value: "NO_SHOW", label: "Не явился" },
// ];

interface AppointmentStats {
  pendingCount: number;
  confirmedCount: number;
  completedCount: number;
  cancelledCount: number;
  noShowCount: number;
  totalCount: number;
}

const sortOptions = [
  { value: 'date-desc', label: 'Дата (новые)' },
  { value: 'date-asc', label: 'Дата (старые)' },
  { value: 'price-desc', label: 'Цена (выс-низ)' },
  { value: 'price-asc', label: 'Цена (низ-выс)' }
];

export default function AdminAppointmentsPage() {
  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [stats, setStats] = useState<AppointmentStats>({
    pendingCount: 0,
    confirmedCount: 0,
    completedCount: 0,
    cancelledCount: 0,
    noShowCount: 0,
    totalCount: 0
  });
  const [loading, setLoading] = useState(true);
  const [viewMode, setViewMode] = useState<"list" | "grid" | "calendar">("grid");
  const [searchTerm, setSearchTerm] = useState("");
  const [selectedStatus, setSelectedStatus] = useState<string>("all");
  const [appointmentToConfirm, setAppointmentToConfirm] = useState<Appointment | null>(null);
  const [appointmentToCancel, setAppointmentToCancel] = useState<Appointment | null>(null);
  const [openConfirmDialog, setOpenConfirmDialog] = useState(false);
  const [openCancelDialog, setOpenCancelDialog] = useState(false);
  const [actionLoading, setActionLoading] = useState<string | null>(null);
  const [sortOption, setSortOption] = useState<SortOption>(sortOptions[0]);
  
  // Добавляем состояние для пагинации
  const [pagination, setPagination] = useState({
    page: 1,
    limit: 20,
    total: 0,
    hasMore: false
  });

  const fetchEmployees = useCallback(async () => {
    try {
      const response = await fetch('/api/employees');
      if (response.ok) {
        const data = await response.json();
        setEmployees(Array.isArray(data) ? data : data.data || []);
      }
    } catch (error) {
      console.error('Ошибка загрузки сотрудников:', error);
    }
  }, []);

  const fetchAppointments = useCallback(async () => {
    try {
      setLoading(true);
      
      // Добавляем параметры пагинации и фильтрации в запрос
      const offset = (pagination.page - 1) * pagination.limit;
      const statusParam = selectedStatus !== 'all' ? `&status=${selectedStatus}` : '';
      
      const response = await fetch(`/api/appointments?limit=${pagination.limit}&offset=${offset}${statusParam}`);
      const result = await response.json();
      
      // Проверяем, что данные - это массив или извлекаем массив из ответа API
      let appointmentsData = [];
      let paginationData = {
        page: pagination.page,
        limit: pagination.limit,
        total: 0,
        hasMore: false
      };
      
      if (result && result.data && Array.isArray(result.data)) {
        appointmentsData = result.data;
        
        // Обновляем информацию о пагинации
        if (result.pagination) {
          paginationData = {
            page: pagination.page,
            limit: result.pagination.limit || pagination.limit,
            total: result.pagination.total || 0,
            hasMore: result.pagination.hasMore || false
          };
          setPagination(prev => ({
            ...prev,
            ...paginationData
          }));
        }
      } else if (Array.isArray(result)) {
        appointmentsData = result;
      } else {
        console.error('Unexpected data format:', result);
        toast.error('Неверный формат данных записей');
        setAppointments([]);
        setLoading(false);
        return;
      }
      
      setAppointments(appointmentsData);
      
      // Рассчитываем статистику
      const stats: AppointmentStats = {
        pendingCount: 0,
        confirmedCount: 0,
        completedCount: 0,
        cancelledCount: 0,
        noShowCount: 0,
        totalCount: paginationData.total || appointmentsData.length
      };
      
      appointmentsData.forEach((appointment: Appointment) => {
        if (appointment.status === "PENDING") stats.pendingCount++;
        else if (appointment.status === "CONFIRMED") stats.confirmedCount++;
        else if (appointment.status === "COMPLETED") stats.completedCount++;
        else if (appointment.status === "CANCELLED") stats.cancelledCount++;
        else if (appointment.status === "NO_SHOW") stats.noShowCount++;
      });
      
      setStats(stats);
      
    } catch (error) {
      console.error('Ошибка при загрузке записей:', error);
      toast.error('Не удалось загрузить записи');
      setAppointments([]);
    } finally {
      setLoading(false);
    }
  }, [pagination.page, pagination.limit, selectedStatus]);

  useEffect(() => {
    fetchAppointments();
    fetchEmployees();
  }, [fetchAppointments, fetchEmployees]); // Загружаем данные при изменении страницы или фильтра

  // Функция для изменения страницы
  const handlePageChange = (newPage: number) => {
    setPagination(prev => ({
      ...prev,
      page: newPage
    }));
  };

  // Фильтрация записей только для текущей страницы
  const filteredAppointments = Array.isArray(appointments) ? appointments.filter(appointment => {
    const matchesSearch = searchTerm === "" || 
      (appointment.user?.name || "").toLowerCase().includes(searchTerm.toLowerCase()) ||
      (appointment.service?.name || "").toLowerCase().includes(searchTerm.toLowerCase()) ||
      (appointment.employee?.name || "").toLowerCase().includes(searchTerm.toLowerCase()) ||
      (appointment.salon?.name || "").toLowerCase().includes(searchTerm.toLowerCase());
    
    // Фильтр по статусу теперь применяется на уровне API
    const matchesStatus = selectedStatus === "all" || appointment.status === selectedStatus;
    
    return matchesSearch && matchesStatus;
  }).sort((a, b) => {
    if (sortOption.value === 'date-desc') {
      return new Date(b.date).getTime() - new Date(a.date).getTime();
    } else if (sortOption.value === 'date-asc') {
      return new Date(a.date).getTime() - new Date(b.date).getTime();
    } else if (sortOption.value === 'price-desc') {
      return b.service.price - a.service.price;
    } else if (sortOption.value === 'price-asc') {
      return a.service.price - b.service.price;
    }
    return 0;
  }) : [];

  const confirmAppointment = async (id: string) => {
    try {
      setActionLoading(id);
      setOpenConfirmDialog(false);

      const response = await fetch(`/api/appointments/${id}/confirm`, {
        method: 'PATCH',
      });
      
      if (!response.ok) {
        throw new Error('Не удалось подтвердить запись');
      }
      
      // Response data is not used but kept for potential future use
      await response.json();

      setAppointments(appointments.map(appointment => 
        appointment.id === id 
          ? { ...appointment, status: "CONFIRMED" } 
          : appointment
      ));
      
      setStats({
        ...stats,
        pendingCount: stats.pendingCount - 1,
        confirmedCount: stats.confirmedCount + 1
      });
      
      toast.success('Запись подтверждена');
    } catch (error) {
      console.error('Ошибка при подтверждении записи:', error);
      toast.error('Не удалось подтвердить запись');
    } finally {
      setActionLoading(null);
      setAppointmentToConfirm(null);
    }
  };

  const cancelAppointment = async (id: string) => {
    try {
      setActionLoading(id);
      setOpenCancelDialog(false);

      const response = await fetch(`/api/appointments/${id}/cancel`, {
        method: 'PATCH',
      });
      
      if (!response.ok) {
        throw new Error('Не удалось отменить запись');
      }
      
      // Response data is not used but kept for potential future use
      await response.json();

      setAppointments(appointments.map(appointment => 
        appointment.id === id 
          ? { ...appointment, status: "CANCELLED" } 
          : appointment
      ));
      
      const appointment = appointments.find(a => a.id === id);
      if (appointment) {
        const newStats = {...stats};
        if (appointment.status === "PENDING") newStats.pendingCount--;
        else if (appointment.status === "CONFIRMED") newStats.confirmedCount--;
        
        newStats.cancelledCount++;
        setStats(newStats);
      }
      
      toast.success('Запись отменена');
    } catch (error) {
      console.error('Ошибка при отмене записи:', error);
      toast.error('Не удалось отменить запись');
    } finally {
      setActionLoading(null);
      setAppointmentToCancel(null);
    }
  };

  const handleAppointmentMove = async (
    appointmentId: string, 
    newDate: string, 
    newEmployeeId: string
  ) => {
    try {
      const response = await fetch(`/api/appointments/${appointmentId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          date: newDate,
          employeeId: newEmployeeId
        })
      });

      if (!response.ok) {
        throw new Error('Не удалось переместить запись');
      }

      // Обновляем локальное состояние
      setAppointments(appointments.map(apt => 
        apt.id === appointmentId 
          ? { 
              ...apt, 
              date: newDate,
              employee: employees.find(e => e.id === newEmployeeId) || apt.employee
            } 
          : apt
      ));

      toast.success('Запись успешно перемещена');
    } catch (error) {
      console.error('Ошибка при перемещении записи:', error);
      toast.error('Не удалось переместить запись');
    }
  };

  function getStatusIcon(status: string) {
    switch (status) {
      case "PENDING":
        return <Clock8Icon className="h-4 w-4" />;
      case "CONFIRMED":
        return <BadgeCheckIcon className="h-4 w-4" />;
      case "COMPLETED":
        return <CheckCircle2Icon className="h-4 w-4" />;
      case "CANCELLED":
        return <XIcon className="h-4 w-4" />;
      case "NO_SHOW":
        return <XCircleIcon className="h-4 w-4" />;
      default:
        return null;
    }
  }

  function getStatusName(status: string) {
    switch (status) {
      case "PENDING":
        return "Ожидает";
      case "CONFIRMED":
        return "Подтверждено";
      case "COMPLETED":
        return "Завершено";
      case "CANCELLED":
        return "Отменено";
      case "NO_SHOW":
        return "Не явился";
      default:
        return "Неизвестно";
    }
  }

  function getStatusColor(status: string) {
    switch (status) {
      case "PENDING":
        return "bg-yellow-100 dark:bg-yellow-800 text-yellow-800 dark:text-yellow-200";
      case "CONFIRMED":
        return "bg-green-100 dark:bg-green-800 text-green-800 dark:text-green-200";
      case "COMPLETED":
        return "bg-blue-100 dark:bg-blue-800 text-blue-800 dark:text-blue-200";
      case "CANCELLED":
        return "bg-red-100 dark:bg-red-800 text-red-800 dark:text-red-200";
      case "NO_SHOW":
        return "bg-gray-200 dark:bg-gray-800 text-gray-800 dark:text-gray-200";
      default:
        return "bg-gray-200 dark:bg-gray-800 text-gray-800 dark:text-gray-200";
    }
  }

  const renderSkeletons = () => (
    <div className="container px-2 sm:px-4 py-4 sm:py-6">
      <div className="flex items-center justify-between mb-4 sm:mb-6">
        <h1 className="text-3xl sm:text-3xl font-bold">Управление записями</h1>
      </div>
      
      <div className="grid grid-cols-2 md:grid-cols-5 gap-2 sm:gap-4 mb-4 sm:mb-6">
        {[1, 2, 3, 4, 5].map((i) => (
          <Card key={i}>
            <CardHeader className="pb-2 p-2 sm:p-4">
              <Skeleton className="h-4 w-24 mb-1" />
              <Skeleton className="h-6 w-12" />
            </CardHeader>
          </Card>
        ))}
      </div>
      
      <div className="flex flex-col gap-2 sm:gap-4 mb-4 sm:mb-6">
        <div className="flex items-center gap-2 w-full">
          <div className="flex-1">
            <Skeleton className="h-10 w-full rounded-md" />
          </div>
          <div className="w-40">
            <Skeleton className="h-10 w-full rounded-md" />
              </div>
          <Skeleton className="h-10 w-10 rounded-md" />
            </div>
            </div>
      
      <div className="space-y-3 sm:space-y-4">
        {[1, 2, 3].map((i) => (
          <Card key={i}>
            <CardHeader className="pb-2 p-3 sm:p-4">
              <div className="flex justify-between items-start">
                <div>
                  <Skeleton className="h-5 w-32 mb-1" />
              <Skeleton className="h-4 w-24" />
                </div>
                <Skeleton className="h-6 w-24" />
            </div>
            </CardHeader>
            <CardContent className="pb-2 px-3 sm:px-4">
              <Skeleton className="h-16 w-full mb-2" />
          </CardContent>
            <CardFooter className="flex justify-between p-3 sm:p-4">
              <Skeleton className="h-4 w-40" />
              <div className="flex gap-2">
                <Skeleton className="h-8 w-20" />
                <Skeleton className="h-8 w-20" />
              </div>
          </CardFooter>
        </Card>
      ))}
      </div>
    </div>
  );

  const fadeIn = {
    hidden: { opacity: 0 },
    visible: {
      opacity: 1,
      transition: { duration: 0.4 }
    }
  };

  const fadeInUp = {
    hidden: { opacity: 0, y: 20 },
    visible: { 
      opacity: 1, 
      y: 0,
      transition: { duration: 0.4 }
    }
  };

  const stagger = {
    hidden: { opacity: 0 },
    visible: {
      opacity: 1,
      transition: {
        staggerChildren: 0.1
      }
    }
  };

  if (loading) {
    return renderSkeletons();
  }

  // Добавляем компонент пагинации в конце страницы
  const renderPagination = () => {
    const totalPages = Math.ceil(pagination.total / pagination.limit);
    
    if (totalPages <= 1) return null;
    
    return (
      <div className="flex justify-center mt-6 gap-2">
        <Button
          variant="outline"
          size="sm"
          onClick={() => handlePageChange(1)}
          disabled={pagination.page === 1}
        >
          <ChevronsLeftIcon className="h-4 w-4" />
        </Button>
        
        <Button
          variant="outline"
          size="sm"
          onClick={() => handlePageChange(pagination.page - 1)}
          disabled={pagination.page === 1}
        >
          <ChevronLeftIcon className="h-4 w-4" />
        </Button>
        
        <span className="flex items-center px-3">
          Страница {pagination.page} из {totalPages}
        </span>
        
        <Button
          variant="outline"
          size="sm"
          onClick={() => handlePageChange(pagination.page + 1)}
          disabled={!pagination.hasMore}
        >
          <ChevronRightIcon className="h-4 w-4" />
        </Button>
        
        <Button
          variant="outline"
          size="sm"
          onClick={() => handlePageChange(totalPages)}
          disabled={!pagination.hasMore}
        >
          <ChevronsRightIcon className="h-4 w-4" />
        </Button>
      </div>
    );
  };

  return (
    <div className="container px-2 sm:px-4 py-4 sm:py-6">
      <motion.div 
        className="flex items-center justify-between mb-4 sm:mb-6"
        initial="hidden"
        animate="visible"
        variants={fadeIn}
      >
        <h1 className="text-3xl sm:text-3xl font-bold">Управление записями</h1>
      </motion.div>
      
      <motion.div 
        className="grid grid-cols-2 lg:grid-cols-5 gap-3 sm:gap-5 mb-4 sm:mb-6"
        variants={stagger}
        initial="hidden"
        animate="visible"
      >
        <motion.div variants={fadeInUp}>
          <Card 
            className={`relative overflow-hidden border-0 shadow-lg ${
              selectedStatus === "PENDING" ? "ring-2 ring-yellow-500" : ""
            } cursor-pointer transition-all duration-300 hover:scale-105 hover:shadow-xl ${
              selectedStatus === "PENDING" 
              ? "bg-yellow-500 text-black dark:bg-yellow-600 dark:text-white" 
              : "dark:bg-gray-900 text-foreground dark:text-white"
            }`}
            onClick={() => setSelectedStatus("PENDING")}
          >
            <CardHeader className="pb-3 p-4 sm:p-6">
              <div className="flex flex-col items-center text-center">
                <div className="p-3 rounded-full bg-yellow-200 dark:bg-yellow-800 mb-3">
                  <Clock8Icon className="h-5 w-5 sm:h-6 sm:w-6 text-yellow-600 dark:text-yellow-400" />
                </div>
                <CardTitle className="text-sm sm:text-base font-medium">
                  <span>Ожидают</span>
                </CardTitle>
                <div className="mt-3 text-3xl sm:text-4xl font-bold">{stats.pendingCount}</div>
              </div>
            </CardHeader>
          </Card>
        </motion.div>
        
        <motion.div variants={fadeInUp}>
          <Card 
            className={`relative overflow-hidden border-0 shadow-lg ${
              selectedStatus === "CONFIRMED" ? "ring-2 ring-green-500" : ""
            } cursor-pointer transition-all duration-300 hover:scale-105 hover:shadow-xl ${
              selectedStatus === "CONFIRMED" 
              ? "bg-green-500 text-black dark:bg-green-600 dark:text-white" 
              : "dark:bg-gray-900 text-foreground dark:text-white"
            }`}
            onClick={() => setSelectedStatus("CONFIRMED")}
          >
            <CardHeader className="pb-3 p-4 sm:p-6">
              <div className="flex flex-col items-center text-center">
                <div className="p-3 rounded-full bg-green-200 dark:bg-green-800 mb-3">
                  <BadgeCheckIcon className="h-5 w-5 sm:h-6 sm:w-6 text-green-600 dark:text-green-400" />
                </div>
                <CardTitle className="text-sm sm:text-base font-medium">
                  <span>Подтверждены</span>
                </CardTitle>
                <div className="mt-3 text-3xl sm:text-4xl font-bold">{stats.confirmedCount}</div>
              </div>
            </CardHeader>
          </Card>
        </motion.div>
        
        <motion.div variants={fadeInUp}>
          <Card 
            className={`relative overflow-hidden border-0 shadow-lg ${
              selectedStatus === "COMPLETED" ? "ring-2 ring-blue-500" : ""
            } cursor-pointer transition-all duration-300 hover:scale-105 hover:shadow-xl ${
              selectedStatus === "COMPLETED" 
              ? "bg-blue-500 text-black dark:bg-blue-600 dark:text-white" 
              : "dark:bg-gray-900 text-foreground dark:text-white"
            }`}
            onClick={() => setSelectedStatus("COMPLETED")}
          >
            <CardHeader className="pb-3 p-4 sm:p-6">
              <div className="flex flex-col items-center text-center">
                <div className="p-3 rounded-full bg-blue-200 dark:bg-blue-800 mb-3">
                  <CheckCircle2Icon className="h-5 w-5 sm:h-6 sm:w-6 text-blue-600 dark:text-blue-400" />
                </div>
                <CardTitle className="text-sm sm:text-base font-medium">
                  <span>Завершены</span>
                </CardTitle>
                <div className="mt-3 text-3xl sm:text-4xl font-bold">{stats.completedCount}</div>
              </div>
            </CardHeader>
          </Card>
        </motion.div>
        
        <motion.div variants={fadeInUp}>
          <Card 
            className={`relative overflow-hidden border-0 shadow-lg ${
              selectedStatus === "CANCELLED" ? "ring-2 ring-red-500" : ""
            } cursor-pointer transition-all duration-300 hover:scale-105 hover:shadow-xl ${
              selectedStatus === "CANCELLED" 
              ? "bg-red-500 text-black dark:bg-red-600 dark:text-white" 
              : "dark:bg-gray-900 text-foreground dark:text-white"
            }`}
            onClick={() => setSelectedStatus("CANCELLED")}
          >
            <CardHeader className="pb-3 p-4 sm:p-6">
              <div className="flex flex-col items-center text-center">
                <div className="p-3 rounded-full bg-red-200 dark:bg-red-800 mb-3">
                  <XIcon className="h-5 w-5 sm:h-6 sm:w-6 text-red-600 dark:text-red-400" />
                </div>
                <CardTitle className="text-sm sm:text-base font-medium">
                  <span>Отменены</span>
                </CardTitle>
                <div className="mt-3 text-3xl sm:text-4xl font-bold">{stats.cancelledCount}</div>
              </div>
            </CardHeader>
          </Card>
        </motion.div>
        
        <motion.div variants={fadeInUp}>
          <Card 
            className={`relative overflow-hidden border-0 shadow-lg ${
              selectedStatus === "all" ? "ring-2 ring-primary" : ""
            } cursor-pointer transition-all duration-300 hover:scale-105 hover:shadow-xl ${
              selectedStatus === "all" 
              ? "bg-primary text-primary-foreground" 
              : "dark:bg-gray-900 text-foreground dark:text-white"
            }`}
            onClick={() => setSelectedStatus("all")}
          >
            <CardHeader className="pb-3 p-4 sm:p-6">
              <div className="flex flex-col items-center text-center">
                <div className="p-3 rounded-full bg-primary-100 dark:bg-primary-900/40 mb-3">
                  <CalendarIcon className="h-5 w-5 sm:h-6 sm:w-6 text-primary-600 dark:text-primary-400" />
                </div>
                <CardTitle className="text-sm sm:text-base font-medium">
                  <span>Все записи</span>
                </CardTitle>
                <div className="mt-3 text-3xl sm:text-4xl font-bold">{stats.totalCount}</div>
        </div>
            </CardHeader>
          </Card>
        </motion.div>
      </motion.div>

      <motion.div 
        className="flex flex-col gap-2 sm:gap-4 mb-4 sm:mb-6"
        variants={fadeInUp}
        initial="hidden"
        animate="visible"
      >
        <div className="flex items-center gap-3 w-full">
          <div className="flex-1 relative max-w-[50%]">
            <UserIcon className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input 
            placeholder="Поиск по клиенту, услуге, мастеру..." 
              className="pl-9 text-xs sm:text-sm" 
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
          />
        </div>
          
          <div className="w-[47%]">
            <Select
              defaultValue={sortOption.value}
              onValueChange={(value) => {
                const option = sortOptions.find(opt => opt.value === value) || sortOptions[0];
                setSortOption(option);
              }}
            >
              <SelectTrigger className="w-full text-xs sm:text-sm">
                <SelectValue placeholder="Сортировка" />
            </SelectTrigger>
            <SelectContent>
                {sortOptions.map(option => (
                  <SelectItem key={option.value} value={option.value}>
                    {option.label}
                  </SelectItem>
                ))}
            </SelectContent>
          </Select>
          </div>
          
              <Button 
            variant="outline" 
            size="icon" 
            onClick={() => fetchAppointments()}
            title="Обновить"
            className="hover:rotate-180 transition-transform duration-500"
              >
            <RefreshCwIcon className="h-4 w-4" />
              </Button>
              
              <div className="flex gap-2 ml-2">
                <Button
                  variant={viewMode === "grid" ? "default" : "outline"}
                  size="icon"
                  onClick={() => setViewMode("grid")}
                  title="Сетка"
                >
                  <LayoutGridIcon className="h-4 w-4" />
                </Button>
                <Button
                  variant={viewMode === "list" ? "default" : "outline"}
                  size="icon"
                  onClick={() => setViewMode("list")}
                  title="Список"
                >
                  <ListIcon className="h-4 w-4" />
                </Button>
                <Button
                  variant={viewMode === "calendar" ? "default" : "outline"}
                  size="icon"
                  onClick={() => setViewMode("calendar")}
                  title="Календарь"
                >
                  <CalendarDaysIcon className="h-4 w-4" />
                </Button>
              </div>
          </div>
      </motion.div>

      {filteredAppointments.length === 0 && (
          <motion.div 
          initial={{ opacity: 0, scale: 0.9 }}
          animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.3 }}
        >
          <Alert className="mb-4 sm:mb-6">
            <AlertTitle>Записи не найдены</AlertTitle>
            <AlertDescription>
              По выбранным параметрам фильтрации не найдено ни одной записи.
            </AlertDescription>
          </Alert>
          </motion.div>
        )}
      
      {viewMode === "calendar" ? (
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.3 }}
        >
          <DraggableCalendar
            appointments={filteredAppointments}
            employees={employees}
            onAppointmentMove={handleAppointmentMove}
            onAppointmentClick={(appointment) => {
              console.log('Clicked appointment:', appointment);
            }}
          />
        </motion.div>
      ) : (
                <motion.div 
        className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3 sm:gap-4"
        variants={stagger}
                  initial="hidden"
                  animate="visible"
                >
        {filteredAppointments.map((appointment, index) => (
                      <motion.div
                        key={appointment.id}
            variants={fadeInUp}
            custom={index}
            transition={{ delay: index * 0.05 }}
                      >
            <Card className="bg-card dark:bg-[#121212] text-foreground dark:text-white rounded-2xl border-0 shadow-md overflow-hidden h-full">
              <div className="p-5 space-y-3">
                <div className="flex flex-col space-y-1">
                  <div className="flex items-center">
                    <UserIcon className="h-4 w-4 mr-2 text-primary dark:text-primary" />
                    <span className="font-medium">{appointment.user.name}</span>
                    {appointment.user.phone && (
                      <span className="text-xs text-primary dark:text-primary ml-2">
                        ({appointment.user.phone})
                      </span>
                    )}
                  </div>
                  
                  <div className="text-xs text-foreground dark:text-white">
                    {format(new Date(appointment.date), "dd MMMM yyyy, HH:mm", { locale: ru })}
                  </div>
                  
                  <div className="mt-2">
                    <div className={`flex items-center gap-1 ${getStatusColor(appointment.status)} rounded-md py-1 px-2 text-xs w-fit`}>
                      {getStatusIcon(appointment.status)}
                      <span>{getStatusName(appointment.status)}</span>
                    </div>
                  </div>
                </div>

                <div className="space-y-2">
                  <div className="flex items-center text-sm">
                    <ScissorsIcon className="h-4 w-4 mr-2 text-primary dark:text-primary" />
                    <span>{appointment.service.name}</span>
                    <span className="ml-2 text-primary dark:text-primary font-medium">{appointment.service.price} ₽</span>
                  </div>
                  
                  <div className="flex items-center text-sm">
                    <UserIcon className="h-4 w-4 mr-2 text-primary dark:text-primary" />
                    <span>{appointment.employee.name}</span>
                    {appointment.employee.position && (
                      <span className="text-xs text-foreground dark:text-white ml-2">({appointment.employee.position})</span>
                    )}
                  </div>
                  
                  <div className="flex items-center text-sm">
                    <BuildingIcon className="h-4 w-4 mr-2 text-primary dark:text-primary" />
                    <span>{appointment.salon.name}</span>
                  </div>
                </div>
                
                {(appointment.status === "PENDING" || appointment.status === "CONFIRMED") && (
                  <div className="pt-2 flex flex-wrap gap-2">
                    {appointment.status === "PENDING" && (
                      <Button 
                        size="sm" 
                        className="rounded-full bg-green-600 hover:bg-green-700 text-xs flex items-center gap-1 px-3 py-1 h-8"
                        onClick={() => confirmAppointment(appointment.id)}
                        disabled={actionLoading === appointment.id}
                      >
                        <CheckCircle2Icon className="h-4 w-4" />
                        <span>Подтвердить</span>
                        </Button>
                    )}
                    
                    <Button 
                      size="sm" 
                      variant="destructive" 
                      className="rounded-full bg-red-600 hover:bg-red-700 text-xs flex items-center gap-1 px-3 py-1 h-8"
                      onClick={() => cancelAppointment(appointment.id)}
                      disabled={actionLoading === appointment.id}
                    >
                      <XCircleIcon className="h-4 w-4" />
                      <span>Отменить</span>
                    </Button>
                  </div>
              )}
              </div>
            </Card>
          </motion.div>
        ))}
      </motion.div>
      )}

      <AnimatePresence>
        {openConfirmDialog && (
          <Dialog open={openConfirmDialog} onOpenChange={setOpenConfirmDialog}>
            <DialogContent>
              <motion.div
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: 10 }}
                transition={{ duration: 0.3 }}
              >
                <DialogHeader>
                  <DialogTitle>Подтверждение записи</DialogTitle>
                  <DialogDescription>
                    Вы уверены, что хотите подтвердить запись клиента <strong>{appointmentToConfirm?.user.name}</strong> на {appointmentToConfirm ? format(new Date(appointmentToConfirm.date), "PPP 'в' HH:mm", { locale: ru }) : ''}?
                  </DialogDescription>
                </DialogHeader>

                <DialogFooter className="mt-4 gap-2">
                  <Button variant="outline" onClick={() => setOpenConfirmDialog(false)}>
                    Отмена
                  </Button>
                  <motion.div whileHover={{ scale: 1.05 }} whileTap={{ scale: 0.95 }}>
                    <Button 
                      variant="default" 
                      onClick={() => appointmentToConfirm && confirmAppointment(appointmentToConfirm.id)}
                      className="bg-green-600 hover:bg-green-700"
                    >
                      Подтвердить
                    </Button>
                  </motion.div>
                </DialogFooter>
              </motion.div>
            </DialogContent>
          </Dialog>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {openCancelDialog && (
          <Dialog open={openCancelDialog} onOpenChange={setOpenCancelDialog}>
            <DialogContent>
              <motion.div
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: 10 }}
                transition={{ duration: 0.3 }}
              >
                <DialogHeader>
                  <DialogTitle>Отмена записи</DialogTitle>
                  <DialogDescription>
                    Вы уверены, что хотите отменить запись клиента <strong>{appointmentToCancel?.user.name}</strong> на {appointmentToCancel ? format(new Date(appointmentToCancel.date), "PPP 'в' HH:mm", { locale: ru }) : ''}?
                  </DialogDescription>
                </DialogHeader>

                <DialogFooter className="mt-4 gap-2">
                  <Button variant="outline" onClick={() => setOpenCancelDialog(false)}>
                    Не отменять
                  </Button>
                  <motion.div whileHover={{ scale: 1.05 }} whileTap={{ scale: 0.95 }}>
                    <Button 
                      variant="destructive" 
                      onClick={() => appointmentToCancel && cancelAppointment(appointmentToCancel.id)}
                    >
                      Отменить запись
                    </Button>
                  </motion.div>
                </DialogFooter>
              </motion.div>
            </DialogContent>
          </Dialog>
        )}
      </AnimatePresence>
      
      {/* Добавляем пагинацию в конец */}
      {renderPagination()}
    </div>
  );
} 