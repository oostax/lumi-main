"use client";

import { useState, useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import { z } from "zod";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { toast } from "sonner";
import { use } from "react";
import Image from "next/image";
import { motion } from "framer-motion";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Form, FormControl, FormDescription, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { Textarea } from "@/components/ui/textarea";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { IconArrowLeft, IconUpload, IconX, IconUser, IconBuildingStore, IconCalendar } from "@tabler/icons-react";

// Схема валидации для сотрудника
const employeeSchema = z.object({
  name: z.string().min(2, "Имя должно содержать не менее 2 символов"),
  email: z.string().email("Введите корректный email").nullable().optional(),
  phone: z.string().min(5, "Телефон должен содержать не менее 5 символов").nullable().optional(),
  position: z.string().min(2, "Должность должна содержать не менее 2 символов"),
  bio: z.string().nullable().optional(),
  salonId: z.string().min(1, "ID салона обязателен"),
  image: z.string().nullable().optional(),
  commission: z.coerce.number().min(0, "Комиссия не может быть отрицательной").default(0),
});

type FormValues = z.infer<typeof employeeSchema>;

// Интерфейс для сотрудника
interface Employee {
  id: string;
  name: string;
  email: string | null;
  phone: string | null;
  position: string;
  bio: string | null;
  salonId: string;
  image: string | null;
  commission: number;
}

interface EmployeeParams {
  employeeId: string;
}

// Define the params type that Next.js expects
type PageParams = {
  params: Promise<EmployeeParams>;
}


// Импортируем наши новые компоненты
import EmployeeSalonsManager from "@/components/admin/employee-salons-manager";
import { EmployeeScheduleComplete } from "@/components/admin/employee-schedule-complete";
import EmployeeEditWizard from "@/components/admin/employee-edit-wizard";

export default function EditEmployeePage(props: PageParams) {
  const { params } = props;
  const employeeId = use(params).employeeId;
  
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [isLoadingEmployee, setIsLoadingEmployee] = useState(true);
  const [employee, setEmployee] = useState<Employee | null>(null);
  const [imageUrl, setImageUrl] = useState<string | null>(null);
  const [uploadingImage, setUploadingImage] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [activeTab, setActiveTab] = useState<string>("info");
  const [useWizard, setUseWizard] = useState(false);
  
  // Чтение параметра tab из URL при загрузке компонента
  useEffect(() => {
    const searchParams = new URLSearchParams(window.location.search);
    const tabParam = searchParams.get('tab');
    
    if (tabParam) {
      setActiveTab(tabParam);
    }
  }, []);
  

  // Инициализация формы
  const form = useForm<FormValues>({
    resolver: zodResolver(employeeSchema) as any,
    defaultValues: {
      name: "",
      email: null,
      phone: null,
      position: "",
      bio: null,
      salonId: "",
      image: null,
      commission: 0,
    },
    mode: "onChange",
  });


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
        const errorData = await response.json();
        console.error('Upload error:', errorData);
        throw new Error('Ошибка при загрузке изображения');
      }

      const data = await response.json();
      console.log('Upload response:', data);
      
      if (!data.url) {
        throw new Error('URL изображения не получен от сервера');
      }
      
      // Устанавливаем URL изображения
      setImageUrl(data.url);
      
      // Устанавливаем значение в форму с пометкой о "грязном" состоянии полей
      form.setValue('image', data.url, { 
        shouldDirty: true,
        shouldTouch: true,
        shouldValidate: true
      });
      
      toast.success('Фото успешно загружено');
    } catch (error) {
      console.error('Ошибка при загрузке изображения:', error);
      toast.error(error instanceof Error ? error.message : 'Не удалось загрузить изображение');
    } finally {
      setUploadingImage(false);
    }
  };

  // Удаление изображения
  const handleRemoveImage = async () => {
    // Проверяем, есть ли что удалять
    if (!imageUrl) return;

    try {
      if (imageUrl.startsWith('http')) {
        // Удаляем файл изображения с сервера только если это реальный URL
        const response = await fetch(`/api/upload/delete?fileUrl=${encodeURIComponent(imageUrl)}`, {
          method: 'DELETE',
        });

        if (!response.ok) {
          const error = await response.json();
          console.error('Ошибка при удалении файла:', error);
        } else {
          toast.success('Фото удалено');
        }
      }

      // Обновляем состояние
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

  // Загрузка данных сотрудника
  useEffect(() => {
    const fetchEmployee = async () => {
      try {
        setIsLoadingEmployee(true);
        const response = await fetch(`/api/employees/${employeeId}`);
        
        if (!response.ok) {
          throw new Error('Не удалось загрузить данные сотрудника');
        }
        
        const data = await response.json();
        setEmployee(data);
        setImageUrl(data.image);
        
        // Установка значений формы
        form.reset({
          name: data.name || "",
          email: data.email,
          phone: data.phone,
          position: data.position || "",
          bio: data.bio,
          salonId: data.salonId || "",
          image: data.image,
          commission: data.commission || 0,
        });
      } catch (error) {
        console.error('Ошибка при загрузке данных сотрудника:', error);
        toast.error('Не удалось загрузить данные сотрудника');
      } finally {
        setIsLoadingEmployee(false);
      }
    };

    if (employeeId) {
      fetchEmployee();
    }
  }, [employeeId, form]);



  // В функции onSubmit, обрабатываем отправку формы
  async function onSubmit(values: FormValues) {
    console.log('Submitting form with values:', values);
    setLoading(true);

    try {
      // Make sure employee exists before accessing its properties
      if (!employee) {
        toast.error("Данные сотрудника не найдены");
        setLoading(false);
        return;
      }

      // Подготовка данных для отправки
      const payload = {
        name: values.name,
        position: values.position,
        // Use the employee's existing salonId since the field has been removed from the form
        salonId: employee.salonId,
        email: values.email === '' || values.email === undefined ? null : values.email,
        phone: values.phone === '' || values.phone === undefined ? null : values.phone,
        bio: values.bio === '' || values.bio === undefined ? null : values.bio,
        image: values.image === '' || values.image === undefined ? null : values.image,
        commission: values.commission,
      };


      const response = await fetch(`/api/employees/${employeeId}`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(payload),
        cache: 'no-store'
      });

      console.log('Response status:', response.status);
      
      const responseData = await response.json();
      console.log('API response:', responseData);

      if (!response.ok) {
        const errorData = responseData;
        console.error('API error response:', errorData);
        
        // Добавляем более детальную информацию об ошибке
        if (errorData.details) {
          console.error('Validation details:', JSON.stringify(errorData.details, null, 2));
          
          // Показываем пользователю более информативное сообщение
          let errorMessage = "Ошибка валидации данных: ";
          if (errorData.details._errors) {
            errorMessage += errorData.details._errors.join(", ");
          } else {
            // Собираем ошибки из всех полей
            Object.keys(errorData.details).forEach(key => {
              if (errorData.details[key]?._errors?.length) {
                errorMessage += `${key}: ${errorData.details[key]._errors.join(", ")}. `;
              }
            });
          }
          throw new Error(errorMessage);
        }
        
        throw new Error(errorData.error || "Ошибка при обновлении сотрудника");
      }

      toast.success("Сотрудник успешно обновлен!");
      
      // Небольшая задержка перед перенаправлением для того, чтобы пользователь увидел сообщение
      setTimeout(() => {
        router.push('/admin/employees');
        router.refresh();
      }, 1500);
    } catch (error) {
      console.error('Form submission error:', error);
      toast.error(error instanceof Error ? error.message : "Ошибка при обновлении сотрудника");
    } finally {
      setLoading(false);
    }
  }


  // Animation variants
  const fadeIn = {
    hidden: { opacity: 0, y: -20 },
    visible: { 
      opacity: 1, 
      y: 0,
      transition: { duration: 0.5 }
    }
  };

  const formAnimation = {
    hidden: { opacity: 0 },
    visible: {
      opacity: 1,
      transition: {
        staggerChildren: 0.1
      }
    }
  };

  const formItemAnimation = {
    hidden: { opacity: 0, y: 20 },
    visible: { 
      opacity: 1, 
      y: 0,
      transition: { duration: 0.4 }
    }
  };

  const cardAnimation = {
    hidden: { opacity: 0, scale: 0.98 },
    visible: { 
      opacity: 1, 
      scale: 1,
      transition: { duration: 0.5 }
    }
  };

  if (isLoadingEmployee) {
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

  if (!employee) {
    return (
      <motion.div 
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5 }}
        className="space-y-4 max-w-4xl mx-auto"
      >
        <h2 className="text-2xl md:text-3xl font-bold tracking-tight">Сотрудник не найден</h2>
        <p className="text-muted-foreground">
          Сотрудник с указанным ID не найден или произошла ошибка при загрузке данных.
        </p>
        <motion.div whileHover={{ scale: 1.05 }} whileTap={{ scale: 0.95 }}>
          <Button 
            onClick={() => router.push('/admin/employees')}
            className="flex items-center gap-2"
          >
            <IconArrowLeft className="h-4 w-4" />
            <span>Вернуться к списку врачей</span>
          </Button>
        </motion.div>
      </motion.div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Современный заголовок как на дашборде */}
      <motion.div 
        variants={fadeIn}
        initial="hidden"
        animate="visible"
        className="relative"
      >
        <div className="flex items-center gap-3 mb-6">
          <motion.div whileHover={{ scale: 1.05 }} whileTap={{ scale: 0.95 }}>
            <Button 
              variant="ghost" 
              size="icon"
              onClick={() => router.push('/admin/employees')}
              className="rounded-full hover:bg-primary/10"
            >
              <IconArrowLeft className="h-5 w-5" />
            </Button>
          </motion.div>
          <div className="flex-1">
            <h1 className="text-3xl md:text-4xl font-bold tracking-tight bg-gradient-to-r from-foreground to-foreground/70 bg-clip-text">
              {employee.name}
            </h1>
            <p className="text-sm text-muted-foreground mt-1">
              {employee.position || 'Врач'} • Редактирование профиля
            </p>
          </div>
        </div>
      </motion.div>

      <motion.div
        variants={cardAnimation}
        initial="hidden"
        animate="visible"
        transition={{ delay: 0.2 }}
      >
        {useWizard ? (
          <EmployeeEditWizard 
            employeeId={employeeId}
            onComplete={() => {
              toast.success("Настройка завершена!");
              router.push('/admin/employees');
              router.refresh();
            }}
          />
        ) : (
          <Tabs defaultValue={activeTab} className="w-full max-w-4xl mx-auto" onValueChange={(value) => {
          const url = new URL(window.location.href);
          url.searchParams.set('tab', value);
          window.history.pushState({}, '', url);
          setActiveTab(value);
        }}>
          <TabsList className="mb-4 grid grid-cols-3 w-full">
            <TabsTrigger value="info">Информация</TabsTrigger>
            <TabsTrigger value="salons">Клиники</TabsTrigger>
            <TabsTrigger value="schedule">Расписание</TabsTrigger>
          </TabsList>
          
          <TabsContent value="info">
            <Card className="w-full max-w-4xl mx-auto shadow-lg border-gray-200/60 bg-gradient-to-br from-white/95 to-gray-50/98 dark:from-gray-900/95 dark:to-gray-800/98">
              <CardContent className="pt-6">
                <Form {...form}>
                  <motion.form 
                    id="employee-form" 
                    onSubmit={form.handleSubmit(onSubmit)} 
                    className="space-y-6"
                    variants={formAnimation}
                    initial="hidden"
                    animate="visible"
                  >
                    {/* Фото врача - компактно вверху */}
                    <motion.div 
                      className="flex items-start gap-4 p-4 bg-gradient-to-r from-primary/5 to-transparent rounded-lg border border-primary/10"
                      variants={formItemAnimation}
                    >
                      <div className="relative w-20 h-20 bg-gradient-to-br from-primary/10 to-primary/5 rounded-lg overflow-hidden shadow-md border-2 border-primary/20 flex-shrink-0">
                        {imageUrl ? (
                          <>
                            <Image 
                              src={imageUrl} 
                              alt={form.getValues('name')}
                              layout="fill"
                              objectFit="cover"
                              className="rounded-lg"
                            />
                            <Button
                              type="button"
                              variant="destructive"
                              size="icon"
                              onClick={handleRemoveImage}
                              className="absolute -top-1 -right-1 h-6 w-6 rounded-full shadow-lg"
                            >
                              <IconX className="h-3 w-3" />
                            </Button>
                          </>
                        ) : (
                          <div className="flex items-center justify-center h-full">
                            <IconUser className="h-8 w-8 text-muted-foreground opacity-30" />
                          </div>
                        )}
                      </div>
                      <input
                        type="file"
                        accept="image/*"
                        onChange={handleImageUpload}
                        ref={fileInputRef}
                        className="hidden"
                      />
                      <div className="flex-1">
                        <h3 className="font-semibold text-sm mb-1">Фотография врача</h3>
                        <p className="text-xs text-muted-foreground mb-3">Рекомендуемый размер: 400x400px</p>
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={triggerFileInput}
                          disabled={uploadingImage}
                          className="bg-primary/5 border-primary/20 hover:bg-primary/10 hover:border-primary/30"
                        >
                          {uploadingImage ? (
                            <div className="h-3 w-3 animate-spin rounded-full border-2 border-current border-t-transparent mr-2"></div>
                          ) : (
                            <IconUpload className="h-3 w-3 mr-2" />
                          )}
                          <span className="text-xs font-medium">{imageUrl ? "Изменить" : "Загрузить"}</span>
                        </Button>
                      </div>
                    </motion.div>

                    {/* Основная информация */}
                    <motion.div 
                      className="space-y-4"
                      variants={formAnimation}
                    >
                      <div className="flex items-center gap-2 mb-4">
                        <div className="h-px flex-1 bg-gradient-to-r from-primary/20 to-transparent"></div>
                        <h3 className="text-sm font-semibold text-primary">Личные данные</h3>
                        <div className="h-px flex-1 bg-gradient-to-l from-primary/20 to-transparent"></div>
                      </div>
                      
                      <motion.div 
                        className="w-full"
                        variants={formAnimation}
                      >
                        <div className="grid grid-cols-1 gap-6">
                          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                            <motion.div variants={formItemAnimation}>
                              <FormField
                                control={form.control}
                                name="name"
                                render={({ field }) => {
                                  const nameParts = field.value?.split(' ') || ['', '', ''];
                                  const lastName = nameParts[0] || '';
                                  const firstName = nameParts[1] || '';
                                  const middleName = nameParts.slice(2).join(' ') || '';
                                  
                                  return (
                                    <FormItem>
                                      <FormLabel className="text-sm font-semibold">Фамилия</FormLabel>
                                      <FormControl>
                                        <Input 
                                          value={lastName}
                                          onChange={(e) => {
                                            const newName = [e.target.value, firstName, middleName].filter(Boolean).join(' ');
                                            field.onChange(newName);
                                          }}
                                          placeholder="Иванов" 
                                        />
                                      </FormControl>
                                      <FormMessage />
                                    </FormItem>
                                  );
                                }}
                              />
                            </motion.div>
                            <motion.div variants={formItemAnimation}>
                              <FormField
                                control={form.control}
                                name="name"
                                render={({ field }) => {
                                  const nameParts = field.value?.split(' ') || ['', '', ''];
                                  const lastName = nameParts[0] || '';
                                  const firstName = nameParts[1] || '';
                                  const middleName = nameParts.slice(2).join(' ') || '';
                                  
                                  return (
                                    <FormItem>
                                      <FormLabel className="text-sm font-semibold">Имя</FormLabel>
                                      <FormControl>
                                        <Input 
                                          value={firstName}
                                          onChange={(e) => {
                                            const newName = [lastName, e.target.value, middleName].filter(Boolean).join(' ');
                                            field.onChange(newName);
                                          }}
                                          placeholder="Сергей" 
                                        />
                                      </FormControl>
                                      <FormMessage />
                                    </FormItem>
                                  );
                                }}
                              />
                            </motion.div>
                            <motion.div variants={formItemAnimation}>
                              <FormField
                                control={form.control}
                                name="name"
                                render={({ field }) => {
                                  const nameParts = field.value?.split(' ') || ['', '', ''];
                                  const lastName = nameParts[0] || '';
                                  const firstName = nameParts[1] || '';
                                  const middleName = nameParts.slice(2).join(' ') || '';
                                  
                                  return (
                                    <FormItem>
                                      <FormLabel className="text-sm font-semibold">Отчество</FormLabel>
                                      <FormControl>
                                        <Input 
                                          value={middleName}
                                          onChange={(e) => {
                                            const newName = [lastName, firstName, e.target.value].filter(Boolean).join(' ');
                                            field.onChange(newName);
                                          }}
                                          placeholder="Петрович" 
                                        />
                                      </FormControl>
                                      <FormMessage />
                                    </FormItem>
                                  );
                                }}
                              />
                            </motion.div>
                          </div>

                          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                            <motion.div variants={formItemAnimation}>
                              <FormField
                                control={form.control}
                                name="position"
                                render={({ field }) => (
                                  <FormItem>
                                    <FormLabel className="text-sm font-semibold">Должность</FormLabel>
                                    <FormControl>
                                      <Input {...field} placeholder="Врач-терапевт" />
                                    </FormControl>
                                    <FormMessage />
                                  </FormItem>
                                )}
                              />
                            </motion.div>
                          </div>

                          {/* Секция: Контактная информация */}
                          <div className="flex items-center gap-2 mt-6 mb-4">
                            <div className="h-px flex-1 bg-gradient-to-r from-primary/20 to-transparent"></div>
                            <h3 className="text-sm font-semibold text-primary">Контактная информация</h3>
                            <div className="h-px flex-1 bg-gradient-to-l from-primary/20 to-transparent"></div>
                          </div>

                          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                            <motion.div variants={formItemAnimation}>
                              <FormField
                                control={form.control}
                                name="email"
                                render={({ field }) => (
                                  <FormItem>
                                    <FormLabel className="text-sm font-semibold">Email</FormLabel>
                                    <FormControl>
                                      <Input {...field} value={field.value || ''} placeholder="doctor@example.com" type="email" />
                                    </FormControl>
                                    <FormMessage />
                                  </FormItem>
                                )}
                              />
                            </motion.div>
                            <motion.div variants={formItemAnimation}>
                              <FormField
                                control={form.control}
                                name="phone"
                                render={({ field }) => (
                                  <FormItem>
                                    <FormLabel className="text-sm font-semibold">Телефон</FormLabel>
                                    <FormControl>
                                      <Input {...field} value={field.value || ''} placeholder="+7 (999) 123-45-67" type="tel" />
                                    </FormControl>
                                    <FormMessage />
                                  </FormItem>
                                )}
                              />
                            </motion.div>
                          </div>

                          {/* Секция: Дополнительная информация */}
                          <div className="flex items-center gap-2 mt-6 mb-4">
                            <div className="h-px flex-1 bg-gradient-to-r from-primary/20 to-transparent"></div>
                            <h3 className="text-sm font-semibold text-primary">Дополнительная информация</h3>
                            <div className="h-px flex-1 bg-gradient-to-l from-primary/20 to-transparent"></div>
                          </div>

                          <motion.div variants={formItemAnimation}>
                            <div className="bg-gradient-to-r from-primary/5 to-transparent rounded-lg p-4 border border-primary/10">
                              <div className="flex items-start space-x-3">
                                <IconBuildingStore className="h-5 w-5 text-primary mt-0.5" />
                                <div>
                                  <p className="text-sm font-semibold mb-1">Управление клиниками</p>
                                  <p className="text-xs text-muted-foreground">
                                    Клиники, в которых работает врач, настраиваются во вкладке &quot;Клиники&quot;
                                  </p>
                                </div>
                              </div>
                            </div>
                          </motion.div>

                          <motion.div variants={formItemAnimation}>
                            <FormField
                              control={form.control}
                              name="bio"
                              render={({ field }) => (
                                <FormItem>
                                  <FormLabel className="text-sm font-semibold">Биография</FormLabel>
                                  <FormControl>
                                    <Textarea
                                      placeholder="Расскажите о враче, его опыте и квалификации..."
                                      className="min-h-32 resize-none"
                                      {...field}
                                      value={field.value || ''}
                                    />
                                  </FormControl>
                                  <FormMessage />
                                </FormItem>
                              )}
                            />
                          </motion.div>

                          <motion.div variants={formItemAnimation}>
                            <FormField
                              control={form.control}
                              name="commission"
                              render={({ field }) => (
                                <FormItem>
                                  <FormLabel className="text-sm font-semibold">Комиссия (%)</FormLabel>
                                  <FormControl>
                                    <Input 
                                      type="number" 
                                      placeholder="0" 
                                      min={0}
                                      max={100}
                                      {...field} 
                                      value={field.value || ''}
                                    />
                                  </FormControl>
                                  <FormDescription className="text-xs">
                                    Процент комиссии от выручки (0-100%)
                                  </FormDescription>
                                  <FormMessage />
                                </FormItem>
                              )}
                            />
                          </motion.div>
                        </div>
                      </motion.div>
                    </motion.div>

                    <motion.div 
                      className="flex flex-col sm:flex-row justify-end gap-4"
                      variants={formItemAnimation}
                    >
                      <motion.div whileHover={{ scale: 1.05 }} whileTap={{ scale: 0.95 }} className="w-full sm:w-auto">
                        <Button
                          type="submit"
                          disabled={loading}
                          onClick={(e) => {
                            // Дополнительная страховка - вызовем handleSubmit напрямую
                            if (!loading) {
                              e.preventDefault();
                              console.log("Submit button clicked");
                              const formValues = form.getValues();
                              console.log("Current form values:", formValues);
                              onSubmit(formValues);
                            }
                          }}
                          className="w-full sm:w-auto"
                        >
                          {loading ? (
                            <div className="flex items-center gap-2">
                              <div className="h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent"></div>
                              <span>Сохранение...</span>
                            </div>
                          ) : "Сохранить изменения"}
                        </Button>
                      </motion.div>
                      
                      <motion.div whileHover={{ scale: 1.05 }} whileTap={{ scale: 0.95 }} className="w-full sm:w-auto">
                        <Button
                          type="button"
                          variant="outline"
                          onClick={() => router.push('/admin/employees')}
                          className="w-full sm:w-auto"
                        >
                          Отмена
                        </Button>
                      </motion.div>
                    </motion.div>
                  </motion.form>
                </Form>
              </CardContent>
            </Card>
          </TabsContent>
          
          <TabsContent value="salons">
            <motion.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5 }}
            >
              <EmployeeSalonsManager employeeId={employeeId} />
            </motion.div>
          </TabsContent>
          
          <TabsContent value="schedule">
            {activeTab === 'schedule' && (
              <motion.div
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.5 }}
              >
                <EmployeeScheduleComplete 
                  employeeId={employeeId}
                  salonId={employee.salonId}
                />
              </motion.div>
            )}
          </TabsContent>
        </Tabs>
        )}
      </motion.div>
    </div>
  );
} 