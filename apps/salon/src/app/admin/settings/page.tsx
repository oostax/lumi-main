"use client";

import React, { useState, useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { motion } from "framer-motion";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Skeleton } from "@/components/ui/skeleton";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import {
  IconBrandTelegram,
  IconAdjustments,
  IconPalette,
  IconFileInvoice,
  IconHome
} from "@tabler/icons-react";
import { useTheme } from "next-themes";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Separator } from "@/components/ui/separator";
import { 
  Loader2
} from "lucide-react";
import { useUnsavedChanges } from "@/hooks/use-unsaved-changes";
import { UnsavedChangesDialog } from "@/components/unsaved-changes-dialog";
import { useNavigationHandler } from "@/hooks/use-navigation-handler";

// Define types
interface Salon {
  id: string;
  name: string;
  address: string;
  phone: string;
  email?: string;
  description?: string;
  image?: string | null;
}

// Найти строку 1026 и изменить определение нашего интерфейса для событий
// Добавим новый тип события для обработки Select
type FormInputEvent = React.ChangeEvent<HTMLInputElement>;
type SelectChangeHandler = (name: string, value: string) => void;

export default function SettingsPage() {
  const [loading, setLoading] = useState(false);
  const { theme } = useTheme();
  const [isMounted, setIsMounted] = useState(false);
  
  // Создаем глобальную переменную для хранения функции saveSettings
  const notificationSettingsSaveRef = useRef<(() => void) | undefined>(undefined);

  const [activeTab, setActiveTab] = useState('homepage');
  const [hasGlobalUnsavedChanges, setHasGlobalUnsavedChanges] = useState(false);
  
  // Use navigation handler for the entire settings page
  useNavigationHandler(hasGlobalUnsavedChanges);
  
  // Set up event listeners for unsaved changes from child components
  useEffect(() => {
    const handleUnsavedChanges = (e: CustomEvent) => {
      setHasGlobalUnsavedChanges(e.detail?.hasChanges || false);
    };
    
    // Listen for events from child components
    window.addEventListener('settings:unsavedChanges' as any, handleUnsavedChanges);
    
    return () => {
      window.removeEventListener('settings:unsavedChanges' as any, handleUnsavedChanges);
    };
  }, []);

  useEffect(() => {
    setIsMounted(true);
  }, []);

  // Улучшенные варианты анимаций
  const containerVariants = {
    hidden: { opacity: 0 },
    visible: {
      opacity: 1,
      transition: {
        staggerChildren: 0.1,
        delayChildren: 0.2,
        duration: 0.6
      }
    }
  };

  const itemVariants = {
    hidden: { opacity: 0, y: 20 },
    visible: {
      opacity: 1,
      y: 0,
      transition: { 
        type: "spring", 
        damping: 15, 
        stiffness: 100 
      }
    }
  };

  const cardVariants = {
    hidden: { opacity: 0, scale: 0.95 },
    visible: {
      opacity: 1,
      scale: 1,
      transition: { 
        type: "spring", 
        damping: 15, 
        stiffness: 100 
      }
    }
  };

  // Анимация для табов
  const tabVariants = {
    hidden: { opacity: 0, x: -10 },
    visible: { 
      opacity: 1, 
      x: 0,
      transition: { duration: 0.3 } 
    }
  };

  // Loading state with skeleton UI
  if (loading || !isMounted) {
    return (
      <div className="space-y-6 p-4">
        <Skeleton className="h-12 w-[250px]" />
        <div className="grid gap-6">
          <Skeleton className="h-[300px] w-full" />
        </div>
      </div>
    );
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5 }}
      className="p-4 space-y-6"
    >
      <motion.h1
        initial={{ opacity: 0, x: -20 }}
        animate={{ opacity: 1, x: 0 }}
        transition={{ duration: 0.5, delay: 0.1 }}
        className="text-3xl font-bold tracking-tight mt-4 md:mt-0"
      >
        Настройки
      </motion.h1>

      <Tabs defaultValue="homepage" className="w-full">
        <motion.div 
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4, delay: 0.2 }}
          className="rounded-md bg-background overflow-hidden mb-4"
        >
          <div className="overflow-x-auto p-2">
            <TabsList className="grid grid-cols-4 w-full bg-muted/50 p-1 rounded-md h-auto">
              <motion.div variants={tabVariants} initial="hidden" animate="visible" transition={{ delay: 0.35 }} className="w-full">
                <TabsTrigger 
                  value="homepage" 
                  className="w-full flex items-center justify-center gap-1.5 relative px-3 py-2 rounded-md data-[state=active]:bg-background hover:bg-background/60 transition-colors"
                >
                  <IconHome className="h-4 w-4" />
                </TabsTrigger>
              </motion.div>
              <motion.div variants={tabVariants} initial="hidden" animate="visible" transition={{ delay: 0.4 }} className="w-full">
                <TabsTrigger 
                  value="notifications" 
                  className="w-full flex items-center justify-center gap-1.5 relative px-3 py-2 rounded-md data-[state=active]:bg-background hover:bg-background/60 transition-colors"
                >
                  <IconBrandTelegram className="h-4 w-4" />
                </TabsTrigger>
              </motion.div>
              <motion.div variants={tabVariants} initial="hidden" animate="visible" transition={{ delay: 0.5 }} className="w-full">
                <TabsTrigger 
                  value="finance-report" 
                  className="w-full flex items-center justify-center gap-1.5 relative px-3 py-2 rounded-md data-[state=active]:bg-background hover:bg-background/60 transition-colors"
                >
                  <IconFileInvoice className="h-4 w-4" />
                </TabsTrigger>
              </motion.div>
              <motion.div variants={tabVariants} initial="hidden" animate="visible" transition={{ delay: 0.6 }} className="w-full">
                <TabsTrigger 
                  value="appearance" 
                  className="w-full flex items-center justify-center gap-1.5 relative px-3 py-2 rounded-md data-[state=active]:bg-background hover:bg-background/60 transition-colors"
                >
                  <IconAdjustments className="h-4 w-4" />
                </TabsTrigger>
              </motion.div>
            </TabsList>
          </div>
        </motion.div>

        {/* Titles для вкладок */}
        <motion.div 
          variants={itemVariants}
          initial="hidden"
          animate="visible" 
          className="mb-6 text-center"
        >
          <TabsContent value="general" asChild>
            <h2 key="general-title" className="text-xl font-medium">Общие настройки системы</h2>
          </TabsContent>
          <TabsContent value="homepage" asChild>
            <h2 key="homepage-title" className="text-xl font-medium">Настройки сайта</h2>
          </TabsContent>
          <TabsContent value="notifications" asChild>
            <h2 key="notifications-title" className="text-xl font-medium">Настройка уведомлений</h2>
          </TabsContent>
          <TabsContent value="finance-report" asChild>
            <h2 key="finance-report-title" className="text-xl font-medium">Настройка финансового отчета</h2>
          </TabsContent>
          <TabsContent value="appearance" asChild>
            <h2 key="appearance-title" className="text-xl font-medium">Настройка оформления</h2>
          </TabsContent>
        </motion.div>

        <TabsContent value="general" className="space-y-4 mt-0">
          <motion.div
            key="general-content"
            variants={cardVariants}
            initial="hidden"
            animate="visible"
            transition={{ delay: 0.3 }}
            exit={{ 
              opacity: 0, 
              scale: 0.95, 
              transition: { duration: 0.2 } 
            }}
          >
            <Card>
              <CardHeader>
                <CardTitle>Общие настройки</CardTitle>
              </CardHeader>
              <CardContent>
                <p>Общие настройки системы будут доступны в ближайшем обновлении.</p>
              </CardContent>
            </Card>
          </motion.div>
        </TabsContent>

        <TabsContent value="homepage" className="space-y-4 mt-0">
          <motion.div
            key="homepage-content"
            variants={cardVariants}
            initial="hidden"
            animate="visible"
            transition={{ delay: 0.3 }}
            exit={{ 
              opacity: 0, 
              scale: 0.95, 
              transition: { duration: 0.2 } 
            }}
          >
            <Card>
              <CardHeader>
                <CardTitle>Настройки сайта</CardTitle>
                <CardDescription>
                  Настройте заголовки, тексты и элементы основных страниц сайта
                </CardDescription>
              </CardHeader>
              <CardContent>
                <HomepageSettings />
              </CardContent>
            </Card>
          </motion.div>
        </TabsContent>

        <TabsContent value="notifications" className="space-y-4 mt-0">
          <motion.div
            key="notifications-content"
            variants={cardVariants}
            initial="hidden"
            animate="visible"
            transition={{ delay: 0.3 }}
            exit={{ 
              opacity: 0, 
              scale: 0.95, 
              transition: { duration: 0.2 } 
            }}
          >
            <Card>
              <CardHeader className="flex flex-col sm:flex-row sm:justify-between sm:items-start gap-3">
                <div>
                  <CardTitle>Настройка уведомлений Telegram</CardTitle>
                  <CardDescription>
                    Настройте уведомления в Telegram для важных событий
                  </CardDescription>
                </div>
                
                <motion.div
                  whileHover={{ scale: 1.03 }}
                  whileTap={{ scale: 0.97 }}
                >
                  <Button 
                    onClick={() => {
                      if (notificationSettingsSaveRef.current) {
                        notificationSettingsSaveRef.current();
                      }
                    }} 
                    className="relative overflow-hidden whitespace-nowrap w-full sm:w-auto mt-2 sm:mt-0"
                  >
                    Сохранить настройки
                  </Button>
                </motion.div>
              </CardHeader>
              <CardContent>
                <NotificationSettings saveRef={notificationSettingsSaveRef} />
              </CardContent>
            </Card>
          </motion.div>
        </TabsContent>

        <TabsContent value="finance-report" className="space-y-4 mt-0">
          <motion.div
            key="finance-report-content"
            variants={cardVariants}
            initial="hidden"
            animate="visible"
            transition={{ delay: 0.3 }}
            exit={{ 
              opacity: 0, 
              scale: 0.95, 
              transition: { duration: 0.2 } 
            }}
          >
            <Card>
              <CardHeader>
                <CardTitle>Настройки финансовой отчетности</CardTitle>
                <CardDescription>
                  Введите данные организации для автоматического заполнения налоговых деклараций и отчетов
                </CardDescription>
              </CardHeader>
              <CardContent>
                <FinancialReportSettings />
              </CardContent>
            </Card>
          </motion.div>
        </TabsContent>

        <TabsContent value="appearance" className="space-y-4 mt-0">
          <motion.div
            key="appearance-content"
            variants={cardVariants}
            initial="hidden"
            animate="visible"
            transition={{ delay: 0.3 }}
            exit={{ 
              opacity: 0, 
              scale: 0.95, 
              transition: { duration: 0.2 } 
            }}
          >
            <Card>
              <CardContent className="space-y-6">
                <ThemeSelector />
              </CardContent>
            </Card>
          </motion.div>
        </TabsContent>
      </Tabs>
    </motion.div>
  );
}

