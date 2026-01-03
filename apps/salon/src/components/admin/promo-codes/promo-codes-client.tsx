"use client";

import { useState, useEffect, useCallback } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import {
  Table,
  TableBody,
  TableCaption,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  Form,
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Checkbox } from "@/components/ui/checkbox";
import { format } from "date-fns";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";
import { PlusCircle, Trash2, Edit, X, Check, Calendar, CalendarIcon, Pencil, Users, Plus, Loader2 } from "lucide-react";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Calendar as CalendarComponent } from "@/components/ui/calendar";
import { AdminDataTable } from "@/components/admin/admin-data-table";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import { ru } from "date-fns/locale";
import { PromoCodeAssignmentDialog } from "./promo-code-assignment-dialog";
import { motion, AnimatePresence } from "framer-motion";

// Добавляем правильный тип для column
interface Column {
  accessorKey?: string;
  id?: string;
  header: string;
  cell?: (props: { row: { original: unknown } }) => React.ReactNode;
  hidden?: boolean;
  className?: string;
}

// Тип данных для промокода с API
interface PromoCode {
  id: string;
  code: string;
  description: string | null;
  discountType: "PERCENTAGE" | "FIXED_AMOUNT";
  discountValue: number;
  maxUses: number | null;
  usedCount: number;
  isPersonal: boolean;
  startDate: string;
  endDate: string | null;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

// Схема валидации для формы создания/редактирования промокода
const promoCodeSchema = z.object({
  code: z.string()
    .min(3, "Код должен содержать минимум 3 символа")
    .max(20, "Код должен содержать максимум 20 символов")
    .refine(code => /^[A-Z0-9_-]+$/.test(code.toUpperCase()), {
      message: "Код может содержать только заглавные буквы, цифры, дефисы и подчеркивания"
    }),
  description: z.string().optional(),
  discountType: z.enum(["PERCENTAGE", "FIXED_AMOUNT"]),
  discountValue: z.number()
    .min(1, "Значение скидки должно быть положительным числом"),
  maxUses: z.number().nullable().optional(),
  isPersonal: z.boolean().default(false),
  startDate: z.union([z.date(), z.string()]),
  endDate: z.union([z.date(), z.string(), z.null()]).optional(),
  isActive: z.boolean().default(true)
}).refine((data) => {
  // Проверка для процентной скидки
  if (data.discountType === "PERCENTAGE" && data.discountValue > 100) {
    return false;
  }
  return true;
}, {
  message: "Для процентной скидки максимальное значение - 100%",
  path: ["discountValue"]
});

// Используем конкретный тип для формы
type PromoCodeFormValues = z.infer<typeof promoCodeSchema>;

export function PromoCodesClient() {
  const [promoCodeList, setPromoCodeList] = useState<PromoCode[]>([]);
  const [loading, setLoading] = useState(true);
  const [isCreateDialogOpen, setIsCreateDialogOpen] = useState(false);
  const [isEditDialogOpen, setIsEditDialogOpen] = useState(false);
  const [currentPromoCode, setCurrentPromoCode] = useState<PromoCode | null>(null);
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [promoCodeToDelete, setPromoCodeToDelete] = useState<string | null>(null);
  const [assignDialogOpen, setAssignDialogOpen] = useState(false);
  const router = useRouter();

  // Инициализация формы с явно указанным типом
  const form = useForm<PromoCodeFormValues>({
    resolver: zodResolver(promoCodeSchema) as any, // используем any чтобы избежать ошибок типов
    defaultValues: {
      code: "",
      description: "",
      discountType: "PERCENTAGE" as const,
      discountValue: 10,
      maxUses: null,
      isPersonal: false,
      startDate: new Date(),
      endDate: null,
      isActive: true
    }
  });

  // Загрузка списка промокодов
  useEffect(() => {
    fetchPromoCodes();
  }, []);

  // Функция для получения промокодов
  const fetchPromoCodes = async () => {
    setLoading(true);
    try {
      const response = await fetch("/api/promo-codes");
      if (!response.ok) {
        throw new Error("Failed to fetch promo codes");
      }
      const data = await response.json();
      setPromoCodeList(data);
    } catch (error) {
      console.error("Error loading promo codes:", error);
      toast.error("Не удалось загрузить промокоды");
    } finally {
      setLoading(false);
    }
  };

  // Функция для создания нового промокода с явным указанием типа
  const handleCreatePromoCode = async (values: PromoCodeFormValues) => {
    try {
      const response = await fetch("/api/promo-codes", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(values),
      });

      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.message || "Failed to create promo code");
      }

