"use client";

import { useState, useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import { z } from "zod";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { toast } from "sonner";
import { IconUpload, IconX, IconUser, IconArrowLeft } from "@tabler/icons-react";
import { motion } from "framer-motion";
import Image from "next/image";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage, FormDescription } from "@/components/ui/form";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import EmployeeScheduleManager, { WorkingHours } from "@/components/admin/employee-schedule-manager";

// Схема валидации для сотрудника
const employeeSchema = z.object({
  name: z.string().min(2, "Имя должно содержать не менее 2 символов"),
  email: z.string().email("Введите корректный email"),
  phone: z.string().min(5, "Телефон должен содержать не менее 5 символов"),
  position: z.string().min(2, "Должность должна содержать не менее 2 символов"),
  bio: z.string().optional(),
  image: z.string().nullable().optional(),
  commission: z.coerce.number().min(0, "Комиссия не может быть отрицательной").default(0),
});

type FormValues = z.infer<typeof employeeSchema>;

// Интерфейс для салона
interface Salon {
  id: string;
  name: string;
  address: string;
}

// Добавим интерфейс для пользователя
interface User {
  id: string;
  name: string | null;
  email: string | null;
  phone: string | null;
  image: string | null;
}

// Определим интерфейс для данных формы сотрудника
interface EmployeeFormData {
  name: string;
  email: string;
  phone: string;
  position: string;
  bio?: string;
  commission?: number;
  userId?: string;
  imageUrl?: string;
}



