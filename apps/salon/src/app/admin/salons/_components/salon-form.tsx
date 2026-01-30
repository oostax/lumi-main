"use client";

import { useState, useRef, useEffect } from "react";
import { useRouter } from "next/navigation";
import { z } from "zod";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { toast } from "sonner";
import { PHONE_FORMAT, PHONE_PLACEHOLDER } from "@/lib/format-utils";
import Image from "next/image";
import { motion, AnimatePresence } from "framer-motion";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage, FormDescription } from "@/components/ui/form";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { IconX, IconUpload, IconBuildingSkyscraper } from "@tabler/icons-react";
import { useSiteSettings } from "@/components/site-settings-provider";
import { getIndustryConfig } from "@/lib/industry-config";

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
  hidden: { opacity: 0, y: 10 },
  visible: {
    opacity: 1,
    y: 0,
    transition: { duration: 0.3 }
  }
};

// Схема валидации для салона
const salonSchema = z.object({
  name: z.string().min(2, "Название должно содержать не менее 2 символов"),
  address: z.string().min(5, "Адрес должен содержать не менее 5 символов"),
  phone: z.string()
    .min(10, "Телефон должен содержать не менее 10 цифр")
    .refine(
      (value) => /^\+?[0-9()\- ]+$/.test(value), 
      "Телефон может содержать только цифры, скобки, дефисы и пробелы"
    ),
  email: z.string()
    .email("Введите корректный email")
    .refine(
      (value) => !value || (value.includes('@') && value.includes('.')), 
      "Email должен содержать @ и ."
    )
    .optional()
    .or(z.literal("")),
  description: z.string().optional().or(z.literal("")),
  image: z.string().nullable().optional(),
  features: z.array(z.string()).optional(),
  openingHours: z.record(z.string(), z.any()).optional().nullable(),
});

type FormValues = z.infer<typeof salonSchema>;

interface SalonFormProps {
  initialData?: any;
}

// Форматирование телефонного номера
const formatPhoneNumber = (value: string): string => {
  if (!value) return value;
  
  // Удаляем все нецифровые символы для обработки
  const phoneNumber = value.replace(/[^\d]/g, '');
  
  // Добавляем +7 в начало, если номер начинается с 9, 8 или 7 и имеет достаточную длину
  let formattedNumber = phoneNumber;
  if (phoneNumber.length > 0) {
    if (phoneNumber[0] === '8' || phoneNumber[0] === '7') {
      formattedNumber = phoneNumber.substring(1);
      if (formattedNumber.length > 0) {
        formattedNumber = `+7${formattedNumber}`;
      } else {
        formattedNumber = '+7';
      }
    } else if (phoneNumber[0] === '9' && phoneNumber.length > 9) {
      formattedNumber = `+7${phoneNumber}`;
    } else if (phoneNumber.length > 10) {
      formattedNumber = `+${phoneNumber}`;
    }
  }
  
  // Добавляем форматирование в соответствии с PHONE_FORMAT
  if (formattedNumber.startsWith('+7') && formattedNumber.length > 2) {
    const numbers = formattedNumber.substring(2);
    
    if (numbers.length > 0) {
      let formatted = '+7';
      
      if (numbers.length > 0) 
        formatted += '(';
      
      if (numbers.length > 0)
        formatted += numbers.substring(0, Math.min(3, numbers.length));
      
      if (numbers.length > 3)
        formatted += ')';
      
      if (numbers.length > 3)
        formatted += ' ' + numbers.substring(3, Math.min(6, numbers.length));
      
      if (numbers.length > 6)
        formatted += '-' + numbers.substring(6, Math.min(8, numbers.length));
      
      if (numbers.length > 8)
        formatted += '-' + numbers.substring(8, Math.min(10, numbers.length));
      
      return formatted;
    }
  }
  
  return formattedNumber;
};

