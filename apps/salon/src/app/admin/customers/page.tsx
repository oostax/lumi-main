"use client";

import { useState, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
// Removed unused import: Link
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { 
  IconSearch, 
  IconUsers, 
  // Removed unused: IconMail, IconCalendar, IconInfoCircle, IconPhone, IconChevronUp, IconChevronDown, IconSettings
  IconSortAscendingLetters,
  IconSortDescendingLetters,
  IconPercentage,
} from "@tabler/icons-react";
// Removed unused imports: Avatar, AvatarFallback, AvatarImage, Badge
import { Skeleton } from "@/components/ui/skeleton";
import { toast } from "sonner";
import { 
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue
} from "@/components/ui/select";
// Removed unused imports: cn, format, Percent
import { UserDiscountDialog } from "./user-discount-dialog";
import { BentoGrid, BentoItem } from "@/components/ui/bento-grid";



interface Customer {
  id: string;
  name: string;
  email: string;
  phone?: string;
  createdAt: Date;
  image?: string | null;
  appointments: number;
  personalDiscount?: string;
}

type SortField = "name" | "email" | "createdAt" | "appointments" | "personalDiscount";
type SortOrder = 'asc' | 'desc';



export default function CustomersPage() {
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState("");
  const [sortField, setSortField] = useState<SortField>('name');
  const [sortOrder, setSortOrder] = useState<SortOrder>('asc');
  
  // Add states for discount dialog
  const [isDiscountDialogOpen, setIsDiscountDialogOpen] = useState(false);
  const [selectedUser, setSelectedUser] = useState<{id: string, name: string, discount: number}>({
    id: '',
    name: '',
    discount: 0
  });

  // Загрузка данных о клиентах
  useEffect(() => {
    const fetchCustomers = async () => {
      try {
        setLoading(true);
        
        const response = await fetch('/api/users');
        
        if (!response.ok) {
          throw new Error('Ошибка загрузки клиентов');
        }
        
        const data = await response.json();
        setCustomers(data);
        setLoading(false);
      } catch (error) {
        console.error("Error fetching customers:", error);
        toast.error("Не удалось загрузить список клиентов");
        setLoading(false);
      }
    };
    
    fetchCustomers();
  }, []);

  // Функция для получения инициалов из имени
  const getInitials = (name: string) => {
    return name.split(' ')
      .filter(part => part.length > 0)
      .map(part => part[0].toUpperCase())
      .slice(0, 2)
      .join('');
  };

  // Фильтрация клиентов по поисковому запросу
  const filteredCustomers = customers.filter(customer => 
    customer.name.toLowerCase().includes(searchTerm.toLowerCase()) || 
    customer.email.toLowerCase().includes(searchTerm.toLowerCase()) ||
    (customer.phone && customer.phone.includes(searchTerm))
  );

  // Сортировка клиентов
  const sortedCustomers = [...filteredCustomers].sort((a, b) => {
    let compareA, compareB;
    
    switch (sortField) {
      case 'name':
        compareA = a.name.toLowerCase();
        compareB = b.name.toLowerCase();
        break;
      case 'email':
        compareA = a.email.toLowerCase();
        compareB = b.email.toLowerCase();
        break;
      case 'createdAt':
        compareA = new Date(a.createdAt).getTime();
        compareB = new Date(b.createdAt).getTime();
        break;
      case 'appointments':
        compareA = a.appointments;
        compareB = b.appointments;
        break;
      case 'personalDiscount':
        compareA = a.personalDiscount ? a.personalDiscount.toLowerCase() : '';
        compareB = b.personalDiscount ? b.personalDiscount.toLowerCase() : '';
        break;
      default:
        compareA = a.name.toLowerCase();
        compareB = b.name.toLowerCase();
    }
    
    if (sortOrder === 'asc') {
      return compareA > compareB ? 1 : -1;
    } else {
      return compareA < compareB ? 1 : -1;
    }
  });

  // Функция для изменения сортировки
  const handleSort = (field: SortField) => {
    if (field === sortField) {
      setSortOrder(sortOrder === 'asc' ? 'desc' : 'asc');
    } else {
      setSortField(field);
      setSortOrder('asc');
    }
  };

  // Add a function to handle discount updates
  const handleDiscountUpdated = async () => {
    // Reload customers to get the updated discount
    try {
      const response = await fetch('/api/users');
      if (!response.ok) {
        throw new Error('Ошибка загрузки клиентов');
      }
      const data = await response.json();
      setCustomers(data);
    } catch (error) {
      console.error("Error fetching customers:", error);
      toast.error("Не удалось обновить список клиентов");
    }
  };

  // Преобразуем данные клиентов в формат BentoItem
  const customerBentoItems: BentoItem[] = sortedCustomers.map(customer => ({
    title: customer.name,
    description: customer.email,
    icon: <IconUsers className="w-4 h-4 text-primary" />,
    status: `${customer.appointments} ${customer.appointments === 1 ? 'запись' : 
             customer.appointments > 1 && customer.appointments < 5 ? 'записи' : 'записей'}`,
    meta: customer.phone || '',
    tags: [`Клиент с ${new Date(customer.createdAt).toLocaleDateString('ru-RU')}`],
    image: customer.image || undefined,
    extraContent: (
      <div className="flex justify-between items-center mt-2 pt-2 border-t">
        <div className="flex items-center gap-2">
          <IconPercentage className="h-4 w-4 text-muted-foreground" />
          <span className="font-medium">{`${Number(customer.personalDiscount || 0)}%`}</span>
        </div>
        <Button 
          variant="outline" 
          size="sm"
          onClick={(e) => {
            e.preventDefault();
            e.stopPropagation();
            setSelectedUser({
              id: customer.id,
              name: customer.name,
              discount: Number(customer.personalDiscount || 0)
            });
            setIsDiscountDialogOpen(true);
          }}
          className="text-xs"
        >
          Изменить скидку
        </Button>
      </div>
    ),
  }));

  // Скелетон для загрузки
  const renderSkeletons = () => (
    <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
      {[1, 2, 3, 4, 5, 6].map((i) => (
        <Card key={i} className="overflow-hidden p-5">
          <div className="flex items-center gap-3">
            <Skeleton className="h-10 w-10 rounded-full" />
            <div className="space-y-2 flex-1">
              <Skeleton className="h-5 w-3/4" />
              <Skeleton className="h-4 w-1/2" />
            </div>
          </div>
          <div className="pt-4 space-y-2">
            <Skeleton className="h-4 w-full" />
            <Skeleton className="h-4 w-2/3" />
          </div>
          <div className="pt-4 flex justify-between">
            <Skeleton className="h-4 w-1/4" />
            <Skeleton className="h-8 w-1/3" />
          </div>
        </Card>
      ))}
    </div>
  );

  if (loading) {
    return (
      <div className="space-y-6">
        <motion.div 
          initial={{ opacity: 0, y: -20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5 }}
          className="flex flex-col sm:flex-row sm:justify-between sm:items-center gap-4"
        >
          <div>
            <h2 className="text-3xl md:text-3xl font-bold tracking-tight">Клиенты</h2>
            <p className="text-muted-foreground">
              Просмотр и управление клиентами
            </p>
          </div>
        </motion.div>
        <motion.div 
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.1, duration: 0.5 }}
        >
          <Skeleton className="h-10 w-full" />
        </motion.div>
        {renderSkeletons()}
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <motion.div 
        initial={{ opacity: 0, y: -20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5 }}
        className="flex items-center justify-between"
      >
        <div>
          <h2 className="text-3xl md:text-3xl font-bold tracking-tight">Клиенты</h2>
          <p className="text-muted-foreground">
            Просмотр и управление клиентами
          </p>
        </div>
      </motion.div>

      {/* Строка поиска и фильтров */}
      <motion.div 
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.1, duration: 0.5 }}
        className="flex flex-col gap-3 w-full"
      >
        <div className="w-full relative">
          <IconSearch className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input 
            placeholder="Поиск клиентов..." 
            className="pl-9 w-full" 
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
          />
        </div>

        <div className="flex items-center w-full gap-2">
          {/* Combobox for sorting */}
          <div className="flex-1">
            <Select
              value={sortField}
              onValueChange={(value) => handleSort(value as SortField)}
            >
              <SelectTrigger className="h-9 text-xs sm:text-sm w-full justify-between">
                <div className="flex items-center gap-1 sm:gap-2 truncate">
                  <IconSortAscendingLetters className="h-4 w-4 text-muted-foreground flex-shrink-0" />
                  <SelectValue placeholder="Сортировка" className="truncate" />
                </div>
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="name">По имени</SelectItem>
                <SelectItem value="email">По email</SelectItem>
                <SelectItem value="createdAt">По дате регистрации</SelectItem>
                <SelectItem value="appointments">По количеству записей</SelectItem>
                <SelectItem value="personalDiscount">По скидке</SelectItem>
              </SelectContent>
            </Select>
          </div>

          {/* Sort button */}
          <Button 
            variant="outline" 
            size="icon" 
            className="h-9 w-9 flex-shrink-0 border bg-background hover:bg-accent hover:text-accent-foreground"
            onClick={() => setSortOrder(sortOrder === 'asc' ? 'desc' : 'asc')}
            aria-label={sortOrder === 'asc' ? "Сортировка по возрастанию" : "Сортировка по убыванию"}
          >
            {sortOrder === 'asc' ? (
              <IconSortAscendingLetters className="h-4 w-4" />
            ) : (
              <IconSortDescendingLetters className="h-4 w-4" />
            )}
          </Button>
        </div>
      </motion.div>

      {/* Показываем количество найденных клиентов */}
      <AnimatePresence>
        {searchTerm && (
          <motion.div 
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0 }}
            transition={{ duration: 0.3 }}
            className="text-sm text-muted-foreground"
          >
            Найдено клиентов: <span className="font-semibold">{filteredCustomers.length}</span>
            <motion.div 
              whileHover={{ scale: 1.05 }} 
              whileTap={{ scale: 0.95 }}
              className="inline-block"
            >
              <Button 
                variant="ghost" 
                size="sm" 
                onClick={() => setSearchTerm("")}
                className="ml-2"
              >
                Сбросить поиск
              </Button>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Add UserDiscountDialog */}
      <UserDiscountDialog 
        open={isDiscountDialogOpen}
        onClose={() => setIsDiscountDialogOpen(false)}
        userId={selectedUser.id}
        userName={selectedUser.name}
        currentDiscount={selectedUser.discount}
        onDiscountUpdated={handleDiscountUpdated}
      />

      {/* Отображение клиентов в BentoGrid */}
      {sortedCustomers.length > 0 ? (
        <BentoGrid items={customerBentoItems} />
      ) : (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 0.5 }}
          className="text-center p-8"
        >
          <div className="mx-auto w-24 h-24 rounded-full bg-muted/30 flex items-center justify-center mb-4">
            <IconUsers className="h-12 w-12 text-muted-foreground/60" />
          </div>
          <h3 className="text-xl font-medium mb-2">
            {searchTerm ? "Клиенты не найдены" : "Нет клиентов"}
          </h3>
          <p className="text-muted-foreground max-w-sm mx-auto mb-6">
            {searchTerm ? 
              `Ничего не найдено по запросу "${searchTerm}"` : 
              "Ещё нет зарегистрированных клиентов"
            }
          </p>
          {searchTerm && (
            <Button variant="outline" onClick={() => setSearchTerm("")}>
              Сбросить поиск
            </Button>
          )}
        </motion.div>
      )}
    </div>
  );
} 