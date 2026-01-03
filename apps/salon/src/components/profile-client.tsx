"use client";

import { useState, useEffect, useRef } from "react";
import { signOut } from "next-auth/react";
import { motion, AnimatePresence } from "framer-motion";
import { format } from "date-fns";
import { ru } from "date-fns/locale";
import { Header } from "@/components/header";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { 
  User, 
  Phone, 
  Calendar, 
  Clock, 
  Shield, 
  LogOut, 
  Pencil, 
  Key, 
  Save, 
  Bell,
  RefreshCcw,
  UserPlus,
  BadgeCheck,
  History,
  Loader2,
  BellOff,
  MessageSquare,
  BadgeAlert,
  CalendarClock,
  CalendarX
} from "lucide-react";
import { toast } from "sonner";
import { Switch } from "@/components/ui/switch";
import { MyPromoCodes } from "@/components/my-promocodes";

interface ProfileClientProps {
  user: {
    id: string;
    name?: string | null;
    email?: string | null;
    image?: string | null;
    role?: string | null;
    createdAt?: Date | null;
    phone?: string | null;
    telegramId?: string | null;
  };
}

export function ProfileClient({ user }: ProfileClientProps) {
  const [activeTab, setActiveTab] = useState("profile");
  const [editMode, setEditMode] = useState(false);
  const [showPasswordForm, setShowPasswordForm] = useState(false);
  const [userData, setUserData] = useState({
    name: user.name || "",
    email: user.email || "",
    phone: user.phone ? (user.phone.startsWith('+') ? user.phone : `+${user.phone}`) : "+7", // Форматируем телефон
  });
  
  const [isLoading, setIsLoading] = useState(false);
  
  // Состояние для смены пароля
  const [passwordData, setPasswordData] = useState({
    currentPassword: '',
    newPassword: '',
    confirmPassword: '',
  });
  
  // Состояние для ошибок валидации пароля
  const [passwordErrors, setPasswordErrors] = useState({
    currentPassword: '',
    newPassword: '',
    confirmPassword: '',
  });
  
  // Добавляем состояние для настроек уведомлений
  const [notificationSettings, setNotificationSettings] = useState({
    telegramEnabled: true,
    appointmentReminder: true,
    appointmentChange: true,
    appointmentCancellation: true,
    specialOffers: false
  });
  
  const [savingNotificationSettings, setSavingNotificationSettings] = useState(false);
  
  // Состояние для пасхального яйца
  const [showEasterEgg, setShowEasterEgg] = useState(false);
  const [position, setPosition] = useState({ x: 50, y: 50 });
  const audioRef = useRef<HTMLAudioElement>(null);
  const directionRef = useRef({ x: 1, y: 1 });
  const animationRef = useRef<number | null>(null);
  
  // Состояние для аватара
  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const [avatarFile, setAvatarFile] = useState<File | null>(null);
  const [avatarPreview, setAvatarPreview] = useState<string | null>(user.image || null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  
  // Загрузка полных данных пользователя при инициализации
  useEffect(() => {
    const fetchUserData = async () => {
      try {
        const response = await fetch(`/api/users/${user.id}`);
        if (response.ok) {
          const data = await response.json();
          
          // Обновляем все данные пользователя
          setUserData({
            name: data.name || "",
            email: data.email || "",
            phone: data.phone ? (data.phone.startsWith('+') ? data.phone : `+${data.phone}`) : "+7"
          });
        }
      } catch (error) {
        console.error("Failed to load user data:", error);
      }
    };
    
    fetchUserData();
  }, [user.id]);
  
  // Загрузка настроек уведомлений
  useEffect(() => {
    const fetchNotificationPreferences = async () => {
      try {
        const response = await fetch(`/api/users/${user.id}/notifications`);
        if (response.ok) {
          const data = await response.json();
          setNotificationSettings(data || {
            telegramEnabled: false,
            appointmentReminder: true,
            appointmentChange: true,
            appointmentCancellation: true,
            specialOffers: false
          });
        }
      } catch (error) {
        console.error("Failed to load notification settings:", error);
      }
    };
    
    if (user.id) {
      fetchNotificationPreferences();
    }
  }, [user.id]);
  
  // Обработчик изменения полей с форматированием телефона
  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { name, value } = e.target;
    
    if (name === 'phone') {
      // Форматируем телефон: оставляем только цифры и "+"
      const formattedValue = value.replace(/[^\d+]/g, '');
      
      // Если первый символ не "+", добавляем его
      const phoneValue = formattedValue.startsWith('+') ? 
        formattedValue : `+${formattedValue}`;
      
      setUserData(prev => ({ ...prev, [name]: phoneValue }));
    } else {
      setUserData(prev => ({ ...prev, [name]: value }));
    }
  };
  
  // Обработчик изменения полей пароля
  const handlePasswordChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { name, value } = e.target;
    setPasswordData(prev => ({
      ...prev,
      [name]: value
    }));
    
    // Сбрасываем ошибку при изменении поля
    setPasswordErrors(prev => ({
      ...prev,
      [name]: ''
    }));
  };
  
  // Функция для выбора файла аватара
  const handleAvatarChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    
    // Проверка типа файла (только изображения)
    if (!file.type.startsWith('image/')) {
      toast.error('Пожалуйста, выберите изображение');
      return;
    }
    
    // Проверка размера файла (макс. 2MB)
    if (file.size > 2 * 1024 * 1024) {
      toast.error('Размер файла не должен превышать 2MB');
      return;
    }
    
    setAvatarFile(file);
    
    // Создаем превью изображения
    const reader = new FileReader();
    reader.onloadend = () => {
      setAvatarPreview(reader.result as string);
    };
    reader.readAsDataURL(file);
  };
  
  // Функция для загрузки аватара
  const uploadAvatar = async () => {
    if (!avatarFile) return;
    
    try {
      setUploadingAvatar(true);
      
      // Создаем FormData для отправки файла
      const formData = new FormData();
      formData.append('file', avatarFile);
      
      // Отправляем файл на сервер
      const uploadResponse = await fetch('/api/upload', {
        method: 'POST',
        body: formData
      });
      
      if (!uploadResponse.ok) {
        const error = await uploadResponse.json();
        throw new Error(error.error || 'Ошибка при загрузке аватара');
      }
      
      const { url: imageUrl } = await uploadResponse.json();
      
      // Обновляем аватар пользователя
      const avatarResponse = await fetch(`/api/users/${user.id}/avatar`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({ imageUrl })
      });
      
      if (!avatarResponse.ok) {
        const error = await avatarResponse.json();
        throw new Error(error.error || 'Ошибка при обновлении аватара');
      }
      
      toast.success('Аватар успешно обновлен');
      
      // Сбрасываем файл после успешной загрузки
      setAvatarFile(null);
      
    } catch (error) {
      console.error('Ошибка при загрузке аватара:', error);
      toast.error('Не удалось обновить аватар');
    } finally {
      setUploadingAvatar(false);
    }
  };
  
  // Функция для открытия диалога выбора файла
  const triggerFileInput = () => {
    fileInputRef.current?.click();
  };
  
  // Функция для сохранения данных пользователя
  const handleSave = async () => {
    try {
      setIsLoading(true);
      
      // Подготовка телефона к сохранению (удаляем "+" если есть)
      const phoneToSave = userData.phone.startsWith('+') 
        ? userData.phone.slice(1) 
        : userData.phone;
      
      // Отправляем запрос на обновление данных пользователя
      const response = await fetch(`/api/users/${user.id}`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          ...userData,
          phone: phoneToSave,
        }),
      });
      
      if (!response.ok) {
        const errorData = await response.json();
        console.error('Ошибка API:', errorData);
        throw new Error(errorData.error || 'Ошибка при обновлении профиля');
      }
      
      const updatedUser = await response.json();
      
      // Обновляем данные в локальном состоянии
      setUserData({
        ...updatedUser,
        phone: updatedUser.phone ? (updatedUser.phone.startsWith('+') ? updatedUser.phone : `+${updatedUser.phone}`) : "+7",
      });
      
      // Если есть файл аватара, загружаем его
      if (avatarFile) {
        await uploadAvatar();
      }
      
      toast.success('Профиль успешно обновлен');
      setEditMode(false);
    } catch (error) {
      console.error('Ошибка при сохранении профиля:', error);
      toast.error('Не удалось обновить профиль');
    } finally {
      setIsLoading(false);
    }
  };
  
  // Функция валидации полей пароля
  const validatePasswordFields = () => {
    let isValid = true;
    const errors = { ...passwordErrors };
    
    if (!passwordData.currentPassword) {
      errors.currentPassword = 'Текущий пароль обязателен';
      isValid = false;
    }
    
    if (!passwordData.newPassword) {
      errors.newPassword = 'Новый пароль обязателен';
      isValid = false;
    } else if (passwordData.newPassword.length < 6) {
      errors.newPassword = 'Пароль должен содержать не менее 6 символов';
      isValid = false;
    }
    
    if (!passwordData.confirmPassword) {
      errors.confirmPassword = 'Подтверждение пароля обязательно';
      isValid = false;
    } else if (passwordData.newPassword !== passwordData.confirmPassword) {
      errors.confirmPassword = 'Пароли не совпадают';
      isValid = false;
    }
    
    setPasswordErrors(errors);
    return isValid;
  };
  
  // Функция для изменения пароля
  const handleChangePassword = async () => {
    // Проверяем валидность полей
    if (!validatePasswordFields()) {
      return;
    }
    
    try {
      setIsLoading(true);
      
      const response = await fetch(`/api/users/${user.id}/password`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          currentPassword: passwordData.currentPassword,
          newPassword: passwordData.newPassword,
        }),
      });
      
      const data = await response.json();
      
      if (!response.ok) {
        if (data.error === 'Incorrect password') {
          setPasswordErrors(prev => ({
            ...prev,
            currentPassword: 'Неверный текущий пароль'
          }));
          return;
        }
        
        throw new Error(data.error || 'Ошибка при смене пароля');
      }
      
      // Сбрасываем поля пароля
      setPasswordData({
        currentPassword: '',
        newPassword: '',
        confirmPassword: '',
      });
      
      toast.success('Пароль успешно изменен');
    } catch (error: unknown) {
      console.error('Ошибка при смене пароля:', error);
      toast.error(error instanceof Error ? error.message : 'Не удалось изменить пароль');
    } finally {
      setIsLoading(false);
    }
  };
  
  // Получение инициалов для аватара
  const getInitials = () => {
    if (!user.name) return "U";
    
    const names = user.name.split(" ");
    if (names.length === 1) return names[0].charAt(0).toUpperCase();
    
    return `${names[0].charAt(0)}${names[names.length - 1].charAt(0)}`.toUpperCase();
  };
  
  // Определение роли пользователя на русском языке
  const getRoleName = () => {
    switch (user.role) {
      case "ADMIN":
        return "Администратор";
      case "USER":
        return "Пользователь";
      case "MODERATOR":
        return "Модератор";
      default:
        return user.role || "Пользователь";
    }
  };
  
  // Получение цвета для бейджа роли
  const getRoleColor = () => {
    switch (user.role) {
      case "ADMIN":
        return "bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-400";
      case "MODERATOR":
        return "bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-400";
      default:
        return "bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-400";
    }
  };
  
  // Анимации для компонентов
  const containerVariants = {
    hidden: { opacity: 0 },
    visible: { 
      opacity: 1,
      transition: { 
        staggerChildren: 0.1,
        delayChildren: 0.2,
      } 
    },
  };
  
  const itemVariants = {
    hidden: { y: 20, opacity: 0 },
    visible: { 
      y: 0, 
      opacity: 1,
      transition: { type: "spring", stiffness: 300, damping: 24 }
    },
  };
  
  // Рендер содержимого вкладки безопасности
  const renderSecurityTab = () => {
    return (
      <div className="space-y-6 max-w-xl mx-auto">
        <div className="bg-card border rounded-lg p-6 shadow-sm">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-lg font-semibold">Изменение пароля</h3>
            <Button 
              variant="outline" 
              size="sm" 
              onClick={() => setShowPasswordForm(false)}
            >
              Назад
            </Button>
          </div>
          
          <div className="space-y-4">
            <div>
              <Label htmlFor="currentPassword">Текущий пароль</Label>
              <Input
                id="currentPassword"
                name="currentPassword"
                type="password"
                value={passwordData.currentPassword}
                onChange={handlePasswordChange}
                className={passwordErrors.currentPassword ? "border-red-500" : ""}
              />
              {passwordErrors.currentPassword && (
                <p className="text-red-500 text-sm mt-1">{passwordErrors.currentPassword}</p>
              )}
            </div>
            
            <div>
              <Label htmlFor="newPassword">Новый пароль</Label>
              <Input
                id="newPassword"
                name="newPassword"
                type="password"
                value={passwordData.newPassword}
                onChange={handlePasswordChange}
                className={passwordErrors.newPassword ? "border-red-500" : ""}
              />
              {passwordErrors.newPassword && (
                <p className="text-red-500 text-sm mt-1">{passwordErrors.newPassword}</p>
              )}
            </div>
            
            <div>
              <Label htmlFor="confirmPassword">Подтвердите новый пароль</Label>
              <Input
                id="confirmPassword"
                name="confirmPassword"
                type="password"
                value={passwordData.confirmPassword}
                onChange={handlePasswordChange}
                className={passwordErrors.confirmPassword ? "border-red-500" : ""}
              />
              {passwordErrors.confirmPassword && (
                <p className="text-red-500 text-sm mt-1">{passwordErrors.confirmPassword}</p>
              )}
            </div>
            
            <div className="pt-2">
              <Button 
                onClick={handleChangePassword} 
                disabled={isLoading}
                className="w-full sm:w-auto"
              >
                {isLoading ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    Изменение...
                  </>
                ) : 'Изменить пароль'}
              </Button>
            </div>
          </div>
        </div>
        
        <div className="bg-card border rounded-lg p-6 shadow-sm">
          <h3 className="text-lg font-semibold mb-2">Безопасность аккаунта</h3>
          <p className="text-muted-foreground text-sm mb-4">
            Дополнительные настройки безопасности для вашего аккаунта
          </p>
          
          {/* Здесь могут быть дополнительные настройки безопасности */}
          <div className="text-muted-foreground text-sm">
            Учетная запись создана: {user.createdAt ? new Date(user.createdAt).toLocaleDateString() : format(new Date(), "dd.MM.yyyy", { locale: ru })}
          </div>
        </div>
      </div>
    );
  };
  
  // Функция для выхода из системы с использованием кастомной функции signOut
  const handleSignOut = () => {
    if (typeof window !== 'undefined' && (window as any).signOut) {
      (window as any).signOut({ callbackUrl: "/" });
    } else {
      signOut({ callbackUrl: "/" });
    }
  };
  
  // Обработчик изменения настроек уведомлений
  const handleNotificationToggle = (setting: string) => {
    setNotificationSettings(prev => ({
      ...prev,
      [setting]: !prev[setting as keyof typeof prev]
    }));
  };
  
  // Сохранение настроек уведомлений
  const saveNotificationSettings = async () => {
    try {
      setSavingNotificationSettings(true);
      
      const response = await fetch(`/api/users/${user.id}/notifications`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(notificationSettings),
      });
      
      if (!response.ok) {
        throw new Error('Не удалось сохранить настройки уведомлений');
      }
      
      toast.success('Настройки уведомлений сохранены');
    } catch (error) {
      console.error("Error saving notification settings:", error);
      toast.error('Ошибка при сохранении настроек уведомлений');
    } finally {
      setSavingNotificationSettings(false);
    }
  };
  
  return (
    <div className="flex flex-col min-h-screen">
      <Header />
      
      <main className="flex-1 px-4 sm:px-6 py-8 max-w-5xl mx-auto w-full">
        <div className="h-10 sm:h-10"></div>
        
        <motion.div
          initial={{ opacity: 0, y: -20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5 }}
          className="mb-8"
        >
          <h1 className="text-2xl sm:text-3xl font-bold">Мой профиль</h1>
          <p className="text-muted-foreground mt-1">
            Управляйте данными вашего аккаунта и настройками
          </p>
        </motion.div>
        
        <motion.div
          variants={containerVariants}
          initial="hidden"
          animate="visible"
        >
          <motion.div variants={itemVariants}>
            <Card className="flex flex-col shadow-sm">
              <div className="p-6 pt-4 pb-0">
                <Tabs 
                  defaultValue="profile" 
                  value={activeTab} 
                  onValueChange={setActiveTab}
                  className="w-full"
                >
                  <TabsList className="w-full sm:w-fit grid grid-cols-3">
                    <TabsTrigger value="profile" className="flex items-center gap-1.5 justify-center">
                      <User className="h-4 w-4" />
                      <span className="hidden sm:inline-block">Профиль</span>
                    </TabsTrigger>
                    <TabsTrigger value="security" className="flex items-center gap-1.5 justify-center">
                      <Shield className="h-4 w-4" />
                      <span className="hidden sm:inline-block">Безопасность</span>
                    </TabsTrigger>
                    <TabsTrigger 
                      value="notifications"
                      className="flex items-center gap-1.5 justify-center"
                      onClick={() => setActiveTab("notifications")}
                    >
                      <Bell className="h-4 w-4" />
                      <span className="hidden sm:inline-block">Уведомления</span>
                    </TabsTrigger>
                  </TabsList>
                  
                  <div className="mt-6 border-t pt-6">
                    <AnimatePresence mode="wait">
                      {/* Вкладка Профиль */}
                      {activeTab === "profile" && (
                        <motion.div
                          key="profile"
                          initial={{ opacity: 0, y: 10 }}
                          animate={{ opacity: 1, y: 0 }}
                          exit={{ opacity: 0, y: -10 }}
                          transition={{ duration: 0.2 }}
                        >
                          <TabsContent value="profile" className="space-y-6">
                            <motion.div 
                              variants={containerVariants}
                              initial="hidden"
                              animate="visible"
                              className="space-y-6"
                            >
                              <motion.div 
                                variants={itemVariants} 
                                className="flex flex-col items-center justify-center text-center mb-8"
                              >
                                <div className="relative group">
                                  <Avatar className="h-32 w-32 border-4 border-background dark:border-black shadow-xl">
                                    {avatarPreview ? (
                                      <div className="h-full w-full relative overflow-hidden rounded-full">
                                        <img 
                                          src={avatarPreview} 
                                          alt={user.name || "User"} 
                                          className="h-full w-full object-cover"
                                        />
                                      </div>
                                    ) : (
                                      <AvatarFallback className="text-4xl bg-primary/10 text-primary font-semibold">
                                        {getInitials()}
                                      </AvatarFallback>
                                    )}
                                  </Avatar>
                                  
                                  <div 
                                    className="absolute inset-0 bg-black/40 rounded-full flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity cursor-pointer"
                                    onClick={triggerFileInput}
                                  >
                                    <div className="text-white text-sm font-medium">Изменить фото</div>
                                  </div>
                                  
                                  <input 
                                    type="file"
                                    ref={fileInputRef}
                                    onChange={handleAvatarChange}
                                    className="hidden"
                                    accept="image/*"
                                  />
                                  
                                  {avatarFile && (
                                    <div className="mt-2 flex justify-center">
                                      <Button 
                                        size="sm" 
                                        onClick={uploadAvatar} 
                                        disabled={uploadingAvatar}
                                        className="w-full"
                                      >
                                        {uploadingAvatar ? (
                                          <Loader2 className="h-4 w-4 animate-spin mr-2" />
                                        ) : (
                                          <Save className="h-4 w-4 mr-2" />
                                        )}
                                        Сохранить фото
                                      </Button>
                                    </div>
                                  )}
                                </div>
                                
                                <h2 className="text-2xl sm:text-3xl font-bold mt-4">{user.name}</h2>
                                <Badge className={`mt-2 px-2 py-1 rounded-md ${getRoleColor()}`}>
                                  {getRoleName()}
                                </Badge>
                              </motion.div>
                              
                              <motion.div variants={itemVariants}>
                                <div className="flex items-center justify-between mb-4">
                                  <div>
                                    <h3 className="text-lg font-semibold">Личная информация</h3>
                                    <p className="text-sm text-muted-foreground">
                                      Обновите ваши личные данные
                                    </p>
                                  </div>
                                  <Button 
                                    variant={editMode ? "default" : "outline"}
                                    size="sm" 
                                    onClick={editMode ? handleSave : () => setEditMode(true)}
                                    disabled={isLoading}
                                  >
                                    {editMode ? (
                                      <>
                                        <Save className="w-4 h-4 mr-2" />
                                        {isLoading ? "Сохранение..." : "Сохранить"}
                                      </>
                                    ) : (
                                      <>
                                        <Pencil className="w-4 h-4 mr-2" />
                                        Редактировать
                                      </>
                                    )}
                                  </Button>
                                </div>
                                
                                <div className="space-y-4">
                                  <div className="grid gap-4">
                                    <div className="grid gap-2">
                                      <Label htmlFor="name">Имя</Label>
                                      <Input
                                        id="name"
                                        name="name"
                                        value={userData.name}
                                        onChange={handleChange}
                                        disabled={!editMode || isLoading}
                                      />
                                    </div>
                                    <div className="grid gap-2">
                                      <Label htmlFor="email">Email</Label>
                                      <Input
                                        id="email"
                                        name="email"
                                        type="email"
                                        value={userData.email}
                                        onChange={handleChange}
                                        disabled={!editMode || isLoading}
                                      />
                                    </div>
                                    <div className="grid gap-2">
                                      <Label htmlFor="phone">Телефон</Label>
                                      <Input
                                        id="phone"
                                        name="phone"
                                        type="tel"
                                        value={userData.phone}
                                        onChange={handleChange}
                                        disabled={!editMode || isLoading}
                                      />
                                    </div>
                                  </div>
                                </div>
                              </motion.div>
                              
                              {/* Добавляем компонент MyPromoCodes */}
                              <motion.div variants={itemVariants} className="mt-6">
                                <MyPromoCodes />
                              </motion.div>
                              
                            </motion.div>
                          </TabsContent>
                        </motion.div>
                      )}
                      
                      {/* Вкладка Безопасность */}
                      {activeTab === "security" && (
                        <motion.div
                          key="security"
                          initial={{ opacity: 0, y: 10 }}
                          animate={{ opacity: 1, y: 0 }}
                          exit={{ opacity: 0, y: -10 }}
                          transition={{ duration: 0.2 }}
                        >
                          <TabsContent value="security" className="mt-0 space-y-6">
                            {showPasswordForm ? (
                              // Форма изменения пароля
                              renderSecurityTab()
                            ) : (
                              // Информация о безопасности
                              <div>
                                <div className="mb-4">
                                  <h3 className="text-lg font-semibold">Пароль и безопасность</h3>
                                  <p className="text-sm text-muted-foreground">
                                    Управляйте настройками безопасности вашей учетной записи
                                  </p>
                                </div>
                                
                                <div className="space-y-4">
                                  <div className="border rounded-lg p-4">
                                    <div className="flex items-center justify-between mb-4">
                                      <div className="flex items-center gap-2">
                                        <Key className="h-4 w-4 text-muted-foreground" />
                                        <h3 className="font-medium">Изменение пароля</h3>
                                      </div>
                                      <Button 
                                        size="sm" 
                                        variant="outline"
                                        onClick={() => setShowPasswordForm(true)}
                                      >
                                        Изменить
                                      </Button>
                                    </div>
                                    <p className="text-sm text-muted-foreground">
                                      Рекомендуется регулярно обновлять пароль для повышения безопасности учетной записи.
                                    </p>
                                  </div>
                                </div>
                              </div>
                            )}
                          </TabsContent>
                        </motion.div>
                      )}
                      
                      {/* Вкладка Уведомления */}
                      {activeTab === "notifications" && (
                        <motion.div
                          key="notifications"
                          initial={{ opacity: 0, y: 10 }}
                          animate={{ opacity: 1, y: 0 }}
                          exit={{ opacity: 0, y: -10 }}
                          transition={{ duration: 0.2 }}
                        >
                          <TabsContent value="notifications" className="mt-0 space-y-6">
                            <div>
                              <div className="mb-4">
                                <h3 className="text-lg font-semibold">Настройки уведомлений</h3>
                                <p className="text-sm text-muted-foreground">
                                  Настройте способы получения уведомлений и типы сообщений
                                </p>
                              </div>
                              
                              <div className="space-y-4">
                                <Card className="border bg-card/50 backdrop-blur-sm overflow-hidden">
                                  <CardHeader className="pb-3 border-b">
                                    <div className="flex items-center gap-2">
                                      <Bell className="h-5 w-5 text-primary" />
                                      <CardTitle className="text-xl">Настройки уведомлений</CardTitle>
                                    </div>
                                    <CardDescription>
                                      Выберите, какие уведомления вы хотите получать и как
                                    </CardDescription>
                                  </CardHeader>
                                  <CardContent className="space-y-6 pt-6">
                                    <div className="space-y-4">
                                      <div className="flex items-center gap-2">
                                        <div className="h-8 w-8 rounded-full bg-primary/10 flex items-center justify-center">
                                          <MessageSquare className="h-4 w-4 text-primary" />
                                        </div>
                                        <h3 className="text-base font-medium">Способы уведомлений</h3>
                                      </div>
                                      
                                      <div className="space-y-3">
                                        <div className="flex items-center justify-between p-3 rounded-lg border border-border/50 bg-background/50 hover:bg-background transition-colors">
                                          <div>
                                            <p className="font-medium">Уведомления в Telegram</p>
                                            <p className="text-sm text-muted-foreground">
                                              {user.telegramId 
                                                ? "Ваш аккаунт подключен к Telegram" 
                                                : "Подключите бота для уведомлений в Telegram"}
                                            </p>
                                          </div>
                                          <Switch 
                                            checked={notificationSettings.telegramEnabled}
                                            onCheckedChange={() => handleNotificationToggle('telegramEnabled')}
                                            disabled={!user.telegramId}
                                          />
                                        </div>
                                      </div>
                                    </div>
                                    
                                    <Separator className="bg-border/50" />
                                    
                                    <div className="space-y-4 pb-3">
                                      <div className="flex items-center gap-2">
                                        <div className="h-8 w-8 rounded-full bg-primary/10 flex items-center justify-center">
                                          <Bell className="h-4 w-4 text-primary" />
                                        </div>
                                        <h3 className="text-base font-medium">Типы уведомлений</h3>
                                      </div>
                                      
                                      <div className="grid gap-3 sm:grid-cols-1 md:grid-cols-2">
                                        <div className="flex items-center justify-between p-3 rounded-lg border border-border/50 bg-background/50 hover:bg-background transition-colors">
                                          <div className="space-y-0.5">
                                            <div className="flex items-center gap-1.5">
                                              <CalendarClock className="h-4 w-4 text-primary/70" />
                                              <p className="font-medium">Напоминания о записях</p>
                                            </div>
                                            <p className="text-sm text-muted-foreground pl-5.5">
                                              Напоминания о предстоящих записях за 1 день
                                            </p>
                                          </div>
                                          <Switch 
                                            checked={notificationSettings.appointmentReminder}
                                            onCheckedChange={() => handleNotificationToggle('appointmentReminder')}
                                          />
                                        </div>
                                        
                                        <div className="flex items-center justify-between p-3 rounded-lg border border-border/50 bg-background/50 hover:bg-background transition-colors">
                                          <div className="space-y-0.5">
                                            <div className="flex items-center gap-1.5">
                                              <Clock className="h-4 w-4 text-primary/70" />
                                              <p className="font-medium">Изменения в записях</p>
                                            </div>
                                            <p className="text-sm text-muted-foreground pl-5.5">
                                              Уведомления об изменении времени или мастера
                                            </p>
                                          </div>
                                          <Switch 
                                            checked={notificationSettings.appointmentChange}
                                            onCheckedChange={() => handleNotificationToggle('appointmentChange')}
                                          />
                                        </div>
                                        
                                        <div className="flex items-center justify-between p-3 rounded-lg border border-border/50 bg-background/50 hover:bg-background transition-colors">
                                          <div className="space-y-0.5">
                                            <div className="flex items-center gap-1.5">
                                              <CalendarX className="h-4 w-4 text-primary/70" />
                                              <p className="font-medium">Отмена записей</p>
                                            </div>
                                            <p className="text-sm text-muted-foreground pl-5.5">
                                              Уведомления об отмене записи
                                            </p>
                                          </div>
                                          <Switch 
                                            checked={notificationSettings.appointmentCancellation}
                                            onCheckedChange={() => handleNotificationToggle('appointmentCancellation')}
                                          />
                                        </div>
                                        
                                        <div className="flex items-center justify-between p-3 rounded-lg border border-border/50 bg-background/50 hover:bg-background transition-colors">
                                          <div className="space-y-0.5">
                                            <div className="flex items-center gap-1.5">
                                              <BadgeAlert className="h-4 w-4 text-primary/70" />
                                              <p className="font-medium">Специальные предложения</p>
                                            </div>
                                            <p className="text-sm text-muted-foreground pl-5.5">
                                              Акции, скидки и специальные предложения
                                            </p>
                                          </div>
                                          <Switch 
                                            checked={notificationSettings.specialOffers}
                                            onCheckedChange={() => handleNotificationToggle('specialOffers')}
                                          />
                                        </div>
                                      </div>
                                    </div>
                                  </CardContent>
                                  <CardFooter className="flex justify-center border-t pt-4 pb-1">
                                    <Button 
                                      onClick={saveNotificationSettings} 
                                      disabled={savingNotificationSettings}
                                      className="rounded-full px-6"
                                    >
                                      {savingNotificationSettings ? (
                                        <>
                                          <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                                          Сохранение...
                                        </>
                                      ) : (
                                        <>
                                          <Save className="mr-2 h-4 w-4" />
                                          Сохранить настройки
                                        </>
                                      )}
                                    </Button>
                                  </CardFooter>
                                </Card>
                              </div>
                            </div>
                          </TabsContent>
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </div>
                </Tabs>
              </div>
              
              {/* Мобильная кнопка выхода */}
              <div className="p-6 pt-4 md:hidden">
                <Button 
                  variant="outline" 
                  onClick={handleSignOut}
                  className="w-full flex items-center justify-center"
                >
                  <LogOut className="w-4 h-4 mr-2" />
                  Выйти из аккаунта
                </Button>
              </div>
            </Card>
          </motion.div>
        </motion.div>
      </main>
    </div>
  );
}

interface NotificationSettingProps {
  title: string;
  description: string;
  defaultChecked?: boolean;
}

function NotificationSetting({ title, description, defaultChecked = false }: NotificationSettingProps) {
  const [checked, setChecked] = useState(defaultChecked);
  
  return (
    <div className="flex items-center justify-between">
      <div className="space-y-0.5">
        <h4 className="text-sm font-medium">{title}</h4>
        <p className="text-xs text-muted-foreground">{description}</p>
      </div>
      <div className="flex items-center">
        <label className="relative inline-flex items-center cursor-pointer">
          <input
            type="checkbox"
            checked={checked}
            onChange={() => setChecked(!checked)}
            className="sr-only peer"
          />
          <div className="w-11 h-6 bg-gray-200 peer-focus:outline-none peer-focus:ring-4 peer-focus:ring-primary/50 dark:peer-focus:ring-primary/25 rounded-full peer dark:bg-gray-700 peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all dark:border-gray-600 peer-checked:bg-primary"></div>
        </label>
      </div>
    </div>
  );
} 