function ThemeSelector() {
  const { theme, setTheme, resolvedTheme } = useTheme();
  const [isMounted, setIsMounted] = useState(false);
  const [isDarkMode, setIsDarkMode] = useState(false);
  const [baseTheme, setBaseTheme] = useState('zinc');
  const [isLoading, setIsLoading] = useState(false);
  
  // Загрузка глобальной темы с сервера
  useEffect(() => {
    const loadGlobalTheme = async () => {
      try {
        const response = await fetch('/api/site-settings');
        if (response.ok) {
          const data = await response.json();
          
          // Если на сервере есть сохраненная базовая тема, используем её
          if (data.baseTheme) {
            setBaseTheme(data.baseTheme);
            
            // Применяем базовую тему, но сохраняем текущий режим (светлый/темный)
            const isDark = theme === 'dark' || (theme && theme.endsWith('-dark'));
            const newTheme = isDark ? `${data.baseTheme}-dark` : data.baseTheme;
            setTheme(newTheme);
          }
        }
      } catch (error) {
        console.error("Ошибка при загрузке глобальной темы:", error);
      }
    };
    
    if (isMounted) {
      loadGlobalTheme();
    }
  }, [isMounted, setTheme]);
  
  // Убедимся, что компонент монтирован, чтобы избежать проблем с гидратацией
  useEffect(() => {
    setIsMounted(true);
    
    // Инициализация isDarkMode и baseTheme на основе текущей темы
    if (theme) {
      console.log("Current theme:", theme);
      
      // Определяем, темная ли тема сейчас активна
      const currentIsDarkMode = theme === 'dark' || theme.endsWith('-dark');
      setIsDarkMode(currentIsDarkMode);
      
      // Определяем базовую тему (без суффикса -dark)
      let currentBaseTheme = theme;
      if (currentIsDarkMode && theme.endsWith('-dark')) {
        currentBaseTheme = theme.replace('-dark', '');
      }
      
      // Устанавливаем базовую тему
      setBaseTheme(currentBaseTheme);
      
      console.log(`Initialized theme state: baseTheme=${currentBaseTheme}, isDarkMode=${currentIsDarkMode}`);
    }
  }, [theme]);

  // Отдельный useEffect для сохранения в localStorage
  useEffect(() => {
    if (isMounted && theme) {
      const newTheme = isDarkMode 
        ? (baseTheme.endsWith('-dark') ? baseTheme : `${baseTheme}-dark`)
        : (baseTheme.endsWith('-dark') ? baseTheme.replace('-dark', '') : baseTheme);
      
      localStorage.setItem('theme', newTheme);
      console.log(`Saved theme to localStorage: ${newTheme}`);
    }
  }, [theme, isMounted, isDarkMode, baseTheme]);
  


  // Функция для изменения базовой темы - теперь сохраняет на сервере
  const changeBaseTheme = async (value: string) => {
    setIsLoading(true);
    console.log("Changing base theme to:", value);
    setBaseTheme(value);
    
    // Определяем текущий режим
    const currentIsDarkMode = isDarkMode;
    
    // Применяем тему с текущими настройками темной/светлой темы
    const newTheme = currentIsDarkMode ? `${value}-dark` : value;
    console.log(`Setting theme to ${newTheme} (isDarkMode: ${currentIsDarkMode})`);
    
    // Устанавливаем тему через next-themes
    setTheme(newTheme);
    
    // Немедленно применяем тему через DOM для мгновенного эффекта
    if (typeof window !== 'undefined') {
      // Устанавливаем data-theme атрибут
      document.documentElement.setAttribute('data-theme', newTheme);
      
      // Устанавливаем класс dark, если нужен темный режим
      if (currentIsDarkMode) {
        document.documentElement.classList.add('dark');
      } else {
        document.documentElement.classList.remove('dark');
      }
    }
    
    // Сохраняем полную тему в localStorage
    localStorage.setItem('theme', newTheme);
    
    try {
      // Отправляем только baseTheme на сервер
      const response = await fetch('/api/site-settings', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ baseTheme: value })
      });
      
      if (response.ok) {
        toast.success(`Базовая тема "${value}" применена глобально для всех пользователей сайта`);
        
        // Создаем и диспетчеризуем пользовательское событие для уведомления других компонентов
        if (typeof window !== 'undefined') {
          const settingsEvent = new CustomEvent('settingsChanged', { 
            detail: { settings: { baseTheme: value } }
          });
          window.dispatchEvent(settingsEvent);
          
          // Обновляем локальный кэш настроек
          localStorage.removeItem('site-settings-cache');
          localStorage.removeItem('site-settings-cache-expiry');
        }
      } else {
        toast.error('Не удалось сохранить глобальную тему на сервере');
      }
    } catch (error) {
      console.error("Ошибка при сохранении глобальной темы:", error);
      toast.error('Ошибка при сохранении глобальной темы');
    } finally {
      setIsLoading(false);
    }
  };
  
  if (!isMounted) {
    return <div className="space-y-6">
      <div className="space-y-2">
        <Skeleton className="h-6 w-32" />
        <Skeleton className="h-8 w-full" />
      </div>
      <div className="space-y-2 pt-6">
        <Skeleton className="h-6 w-32" />
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mt-4">
          <Skeleton className="h-32 w-full" />
          <Skeleton className="h-32 w-full" />
          <Skeleton className="h-32 w-full" />
        </div>
      </div>
    </div>;
  }

  return (
    <div className="space-y-6">
      <div className="space-y-2">
        <h3 className="text-lg font-medium">Цветовая схема</h3>
        <p className="text-sm text-muted-foreground">
          Выберите основной цвет для интерфейса (применяется глобально для всех пользователей)
        </p>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mt-4">
          {/* Черная тема */}
          <Card
            className={`cursor-pointer overflow-hidden relative group ${
              baseTheme === 'black' ? 'border-primary' : 'border-border'
            } hover:shadow-md transition-all`}
            onClick={() => !isLoading && changeBaseTheme('black')}
          >
            <div className="absolute inset-0 bg-black pointer-events-none" />
            <div className="relative p-4 flex items-center justify-center h-24">
              <IconPalette className="h-8 w-8 text-white" />
            </div>
            <CardContent className="p-4 pt-0 text-center bg-white dark:bg-black">
              <p className="font-medium">Черный</p>
            </CardContent>
          </Card>

          {/* Тема Loanza */}
          <Card
            className={`cursor-pointer overflow-hidden relative group ${
              baseTheme === 'loanza' ? 'border-primary' : 'border-border'
            } hover:shadow-md transition-all`}
            onClick={() => !isLoading && changeBaseTheme('loanza')}
          >
            <div className="absolute inset-0 bg-gradient-to-br from-purple-600 via-indigo-600 to-blue-500 pointer-events-none" />
            <div className="relative p-4 flex items-center justify-center h-24">
              <IconPalette className="h-8 w-8 text-white" />
            </div>
            <CardContent className="p-4 pt-0 text-center bg-white dark:bg-black">
              <p className="font-medium">Loanza</p>
            </CardContent>
          </Card>

          {/* Тема Aurora */}
          <Card
            className={`cursor-pointer overflow-hidden relative group ${
              baseTheme === 'aurora' ? 'border-primary' : 'border-border'
            } hover:shadow-md transition-all`}
            onClick={() => !isLoading && changeBaseTheme('aurora')}
          >
            <div className="absolute inset-0 bg-gradient-to-br from-green-400 via-teal-500 to-blue-600 pointer-events-none" />
            <div className="relative p-4 flex items-center justify-center h-24">
              <IconPalette className="h-8 w-8 text-white" />
            </div>
            <CardContent className="p-4 pt-0 text-center bg-white dark:bg-black">
              <p className="font-medium">Aurora</p>
            </CardContent>
          </Card>

          {/* Тема Sunset */}
          <Card
            className={`cursor-pointer overflow-hidden relative group ${
              baseTheme === 'sunset' ? 'border-primary' : 'border-border'
            } hover:shadow-md transition-all`}
            onClick={() => !isLoading && changeBaseTheme('sunset')}
          >
            <div className="absolute inset-0 bg-gradient-to-br from-orange-500 via-pink-600 to-purple-700 pointer-events-none" />
            <div className="relative p-4 flex items-center justify-center h-24">
              <IconPalette className="h-8 w-8 text-white" />
            </div>
            <CardContent className="p-4 pt-0 text-center bg-white dark:bg-black">
              <p className="font-medium">Sunset</p>
            </CardContent>
          </Card>

          {/* Тема Emerald */}
          <Card
            className={`cursor-pointer overflow-hidden relative group ${
              baseTheme === 'emerald' ? 'border-primary' : 'border-border'
            } hover:shadow-md transition-all`}
            onClick={() => !isLoading && changeBaseTheme('emerald')}
          >
            <div className="absolute inset-0 bg-gradient-to-br from-emerald-500 via-green-600 to-teal-700 pointer-events-none" />
            <div className="relative p-4 flex items-center justify-center h-24">
              <IconPalette className="h-8 w-8 text-white" />
            </div>
            <CardContent className="p-4 pt-0 text-center bg-white dark:bg-black">
              <p className="font-medium">Emerald</p>
            </CardContent>
          </Card>

          {/* Тема Cosmic */}
          <Card
            className={`cursor-pointer overflow-hidden relative group ${
              baseTheme === 'cosmic' ? 'border-primary' : 'border-border'
            } hover:shadow-md transition-all`}
            onClick={() => !isLoading && changeBaseTheme('cosmic')}
          >
            <div className="absolute inset-0 bg-gradient-to-br from-violet-600 via-fuchsia-500 to-pink-600 pointer-events-none" />
            <div className="relative p-4 flex items-center justify-center h-24">
              <IconPalette className="h-8 w-8 text-white" />
            </div>
            <CardContent className="p-4 pt-0 text-center bg-white dark:bg-black">
              <p className="font-medium">Cosmic</p>
            </CardContent>
          </Card>
        </div>
        {isLoading && (
          <div className="flex items-center mt-4 text-sm text-muted-foreground">
            <Loader2 className="h-4 w-4 mr-2 animate-spin" />
            Применение темы...
          </div>
        )}
      </div>
    </div>
  );
}

