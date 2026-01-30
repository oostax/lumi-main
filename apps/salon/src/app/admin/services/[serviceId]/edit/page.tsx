"use client";

import { useState, useEffect, useRef } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { z } from "zod";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { toast } from "sonner";
import { use } from "react";
import Image from "next/image";
import { 
  IconArrowLeft, 
  IconScissors, 
  IconHome,
  IconUpload,
  IconX,
  IconUsers
} from "@tabler/icons-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Form, FormControl, FormDescription, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { ServiceEmployeesManager } from "@/components/admin/service-employees-manager";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { IconDisplay } from "@/components/admin/icon-selector";
import ServiceSalonsManager from "@/components/admin/service-salons-manager";

// Схема валидации для услуги
const serviceSchema = z.object({
  name: z.string().min(2, "Название должно содержать не менее 2 символов"),
  description: z.string().optional(),
  categoryId: z.string().optional(),
  image: z.string().optional().nullable(),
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

// Интерфейс для услуги
interface Service {
  id: string;
  name: string;
  description: string | null;
  duration: number;
  price: number;
  category: string | { id: string; name: string } | null;
  image: string | null;
  salonId: string;
  salon: {
    id: string;
    name: string;
    address?: string;
  };
}

interface PageParams {
  serviceId: string;
}

// Define the props type that Next.js expects
type PageParamsPageProps = {
  params: Promise<PageParams>;
}

// Define the params type that Next.js expects
type ServicePageProps = {
  params: Promise<PageParams>;
}

export default function EditServicePage(props: ServicePageProps) {
  const { params } = props;
  const serviceId = use(params).serviceId;
  
  const router = useRouter();
  const searchParams = useSearchParams();
  const showEmployees = searchParams?.get('showEmployees') === 'true';
  const showSalons = searchParams?.get('showSalons') === 'true';
  const [loading, setLoading] = useState(false);
  const [salons, setSalons] = useState<Salon[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [isLoadingSalons, setIsLoadingSalons] = useState(true);
  const [isLoadingCategories, setIsLoadingCategories] = useState(true);
  const [isLoadingService, setIsLoadingService] = useState(true);
  const [service, setService] = useState<Service | null>(null);
  const [activeTab, setActiveTab] = useState<string>(
    showEmployees ? "employees" : (showSalons ? "salons" : "edit")
  );
  const [imageUrl, setImageUrl] = useState<string | null>(null);
  const [uploadingImage, setUploadingImage] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Инициализация формы
  const form = useForm<FormValues>({
    resolver: zodResolver(serviceSchema),
    defaultValues: {
      name: "",
      description: "",
      categoryId: "",
      image: null,
    },
  });

  // Форматирование цены
  const formatCurrency = (price: number) => {
    return new Intl.NumberFormat('ru-RU', {
      style: 'currency',
      currency: 'RUB',
      maximumFractionDigits: 0,
    }).format(price);
  };

  // Получение текущего салона
  const getCurrentSalon = () => {
    if (!service || !salons.length) return null;
    
    return salons.find(salon => salon.id === service.salonId);
  };

  // Обработка загрузки изображения
  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    // Проверка типа файла
    if (!file.type.startsWith('image/')) {
      toast.error('Пожалуйста, загрузите изображение');
      return;
    }

    // Максимальный размер файла - 5 МБ
    if (file.size > 5 * 1024 * 1024) {
      toast.error('Изображение не должно превышать 5 МБ');
      return;
    }

    setUploadingImage(true);

    try {
      // Создаем FormData
      const formData = new FormData();
      formData.append('file', file);

      // Отправляем на сервер
      const response = await fetch('/api/upload', {
        method: 'POST',
        body: formData,
      });

      if (!response.ok) {
        throw new Error('Ошибка при загрузке изображения');
      }

      const data = await response.json();
      
      // Устанавливаем URL изображения
      setImageUrl(data.url);
      
      // Устанавливаем значение в форму с пометкой о "грязном" состоянии полей,
      // чтобы кнопка сохранения активировалась
      form.setValue('image', data.url, { 
        shouldDirty: true,
        shouldTouch: true,
        shouldValidate: true
      });
      
      toast.success('Изображение успешно загружено');
    } catch (error) {
      console.error('Ошибка при загрузке изображения:', error);
      toast.error('Не удалось загрузить изображение');
    } finally {
      setUploadingImage(false);
    }
  };

  // Удаление изображения
  const handleRemoveImage = async () => {
    // Проверяем, есть ли что удалять
    if (!imageUrl) return;

    try {
      // Удаляем файл изображения с сервера
      const response = await fetch(`/api/upload/delete?fileUrl=${encodeURIComponent(imageUrl)}`, {
        method: 'DELETE',
      });

      if (!response.ok) {
        const error = await response.json();
        console.error('Ошибка при удалении файла:', error);
        // Продолжаем, даже если не удалось удалить файл с сервера
      } else {
        toast.success('Изображение удалено');
      }

      // Обновляем состояние независимо от результата удаления файла
      setImageUrl(null);
      // Устанавливаем значение null с пометкой о "грязном" состоянии
      form.setValue('image', null, { 
        shouldDirty: true,
        shouldTouch: true,
        shouldValidate: true
      });
    } catch (error) {
      console.error('Ошибка при удалении изображения:', error);
      // Если произошла ошибка при обращении к серверу, все равно удаляем изображение из формы
      setImageUrl(null);
      form.setValue('image', null, { 
        shouldDirty: true,
        shouldTouch: true,
        shouldValidate: true
      });
    }
  };

  // Функция для открытия диалога выбора файла
  const triggerFileInput = () => {
    fileInputRef.current?.click();
  };

  // Загрузка данных услуги
  useEffect(() => {
    const fetchService = async () => {
      try {
        setIsLoadingService(true);
        const response = await fetch(`/api/services/${serviceId}`);
        
        if (!response.ok) {
          throw new Error('Не удалось загрузить данные услуги');
        }
        
        const data = await response.json();
        setService(data);
        setImageUrl(data.image);
        
        // Установка значений формы
        form.reset({
          name: data.name || "",
          description: data.description || "",
          categoryId: typeof data.category === 'object' ? data.category?.id : data.category || "none",
          image: data.image || null,
        });
      } catch (error) {
        console.error('Ошибка при загрузке данных услуги:', error);
        toast.error('Не удалось загрузить данные услуги');
      } finally {
        setIsLoadingService(false);
      }
    };

    if (serviceId) {
      fetchService();
    }
  }, [serviceId, form]);

  // Загрузка салонов и категорий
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
  }, []);

  // Отслеживание изменений формы
  const watchedFields = form.watch();
  
  // Кнопка возврата к списку услуг
  const backToServices = () => {
    router.push('/admin/services');
  };

  async function onSubmit(values: FormValues) {
    setLoading(true);

    try {
      // Отправляем значения формы
      const formData = {
        ...values,
        // Сохраняем текущий salonId услуги для API
        salonId: service?.salonId 
      };

      const response = await fetch(`/api/services/${serviceId}`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(formData),
      });

      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.error || "Ошибка при обновлении услуги");
      }

      const updatedService = await response.json();
      toast.success("Услуга успешно обновлена!");
      
      // Обновляем локальные данные услуги
      setService(updatedService);
      
      // Переключаемся на вкладку салонов после сохранения
      setActiveTab("salons");
      
    } catch (error) {
      console.error(error);
      toast.error(error instanceof Error ? error.message : "Ошибка при обновлении услуги");
    } finally {
      setLoading(false);
    }
  }

  // Поддержка для ввода файла изображения
  const inputFile = (
    <input
      type="file"
      ref={fileInputRef}
      style={{ display: 'none' }}
      onChange={handleImageUpload}
      accept="image/*"
    />
  );

  return (
    <div className="container py-6">
      {/* Верхняя навигация */}
      <div className="flex items-center mb-4">
        <Button
          variant="ghost"
          size="sm"
          onClick={backToServices}
          className="mr-2"
        >
          <IconArrowLeft size={16} />
        </Button>
        <h1 className="text-xl font-semibold">Редактирование услуги</h1>
      </div>
      
      {/* Основной контент */}
      <div className="grid gap-6">
        {isLoadingService ? (
          // Загрузка
          <div className="flex justify-center items-center p-8">
            <div className="animate-spin h-8 w-8 border-4 border-primary border-t-transparent rounded-full"></div>
          </div>
        ) : (
          <Tabs 
            value={activeTab} 
            onValueChange={setActiveTab}
            className="w-full"
          >
            <TabsList className="grid w-full grid-cols-3">
              <TabsTrigger value="edit">Основное</TabsTrigger>
              <TabsTrigger value="salons">Салоны</TabsTrigger>
              <TabsTrigger value="employees">Сотрудники</TabsTrigger>
            </TabsList>
            
            {/* Вкладка основной информации */}
            <TabsContent value="edit">
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center">
                    <IconScissors className="mr-2" size={20} />
                    Данные услуги
                  </CardTitle>
                  <CardDescription>
                    Заполните основную информацию об услуге
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <Form {...form}>
                    <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
                      {/* Изображение услуги */}
                      <FormItem>
                        <FormLabel>Изображение услуги</FormLabel>
                        <div className="mt-2">
                          {imageUrl ? (
                            <div className="relative w-full h-48 md:h-80 rounded-md overflow-hidden border">
                              <Image
                                src={imageUrl}
                                alt="Preview"
                                fill
                                className="object-cover"
                              />
                              <Button
                                type="button"
                                variant="destructive"
                                size="icon"
                                className="absolute top-2 right-2"
                                onClick={handleRemoveImage}
                                disabled={uploadingImage}
                              >
                                <IconX size={16} />
                              </Button>
                            </div>
                          ) : (
                            <Button
                              type="button"
                              variant="outline"
                              onClick={triggerFileInput}
                              className="w-full h-48 md:h-80 flex flex-col items-center justify-center border-dashed"
                              disabled={uploadingImage}
                            >
                              {uploadingImage ? (
                                <>
                                  <div className="animate-spin h-6 w-6 border-2 border-primary border-t-transparent rounded-full mb-2"></div>
                                  <p>Загрузка...</p>
                                </>
                              ) : (
                                <>
                                  <IconUpload size={24} className="mb-2" />
                                  <p>Нажмите для загрузки изображения</p>
                                </>
                              )}
                            </Button>
                          )}
                          {inputFile}
                        </div>
                        <FormDescription>
                          Загрузите изображение для услуги. Рекомендуемый размер: 800x600 пикселей.
                        </FormDescription>
                      </FormItem>
                      
                      {/* Название услуги */}
                      <FormField
                        control={form.control}
                        name="name"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>Название услуги</FormLabel>
                            <FormControl>
                              <Input placeholder="Введите название услуги" {...field} />
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                      
                      {/* Описание */}
                      <FormField
                        control={form.control}
                        name="description"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>Описание</FormLabel>
                            <FormControl>
                              <Textarea 
                                placeholder="Введите описание услуги"
                                {...field}
                                value={field.value || ""}
                              />
                            </FormControl>
                            <FormDescription>
                              Краткое описание услуги для клиентов
                            </FormDescription>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                      
                      {/* Категория */}
                      <FormField
                        control={form.control}
                        name="categoryId"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>Категория</FormLabel>
                            <Select
                              onValueChange={field.onChange}
                              value={field.value || "none"}
                              defaultValue="none"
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
                                    <div className="flex items-center">
                                      {category.iconName && (
                                        <IconDisplay name={category.iconName} className="mr-2" />
                                      )}
                                      {category.name}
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

                      {/* Кнопки действий */}
                      <div className="flex items-center justify-end space-x-4 pt-4">
                        <Button
                          type="button"
                          variant="outline"
                          onClick={backToServices}
                        >
                          Отмена
                        </Button>
                        <Button
                          type="submit"
                          disabled={!form.formState.isDirty || loading}
                        >
                          {loading ? (
                            <>
                              <div className="mr-2 animate-spin h-4 w-4 border-2 border-white border-t-transparent rounded-full"></div>
                              Сохранение...
                            </>
                          ) : (
                            "Сохранить"
                          )}
                        </Button>
                      </div>
                    </form>
                  </Form>
                </CardContent>
              </Card>
            </TabsContent>
            
            {/* Вкладка салонов */}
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
                  {service ? (
                    <ServiceSalonsManager 
                      serviceId={service.id} 
                      defaultPrice={service.price} 
                      defaultDuration={service.duration} 
                    />
                  ) : (
                    <div className="text-center p-4 text-muted-foreground">
                      Сохраните услугу для управления салонами
                    </div>
                  )}
                </CardContent>
              </Card>
            </TabsContent>
            
            {/* Вкладка сотрудников */}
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
                  {service ? (
                    <ServiceEmployeesManager 
                      serviceId={service.id} 
                      serviceName={service.name}
                      selectedSalonId={service.salonId}
                    />
                  ) : (
                    <div className="text-center p-4 text-muted-foreground">
                      Сохраните услугу для управления мастерами
                    </div>
                  )}
                </CardContent>
              </Card>
            </TabsContent>
          </Tabs>
        )}
      </div>
    </div>
  );
}