"use client"

import React, { createContext, useContext, useEffect, useState } from "react"
import { getIndustryConfig } from "@/lib/industry-config"

// Define the type for site settings
export interface SiteSettings {
  badgeText: string
  projectName: string
  headerTitle: string
  subTitle: string
  salonImage: string | null
  servicesBadgeText: string
  servicesTitle: string
  servicesSubtitle: string
  salonsBadgeText: string
  salonsTitle: string
  salonsSubtitle: string
  stylistsBadgeText: string
  stylistsTitle: string
  stylistsSubtitle: string
  footerDescription: string
  footerPhone: string
  footerEmail: string
  footerAddress: string
  footerWorkHours: string
  footerWeekendHours: string
  footerVkLink: string
  footerInstagramLink: string
  footerTelegramLink: string
  baseTheme: string
  organizationName: string
  inn: string
  // Новые поля для адаптивности по отрасли и шаблонам
  industry?: string // GENERAL | BEAUTY | MEDICINE | FITNESS | EDUCATION | SERVICES
  companyType?: string // SOLO | MULTI_LOCATION | NETWORK | FRANCHISE
  landingTemplate?: string // Ключ шаблона главной страницы, например "beauty_default", "fitness_modern"
  modules?: Record<string, boolean> | null // Конфигурация включенных модулей (onlineBooking, inventory и т.п.)
  // Управление секциями лендинга
  landingSections?: {
    hero?: boolean
    statistics?: boolean
    services?: boolean
    whyChooseUs?: boolean
    howItWorks?: boolean
    video?: boolean
    gallery?: boolean
    testimonials?: boolean
    cta?: boolean
  }
  // Настройки для новых секций
  statisticsTitle?: string
  statisticsSubtitle?: string
  statisticsFooterText?: string
  statisticsData?: Array<{
    label: string
    value: string
    description?: string
  }>
  videoUrl?: string
  videoTitle?: string
  videoDescription?: string
  galleryImages?: string[]
  galleryTitle?: string
  gallerySubtitle?: string
}

// Function to generate industry-adaptive default settings
function getDefaultSettings(industry: string = "BEAUTY"): SiteSettings {
  const config = getIndustryConfig(industry);
  const { terminology } = config;
  
  // Capitalize first letter for titles
  const capitalized = {
    services: terminology.services.charAt(0).toUpperCase() + terminology.services.slice(1),
    specialists: terminology.specialists.charAt(0).toUpperCase() + terminology.specialists.slice(1),
    locations: terminology.locations.charAt(0).toUpperCase() + terminology.locations.slice(1),
  };
  
  return {
    badgeText: "",
    projectName: "",
    headerTitle: "",
    subTitle: "",
    salonImage: null,
    servicesBadgeText: `Наши ${terminology.services}`,
    servicesTitle: capitalized.services,
    servicesSubtitle: `Выберите ${terminology.service} и запишитесь на ${terminology.appointment} в удобное для вас время`,
    salonsBadgeText: `Наши ${terminology.locations}`,
    salonsTitle: capitalized.locations,
    salonsSubtitle: `Найдите ближайший к вам ${terminology.location}`,
    stylistsBadgeText: `Наши ${terminology.specialists}`,
    stylistsTitle: `Наши талантливые ${terminology.specialists}`,
    stylistsSubtitle: `Наши ${terminology.specialists} обладают высокой квалификацией и многолетним опытом работы`,
    footerDescription: `${config.name}, где каждый ${terminology.client} чувствует себя особенным`,
    footerPhone: "+7 (999) 123-45-67",
    footerEmail: "info@beautysalon.ru",
    footerAddress: "г. Москва, ул. Примерная, д. 123",
    footerWorkHours: "Пн-Пт: 9:00 - 21:00",
    footerWeekendHours: "Сб-Вс: 10:00 - 20:00",
    footerVkLink: "https://vk.com/",
    footerInstagramLink: "https://instagram.com/",
    footerTelegramLink: "https://t.me/beauty_salon",
    baseTheme: "black",
    organizationName: "ООО NewMeta",
    inn: "503422918207",
    industry: industry,
    companyType: "SOLO",
    landingTemplate: "beauty_default",
    modules: null,
    landingSections: {
      hero: true,
      statistics: true,
      services: true,
      whyChooseUs: true,
      howItWorks: true,
      video: false,
      gallery: false,
      testimonials: true,
      cta: true,
    },
    statisticsTitle: "Наши достижения",
    statisticsSubtitle: "Цифры, которые говорят сами за себя",
    statisticsData: [],
    videoUrl: "",
    videoTitle: "О нас",
    videoDescription: "Узнайте больше о нашей компании",
    galleryImages: [],
    galleryTitle: "Галерея",
    gallerySubtitle: "Фотографии наших работ",
  };
}

// Context type definition
interface SiteSettingsContextType {
  settings: SiteSettings
  isLoaded: boolean
  error: Error | null
  refreshSettings: () => Promise<void>
}