function FinancialReportSettings() {
  const [settings, setSettings] = useState({
    companyName: '',
    inn: '',
    kpp: '',
    taxAuthorityCode: '',
    legalAddress: '',
    directorName: '',
    taxSystemType: 'usn_income',
    oktmo: '',
  });
  
  const [originalSettings, setOriginalSettings] = useState({
    companyName: '',
    inn: '',
    kpp: '',
    taxAuthorityCode: '',
    legalAddress: '',
    directorName: '',
    taxSystemType: 'usn_income',
    oktmo: '',
  });
  
  // Добавим состояние для ошибок валидации
  const [validationErrors, setValidationErrors] = useState<{[key: string]: string}>({});
  const [isSaving, setIsSaving] = useState(false);
  const [isLoaded, setIsLoaded] = useState(false);
  const [hasUnsavedChanges, setHasUnsavedChanges] = useState(false);
  const router = useRouter();
  
  // Setup unsaved changes tracking
  const {
    showConfirmation,
    handleNavigate,
    handleConfirm,
    handleCancel
  } = useUnsavedChanges(hasUnsavedChanges);
  
  // Функция для валидации полей
  const validateField = (name: string, value: string): string => {
    switch (name) {
      case 'inn':
        if (value && !/^\d{10}(\d{2})?$/.test(value)) {
          return 'ИНН должен содержать 10 цифр (для юр. лица) или 12 цифр (для ИП)';
        }
        break;
      case 'kpp':
        if (value && !/^\d{9}$/.test(value)) {
          return 'КПП должен содержать 9 цифр';
        }
        break;
      case 'oktmo':
        if (value && !/^\d{8,11}$/.test(value)) {
          return 'ОКТМО должен содержать 8 или 11 цифр';
        }
        break;
      case 'taxAuthorityCode':
        if (value && !/^\d{4}$/.test(value)) {
          return 'Код налогового органа должен содержать 4 цифры';
        }
        break;
      case 'companyName':
        if (value && value.length > 150) {
          return 'Название организации не должно превышать 150 символов';
        }
        break;
    }
    return '';
  };
  
  // Валидация всех полей
  const validateAllFields = (): boolean => {
    const errors: {[key: string]: string} = {};
    let isValid = true;
    
    Object.entries(settings).forEach(([key, value]) => {
      if (typeof value === 'string') {
        const error = validateField(key, value);
        if (error) {
          errors[key] = error;
          isValid = false;
        }
      }
    });
    
    setValidationErrors(errors);
    return isValid;
  };
  
  // Загрузка сохраненных настроек из API
  useEffect(() => {
    const loadSettings = async () => {
      try {
        const response = await fetch('/api/financial-settings?salonId=default');
        if (!response.ok) {
          throw new Error(`Failed to load settings: ${response.status}`);
        }
        
        const data = await response.json();
        const loadedSettings = {
          companyName: data.companyName || '',
          inn: data.inn || '',
          kpp: data.kpp || '',
          taxAuthorityCode: data.taxAuthorityCode || '',
          legalAddress: data.legalAddress || '',
          directorName: data.directorName || '',
          taxSystemType: data.taxSystemType || 'usn_income',
          oktmo: data.oktmo || '',
        };
        
        setSettings(loadedSettings);
        setOriginalSettings(JSON.parse(JSON.stringify(loadedSettings))); // Deep copy
        setHasUnsavedChanges(false);
      } catch (error) {
        console.error('Ошибка загрузки настроек:', error);
        toast.error('Не удалось загрузить настройки');
      } finally {
        setIsLoaded(true);
      }
    };
    
    loadSettings();
  }, []);
  
  // Track changes
  useEffect(() => {
    if (!isLoaded) return; // Skip tracking until initial load is complete
    
    // Compare current settings with original settings
    const hasChanges = JSON.stringify(settings) !== JSON.stringify(originalSettings);
    setHasUnsavedChanges(hasChanges);
    
    // Notify parent component about unsaved changes
    const changeEvent = new CustomEvent('settings:unsavedChanges', {
      detail: { hasChanges }
    });
    window.dispatchEvent(changeEvent);
  }, [settings, originalSettings, isLoaded]);
  
  // Сохранение настроек через API
  const saveSettings = async () => {
    if (!validateAllFields()) {
      toast.error('Пожалуйста, исправьте ошибки в форме');
      return;
    }
    
    setIsSaving(true);
    try {
      const response = await fetch('/api/financial-settings', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          ...settings,
          salonId: 'default',
        }),
      });
      
      if (!response.ok) {
        throw new Error(`Failed to save settings: ${response.status}`);
      }
      
      // Update original settings to match current settings after successful save
      setOriginalSettings(JSON.parse(JSON.stringify(settings)));
      setHasUnsavedChanges(false);
      
      toast.success('Настройки успешно сохранены');
    } catch (error) {
      console.error('Ошибка сохранения настроек:', error);
      toast.error('Не удалось сохранить настройки');
    } finally {
      setIsSaving(false);
    }
  };
  
  const handleChange = (e: FormInputEvent) => {
    const { name, value } = e.target;
    setSettings(prev => ({ ...prev, [name]: value }));
    const error = validateField(name, value);
    setValidationErrors(prev => ({
      ...prev,
      [name]: error
    }));
  };
  
  const handleSelectChange: SelectChangeHandler = (name, value) => {
    setSettings(prev => ({ ...prev, [name]: value }));
  };
  
  if (!isLoaded) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-10 w-full" />
        <Skeleton className="h-10 w-full" />
        <Skeleton className="h-10 w-full" />
      </div>
    );
  }
  
  return (
    <motion.div 
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.4 }}
      className="space-y-6"
    >
      {/* Unsaved changes confirmation dialog */}
      <UnsavedChangesDialog
        open={showConfirmation}
        onConfirm={handleConfirm}
        onCancel={handleCancel}
      />
      
      <motion.div 
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.3, delay: 0.1 }}
      >
        <h3 className="text-lg font-medium">Основная информация</h3>
        
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <motion.div className="space-y-2">
            <Label htmlFor="compunknownName">Наименование организации / ИП</Label>
            <Input
              id="compunknownName"
              name="compunknownName"
              value={settings.companyName}
              onChange={handleChange}
              placeholder="ООО 'Компания' или ИП Иванов А.А."
              className={validationErrors.companyName ? 'border-red-500' : ''}
            />
            {validationErrors.companyName && (
              <p className="text-xs text-red-500">{validationErrors.companyName}</p>
            )}
          </motion.div>
          
          <motion.div className="space-y-2">
            <Label htmlFor="inn">ИНН</Label>
            <Input
              id="inn"
              name="inn"
              value={settings.inn}
              onChange={handleChange}
              placeholder="1234567890"
              className={validationErrors.inn ? 'border-red-500' : ''}
            />
            {validationErrors.inn && (
              <p className="text-xs text-red-500">{validationErrors.inn}</p>
            )}
          </motion.div>
          
          <motion.div className="space-y-2">
            <Label htmlFor="kpp">КПП</Label>
            <Input
              id="kpp"
              name="kpp"
              value={settings.kpp}
              onChange={handleChange}
              placeholder="123456789"
              className={validationErrors.kpp ? 'border-red-500' : ''}
            />
            {validationErrors.kpp && (
              <p className="text-xs text-red-500">{validationErrors.kpp}</p>
            )}
          </motion.div>
          
          <motion.div className="space-y-2">
            <Label htmlFor="oktmo">ОКТМО</Label>
            <Input
              id="oktmo"
              name="oktmo"
              value={settings.oktmo}
              onChange={handleChange}
              placeholder="45348000"
              className={validationErrors.oktmo ? 'border-red-500' : ''}
            />
            {validationErrors.oktmo && (
              <p className="text-xs text-red-500">{validationErrors.oktmo}</p>
            )}
          </motion.div>
          
          <motion.div className="space-y-2">
            <Label htmlFor="taxAuthorityCode">Код налогового органа</Label>
            <Input
              id="taxAuthorityCode"
              name="taxAuthorityCode"
              value={settings.taxAuthorityCode}
              onChange={handleChange}
              placeholder="1234"
              className={validationErrors.taxAuthorityCode ? 'border-red-500' : ''}
            />
            {validationErrors.taxAuthorityCode && (
              <p className="text-xs text-red-500">{validationErrors.taxAuthorityCode}</p>
            )}
          </motion.div>
        </div>
      </motion.div>
      
      <motion.div>
        <Separator />
      </motion.div>
      
      <motion.div className="space-y-4">
        <h3 className="text-lg font-medium">Адрес</h3>
        
        <div className="space-y-2">
          <Label htmlFor="legalAddress">Юридический адрес</Label>
          <Input
            id="legalAddress"
            name="legalAddress"
            value={settings.legalAddress}
            onChange={handleChange}
            placeholder="123456, г. Москва, ул. Примерная, д. 1, офис 1"
            className={validationErrors.legalAddress ? 'border-red-500' : ''}
          />
          {validationErrors.legalAddress && (
            <p className="text-xs text-red-500">{validationErrors.legalAddress}</p>
          )}
        </div>
      </motion.div>
      
      <motion.div>
        <Separator />
      </motion.div>
      
      <motion.div className="space-y-4">
        <h3 className="text-lg font-medium">Руководитель</h3>
        
        <div className="space-y-2">
          <Label htmlFor="directorName">ФИО руководителя</Label>
          <Input
            id="directorName"
            name="directorName"
            value={settings.directorName}
            onChange={handleChange}
            placeholder="Иванов Иван Иванович"
            className={validationErrors.directorName ? 'border-red-500' : ''}
          />
          {validationErrors.directorName && (
            <p className="text-xs text-red-500">{validationErrors.directorName}</p>
          )}
        </div>
      </motion.div>
      
      <motion.div>
        <Separator />
      </motion.div>
      
      <motion.div className="space-y-4">
        <h3 className="text-lg font-medium">Налогообложение</h3>
        
        <div className="space-y-2">
          <Label>Система налогообложения</Label>
          <Select
            value={settings.taxSystemType}
            onValueChange={(value) => handleSelectChange('taxSystemType', value)}
          >
            <SelectTrigger>
              <SelectValue placeholder="Выберите систему налогообложения" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="usn_income">УСН Доходы (6%)</SelectItem>
              <SelectItem value="usn_income_expenses">УСН Доходы минус расходы (15%)</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </motion.div>
      
      <motion.div className="flex justify-end">
        <motion.div
          whileHover={{ scale: 1.03 }}
          whileTap={{ scale: 0.97 }}
        >
          <Button 
            onClick={saveSettings} 
            disabled={isSaving}
            className="relative overflow-hidden"
          >
            {isSaving ? 'Сохранение...' : 'Сохранить настройки'}
            {isSaving && (
              <motion.div 
                className="absolute inset-0 bg-primary/20" 
                initial={{ x: '-100%' }}
                animate={{ x: '100%' }}
                transition={{ repeat: Infinity, duration: 1, ease: "linear" }}
              />
            )}
          </Button>
        </motion.div>
      </motion.div>
    </motion.div>
  );
}

