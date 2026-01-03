"use client";

import { useState, useRef } from "react";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  UserCircle,
  Phone,
  Mail,
  Building2,
  Scissors,
  Calendar,
  ArrowLeft,
  Save,
  X,
  CheckCircle,
  Camera,
  Upload,
  Bell,
  Pencil
} from "lucide-react";
import Link from "next/link";
import { formatCurrency } from "@/lib/utils";
import { Employee, Salon, EmployeeService, Service } from "@/generated/client";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { OptimizedImage } from "@/components/ui/optimized-image";
import NotificationSettings from "./notification-settings";

type EmployeeWithRelations = Employee & {
  employeeSalons?: {
    salon: {
      id: string;
      name: string;
    }
  }[];
  employeeServices: (EmployeeService & {
    service: Service;
  })[];
  workingHours?: string | any;
};

export default function EmployeeProfileClient({
  employee: initialEmployee
}: {
  employee: EmployeeWithRelations
}) {
  const [isEditing, setIsEditing] = useState(false);
  const [activeTab, setActiveTab] = useState("profile");
  const [employee, setEmployee] = useState<EmployeeWithRelations>(initialEmployee);
  const [isLoading, setIsLoading] = useState(false);
  const [imagePreview, setImagePreview] = useState<string | null>(employee.image);
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [isUploadingImage, setIsUploadingImage] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const router = useRouter();

  // Form state
  const [formData, setFormData] = useState({
    name: employee.name || "",
    bio: employee.bio || "",
    phone: employee.phone || "",
    email: employee.email || "",
  });

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    const { name, value } = e.target;
    setFormData(prev => ({ ...prev, [name]: value }));
  };

  const handleImageChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    // Check file size (limit to 2MB)
    if (file.size > 2 * 1024 * 1024) {
      toast.error("Изображение слишком большое. Максимальный размер: 2MB");
      return;
    }

    // Check file type
    if (!file.type.startsWith('image/')) {
      toast.error("Пожалуйста, выберите изображение");
      return;
    }

    setImageFile(file);
    const reader = new FileReader();
    reader.onloadend = () => {
      setImagePreview(reader.result as string);
    };
    reader.readAsDataURL(file);
    toast.success("Изображение выбрано. Нажмите «Сохранить», чтобы подтвердить изменения.");
  };

  const triggerFileInput = () => {
    fileInputRef.current?.click();
  };

  const handleSave = async () => {
    setIsLoading(true);
    try {
      let updatedImage = employee.image;

      // Upload image if changed
      if (imageFile) {
        setIsUploadingImage(true);
        try {
          const formData = new FormData();
          formData.append('file', imageFile);

          const uploadResponse = await fetch('/api/upload', {
            method: 'POST',
            body: formData
          });

          if (uploadResponse.ok) {
            const { url } = await uploadResponse.json();
            updatedImage = url;
          } else {
            const errorData = await uploadResponse.json();
            toast.error(errorData.error || "Не удалось загрузить изображение");
            setIsLoading(false);
            setIsUploadingImage(false);
            return;
          }
        } catch (error) {
          console.error("Error uploading image:", error);
          toast.error("Произошла ошибка при загрузке изображения");
          setIsLoading(false);
          setIsUploadingImage(false);
          return;
        } finally {
          setIsUploadingImage(false);
        }
      }

      // Update employee profile
      const response = await fetch('/api/employees/me', {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          ...formData,
          image: updatedImage
        }),
      });

      if (response.ok) {
        const updatedEmployee = await response.json();
        setEmployee({
          ...employee,
          ...updatedEmployee,
        });
        setIsEditing(false);
        toast.success("Профиль успешно обновлен");
        router.refresh();
      } else {
        const error = await response.json();
        toast.error(error.error || "Ошибка при обновлении профиля");
      }
    } catch (error) {
      console.error("Error saving profile:", error);
      toast.error("Произошла ошибка при сохранении");
    } finally {
      setIsLoading(false);
    }
  };

  const handleCancel = () => {
    setFormData({
      name: employee.name || "",
      bio: employee.bio || "",
      phone: employee.phone || "",
      email: employee.email || "",
    });
    setImagePreview(employee.image);
    setImageFile(null);
    setIsEditing(false);
  };

  // Получаем рабочие часы из JSON поля
  const workingHours = employee.workingHours ?
    (typeof employee.workingHours === 'string' ?
      JSON.parse(employee.workingHours) :
      employee.workingHours) :
    { regularHours: {} };

  // Order days of the week correctly
  const dayOrder: Record<string, number> = {
    'monday': 1,
    'tuesday': 2,
    'wednesday': 3,
    'thursday': 4,
    'friday': 5,
    'saturday': 6,
    'sunday': 7
  };

  const translateDay = (day: string): string => {
    const translations: Record<string, string> = {
      'monday': 'Понедельник',
      'tuesday': 'Вторник',
      'wednesday': 'Среда',
      'thursday': 'Четверг',
      'friday': 'Пятница',
      'saturday': 'Суббота',
      'sunday': 'Воскресенье'
    };
    return translations[day] || day;
  };

  return (
    <div className="flex flex-col min-h-screen">
      <div className="flex-1 space-y-6 p-6 pt-1 sm:pt-6 animate-in fade-in-5 duration-700">
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 animate-in slide-in-from-top-10 duration-1000">
          <div className="flex items-center gap-4">
            <Link href="/employee-dashboard">
              <Button variant="outline" size="icon" className="transition-all hover:scale-105 hover:bg-primary hover:text-white">
                <ArrowLeft className="h-4 w-4" />
              </Button>
            </Link>
            <h1 className="text-xl sm:text-2xl font-bold bg-clip-text text-transparent bg-gradient-to-r from-primary to-primary/70">Профиль сотрудника</h1>
          </div>
          <div className="flex items-center gap-2 w-full sm:w-auto">
            {isEditing ? (
              <>
                <Button
                  variant="outline"
                  onClick={handleCancel}
                  className="gap-2 flex-1 sm:flex-initial"
                  disabled={isLoading}
                  size="sm"
                >
                  <X className="h-4 w-4" />
                  <span className="sm:inline">Отмена</span>
                </Button>
                <Button
                  onClick={handleSave}
                  className="gap-2 flex-1 sm:flex-initial"
                  disabled={isLoading}
                  size="sm"
                >
                  <Save className="h-4 w-4" />
                  <span className="sm:inline">Сохранить</span>
                </Button>
              </>
            ) : (
              <Button
                onClick={() => setIsEditing(true)}
                className="gap-2 flex-1 sm:flex-initial"
                size="sm"
              >
                <Pencil className="h-4 w-4" />
                <span className="sm:inline">Редактировать</span>
              </Button>
            )}
          </div>
        </div>

        <Tabs
          value={activeTab}
          onValueChange={setActiveTab}
          className="w-full"
        >
          <TabsList className="w-full grid grid-cols-2">
            <TabsTrigger value="profile" className="flex items-center gap-1">
              <UserCircle className="h-4 w-4" />
              <span>Данные профиля</span>
            </TabsTrigger>
            <TabsTrigger value="notifications" className="flex items-center gap-1">
              <Bell className="h-4 w-4" />
              <span>Уведомления</span>
            </TabsTrigger>
          </TabsList>

          <TabsContent value="profile" className="mt-4 space-y-6">
            <div className="grid grid-cols-1 md:grid-cols-12 gap-6">
              <div className="md:col-span-4 space-y-6">
                <Card className="animate-in fade-in-0 slide-in-from-left-10 duration-1000 transition-all hover:shadow-md">
                  <CardHeader>
                    <CardTitle>Личная информация</CardTitle>
                    <CardDescription>
                      {isEditing ? "Редактирование персональных данных" : "Ваши личные данные в системе"}
                    </CardDescription>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    <div className="flex items-start gap-4 animate-in fade-in-0 slide-in-from-left-5 duration-1000 delay-100">
                      <div className="relative w-24 h-24 rounded-full bg-gray-200 overflow-hidden transition-transform hover:scale-105 group">
                        {imagePreview ? (
                          <OptimizedImage
                            src={imagePreview}
                            alt={employee.name}
                            className="h-full w-full object-cover"
                            width={128}
                            height={128}
                          />
                        ) : (
                          <div className="w-full h-full flex items-center justify-center bg-primary/10">
                            <UserCircle className="w-12 h-12 text-primary/50" />
                          </div>
                        )}

                        {isEditing && (
                          <>
                            <input
                              type="file"
                              ref={fileInputRef}
                              onChange={handleImageChange}
                              accept="image/*"
                              className="hidden"
                            />
                            <div
                              className="absolute inset-0 bg-black bg-opacity-40 flex items-center justify-center cursor-pointer opacity-0 group-hover:opacity-100 transition-opacity"
                              onClick={triggerFileInput}
                            >
                              <div className="flex flex-col items-center text-white text-xs">
                                <Camera className="h-8 w-8 mb-1" />
                                <span>Изменить фото</span>
                              </div>
                            </div>
                          </>
                        )}

                        {isUploadingImage && (
                          <div className="absolute inset-0 bg-black bg-opacity-60 flex items-center justify-center">
                            <div className="h-8 w-8 border-4 border-t-white border-r-transparent border-b-transparent border-l-transparent rounded-full animate-spin"></div>
                          </div>
                        )}
                      </div>
                      <div className="flex-1 space-y-2">
                        <div className="space-y-1">
                          <Label>Имя</Label>
                          {isEditing ? (
                            <Input
                              name="name"
                              value={formData.name}
                              onChange={handleChange}
                              placeholder="Ваше полное имя"
                            />
                          ) : (
                            <div className="flex items-center gap-2 border rounded-md p-2 transition-all hover:border-primary hover:bg-primary/5">
                              <UserCircle className="w-4 h-4 text-muted-foreground" />
                              <span>{employee.name}</span>
                            </div>
                          )}
                        </div>

                        <div className="space-y-1">
                          <Label>Должность</Label>
                          <div className="flex items-center gap-2 border rounded-md p-2 transition-all hover:border-primary hover:bg-primary/5">
                            <Scissors className="w-4 h-4 text-muted-foreground" />
                            <span>{employee.position}</span>
                          </div>
                        </div>
                      </div>
                    </div>

                    <div className="space-y-1 animate-in fade-in-0 slide-in-from-left-5 duration-1000 delay-200">
                      <Label>О себе</Label>
                      {isEditing ? (
                        <Textarea
                          name="bio"
                          value={formData.bio}
                          onChange={handleChange}
                          placeholder="Расскажите о себе"
                          className="min-h-[60px] max-h-[120px]"
                        />
                      ) : (
                        <div className="border rounded-md p-2 min-h-[60px] max-h-[120px] overflow-y-auto transition-all hover:border-primary hover:bg-primary/5">
                          {employee.bio || "Информация о себе не добавлена"}
                        </div>
                      )}
                    </div>

                    <div className="space-y-1 animate-in fade-in-0 slide-in-from-left-5 duration-1000 delay-300">
                      <Label>Контактная информация</Label>
                      <div className="space-y-2">
                        <div className="flex items-center gap-2">
                          <Phone className="w-4 h-4 text-muted-foreground" />
                          {isEditing ? (
                            <Input
                              name="phone"
                              value={formData.phone}
                              onChange={handleChange}
                              placeholder="Ваш телефон"
                              className="flex-1"
                            />
                          ) : (
                            <div className="flex-1 border rounded-md p-2 transition-all hover:border-primary hover:bg-primary/5">
                              <span>{employee.phone || "Телефон не указан"}</span>
                            </div>
                          )}
                        </div>
                        <div className="flex items-center gap-2">
                          <Mail className="w-4 h-4 text-muted-foreground" />
                          {isEditing ? (
                            <Input
                              name="email"
                              value={formData.email}
                              onChange={handleChange}
                              placeholder="Ваш email"
                              type="email"
                              className="flex-1"
                            />
                          ) : (
                            <div className="flex-1 border rounded-md p-2 transition-all hover:border-primary hover:bg-primary/5">
                              <span>{employee.email || "Email не указан"}</span>
                            </div>
                          )}
                        </div>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              </div>

              <div className="md:col-span-8 space-y-6">
                <Card className="animate-in fade-in-0 slide-in-from-right-10 duration-1000 transition-all hover:shadow-md">
                  <CardHeader>
                    <CardTitle>Салоны</CardTitle>
                    <CardDescription>
                      Информация о салонах, в которых вы работаете
                    </CardDescription>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    {employee.employeeSalons && employee.employeeSalons.length > 0 ? (
                      employee.employeeSalons.map((employeeSalon, index) => (
                        <div
                          key={employeeSalon.salon.id}
                          className={`p-4 ${index === 0 ? 'border-primary/20 bg-primary/5' : 'border-muted'} border rounded-md transition-all hover:border-primary hover:bg-primary/5 animate-in fade-in-0 slide-in-from-right-5`}
                          style={{ animationDelay: `${100 * (index + 1)}ms` }}
                        >
                          <div className="flex items-center justify-between mb-2">
                            <div className="flex items-center gap-2">
                              <Building2 className="w-4 h-4 text-muted-foreground" />
                              <span className="font-medium">{employeeSalon.salon.name}</span>
                            </div>
                            {index === 0 && (
                              <span className="text-xs px-2 py-0.5 bg-primary/10 rounded-full">
                                Основной
                              </span>
                            )}
                          </div>
                        </div>
                      ))
                    ) : (
                      <div className="text-center p-4 text-muted-foreground border rounded-md">
                        Вы не привязаны ни к одному салону
                      </div>
                    )}

                    <div className="space-y-1 animate-in fade-in-0 slide-in-from-right-5 duration-1000 delay-200">
                      <Label>Комиссия</Label>
                      <div className="flex items-center gap-2 border rounded-md p-2 transition-all hover:border-primary hover:bg-primary/5">
                        <span>{employee.commission}% от стоимости услуги</span>
                      </div>
                    </div>
                  </CardContent>
                </Card>

                <Card className="animate-in fade-in-0 slide-in-from-bottom-10 duration-1000 delay-500 transition-all hover:shadow-md">
                  <CardHeader>
                    <CardTitle>Мои услуги</CardTitle>
                    <CardDescription>
                      Услуги, которые вы оказываете
                    </CardDescription>
                  </CardHeader>
                  <CardContent>
                    {employee.employeeServices && employee.employeeServices.length > 0 ? (
                      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
                        {employee.employeeServices.map((es, index) => (
                          <div
                            key={es.id}
                            className="border rounded-md p-4 transition-all hover:border-primary hover:bg-primary/5 hover:shadow-sm animate-in fade-in-0 slide-in-from-bottom-5"
                            style={{ animationDelay: `${500 + index * 100}ms` }}
                          >
                            <div className="font-medium">{es.service.name}</div>
                            <div className="mt-2 text-sm font-medium">
                              {formatCurrency(es.price || es.service.price)}
                            </div>
                            <div className="mt-1 text-xs text-muted-foreground">
                              Длительность: {es.service.duration} мин
                            </div>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <div className="text-center p-4 text-muted-foreground">
                        У вас нет назначенных услуг
                      </div>
                    )}
                  </CardContent>
                </Card>
              </div>
            </div>
          </TabsContent>

          <TabsContent value="notifications" className="mt-4">
            <NotificationSettings />
          </TabsContent>
        </Tabs>
      </div>
    </div>
  );
} 