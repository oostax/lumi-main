"use client";

import { useState, useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import { z } from "zod";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { toast } from "sonner";
import Image from "next/image";
import { IconX, IconPhoto, IconArrowLeft, IconScissors, IconHome, IconUsers } from "@tabler/icons-react";
import { motion, AnimatePresence } from "framer-motion";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Form, FormControl, FormDescription, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { IconDisplay } from "@/components/admin/icon-selector";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import ServiceSalonsManager from "@/components/admin/service-salons-manager";
import { ServiceEmployeesManager } from "@/components/admin/service-employees-manager";

// Схема валидации для услуги
const serviceSchema = z.object({
  name: z.string().min(2, "Название должно содержать не менее 2 символов"),
  description: z.string().optional(),
  categoryId: z.string().optional(),
  image: z.string().optional(),
});

type FormValues = z.infer<typeof serviceSchema>;

// Интерфейс для салона
interface Salon {
  id: string;
  name: string;
}

// Интерфейс для категории
interface Category {
  id: string;
  name: string;
  iconName?: string;
}

// Интерфейс для сотрудника
interface Employee {
  id: string;
  name: string;
  position: string;
  image: string | null;
  employeeSalons?: { 
    salon: { 
      id: string;
      name: string;
    } 
  }[];
}



export default function NewServicePage() {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [salons, setSalons] = useState<Salon[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [isLoadingSalons, setIsLoadingSalons] = useState(true);
  const [isLoadingCategories, setIsLoadingCategories] = useState(true);
  const [uploadingImage, setUploadingImage] = useState(false);
  const [previewImage, setPreviewImage] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  
  // State for tabbed interface
  const [activeTab, setActiveTab] = useState("edit");
  const [createdServiceId, setCreatedServiceId] = useState<string | null>(null);
  const [canProceedToSalons, setCanProceedToSalons] = useState(false);
  const [canProceedToEmployees, setCanProceedToEmployees] = useState(false);
  
  // Состояния для полей на вкладке "Салоны"
  const [basePrice, setBasePrice] = useState<number>(1000);
  const [baseDuration, setBaseDuration] = useState<number>(60);
  const [selectedSalons, setSelectedSalons] = useState<{
    salonId: string;
    price: number;
    duration: number;
  }[]>([]);
  
  // Состояние для выбранных сотрудников
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [isLoadingEmployees, setIsLoadingEmployees] = useState(false);
  const [selectedEmployeeIds, setSelectedEmployeeIds] = useState<string[]>([]);

  // Загрузка салонов при монтировании компонента
  useEffect(() => {
    const fetchSalons = async () => {
      try {
        setIsLoadingSalons(true);
        const response = await fetch('/api/salons');
        
        if (!response.ok) {
          throw new Error('Не удалось загрузить салоны');
        }
        
        const data = await response.json();
        setSalons(data);
      } catch (error) {
        console.error('Ошибка при загрузке салонов:', error);
        toast.error('Не удалось загрузить список салонов');
      } finally {
        setIsLoadingSalons(false);
      }
    };

    const fetchCategories = async () => {
      try {
        setIsLoadingCategories(true);
        const response = await fetch('/api/service-categories');
        
        if (!response.ok) {
          throw new Error('Не удалось загрузить категории');
        }
        
        const data = await response.json();
        setCategories(data);
      } catch (error) {
        console.error('Ошибка при загрузке категорий:', error);
        toast.error('Не удалось загрузить список категорий');
      } finally {
        setIsLoadingCategories(false);
      }
    };

    fetchSalons();
    fetchCategories();
  }, []); // Пустой массив зависимостей для выполнения только при монтировании

  // Загрузка сотрудников при переходе на вкладку сотрудников
  useEffect(() => {
    const fetchEmployees = async () => {
      try {
        if (activeTab === "employees" && selectedSalons.length > 0) {
          setIsLoadingEmployees(true);
          
          // Get employees from all selected salons
          const salonIds = selectedSalons.map(salon => salon.salonId).join(',');
          const response = await fetch(`/api/employees?salonIds=${salonIds}`);
          
          if (!response.ok) {
            throw new Error('Не удалось загрузить сотрудников');
          }
          
          const data = await response.json();
          setEmployees(data);
        }
      } catch (error) {
        console.error('Ошибка при загрузке сотрудников:', error);
        toast.error('Не удалось загрузить список сотрудников для выбранных салонов');
      } finally {
        setIsLoadingEmployees(false);
      }
    };

    fetchEmployees();
  }, [activeTab, selectedSalons]);

  const form = useForm<FormValues>({
    resolver: zodResolver(serviceSchema),
    defaultValues: {
      name: "",
      description: "",
      categoryId: "",
      image: "",
    },
  });

  // Следим за изменениями полей формы для разблокировки вкладки салонов
  useEffect(() => {
    const name = form.watch("name");
    const categoryId = form.watch("categoryId");
    
    if (name.length >= 2 && categoryId) {
      setCanProceedToSalons(true);
    } else {
      setCanProceedToSalons(false);
    }
  }, [form.watch("name"), form.watch("categoryId")]);

  // Проверяем возможность перехода к вкладке сотрудников
  useEffect(() => {
    if (selectedSalons.length > 0) {
      setCanProceedToEmployees(true);
    } else {
      setCanProceedToEmployees(false);
    }
  }, [selectedSalons]);

  // Логирование изменений в выбранных сотрудниках 
  useEffect(() => {
    console.log("selectedEmployeeIds updated:", selectedEmployeeIds);
  }, [selectedEmployeeIds]);

  // Handle salon changes from ServiceSalonsManager
  const handleSalonsChange = (salons: { salonId: string; price: number; duration: number }[]) => {
    setSelectedSalons(salons);
  };

  // Handle employee changes from ServiceEmployeesManager
  const handleEmployeesChange = (employeeIds: string[]) => {
    setSelectedEmployeeIds(employeeIds);
  };

  // Обработчик загрузки изображения
  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    // Проверка размера файла (максимум 5 МБ)
    const MAX_SIZE = 5 * 1024 * 1024; // 5 МБ
    if (file.size > MAX_SIZE) {
      toast.error("Размер файла превышает 5 МБ");
      return;
    }

    // Проверка типа файла (только изображения)
    if (!file.type.startsWith('image/')) {
      toast.error("Разрешены только изображения");
      return;
    }

    try {
      setUploadingImage(true);
      
      // Показываем предпросмотр изображения
      const previewURL = URL.createObjectURL(file);
      setPreviewImage(previewURL);
      
      // Создаем FormData для отправки файла
      const formData = new FormData();
      formData.append('file', file);
      
      // Отправляем запрос на загрузку
      const response = await fetch('/api/upload', {
        method: 'POST',
        body: formData,
      });
      
      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.error || "Ошибка при загрузке изображения");
      }
      
      const data = await response.json();
      
      // Устанавливаем URL изображения в форму
      form.setValue('image', data.url);
      toast.success("Изображение успешно загружено");
    } catch (error) {
      console.error(error);
      toast.error(error instanceof Error ? error.message : "Ошибка при загрузке изображения");
      
      // Очищаем предпросмотр в случае ошибки
      setPreviewImage(null);
    } finally {
      setUploadingImage(false);
    }
  };

  // Удаление загруженного изображения
  const handleRemoveImage = () => {
    form.setValue('image', '');
    setPreviewImage(null);
  };

  const backToServices = () => {
    router.push('/admin/services');
  };

  // Toggle employee selection
  const toggleEmployeeSelection = (employeeId: string) => {
    setSelectedEmployeeIds(prev => {
      if (prev.includes(employeeId)) {
        return prev.filter(id => id !== employeeId);
      } else {
        return [...prev, employeeId];
      }
    });
  };

  // Handle form submission
  const onSubmit = async (data: FormValues) => {
    setLoading(true);
    
    try {
      // Проверяем, что выбран хотя бы один салон
      if (selectedSalons.length === 0) {
        throw new Error("Необходимо добавить хотя бы один салон для услуги");
      }
      
      // Если не выбрано ни одного сотрудника, показываем предупреждение
      if (selectedEmployeeIds.length === 0) {
        toast.warning("Рекомендуется добавить хотя бы одного сотрудника для услуги", {
          duration: 5000
        });
      }
      
      // Берем данные из первого выбранного салона
      const primarySalon = selectedSalons[0];
      
      // Создаем объект с данными услуги
      const serviceData = {
        name: data.name,
        description: data.description || "",
        categoryId: data.categoryId === "none" ? null : data.categoryId,
        price: primarySalon.price,
        duration: primarySalon.duration,
        salonId: primarySalon.salonId,
        image: data.image,
        employeeIds: selectedEmployeeIds,
        salons: selectedSalons
      };
      
      // Отправляем запрос на создание услуги
      const response = await fetch('/api/services', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(serviceData),
      });
      
      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || "Ошибка при создании услуги");
      }
      
      toast.success("Услуга успешно создана!");
      
      // После успешного создания переходим на страницу со списком услуг с параметром refresh=true
      router.push('/admin/services?refresh=true');
    } catch (error) {
      console.error(error);
      toast.error(error instanceof Error ? error.message : "Ошибка при создании услуги");
    } finally {
      setLoading(false);
    }
  };

  // Функция для открытия диалога выбора файла
  const triggerFileInput = () => {
    fileInputRef.current?.click();
  };

  // Функция для перехода на вкладку салонов
  const goToSalonsTab = () => {
    if (canProceedToSalons) {
      setActiveTab("salons");
    }
  };

  // Функция для перехода на вкладку сотрудников
  const goToEmployeesTab = () => {
    if (canProceedToEmployees) {
      setActiveTab("employees");
    }
  };

  // Handle adding a salon to the service
  const addSalonToService = (salonData: { salonId: string; price: number; duration: number }) => {
    setSelectedSalons(prev => [...prev, salonData]);
  };

  // Handle removing a salon from the service
  const removeSalonFromService = (salonId: string) => {
    setSelectedSalons(prev => prev.filter(salon => salon.salonId !== salonId));
  };

  // Handle updating a salon
  const updateSalonInService = (salonData: { salonId: string; price: number; duration: number }) => {
    setSelectedSalons(prev => 
      prev.map(salon => 
        salon.salonId === salonData.salonId ? salonData : salon
      )
    );
  };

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
              onClick={backToServices}
              className="flex items-center gap-1"
            >
              <IconArrowLeft className="h-4 w-4" />
              <span className="hidden sm:inline">Назад</span>
            </Button>
        <h2 className="text-2xl md:text-3xl font-bold tracking-tight">Новая услуга</h2>
          </div>
        <p className="text-muted-foreground">
          Добавьте новую услугу в каталог
        </p>
      </div>
      </motion.div>

      <Tabs 
        value={activeTab}
        onValueChange={setActiveTab}
        className="w-full"
      >
        <TabsList className="grid w-full grid-cols-3">
          <TabsTrigger value="edit" className="data-[state=active]:bg-primary data-[state=active]:text-primary-foreground">Основное</TabsTrigger>
          <TabsTrigger value="salons" disabled={!canProceedToSalons} className={!canProceedToSalons ? "cursor-not-allowed opacity-50" : ""}>Салоны</TabsTrigger>
          <TabsTrigger value="employees" disabled={!canProceedToEmployees} className={!canProceedToEmployees ? "cursor-not-allowed opacity-50" : ""}>Сотрудники</TabsTrigger>
        </TabsList>
        
        <TabsContent value="edit">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center">
                <IconScissors className="mr-2" size={20} />
                Информация об услуге
              </CardTitle>
              <CardDescription>
                Заполните информацию о новой услуге
              </CardDescription>
            </CardHeader>
            <CardContent>
              <Form {...form}>
                <form id="service-form" className="space-y-6">
                  {/* Скрытый input для загрузки изображения */}
                  <input
                    type="file"
                    ref={fileInputRef}
                    className="hidden"
                    accept="image/*"
                    onChange={handleImageUpload}
                  />
                  
                  <div className="flex flex-col xl:flex-row gap-8">
                    {/* Левая колонка: изображение */}
                    <motion.div 
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      transition={{ delay: 0.2, duration: 0.4 }}
                      className="w-full xl:w-[20%] flex flex-col items-center space-y-4"
                    >
                      <FormField
                        control={form.control}
                        name="image"
                        render={({ field }) => (
                          <FormItem className="w-full">
                            <FormLabel className="flex justify-center text-center mb-2">
                              Изображение услуги
                            </FormLabel>
                            <FormControl>
                              <div className="space-y-4 pt-2">
                                <AnimatePresence mode="wait">
                                  {!previewImage && !field.value && (
                                    <motion.div 
                                      initial={{ opacity: 0, y: 10 }}
                                      animate={{ opacity: 1, y: 0 }}
                                      exit={{ opacity: 0, scale: 0.95 }}
                                      transition={{ duration: 0.2 }}
                                      className="border-2 border-dashed rounded-lg p-6 flex flex-col items-center justify-center gap-2 cursor-pointer hover:bg-muted/50 transition-colors"
                                      onClick={triggerFileInput}
                                      whileHover={{ scale: 1.01 }}
                                      whileTap={{ scale: 0.99 }}
                                    >
                                      <motion.div
                                        animate={{ 
                                          opacity: [0.4, 0.6, 0.4],
                                          scale: [1, 1.05, 1],
                                        }}
                                        transition={{
                                          duration: 3,
                                          repeat: Infinity,
                                          repeatType: "reverse"
                                        }}
                                      >
                                        <IconPhoto className="h-12 w-12 text-muted-foreground" />
                                      </motion.div>
                                      <p className="text-sm text-muted-foreground text-center">Кликните для добавления изображения или перетащите файл</p>
                                    </motion.div>
                                  )}
                                  
                                  {(previewImage || field.value) && (
                                    <motion.div 
                                      initial={{ opacity: 0, y: 10 }}
                                      animate={{ opacity: 1, y: 0 }}
                                      exit={{ opacity: 0, y: -10 }}
                                      className="relative border rounded-lg overflow-hidden max-w-md mx-auto"
                                    >
                                      <div className="relative aspect-square w-full max-h-[400px]">
                                        <Image
                                          src={previewImage || field.value || ''}
                                          alt="Preview"
                                          className="object-cover"
                                          fill
                                        />
                                      </div>
                                      <motion.div
                                        initial={{ opacity: 0 }}
                                        animate={{ opacity: 1 }}
                                        transition={{ delay: 0.2 }}
                                        whileHover={{ scale: 1.05 }}
                                        whileTap={{ scale: 0.95 }}
                                        className="absolute top-2 right-2"
                                      >
                                        <Button
                                          type="button"
                                          variant="destructive"
                                          size="icon"
                                          className="h-8 w-8 rounded-full"
                                          onClick={handleRemoveImage}
                                        >
                                          <IconX className="h-4 w-4" />
                                        </Button>
                                      </motion.div>
                                    </motion.div>
                                  )}
                                </AnimatePresence>
                              </div>
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                    </motion.div>

                    {/* Правая колонка: остальные поля */}
                    <motion.div 
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      transition={{ delay: 0.3, duration: 0.4 }}
                      className="w-full xl:w-[80%] grid grid-cols-1 md:grid-cols-2 gap-6"
                    >
                      <FormField
                        control={form.control}
                        name="name"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>Название услуги</FormLabel>
                            <FormControl>
                              <Input placeholder="Введите название услуги" {...field} />
                            </FormControl>
                            <FormDescription>
                              Введите название услуги, например &quot;Стрижка мужская&quot;
                            </FormDescription>
                            <FormMessage />
                          </FormItem>
                        )}
                      />

                      <FormField
                        control={form.control}
                        name="categoryId"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>Категория услуги</FormLabel>
                            <Select
                              value={field.value}
                              onValueChange={field.onChange}
                            >
                              <FormControl>
                                <SelectTrigger>
                                  <SelectValue placeholder="Выберите категорию" />
                                </SelectTrigger>
                              </FormControl>
                              <SelectContent>
                                <SelectItem value="none">Без категории</SelectItem>
                                {categories.map((category) => (
                                  <SelectItem key={category.id} value={category.id}>
                                    <div className="flex items-center gap-2">
                                      {category.iconName && (
                                        <IconDisplay name={category.iconName} className="h-4 w-4" />
                                      )}
                                      <span>{category.name}</span>
                                    </div>
                                  </SelectItem>
                                ))}
                              </SelectContent>
                            </Select>
                            <FormDescription>
                              Выберите категорию для услуги
                            </FormDescription>
                            <FormMessage />
                          </FormItem>
                        )}
                      />

                      <FormField
                        control={form.control}
                        name="description"
                        render={({ field }) => (
                          <FormItem className="md:col-span-2">
                            <FormLabel>Описание услуги</FormLabel>
                            <FormControl>
                              <Textarea
                                placeholder="Опишите услугу, особенности и преимущества"
                                rows={5}
                                {...field}
                              />
                            </FormControl>
                            <FormDescription>
                              Подробное описание услуги, которое будет видно клиентам
                            </FormDescription>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                    </motion.div>
                  </div>

                  <div className="flex justify-end space-x-4 pt-4">
                    <Button 
                      type="button" 
                      variant="outline" 
                      onClick={backToServices} 
                      disabled={loading}
                    >
                      Отмена
                    </Button>
                    <Button 
                      type="button"
                      onClick={goToSalonsTab}
                      disabled={!canProceedToSalons}
                    >
                      Далее
                    </Button>
                  </div>
                </form>
              </Form>
            </CardContent>
          </Card>
        </TabsContent>
        
        <TabsContent value="salons">
          <Card>
            <CardHeader className="pb-6">
              <CardTitle className="flex items-center">
                <IconHome className="mr-2" size={20} />
                Салоны
              </CardTitle>
              <CardDescription>
                Управление доступностью услуги в разных салонах
              </CardDescription>
            </CardHeader>
            <CardContent>
              <ServiceSalonsManager 
                serviceId={createdServiceId || "new"}
                defaultPrice={basePrice}
                defaultDuration={baseDuration}
                onSalonsChange={handleSalonsChange}
                initialSalons={selectedSalons}
              />

              <div className="flex justify-end space-x-4 pt-4">
                <Button 
                  type="button" 
                  variant="outline" 
                  onClick={() => setActiveTab("edit")}
                >
                  Назад
                </Button>
                <Button 
                  type="button" 
                  onClick={goToEmployeesTab}
                  disabled={!canProceedToEmployees}
                >
                  Далее
                </Button>
              </div>
            </CardContent>
          </Card>
        </TabsContent>
        
        <TabsContent value="employees">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center">
                <IconUsers className="mr-2" size={20} />
                Сотрудники
              </CardTitle>
              <CardDescription>
                Управление мастерами, предоставляющими эту услугу
              </CardDescription>
            </CardHeader>
            <CardContent>
              {selectedSalons.length === 0 ? (
                <div className="text-center p-6">
                  <p className="text-muted-foreground">Сначала добавьте хотя бы один салон</p>
                </div>
              ) : (
                <>
                  <ServiceEmployeesManager 
                    serviceId="new"
                    serviceName={form.watch("name") || "Новая услуга"}
                    onEmployeesChange={handleEmployeesChange}
                    selectedSalonId={selectedSalons.length > 0 ? selectedSalons[0].salonId : undefined}
                  />
              
                  <div className="flex justify-end space-x-4 pt-4">
                    <Button 
                      type="button" 
                      variant="outline" 
                      onClick={() => setActiveTab("salons")}
                    >
                      Назад
                    </Button>
                    <Button 
                      type="button" 
                      onClick={form.handleSubmit(onSubmit)}
                      disabled={loading}
                    >
                      {loading ? (
                        <div className="flex items-center gap-2">
                          <motion.div 
                            animate={{ rotate: 360 }}
                            transition={{ duration: 1, repeat: Infinity, ease: "linear" }}
                            className="h-4 w-4 rounded-full border-2 border-current border-t-transparent"
                          />
                          <span>Создание...</span>
                        </div>
                      ) : "Создать услугу"}
                    </Button>
                  </div>
                </>
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
} 