function HomepageSettings() {
  // Дефолтные значения для настроек
  const defaultSettings = {
    // Настройки главной страницы
    badgeText: 'Салон красоты',
    projectName: 'Lumi',
    headerTitle: 'Преобразите себя в нашем салоне красоты',
    subTitle: 'Откройте для себя мир профессиональной красоты и ухода',
    
    // Настройки страницы услуг
    servicesBadgeText: 'Наши услуги',
    servicesTitle: 'Услуги',
    servicesSubtitle: 'Выберите услугу и запишитесь на процедуру в удобное для вас время',
    
    // Настройки страницы стилистов
    stylistsBadgeText: 'Профессионалы своего дела',
    stylistsTitle: 'Наши талантливые мастера',
    stylistsSubtitle: 'Наши мастера обладают высокой квалификацией и многолетним опытом работы',
    
    // Настройки страницы салонов
    salonsBadgeText: 'Наши салоны',
    salonsTitle: 'Салоны красоты',
    salonsSubtitle: 'Выберите ближайший салон и запишитесь на процедуру',
    
    // Настройки футера
    footerDescription: 'Салон красоты, где каждый клиент чувствует себя особенным.',
    footerPhone: '+7 (999) 123-45-67',
    footerEmail: 'info@beautysalon.ru',
    footerAddress: 'г. Москва, ул. Примерная, д. 123',
    footerWorkHours: 'Пн-Пт: 9:00 - 21:00',
    footerWeekendHours: 'Сб-Вс: 10:00 - 20:00',
    footerVkLink: 'https://vk.com',
    footerInstagramLink: 'https://instagram.com',
    footerTelegramLink: 'https://t.me/beauty_salon'
  };
  
  const [settings, setSettings] = useState(defaultSettings);
  const [originalSettings, setOriginalSettings] = useState(defaultSettings); // Store original settings
  const [validationErrors, setValidationErrors] = useState<{[key: string]: string}>({});
  const [isSaving, setIsSaving] = useState(false);
  const [isLoaded, setIsLoaded] = useState(false);
  const [activeTab, setActiveTab] = useState('main');
  const [hasUnsavedChanges, setHasUnsavedChanges] = useState(false);
  const router = useRouter();
  
  // Setup unsaved changes tracking
  const {
    showConfirmation,
    handleNavigate,
    handleConfirm,
    handleCancel
  } = useUnsavedChanges(hasUnsavedChanges);
  
  // Функция для валидации полей - сделаем менее строгой
  const validateField = (name: string, value: string): string => {
    switch (name) {
      case 'headerTitle':
      case 'servicesTitle':
      case 'stylistsTitle':
      case 'salonsTitle':
        if (value && value.length > 200) {
          return 'Заголовок не должен превышать 200 символов';
        }
        break;
      case 'subTitle':
      case 'servicesSubtitle':
      case 'stylistsSubtitle':
      case 'salonsSubtitle':
        if (value && value.length > 300) {
          return 'Подзаголовок не должен превышать 300 символов';
        }
        break;
    }
    return '';
  };
  
  // Валидация всех полей
  const validateAllFields = (): boolean => {
    const errors: {[key: string]: string} = {};
    let isValid = true;
    
    Object.entries(settings).forEach(([key, value]) => {
      if (typeof value === 'string') {
        const error = validateField(key, value);
        if (error) {
          errors[key] = error;
          isValid = false;
        }
      }
    });
    
    setValidationErrors(errors);
    return isValid;
  };
  
  // Загрузка сохраненных настроек с сервера
  useEffect(() => {
    const loadSettings = async () => {
      try {
        setIsLoaded(false);
        
        // Загружаем настройки с сервера через API
        const response = await fetch('/api/site-settings');
        
        if (response.ok) {
          const data = await response.json();
          
          // Если данные получены успешно, устанавливаем их
          if (data && Object.keys(data).length > 0) {
            const loadedSettings = {
              // Настройки главной страницы
              badgeText: data.badgeText || defaultSettings.badgeText,
              projectName: data.projectName || defaultSettings.projectName,
              headerTitle: data.headerTitle || defaultSettings.headerTitle,
              subTitle: data.subTitle || defaultSettings.subTitle,
              
              // Настройки страницы услуг
              servicesBadgeText: data.servicesBadgeText || defaultSettings.servicesBadgeText,
              servicesTitle: data.servicesTitle || defaultSettings.servicesTitle,
              servicesSubtitle: data.servicesSubtitle || defaultSettings.servicesSubtitle,
              
              // Настройки страницы стилистов
              stylistsBadgeText: data.stylistsBadgeText || defaultSettings.stylistsBadgeText,
              stylistsTitle: data.stylistsTitle || defaultSettings.stylistsTitle,
              stylistsSubtitle: data.stylistsSubtitle || defaultSettings.stylistsSubtitle,
              
              // Настройки страницы салонов
              salonsBadgeText: data.salonsBadgeText || defaultSettings.salonsBadgeText,
              salonsTitle: data.salonsTitle || defaultSettings.salonsTitle,
              salonsSubtitle: data.salonsSubtitle || defaultSettings.salonsSubtitle,
              
              // Настройки футера
              footerDescription: data.footerDescription || defaultSettings.footerDescription,
              footerPhone: data.footerPhone || defaultSettings.footerPhone,
              footerEmail: data.footerEmail || defaultSettings.footerEmail,
              footerAddress: data.footerAddress || defaultSettings.footerAddress,
              footerWorkHours: data.footerWorkHours || defaultSettings.footerWorkHours,
              footerWeekendHours: data.footerWeekendHours || defaultSettings.footerWeekendHours,
              footerVkLink: data.footerVkLink || defaultSettings.footerVkLink,
              footerInstagramLink: data.footerInstagramLink || defaultSettings.footerInstagramLink,
              footerTelegramLink: data.footerTelegramLink || defaultSettings.footerTelegramLink
            };
            
            setSettings(loadedSettings);
            setOriginalSettings(JSON.parse(JSON.stringify(loadedSettings))); // Save a deep copy
          } else {
            // Если данных нет, используем дефолтные настройки
            setSettings(defaultSettings);
            setOriginalSettings(defaultSettings);
          }
        } else {
          // Если ответ не ok, выбрасываем ошибку
          throw new Error(`Ошибка загрузки настроек: ${response.status}`);
        }
        
        // Проверяем валидность загруженных данных
        const errors: {[key: string]: string} = {};
        Object.entries(settings).forEach(([key, value]) => {
          if (typeof value === 'string') {
            const error = validateField(key, value as string);
            if (error) {
              errors[key] = error;
            }
          }
        });
        
        setValidationErrors(errors);
        setHasUnsavedChanges(false); // Reset unsaved changes flag after loading
      } catch (error) {
        console.error('Ошибка загрузки настроек:', error);
        toast.error('Не удалось загрузить настройки сайта');
        // В случае ошибки используем дефолтные настройки
        setSettings(defaultSettings);
        setOriginalSettings(defaultSettings);
      } finally {
        setIsLoaded(true);
      }
    };
    
    loadSettings();
  }, []);
  
  // Track changes
  useEffect(() => {
    if (!isLoaded) return; // Skip tracking until initial load is complete
    
    // Compare current settings with original settings
    const hasChanges = JSON.stringify(settings) !== JSON.stringify(originalSettings);
    setHasUnsavedChanges(hasChanges);
    
    // Notify parent component about unsaved changes
    const changeEvent = new CustomEvent('settings:unsavedChanges', {
      detail: { hasChanges }
    });
    window.dispatchEvent(changeEvent);
  }, [settings, originalSettings, isLoaded]);
  
  // Сохранение настроек на сервере
  const saveSettings = async () => {
    // Проверяем валидность полей перед сохранением
    if (!validateAllFields()) {
      toast.error('Пожалуйста, исправьте ошибки в форме');
      return;
    }
    
    setIsSaving(true);
    try {
      // Получаем текущую тему из localStorage или из настроек сайта
      let currentBaseTheme = '';
      try {
        // Проверяем localStorage
        const savedTheme = localStorage.getItem('theme');
        if (savedTheme) {
          // Убираем суффикс -dark если есть
          currentBaseTheme = savedTheme.endsWith('-dark') 
            ? savedTheme.replace('-dark', '') 
            : savedTheme;
        }
      } catch (e) {
        console.error('Ошибка при получении текущей темы:', e);
      }
      
      // Создаем данные для отправки, включая текущую тему baseTheme
      const dataToSend = {
        ...settings,
        // Сохраняем текущую тему, если она определена
        ...(currentBaseTheme && { baseTheme: currentBaseTheme })
      };
      
      console.log('Сохраняем настройки с темой:', dataToSend);
      
      // Отправляем настройки на сервер через API
      const response = await fetch('/api/site-settings', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(dataToSend),
      });
      
      if (!response.ok) {
        throw new Error(`Ошибка сохранения настроек: ${response.status}`);
      }
      
      // Получаем обновленные настройки из ответа
      const updatedSettings = await response.json();
      
      // Update original settings to match current settings after successful save
      setOriginalSettings(JSON.parse(JSON.stringify(settings)));
      setHasUnsavedChanges(false);
      
      // Отправляем событие об изменении настроек
      try {
        // Создаем и диспетчеризуем пользовательское событие для уведомления других компонентов
        const settingsEvent = new CustomEvent('settingsChanged', { 
          detail: { settings: updatedSettings }
        });
        window.dispatchEvent(settingsEvent);
        console.log("Настройки изменились, отправлено событие:", updatedSettings);
        
        // Полностью очищаем локальный кэш настроек
        if (typeof window !== 'undefined') {
          // Очищаем все варианты возможного кэша
          localStorage.removeItem('site-settings-cache');
          localStorage.removeItem('site-settings-timestamp');
          sessionStorage.removeItem('site-settings-theme');
          
          // Принудительно обновляем страницу, чтобы отразить изменения
          // в футере и заголовках (не обязательно, но для моментального визуального эффекта)
          // setTimeout(() => window.location.reload(), 1500);
        }
      } catch (eventError) {
        console.error("Ошибка при отправке события об изменении настроек:", eventError);
      }
      
      toast.success('Настройки сайта успешно сохранены');
    } catch (error) {
      console.error('Ошибка сохранения настроек:', error);
      toast.error('Не удалось сохранить настройки сайта');
    } finally {
      setIsSaving(false);
    }
  };
  
  // Обработчик изменения полей формы
  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { name, value } = e.target;
    
    // Обновляем состояние
    setSettings(prev => ({ ...prev, [name]: value }));
    
    // Проверяем поле на валидность
    const error = validateField(name, value);
    
    // Обновляем состояние ошибок
    setValidationErrors(prev => ({
      ...prev,
      [name]: error
    }));
  };
  
  if (!isLoaded) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-10 w-full" />
        <Skeleton className="h-10 w-full" />
        <Skeleton className="h-10 w-full" />
      </div>
    );
  }
  
  return (
    <motion.div 
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.4 }}
      className="space-y-6"
    >
      {/* Unsaved changes confirmation dialog */}
      <UnsavedChangesDialog
        open={showConfirmation}
        onConfirm={handleConfirm}
        onCancel={handleCancel}
      />
      
      <div className="flex flex-wrap gap-2 mb-6 mt-4">
        <Button 
          variant={activeTab === 'main' ? 'default' : 'outline'} 
          onClick={() => setActiveTab('main')}
          size="sm"
        >
          Главная страница
        </Button>
        <Button 
          variant={activeTab === 'services' ? 'default' : 'outline'} 
          onClick={() => setActiveTab('services')}
          size="sm"
        >
          Услуги
        </Button>
        <Button 
          variant={activeTab === 'stylists' ? 'default' : 'outline'} 
          onClick={() => setActiveTab('stylists')}
          size="sm"
        >
          Мастера
        </Button>
        <Button 
          variant={activeTab === 'salons' ? 'default' : 'outline'} 
          onClick={() => setActiveTab('salons')}
          size="sm"
        >
          Салоны
        </Button>
        <Button 
          variant={activeTab === 'footer' ? 'default' : 'outline'} 
          onClick={() => setActiveTab('footer')}
          size="sm"
        >
          Футер
        </Button>
      </div>

      {activeTab === 'main' && (
      <motion.div 
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.3, delay: 0.1 }}
      >
        <h3 className="text-lg font-medium mb-4">Настройки главной страницы</h3>
        
        <div className="space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="badgeText">Текст бейджа</Label>
              <Input
                id="badgeText"
                name="badgeText"
                value={settings.badgeText}
                onChange={handleChange}
                placeholder="Ваш идеальный образ"
                className={validationErrors.badgeText ? "border-destructive" : ""}
              />
              {validationErrors.badgeText && (
                <p className="text-destructive text-sm">{validationErrors.badgeText}</p>
              )}
              <p className="text-muted-foreground text-xs">
                Текст бейджа в верхней части главной страницы
              </p>
            </div>
            
            <div className="space-y-2">
              <Label htmlFor="projectName">Название проекта</Label>
              <Input
                id="projectName"
                name="projectName"
                value={settings.projectName}
                onChange={handleChange}
                placeholder=""
                className={validationErrors.projectName ? "border-destructive" : ""}
              />
              {validationErrors.projectName && (
                <p className="text-destructive text-sm">{validationErrors.projectName}</p>
              )}
              <p className="text-muted-foreground text-xs">
                Название проекта, отображается в заголовке и футере
              </p>
            </div>
          </div>
          
          <div className="space-y-2">
            <Label htmlFor="headerTitle">Заголовок главной страницы</Label>
            <Input
              id="headerTitle"
              name="headerTitle"
              value={settings.headerTitle}
              onChange={handleChange}
              placeholder="Преобразите себя в Beauty Salon Club"
              className={validationErrors.headerTitle ? "border-destructive" : ""}
            />
            {validationErrors.headerTitle && (
              <p className="text-destructive text-sm">{validationErrors.headerTitle}</p>
            )}
            <p className="text-muted-foreground text-xs">
              Основной заголовок страницы. Для выделения части текста цветом, используйте название проекта.
            </p>
          </div>
          
          <div className="space-y-2">
            <Label htmlFor="subTitle">Подзаголовок</Label>
            <Input
              id="subTitle"
              name="subTitle"
              value={settings.subTitle}
              onChange={handleChange}
              placeholder="Откройте для себя мир профессиональной красоты и ухода"
              className={validationErrors.subTitle ? "border-destructive" : ""}
            />
            {validationErrors.subTitle && (
              <p className="text-destructive text-sm">{validationErrors.subTitle}</p>
            )}
            <p className="text-muted-foreground text-xs">
              Короткое описание под основным заголовком
            </p>
          </div>
        </div>
        </motion.div>
      )}
      
      {activeTab === 'services' && (
        <motion.div 
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.3, delay: 0.1 }}
        >
          <h3 className="text-lg font-medium mb-4">Настройки страницы услуг</h3>
          
          <div className="space-y-6">
            <div className="space-y-2">
              <Label htmlFor="servicesBadgeText">Текст бейджа</Label>
              <Input
                id="servicesBadgeText"
                name="servicesBadgeText"
                value={settings.servicesBadgeText}
                onChange={handleChange}
                placeholder="Наши услуги"
                className={validationErrors.servicesBadgeText ? "border-destructive" : ""}
              />
              {validationErrors.servicesBadgeText && (
                <p className="text-destructive text-sm">{validationErrors.servicesBadgeText}</p>
              )}
              <p className="text-muted-foreground text-xs">
                Текст бейджа в верхней части страницы услуг
              </p>
            </div>
            
            <div className="space-y-2">
              <Label htmlFor="servicesTitle">Заголовок страницы услуг</Label>
              <Input
                id="servicesTitle"
                name="servicesTitle"
                value={settings.servicesTitle}
                onChange={handleChange}
                placeholder="Услуги"
                className={validationErrors.servicesTitle ? "border-destructive" : ""}
              />
              {validationErrors.servicesTitle && (
                <p className="text-destructive text-sm">{validationErrors.servicesTitle}</p>
              )}
              <p className="text-muted-foreground text-xs">
                Основной заголовок страницы услуг
              </p>
            </div>
            
            <div className="space-y-2">
              <Label htmlFor="servicesSubtitle">Подзаголовок</Label>
              <Input
                id="servicesSubtitle"
                name="servicesSubtitle"
                value={settings.servicesSubtitle}
                onChange={handleChange}
                placeholder="Выберите услугу и запишитесь на процедуру"
                className={validationErrors.servicesSubtitle ? "border-destructive" : ""}
              />
              {validationErrors.servicesSubtitle && (
                <p className="text-destructive text-sm">{validationErrors.servicesSubtitle}</p>
              )}
              <p className="text-muted-foreground text-xs">
                Короткое описание под заголовком страницы услуг
              </p>
            </div>
          </div>
        </motion.div>
      )}
      
      {activeTab === 'stylists' && (
        <motion.div 
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.3, delay: 0.1 }}
        >
          <h3 className="text-lg font-medium mb-4">Настройки страницы мастеров</h3>
          
          <div className="space-y-6">
            <div className="space-y-2">
              <Label htmlFor="stylistsBadgeText">Текст бейджа</Label>
              <Input
                id="stylistsBadgeText"
                name="stylistsBadgeText"
                value={settings.stylistsBadgeText}
                onChange={handleChange}
                placeholder="Профессионалы своего дела"
                className={validationErrors.stylistsBadgeText ? "border-destructive" : ""}
              />
              {validationErrors.stylistsBadgeText && (
                <p className="text-destructive text-sm">{validationErrors.stylistsBadgeText}</p>
              )}
              <p className="text-muted-foreground text-xs">
                Текст бейджа в верхней части страницы мастеров
              </p>
            </div>
            
            <div className="space-y-2">
              <Label htmlFor="stylistsTitle">Заголовок страницы мастеров</Label>
              <Input
                id="stylistsTitle"
                name="stylistsTitle"
                value={settings.stylistsTitle}
                onChange={handleChange}
                placeholder="Наши талантливые мастера"
                className={validationErrors.stylistsTitle ? "border-destructive" : ""}
              />
              {validationErrors.stylistsTitle && (
                <p className="text-destructive text-sm">{validationErrors.stylistsTitle}</p>
              )}
              <p className="text-muted-foreground text-xs">
                Основной заголовок страницы мастеров
              </p>
            </div>
            
            <div className="space-y-2">
              <Label htmlFor="stylistsSubtitle">Подзаголовок</Label>
              <Input
                id="stylistsSubtitle"
                name="stylistsSubtitle"
                value={settings.stylistsSubtitle}
                onChange={handleChange}
                placeholder="Наши мастера обладают высокой квалификацией и многолетним опытом работы"
                className={validationErrors.stylistsSubtitle ? "border-destructive" : ""}
              />
              {validationErrors.stylistsSubtitle && (
                <p className="text-destructive text-sm">{validationErrors.stylistsSubtitle}</p>
              )}
              <p className="text-muted-foreground text-xs">
                Короткое описание под заголовком страницы мастеров
              </p>
            </div>
          </div>
        </motion.div>
      )}
      
      {activeTab === 'salons' && (
        <motion.div 
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.3, delay: 0.1 }}
        >
          <h3 className="text-lg font-medium mb-4">Настройки страницы салонов</h3>
          
          <div className="space-y-6">
            <div className="space-y-2">
              <Label htmlFor="salonsBadgeText">Текст бейджа</Label>
              <Input
                id="salonsBadgeText"
                name="salonsBadgeText"
                value={settings.salonsBadgeText}
                onChange={handleChange}
                placeholder="Наши салоны"
                className={validationErrors.salonsBadgeText ? "border-destructive" : ""}
              />
              {validationErrors.salonsBadgeText && (
                <p className="text-destructive text-sm">{validationErrors.salonsBadgeText}</p>
              )}
              <p className="text-muted-foreground text-xs">
                Текст бейджа в верхней части страницы салонов
              </p>
            </div>
            
            <div className="space-y-2">
              <Label htmlFor="salonsTitle">Заголовок страницы салонов</Label>
              <Input
                id="salonsTitle"
                name="salonsTitle"
                value={settings.salonsTitle}
                onChange={handleChange}
                placeholder="Салоны красоты"
                className={validationErrors.salonsTitle ? "border-destructive" : ""}
              />
              {validationErrors.salonsTitle && (
                <p className="text-destructive text-sm">{validationErrors.salonsTitle}</p>
              )}
              <p className="text-muted-foreground text-xs">
                Основной заголовок страницы салонов
              </p>
            </div>
            
            <div className="space-y-2">
              <Label htmlFor="salonsSubtitle">Подзаголовок</Label>
              <Input
                id="salonsSubtitle"
                name="salonsSubtitle"
                value={settings.salonsSubtitle}
                onChange={handleChange}
                placeholder="Выберите ближайший салон и запишитесь на процедуру"
                className={validationErrors.salonsSubtitle ? "border-destructive" : ""}
              />
              {validationErrors.salonsSubtitle && (
                <p className="text-destructive text-sm">{validationErrors.salonsSubtitle}</p>
              )}
              <p className="text-muted-foreground text-xs">
                Короткое описание под заголовком страницы салонов
              </p>
            </div>
          </div>
        </motion.div>
      )}

      {activeTab === 'footer' && (
        <motion.div 
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.3, delay: 0.1 }}
        >
          <h3 className="text-lg font-medium mb-4">Настройки футера</h3>
          
          <div className="space-y-6">
            <div className="space-y-2">
              <Label htmlFor="footerDescription">Описание компании</Label>
              <Input
                id="footerDescription"
                name="footerDescription"
                value={settings.footerDescription}
                onChange={handleChange}
                placeholder="Салон красоты, где каждый клиент чувствует себя особенным."
                className={validationErrors.footerDescription ? "border-destructive" : ""}
              />
              {validationErrors.footerDescription && (
                <p className="text-destructive text-sm">{validationErrors.footerDescription}</p>
              )}
              <p className="text-muted-foreground text-xs">
                Краткое описание салона для отображения в футере
              </p>
            </div>
            
            <Separator className="my-4" />
            
            <h4 className="font-medium mb-2">Контактная информация</h4>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="footerPhone">Телефон</Label>
                <Input
                  id="footerPhone"
                  name="footerPhone"
                  value={settings.footerPhone}
                  onChange={handleChange}
                  placeholder="+7 (999) 123-45-67"
                  className={validationErrors.footerPhone ? "border-destructive" : ""}
                />
                {validationErrors.footerPhone && (
                  <p className="text-destructive text-sm">{validationErrors.footerPhone}</p>
                )}
              </div>
              
              <div className="space-y-2">
                <Label htmlFor="footerEmail">Email</Label>
                <Input
                  id="footerEmail"
                  name="footerEmail"
                  value={settings.footerEmail}
                  onChange={handleChange}
                  placeholder="info@beautysalon.ru"
                  className={validationErrors.footerEmail ? "border-destructive" : ""}
                />
                {validationErrors.footerEmail && (
                  <p className="text-destructive text-sm">{validationErrors.footerEmail}</p>
                )}
              </div>
            </div>
            
            <div className="space-y-2">
              <Label htmlFor="footerAddress">Адрес</Label>
              <Input
                id="footerAddress"
                name="footerAddress"
                value={settings.footerAddress}
                onChange={handleChange}
                placeholder="г. Москва, ул. Примерная, д. 123"
                className={validationErrors.footerAddress ? "border-destructive" : ""}
              />
              {validationErrors.footerAddress && (
                <p className="text-destructive text-sm">{validationErrors.footerAddress}</p>
              )}
            </div>
            
            <Separator className="my-4" />
            
            <h4 className="font-medium mb-2">Режим работы</h4>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="footerWorkHours">Будние дни</Label>
                <Input
                  id="footerWorkHours"
                  name="footerWorkHours"
                  value={settings.footerWorkHours}
                  onChange={handleChange}
                  placeholder="Пн-Пт: 9:00 - 21:00"
                  className={validationErrors.footerWorkHours ? "border-destructive" : ""}
                />
                {validationErrors.footerWorkHours && (
                  <p className="text-destructive text-sm">{validationErrors.footerWorkHours}</p>
                )}
              </div>
              
              <div className="space-y-2">
                <Label htmlFor="footerWeekendHours">Выходные дни</Label>
                <Input
                  id="footerWeekendHours"
                  name="footerWeekendHours"
                  value={settings.footerWeekendHours}
                  onChange={handleChange}
                  placeholder="Сб-Вс: 10:00 - 20:00"
                  className={validationErrors.footerWeekendHours ? "border-destructive" : ""}
                />
                {validationErrors.footerWeekendHours && (
                  <p className="text-destructive text-sm">{validationErrors.footerWeekendHours}</p>
                )}
              </div>
            </div>
            
            <Separator className="my-4" />
            
            <h4 className="font-medium mb-2">Социальные сети</h4>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="space-y-2">
                <Label htmlFor="footerVkLink">ВКонтакте</Label>
                <Input
                  id="footerVkLink"
                  name="footerVkLink"
                  value={settings.footerVkLink}
                  onChange={handleChange}
                  placeholder="https://vk.com"
                  className={validationErrors.footerVkLink ? "border-destructive" : ""}
                />
                {validationErrors.footerVkLink && (
                  <p className="text-destructive text-sm">{validationErrors.footerVkLink}</p>
                )}
              </div>
              
              <div className="space-y-2">
                <Label htmlFor="footerInstagramLink">Instagram</Label>
                <Input
                  id="footerInstagramLink"
                  name="footerInstagramLink"
                  value={settings.footerInstagramLink}
                  onChange={handleChange}
                  placeholder="https://instagram.com"
                  className={validationErrors.footerInstagramLink ? "border-destructive" : ""}
                />
                {validationErrors.footerInstagramLink && (
                  <p className="text-destructive text-sm">{validationErrors.footerInstagramLink}</p>
                )}
              </div>
              
              <div className="space-y-2">
                <Label htmlFor="footerTelegramLink">Telegram</Label>
                <Input
                  id="footerTelegramLink"
                  name="footerTelegramLink"
                  value={settings.footerTelegramLink}
                  onChange={handleChange}
                  placeholder="https://t.me/beauty_salon"
                  className={validationErrors.footerTelegramLink ? "border-destructive" : ""}
                />
                {validationErrors.footerTelegramLink && (
                  <p className="text-destructive text-sm">{validationErrors.footerTelegramLink}</p>
                )}
              </div>
            </div>
          </div>
        </motion.div>
      )}

      <motion.div 
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.3, delay: 0.2 }}
        className="mt-6"
        whileHover={{ scale: 1.02 }}
        whileTap={{ scale: 0.97 }}
      >
        <Button 
          onClick={saveSettings} 
          disabled={isSaving}
          className="relative overflow-hidden"
        >
          {isSaving ? 'Сохранение...' : 'Сохранить настройки'}
          {isSaving && (
            <motion.div 
              className="absolute inset-0 bg-primary/20" 
              initial={{ x: '-100%' }}
              animate={{ x: '100%' }}
              transition={{ repeat: Infinity, duration: 1, ease: "linear" }}
            />
          )}
        </Button>
      </motion.div>
    </motion.div>
  );
}

