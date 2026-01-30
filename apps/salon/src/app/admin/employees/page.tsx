"use client";

import Link from "next/link";
import { useState, useEffect, useMemo } from "react";
import { Button } from "@/components/ui/button";
import { IconEdit, IconTrash, IconPlus, IconCalendar, IconSearch, IconFilter, IconUserCircle, IconBuildingStore, IconX, IconChevronDown, IconPhone, IconMail, IconLayoutGrid, IconTable, IconStar } from "@tabler/icons-react";
import { toast } from "sonner";
import { useRouter } from "next/navigation";


import {
  Card,
  CardContent,
  CardFooter,
  CardHeader,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { Skeleton } from "@/components/ui/skeleton";
import { motion } from "framer-motion";
import { BentoGrid, BentoItem } from "@/components/ui/bento-grid";
import { SortableBentoGrid } from "@/components/ui/sortable-bento-grid";
import { IconArrowsSort } from "@tabler/icons-react";

interface Salon {
  id: string;
  name: string;
}

interface Employee {
  id: string;
  name: string;
  position: string;
  phone: string | null;
  email: string | null;
  salon?: Salon | null;
  image?: string | null;
  employeeSalons?: { salon: Salon }[];
  primarySalon?: Salon | null;
  rating?: number;
  reviewCount?: number;
}



export default function EmployeesPage() {
  const router = useRouter();
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [loading, setLoading] = useState(true);
  const [deleteLoading, setDeleteLoading] = useState<string | null>(null);
  const [pendingDeleteId, setPendingDeleteId] = useState<string | null>(null);
  const [employeeToDelete, setEmployeeToDelete] = useState<Employee | null>(null);
  const [openDialog, setOpenDialog] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [filterSalon, setFilterSalon] = useState<string | 'all'>('all');
  const [filterPosition, setFilterPosition] = useState<string | 'all'>('all');
  const [view, setView] = useState<'grid' | 'table'>('grid');
  const [sortableMode, setSortableMode] = useState(false);

  useEffect(() => {
    fetchEmployees();
  }, []);

  // Загрузка сохраненного порядка сотрудников при инициализации
  useEffect(() => {
    if (employees.length > 0) {
      try {
        const savedOrder = localStorage.getItem('admin-employees-order');
        if (savedOrder) {
          const orderIds = JSON.parse(savedOrder) as string[];
          // Сортируем сотрудников в соответствии с сохраненным порядком
          const orderedEmployees = [...employees];
          orderedEmployees.sort((a, b) => {
            const indexA = orderIds.indexOf(a.id);
            const indexB = orderIds.indexOf(b.id);
            
            // Если элемент не найден в сохраненном порядке, оставляем его в конце
            if (indexA === -1) return 1;
            if (indexB === -1) return -1;
            
            return indexA - indexB;
          });
          
          setEmployees(orderedEmployees);
        }
      } catch (error) {
        console.error("Error loading employee order from localStorage:", error);
      }
    }
  }, [employees.length]);

  // Обработчик изменения порядка элементов
  const handleReorderEmployees = (items: BentoItem[]) => {
    // Получаем идентификаторы сотрудников в новом порядке
    const newOrderIds = items.map((item) => item.id || '').filter(id => id !== '');
    
    // Сохраняем новый порядок в localStorage
    try {
      localStorage.setItem('admin-employees-order', JSON.stringify(newOrderIds));
      
      // Обновляем порядок врачей в состоянии
      const newOrderedEmployees = [...employees];
      newOrderedEmployees.sort((a, b) => {
        const indexA = newOrderIds.indexOf(a.id);
        const indexB = newOrderIds.indexOf(b.id);
        
        if (indexA === -1) return 1;
        if (indexB === -1) return -1;
        
        return indexA - indexB;
      });
      
      setEmployees(newOrderedEmployees);
      toast.success("Порядок врачей сохранен");
    } catch (error) {
      console.error("Error saving employee order to localStorage:", error);
      toast.error("Не удалось сохранить порядок врачей");
    }
  };

  // Извлекаем уникальные салоны и должности для фильтров
  const salons = useMemo(() => {
    const salonSet = new Set<string>();
    employees.forEach(employee => {
      // Добавляем основной салон
      if (employee.primarySalon?.name) {
        salonSet.add(employee.primarySalon.name);
      }
      // Добавляем все салоны из связей
      if (employee.employeeSalons && employee.employeeSalons.length > 0) {
        employee.employeeSalons.forEach(es => {
          salonSet.add(es.salon.name);
        });
      }
      // Для обратной совместимости
      if (employee.salon?.name) {
        salonSet.add(employee.salon.name);
      }
    });
    return Array.from(salonSet);
  }, [employees]);

  const positions = useMemo(() => {
    const positionSet = new Set<string>();
    employees.forEach(employee => {
      if (employee.position) {
        positionSet.add(employee.position);
      }
    });
    return Array.from(positionSet);
  }, [employees]);

  // Фильтрация сотрудников
  const filteredEmployees = useMemo(() => {
    return employees.filter(employee => {
      const matchesSearch = 
        employee.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
        (employee.email && employee.email.toLowerCase().includes(searchTerm.toLowerCase())) ||
        (employee.phone && employee.phone.includes(searchTerm));
      
      const matchesSalon = 
        filterSalon === 'all' || 
        (filterSalon === 'none' && !employee.salon && !employee.primarySalon && (!employee.employeeSalons || employee.employeeSalons.length === 0)) ||
        (employee.salon?.name === filterSalon) || 
        (employee.primarySalon?.name === filterSalon) ||
        (employee.employeeSalons && employee.employeeSalons.some(es => es.salon.name === filterSalon));
      
      const matchesPosition = 
        filterPosition === 'all' || 
        employee.position === filterPosition;
      
      return matchesSearch && matchesSalon && matchesPosition;
    });
  }, [employees, searchTerm, filterSalon, filterPosition]);

  const fetchEmployees = async () => {
    try {
      setLoading(true);
      const response = await fetch('/api/employees?includeAllSalons=true');
      if (!response.ok) {
        throw new Error('Не удалось загрузить сотрудников');
      }
      const data = await response.json();
      console.log('Загруженные данные сотрудников:', data);
      setEmployees(data);
    } catch (error) {
      console.error('Ошибка при загрузке врачей:', error);
      toast.error('Не удалось загрузить список врачей');
    } finally {
      setLoading(false);
    }
  };

  const confirmDelete = (employee: Employee) => {
    if (pendingDeleteId === employee.id) {
      // Второе нажатие - выполняем удаление
      handleDelete(employee);
    } else {
      // Первое нажатие - показываем уведомление
      setPendingDeleteId(employee.id);
      
      // Автоматический сброс через 3 секунды
      setTimeout(() => {
        setPendingDeleteId(null);
      }, 3000);
    }
  };

  const handleDelete = async (employee: Employee) => {
    try {
      setDeleteLoading(employee.id);
      setPendingDeleteId(null);
      
      const response = await fetch(`/api/employees/${employee.id}`, {
        method: 'DELETE',
      });
      
      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || 'Не удалось удалить сотрудника');
      }
      
      toast.success('Врач успешно удален');
      fetchEmployees(); // Обновляем список врачей
    } catch (error) {
      console.error('Ошибка при удалении врача:', error);
      toast.error(error instanceof Error ? error.message : 'Не удалось удалить врача');
    } finally {
      setDeleteLoading(null);
    }
  };

  const getInitials = (name: string) => {
    return name
      .split(' ')
      .filter(part => part.length > 0)
      .map(part => part[0].toUpperCase())
      .slice(0, 2)
      .join('');
  };

  const clearFilters = () => {
    setSearchTerm('');
    setFilterSalon('all');
    setFilterPosition('all');
  };

  const hasFilters = searchTerm || filterSalon !== 'all' || filterPosition !== 'all';

  // Скелетон для загрузки
  const renderSkeletons = () => (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
      {[1, 2, 3, 4, 5, 6].map((i) => (
        <Card key={i} className="overflow-hidden">
          <CardHeader className="p-4 pb-2">
            <div className="flex justify-between items-start">
              <div className="flex gap-3 items-center">
                <Skeleton className="h-10 w-10 rounded-full" />
                <div className="space-y-2">
                  <Skeleton className="h-4 w-24" />
                  <Skeleton className="h-3 w-20" />
                </div>
              </div>
              <Skeleton className="h-8 w-24" />
            </div>
          </CardHeader>
          <CardContent className="p-4 space-y-3">
            <Skeleton className="h-4 w-full" />
            <Skeleton className="h-4 w-3/4" />
            <Skeleton className="h-4 w-2/3" />
          </CardContent>
          <CardFooter className="p-4 pt-0">
            <Skeleton className="h-9 w-full" />
          </CardFooter>
        </Card>
      ))}
    </div>
  );

  // Animation variants
  const containerVariants = {
    hidden: { opacity: 0 },
    visible: {
      opacity: 1,
      transition: {
        staggerChildren: 0.1
      }
    }
  };

  const itemVariants = {
    hidden: { opacity: 0, y: 20 },
    visible: { 
      opacity: 1, 
      y: 0,
      transition: {
        duration: 0.4
      }
    }
  };

  const buttonHoverVariants = {
    initial: { scale: 1 },
    hover: { scale: 1.05 },
    tap: { scale: 0.98 }
  };

  // Преобразование сотрудников в формат BentoItem для BentoGrid
  const bentoItems: BentoItem[] = filteredEmployees.map((employee) => ({
    id: employee.id,
    title: employee.name,
    description: employee.position,
    icon: <IconUserCircle className="h-4 w-4 text-primary" />,
    image: employee.image || undefined,
    status: employee.employeeSalons && employee.employeeSalons.length > 0
      ? `${employee.employeeSalons.length} ${employee.employeeSalons.length === 1 ? 'клиника' : employee.employeeSalons.length < 5 ? 'клиники' : 'клиник'}`
      : employee.primarySalon?.name || employee.salon?.name || "Не привязан",
    tags: [
      ...(employee.employeeSalons && employee.employeeSalons.length > 0 
        ? employee.employeeSalons.map(es => es.salon.name) 
        : employee.primarySalon?.name 
          ? [employee.primarySalon.name] 
          : employee.salon?.name 
            ? [employee.salon.name] 
            : []),
    ],
    extraContent: (
      <div className="flex flex-col space-y-3">
        {/* Статистика врача */}
        {(employee.rating !== undefined || employee.reviewCount !== undefined) && (
          <div className="grid grid-cols-2 gap-2 mb-3">
            {employee.rating !== undefined && (
              <div className="flex items-center gap-1.5 p-2 rounded-lg bg-amber-500/10 border border-amber-500/20">
                <IconStar className="h-4 w-4 text-amber-500 fill-amber-500" />
                <div className="flex flex-col">
                  <span className="text-sm font-bold text-amber-600 dark:text-amber-500">{employee.rating.toFixed(1)}</span>
                  <span className="text-[10px] text-muted-foreground">рейтинг</span>
                </div>
              </div>
            )}
            {employee.reviewCount !== undefined && (
              <div className="flex items-center gap-1.5 p-2 rounded-lg bg-primary/10 border border-primary/20">
                <IconUserCircle className="h-4 w-4 text-primary" />
                <div className="flex flex-col">
                  <span className="text-sm font-bold text-primary">{employee.reviewCount}</span>
                  <span className="text-[10px] text-muted-foreground">отзывов</span>
                </div>
              </div>
            )}
          </div>
        )}

        {/* Контактная информация */}
        {(employee.phone || employee.email) && (
          <div className="space-y-2 p-3 bg-muted/30 rounded-md">
            {employee.phone && (
              <a href={`tel:${employee.phone}`} className="flex items-center gap-2 text-sm hover:text-primary transition-colors group">
                <IconPhone className="h-4 w-4 text-primary group-hover:scale-110 transition-transform" />
                <span className="font-medium">{employee.phone}</span>
              </a>
            )}
            {employee.email && (
              <a href={`mailto:${employee.email}`} className="flex items-center gap-2 text-sm hover:text-primary transition-colors group">
                <IconMail className="h-4 w-4 text-primary group-hover:scale-110 transition-transform" />
                <span className="truncate font-medium">{employee.email}</span>
              </a>
            )}
          </div>
        )}

        {/* Действия */}
        <div className="flex flex-col sm:flex-row justify-between items-stretch sm:items-center gap-2 pt-2 border-t border-border/30">
          <motion.div whileHover={{ scale: 1.02 }} whileTap={{ scale: 0.98 }} className="flex-1">
            <Button
              asChild
              variant="outline"
              className="h-9 w-full shadow-sm bg-background hover:bg-primary/5 border-primary/20 hover:border-primary/40 transition-all"
            >
              <Link href={`/admin/employees/${employee.id}/edit`} className="flex items-center justify-center gap-2">
                <IconEdit className="h-4 w-4" />
                <span className="font-medium">Редактировать</span>
              </Link>
            </Button>
          </motion.div>
          <motion.div whileHover={{ scale: 1.05 }} whileTap={{ scale: 0.95 }}>
            <Button 
              variant="ghost"
              onClick={() => confirmDelete(employee)}
              disabled={deleteLoading === employee.id}
              size="icon"
              className={`h-9 w-9 shadow-sm ${pendingDeleteId === employee.id ? "animate-pulse bg-red-500/10 text-red-500 hover:bg-red-500 hover:text-white" : "text-muted-foreground hover:text-red-500 hover:bg-red-500/10"}`}
              title={pendingDeleteId === employee.id ? "Подтвердить удаление" : "Удалить врача"}
            >
              {deleteLoading === employee.id ? (
                <div className="h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent" />
              ) : (
                <IconTrash className="h-4 w-4" />
              )}
            </Button>
          </motion.div>
        </div>
      </div>
    )
  }));

  // Кастомная реализация BentoGrid
  const CustomBentoGrid = () => (
    <div className="w-full">
      {sortableMode ? (
        <SortableBentoGrid 
          items={bentoItems} 
          onReorder={handleReorderEmployees}
        />
      ) : (
        <BentoGrid items={bentoItems} />
      )}
      {sortableMode && (
        <div className="text-center mt-4 text-sm text-muted-foreground bg-muted/30 p-2 rounded-md">
          <p>Режим сортировки активен. Перетаскивайте карточки, чтобы изменить порядок отображения врачей.</p>
        </div>
      )}
    </div>
  );

  return (
    <div className="space-y-6">
      <motion.div 
        initial={{ opacity: 0, y: -20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.3 }}
        className="flex flex-col sm:flex-row sm:justify-between sm:items-center gap-4"
      >
        <div>
          <h2 className="text-3xl md:text-3xl font-bold tracking-tight">Врачи</h2>
          <p className="text-muted-foreground">
            Управление врачами клиники
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <motion.div
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ delay: 0.2, duration: 0.3 }}
            whileHover={{ scale: 1.03 }}
            whileTap={{ scale: 0.97 }}
            className="flex-1 sm:flex-initial"
          >
            <Button asChild className="w-full sm:w-auto">
              <Link href="/admin/employees/new" className="flex items-center justify-center gap-1">
                <IconPlus className="h-4 w-4" />
                <span className="hidden xs:inline">Добавить врача</span>
                <span className="xs:hidden">Добавить</span>
              </Link>
            </Button>
          </motion.div>
          
          {view === 'grid' && (
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ delay: 0.3, duration: 0.3 }}
              whileHover={{ scale: 1.03 }}
              whileTap={{ scale: 0.97 }}
            >
              <TooltipProvider>
                <Tooltip>
                  <TooltipTrigger asChild>
                    <Button 
                      variant={sortableMode ? 'default' : 'outline'}
                      size="icon"
                      onClick={() => setSortableMode(!sortableMode)}
                      className={sortableMode ? 'bg-amber-500 hover:bg-amber-600' : ''}
                      aria-label={sortableMode ? 'Выключить режим сортировки' : 'Включить режим сортировки'}
                    >
                      <IconArrowsSort className="h-4 w-4" />
                    </Button>
                  </TooltipTrigger>
                  <TooltipContent side="bottom">
                    <p>{sortableMode ? 'Выключить сортировку' : 'Изменить порядок врачей'}</p>
                  </TooltipContent>
                </Tooltip>
              </TooltipProvider>
            </motion.div>
          )}
        </div>
      </motion.div>

      {/* Фильтры и поиск */}
      <motion.div 
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.1, duration: 0.3 }}
        className="flex flex-col md:flex-row gap-3"
      >
        <div className="relative flex-grow">
          <IconSearch className="absolute left-3 top-1/2 transform -translate-y-1/2 text-muted-foreground h-4 w-4" />
          <Input
            className="pl-10 max-w-full md:max-w-md"
            placeholder="Поиск по имени, телефону или email"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
          />
        </div>
        <div className="flex flex-wrap gap-2">
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="outline" className="flex gap-1 min-w-0">
                <IconBuildingStore className="h-4 w-4 flex-shrink-0" />
                <span className="hidden sm:inline">Клиника:</span>
                <span className="truncate max-w-[80px] sm:max-w-[100px]">
                  {filterSalon === 'all' ? 'Все' : 
                   filterSalon === 'none' ? 'Без клиники' : filterSalon}
                </span>
                <IconChevronDown className="h-4 w-4 ml-auto flex-shrink-0" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent>
              <DropdownMenuItem onClick={() => setFilterSalon('all')}>
                Все
              </DropdownMenuItem>
              <DropdownMenuItem onClick={() => setFilterSalon('none')}>
                Без клиники
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              {salons.map(salon => (
                <DropdownMenuItem key={salon} onClick={() => setFilterSalon(salon)}>
                  {salon}
                </DropdownMenuItem>
              ))}
            </DropdownMenuContent>
          </DropdownMenu>

          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="outline" className="flex gap-1 min-w-0">
                <IconUserCircle className="h-4 w-4 flex-shrink-0" />
                <span className="hidden sm:inline">Должность:</span>
                <span className="truncate max-w-[80px] sm:max-w-[100px]">
                  {filterPosition === 'all' ? 'Все' : filterPosition}
                </span>
                <IconChevronDown className="h-4 w-4 ml-auto flex-shrink-0" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent>
              <DropdownMenuItem onClick={() => setFilterPosition('all')}>
                Все
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              {positions.map(position => (
                <DropdownMenuItem key={position} onClick={() => setFilterPosition(position)}>
                  {position}
                </DropdownMenuItem>
              ))}
            </DropdownMenuContent>
          </DropdownMenu>

          <div className="flex justify-between gap-2">
            <TooltipProvider>
              <Tooltip>
                <TooltipTrigger asChild>
                  <Button 
                    variant={view === 'grid' ? 'default' : 'outline'} 
                    size="icon" 
                    onClick={() => setView('grid')}
                    aria-label="Вид карточками"
                  >
                    <IconLayoutGrid className="h-4 w-4" />
                  </Button>
                </TooltipTrigger>
                <TooltipContent side="bottom">
                  <p>Вид карточками</p>
                </TooltipContent>
              </Tooltip>
            </TooltipProvider>

            <TooltipProvider>
              <Tooltip>
                <TooltipTrigger asChild>
                  <Button 
                    variant={view === 'table' ? 'default' : 'outline'} 
                    size="icon"
                    onClick={() => setView('table')}
                    aria-label="Табличный вид"
                  >
                    <IconTable className="h-4 w-4" />
                  </Button>
                </TooltipTrigger>
                <TooltipContent side="bottom">
                  <p>Табличный вид</p>
                </TooltipContent>
              </Tooltip>
            </TooltipProvider>
          </div>

          {hasFilters && (
            <Button 
              variant="ghost" 
              size="icon"
              onClick={clearFilters}
              className="flex-shrink-0"
              aria-label="Сбросить фильтры"
              title="Сбросить фильтры"
            >
              <IconX className="h-4 w-4" />
            </Button>
          )}
        </div>
      </motion.div>

      {/* Результаты поиска и статистика */}
      <motion.div 
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ delay: 0.2, duration: 0.3 }}
        className="flex items-center justify-between text-sm text-muted-foreground"
      >
        <div>
          {hasFilters ? (
            <span>Найдено: <strong>{filteredEmployees.length}</strong> из {employees.length}</span>
          ) : (
            <span>Всего врачей: <strong>{employees.length}</strong></span>
          )}
        </div>
      </motion.div>

      {/* Сетка сотрудников */}
      {loading ? (
        renderSkeletons()
      ) : (
        <>
          {filteredEmployees.length > 0 ? (
            view === 'grid' ? (
              <motion.div 
                variants={containerVariants}
                initial="hidden"
                animate="visible"
              >
                <CustomBentoGrid />
              </motion.div>
            ) : (
              // Табличный вид
              <div className="rounded-md border overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full caption-bottom text-base">
                    <thead className="bg-muted/50">
                      <tr>
                        <th className="h-12 px-4 text-left align-middle font-medium">Имя</th>
                        <th className="h-12 px-4 text-left align-middle font-medium">Должность</th>
                        <th className="h-12 px-4 text-left align-middle font-medium">Телефон</th>
                        <th className="h-12 px-4 text-left align-middle font-medium">Email</th>
                        <th className="h-12 px-4 text-left align-middle font-medium">Клиники</th>
                        <th className="h-12 px-4 text-right align-middle font-medium">Действия</th>
                      </tr>
                    </thead>
                    <tbody>
                      {filteredEmployees.map((employee, index) => (
                        <tr 
                          key={employee.id} 
                          className={`border-b hover:bg-muted/50 transition-colors ${index % 2 === 0 ? 'bg-background' : 'bg-muted/20'}`}
                        >
                          <td className="p-4 align-middle">
                            <div className="flex items-center gap-3">
                              <Avatar className="h-10 w-10 border">
                                {employee.image ? (
                                  <AvatarImage src={employee.image} alt={employee.name} />
                                ) : (
                                  <AvatarFallback>{getInitials(employee.name)}</AvatarFallback>
                                )}
                              </Avatar>
                              <span className="font-medium">{employee.name}</span>
                            </div>
                          </td>
                          <td className="p-4 align-middle">
                            <span className="text-sm text-muted-foreground">{employee.position}</span>
                          </td>
                          <td className="p-4 align-middle">
                            {employee.phone ? (
                              <a href={`tel:${employee.phone}`} className="text-sm hover:underline hover:text-primary transition-colors">
                                {employee.phone}
                              </a>
                            ) : "—"}
                          </td>
                          <td className="p-4 align-middle">
                            {employee.email ? (
                              <a href={`mailto:${employee.email}`} className="text-sm hover:underline hover:text-primary transition-colors truncate block max-w-[200px]">
                                {employee.email}
                              </a>
                            ) : "—"}
                          </td>
                          <td className="p-4 align-middle">
                            {employee.employeeSalons && employee.employeeSalons.length > 0 ? (
                              <div className="flex flex-wrap gap-1">
                                {employee.employeeSalons.map(es => (
                                  <Badge key={es.salon.id} variant="outline" className="mr-1 mb-1">
                                    {es.salon.name}
                                  </Badge>
                                ))}
                              </div>
                            ) : employee.primarySalon ? (
                              <Badge variant="outline">{employee.primarySalon.name}</Badge>
                            ) : employee.salon?.name ? (
                              <Badge variant="outline">{employee.salon.name}</Badge>
                            ) : "—"
                            }
                          </td>
                          <td className="p-4 align-middle text-right">
                            <div className="flex items-center justify-end space-x-2">
                              <DropdownMenu>
                                <DropdownMenuTrigger asChild>
                                  <Button variant="secondary" size="sm" className="h-9 w-9 p-0">
                                    <IconEdit className="h-4 w-4" />
                                  </Button>
                                </DropdownMenuTrigger>
                                <DropdownMenuContent>
                                  <DropdownMenuItem asChild>
                                    <Link href={`/admin/employees/${employee.id}/edit`} className="flex items-center gap-2 cursor-pointer">
                                      <IconEdit className="h-4 w-4" />
                                      <span>Редактировать</span>
                                    </Link>
                                  </DropdownMenuItem>
                                  <DropdownMenuItem asChild>
                                    <Link href={`/admin/employees/${employee.id}/edit?tab=schedule`} className="flex items-center gap-2 cursor-pointer">
                                      <IconCalendar className="h-4 w-4" />
                                      <span>Исключения</span>
                                    </Link>
                                  </DropdownMenuItem>
                                </DropdownMenuContent>
                              </DropdownMenu>
                              <Button 
                                variant={pendingDeleteId === employee.id ? "destructive" : "outline"} 
                                size="sm"
                                onClick={() => confirmDelete(employee)}
                                disabled={deleteLoading === employee.id}
                                className={`h-9 w-9 p-0 ${pendingDeleteId === employee.id ? "animate-pulse border-red-500 bg-red-500/10 text-red-500 hover:bg-red-500 hover:text-white" : "text-red-500/70 hover:text-red-500 hover:border-red-500/30"}`}
                              >
                                {deleteLoading === employee.id ? (
                                  <div className="h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent" />
                                ) : (
                                  <IconTrash className="h-4 w-4" />
                                )}
                              </Button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )
          ) : (
            <div className="text-center p-8 border rounded-lg">
              <div className="flex flex-col items-center justify-center gap-2">
                <IconUserCircle className="h-12 w-12 text-muted-foreground opacity-20" />
                <h3 className="font-semibold text-lg">Врачи не найдены</h3>
                <p className="text-muted-foreground max-w-md">
                  {hasFilters ? 
                    "Попробуйте изменить параметры фильтрации или поискать по другому запросу" : 
                    "Пока нет добавленных врачей. Нажмите 'Добавить врача', чтобы создать нового."}
                </p>
                {hasFilters && (
                  <Button 
                    variant="outline"
                    onClick={clearFilters}
                    className="mt-2"
                  >
                    Сбросить фильтры
                  </Button>
                )}
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
} 