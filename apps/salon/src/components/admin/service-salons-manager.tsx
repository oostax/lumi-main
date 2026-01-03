"use client";

import { useState, useEffect } from "react";
import { toast } from "sonner";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { 
  IconTrash, 
  IconPlus, 
  IconBuilding, 
  IconEdit, 
  IconCurrencyRubel,
  IconClock,
  IconBuildingStore 
} from "@tabler/icons-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Form,
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";

interface SalonService {
  id: string;
  serviceId: string;
  salonId: string;
  price: number;
  duration: number;
  isActive: boolean;
  salon: {
    id: string;
    name: string;
    address: string;
  };
}

interface Salon {
  id: string;
  name: string;
  address: string;
}

interface ServiceSalonsManagerProps {
  serviceId: string;
  defaultPrice: number;
  defaultDuration: number;
  onSalonsChange?: (salons: { salonId: string; price: number; duration: number }[]) => void;
  initialSalons?: { salonId: string; price: number; duration: number }[];
}

const salonServiceSchema = z.object({
  salonId: z.string().min(1, "Выберите салон"),
  price: z.coerce.number().min(0, "Цена не может быть отрицательной"),
  duration: z.coerce.number().min(5, "Минимальная длительность - 5 минут"),
});

export default function ServiceSalonsManager({ 
  serviceId, 
  defaultPrice, 
  defaultDuration, 
  onSalonsChange, 
  initialSalons 
}: ServiceSalonsManagerProps) {
  const [salons, setSalons] = useState<Salon[]>([]);
  const [serviceSalons, setServiceSalons] = useState<SalonService[]>([]);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editDialogOpen, setEditDialogOpen] = useState(false);
  const [addToAllDialogOpen, setAddToAllDialogOpen] = useState(false);
  const [updateAllDialogOpen, setUpdateAllDialogOpen] = useState(false);
  const [currentEditingSalon, setCurrentEditingSalon] = useState<SalonService | null>(null);
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState(false);
  const [availableSalons, setAvailableSalons] = useState<Salon[]>([]);
  const isNewService = serviceId === "new";

  const addForm = useForm<z.infer<typeof salonServiceSchema>>({
    resolver: zodResolver(salonServiceSchema),
    defaultValues: {
      salonId: "",
      price: defaultPrice,
      duration: defaultDuration,
    },
  });

  const editForm = useForm<z.infer<typeof salonServiceSchema>>({
    resolver: zodResolver(salonServiceSchema),
    defaultValues: {
      salonId: "",
      price: 0,
      duration: 0,
    },
  });

  const addToAllForm = useForm<Omit<z.infer<typeof salonServiceSchema>, 'salonId'>>({
    resolver: zodResolver(salonServiceSchema.omit({ salonId: true })),
    defaultValues: {
      price: defaultPrice,
      duration: defaultDuration,
    },
  });

  const updateAllForm = useForm<Omit<z.infer<typeof salonServiceSchema>, 'salonId'>>({
    resolver: zodResolver(salonServiceSchema.omit({ salonId: true })),
    defaultValues: {
      price: defaultPrice,
      duration: defaultDuration,
    },
  });

  useEffect(() => {
    if (serviceId) {
      fetchServiceSalons();
      fetchAllSalons();
    }
  }, [serviceId]);

  // Инициализация из initialSalons если это новая услуга и есть initialSalons
  useEffect(() => {
    if (isNewService && initialSalons && initialSalons.length > 0 && salons.length > 0) {
      // Если serviceSalons пустой или несоответствие между initialSalons и serviceSalons
      if (serviceSalons.length === 0) {
        // Первоначальная инициализация
        const initialServiceSalons = initialSalons.map(salon => {
          const fullSalon = salons.find(s => s.id === salon.salonId) || {
            id: salon.salonId,
            name: "Unknown Salon",
            address: ""
          };
          
          return {
            id: `temp-${salon.salonId}`,
            serviceId: "new",
            salonId: salon.salonId,
            price: salon.price,
            duration: salon.duration,
            isActive: true,
            salon: fullSalon
          };
        });
        
        setServiceSalons(initialServiceSalons);
      } else {
        // Проверяем несоответствие между initialSalons и serviceSalons
        const existingSalonIds = serviceSalons.map(ss => ss.salonId);
        const hasChanges = initialSalons.some(s => !existingSalonIds.includes(s.salonId)) ||
                          initialSalons.length !== existingSalonIds.length;
        
        if (hasChanges) {
          const initialServiceSalons = initialSalons.map(salon => {
            const fullSalon = salons.find(s => s.id === salon.salonId) || {
              id: salon.salonId,
              name: "Unknown Salon",
              address: ""
            };
            
            return {
              id: `temp-${salon.salonId}`,
              serviceId: "new",
              salonId: salon.salonId,
              price: salon.price,
              duration: salon.duration,
              isActive: true,
              salon: fullSalon
            };
          });
          
          setServiceSalons(initialServiceSalons);
        }
      }
    }
  }, [isNewService, initialSalons, salons, serviceSalons]);

  const fetchServiceSalons = async () => {
    try {
      setLoading(true);
      
      // Если это новая услуга, не делаем запрос к API
      if (isNewService) {
        setLoading(false);
        return;
      }
      
      const response = await fetch(`/api/salon-services?serviceId=${serviceId}`);
      if (!response.ok) {
        throw new Error("Не удалось загрузить салоны, где представлена услуга");
      }
      const data = await response.json();
      setServiceSalons(data);
    } catch (error) {
      console.error("Ошибка при загрузке салонов:", error);
      toast.error("Не удалось загрузить список салонов для услуги");
    } finally {
      setLoading(false);
    }
  };

  const fetchAllSalons = async () => {
    try {
      const response = await fetch(`/api/salons`);
      if (!response.ok) {
        throw new Error("Не удалось загрузить салоны");
      }
      const data = await response.json();
      setSalons(data);
    } catch (error) {
      console.error("Ошибка при загрузке салонов:", error);
      toast.error("Не удалось загрузить список всех салонов");
    }
  };

  // Фильтруем доступные салоны (те, которые еще не добавлены)
  useEffect(() => {
    const assignedSalonIds = serviceSalons.map(ss => ss.salonId);
    const filtered = salons.filter(salon => !assignedSalonIds.includes(salon.id));
    setAvailableSalons(filtered);
  }, [salons, serviceSalons]);

  // Сбрасываем значения формы добавления к значениям по умолчанию
  useEffect(() => {
    addForm.reset({
      salonId: "",
      price: defaultPrice,
      duration: defaultDuration,
    });
    
    updateAllForm.reset({
      price: defaultPrice,
      duration: defaultDuration,
    });
  }, [defaultPrice, defaultDuration, addForm, updateAllForm]);

  const addServiceToSalon = async (values: z.infer<typeof salonServiceSchema>) => {
    try {
      setActionLoading(true);
      
      if (isNewService) {
        // For new services, just add it to the local state
        const newServiceSalon: SalonService = {
          id: `temp-${values.salonId}`,
          serviceId: "new",
          salonId: values.salonId,
          price: values.price,
          duration: values.duration,
          isActive: true,
          salon: salons.find(s => s.id === values.salonId) || {
            id: values.salonId,
            name: "Unknown Salon",
            address: ""
          }
        };
        
        const updatedServiceSalons = [...serviceSalons, newServiceSalon];
        setServiceSalons(updatedServiceSalons);
        
        // Notify parent component
        if (onSalonsChange) {
          onSalonsChange(updatedServiceSalons.map(ss => ({
            salonId: ss.salonId,
            price: ss.price,
            duration: ss.duration
          })));
        }
        
        setDialogOpen(false);
        addForm.reset({
          salonId: "",
          price: defaultPrice,
          duration: defaultDuration,
        });
        return;
      }
      
      const response = await fetch("/api/salon-services", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          serviceId,
          salonId: values.salonId,
          price: values.price,
          duration: values.duration,
        }),
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || "Не удалось добавить услугу в салон");
      }

      toast.success("Услуга успешно добавлена в салон");
      fetchServiceSalons();
      setDialogOpen(false);
      addForm.reset({
        salonId: "",
        price: defaultPrice,
        duration: defaultDuration,
      });
    } catch (error) {
      console.error("Ошибка при добавлении услуги в салон:", error);
      toast.error(error instanceof Error ? error.message : "Не удалось добавить услугу в салон");
    } finally {
      setActionLoading(false);
    }
  };

  const updateServiceInSalon = async (values: z.infer<typeof salonServiceSchema>) => {
    try {
      if (!currentEditingSalon) return;

      setActionLoading(true);
      
      if (isNewService) {
        // For new services, update the local state
        const updatedServiceSalons = serviceSalons.map(ss => 
          ss.salonId === currentEditingSalon.salonId 
            ? {...ss, price: values.price, duration: values.duration} 
            : ss
        );
        
        setServiceSalons(updatedServiceSalons);
        
        // Notify parent component
        if (onSalonsChange) {
          onSalonsChange(updatedServiceSalons.map(ss => ({
            salonId: ss.salonId,
            price: ss.price,
            duration: ss.duration
          })));
        }
        
        setEditDialogOpen(false);
        setCurrentEditingSalon(null);
        return;
      }
      
      const response = await fetch("/api/salon-services", {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          serviceId,
          salonId: currentEditingSalon.salonId,
          price: values.price,
          duration: values.duration,
        }),
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || "Не удалось обновить данные услуги в салоне");
      }

      toast.success("Данные услуги в салоне успешно обновлены");
      fetchServiceSalons();
      setEditDialogOpen(false);
      setCurrentEditingSalon(null);
    } catch (error) {
      console.error("Ошибка при обновлении услуги:", error);
      toast.error(error instanceof Error ? error.message : "Не удалось обновить данные услуги");
    } finally {
      setActionLoading(false);
    }
  };

  const removeSalon = async (salonId: string) => {
    try {
      setActionLoading(true);
      
      if (isNewService) {
        // For new services, just remove it from the local state
        const updatedServiceSalons = serviceSalons.filter(ss => ss.salonId !== salonId);
        setServiceSalons(updatedServiceSalons);
        
        // Notify parent component
        if (onSalonsChange) {
          onSalonsChange(updatedServiceSalons.map(ss => ({
            salonId: ss.salonId,
            price: ss.price,
            duration: ss.duration
          })));
        }
        
        return;
      }
      
      const response = await fetch(`/api/salon-services?serviceId=${serviceId}&salonId=${salonId}`, {
        method: "DELETE",
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || "Не удалось удалить услугу из салона");
      }

      toast.success("Услуга успешно удалена из салона");
      fetchServiceSalons();
    } catch (error) {
      console.error("Ошибка при удалении услуги из салона:", error);
      toast.error(error instanceof Error ? error.message : "Не удалось удалить услугу из салона");
    } finally {
      setActionLoading(false);
    }
  };

  const handleEditSalon = (salonService: SalonService) => {
    setCurrentEditingSalon(salonService);
    editForm.reset({
      salonId: salonService.salonId,
      price: salonService.price,
      duration: salonService.duration,
    });
    setEditDialogOpen(true);
  };

  const formatPrice = (price: number) => {
    return new Intl.NumberFormat('ru-RU', {
      style: 'currency',
      currency: 'RUB',
      minimumFractionDigits: 0,
    }).format(price);
  };

  const formatDuration = (minutes: number) => {
    if (minutes < 60) {
      return `${minutes} мин`;
    } else {
      const hours = Math.floor(minutes / 60);
      const mins = minutes % 60;
      return `${hours} ч ${mins > 0 ? `${mins} мин` : ''}`;
    }
  };

  const addServiceToAllSalons = async (values: Omit<z.infer<typeof salonServiceSchema>, 'salonId'>) => {
    try {
      setActionLoading(true);
      
      if (availableSalons.length === 0) {
        toast.error("Нет доступных салонов для добавления");
        return;
      }
      
      if (isNewService) {
        // For new service, add all available salons to the local state
        const newServiceSalons = availableSalons.map(salon => ({
          id: `temp-${salon.id}`,
          serviceId: "new",
          salonId: salon.id,
          price: values.price,
          duration: values.duration,
          isActive: true,
          salon: salon
        }));
        
        const updatedServiceSalons = [...serviceSalons, ...newServiceSalons];
        setServiceSalons(updatedServiceSalons);
        
        // Notify parent component
        if (onSalonsChange) {
          onSalonsChange(updatedServiceSalons.map(ss => ({
            salonId: ss.salonId,
            price: ss.price,
            duration: ss.duration
          })));
        }
        
        setAddToAllDialogOpen(false);
        toast.success(`Услуга добавлена в ${newServiceSalons.length} салонов`);
        return;
      }
      
      // For existing service, make API calls
      const promises = availableSalons.map(salon => 
        fetch("/api/salon-services", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            serviceId,
            salonId: salon.id,
            price: values.price,
            duration: values.duration,
          }),
        })
      );
      
      await Promise.all(promises);
      
      toast.success(`Услуга успешно добавлена в ${availableSalons.length} салонов`);
      fetchServiceSalons();
      setAddToAllDialogOpen(false);
    } catch (error) {
      console.error("Ошибка при добавлении услуги во все салоны:", error);
      toast.error("Не удалось добавить услугу во все салоны");
    } finally {
      setActionLoading(false);
    }
  };
  
  // Функция для обновления услуги во всех салонах
  const updateServiceInAllSalons = async (values: Omit<z.infer<typeof salonServiceSchema>, 'salonId'>) => {
    try {
      setActionLoading(true);
      
      if (serviceSalons.length === 0) {
        toast.error("Услуга не добавлена ни в один салон");
        return;
      }
      
      if (isNewService) {
        // Для новой услуги обновляем все салоны в локальном состоянии
        const updatedServiceSalons = serviceSalons.map(salon => ({
          ...salon,
          price: values.price,
          duration: values.duration
        }));
        
        setServiceSalons(updatedServiceSalons);
        
        // Уведомляем родительский компонент
        if (onSalonsChange) {
          onSalonsChange(updatedServiceSalons.map(ss => ({
            salonId: ss.salonId,
            price: ss.price,
            duration: ss.duration
          })));
        }
        
        setUpdateAllDialogOpen(false);
        toast.success(`Услуга обновлена в ${updatedServiceSalons.length} салонах`);
        return;
      }
      
      // Для существующей услуги делаем API-запросы
      const promises = serviceSalons.map(salonService => 
        fetch("/api/salon-services", {
          method: "PATCH",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            serviceId,
            salonId: salonService.salonId,
            price: values.price,
            duration: values.duration,
            isActive: salonService.isActive,
          }),
        })
      );
      
      await Promise.all(promises);
      
      toast.success(`Услуга успешно обновлена в ${serviceSalons.length} салонах`);
      fetchServiceSalons();
      setUpdateAllDialogOpen(false);
    } catch (error) {
      console.error("Ошибка при обновлении услуги во всех салонах:", error);
      toast.error("Не удалось обновить услугу во всех салонах");
    } finally {
      setActionLoading(false);
    }
  };

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between">
          <CardTitle className="text-lg flex items-center gap-2 mt-6">
            <IconBuildingStore size={20} />
            <span>Доступность в салонах</span>
          </CardTitle>
          <div className="flex items-center justify-end gap-2">
            <Button 
              variant="outline" 
              size="sm" 
              onClick={() => setAddToAllDialogOpen(true)} 
              disabled={availableSalons.length === 0}
            >
              <IconBuildingStore size={16} className="mr-2" />
              Добавить в новые салоны
            </Button>
            {serviceSalons.length > 0 && (
              <Button 
                variant="outline" 
                size="sm" 
                onClick={() => setUpdateAllDialogOpen(true)}
              >
                <IconEdit size={16} className="mr-2" />
                Обновить во всех салонах
              </Button>
            )}
            <Button 
              variant="outline" 
              size="sm" 
              onClick={() => setDialogOpen(true)} 
              disabled={availableSalons.length === 0}
            >
              <IconPlus size={16} className="mr-2" />
              Добавить
            </Button>
          </div>
        </div>
        <CardDescription>
          Управление доступностью услуги в различных салонах
        </CardDescription>
      </CardHeader>
      <CardContent>
        {loading ? (
          <div className="flex flex-col space-y-2">
            <div className="h-8 bg-gray-200 animate-pulse rounded" />
            <div className="h-8 bg-gray-200 animate-pulse rounded" />
          </div>
        ) : serviceSalons.length === 0 ? (
          <div className="text-center py-4 text-muted-foreground">
            Эта услуга не доступна ни в одном дополнительном салоне
          </div>
        ) : (
          <div className="space-y-2">
            {serviceSalons.map((serviceSalon) => (
              <div 
                key={serviceSalon.id} 
                className="flex items-center justify-between p-3 rounded-md border bg-card"
              >
                <div>
                  <div className="font-medium">{serviceSalon.salon.name}</div>
                  <div className="text-xs text-muted-foreground">{serviceSalon.salon.address}</div>
                  <div className="flex items-center gap-3 mt-1">
                    <TooltipProvider>
                      <Tooltip>
                        <TooltipTrigger asChild>
                          <Badge variant="secondary" className="flex items-center gap-1">
                            <IconCurrencyRubel size={14} />
                            {formatPrice(serviceSalon.price)}
                          </Badge>
                        </TooltipTrigger>
                        <TooltipContent>
                          <p>Цена услуги</p>
                        </TooltipContent>
                      </Tooltip>
                    </TooltipProvider>
                    <TooltipProvider>
                      <Tooltip>
                        <TooltipTrigger asChild>
                          <Badge variant="outline" className="flex items-center gap-1">
                            <IconClock size={14} />
                            {formatDuration(serviceSalon.duration)}
                          </Badge>
                        </TooltipTrigger>
                        <TooltipContent>
                          <p>Время услуги</p>
                        </TooltipContent>
                      </Tooltip>
                    </TooltipProvider>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <TooltipProvider>
                    <Tooltip>
                      <TooltipTrigger asChild>
                        <Button 
                          variant="ghost" 
                          size="icon" 
                          onClick={() => handleEditSalon(serviceSalon)}
                          disabled={actionLoading}
                        >
                          <IconEdit size={18} />
                        </Button>
                      </TooltipTrigger>
                      <TooltipContent>
                        Редактировать
                      </TooltipContent>
                    </Tooltip>
                  </TooltipProvider>

                  <TooltipProvider>
                    <Tooltip>
                      <TooltipTrigger asChild>
                        <Button 
                          variant="ghost" 
                          size="icon" 
                          onClick={() => removeSalon(serviceSalon.salonId)}
                          disabled={actionLoading}
                        >
                          <IconTrash size={18} className="text-red-500" />
                        </Button>
                      </TooltipTrigger>
                      <TooltipContent>
                        Удалить из салона
                      </TooltipContent>
                    </Tooltip>
                  </TooltipProvider>
                </div>
              </div>
            ))}
          </div>
        )}
      </CardContent>

      {/* Диалог добавления услуги в салон */}
      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Добавить услугу в салон</DialogTitle>
            <DialogDescription>
              Выберите салон и укажите стоимость и длительность услуги в нем.
            </DialogDescription>
          </DialogHeader>
          <Form {...addForm}>
            <form onSubmit={addForm.handleSubmit(addServiceToSalon)} className="space-y-4 py-2">
              <FormField
                control={addForm.control}
                name="salonId"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Салон</FormLabel>
                    <Select onValueChange={field.onChange} defaultValue={field.value}>
                      <FormControl>
                        <SelectTrigger>
                          <SelectValue placeholder="Выберите салон" />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        <SelectGroup>
                          <SelectLabel>Доступные салоны</SelectLabel>
                          {availableSalons.map(salon => (
                            <SelectItem key={salon.id} value={salon.id}>
                              {salon.name}
                            </SelectItem>
                          ))}
                        </SelectGroup>
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={addForm.control}
                name="price"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Стоимость (руб.)</FormLabel>
                    <FormControl>
                      <Input type="number" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={addForm.control}
                name="duration"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Длительность (мин.)</FormLabel>
                    <FormControl>
                      <Input type="number" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <DialogFooter className="pt-4">
                <Button 
                  variant="outline" 
                  onClick={() => setDialogOpen(false)}
                  disabled={actionLoading}
                  type="button"
                >
                  Отмена
                </Button>
                <Button 
                  type="submit" 
                  disabled={!addForm.formState.isValid || actionLoading}
                  className="ml-2"
                >
                  {actionLoading ? "Добавление..." : "Добавить"}
                </Button>
              </DialogFooter>
            </form>
          </Form>
        </DialogContent>
      </Dialog>

      {/* Диалог редактирования услуги в салоне */}
      <Dialog open={editDialogOpen} onOpenChange={setEditDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Редактировать услугу в салоне</DialogTitle>
            <DialogDescription>
              Обновите стоимость и длительность услуги в салоне {currentEditingSalon?.salon.name}.
            </DialogDescription>
          </DialogHeader>
          <Form {...editForm}>
            <form onSubmit={editForm.handleSubmit(updateServiceInSalon)} className="space-y-4 py-2">
              <FormField
                control={editForm.control}
                name="price"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Стоимость (руб.)</FormLabel>
                    <FormControl>
                      <Input type="number" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={editForm.control}
                name="duration"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Длительность (мин.)</FormLabel>
                    <FormControl>
                      <Input type="number" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <DialogFooter className="pt-4">
                <Button 
                  variant="outline" 
                  onClick={() => setEditDialogOpen(false)}
                  disabled={actionLoading}
                  type="button"
                >
                  Отмена
                </Button>
                <Button 
                  type="submit" 
                  disabled={!editForm.formState.isValid || actionLoading}
                  className="ml-2"
                >
                  {actionLoading ? "Сохранение..." : "Сохранить изменения"}
                </Button>
              </DialogFooter>
            </form>
          </Form>
        </DialogContent>
      </Dialog>

      {/* Диалог добавления услуги во все салоны */}
      <Dialog open={addToAllDialogOpen} onOpenChange={setAddToAllDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Добавить услугу в новые салоны</DialogTitle>
            <DialogDescription>
              Укажите стоимость и длительность услуги, которые будут применены ко всем доступным салонам ({availableSalons.length}).
            </DialogDescription>
          </DialogHeader>
          <Form {...addToAllForm}>
            <form onSubmit={addToAllForm.handleSubmit(addServiceToAllSalons)} className="space-y-4 py-2">
              <FormField
                control={addToAllForm.control}
                name="price"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Стоимость (руб.)</FormLabel>
                    <FormControl>
                      <Input type="number" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={addToAllForm.control}
                name="duration"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Длительность (мин.)</FormLabel>
                    <FormControl>
                      <Input type="number" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <DialogFooter className="pt-4">
                <Button 
                  variant="outline" 
                  onClick={() => setAddToAllDialogOpen(false)}
                  disabled={actionLoading}
                  type="button"
                >
                  Отмена
                </Button>
                <Button 
                  type="submit" 
                  disabled={!addToAllForm.formState.isValid || actionLoading}
                  className="ml-2"
                >
                  {actionLoading ? "Добавление..." : "Добавить в новые салоны"}
                </Button>
              </DialogFooter>
            </form>
          </Form>
        </DialogContent>
      </Dialog>

      {/* Диалог обновления услуги во всех салонах */}
      <Dialog open={updateAllDialogOpen} onOpenChange={setUpdateAllDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Обновить услугу во всех салонах</DialogTitle>
            <DialogDescription>
              Укажите новую стоимость и длительность услуги, которые будут применены ко всем салонам ({serviceSalons.length}).
            </DialogDescription>
          </DialogHeader>
          <Form {...updateAllForm}>
            <form onSubmit={updateAllForm.handleSubmit(updateServiceInAllSalons)} className="space-y-4 py-2">
              <FormField
                control={updateAllForm.control}
                name="price"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Стоимость (руб.)</FormLabel>
                    <FormControl>
                      <Input type="number" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={updateAllForm.control}
                name="duration"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Длительность (мин.)</FormLabel>
                    <FormControl>
                      <Input type="number" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <DialogFooter className="pt-4">
                <Button 
                  variant="outline" 
                  onClick={() => setUpdateAllDialogOpen(false)}
                  disabled={actionLoading}
                  type="button"
                >
                  Отмена
                </Button>
                <Button 
                  type="submit" 
                  disabled={!updateAllForm.formState.isValid || actionLoading}
                  className="ml-2"
                >
                  {actionLoading ? "Обновление..." : "Обновить во всех салонах"}
                </Button>
              </DialogFooter>
            </form>
          </Form>
        </DialogContent>
      </Dialog>
    </Card>
  );
} 