function NotificationSettings({ saveRef }: { saveRef?: React.MutableRefObject<(() => void) | undefined> }) {
  const [settings, setSettings] = useState({
    newAppointmentAlert: true,
    appointmentChangeAlert: true,
    appointmentCancelAlert: true,
    appointmentReminderAlert: true,
    dailyReportAlert: false,
    weeklyReportAlert: true,
    financialAlert: true,
    reminderTimeHours: 24,
    dailyReportTime: '20:00',
    weeklyReportDay: 1,
    isAdmin: true // Всегда устанавливаем true, т.к. страница настроек доступна только администраторам
  });
  
  const [validationErrors, setValidationErrors] = useState<{[key: string]: string}>({});
  const [isSaving, setIsSaving] = useState(false);
  const [isLoaded, setIsLoaded] = useState(false);

  // Load saved settings
  useEffect(() => {
    const loadSettings = async () => {
      try {
        const response = await fetch('/api/notification-settings?salonId=default');
        if (!response.ok) {
          throw new Error(`Failed to load settings: ${response.status}`);
        }
        
        const data = await response.json();
        setSettings({
          newAppointmentAlert: data.newAppointmentAlert,
          appointmentChangeAlert: data.appointmentChangeAlert,
          appointmentCancelAlert: data.appointmentCancelAlert,
          appointmentReminderAlert: data.appointmentReminderAlert,
          dailyReportAlert: data.dailyReportAlert,
          weeklyReportAlert: data.weeklyReportAlert,
          financialAlert: data.financialAlert,
          reminderTimeHours: data.reminderTimeHours,
          dailyReportTime: data.dailyReportTime || '20:00',
          weeklyReportDay: data.weeklyReportDay,
          isAdmin: true // Всегда устанавливаем true, т.к. страница настроек доступна только администраторам
        });
      } catch (error) {
        console.error('Ошибка загрузки настроек:', error);
        toast.error('Не удалось загрузить настройки');
      } finally {
        setIsLoaded(true);
      }
    };
    
    loadSettings();
  }, []);
  
  // Save settings
  const saveSettings = async () => {
    setIsSaving(true);
    try {
      const response = await fetch('/api/notification-settings', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          ...settings,
          salonId: 'default',
        }),
      });
      
      if (!response.ok) {
        throw new Error(`Failed to save settings: ${response.status}`);
      }
      
      toast.success('Настройки уведомлений успешно сохранены');
    } catch (error) {
      console.error('Ошибка сохранения настроек:', error);
      toast.error('Не удалось сохранить настройки');
    } finally {
      setIsSaving(false);
    }
  };
  
  // Устанавливаем функцию сохранения в ref, чтобы она была доступна извне
  useEffect(() => {
    if (saveRef) {
      saveRef.current = saveSettings;
    }
    
    return () => {
      if (saveRef) {
        saveRef.current = undefined;
      }
    };
  }, [saveRef, settings]);
  
  // Handle toggle switch changes
  const handleToggleChange = (name: string, checked: boolean) => {
    setSettings(prev => ({ ...prev, [name]: checked }));
  };
  
  // Handle select input changes
  const handleSelectChange: SelectChangeHandler = (name, value) => {
    setSettings(prev => ({ ...prev, [name]: value }));
  };
  
  // Handle time input changes
  const handleTimeChange = (time: string) => {
    setSettings(prev => ({ ...prev, dailyReportTime: time }));
  };
  
  // Handle number input changes
  const handleNumberChange = (name: string, value: number) => {
    setSettings(prev => ({ ...prev, [name]: value }));
  };
  
  if (!isLoaded) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-10 w-full" />
        <Skeleton className="h-10 w-full" />
        <Skeleton className="h-10 w-full" />
      </div>
    );
  }
  
  return (
    <motion.div 
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.4 }}
      className="space-y-6"
    >
      {/* Notification Preferences */}
      <motion.div 
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.3, delay: 0.2 }}
        className="space-y-4"
      >
        <h3 className="text-lg font-medium">Настройки уведомлений</h3>
        
        <div className="grid grid-cols-1 gap-4">
          <Card className="border shadow-sm">
            <CardHeader className="pb-2">
              <CardTitle className="text-base">Уведомления о записях</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4 px-3 sm:px-6">
              <div className="flex items-center justify-between">
                <div className="flex-1 mr-2">
                  <Label htmlFor="newAppointmentAlert" className="text-sm font-medium">Новая запись</Label>
                  <p className="text-xs text-muted-foreground">Уведомление о новой записи клиента</p>
                </div>
                <Switch 
                  id="newAppointmentAlert" 
                  checked={settings.newAppointmentAlert}
                  onCheckedChange={(checked) => handleToggleChange('newAppointmentAlert', checked)}
                  className="data-[state=checked]:bg-primary"
                />
              </div>
              
              <div className="flex items-center justify-between">
                <div className="flex-1 mr-2">
                  <Label htmlFor="appointmentChangeAlert" className="text-sm font-medium">Изменение записи</Label>
                  <p className="text-xs text-muted-foreground">Уведомление при изменении деталей записи</p>
                </div>
                <Switch 
                  id="appointmentChangeAlert" 
                  checked={settings.appointmentChangeAlert}
                  onCheckedChange={(checked) => handleToggleChange('appointmentChangeAlert', checked)}
                  className="data-[state=checked]:bg-primary"
                />
              </div>
              
              <div className="flex items-center justify-between">
                <div className="flex-1 mr-2">
                  <Label htmlFor="appointmentCancelAlert" className="text-sm font-medium">Отмена записи</Label>
                  <p className="text-xs text-muted-foreground">Уведомление при отмене записи клиентом</p>
                </div>
                <Switch 
                  id="appointmentCancelAlert" 
                  checked={settings.appointmentCancelAlert}
                  onCheckedChange={(checked) => handleToggleChange('appointmentCancelAlert', checked)}
                  className="data-[state=checked]:bg-primary"
                />
              </div>
              
              <div className="flex items-center justify-between">
                <div className="flex-1 mr-2">
                  <Label htmlFor="appointmentReminderAlert" className="text-sm font-medium">Напоминания о записях</Label>
                  <p className="text-xs text-muted-foreground">Напоминания о предстоящих записях</p>
                </div>
                <Switch 
                  id="appointmentReminderAlert" 
                  checked={settings.appointmentReminderAlert}
                  onCheckedChange={(checked) => handleToggleChange('appointmentReminderAlert', checked)}
                  className="data-[state=checked]:bg-primary"
                />
              </div>
              
              {settings.appointmentReminderAlert && (
                <div className="pl-4 sm:pl-6 border-l-2 border-muted space-y-2 mt-2 py-2">
                  <div className="space-y-1">
                    <Label htmlFor="reminderTimeHours" className="text-sm">За сколько часов до записи</Label>
                    <div className="flex items-center">
                      <Select
                        value={settings.reminderTimeHours.toString()}
                        onValueChange={(value) => handleNumberChange('reminderTimeHours', parseInt(value))}
                      >
                        <SelectTrigger className="w-full">
                          <SelectValue placeholder="Выберите время" />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="1">За 1 час</SelectItem>
                          <SelectItem value="2">За 2 часа</SelectItem>
                          <SelectItem value="3">За 3 часа</SelectItem>
                          <SelectItem value="6">За 6 часов</SelectItem>
                          <SelectItem value="12">За 12 часов</SelectItem>
                          <SelectItem value="24">За 24 часа (1 день)</SelectItem>
                          <SelectItem value="48">За 48 часов (2 дня)</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                  </div>
                </div>
              )}
            </CardContent>
          </Card>
          
          <Card className="border shadow-sm">
            <CardHeader className="pb-2">
              <CardTitle className="text-base">Финансовые отчеты</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4 px-3 sm:px-6">
              <div className="flex items-center justify-between">
                <div className="flex-1 mr-2">
                  <Label htmlFor="dailyReportAlert" className="text-sm font-medium">Ежедневный отчет</Label>
                  <p className="text-xs text-muted-foreground">Отчет о доходах за день</p>
                </div>
                <Switch 
                  id="dailyReportAlert" 
                  checked={settings.dailyReportAlert}
                  onCheckedChange={(checked) => handleToggleChange('dailyReportAlert', checked)}
                  className="data-[state=checked]:bg-primary"
                />
              </div>
              
              {settings.dailyReportAlert && (
                <div className="pl-4 sm:pl-6 border-l-2 border-muted space-y-2 mt-2 py-2">
                  <div className="space-y-1">
                    <Label htmlFor="dailyReportTime" className="text-sm">Время отправки</Label>
                    <div className="flex items-center">
                      <input 
                        type="time" 
                        id="dailyReportTime"
                        value={settings.dailyReportTime}
                        onChange={(e) => handleTimeChange(e.target.value)}
                        className="flex h-10 w-full rounded-md border border-input bg-transparent px-3 py-1 text-sm shadow-sm transition-colors file:border-0 file:bg-transparent file:text-sm file:font-medium placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50"
                      />
                    </div>
                    <p className="text-xs text-muted-foreground">Время, когда будет отправляться ежедневный отчет</p>
                  </div>
                </div>
              )}
              
              <div className="flex items-center justify-between">
                <div className="flex-1 mr-2">
                  <Label htmlFor="weeklyReportAlert" className="text-sm font-medium">Еженедельный отчет</Label>
                  <p className="text-xs text-muted-foreground">Отчет о доходах за неделю</p>
                </div>
                <Switch 
                  id="weeklyReportAlert" 
                  checked={settings.weeklyReportAlert}
                  onCheckedChange={(checked) => handleToggleChange('weeklyReportAlert', checked)}
                  className="data-[state=checked]:bg-primary"
                />
              </div>
              
              {settings.weeklyReportAlert && (
                <div className="pl-4 sm:pl-6 border-l-2 border-muted space-y-2 mt-2 py-2">
                  <div className="space-y-1">
                    <Label htmlFor="weeklyReportDay" className="text-sm">День недели</Label>
                    <div className="flex items-center">
                      <Select
                        value={settings.weeklyReportDay.toString()}
                        onValueChange={(value) => handleNumberChange('weeklyReportDay', parseInt(value))}
                      >
                        <SelectTrigger className="w-full">
                          <SelectValue placeholder="Выберите день недели" />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="1">Понедельник</SelectItem>
                          <SelectItem value="2">Вторник</SelectItem>
                          <SelectItem value="3">Среда</SelectItem>
                          <SelectItem value="4">Четверг</SelectItem>
                          <SelectItem value="5">Пятница</SelectItem>
                          <SelectItem value="6">Суббота</SelectItem>
                          <SelectItem value="0">Воскресенье</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                  </div>
                </div>
              )}
              
              <div className="flex items-center justify-between">
                <div className="flex-1 mr-2">
                  <Label htmlFor="financialAlert" className="text-sm font-medium">Финансовые оповещения</Label>
                  <p className="text-xs text-muted-foreground">Уведомления о важных финансовых событиях</p>
                </div>
                <Switch 
                  id="financialAlert" 
                  checked={settings.financialAlert}
                  onCheckedChange={(checked) => handleToggleChange('financialAlert', checked)}
                  className="data-[state=checked]:bg-primary"
                />
              </div>
            </CardContent>
          </Card>
        </div>
      </motion.div>



      
 
    </motion.div>
  );
} 