      toast.success("Промокод успешно создан");
      fetchPromoCodes();
      setIsCreateDialogOpen(false);
      form.reset();
    } catch (error) {
      console.error("Error creating promo code:", error);
      toast.error("Не удалось создать промокод");
    }
  };

  // Функция для обновления промокода с явным указанием типа
  const handleUpdatePromoCode = async (values: PromoCodeFormValues) => {
    if (!currentPromoCode) return;

    try {
      const response = await fetch(`/api/promo-codes/${currentPromoCode.id}`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(values),
      });

      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.message || "Failed to update promo code");
      }

      toast.success("Промокод успешно обновлен");
      fetchPromoCodes();
      setIsEditDialogOpen(false);
      setCurrentPromoCode(null);
    } catch (error) {
      console.error("Error updating promo code:", error);
      toast.error("Не удалось обновить промокод");
    }
  };

  // Функция для удаления промокода
  const handleDeletePromoCode = async () => {
    if (!promoCodeToDelete) return;

    try {
      const response = await fetch(`/api/promo-codes/${promoCodeToDelete}`, {
        method: "DELETE",
      });

      if (!response.ok) {
        throw new Error("Failed to delete promo code");
      }

      toast.success("Промокод успешно удален");
      fetchPromoCodes();
    } catch (error) {
      console.error("Error deleting promo code:", error);
      toast.error("Не удалось удалить промокод");
    } finally {
      setDeleteDialogOpen(false);
      setPromoCodeToDelete(null);
    }
  };

  // Функция для открытия диалога редактирования
  const openEditDialog = (promoCode: PromoCode) => {
    setCurrentPromoCode(promoCode);
    form.reset({
      code: promoCode.code,
      description: promoCode.description || "",
      discountType: promoCode.discountType,
      discountValue: promoCode.discountValue,
      maxUses: promoCode.maxUses,
      isPersonal: promoCode.isPersonal,
      startDate: new Date(promoCode.startDate),
      endDate: promoCode.endDate ? new Date(promoCode.endDate) : null,
      isActive: promoCode.isActive
    });
    setIsEditDialogOpen(true);
  };

  // Функция для открытия диалога удаления
  const openDeleteDialog = (id: string) => {
    setPromoCodeToDelete(id);
    setDeleteDialogOpen(true);
  };

  // Функция для открытия диалога назначения промокода
  const openAssignDialog = (promoCode: PromoCode) => {
    setCurrentPromoCode(promoCode);
    setAssignDialogOpen(true);
  };

  // Колонки для таблицы
  const columns: Column[] = [
    {
      accessorKey: "code",
      header: "Код",
      cell: ({ row }: { row: { original: unknown } }) => {
        const promoCode = row.original as PromoCode;
        return (
          <motion.div
            initial={{ opacity: 0 }} 
            animate={{ opacity: 1 }}
            transition={{ duration: 0.3 }}
            className="font-medium"
          >
            {promoCode.code}
          </motion.div>
        );
      }
    },
    {
      accessorKey: "discount",
      header: "Скидка",
      cell: ({ row }: { row: { original: unknown } }) => {
        const promoCode = row.original as PromoCode;
        const { discountType, discountValue } = promoCode;
        return (
          <motion.div
            initial={{ opacity: 0 }} 
            animate={{ opacity: 1 }}
            transition={{ duration: 0.3, delay: 0.1 }}
          >
            {discountType === "PERCENTAGE" ? `${discountValue}%` : `${discountValue} ₽`}
          </motion.div>
        );
      },
      className: "hidden sm:table-cell" // Скрываем на мобильных устройствах
    },
    {
      accessorKey: "status",
      header: "Статус",
      cell: ({ row }: { row: { original: unknown } }) => {
        const promoCode = row.original as PromoCode;
        
        const now = new Date();
        const startDate = new Date(promoCode.startDate);
        const endDate = promoCode.endDate ? new Date(promoCode.endDate) : null;
        
        let status = "active";
        let statusText = "Активен";
        
        if (!promoCode.isActive) {
          status = "inactive";
          statusText = "Неактивен";
        } else if (startDate > now) {
          status = "pending";
          statusText = "Ожидает";
        } else if (endDate && endDate < now) {
          status = "expired";
          statusText = "Истек";
        } else if (promoCode.maxUses !== null && promoCode.usedCount >= promoCode.maxUses) {
          status = "used";
          statusText = "Использован";
        }
        
        return (
          <motion.div
            initial={{ opacity: 0 }} 
            animate={{ opacity: 1 }}
            transition={{ duration: 0.3, delay: 0.2 }}
          >
            <Badge
              variant={
                status === "active" 
                  ? "default" 
                  : status === "pending" 
                    ? "outline" 
                    : status === "expired" || status === "used" 
                      ? "secondary" 
                      : "destructive"
              }
              className="whitespace-nowrap"
            >
              {statusText}
            </Badge>
          </motion.div>
        );
      }
    },
    {
      accessorKey: "actions",
      header: "Действия",
      cell: ({ row }: { row: { original: unknown } }) => {
        const promoCode = row.original as PromoCode;
        return (
          <motion.div 
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.3, delay: 0.3 }}
            className="flex space-x-1"
          >
            <Button
              variant="ghost"
              size="icon"
              onClick={() => openEditDialog(promoCode)}
              className="h-8 w-8"
            >
              <Pencil className="h-4 w-4" />
            </Button>
            
            {promoCode.isPersonal && (
              <Button
                variant="ghost"
                size="icon"
                onClick={() => openAssignDialog(promoCode)}
                className="h-8 w-8"
                title="Управление доступом"
              >
                <Users className="h-4 w-4" />
              </Button>
            )}
            
            <Button
              variant="ghost"
              size="icon"
              onClick={() => openDeleteDialog(promoCode.id)}
              className="h-8 w-8 text-destructive hover:text-destructive"
            >
              <Trash2 className="h-4 w-4" />
            </Button>
          </motion.div>
        );
      }
    }
  ];

  // Add date handlers with useCallback to ensure proper form updates
  const handleStartDateSelect = useCallback((date: Date | undefined) => {
    if (date) {
      console.log("Start date selected:", date);
      form.setValue("startDate", date);
    }
  }, [form]);
  
  const handleEndDateSelect = useCallback((date: Date | undefined) => {
    if (date) {
      console.log("End date selected:", date);
      form.setValue("endDate", date);
    }
  }, [form]);

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5 }}
    >
      <Card>
        <CardHeader className="flex flex-col xs:flex-row items-start xs:items-center justify-between gap-4">
          <motion.div
            initial={{ opacity: 0, x: -20 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ duration: 0.5, delay: 0.2 }}
          >
            <CardTitle>Промокоды</CardTitle>
            <CardDescription>
              Управление скидочными промокодами
            </CardDescription>
          </motion.div>
          <motion.div
            whileHover={{ scale: 1.05 }}
            whileTap={{ scale: 0.95 }}
            className="w-full xs:w-auto"
          >
            <Button 
              onClick={() => {
                form.reset();
                setIsCreateDialogOpen(true);
              }}
              className="w-full xs:w-auto"
            >
              <Plus className="mr-2 h-4 w-4" />
              Создать промокод
            </Button>
          </motion.div>
        </CardHeader>
        <CardContent className="max-w-full overflow-auto">
          <AdminDataTable
            columns={columns}
            data={promoCodeList}
            loading={loading}
            searchInputPlaceholder="Поиск по коду или описанию..."
            searchColumnKey="code"
          />
        </CardContent>
      </Card>

      <AnimatePresence>
        {isCreateDialogOpen && (
          <Dialog open={isCreateDialogOpen} onOpenChange={setIsCreateDialogOpen}>
            <DialogContent className="sm:max-w-[500px] w-[95vw] max-w-[95vw] sm:w-full">
              <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -20 }}
                transition={{ duration: 0.3 }}
              >
                <DialogHeader>
                  <DialogTitle>Создание промокода</DialogTitle>
                  <DialogDescription>
                    Заполните форму для создания нового промокода
                  </DialogDescription>
                </DialogHeader>
                
                <Form {...form}>
                  <form onSubmit={form.handleSubmit(handleCreatePromoCode)} className="space-y-4 mt-4">
                    <FormField
                      control={form.control}
                      name="code"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Код промокода</FormLabel>
                          <FormControl>
                            <Input 
                              placeholder="SUMMER2023" 
                              value={field.value?.toUpperCase() || ''}
                              onChange={(e) => {
                                const value = e.target.value.toUpperCase();
                                const sanitized = value.replace(/[^A-Z0-9_-]/g, '');
                                field.onChange(sanitized);
                              }}
                              onBlur={field.onBlur}
                              name={field.name}
                              ref={field.ref}
                            />
                          </FormControl>
                          <FormDescription>
                            Код будет преобразован в верхний регистр
                          </FormDescription>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                    
                    <FormField
                      control={form.control}
                      name="description"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Описание</FormLabel>
                          <FormControl>
                            <Input {...field} placeholder="Летняя акция 2023" />
                          </FormControl>
                          <FormDescription>
                            Необязательное описание для собственного учета
                          </FormDescription>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                    
                    <div className="flex flex-col sm:flex-row gap-4">
                      <FormField
                        control={form.control}
                        name="discountType"
                        render={({ field }) => (
                          <FormItem className="flex-1">
                            <FormLabel>Тип скидки</FormLabel>
                            <Select 
                              defaultValue={field.value}
                              onValueChange={field.onChange}
                            >
                              <FormControl>
                                <SelectTrigger>
                                  <SelectValue placeholder="Выберите тип скидки" />
                                </SelectTrigger>
                              </FormControl>
                              <SelectContent>
                                <SelectItem value="PERCENTAGE">Процент (%)</SelectItem>
                                <SelectItem value="FIXED_AMOUNT">Фиксированная сумма (₽)</SelectItem>
                              </SelectContent>
                            </Select>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                      
                      <FormField
                        control={form.control}
                        name="discountValue"
                        render={({ field }) => (
                          <FormItem className="flex-1">
                            <FormLabel>Величина скидки</FormLabel>
                            <FormControl>
                              <div className="flex items-center">
                                <Input 
                                  type="number" 
                                  {...field}
                                  value={field.value !== undefined ? field.value : ''}
                                  onChange={e => field.onChange(parseFloat(e.target.value) || 0)}
                                />
                                <span className="ml-2">
                                  {form.watch("discountType") === "PERCENTAGE" ? "%" : "₽"}
                                </span>
                              </div>
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                    </div>
                    
                    <FormField
                      control={form.control}
                      name="maxUses"
                      render={({ field }) => (
                        <FormItem className="flex-1">
                          <FormLabel>Максимальное количество использований (необязательно)</FormLabel>
                          <FormControl>
                            <Input
                              type="number"
                              value={field.value === null || field.value === undefined ? "" : field.value}
                              onChange={(e) => field.onChange(e.target.value === "" ? undefined : parseInt(e.target.value))}
                              onBlur={field.onBlur}
                              name={field.name}
                              ref={field.ref}
                              placeholder="Оставьте пустым для неограниченного использования"
                            />
                          </FormControl>
                          <FormDescription>
                            Оставьте пустым для неограниченного количества использований
                          </FormDescription>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                    
                    <div className="flex flex-col sm:flex-row gap-4">
                      <FormField
                        control={form.control}
                        name="startDate"
                        render={({ field }) => {
                          return (
                            <FormItem className="flex-1">
                              <FormLabel>Дата начала</FormLabel>
                              <FormControl>
                                <div className="flex items-center">
                                  <input
                                    type="date"
                                    className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background file:border-0 file:bg-transparent file:text-sm file:font-medium placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
                                    value={field.value ? new Date(field.value).toISOString().split('T')[0] : ''}
                                    onChange={(e) => {
                                      const date = e.target.value ? new Date(e.target.value) : null;
                                      field.onChange(date);
                                    }}
                                  />
                                </div>
                              </FormControl>
                              <FormMessage />
                            </FormItem>
                          );
                        }}
                      />
                      
                      <FormField
                        control={form.control}
                        name="endDate"
                        render={({ field }) => {
                          const startDate = form.getValues("startDate");
                          const minDate = startDate ? new Date(startDate).toISOString().split('T')[0] : '';
                          
                          return (
                            <FormItem className="flex-1">
                              <FormLabel>Дата окончания</FormLabel>
                              <FormControl>
                                <div className="flex items-center">
                                  <input
                                    type="date"
                                    className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background file:border-0 file:bg-transparent file:text-sm file:font-medium placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
                                    value={field.value ? new Date(field.value).toISOString().split('T')[0] : ''}
                                    min={minDate}
                                    onChange={(e) => {
                                      const date = e.target.value ? new Date(e.target.value) : null;
                                      field.onChange(date);
                                    }}
                                  />
                                </div>
                              </FormControl>
                              <FormMessage />
                            </FormItem>
                          );
                        }}
                      />
                    </div>
                    
                    <div className="flex gap-4">
                      <FormField
                        control={form.control}
                        name="isPersonal"
                        render={({ field }) => (
                          <FormItem className="flex flex-row items-start space-x-3 space-y-0 rounded-md border p-4">
                            <FormControl>
                              <Checkbox
                                checked={field.value}
                                onCheckedChange={field.onChange}
                              />
                            </FormControl>
                            <div className="space-y-1 leading-none">
                              <FormLabel>Персональный промокод</FormLabel>
                              <FormDescription>
                                
                              </FormDescription>
                            </div>
                          </FormItem>
                        )}
                      />
                      
                      <FormField
                        control={form.control}
                        name="isActive"
                        render={({ field }) => (
                          <FormItem className="flex flex-row items-start space-x-3 space-y-0 rounded-md border p-4">
                            <FormControl>
                              <Checkbox
                                checked={field.value}
                                onCheckedChange={field.onChange}
                              />
                            </FormControl>
                            <div className="space-y-1 leading-none">
                              <FormLabel>Активен</FormLabel>
                            </div>
                          </FormItem>
                        )}
                      />
                    </div>
                    
                    <div className="flex justify-end gap-2 mt-6">
                      <Button type="button" variant="outline" onClick={() => setIsCreateDialogOpen(false)}>
                        Отмена
                      </Button>
                      <Button type="submit" disabled={form.formState.isSubmitting}>
                        {form.formState.isSubmitting ? (
                          <>
                            <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                            Сохранение...
                          </>
                        ) : (
                          <>Создать промокод</>
                        )}
                      </Button>
                    </div>
                  </form>
                </Form>
              </motion.div>
            </DialogContent>
          </Dialog>
        )}
      </AnimatePresence>

      {/* Диалог редактирования промокода */}
      <AnimatePresence>
        {isEditDialogOpen && currentPromoCode && (
          <Dialog open={isEditDialogOpen} onOpenChange={setIsEditDialogOpen}>
            <DialogContent className="sm:max-w-[500px] w-[95vw] max-w-[95vw] sm:w-full">
              <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -20 }}
                transition={{ duration: 0.3 }}
              >
                <DialogHeader>
                  <DialogTitle>Редактирование промокода</DialogTitle>
                  <DialogDescription>
                    Внесите изменения в промокод
                  </DialogDescription>
                </DialogHeader>
                
                <Form {...form}>
                  <form onSubmit={form.handleSubmit(handleUpdatePromoCode)} className="space-y-4 mt-4">
                    <FormField
                      control={form.control}
                      name="code"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Код промокода</FormLabel>
                          <FormControl>
                            <Input 
                              placeholder="SUMMER2023" 
                              value={field.value?.toUpperCase() || ''}
                              onChange={(e) => {
                                const value = e.target.value.toUpperCase();
                                const sanitized = value.replace(/[^A-Z0-9_-]/g, '');
                                field.onChange(sanitized);
                              }}
                              onBlur={field.onBlur}
                              name={field.name}
                              ref={field.ref}
                            />
                          </FormControl>
                          <FormDescription>
                            Код будет преобразован в верхний регистр
                          </FormDescription>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                    
                    <FormField
                      control={form.control}
                      name="description"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Описание</FormLabel>
                          <FormControl>
                            <Input {...field} placeholder="Летняя акция 2023" />
                          </FormControl>
                          <FormDescription>
                            Необязательное описание для собственного учета
                          </FormDescription>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                    
                    <div className="flex flex-col sm:flex-row gap-4">
                      <FormField
                        control={form.control}
                        name="discountType"
                        render={({ field }) => (
                          <FormItem className="flex-1">
                            <FormLabel>Тип скидки</FormLabel>
                            <Select 
                              defaultValue={field.value}
                              onValueChange={field.onChange}
                            >
                              <FormControl>
                                <SelectTrigger>
                                  <SelectValue placeholder="Выберите тип скидки" />
                                </SelectTrigger>
                              </FormControl>
                              <SelectContent>
                                <SelectItem value="PERCENTAGE">Процент (%)</SelectItem>
                                <SelectItem value="FIXED_AMOUNT">Фиксированная сумма (₽)</SelectItem>
                              </SelectContent>
                            </Select>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                      
                      <FormField
                        control={form.control}
                        name="discountValue"
                        render={({ field }) => (
                          <FormItem className="flex-1">
                            <FormLabel>Величина скидки</FormLabel>
                            <FormControl>
                              <div className="flex items-center">
                                <Input 
                                  type="number" 
                                  {...field}
                                  value={field.value !== undefined ? field.value : ''}
                                  onChange={e => field.onChange(parseFloat(e.target.value) || 0)}
                                />
                                <span className="ml-2">
                                  {form.watch("discountType") === "PERCENTAGE" ? "%" : "₽"}
                                </span>
                              </div>
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                    </div>
                    
                    <FormField
                      control={form.control}
                      name="maxUses"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Максимальное количество использований (необязательно)</FormLabel>
                          <FormControl>
                            <Input
                              type="number"
                              value={field.value === null || field.value === undefined ? "" : field.value}
                              onChange={(e) => field.onChange(e.target.value === "" ? undefined : parseInt(e.target.value))}
                              onBlur={field.onBlur}
                              name={field.name}
                              ref={field.ref}
                              placeholder="Оставьте пустым для неограниченного использования"
                            />
                          </FormControl>
                          <FormDescription>
                            Оставьте пустым для неограниченного количества использований
                          </FormDescription>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                    
                    <div className="flex flex-col sm:flex-row gap-4">
                      <FormField
                        control={form.control}
                        name="startDate"
                        render={({ field }) => {
                          return (
                            <FormItem className="flex-1">
                              <FormLabel>Дата начала</FormLabel>
                              <FormControl>
                                <div className="flex items-center">
                                  <input
                                    type="date"
                                    className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background file:border-0 file:bg-transparent file:text-sm file:font-medium placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
                                    value={field.value ? new Date(field.value).toISOString().split('T')[0] : ''}
                                    onChange={(e) => {
                                      const date = e.target.value ? new Date(e.target.value) : null;
                                      field.onChange(date);
                                    }}
                                  />
                                </div>
                              </FormControl>
                              <FormMessage />
                            </FormItem>
                          );
                        }}
                      />
                      
                      <FormField
                        control={form.control}
                        name="endDate"
                        render={({ field }) => {
                          const startDate = form.getValues("startDate");
                          const minDate = startDate ? new Date(startDate).toISOString().split('T')[0] : '';
                          
                          return (
                            <FormItem className="flex-1">
                              <FormLabel>Дата окончания</FormLabel>
                              <FormControl>
                                <div className="flex items-center">
                                  <input
                                    type="date"
                                    className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background file:border-0 file:bg-transparent file:text-sm file:font-medium placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
                                    value={field.value ? new Date(field.value).toISOString().split('T')[0] : ''}
                                    min={minDate}
                                    onChange={(e) => {
                                      const date = e.target.value ? new Date(e.target.value) : null;
                                      field.onChange(date);
                                    }}
                                  />
                                </div>
                              </FormControl>
                              <FormMessage />
                            </FormItem>
                          );
                        }}
                      />
                    </div>
                    
                    <div className="flex gap-4">
                      <FormField
                        control={form.control}
                        name="isPersonal"
                        render={({ field }) => (
                          <FormItem className="flex flex-row items-start space-x-3 space-y-0 rounded-md border p-4">
                            <FormControl>
                              <Checkbox
                                checked={field.value}
                                onCheckedChange={field.onChange}
                              />
                            </FormControl>
                            <div className="space-y-1 leading-none">
                              <FormLabel>Персональный промокод</FormLabel>
                              <FormDescription>
                                Если отмечено, промокод можно будет применить только к определенным клиентам, а не всем
                              </FormDescription>
                            </div>
                          </FormItem>
                        )}
                      />
                      
                      <FormField
                        control={form.control}
                        name="isActive"
                        render={({ field }) => (
                          <FormItem className="flex flex-row items-start space-x-3 space-y-0 rounded-md border p-4">
                            <FormControl>
                              <Checkbox
                                checked={field.value}
                                onCheckedChange={field.onChange}
                              />
                            </FormControl>
                            <div className="space-y-1 leading-none">
                              <FormLabel>Активен</FormLabel>
                              <FormDescription>
                                Если отмечено, промокод можно использовать сразу. Если нет - промокод будет создан, но клиенты не смогут его применить
                              </FormDescription>
                            </div>
                          </FormItem>
                        )}
                      />
                    </div>
                    
                    <div className="flex justify-end gap-2 mt-6">
                      <Button type="button" variant="outline" onClick={() => setIsEditDialogOpen(false)}>
                        Отмена
                      </Button>
                      <Button type="submit" disabled={form.formState.isSubmitting}>
                        {form.formState.isSubmitting ? (
                          <>
                            <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                            Сохранение...
                          </>
                        ) : (
                          <>Сохранить</>
                        )}
                      </Button>
                    </div>
                  </form>
                </Form>
              </motion.div>
            </DialogContent>
          </Dialog>
        )}
      </AnimatePresence>

      {/* Диалог подтверждения удаления */}
      <AnimatePresence>
        {deleteDialogOpen && (
          <AlertDialog open={deleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
            <AlertDialogContent>
              <motion.div
                initial={{ opacity: 0, scale: 0.95 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.95 }}
                transition={{ duration: 0.3 }}
              >
                <AlertDialogHeader>
                  <AlertDialogTitle>Вы уверены?</AlertDialogTitle>
                  <AlertDialogDescription>
                    Промокод будет безвозвратно удален из системы.
                  </AlertDialogDescription>
                </AlertDialogHeader>
                <AlertDialogFooter>
                  <AlertDialogCancel>Отмена</AlertDialogCancel>
                  <AlertDialogAction 
                    onClick={handleDeletePromoCode}
                    className="bg-destructive hover:bg-destructive/90"
                  >
                    Удалить
                  </AlertDialogAction>
                </AlertDialogFooter>
              </motion.div>
            </AlertDialogContent>
          </AlertDialog>
        )}
      </AnimatePresence>

      {/* Dialog for personal promo code assignment */}
      {currentPromoCode && (
        <PromoCodeAssignmentDialog
          isOpen={assignDialogOpen}
          onClose={() => setAssignDialogOpen(false)}
          promoCodeId={currentPromoCode.id}
          promoCode={currentPromoCode.code}
        />
      )}
    </motion.div>
  );
} 