// Create the context with a default fallback
const SiteSettingsContext = createContext<SiteSettingsContextType>({
  settings: getDefaultSettings("BEAUTY"),
  isLoaded: false,
  error: null,
  refreshSettings: async () => {}
})

// Hook to use site settings
export function useSiteSettings() {
  return useContext(SiteSettingsContext)
}

// Provider component
export function SiteSettingsProvider({
  children
}: {
  children: React.ReactNode
}) {
  // Извлекаем tenant из URL
  const getTenantFromURL = (): string | null => {
    if (typeof window === 'undefined') return null;
    const params = new URLSearchParams(window.location.search);
    return params.get('tenant');
  };

  // Инициализируем с дефолтными значениями, с приоритетом для COMPANY_INDUSTRY env
  const getInitialSettings = (): SiteSettings => {
    // Получаем industry из window или используем BEAUTY по умолчанию
    let industry = "BEAUTY";
    if (typeof window !== 'undefined' && (window as any).__COMPANY_INDUSTRY__) {
      industry = (window as any).__COMPANY_INDUSTRY__;
    }
    // Генерируем адаптивные дефолты для выбранной индустрии
    return getDefaultSettings(industry);
  };
  
  const [tenantSlug, setTenantSlug] = useState<string | null>(null);
  const [settings, setSettings] = useState<SiteSettings>(getInitialSettings())
  const [isLoaded, setIsLoaded] = useState(true) // Начинаем с значения true для избежания задержек
  const [error, setError] = useState<Error | null>(null)
  
  // Извлекаем tenant при монтировании
  useEffect(() => {
    const tenant = getTenantFromURL();
    setTenantSlug(tenant);
    console.log('[SiteSettingsProvider] Detected tenant from URL:', tenant || 'default');
  }, []);
  
  // Константа для определения срока актуальности кэша (5 минут)
  const CACHE_TTL = 5 * 60 * 1000;
  
  // Ключи для хранения в localStorage (tenant-specific)
  const getCacheKey = (key: string) => {
    return tenantSlug ? `${key}_${tenantSlug}` : key;
  };
  const CACHE_STORAGE_KEY = getCacheKey('site-settings-cache');
  const CACHE_TIMESTAMP_KEY = getCacheKey('site-settings-timestamp');
  
  // Функция для загрузки настроек с сервера с учетом кэширования
  const loadSettings = async (forceRefresh = false) => {
    // Проверяем, можем ли использовать кэш
    if (!forceRefresh && typeof window !== 'undefined') {
      try {
        const cachedData = localStorage.getItem(CACHE_STORAGE_KEY);
        const timestamp = localStorage.getItem(CACHE_TIMESTAMP_KEY);
        
        if (cachedData && timestamp && (Date.now() - parseInt(timestamp)) < CACHE_TTL) {
          const parsedData = JSON.parse(cachedData);
          const defaults = getDefaultSettings(parsedData.industry || 'BEAUTY');
          setSettings(current => ({ ...defaults, ...parsedData }));
          setIsLoaded(true);
          return;
        }
      } catch (err) {
        console.error("Error reading cached settings:", err);
      }
    }
    
    try {
      setIsLoaded(false);
      
      // Загружаем основные настройки сайта
      // Добавляем tenant в URL если он есть
      const url = tenantSlug 
        ? `/api/site-settings?tenant=${encodeURIComponent(tenantSlug)}`
        : '/api/site-settings';
      
      console.log('[SiteSettingsProvider] Fetching settings from:', url);
      
      const siteSettingsResponse = await fetch(url, {
        cache: forceRefresh ? 'no-cache' : 'default', // Используем HTTP-кэш браузера когда возможно
        next: { revalidate: 300 } // Допустить ревалидацию раз в 5 минут
      });
      
      if (!siteSettingsResponse.ok) {
        throw new Error(`Failed to load site settings: ${siteSettingsResponse.status}`);
      }
      
      const siteSettingsData = await siteSettingsResponse.json();
      const data = siteSettingsData.data || siteSettingsData; // API может возвращать данные в разных форматах
      
      // Загружаем финансовые настройки, которые содержат данные организации
      let financialSettings = {};
      try {
        const financialSettingsResponse = await fetch('/api/financial-settings?salonId=default');
        if (financialSettingsResponse.ok) {
          const financialData = await financialSettingsResponse.json();
          financialSettings = {
            // Используем данные из финансовых настроек для этих полей
            organizationName: financialData.companyName,
            inn: financialData.inn
          };
        }
      } catch (financialError) {
        console.error("Failed to load financial settings:", financialError);
      }
      
      if (data) {
        // Объединяем с дефолтными настройками и финансовыми настройками
        // Порядок важен - сначала дефолтные, потом загруженные из API
        const industry = data.industry || 'BEAUTY';
        const defaults = getDefaultSettings(industry);
        const mergedSettings = { 
          ...defaults, 
          ...data,
          ...financialSettings // Приоритет данных организации из финансовых настроек
        };
        
        // Проверяем если COMPANY_INDUSTRY был установлен из environment (он имеет приоритет)
        if (typeof window !== 'undefined' && (window as any).__COMPANY_INDUSTRY__) {
          mergedSettings.industry = (window as any).__COMPANY_INDUSTRY__;
        }
        
        // Обновляем состояние
        setSettings(mergedSettings);
        
        // Объединяем с финансовыми настройками для кэширования
        const mergedData = { ...data, ...financialSettings };
        
        // Обновляем кэш в localStorage
        if (typeof window !== 'undefined') {
          localStorage.setItem(CACHE_STORAGE_KEY, JSON.stringify(mergedData));
          localStorage.setItem(CACHE_TIMESTAMP_KEY, String(Date.now()));
          
          // Сохраняем тему для быстрого доступа
          if (data.baseTheme) {
            sessionStorage.setItem('site-settings-theme', data.baseTheme);
          }
        }
      }
    } catch (err) {
      console.error("Failed to load site settings:", err);
      setError(err instanceof Error ? err : new Error(String(err)));
    } finally {
      setIsLoaded(true);
    }
  };
  
  // Функция для принудительного обновления настроек
  const refreshSettings = async () => {
    return loadSettings(true);
  };

  // Загружаем настройки при монтировании компонента и при изменении tenant
  useEffect(() => {
    // Ждем пока tenantSlug будет определен (может быть null для default tenant)
    if (tenantSlug !== null) {
      console.log('[SiteSettingsProvider] Loading settings for tenant:', tenantSlug || 'default');
      // Пробуем загрузить настройки с учетом кэширования
      loadSettings();
    }
  }, [tenantSlug]); // Перезагружаем при смене tenant

  // Отдельный useEffect для event listeners (не зависит от tenant)
  useEffect(() => {
    
    // Обработчик события изменения настроек
    const handleSettingsChange = (event: CustomEvent) => {
      console.log("Received settingsChanged event:", event.detail);
      if (event.detail?.settings) {
        // Если в событии передан объект настроек, обновляем их напрямую
        const newSettings = event.detail.settings;
        console.log("Updating settings directly:", newSettings);
        
        // Сохраняем в локальный кэш, чтобы изменения применились немедленно
        if (typeof window !== 'undefined' && newSettings.baseTheme) {
          const cachedData = localStorage.getItem(CACHE_STORAGE_KEY);
          if (cachedData) {
            try {
              const parsedData = JSON.parse(cachedData);
              const updatedData = { ...parsedData, ...newSettings };
              localStorage.setItem(CACHE_STORAGE_KEY, JSON.stringify(updatedData));
              localStorage.setItem(CACHE_TIMESTAMP_KEY, String(Date.now()));
            } catch (e) {
              console.error("Error updating settings cache:", e);
            }
          }
        }
        
        // Обновляем состояние провайдера
        setSettings(prev => ({
          ...prev,
          ...newSettings
        }));
      } else {
        // Принудительно перезагружаем все настройки из API
        refreshSettings();
      }
    };
    
    // Переменная для отслеживания времени последней загрузки настроек
    let lastRefreshTime = Date.now();
    // Минимальный интервал между обновлениями (5 минут)
    const MIN_REFRESH_INTERVAL = 5 * 60 * 1000; 
    
    // Обработчик для события изменения видимости страницы
    const handleVisibilityChange = () => {
      // Загружаем настройки только если страница становится видимой И
      // прошло достаточно времени с последней загрузки
      if (document.visibilityState === 'visible') {
        const currentTime = Date.now();
        const timeSinceLastRefresh = currentTime - lastRefreshTime;
        
        // Проверяем, прошло ли достаточно времени с последнего обновления
        if (timeSinceLastRefresh > MIN_REFRESH_INTERVAL) {
          console.log(`Refreshing settings after ${Math.round(timeSinceLastRefresh/1000)}s since last refresh`);
          lastRefreshTime = currentTime;
          // Загружаем настройки, но не принудительно, чтобы использовался кэш
          loadSettings(false);
        } else {
          console.log(`Skipping refresh, only ${Math.round(timeSinceLastRefresh/1000)}s passed (min: ${MIN_REFRESH_INTERVAL/1000}s)`);
        }
      }
    };

    // Добавляем слушатель события
    if (typeof window !== 'undefined') {
      window.addEventListener('settingsChanged', handleSettingsChange as EventListener);
      
      // Дополнительно обновляем настройки при активации вкладки
      window.addEventListener('visibilitychange', handleVisibilityChange);
    }

    // Очищаем слушатели при размонтировании
    return () => {
      if (typeof window !== 'undefined') {
        window.removeEventListener('settingsChanged', handleSettingsChange as EventListener);
        window.removeEventListener('visibilitychange', handleVisibilityChange);
      }
    };
  }, [tenantSlug, CACHE_STORAGE_KEY, CACHE_TIMESTAMP_KEY]); // Добавляем зависимости

  return (
    <SiteSettingsContext.Provider value={{ settings, isLoaded, error, refreshSettings }}>
      {children}
    </SiteSettingsContext.Provider>
  );
} 