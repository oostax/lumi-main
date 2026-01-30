"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { motion } from "framer-motion";
import { use } from "react";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  IconArrowLeft,
  IconPlus,
  IconSearch,
  IconFilter,
  IconX,
  IconClock,
  IconCurrencyRubel,
  IconEdit,
  IconTrash,
  IconEye,
  IconEyeOff
} from "@tabler/icons-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";

interface Salon {
  id: string;
  name: string;
  address: string;
}

interface Service {
  id: string;
  name: string;
  description: string | null;
  duration: number;
  price: number;
  image: string | null;
  categoryId: string | null;
  category: {
    id: string;
    name: string;
    iconName?: string;
  } | null;
}

interface SalonService {
  id: string;
  serviceId: string;
  salonId: string;
  price: number;
  duration: number;
  isActive: boolean;
  service: Service;
}

interface PageParams {
  salonId: string;
}

// Define the props type that Next.js expects
type PageParamsPageProps = {
  params: Promise<PageParams>;
}

export default function SalonServicesPage(props: PageParamsPageProps) {
  const { params } = props;
  const salonId = use(params).salonId;
  
  const router = useRouter();
  const [salon, setSalon] = useState<Salon | null>(null);
  const [salonServices, setSalonServices] = useState<SalonService[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState("");
  const [activeTab, setActiveTab] = useState<"available" | "all">("available");
  const [actionLoading, setActionLoading] = useState<string | null>(null);
  const [allServices, setAllServices] = useState<Service[]>([]);
  const [availableServices, setAvailableServices] = useState<Service[]>([]);

  useEffect(() => {
    fetchSalon();
    fetchSalonServices();
    fetchAllServices();
  }, [salonId]);

  const fetchSalon = async () => {
    try {
      const response = await fetch(`/api/salons/${salonId}`);
      if (!response.ok) {
        throw new Error("Не удалось загрузить данные салона");
      }
      const data = await response.json();
      setSalon(data);
    } catch (error) {
      console.error("Ошибка при загрузке данных салона:", error);
      toast.error("Не удалось загрузить данные салона");
    }
  };

  const fetchSalonServices = async () => {
    try {
      setLoading(true);
      const response = await fetch(`/api/salon-services?salonId=${salonId}`);
      if (!response.ok) {
        throw new Error("Не удалось загрузить услуги салона");
      }
      const data = await response.json();
      setSalonServices(data);
    } catch (error) {
      console.error("Ошибка при загрузке услуг салона:", error);
      toast.error("Не удалось загрузить услуги салона");
    } finally {
      setLoading(false);
    }
  };

  const fetchAllServices = async () => {
    try {
      const response = await fetch(`/api/services?includeAllSalons=true`);
      if (!response.ok) {
        throw new Error("Не удалось загрузить все услуги");
      }
      const data = await response.json();
      setAllServices(data);
      
      // Фильтруем услуги, которые еще не добавлены в этот салон
      const servicesInSalon = new Set(salonServices.map(ss => ss.serviceId));
      const available = data.filter((service: Service) => !servicesInSalon.has(service.id));
      setAvailableServices(available);
    } catch (error) {
      console.error("Ошибка при загрузке всех услуг:", error);
      toast.error("Не удалось загрузить список всех услуг");
    }
  };

  // Обновляем список доступных услуг при изменении списка услуг салона
  useEffect(() => {
    if (allServices.length > 0) {
      const servicesInSalon = new Set(salonServices.map(ss => ss.serviceId));
      const available = allServices.filter(service => !servicesInSalon.has(service.id));
      setAvailableServices(available);
    }
  }, [salonServices, allServices]);

  const toggleServiceActive = async (salonServiceId: string, serviceId: string, isActive: boolean) => {
    try {
      setActionLoading(serviceId);
      
      const salonService = salonServices.find(ss => ss.serviceId === serviceId);
      if (!salonService) return;
      
      const response = await fetch(`/api/salon-services`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          serviceId,
          salonId,
          price: salonService.price,
          duration: salonService.duration,
          isActive: !isActive,
        }),
      });

      if (!response.ok) {
        throw new Error("Не удалось изменить статус услуги");
      }

      toast.success(`Услуга ${isActive ? "отключена" : "активирована"}`);
      fetchSalonServices();
    } catch (error) {
      console.error("Ошибка при изменении статуса услуги:", error);
      toast.error("Не удалось изменить статус услуги");
    } finally {
      setActionLoading(null);
    }
  };

  const addServiceToSalon = async (serviceId: string) => {
    try {
      setActionLoading(serviceId);
      
      const service = allServices.find(s => s.id === serviceId);
      if (!service) return;
      
      const response = await fetch(`/api/salon-services`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          serviceId,
          salonId,
          price: service.price,
          duration: service.duration,
          isActive: true,
        }),
      });

      if (!response.ok) {
        throw new Error("Не удалось добавить услугу в салон");
      }

      toast.success("Услуга успешно добавлена в салон");
      fetchSalonServices();
      setActiveTab("available");
    } catch (error) {
      console.error("Ошибка при добавлении услуги в салон:", error);
      toast.error("Не удалось добавить услугу в салон");
    } finally {
      setActionLoading(null);
    }
  };

  const removeServiceFromSalon = async (serviceId: string) => {
    try {
      setActionLoading(serviceId);
      
      const response = await fetch(`/api/salon-services?serviceId=${serviceId}&salonId=${salonId}`, {
        method: "DELETE",
      });

      if (!response.ok) {
        throw new Error("Не удалось удалить услугу из салона");
      }

      toast.success("Услуга успешно удалена из салона");
      fetchSalonServices();
    } catch (error) {
      console.error("Ошибка при удалении услуги из салона:", error);
      toast.error("Не удалось удалить услугу из салона");
    } finally {
      setActionLoading(null);
    }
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

  const filteredSalonServices = salonServices.filter(salonService => 
    salonService.service.name.toLowerCase().includes(searchTerm.toLowerCase())
  );

  const filteredAvailableServices = availableServices.filter(service => 
    service.name.toLowerCase().includes(searchTerm.toLowerCase())
  );

  if (loading && !salon) {
    return (
      <div className="flex justify-center items-center min-h-[60vh]">
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 0.3 }}
          className="animate-spin rounded-full h-12 w-12 border-t-4 border-primary border-t-primary border-r-transparent border-b-transparent border-l-transparent"
        ></motion.div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <motion.div 
        initial={{ opacity: 0, y: -20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.3 }}
        className="flex flex-col sm:flex-row sm:justify-between sm:items-center gap-4"
      >
        <div>
          <div className="flex items-center gap-2 mb-2">
            <Button
              variant="outline" 
              size="sm" 
              onClick={() => router.push(`/admin/salons/${salonId}/edit`)}
              className="flex items-center gap-1"
            >
              <IconArrowLeft className="h-4 w-4" />
              <span className="hidden sm:inline">Назад</span>
            </Button>
            <h2 className="text-2xl md:text-3xl font-bold tracking-tight">Услуги салона</h2>
          </div>
          <p className="text-muted-foreground">
            Управление услугами салона: <span className="font-medium">{salon?.name}</span>
          </p>
        </div>
      </motion.div>

      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.1, duration: 0.3 }}
        className="flex flex-col gap-4"
      >
        <div className="flex flex-col sm:flex-row gap-4 justify-between">
          <div className="relative w-full sm:w-auto max-w-sm">
            <IconSearch className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
            <Input
              type="search"
              placeholder="Поиск услуг..."
              className="pl-8 w-full sm:w-[300px]"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
            />
            {searchTerm && (
              <Button
                variant="ghost"
                size="sm"
                className="absolute right-0 top-0 h-full px-3"
                onClick={() => setSearchTerm("")}
              >
                <IconX className="h-4 w-4" />
              </Button>
            )}
          </div>
        </div>

        <Tabs value={activeTab} onValueChange={(value) => setActiveTab(value as "available" | "all")}>
          <TabsList className="mb-4">
            <TabsTrigger value="available">
              Доступные услуги ({filteredSalonServices.length})
            </TabsTrigger>
            <TabsTrigger value="all">
              Все услуги ({filteredAvailableServices.length})
            </TabsTrigger>
          </TabsList>

          <TabsContent value="available">
            {loading ? (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {[1, 2, 3, 4, 5, 6].map((i) => (
                  <Card key={i} className="animate-pulse">
                    <CardHeader className="h-24 bg-muted/20"></CardHeader>
                    <CardContent className="h-20 bg-muted/10"></CardContent>
                  </Card>
                ))}
              </div>
            ) : filteredSalonServices.length === 0 ? (
              <div className="text-center py-12 border rounded-lg">
                <p className="text-muted-foreground">В этом салоне пока нет услуг</p>
                <Button 
                  variant="outline" 
                  className="mt-4"
                  onClick={() => setActiveTab("all")}
                >
                  Добавить услуги
                </Button>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {filteredSalonServices.map((salonService) => (
                  <Card key={salonService.id} className={!salonService.isActive ? "opacity-60" : ""}>
                    <CardHeader className="pb-3">
                      <div className="flex justify-between items-start mb-2">
                        <CardTitle className="text-lg line-clamp-2">
                          {salonService.service.name}
                        </CardTitle>
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <Button variant="ghost" size="icon" className="h-8 w-8">
                              <IconFilter className="h-4 w-4" />
                            </Button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end">
                            <DropdownMenuLabel>Действия</DropdownMenuLabel>
                            <DropdownMenuSeparator />
                            <DropdownMenuItem 
                              onClick={() => router.push(`/admin/services/${salonService.service.id}/edit?showSalons=true`)}
                            >
                              <IconEdit className="h-4 w-4 mr-2" />
                              Редактировать услугу
                            </DropdownMenuItem>
                            <DropdownMenuItem
                              onClick={() => toggleServiceActive(salonService.id, salonService.serviceId, salonService.isActive)}
                              disabled={actionLoading === salonService.serviceId}
                            >
                              {salonService.isActive ? (
                                <>
                                  <IconEyeOff className="h-4 w-4 mr-2" />
                                  Отключить услугу
                                </>
                              ) : (
                                <>
                                  <IconEye className="h-4 w-4 mr-2" />
                                  Включить услугу
                                </>
                              )}
                            </DropdownMenuItem>
                            <DropdownMenuItem 
                              onClick={() => removeServiceFromSalon(salonService.serviceId)}
                              disabled={actionLoading === salonService.serviceId}
                              className="text-red-600"
                            >
                              <IconTrash className="h-4 w-4 mr-2" />
                              Удалить из салона
                            </DropdownMenuItem>
                          </DropdownMenuContent>
                        </DropdownMenu>
                      </div>
                      {salonService.service.category && (
                        <Badge variant="outline" className="mb-2">
                          {salonService.service.category.name}
                        </Badge>
                      )}
                      <CardDescription className="line-clamp-2">
                        {salonService.service.description || "Нет описания"}
                      </CardDescription>
                    </CardHeader>
                    <CardContent>
                      <div className="flex justify-between items-center">
                        <div className="flex items-center gap-2">
                          <TooltipProvider>
                            <Tooltip>
                              <TooltipTrigger asChild>
                                <Badge variant="secondary" className="flex items-center gap-1">
                                  <IconCurrencyRubel size={14} />
                                  {formatPrice(salonService.price)}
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
                                  {formatDuration(salonService.duration)}
                                </Badge>
                              </TooltipTrigger>
                              <TooltipContent>
                                <p>Время услуги</p>
                              </TooltipContent>
                            </Tooltip>
                          </TooltipProvider>
                        </div>
                        <Badge variant={salonService.isActive ? "default" : "destructive"}>
                          {salonService.isActive ? "Активна" : "Отключена"}
                        </Badge>
                      </div>
                    </CardContent>
                  </Card>
                ))}
              </div>
            )}
          </TabsContent>

          <TabsContent value="all">
            {loading ? (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {[1, 2, 3, 4, 5, 6].map((i) => (
                  <Card key={i} className="animate-pulse">
                    <CardHeader className="h-24 bg-muted/20"></CardHeader>
                    <CardContent className="h-20 bg-muted/10"></CardContent>
                  </Card>
                ))}
              </div>
            ) : filteredAvailableServices.length === 0 ? (
              <div className="text-center py-12 border rounded-lg">
                <p className="text-muted-foreground">Все доступные услуги уже добавлены в этот салон</p>
                <Button 
                  variant="outline" 
                  className="mt-4"
                  onClick={() => router.push('/admin/services/new')}
                >
                  <IconPlus className="h-4 w-4 mr-2" />
                  Создать новую услугу
                </Button>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {filteredAvailableServices.map((service) => (
                  <Card key={service.id}>
                    <CardHeader className="pb-3">
                      <div className="flex justify-between items-start mb-2">
                        <CardTitle className="text-lg line-clamp-2">
                          {service.name}
                        </CardTitle>
                        <TooltipProvider>
                          <Tooltip>
                            <TooltipTrigger asChild>
                              <Button 
                                variant="ghost" 
                                size="icon" 
                                className="h-8 w-8"
                                onClick={() => addServiceToSalon(service.id)}
                                disabled={actionLoading === service.id}
                              >
                                {actionLoading === service.id ? (
                                  <motion.div 
                                    animate={{ rotate: 360 }}
                                    transition={{ duration: 1, repeat: Infinity, ease: "linear" }}
                                    className="h-4 w-4 rounded-full border-2 border-current border-t-transparent"
                                  />
                                ) : (
                                  <IconPlus className="h-4 w-4" />
                                )}
                              </Button>
                            </TooltipTrigger>
                            <TooltipContent>
                              Добавить услугу в салон
                            </TooltipContent>
                          </Tooltip>
                        </TooltipProvider>
                      </div>
                      {service.category && (
                        <Badge variant="outline" className="mb-2">
                          {service.category.name}
                        </Badge>
                      )}
                      <CardDescription className="line-clamp-2">
                        {service.description || "Нет описания"}
                      </CardDescription>
                    </CardHeader>
                    <CardContent>
                      <div className="flex items-center gap-2">
                        <TooltipProvider>
                          <Tooltip>
                            <TooltipTrigger asChild>
                              <Badge variant="secondary" className="flex items-center gap-1">
                                <IconCurrencyRubel size={14} />
                                {formatPrice(service.price)}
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
                                {formatDuration(service.duration)}
                              </Badge>
                            </TooltipTrigger>
                            <TooltipContent>
                              <p>Время услуги</p>
                            </TooltipContent>
                          </Tooltip>
                        </TooltipProvider>
                      </div>
                    </CardContent>
                  </Card>
                ))}
              </div>
            )}
          </TabsContent>
        </Tabs>
      </motion.div>
    </div>
  );
} 