"use client";

import Link from "next/link";
import { useState, useEffect, useMemo } from "react";
import { Button } from "@/components/ui/button";
import { IconPlus, IconEdit, IconTrash, IconSearch, IconFilter, IconCoin, IconClock, IconCategory, IconBrush, IconPhoto, IconList, IconArrowsSort } from "@tabler/icons-react";
import { toast } from "sonner";
import { useRouter, useSearchParams } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";


import { Input } from "@/components/ui/input";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import Image from "next/image";
import { Skeleton } from "@/components/ui/skeleton";
import { IconDisplay } from "@/components/admin/icon-selector";
import { BentoGrid, BentoItem } from "@/components/ui/bento-grid";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { SortableItem } from "@/components/ui/sortable-cards";
import { SortableBentoGrid } from "@/components/ui/sortable-bento-grid";

interface Salon {
  id: string;
  name: string;
  address?: string;
}

interface SalonService {
  id: string;
  salonId: string;
  price: number;
  duration: number;
  isActive: boolean;
  salon: Salon;
}

interface Service {
  id: string;
  name: string;
  category: { id: string; name: string; iconName?: string } | null;
  duration: number;
  price: number;
  salon: Salon;
  salonServices: SalonService[];
  image?: string;
  order?: number;
}



export default function ServicesPage() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [services, setServices] = useState<Service[]>([]);
  const [loading, setLoading] = useState(true);
  const [deleteLoading, setDeleteLoading] = useState<string | null>(null);
  const [pendingDeleteId, setPendingDeleteId] = useState<string | null>(null);
  const [searchTerm, setSearchTerm] = useState("");
  const [selectedCategory, setSelectedCategory] = useState<string>("all");
  const [viewMode, setViewMode] = useState<"list" | "grid">("grid");
  const [sortMode, setSortMode] = useState<boolean>(false);
  
  // Получаем параметр refresh из URL
  const shouldRefresh = searchParams?.get('refresh') === 'true';
  
  // Получаем уникальные категории из услуг
  const categories = useMemo(() => {
    // Создаем список категорий, учитывая возможные структуры данных
    const categoryNames: string[] = [];
    
    // Проверяем, что services является массивом перед вызовом forEach
    if (Array.isArray(services)) {
      services.forEach(service => {
        if (service.category && service.category.name) {
          categoryNames.push(service.category.name);
        }
      });
    }
    
    // Добавляем "Без категории" для услуг без категории
    const uniqueCategories = ["Без категории", ...new Set(categoryNames)];
    return ["all", ...uniqueCategories];
  }, [services]);

  useEffect(() => {
    // Если есть параметр refresh, удаляем его из URL после загрузки данных
    if (shouldRefresh) {
      fetchServices(true);
      // Очищаем параметр refresh из URL без перезагрузки страницы
      router.replace('/admin/services', { scroll: false });
    } else {
      fetchServices();
    }
  }, [shouldRefresh, router]);

  const fetchServices = async (forceRefresh = false) => {
    try {
      setLoading(true);
      const url = forceRefresh 
        ? '/api/services?includeSalonServices=true&refresh=true' 
        : '/api/services?includeSalonServices=true';
      
      const response = await fetch(url);
      if (!response.ok) {
        throw new Error('Не удалось загрузить услуги');
      }
      const responseData = await response.json();
      console.log("Ответ API:", responseData);
      
      // Извлекаем массив услуг из ответа
      const services = Array.isArray(responseData) 
        ? responseData 
        : (responseData.data || []);
      
      console.log("Обработанные данные услуг:", services);
      
      // Загружаем порядок услуг из localStorage
      try {
        const savedOrder = localStorage.getItem('admin-services-order');
        if (savedOrder && Array.isArray(services)) {
          const orderMap = JSON.parse(savedOrder);
          
          // Применяем сохраненный порядок к услугам
          const servicesWithOrder = services.map((service: Service) => ({
            ...service,
            order: orderMap[service.id] !== undefined ? orderMap[service.id] : 9999
          }));
          
          // Сортируем услуги по порядку
          servicesWithOrder.sort((a: Service, b: Service) => (a.order ?? 9999) - (b.order ?? 9999));
          setServices(servicesWithOrder);
        } else {
          setServices(services);
        }
      } catch (error) {
        console.error('Ошибка при загрузке порядка услуг:', error);
        setServices(services);
      }
    } catch (error) {
      console.error('Ошибка при загрузке услуг:', error);
      toast.error('Не удалось загрузить услуги');
    } finally {
      setLoading(false);
    }
  };

  // Сохранение порядка услуг в localStorage
  const handleReorderServices = (items: BentoItem[]) => {
    try {
      // Получаем идентификаторы услуг в новом порядке
      const newOrderIds = items.map((item) => item.id || '').filter(id => id !== '');
      
      // Сохраняем новый порядок в localStorage в виде объекта {id: order}
      const orderMap = newOrderIds.reduce((acc, id, index) => {
        acc[id] = index;
        return acc;
      }, {} as Record<string, number>);
      
      localStorage.setItem('admin-services-order', JSON.stringify(orderMap));
      
      // Обновляем порядок услуг в состоянии
      if (!Array.isArray(services)) {
        toast.error("Ошибка: услуги не являются массивом");
        return;
      }
      
      const newOrderedServices = [...services];
      newOrderedServices.sort((a, b) => {
        const indexA = newOrderIds.indexOf(a.id);
        const indexB = newOrderIds.indexOf(b.id);
        
        if (indexA === -1) return 1;
        if (indexB === -1) return -1;
        
        return indexA - indexB;
      });
      
      setServices(newOrderedServices);
      toast.success("Порядок услуг сохранен");
    } catch (error) {
      console.error("Error saving services order to localStorage:", error);
      toast.error("Не удалось сохранить порядок услуг");
    }
  };

  const confirmDelete = (service: Service) => {
    if (pendingDeleteId === service.id) {
      // Второе нажатие - выполняем удаление
      handleDelete(service);
    } else {
      // Первое нажатие - показываем уведомление
      setPendingDeleteId(service.id);
      
      // Автоматический сброс через 3 секунды
      setTimeout(() => {
        setPendingDeleteId(null);
      }, 3000);
    }
  };

  const handleDelete = async (service: Service) => {
    try {
      setDeleteLoading(service.id);
      setPendingDeleteId(null);
      
      const response = await fetch(`/api/services/${service.id}`, {
        method: 'DELETE',
      });
      
      if (!response.ok) {
        const errorData = await response.json();
        // Проверяем конкретный текст ошибки
        if (errorData.error && errorData.error.includes("upcoming appointments")) {
          throw new Error("Невозможно удалить услугу, на которую есть предстоящие записи");
        }
        throw new Error(errorData.error || 'Не удалось удалить услугу');
      }
      
      toast.success('Услуга успешно удалена');
      fetchServices(); // Обновляем список услуг
    } catch (error) {
      console.error('Ошибка при удалении услуги:', error);
      toast.error(error instanceof Error ? error.message : 'Не удалось удалить услугу', {
        description: error instanceof Error && error.message.includes("предстоящие записи") 
          ? "Сначала отмените все предстоящие записи на эту услугу" 
          : undefined,
        duration: 5000
      });
    } finally {
      setDeleteLoading(null);
    }
  };

  // Фильтрация услуг по поиску и категории
  const filteredServices = useMemo(() => {
    // Проверяем, что services является массивом
    if (!Array.isArray(services)) {
      return [];
    }
    
    return services.filter(service => {
      // Фильтр по поиску
      const matchesSearch = service.name.toLowerCase().includes(searchTerm.toLowerCase());
      
      // Фильтр по категории
      const matchesCategory = 
        selectedCategory === "all" || 
        (selectedCategory === "Без категории" && !service.category) ||
        (service.category && service.category.name === selectedCategory);
      
      return matchesSearch && matchesCategory;
    });
  }, [services, searchTerm, selectedCategory]);
  
  // Отладочная информация
  console.log("Текущее состояние: loading =", loading, "services.length =", Array.isArray(services) ? services.length : 'не массив', "filteredServices.length =", filteredServices.length);

  // Форматирование цены
  const formatCurrency = (price: number) => {
    return new Intl.NumberFormat('ru-RU', {
      style: 'currency',
      currency: 'RUB',
      maximumFractionDigits: 0,
    }).format(price);
  };

  // Преобразование услуг в формат для SortableCards
  const serviceItems: SortableItem[] = useMemo(() => {
    // Проверяем, что filteredServices - это массив
    if (!Array.isArray(filteredServices)) {
      return [];
    }
    
    return filteredServices.map(service => ({
      id: service.id,
      content: (
        <Card className="overflow-hidden h-full">
          <div className="relative">
            {service.image ? (
              <div className="h-48 overflow-hidden">
                <Image 
                  src={service.image} 
                  alt={service.name} 
                  width={400} 
                  height={300} 
                  className="w-full h-full object-cover transition-transform duration-300 hover:scale-105"
                />
              </div>
            ) : (
              <div className="h-48 bg-muted flex items-center justify-center">
                <IconPhoto className="h-12 w-12 text-muted-foreground/30" />
              </div>
            )}
            
            {service.category && (
              <Badge 
                className="absolute top-2 right-2 bg-background/80 backdrop-blur-sm"
                variant="outline"
              >
                {service.category.iconName && (
                  <IconDisplay name={service.category.iconName} className="mr-1 h-3.5 w-3.5" />
                )}
                {service.category.name}
              </Badge>
            )}
          </div>
          
          <CardContent className="p-4">
            <h3 className="font-medium text-lg mb-2 line-clamp-2">{service.name}</h3>
            
            <div className="flex items-center justify-between mt-2 gap-2">
              <TooltipProvider>
                <Tooltip>
                  <TooltipTrigger asChild>
                    <div className="flex items-center">
                      <IconCoin className="h-4 w-4 text-amber-500 mr-1" />
                      <span className="font-medium">{formatCurrency(service.price)}</span>
                    </div>
                  </TooltipTrigger>
                  <TooltipContent>
                    <p>Цена услуги</p>
                  </TooltipContent>
                </Tooltip>
              </TooltipProvider>
              
              <TooltipProvider>
                <Tooltip>
                  <TooltipTrigger asChild>
                    <div className="flex items-center">
                      <IconClock className="h-4 w-4 text-blue-500 mr-1" />
                      <span>{service.duration} мин.</span>
                    </div>
                  </TooltipTrigger>
                  <TooltipContent>
                    <p>Время услуги</p>
                  </TooltipContent>
                </Tooltip>
              </TooltipProvider>
            </div>
          </CardContent>
          
          {/* Action buttons */}
          {!sortMode && (
            <div className="grid grid-cols-2 gap-4 p-4 pt-1 mt-2 border-t border-border/10">
              <motion.div whileHover={{ scale: 1.05 }} whileTap={{ scale: 0.95 }} className="w-full">
                <Button 
                  variant="secondary" 
                  asChild
                  className="h-11 shadow-sm w-full text-sm"
                  title="Изменить"
                >
                  <Link href={`/admin/services/${service.id}/edit`} className="flex items-center justify-center gap-2 w-full">
                    <IconEdit className="h-4 w-4" />
                    <span>Изменить</span>
                  </Link>
                </Button>
              </motion.div>
              <motion.div whileHover={{ scale: 1.05 }} whileTap={{ scale: 0.95 }} className="w-full">
                <Button 
                  variant={pendingDeleteId === service.id ? "destructive" : "outline"} 
                  onClick={() => confirmDelete(service)}
                  disabled={deleteLoading === service.id}
                  className={`h-11 shadow-sm w-full text-sm ${pendingDeleteId === service.id ? "animate-pulse border-red-500 bg-red-500/10 text-red-500 hover:bg-red-500 hover:text-white" : "text-red-500/70 hover:text-red-500 hover:border-red-500/30"}`}
                  title={pendingDeleteId === service.id ? "Подтвердить" : "Удалить"}
                >
                  {deleteLoading === service.id ? (
                    <div className="h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent" />
                  ) : (
                    <>
                      <IconTrash className="h-4 w-4" />
                      <span>{pendingDeleteId === service.id ? "Подтвердить" : "Удалить"}</span>
                    </>
                  )}
                </Button>
              </motion.div>
            </div>
          )}
        </Card>
      )
    }));
  }, [filteredServices, pendingDeleteId, deleteLoading, sortMode]);

  // Преобразование услуг в формат BentoItem для BentoGrid
  const serviceBentoItems: BentoItem[] = useMemo(() => {
    // Проверяем, что filteredServices - это массив
    if (!Array.isArray(filteredServices)) {
      return [];
    }
    
    return filteredServices.map(service => {
      // Получаем список салонов для услуги
      const salons = service.salonServices?.map(ss => ss.salon) || [];
      const salonsCount = salons.length;
      
      // Логируем для отладки
      console.log(`Услуга ${service.name} (${service.id}):`);
      console.log(`- salonServices:`, service.salonServices);
      console.log(`- salons:`, salons);
      
      return {
        id: service.id,
        title: service.name,
        description: service.category?.name || "Без категории",
        icon: service.category?.iconName ? 
          <IconDisplay name={service.category.iconName} className="h-4 w-4 text-primary" /> : 
          <IconBrush className="h-4 w-4 text-primary" />,
        status: formatCurrency(service.price),
        meta: `${service.duration} мин.`,
        tags: salonsCount > 0 ? 
          [`${salonsCount} ${salonsCount === 1 ? 'салон' : salonsCount < 5 ? 'салона' : 'салонов'}`] : 
          ["Без салонов"],
        image: service.image || undefined,
        extraContent: (
          <div>
            {/* Отображаем список салонов, если они есть */}
            {salonsCount > 0 && (
              <div className="border-t border-border/30 pt-3 pb-2 px-4 bg-muted/10">
                <h4 className="text-sm font-medium mb-2 text-muted-foreground">Доступно в салонах:</h4>
                <div className="space-y-2">
                  {salons.map(salon => (
                    <div key={salon.id} className="flex items-center justify-between text-sm">
                      <span>{salon.name}</span>
                      {service.salonServices?.find(ss => ss.salonId === salon.id)?.price && (
                        <Badge variant="outline" className="bg-primary/5">
                          {formatCurrency(service.salonServices?.find(ss => ss.salonId === salon.id)?.price || service.price)}
                        </Badge>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}
            
            {/* Кнопки действий */}
            <div className="grid grid-cols-2 gap-4 border-t border-border/30 p-4 pt-4 bg-muted/20 dark:bg-card/40">
              <motion.div whileHover={{ scale: 1.02 }} whileTap={{ scale: 0.98 }} className="w-full">
                <Button 
                  variant="secondary" 
                  asChild
                  className="w-full h-12 shadow-sm px-4 text-base"
                  title="Изменить"
                >
                  <Link href={`/admin/services/${service.id}/edit`} className="flex items-center justify-center gap-2">
                    <IconEdit className="h-5 w-5" />
                    <span>Изменить</span>
                  </Link>
                </Button>
              </motion.div>
              <motion.div whileHover={{ scale: 1.02 }} whileTap={{ scale: 0.98 }} className="w-full">
                <Button 
                  variant={pendingDeleteId === service.id ? "destructive" : "outline"}
                  onClick={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    confirmDelete(service);
                  }}
                  disabled={deleteLoading === service.id}
                  className={`w-full h-12 shadow-sm px-4 flex items-center justify-center gap-2 text-base ${pendingDeleteId === service.id ? "animate-pulse border-red-500 bg-red-500/10 text-red-500 hover:bg-red-500 hover:text-white" : "text-red-500/70 hover:text-red-500 hover:border-red-500/30"}`}
                  title={pendingDeleteId === service.id ? "Подтвердить" : "Удалить"}
                >
                  {deleteLoading === service.id ? (
                    <div className="h-5 w-5 animate-spin rounded-full border-2 border-current border-t-transparent" />
                  ) : (
                    <>
                      <IconTrash className="h-5 w-5" />
                      <span>{pendingDeleteId === service.id ? "Подтвердить" : "Удалить"}</span>
                    </>
                  )}
                </Button>
              </motion.div>
            </div>
          </div>
        ),
      };
    });
  }, [filteredServices, pendingDeleteId, deleteLoading, confirmDelete, formatCurrency]);

  // Проверка на наличие фильтров
  const hasFilters = searchTerm !== "" || selectedCategory !== "all";

  // Animation variants
  const containerVariants = {
    hidden: { opacity: 0 },
    show: {
      opacity: 1,
      transition: {
        staggerChildren: 0.05
      }
    }
  };

  const itemVariants = {
    hidden: { opacity: 0, y: 20 },
    show: { opacity: 1, y: 0 }
  };

  // Переключение режима сортировки
  const toggleSortMode = () => {
    setSortMode(!sortMode);
    if (sortMode) {
      toast.success("Режим сортировки выключен");
    } else {
      toast.info("Режим сортировки включен. Перетащите карточки для изменения порядка.");
    }
  };

  return (
    <div className="container px-2 sm:px-4 py-4 sm:py-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between mb-4 sm:mb-6 gap-4">
        <h1 className="text-3xl font-bold">Услуги</h1>
        
        <div className="flex flex-col sm:flex-row gap-2">
          <Button asChild>
            <Link href="/admin/services/new" className="flex items-center gap-2">
              <IconPlus className="h-4 w-4" />
              <span>Добавить услугу</span>
            </Link>
          </Button>
          
          <Button asChild variant="outline">
            <Link href="/admin/service-categories" className="flex items-center gap-2">
              <IconCategory className="h-4 w-4" />
              <span>Управление категориями</span>
            </Link>
          </Button>
          
          <Button 
            variant={sortMode ? "secondary" : "outline"} 
            onClick={toggleSortMode}
            className={`flex items-center gap-2 ${sortMode ? "bg-primary/10 text-primary" : ""}`}
          >
            <IconArrowsSort className="h-4 w-4" />
          </Button>
        </div>
      </div>
      
      <div className="flex flex-col gap-4 mb-6">
        <div className="flex flex-col sm:flex-row gap-2">
          <div className="relative flex-1">
            <IconSearch className="absolute left-3 top-1/2 transform -translate-y-1/2 text-muted-foreground h-4 w-4" />
            <Input
              placeholder="Поиск услуг..."
              className="pl-9"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
            />
          </div>
          
          <div className="flex gap-2">
            <Select 
              value={selectedCategory} 
              onValueChange={setSelectedCategory}
            >
              <SelectTrigger className="w-full sm:w-[180px] flex gap-2">
                <IconFilter className="h-4 w-4" />
                <SelectValue placeholder="Категория" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Все категории</SelectItem>
                {categories.slice(1).map((category) => (
                  <SelectItem key={category} value={category}>
                    {category}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            
            <div className="flex bg-muted rounded-md p-1">
              <Button 
                variant="ghost" 
                size="icon" 
                className={`h-8 w-8 ${viewMode === 'grid' ? 'bg-background shadow-sm' : ''}`}
                onClick={() => setViewMode('grid')}
              >
                <IconCategory className="h-4 w-4" />
              </Button>
              <Button 
                variant="ghost" 
                size="icon" 
                className={`h-8 w-8 ${viewMode === 'list' ? 'bg-background shadow-sm' : ''}`}
                onClick={() => setViewMode('list')}
              >
                <IconList className="h-4 w-4" />
              </Button>
            </div>
          </div>
        </div>
        
        {hasFilters && (
          <div className="flex items-center gap-2 text-sm text-muted-foreground">
            <span>Найдено: {filteredServices.length}</span>
            <Button 
              variant="link" 
              className="p-0 h-auto text-sm" 
              onClick={() => {
                setSearchTerm("");
                setSelectedCategory("all");
              }}
            >
              Сбросить фильтры
            </Button>
          </div>
        )}
      </div>
      
      {/* Режим сортировки - подсказка */}
      <AnimatePresence>
        {sortMode && (
          <motion.div 
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            className="bg-muted/60 border border-border rounded-lg p-3 flex items-center mb-6"
          >
            <div className="mr-3 p-2 bg-primary/10 rounded-full">
              <IconArrowsSort className="h-5 w-5 text-primary" />
            </div>
            <div>
              <h3 className="font-medium">Режим сортировки активен</h3>
              <p className="text-sm text-muted-foreground">
                Перетаскивайте карточки, чтобы изменить порядок услуг. Порядок автоматически сохраняется.
              </p>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
      
      {/* Отображение услуг */}
      <div className="mb-6">
        {loading ? (
          viewMode === 'grid' ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-2 xl:grid-cols-3 gap-6">
              {[1, 2, 3, 4, 5, 6].map((i) => (
                <Card key={i} className="overflow-hidden">
                  <div className="h-48 bg-muted animate-pulse" />
                  <CardContent className="p-4">
                    <Skeleton className="h-6 w-3/4 mb-2" />
                    <Skeleton className="h-4 w-1/2 mb-4" />
                    <div className="flex justify-between">
                      <Skeleton className="h-4 w-20" />
                      <Skeleton className="h-4 w-16" />
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          ) : (
            <div className="space-y-2">
              {[1, 2, 3, 4, 5, 6].map((i) => (
                <Card key={i} className="overflow-hidden">
                  <div className="flex p-4 gap-4">
                    <Skeleton className="h-16 w-16 rounded-md flex-shrink-0" />
                    <div className="flex-1">
                      <Skeleton className="h-6 w-3/4 mb-2" />
                      <Skeleton className="h-4 w-1/2" />
                    </div>
                    <div className="flex items-center gap-2">
                      <Skeleton className="h-9 w-24" />
                      <Skeleton className="h-9 w-24" />
                    </div>
                  </div>
                </Card>
              ))}
            </div>
          )
        ) : filteredServices.length > 0 ? (
          viewMode === 'grid' ? (
            sortMode ? (
              <SortableBentoGrid
                items={serviceBentoItems}
                onReorder={(items) => handleReorderServices(items)}
              />
            ) : (
              <BentoGrid items={serviceBentoItems} />
            )
          ) : (
            <motion.div 
              className="space-y-2"
              variants={containerVariants}
              initial="hidden"
              animate="show"
            >
              {/* Список услуг остается без изменений */}
            </motion.div>
          )
        ) : (
          <motion.div
            variants={itemVariants}
            initial="hidden"
            animate="visible"
            exit="exit"
            className="text-center py-10 sm:py-20 border rounded-md"
          >
            <div className="flex flex-col items-center justify-center gap-2">
              <motion.div
                initial={{ scale: 0.8, opacity: 0 }}
                animate={{ scale: 1, opacity: 0.2 }}
                transition={{ duration: 0.5 }}
              >
                <IconCategory className="h-8 w-8 sm:h-12 sm:w-12 text-muted-foreground" />
              </motion.div>
              <h3 className="font-semibold text-base sm:text-lg">Ничего не найдено</h3>
              <p className="text-muted-foreground text-sm max-w-md px-4">
                {hasFilters 
                  ? "Попробуйте изменить параметры поиска или категорию"
                  : "Пока нет добавленных услуг. Нажмите 'Добавить услугу' для создания новой."}
              </p>
              {hasFilters && (
                <motion.div
                  initial={{ y: 10, opacity: 0 }}
                  animate={{ y: 0, opacity: 1 }}
                  transition={{ delay: 0.2 }}
                >
                  <Button 
                    variant="outline"
                    onClick={() => {
                      setSearchTerm("");
                      setSelectedCategory("all");
                    }}
                    className="mt-2 text-xs sm:text-sm h-7 sm:h-9"
                  >
                    Сбросить фильтры
                  </Button>
                </motion.div>
              )}
            </div>
          </motion.div>
        )}
      </div>
    </div>
  );
} 