"use client";

import Image from "next/image";
import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
import { useSiteSettings } from "@/components/site-settings-provider";
import { getTenantConfig } from "@/lib/tenant-config";
import { getIndustryConfig } from "@/lib/industry-config";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardFooter,
  CardHeader,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  IconEdit,
  IconTrash,
  IconPlus,
  IconSearch,
  IconList,
  IconMapPin,
  IconPhone,
  IconMail,
  IconX,
  IconBuildingSkyscraper,
  IconSpace,
  IconArrowsSort
} from "@tabler/icons-react";
import { toast } from "sonner";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { BentoGrid, BentoItem } from "@/components/ui/bento-grid";
import { SortableBentoGrid } from "@/components/ui/sortable-bento-grid";
import { useSortableItems } from "@/hooks/use-sortable-items";
import ErrorBoundary from "@/components/error-boundary";
import { useFetch } from "@/hooks/use-fetch";

// Animation variants
const containerVariants = {
  hidden: { opacity: 0 },
  visible: {
    opacity: 1,
    transition: {
      staggerChildren: 0.05
    }
  }
};

const itemVariants = {
  hidden: { opacity: 0, y: 20 },
  visible: { 
    opacity: 1, 
    y: 0,
    transition: { duration: 0.4 }
  }
};

const tableRowVariants = {
  hidden: { opacity: 0, x: -10 },
  visible: (i: number) => ({ 
    opacity: 1, 
    x: 0,
    transition: { 
      delay: i * 0.05,
      duration: 0.3
    }
  })
};

// Определяем интерфейс для salon
interface Salon {
  id: string;
  name: string;
  address: string;
  phone: string;
  email: string | null;
  image: string | null;
  description: string | null;
}