// Export the SalonForm component
function SalonForm({ initialData }: SalonFormProps) {
  const router = useRouter();
  const { settings } = useSiteSettings();
  const industry = process.env.NEXT_PUBLIC_COMPANY_INDUSTRY || settings.industry || 'BEAUTY';
  const industryConfig = getIndustryConfig(industry);
  const { terminology } = industryConfig;
  
  const [loading, setLoading] = useState(false);
  const [imageUrl, setImageUrl] = useState<string | null>(initialData?.image || null);
  const [isImageChanged, setIsImageChanged] = useState(false);
  const [uploadingImage, setUploadingImage] = useState(false);
  const [featureInput, setFeatureInput] = useState('');
  const [features, setFeatures] = useState<string[]>(initialData?.features || []);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const formRef = useRef<HTMLFormElement>(null);
  
  // Добавляем состояние для вкладок
  const [activeTab, setActiveTab] = useState("info");
  const [formData, setFormData] = useState<unknown>(null);
  
  // Состояние для часов работы
  const [workingHours, setWorkingHours] = useState<Record<string, { isOpen: boolean, opening: string, closing: string }>>({
    monday: { isOpen: true, opening: "09:00", closing: "18:00" },
    tuesday: { isOpen: true, opening: "09:00", closing: "18:00" },
    wednesday: { isOpen: true, opening: "09:00", closing: "18:00" },
    thursday: { isOpen: true, opening: "09:00", closing: "18:00" },
    friday: { isOpen: true, opening: "09:00", closing: "18:00" },
    saturday: { isOpen: true, opening: "10:00", closing: "16:00" },
    sunday: { isOpen: false, opening: "10:00", closing: "16:00" }
  });
  
  // Название дней недели
  const dayNames: Record<string, string> = {
    monday: "Понедельник",
    tuesday: "Вторник",
    wednesday: "Среда",
    thursday: "Четверг",
    friday: "Пятница",
    saturday: "Суббота",
    sunday: "Воскресенье"
  };

  const form = useForm<FormValues>({
    resolver: zodResolver(salonSchema),
    defaultValues: initialData ? {
      ...initialData,
      email: initialData.email || "",
      description: initialData.description || "",
      image: initialData.image || null,
      features: initialData.features || [],
      phone: formatPhoneNumber(initialData.phone) || "",
    } : {
      name: "",
      address: "",
      phone: "",
      email: "",
      description: "",
      image: null,
      features: [],
    },
    mode: "onTouched", // Changed from onChange to onTouched to prevent immediate validation
  });

  // Отслеживаем изменения imageUrl
  useEffect(() => {
    // Проверяем, изменилось ли изображение по сравнению с исходным
    const originalImage = initialData?.image || null;
    setIsImageChanged(imageUrl !== originalImage);
    
    // Если изображение изменилось, это должно автоматически установить значение image в форме
    if (imageUrl !== originalImage) {
      form.setValue('image', imageUrl, { 
        shouldDirty: true,
        shouldTouch: true,
        shouldValidate: false // Changed to false to prevent triggering validation
      });
    }
  }, [imageUrl, initialData, form]);

  // Отслеживаем изменения imageUrl для принудительной валидации формы
  useEffect(() => {
    // Если форма уже инициализирована
    if (form) {
      // Преобразуем значение в форму
      form.setValue('image', imageUrl, { 
        shouldDirty: true,
        shouldTouch: true,
        shouldValidate: false // Changed to false to prevent triggering validation
      });
    }
  }, [imageUrl, form]);

  // Обработчик изменения номера телефона с форматированием
  const handlePhoneChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const value = e.target.value;
    const formattedValue = formatPhoneNumber(value);
    form.setValue('phone', formattedValue);
  };

  // Функция для сохранения телефона без форматирования
  const cleanPhoneNumber = (phone: string): string => {
    // Удаляем все, кроме цифр, оставляем только + в начале
    if (phone.startsWith('+')) {
      return '+' + phone.substring(1).replace(/\D/g, '');
    }
    return phone.replace(/\D/g, '');
  };

  // Добавим отладочную информацию
  useEffect(() => {
    console.log('Form state:', {
      isDirty: form.formState.isDirty,
      isImageChanged,
      isValid: form.formState.isValid,
      dirtyFields: form.formState.dirtyFields
    });
  }, [form.formState.isDirty, isImageChanged, form.formState.isValid, form.formState.dirtyFields]);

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
      
      // Устанавливаем значение в форму и принудительно помечаем форму как измененную
      form.setValue('image', data.url, { 
        shouldDirty: true,
        shouldTouch: true,
        shouldValidate: false
      });
      
      // Явно помечаем изображение как измененное
      setIsImageChanged(true);
      
      toast.success('Изображение успешно загружено');
    } catch (error) {
      console.error('Ошибка при загрузке изображения:', error);
      toast.error(error instanceof Error ? error.message : 'Не удалось загрузить изображение');
    } finally {
      setUploadingImage(false);
    }
  };

  // Удаление изображения
  const handleRemoveImage = async () => {
    if (!imageUrl) return;

    try {
      // Удаляем файл изображения с сервера
      const response = await fetch(`/api/upload/delete?fileUrl=${encodeURIComponent(imageUrl)}`, {
        method: 'DELETE',
      });

      if (!response.ok) {
        const error = await response.json();
        console.error('Ошибка при удалении файла:', error);
      } else {
        toast.success('Изображение удалено');
      }

      // Обновляем состояние независимо от результата удаления файла
      setImageUrl(null);
      // Устанавливаем значение null с пометкой о "грязном" состоянии
      form.setValue('image', null, { 
        shouldDirty: true,
        shouldTouch: true,
        shouldValidate: false
      });
      
      // Явно помечаем изображение как измененное
      setIsImageChanged(true);
    } catch (error) {
      console.error('Ошибка при удалении изображения:', error);
      // Если произошла ошибка при обращении к серверу, все равно удаляем изображение из формы
      setImageUrl(null);
      form.setValue('image', null, { 
        shouldDirty: true,
        shouldTouch: true,
        shouldValidate: false
      });
      
      // Явно помечаем изображение как измененное после ошибки
      setIsImageChanged(true);
    }
  };

  // Обработка нажатия на кнопку загрузки изображения
  const triggerFileInput = () => {
    fileInputRef.current?.click();
  };
  
  // Обработчик изменения статуса дня (открыт/закрыт)
  const handleDayStatusChange = (day: string, isOpen: boolean) => {
    setWorkingHours(prev => ({
      ...prev,
      [day]: {
        ...prev[day],
        isOpen
      }
    }));
  };

  // Обработчик изменения времени работы
  const handleTimeChange = (day: string, field: 'opening' | 'closing', value: string) => {
    setWorkingHours(prev => ({
      ...prev,
      [day]: {
        ...prev[day],
        [field]: value
      }
    }));
  };

  // Быстрые настройки для часов работы
  const applyToAllWeekdays = (opening: string, closing: string) => {
    const weekdays = ['monday', 'tuesday', 'wednesday', 'thursday', 'friday'];
    const weekends = ['saturday', 'sunday'];
    const updatedHours = { ...workingHours };
    
    weekdays.forEach(day => {
      updatedHours[day] = {
        isOpen: true,
        opening,
        closing
      };
    });
    
    // Отключаем выходные дни при применении стандартного расписания
    weekends.forEach(day => {
      updatedHours[day] = {
        ...updatedHours[day],
        isOpen: false
      };
    });
    
    setWorkingHours(updatedHours);
  };

  const applyToAllDays = (opening: string, closing: string) => {
    const allDays = ['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday'];
    const updatedHours = { ...workingHours };
    
    allDays.forEach(day => {
      updatedHours[day] = {
        isOpen: true,
        opening,
        closing
      };
    });
    
    setWorkingHours(updatedHours);
  };

  const applyToWeekends = (opening: string, closing: string) => {
    const weekend = ['saturday', 'sunday'];
    const updatedHours = { ...workingHours };
    
    weekend.forEach(day => {
      updatedHours[day] = {
        isOpen: true,
        opening,
        closing
      };
    });
    
    setWorkingHours(updatedHours);
  };

  const setAllClosed = () => {
    const allDays = ['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday'];
    const updatedHours = { ...workingHours };
    
    allDays.forEach(day => {
      updatedHours[day] = {
        ...updatedHours[day],
        isOpen: false
      };
    });
    
    setWorkingHours(updatedHours);
  };

  // Обработка перехода к настройке часов работы
  const handleNextStep = async () => {
    const isValid = await form.trigger();
    if (!isValid) {
      const errorFields = Object.keys(form.formState.errors);
      toast.error(`Пожалуйста, заполните обязательные поля: ${errorFields.join(', ')}`);
      return;
    }
    
    const values = form.getValues();
    setFormData(values);
    setActiveTab("hours");
  };

  // Обработка отправки формы
  const onSubmit = async (values: FormValues) => {
    setLoading(true);
    
    try {
      // Если есть значение телефона, очищаем его от форматирования перед отправкой
      if (values.phone) {
        values.phone = cleanPhoneNumber(values.phone);
      }
      
      const method = initialData ? 'PATCH' : 'POST';
      const url = initialData 
        ? `/api/salons/${initialData.id}` 
        : '/api/salons';

      // Обрабатываем случай, когда изображение не использовалось
      if (values.image === null || values.image === undefined) {
        delete values.image;
      }
      
      // Добавляем часы работы
      const payload = {
        ...values,
        openingHours: workingHours
      };

      console.log(`Sending ${method} request to ${url} with data:`, payload);

      const response = await fetch(url, {
        method,
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify(payload)
      });

      if (!response.ok) {
        const errorData = await response.json();
        console.error('Response error:', errorData);
        
        if (errorData._errors && errorData._errors.length) {
          throw new Error(errorData._errors.join(', '));
        } else {
          throw new Error(`Ошибка при сохранении ${terminology.location}`);
        }
      }

      toast.success(initialData ? `${terminology.location.charAt(0).toUpperCase() + terminology.location.slice(1)} обновлен!` : `${terminology.location.charAt(0).toUpperCase() + terminology.location.slice(1)} успешно создан!`);
      router.push('/admin/salons');
      router.refresh();
    } catch (error) {
      console.error('Form submission error:', error);
      toast.error(error instanceof Error ? error.message : `Ошибка при сохранении ${terminology.location}`);
    } finally {
      setLoading(false);
    }
  };

  // Простая функция отправки формы без сложной валидации
  const handleFinalSubmit = () => {
    console.log('Final submit from hours tab');
    
    // Получаем текущие данные формы
    const currentValues = form.getValues();
    
    // Проверяем валидность формы
    if (Object.keys(form.formState.errors).length > 0) {
      toast.error('Пожалуйста, исправьте ошибки в форме');
      setActiveTab("info");
      return;
    }
    
    // Отправляем данные с текущими значениями формы
    onSubmit({
      ...currentValues,
      openingHours: workingHours
    });
  };

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.4 }}
    >
      <Card className="w-full max-w-4xl mx-auto overflow-hidden">
        <motion.div
          initial={{ y: -20, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          transition={{ duration: 0.4 }}
        >
          <CardHeader>
            <CardTitle className="text-xl md:text-2xl">
              {initialData ? `Редактирование ${terminology.locationGenitive}` : `Создание ${terminology.locationGenitive}`}
            </CardTitle>
            <CardDescription>
              {initialData ? `Обновите информацию о ${terminology.locationGenitive}` : `Заполните информацию о новом ${terminology.locationGenitive}`}
            </CardDescription>
          </CardHeader>
        </motion.div>
        <CardContent>
          <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
            <TabsList className="mb-4 grid grid-cols-2">
              <TabsTrigger value="info">Основная информация</TabsTrigger>
              <TabsTrigger value="hours" disabled={!initialData && !formData}>Настройка часов работы</TabsTrigger>
            </TabsList>
            
            <TabsContent value="info">
              <Form {...form}>
                <motion.form 
                  ref={formRef} 
                  className="space-y-6"
                  variants={containerVariants}
                  initial="hidden"
                  animate="visible"
                  onSubmit={(e) => {
                    e.preventDefault();
                    if (initialData) {
                      // При редактировании напрямую отправляем текущие значения формы
                      const currentValues = form.getValues();
                      onSubmit({
                        ...currentValues,
                        openingHours: workingHours
                      });
                    } else {
                      handleNextStep();
                    }
                  }}
                >
                  <div className="flex flex-col lg:flex-row gap-6 mb-6">
                    {/* Левая колонка: изображение и загрузка */}
                    <motion.div 
                      className="w-full lg:w-1/3 flex flex-col items-center"
                      variants={itemVariants}
                    >
                      <motion.div 
                        className="relative w-full max-w-[250px] aspect-square bg-muted rounded-md overflow-hidden"
                        whileHover={{ scale: 1.02, boxShadow: '0 4px 12px rgba(0,0,0,0.1)' }}
                        transition={{ duration: 0.2 }}
                      >
                        <AnimatePresence>
                          {imageUrl ? (
                            <motion.div
                              key="image"
                              initial={{ opacity: 0 }}
                              animate={{ opacity: 1 }}
                              exit={{ opacity: 0 }}
                              className="w-full h-full"
                            >
                              <Image 
                                src={imageUrl} 
                                alt={form.getValues('name') || `Изображение ${terminology.locationGenitive}`}
                                layout="fill"
                                objectFit="cover"
                                className="rounded-md"
                              />
                              <motion.div
                                whileHover={{ scale: 1.1 }}
                                whileTap={{ scale: 0.9 }}
                              >
                                <Button
                                  type="button"
                                  variant="destructive"
                                  size="icon"
                                  onClick={handleRemoveImage}
                                  className="absolute top-2 right-2 h-8 w-8 rounded-full"
                                >
                                  <IconX className="h-4 w-4" />
                                </Button>
                              </motion.div>
                            </motion.div>
                          ) : (
                            <motion.div
                              key="placeholder"
                              initial={{ opacity: 0 }}
                              animate={{ opacity: 1 }}
                              exit={{ opacity: 0 }}
                              className="flex items-center justify-center h-full"
                            >
                              <IconBuildingSkyscraper className="h-16 w-16 text-muted-foreground opacity-20" />
                            </motion.div>
                          )}
                        </AnimatePresence>
                      </motion.div>
                      <input
                        type="file"
                        accept="image/*"
                        onChange={handleImageUpload}
                        ref={fileInputRef}
                        className="hidden"
                      />
                      <motion.div
                        whileHover={{ scale: 1.05 }}
                        whileTap={{ scale: 0.95 }}
                      >
                        <Button
                          type="button"
                          variant="outline"
                          onClick={triggerFileInput}
                          disabled={uploadingImage}
                          className="mt-4 flex items-center gap-2 w-full max-w-[250px]"
                        >
                          {uploadingImage ? (
                            <>
                              <div className="h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent" />
                              <span>Загрузка...</span>
                            </>
                          ) : (
                            <>
                              <IconUpload className="h-4 w-4" />
                              <span>{imageUrl ? "Изменить изображение" : "Загрузить изображение"}</span>
                            </>
                          )}
                        </Button>
                      </motion.div>
                      <p className="text-xs text-muted-foreground mt-2 text-center max-w-[250px]">
                        Рекомендуемый размер: 500x500px, JPG или PNG, до 5 МБ
                      </p>
                    </motion.div>
                    
                    {/* Правая колонка: основные данные */}
                    <motion.div 
                      className="w-full lg:w-2/3"
                      variants={itemVariants}
                    >
                      <motion.div 
                        className="grid grid-cols-1 gap-6 md:grid-cols-2"
                        variants={containerVariants}
                      >
                        <motion.div variants={itemVariants}>
                          <FormField
                            control={form.control}
                            name="name"
                            render={({ field }) => (
                              <FormItem>
                                <FormLabel>Название</FormLabel>
                                <FormControl>
                                  <Input placeholder={industryConfig.name} {...field} />
                                </FormControl>
                                <FormMessage />
                              </FormItem>
                            )}
                          />
                        </motion.div>

                        <motion.div variants={itemVariants}>
                          <FormField
                            control={form.control}
                            name="address"
                            render={({ field }) => (
                              <FormItem>
                                <FormLabel>Адрес</FormLabel>
                                <FormControl>
                                  <Input 
                                    placeholder="г. Москва, ул. Примерная, д. 1" 
                                    {...field} 
                                  />
                                </FormControl>
                                <FormMessage />
                              </FormItem>
                            )}
                          />
                        </motion.div>

                        <motion.div variants={itemVariants}>
                          <FormField
                            control={form.control}
                            name="phone"
                            render={({ field }) => (
                              <FormItem>
                                <FormLabel>Телефон</FormLabel>
                                <FormControl>
                                  <Input 
                                    placeholder="+7 (123) 456-78-90" 
                                    {...field} 
                                    onChange={(e) => handlePhoneChange(e)}
                                  />
                                </FormControl>
                                <FormDescription className="text-xs">
                                  Формат: {PHONE_FORMAT}
                                </FormDescription>
                                <FormMessage />
                              </FormItem>
                            )}
                          />
                        </motion.div>

                        <motion.div variants={itemVariants}>
                          <FormField
                            control={form.control}
                            name="email"
                            render={({ field }) => (
                              <FormItem>
                                <FormLabel>Email</FormLabel>
                                <FormControl>
                                  <Input type="email" placeholder="example@salon.com" {...field} />
                                </FormControl>
                                <FormMessage />
                              </FormItem>
                            )}
                          />
                        </motion.div>
                      </motion.div>

                      <motion.div 
                        variants={itemVariants}
                        className="mt-6"
                      >
                        <FormField
                          control={form.control}
                          name="description"
                          render={({ field }) => (
                            <FormItem>
                              <FormLabel>Описание</FormLabel>
                              <FormControl>
                                <textarea
                                  className="flex min-h-20 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50 resize-none"
                                  placeholder={`Опишите ${terminology.locationAccusative}`}
                                  rows={4}
                                  {...field}
                                />
                              </FormControl>
                              <FormDescription>
                                Добавьте описание {terminology.locationGenitive} для {terminology.clientsGenitive}
                              </FormDescription>
                              <FormMessage />
                            </FormItem>
                          )}
                        />
                      </motion.div>

                      <motion.div variants={itemVariants} className="space-y-6 mt-6">
                        <div className="space-y-4">
                          <FormLabel>Особенности {terminology.locationGenitive}</FormLabel>
                          <FormDescription>
                            Добавьте теги, которые будут отображаться в карточке {terminology.locationGenitive} (например: &quot;VIP-зона&quot;, &quot;Кофе-бар&quot;, &quot;Парковка&quot;)
                          </FormDescription>
                          
                          <div className="flex gap-2">
                            <Input
                              placeholder="Введите тег"
                              value={featureInput}
                              onChange={(e) => setFeatureInput(e.target.value)}
                              onKeyDown={(e) => {
                                if (e.key === 'Enter' && featureInput.trim()) {
                                  e.preventDefault();
                                  if (!features.includes(featureInput.trim())) {
                                    const newFeatures = [...features, featureInput.trim()];
                                    setFeatures(newFeatures);
                                    form.setValue('features', newFeatures, { shouldDirty: true });
                                  }
                                  setFeatureInput('');
                                }
                              }}
                            />
                            <Button
                              type="button"
                              variant="secondary"
                              onClick={() => {
                                if (featureInput.trim()) {
                                  if (!features.includes(featureInput.trim())) {
                                    const newFeatures = [...features, featureInput.trim()];
                                    setFeatures(newFeatures);
                                    form.setValue('features', newFeatures, { shouldDirty: true });
                                  }
                                  setFeatureInput('');
                                }
                              }}
                            >
                              Добавить
                            </Button>
                          </div>
                          
                          <div className="flex flex-wrap gap-2 mt-3">
                            {features.map((feature, index) => (
                              <div
                                key={index}
                                className="inline-flex items-center gap-1 px-3 py-1 rounded-full text-sm bg-primary/10 text-primary border border-primary/20"
                              >
                                {feature}
                                <button
                                  type="button"
                                  onClick={() => {
                                    const newFeatures = features.filter((_, i) => i !== index);
                                    setFeatures(newFeatures);
                                    form.setValue('features', newFeatures, { shouldDirty: true });
                                  }}
                                  className="text-primary/70 hover:text-primary transition-colors"
                                >
                                  <IconX size={14} />
                                </button>
                              </div>
                            ))}
                            {features.length === 0 && (
                              <p className="text-muted-foreground text-sm">Добавьте теги, чтобы они отображались в карточке {terminology.locationGenitive}</p>
                            )}
                          </div>
                        </div>
                      </motion.div>
                    </motion.div>
                  </div>

                  <motion.div 
                    variants={itemVariants}
                    className="flex justify-end space-x-4"
                  >
                    <Button 
                      type="submit"
                      disabled={loading}
                      className="flex items-center gap-2"
                    >
                      {loading && (
                        <div className="h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent"></div>
                      )}
                      {initialData ? "Сохранить изменения" : "Далее"}
                    </Button>
                  </motion.div>
                </motion.form>
              </Form>
            </TabsContent>
            
            <TabsContent value="hours">
              <motion.div
                variants={containerVariants}
                initial="hidden"
                animate="visible"
                className="space-y-6"
              >
                <motion.div 
                  variants={itemVariants}
                  className="bg-muted/40 p-4 rounded-lg mb-6"
                >
                  <h3 className="text-lg font-medium mb-3">Быстрые настройки</h3>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                    <motion.button
                      whileHover={{ scale: 1.02 }}
                      whileTap={{ scale: 0.98 }}
                      onClick={() => applyToAllWeekdays("09:00", "18:00")}
                      className="p-3 rounded-md border border-input bg-background hover:bg-accent hover:text-accent-foreground transition-colors"
                      type="button"
                    >
                      <div className="text-sm font-medium">Стандартное расписание</div>
                      <div className="text-xs text-muted-foreground mt-1">Пн-Пт: 9:00 - 18:00</div>
                    </motion.button>
                    
                    <motion.button
                      whileHover={{ scale: 1.02 }}
                      whileTap={{ scale: 0.98 }}
                      onClick={() => applyToAllDays("09:00", "21:00")}
                      className="p-3 rounded-md border border-input bg-background hover:bg-accent hover:text-accent-foreground transition-colors"
                      type="button"
                    >
                      <div className="text-sm font-medium">Расширенный график</div>
                      <div className="text-xs text-muted-foreground mt-1">Все дни: 9:00 - 21:00</div>
                    </motion.button>
                    
                    <motion.button
                      whileHover={{ scale: 1.02 }}
                      whileTap={{ scale: 0.98 }}
                      onClick={setAllClosed}
                      className="p-3 rounded-md border border-input bg-background hover:bg-accent hover:text-accent-foreground transition-colors"
                      type="button"
                    >
                      <div className="text-sm font-medium">Все закрыто</div>
                      <div className="text-xs text-muted-foreground mt-1">Установить все дни как закрытые</div>
                    </motion.button>
                  </div>
                </motion.div>

                <div className="bg-card rounded-lg overflow-hidden border">
                  <div className="bg-muted py-3 px-4 border-b">
                    <div className="hidden sm:grid grid-cols-12 font-medium text-sm text-muted-foreground">
                      <div className="col-span-3">День</div>
                      <div className="col-span-9">Часы работы</div>
                    </div>
                    <div className="sm:hidden text-center font-medium text-sm text-muted-foreground">
                      График работы
                    </div>
                  </div>
                  
                  <div className="divide-y">
                    {['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday'].map(day => (
                      <motion.div 
                        key={day} 
                        variants={itemVariants} 
                        className="grid grid-cols-12 gap-2 items-center py-4 px-4 hover:bg-muted/30 transition-colors"
                      >
                        <div className="col-span-12 sm:col-span-3 mb-2 sm:mb-0">
                          <p className="font-medium">{dayNames[day]}</p>
                        </div>
                        <div className="col-span-12 sm:col-span-9 flex flex-col sm:flex-row items-start sm:items-center gap-3 w-full">
                          <div className="flex items-center w-full sm:w-auto">
                            <button
                              type="button"
                              onClick={() => handleDayStatusChange(day, true)}
                              className={`flex-1 sm:flex-initial px-3 py-1.5 rounded-l-md border border-r-0 text-sm ${workingHours[day].isOpen ? 'bg-primary text-primary-foreground' : 'bg-background hover:bg-accent hover:text-accent-foreground'}`}
                            >
                              Открыто
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDayStatusChange(day, false)}
                              className={`flex-1 sm:flex-initial px-3 py-1.5 rounded-r-md border text-sm ${!workingHours[day].isOpen ? 'bg-primary text-primary-foreground' : 'bg-background hover:bg-accent hover:text-accent-foreground'}`}
                            >
                              Закрыто
                            </button>
                          </div>
                          
                          {workingHours[day].isOpen && (
                            <div className="flex items-center gap-2 w-full">
                              <div className="relative flex-1 min-w-0">
                                <input
                                  type="time"
                                  value={workingHours[day].opening}
                                  onChange={(e) => handleTimeChange(day, 'opening', e.target.value)}
                                  className="w-full h-9 px-3 py-1.5 rounded-md border border-input bg-background text-sm"
                                />
                              </div>
                              <span className="px-1 text-muted-foreground">—</span>
                              <div className="relative flex-1 min-w-0">
                                <input
                                  type="time"
                                  value={workingHours[day].closing}
                                  onChange={(e) => handleTimeChange(day, 'closing', e.target.value)}
                                  className="w-full h-9 px-3 py-1.5 rounded-md border border-input bg-background text-sm"
                                />
                              </div>
                            </div>
                          )}
                        </div>
                      </motion.div>
                    ))}
                  </div>
                </div>

                <div className="flex justify-between pt-4">
                  {!initialData && (
                    <Button 
                      variant="outline" 
                      onClick={() => setActiveTab("info")}
                    >
                      Назад
                    </Button>
                  )}
                  <Button 
                    onClick={handleFinalSubmit} 
                    disabled={loading}
                  >
                    {loading && (
                      <div className="h-4 w-4 mr-2 animate-spin rounded-full border-2 border-current border-t-transparent"></div>
                    )}
                    {initialData ? "Сохранить изменения" : `Создать ${terminology.locationAccusative}`}
                  </Button>
                </div>
              </motion.div>
            </TabsContent>
          </Tabs>
        </CardContent>
      </Card>
    </motion.div>
  );
}

// Add named export
export { SalonForm };

// Default export
export default SalonForm; 