export default function NewEmployeePage() {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [salons, setSalons] = useState<Salon[]>([]);
  const [isLoadingSalons, setIsLoadingSalons] = useState(true);
  const [imageUrl, setImageUrl] = useState<string | null>(null);
  const [uploadingImage, setUploadingImage] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [createdEmployeeId, setCreatedEmployeeId] = useState<string | null>(null);
  
  // Add state for managing form steps
  const [activeTab, setActiveTab] = useState("info");
  const [employeeFormData, setEmployeeFormData] = useState<EmployeeFormData | null>(null);
  const [selectedSalons, setSelectedSalons] = useState<string[]>([]);
  const [scheduleData, setScheduleData] = useState<WorkingHours | null>(null);
  
  // Добавляем состояния для поиска пользователей
  const [searchTerm, setSearchTerm] = useState("");
  const [searchResults, setSearchResults] = useState<User[]>([]);
  const [isSearching, setIsSearching] = useState(false);
  const [selectedUser, setSelectedUser] = useState<User | null>(null);

  // Состояние для хранения расписаний по салонам
  const [salonSchedules, setSalonSchedules] = useState<Record<string, WorkingHours>>({});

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

    fetchSalons();
  }, []); // Пустой массив зависимостей для выполнения только при монтировании

  const form = useForm<FormValues>({
    resolver: zodResolver(employeeSchema) as any,
    defaultValues: {
      name: "",
      email: "",
      phone: "",
      position: "",
      bio: "",
      image: null,
      commission: 0,
    },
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
        throw new Error('Ошибка при загрузке изображения');
      }

      const data = await response.json();
      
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
  const handleRemoveImage = () => {
    setImageUrl(null);
    form.setValue('image', null, { 
      shouldDirty: true,
      shouldTouch: true,
      shouldValidate: true
    });
  };

  // Функция для открытия диалога выбора файла
  const triggerFileInput = () => {
    fileInputRef.current?.click();
  };

  // Функция поиска пользователей
  const searchUsers = async (term: string) => {
    if (!term || term.length < 3) {
      setSearchResults([]);
      return;
    }
    
    setIsSearching(true);
    try {
      const response = await fetch(`/api/users/search?term=${encodeURIComponent(term)}`);
      
      if (!response.ok) {
        throw new Error('Не удалось выполнить поиск');
      }
      
      const data = await response.json();
      setSearchResults(data);
    } catch (error) {
      console.error('Ошибка при поиске пользователей:', error);
      toast.error('Не удалось выполнить поиск пользователей');
    } finally {
      setIsSearching(false);
    }
  };

  // Эффект для поиска с задержкой
  useEffect(() => {
    const handler = setTimeout(() => {
      searchUsers(searchTerm);
    }, 500);
    
    return () => {
      clearTimeout(handler);
    };
  }, [searchTerm]);

  // Функция для выбора пользователя
  const selectUser = (user: User) => {
    setSelectedUser(user);
    setSearchResults([]);
    setSearchTerm("");
    
    // Заполняем форму данными пользователя
    form.setValue('name', user.name || "", { shouldValidate: true });
    form.setValue('email', user.email || "", { shouldValidate: true });
    form.setValue('phone', user.phone || "", { shouldValidate: true });
    
    // Если у пользователя есть фото, используем его
    if (user.image) {
      setImageUrl(user.image);
      form.setValue('image', user.image, { shouldValidate: true });
    }
    
    toast.success(`Выбран пользователь: ${user.name || user.email}`);
  };

  // Сбросить выбор пользователя
  const resetUser = () => {
    setSelectedUser(null);
    form.reset();
    setImageUrl(null);
  };

  // Update onSubmit to store data instead of creating employee
  async function onSubmit(values: FormValues) {
    setLoading(true);
    try {
      // Format values to match API requirements
      const formattedValues: {
        name: string;
        email: string;
        phone: string;
        position: string;
        bio: string;
        commission: number;
        userId?: string;
        imageUrl?: string;
      } = {
        name: values.name,
        email: values.email,
        phone: values.phone,
        position: values.position,
        bio: values.bio || "",
        commission: Number(values.commission || 0),
        userId: selectedUser?.id,
      };
      
      // Only add imageUrl if it's a non-null string
      if (values.image) {
        formattedValues.imageUrl = values.image;
      }
      
      // Store the employee data for the final submission
      setEmployeeFormData(formattedValues);
      
      // Move to the next tab
      setActiveTab("salons");
      toast.success("Информация сохранена! Теперь выберите салоны.");
    } catch (error) {
      toast.error("Ошибка при сохранении данных");
    } finally {
      setLoading(false);
    }
  }
  
  // New function to handle salon selection
  const handleSalonSelection = (selectedSalonIds: string[]) => {
    setSelectedSalons(selectedSalonIds);
    
    // Move to the schedule tab
    setActiveTab("schedule");
    toast.success("Салоны выбраны! Теперь настройте расписание.");
  };
  
  // New function to handle final submit
  const handleFinalSubmit = async () => {
    setLoading(true);
    try {
      // Ensure we have required data
      if (!employeeFormData) {
        throw new Error("Данные сотрудника отсутствуют");
      }
      
      if (!selectedSalons || selectedSalons.length === 0) {
        throw new Error("Необходимо выбрать хотя бы один салон");
      }
      
      // Get primary salon ID (first one)
      const primarySalonId = selectedSalons[0];
      
      // Debug the payload
      const employeePayload = {
        ...employeeFormData,
        // Ensure commission is a number
        commission: Number(employeeFormData.commission || 0),
        // Ensure bio is a string
        bio: employeeFormData.bio || "",
      };
      
      // Remove imageUrl if it's null
      if (employeePayload.imageUrl === null) {
        delete employeePayload.imageUrl;
      }
      
      console.log("Employee API payload:", employeePayload);
      
      // Create employee with primary salon
      const employeeResponse = await fetch('/api/employees', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          ...employeePayload,
          salonId: primarySalonId, // Still pass salonId for the API to handle primary salon creation
        }),
      });
      
      if (!employeeResponse.ok) {
        const errorText = await employeeResponse.text();
        console.error("API Employee Create Error Response:", {
          status: employeeResponse.status,
          statusText: employeeResponse.statusText,
          body: errorText
        });
        
        try {
          const errorJson = JSON.parse(errorText);
          throw new Error(errorJson.error || "Ошибка при создании сотрудника");
        } catch (parseError) {
          throw new Error(`Ошибка при создании сотрудника: ${errorText.substring(0, 100)}`);
        }
      }
      
      const employee = await employeeResponse.json();
      setCreatedEmployeeId(employee.id);
      
      // Add additional salons if more than one was selected
      if (selectedSalons.length > 1) {
        // Skip the first one as it was already set as primary
        const additionalSalons = selectedSalons.slice(1);
        
        for (const salonId of additionalSalons) {
          await fetch('/api/employee-salons', {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
            },
            body: JSON.stringify({
              employeeId: employee.id,
              salonId: salonId,
              isPrimary: false
            }),
          });
        }
      }
      
      // Process and save schedules for each salon
      for (const salonId of selectedSalons) {
        const salonSchedule = salonSchedules[salonId];
        
        if (salonSchedule) {
          try {
            console.log(`Saving schedule for salon ${salonId}:`, salonSchedule);
            
            // Убедимся, что у нас есть корректная структура объекта WorkingHours
            const workingHoursData = {
              regularHours: salonSchedule.regularHours || salonSchedule,
              exceptions: salonSchedule.exceptions || []
            };
            
            console.log(`Final schedule structure for salon ${salonId}:`, {
              hasRegularHours: !!workingHoursData.regularHours,
              regularHoursType: typeof workingHoursData.regularHours,
              regularHoursIsArray: Array.isArray(workingHoursData.regularHours),
              hasExceptions: Array.isArray(workingHoursData.exceptions),
              exceptionsLength: Array.isArray(workingHoursData.exceptions) ? workingHoursData.exceptions.length : 0,
              fullObject: workingHoursData
            });
            
            // Update the employeeSalon record with workingHours
            const scheduleResponse = await fetch(`/api/employees/${employee.id}/schedule`, {
              method: 'PATCH',
              headers: {
                'Content-Type': 'application/json',
              },
              body: JSON.stringify({
                salonId,
                workingHours: workingHoursData
              }),
            });

            if (!scheduleResponse.ok) {
              const errorData = await scheduleResponse.text();
              console.error(`Error updating schedule for salon ${salonId}:`, {
                status: scheduleResponse.status,
                statusText: scheduleResponse.statusText,
                data: errorData
              });
              
              try {
                const errorJson = JSON.parse(errorData);
                console.error("API Error Details:", errorJson);
              } catch (parseError) {
                // Just log the raw text if it's not valid JSON
              }
            } else {
              console.log(`Schedule for salon ${salonId} saved successfully`);
            }
          } catch (scheduleError) {
            console.error(`Exception updating schedule for salon ${salonId}:`, scheduleError);
          }
        } else {
          console.warn(`No schedule data found for salon ${salonId}`);
        }
      }
      
      toast.success("Сотрудник успешно создан!");
      
      // Allow time to see the success message before redirecting
      setTimeout(() => {
        router.push('/admin/employees');
      }, 1500);
      
    } catch (error) {
      console.error(error);
      toast.error(error instanceof Error ? error.message : "Ошибка при создании сотрудника");
    } finally {
      setLoading(false);
    }
  };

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

  return (
    <div className="space-y-6">
      <motion.div 
        initial="hidden"
        animate="visible"
        variants={fadeIn}
        className="flex items-center gap-4"
      >
        <motion.div 
          whileHover={{ scale: 1.05 }} 
          whileTap={{ scale: 0.95 }}
        >
          <button 
            onClick={() => router.push('/admin/employees')}
            className="justify-center whitespace-nowrap text-sm font-medium transition-all disabled:pointer-events-none disabled:opacity-50 [&_svg]:pointer-events-none [&_svg:not([class*='size-'])]:size-4 shrink-0 [&_svg]:shrink-0 outline-none focus-visible:border-ring focus-visible:ring-ring/50 focus-visible:ring-[3px] aria-invalid:ring-destructive/20 dark:aria-invalid:ring-destructive/40 aria-invalid:border-destructive border bg-background shadow-xs hover:bg-accent hover:text-accent-foreground dark:bg-input/30 dark:border-input dark:hover:bg-input/50 h-8 rounded-md px-3 has-[>svg]:px-2.5 flex items-center gap-1"
          >
            <IconArrowLeft className="h-4 w-4" />
            <span className="hidden sm:inline">Назад</span>
          </button>
        </motion.div>
        <div>
          <h2 className="text-2xl md:text-3xl font-bold tracking-tight">Новый сотрудник</h2>
          <p className="text-muted-foreground">
            Добавление нового сотрудника
          </p>
        </div>
      </motion.div>

      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5, delay: 0.2 }}
      >
        <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full max-w-4xl mx-auto">
          <TabsList className="mb-4 grid grid-cols-3 w-full">
            <TabsTrigger value="info">Информация</TabsTrigger>
            <TabsTrigger value="salons" disabled={!employeeFormData}>Салоны</TabsTrigger>
            <TabsTrigger value="schedule" disabled={!employeeFormData || selectedSalons.length === 0}>Расписание</TabsTrigger>
          </TabsList>
          
          <TabsContent value="info">
            <Card className="w-full max-w-4xl mx-auto">
              <CardHeader>
                <CardTitle className="text-xl md:text-2xl">Информация о сотруднике</CardTitle>
                <CardDescription>
                  Заполните информацию о новом сотруднике или выберите существующего пользователя
                </CardDescription>
              </CardHeader>
              <CardContent>
                {/* Добавляем блок для поиска существующих пользователей */}
                <div className="mb-8 border-b pb-6">
                  <h3 className="text-lg font-medium mb-4">Выбрать существующего пользователя</h3>
                  <div className="space-y-4">
                    <div className="relative">
                      <Input
                        type="text"
                        placeholder="Поиск по имени, email или телефону..."
                        value={searchTerm}
                        onChange={(e) => setSearchTerm(e.target.value)}
                        className="w-full"
                      />
                      {isSearching && (
                        <div className="absolute right-3 top-3">
                          <div className="animate-spin h-4 w-4 border-2 border-primary border-t-transparent rounded-full"></div>
                        </div>
                      )}
                    </div>
                    
                    {searchResults.length > 0 && (
                      <div className="border rounded-md shadow-sm max-h-60 overflow-y-auto">
                        <ul className="divide-y">
                          {searchResults.map((user) => (
                            <motion.li 
                              key={user.id}
                              whileHover={{ backgroundColor: "rgba(0,0,0,0.05)" }}
                              className="p-3 cursor-pointer flex items-center gap-3"
                              onClick={() => selectUser(user)}
                            >
                              <Avatar className="h-10 w-10">
                                {user.image ? (
                                  <AvatarImage src={user.image} alt={user.name || ""} />
                                ) : (
                                  <AvatarFallback>{user.name ? user.name.substring(0, 2).toUpperCase() : "U"}</AvatarFallback>
                                )}
                              </Avatar>
                              <div>
                                <p className="font-medium">{user.name || "Без имени"}</p>
                                <p className="text-sm text-muted-foreground">{user.email}</p>
                                {user.phone && <p className="text-xs text-muted-foreground">{user.phone}</p>}
                              </div>
                            </motion.li>
                          ))}
                        </ul>
                      </div>
                    )}
                    
                    {selectedUser && (
                      <div className="bg-muted/50 p-4 rounded-md flex justify-between items-center">
                        <div className="flex items-center gap-3">
                          <Avatar className="h-10 w-10">
                            {selectedUser.image ? (
                              <AvatarImage src={selectedUser.image} alt={selectedUser.name || ""} />
                            ) : (
                              <AvatarFallback>{selectedUser.name ? selectedUser.name.substring(0, 2).toUpperCase() : "U"}</AvatarFallback>
                            )}
                          </Avatar>
                          <div>
                            <p className="font-medium">Выбран пользователь: {selectedUser.name || "Без имени"}</p>
                            <p className="text-sm text-muted-foreground">{selectedUser.email}</p>
                          </div>
                        </div>
                        <Button variant="ghost" size="sm" onClick={resetUser}>
                          <IconX className="h-4 w-4 mr-1" /> Сбросить
                        </Button>
                      </div>
                    )}
                  </div>
                </div>
                
                <Form {...form}>
                  <motion.form 
                    onSubmit={form.handleSubmit(onSubmit)} 
                    className="space-y-6"
                    variants={formAnimation}
                    initial="hidden"
                    animate="visible"
                  >
                    {/* Загрузка фото и основная информация */}
                    <motion.div 
                      className="flex flex-col md:flex-row gap-6"
                      variants={formItemAnimation}
                    >
                      {/* Блок для загрузки фото */}
                      <motion.div 
                        className="w-full md:w-1/3 flex flex-col items-center"
                        whileHover={{ scale: 1.02 }}
                        transition={{ duration: 0.2 }}
                      >
                        <div className="relative w-48 h-48 bg-muted rounded-md overflow-hidden">
                          {imageUrl ? (
                            <>
                              <motion.div
                                initial={{ opacity: 0 }}
                                animate={{ opacity: 1 }}
                                transition={{ duration: 0.3 }}
                              >
                                <Image 
                                  src={imageUrl} 
                                  alt="Фото сотрудника"
                                  layout="fill"
                                  objectFit="cover"
                                  className="rounded-md"
                                />
                              </motion.div>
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
                            </>
                          ) : (
                            <motion.div 
                              initial={{ opacity: 0 }}
                              animate={{ opacity: 1 }}
                              transition={{ duration: 0.3 }}
                              className="flex items-center justify-center h-full"
                            >
                              <IconUser className="h-16 w-16 text-muted-foreground opacity-20" />
                            </motion.div>
                          )}
                        </div>
                        <input
                          type="file"
                          accept="image/*"
                          onChange={handleImageUpload}
                          ref={fileInputRef}
                          className="hidden"
                        />
                        <motion.div 
                          className="mt-4"
                          whileHover={{ scale: 1.05 }}
                          whileTap={{ scale: 0.95 }}
                        >
                          <Button
                            type="button"
                            variant="outline"
                            onClick={triggerFileInput}
                            disabled={uploadingImage}
                            className="flex items-center gap-2"
                          >
                            {uploadingImage ? (
                              <div className="h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent"></div>
                            ) : (
                              <IconUpload className="h-4 w-4" />
                            )}
                            <span>{imageUrl ? "Изменить фото" : "Загрузить фото"}</span>
                          </Button>
                        </motion.div>
                        <p className="text-xs text-muted-foreground mt-2 text-center">
                          Рекомендуемый размер: 400x400px, JPG или PNG, до 5 МБ
                        </p>
                      </motion.div>
                      
                      {/* Основные данные сотрудника */}
                      <motion.div className="w-full md:w-2/3 space-y-4">
                        <FormField
                          control={form.control}
                          name="name"
                          render={({ field }) => (
                            <FormItem>
                              <FormLabel>Имя</FormLabel>
                              <FormControl>
                                <Input placeholder="Иван Иванов" {...field} />
                              </FormControl>
                              <FormMessage />
                            </FormItem>
                          )}
                        />
                        
                        <FormField
                          control={form.control}
                          name="position"
                          render={({ field }) => (
                            <FormItem>
                              <FormLabel>Должность</FormLabel>
                              <FormControl>
                                <Input placeholder="Парикмахер" {...field} />
                              </FormControl>
                              <FormMessage />
                            </FormItem>
                          )}
                        />
                      </motion.div>
                    </motion.div>
                    
                    <motion.div
                      variants={formItemAnimation}
                      className="grid grid-cols-1 gap-6 md:grid-cols-2"
                    >
                      <FormField
                        control={form.control}
                        name="email"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>Email</FormLabel>
                            <FormControl>
                              <Input type="email" placeholder="ivan@example.com" {...field} />
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                      
                      <FormField
                        control={form.control}
                        name="phone"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>Телефон</FormLabel>
                            <FormControl>
                              <Input placeholder="+7 (123) 456-78-90" {...field} />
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
                            <FormLabel>Комиссия (%)</FormLabel>
                            <FormControl>
                              <Input 
                                type="number" 
                                placeholder="0" 
                                min={0} 
                                {...field}
                                disabled={loading}
                              />
                            </FormControl>
                            <FormDescription>
                              Процент комиссии, который будет списываться с выручки сотрудника
                            </FormDescription>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                    </motion.div>

                    <motion.div variants={formItemAnimation}>
                      <FormField
                        control={form.control}
                        name="bio"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>Биография</FormLabel>
                            <FormControl>
                              <textarea
                                className="flex min-h-20 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50 resize-none"
                                placeholder="Расскажите о сотруднике"
                                rows={4}
                                {...field}
                              />
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                    </motion.div>

                    <motion.div 
                      variants={formItemAnimation}
                      className="flex flex-col space-y-2 sm:flex-row sm:space-y-0 sm:space-x-4 sm:justify-end"
                    >
                      <motion.div whileHover={{ scale: 1.03 }} whileTap={{ scale: 0.97 }}>
                        <Button 
                          type="submit" 
                          disabled={loading}
                          className="w-full sm:w-auto"
                        >
                          {loading ? "Сохранение..." : "Далее"}
                        </Button>
                      </motion.div>
                      <motion.div whileHover={{ scale: 1.03 }} whileTap={{ scale: 0.97 }}>
                        <Button
                          type="button"
                          variant="outline"
                          onClick={() => router.back()}
                          disabled={loading}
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
            {employeeFormData ? (
              <div>
                <Card className="mb-6">
                  <CardContent className="pt-6">
                    <h3 className="text-xl font-semibold mb-4">Выберите салоны для сотрудника</h3>
                    <p className="text-muted-foreground mb-4">
                      Выберите один или несколько салонов, где будет работать сотрудник.
                      Первый выбранный салон будет установлен как основной.
                    </p>
                    
                    {/* Custom salon selection component */}
                    <div className="space-y-4 mt-6">
                      {isLoadingSalons ? (
                        <div className="flex justify-center p-6">
                          <div className="animate-spin h-8 w-8 border-2 border-primary border-t-transparent rounded-full"></div>
                        </div>
                      ) : salons.length === 0 ? (
                        <div className="text-center py-6">
                          <p className="text-muted-foreground">Нет доступных салонов</p>
                        </div>
                      ) : (
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                          {salons.map((salon) => (
                            <div 
                              key={salon.id}
                              className={`border rounded-lg p-4 cursor-pointer transition-all ${
                                selectedSalons.includes(salon.id) 
                                  ? "border-primary bg-primary/5" 
                                  : "hover:border-primary/50"
                              }`}
                              onClick={() => {
                                setSelectedSalons(prev => {
                                  if (prev.includes(salon.id)) {
                                    return prev.filter(id => id !== salon.id);
                                  } else {
                                    return [...prev, salon.id];
                                  }
                                });
                              }}
                            >
                              <div className="flex justify-between items-start">
                                <div>
                                  <h4 className="font-medium">{salon.name}</h4>
                                  <p className="text-sm text-muted-foreground">{salon.address}</p>
                                </div>
                                {selectedSalons.includes(salon.id) && (
                                  <div className="bg-primary text-white rounded-full h-6 w-6 flex items-center justify-center text-xs">
                                    {selectedSalons.indexOf(salon.id) + 1}
                                  </div>
                                )}
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                    
                    <div className="flex justify-between mt-8">
                      <Button 
                        variant="outline" 
                        onClick={() => setActiveTab("info")}
                      >
                        Назад
                      </Button>
                      <Button 
                        onClick={() => handleSalonSelection(selectedSalons)}
                        disabled={selectedSalons.length === 0}
                      >
                        Далее
                      </Button>
                    </div>
                  </CardContent>
                </Card>
              </div>
            ) : (
              <Card>
                <CardContent className="pt-6">
                  <div className="text-center py-8">
                    <p className="text-muted-foreground">
                      Сначала заполните информацию о сотруднике.
                    </p>
                    <Button 
                      onClick={() => setActiveTab("info")}
                      className="mt-4"
                    >
                      Перейти к информации
                    </Button>
                  </div>
                </CardContent>
              </Card>
            )}
          </TabsContent>
          
          <TabsContent value="schedule">
            {employeeFormData && selectedSalons.length > 0 ? (
              <div>
                <Card className="mb-6">
                  <CardContent className="pt-6">
                    <h3 className="text-xl font-semibold mb-4">Настройте расписание</h3>
                    <p className="text-muted-foreground mb-6">
                      Настройте график работы сотрудника для каждого выбранного салона.
                      После заполнения этой информации сотрудник будет создан.
                    </p>
                    
                    {/* Use proper EmployeeScheduleManager with temp ID */}
                    <motion.div
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ duration: 0.5 }}
                      className="mt-4"
                    >
                      {/* Since we don't have an employeeId yet, we'll create schedule data that will be saved later */}
                      <div className="text-muted-foreground mb-4 text-sm italic">
                        Предварительное расписание будет применено после создания сотрудника.
                      </div>
                      
                      <EmployeeScheduleManager 
                        employeeId="temp" 
                        mode="temporary"
                        tempSalonIds={salons.filter(s => selectedSalons.includes(s.id)).map(s => s.id)}
                        onScheduleSaved={(employeeId: string, salonId: string, scheduleData: WorkingHours) => {
                          // Store the schedule data from the component
                          setSalonSchedules(prev => ({
                            ...prev,
                            [salonId]: scheduleData || {} as WorkingHours
                          }));
                          setScheduleData(scheduleData);
                        }}
                      />
                    </motion.div>

                    <div className="flex justify-between mt-8">
                      <Button 
                        variant="outline" 
                        onClick={() => setActiveTab("salons")}
                      >
                        Назад
                      </Button>
                      <Button 
                        onClick={() => handleFinalSubmit()} 
                        disabled={loading}
                      >
                        {loading ? "Создание..." : "Создать сотрудника"}
                      </Button>
                    </div>
                  </CardContent>
                </Card>
              </div>
            ) : (
              <Card>
                <CardContent className="pt-6">
                  <div className="text-center py-8">
                    <p className="text-muted-foreground">
                      Сначала заполните информацию о сотруднике и выберите салоны.
                    </p>
                    <Button 
                      onClick={() => employeeFormData ? setActiveTab("salons") : setActiveTab("info")}
                      className="mt-4"
                    >
                      {employeeFormData ? "Выбрать салоны" : "Заполнить информацию"}
                    </Button>
                  </div>
                </CardContent>
              </Card>
            )}
          </TabsContent>
        </Tabs>
      </motion.div>
      
      {createdEmployeeId && (
        <motion.div 
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          className="flex justify-center"
        >
          <Button 
            onClick={() => router.push('/admin/employees')}
            size="lg"
          >
            Вернуться к списку сотрудников
          </Button>
        </motion.div>
      )}
    </div>
  );
} 