export default function SalonsPage() {
  const router = useRouter();
  const { settings } = useSiteSettings();
  
  // Получаем industry напрямую из env или settings (без useState для избежания мерцания)
  const industry = process.env.NEXT_PUBLIC_COMPANY_INDUSTRY || settings.industry || 'BEAUTY';
  
  const industryConfig = getIndustryConfig(industry);
  const { terminology } = industryConfig;
  const [searchTerm, setSearchTerm] = useState("");
  const [view, setView] = useState<'grid' | 'table'>('grid');
  const [salonToDelete, setSalonToDelete] = useState<Salon | null>(null);
  const [openDialog, setOpenDialog] = useState(false);
  const [pendingDeleteId, setPendingDeleteId] = useState<string | null>(null);
  const [deleteLoading, setDeleteLoading] = useState<string | null>(null);

  // Используем хук для загрузки данных
  const { data: salonsData, isLoading: loading, error, fetchData } = useFetch<Salon[]>();

  // Используем хук для управления сортируемыми элементами
  const { 
    items: salons,
    sortableMode,
    setSortableMode,
    handleReorder
  } = useSortableItems<Salon>(
    'admin-salons-order', 
    salonsData || []
  );

  // Преобразование данных API в формат Salon
  useEffect(() => {
    if (salonsData) {
      console.log('Received salon data:', salonsData);
      
      // Проверяем формат данных и адаптируем их
      const processedData = Array.isArray(salonsData) ? salonsData.map(salon => {
        // Проверяем, соответствуют ли данные ожидаемому формату
        if (!salon.id) return null;
        
        return {
          id: salon.id,
          name: salon.name || 'Без названия',
          address: salon.address || '',
          phone: salon.phone || '',
          email: salon.email || null,
          image: salon.image || null,
          description: salon.description || null
        };
      }).filter(Boolean) : [];
      
      console.log('Processed salon data:', processedData);
    }
  }, [salonsData]);

  // Загрузка данных
  useEffect(() => {
    // Используем публичный API для загрузки данных, так как он не требует авторизации
    fetchData('/api/salons/public')
      .then(data => {
        if (data) {
          console.log('Successfully loaded salons data');
        }
      })
      .catch(err => {
        console.error('Failed to load salons:', err);
        toast.error(`Не удалось загрузить данные ${terminology.locations}`);
      });
  }, [fetchData]);

  // Обработчик изменения порядка элементов
  const handleReorderSalons = (items: BentoItem[]) => {
    try {
      // Преобразуем BentoItem[] в массив идентификаторов Salon[]
      const salonIds = items.map(item => item.id as string);
      const reorderedSalons = salonIds.map(id => 
        salons.find(salon => salon.id === id)
      ).filter((salon): salon is Salon => salon !== undefined);

      const success = handleReorder(reorderedSalons);
      if (success) {
        toast.success(`Порядок ${terminology.locations} сохранен`);
      }
    } catch (error) {
      console.error("Error saving salon order:", error);
      toast.error(`Не удалось сохранить порядок ${terminology.locations}`);
    }
  };

  // Фильтрация салонов
  const filteredSalons = salons.filter(salon => 
    salon.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
    salon.address.toLowerCase().includes(searchTerm.toLowerCase()) ||
    salon.phone.includes(searchTerm) ||
    (salon.email && salon.email.toLowerCase().includes(searchTerm.toLowerCase()))
  );

  // Подтверждение удаления с двойным кликом
  const confirmDelete = (salon: Salon) => {
    if (pendingDeleteId === salon.id) {
      // Второе нажатие - выполняем удаление
      handleDelete(salon);
    } else {
      // Первое нажатие - помечаем салон для удаления
      setPendingDeleteId(salon.id);
      // Сбрасываем через 3 секунды, если не было второго нажатия
      setTimeout(() => {
        setPendingDeleteId(null);
      }, 3000);
    }
  };

  // Удаление салона
  const handleDelete = async (salon: Salon) => {
    try {
      setDeleteLoading(salon.id);
      const response = await fetch(`/api/salons/${salon.id}`, {
        method: 'DELETE',
      });
      
      if (!response.ok) {
        throw new Error(`Не удалось удалить ${terminology.location}`);
      }
      
      // Удаляем из списка
      fetchData('/api/salons');
      
      toast.success(`${terminology.location.charAt(0).toUpperCase() + terminology.location.slice(1)} "${salon.name}" удален`);
      setPendingDeleteId(null);
      setOpenDialog(false);
    } catch (error) {
      console.error(`Ошибка при удалении ${terminology.location}:`, error);
      toast.error(`Не удалось удалить ${terminology.location}`);
    } finally {
      setDeleteLoading(null);
    }
  };

  // Создаем BentoItems из салонов для отображения в grid
  const salonsAsBentoItems: BentoItem[] = filteredSalons.map(salon => ({
    id: salon.id,
    title: salon.name,
    description: salon.description || 'Нет описания',
    image: salon.image && salon.image.trim() !== '' ? salon.image : '/images/salon-placeholder.jpg',
    icon: <IconBuildingSkyscraper size={20} className="text-primary" />,
    tags: [salon.address],
    meta: salon.phone,
    extraContent: (
      <div className="flex items-center justify-end gap-2 mt-2">
        <TooltipProvider>
          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                variant="ghost"
                size="icon"
                onClick={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  router.push(`/admin/salons/${salon.id}/edit`);
                }}
              >
                <IconEdit size={18} className="text-muted-foreground" />
              </Button>
            </TooltipTrigger>
            <TooltipContent>
              <p>Редактировать</p>
            </TooltipContent>
          </Tooltip>
        </TooltipProvider>

        <TooltipProvider>
          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                variant="ghost"
                size="icon"
                onClick={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  confirmDelete(salon);
                }}
                disabled={deleteLoading === salon.id}
                className={pendingDeleteId === salon.id ? "bg-red-100 dark:bg-red-900/20" : ""}
              >
                {deleteLoading === salon.id ? (
                  <Skeleton className="h-4 w-4 rounded-full" />
                ) : (
                  <IconTrash 
                    size={18} 
                    className={pendingDeleteId === salon.id 
                      ? "text-red-500 dark:text-red-400" 
                      : "text-muted-foreground"
                    } 
                  />
                )}
              </Button>
            </TooltipTrigger>
            <TooltipContent>
              <p>{pendingDeleteId === salon.id ? "Нажмите еще раз для удаления" : "Удалить"}</p>
            </TooltipContent>
          </Tooltip>
        </TooltipProvider>
      </div>
    ),
    href: `/admin/salons/${salon.id}`
  }));

  // Отображение скелетонов при загрузке
  const renderSkeletons = () => (
    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
      {Array.from({ length: 6 }).map((_, i) => (
        <Card key={i} className="overflow-hidden">
          <CardHeader className="p-0">
            <Skeleton className="h-40 w-full rounded-none" />
          </CardHeader>
          <CardContent className="p-5">
            <Skeleton className="h-6 w-3/4 mb-2" />
            <Skeleton className="h-4 w-full mb-1" />
            <Skeleton className="h-4 w-2/3" />
          </CardContent>
          <CardFooter className="px-5 pb-5 pt-0 flex justify-between">
            <Skeleton className="h-8 w-20" />
            <div className="flex gap-2">
              <Skeleton className="h-8 w-8 rounded-full" />
              <Skeleton className="h-8 w-8 rounded-full" />
            </div>
          </CardFooter>
        </Card>
      ))}
    </div>
  );

  return (
    <ErrorBoundary>
      <div className="container mx-auto p-4 md:p-6">
        <div className="flex flex-col md:flex-row justify-between items-start md:items-center mb-6 gap-4">
          <div>
            <h1 className="text-2xl font-bold tracking-tight">{terminology.locations.charAt(0).toUpperCase() + terminology.locations.slice(1)}</h1>
            <p className="text-muted-foreground">
              Управление {terminology.locations}
            </p>
          </div>

          <div className="flex flex-col md:flex-row gap-3 w-full md:w-auto">
            <div className="relative w-full md:w-auto">
              <IconSearch 
                size={18} 
                className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400"
              />
              <Input
                placeholder={`Поиск ${terminology.locations}...`}
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="pl-9 w-full md:w-[300px]"
              />
              {searchTerm && (
                <button 
                  onClick={() => setSearchTerm('')}
                  className="absolute right-3 top-1/2 transform -translate-y-1/2 text-gray-400 hover:text-gray-600"
                >
                  <IconX size={16} />
                </button>
              )}
            </div>

            <div className="flex gap-2">
              <Button
                variant={sortableMode ? "default" : "outline"}
                size="icon"
                onClick={() => setSortableMode(!sortableMode)}
                className="flex-shrink-0"
              >
                <IconArrowsSort size={18} />
              </Button>
              
              <Button
                variant={view === 'grid' ? "default" : "outline"}
                size="icon"
                onClick={() => setView('grid')}
                className="flex-shrink-0"
              >
                <IconSpace size={18} />
              </Button>
              
              <Button
                variant={view === 'table' ? "default" : "outline"}
                size="icon"
                onClick={() => setView('table')}
                className="flex-shrink-0"
              >
                <IconList size={18} />
              </Button>
              
              <Button
                variant="default"
                onClick={() => router.push('/admin/salons/new')}
                className="flex-shrink-0 whitespace-nowrap"
              >
                <IconPlus size={18} className="mr-2" />
                Добавить {terminology.locationAccusative}
              </Button>
            </div>
          </div>
        </div>

        <AnimatePresence mode="wait">
          {loading ? (
            <motion.div
              key="loading"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
            >
              {renderSkeletons()}
            </motion.div>
          ) : (
            <motion.div
              key="content"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
            >
              {filteredSalons.length === 0 ? (
                <motion.div
                  className="text-center py-12"
                  variants={itemVariants}
                  initial="hidden"
                  animate="visible"
                >
                  {searchTerm ? (
                    <>
                      <IconSearch size={48} className="mx-auto text-gray-300 mb-4" />
                      <h3 className="text-xl font-medium mb-2">{terminology.locations.charAt(0).toUpperCase() + terminology.locations.slice(1)} не найдены</h3>
                      <p className="text-muted-foreground">
                        По запросу &quot;{searchTerm}&quot; ничего не найдено. Попробуйте изменить запрос.
                      </p>
                    </>
                  ) : (
                    <>
                      <IconBuildingSkyscraper size={48} className="mx-auto text-gray-300 mb-4" />
                      <h3 className="text-xl font-medium mb-2">Нет {terminology.locations}</h3>
                      <p className="text-muted-foreground mb-4">
                        Вы еще не добавили ни одного {terminology.locationGenitive}.
                      </p>
                      <Button
                        variant="outline"
                        onClick={() => router.push('/admin/salons/new')}
                      >
                        <IconPlus size={18} className="mr-2" />
                        Добавить {terminology.locationAccusative}
                      </Button>
                    </>
                  )}
                </motion.div>
              ) : view === 'grid' ? (
                // Grid view
                <div>
                  {sortableMode ? (
                    <SortableBentoGrid 
                      items={salonsAsBentoItems} 
                      onReorder={handleReorderSalons}
                      idPrefix="salon"
                      storageKey="admin-salons-order"
                    />
                  ) : (
                    <BentoGrid items={salonsAsBentoItems} />
                  )}
                </div>
              ) : (
                // Table view
                <div className="bg-white dark:bg-gray-950 rounded-lg border overflow-hidden">
                  <div className="overflow-x-auto">
                    <table className="w-full text-left">
                      <thead className="bg-gray-50 dark:bg-gray-900/50">
                        <tr>
                          <th className="px-4 py-3 text-sm font-medium text-gray-500 dark:text-gray-400">Название</th>
                          <th className="px-4 py-3 text-sm font-medium text-gray-500 dark:text-gray-400">Адрес</th>
                          <th className="px-4 py-3 text-sm font-medium text-gray-500 dark:text-gray-400">Телефон</th>
                          <th className="px-4 py-3 text-sm font-medium text-gray-500 dark:text-gray-400">Email</th>
                          <th className="px-4 py-3 text-sm font-medium text-gray-500 dark:text-gray-400 text-right">Действия</th>
                        </tr>
                      </thead>
                      <tbody>
                        <AnimatePresence>
                          {filteredSalons.map((salon, index) => (
                            <motion.tr 
                              key={salon.id}
                              className="border-t border-gray-100 dark:border-gray-800 hover:bg-gray-50 dark:hover:bg-gray-900/30 cursor-pointer"
                              variants={tableRowVariants}
                              initial="hidden"
                              animate="visible"
                              custom={index}
                              onClick={() => router.push(`/admin/salons/${salon.id}`)}
                              whileHover={{ backgroundColor: 'rgba(0,0,0,0.025)' }}
                            >
                              <td className="px-4 py-3">
                                <div className="flex items-center gap-3">
                                  {salon.image ? (
                                    <div className="w-10 h-10 rounded-md overflow-hidden flex-shrink-0">
                                      <Image 
                                        src={salon.image} 
                                        alt={salon.name} 
                                        width={40} 
                                        height={40} 
                                        className="object-cover w-full h-full"
                                      />
                                    </div>
                                  ) : (
                                    <div className="w-10 h-10 rounded-md bg-primary/10 flex items-center justify-center flex-shrink-0">
                                      <IconBuildingSkyscraper size={20} className="text-primary" />
                                    </div>
                                  )}
                                  <span className="font-medium">{salon.name}</span>
                                </div>
                              </td>
                              <td className="px-4 py-3">
                                <div className="flex items-center">
                                  <IconMapPin size={16} className="text-gray-400 mr-1 flex-shrink-0" />
                                  <span className="text-sm">{salon.address}</span>
                                </div>
                              </td>
                              <td className="px-4 py-3">
                                <div className="flex items-center">
                                  <IconPhone size={16} className="text-gray-400 mr-1 flex-shrink-0" />
                                  <span className="text-sm">{salon.phone}</span>
                                </div>
                              </td>
                              <td className="px-4 py-3">
                                {salon.email ? (
                                  <div className="flex items-center">
                                    <IconMail size={16} className="text-gray-400 mr-1 flex-shrink-0" />
                                    <span className="text-sm">{salon.email}</span>
                                  </div>
                                ) : (
                                  <span className="text-sm text-gray-400">—</span>
                                )}
                              </td>
                              <td className="px-4 py-3 text-right">
                                <div className="flex items-center justify-end gap-2" onClick={(e) => e.stopPropagation()}>
                                  <Button
                                    variant="ghost"
                                    size="icon"
                                    onClick={(e) => {
                                      e.preventDefault();
                                      router.push(`/admin/salons/${salon.id}/edit`);
                                    }}
                                  >
                                    <IconEdit size={18} className="text-gray-500" />
                                  </Button>
                                  
                                  <Button
                                    variant="ghost"
                                    size="icon"
                                    onClick={(e) => {
                                      e.preventDefault();
                                      confirmDelete(salon);
                                    }}
                                    disabled={deleteLoading === salon.id}
                                    className={pendingDeleteId === salon.id ? "bg-red-100 dark:bg-red-900/20" : ""}
                                  >
                                    {deleteLoading === salon.id ? (
                                      <Skeleton className="h-4 w-4 rounded-full" />
                                    ) : (
                                      <IconTrash 
                                        size={18} 
                                        className={pendingDeleteId === salon.id 
                                          ? "text-red-500 dark:text-red-400" 
                                          : "text-gray-500"
                                        } 
                                      />
                                    )}
                                  </Button>
                                </div>
                              </td>
                            </motion.tr>
                          ))}
                        </AnimatePresence>
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Диалог подтверждения удаления */}
      <Dialog open={openDialog} onOpenChange={setOpenDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Удалить {terminology.location}</DialogTitle>
            <DialogDescription>
              Вы уверены, что хотите удалить {terminology.location} &quot;{salonToDelete?.name}&quot;? Это действие нельзя отменить.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setOpenDialog(false)}
            >
              Отмена
            </Button>
            <Button
              variant="destructive"
              onClick={() => salonToDelete && handleDelete(salonToDelete)}
              disabled={deleteLoading !== null}
            >
              {deleteLoading !== null ? (
                <><Skeleton className="h-4 w-4 rounded-full mr-2" /> Удаление...</>
              ) : (
                <>Удалить</>
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </ErrorBoundary>
  );
} 