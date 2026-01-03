import { create } from 'zustand';
import { persist } from 'zustand/middleware';

interface Salon {
  id: string;
  name: string;
  address: string;
  phone: string;
  email?: string | null;
  description?: string | null;
  image?: string | null;
  openHours?: string;
  features?: string[];
  rating?: number;
  reviewCount?: number;
  employeeCount?: number;
}

interface Service {
  id: string;
  name: string;
  description?: string | null;
  price: string | number;
  duration: number;
  categoryId?: string | null;
  image?: string | null;
}

interface ServiceCategory {
  id: string;
  name: string;
  icon?: string | null;
  description?: string | null;
}

interface SiteSettings {
  baseTheme?: string;
  logo?: string | null;
  siteTitle?: string;
  contactPhone?: string;
  contactEmail?: string;
  features?: {
    enableBooking?: boolean;
    enableReviews?: boolean;
  };
  // Дополнительные настройки для проекта
  projectName?: string;
  footerDescription?: string;
  footerEmail?: string;
  footerPhone?: string;
  footerAddress?: string;
  footerWorkHours?: string;
  footerWeekendHours?: string;
  footerVkLink?: string;
  footerInstagramLink?: string;
  footerTelegramLink?: string;
  servicesBadgeText?: string;
  salonsBadgeText?: string;
  stylistsBadgeText?: string;
  headerTitle?: string;
  subTitle?: string;
  badgeText?: string;
}

interface PreloadState {
  // Признак первой загрузки приложения
  isFirstLoad: boolean;
  isAppInitialized: boolean;
  // Временная метка последней загрузки данных
  lastLoadTimestamp: number | null;
  
  // Данные
  salons: Salon[];
  services: Service[];
  serviceCategories: ServiceCategory[];
  siteSettings: SiteSettings;
  
  // Статусы загрузки
  isLoadingSalons: boolean;
  isLoadingServices: boolean;
  isLoadingCategories: boolean;
  isLoadingSettings: boolean;
  
  // Ошибки
  errors: {
    salons?: string;
    services?: string;
    categories?: string;
    settings?: string;
  };

  // Действия
  setFirstLoad: (isFirst: boolean) => void;
  setInitialized: (isInitialized: boolean) => void;
  
  // Обновление данных
  setSalons: (salons: Salon[]) => void;
  setServices: (services: Service[]) => void;
  setServiceCategories: (categories: ServiceCategory[]) => void;
  setSiteSettings: (settings: SiteSettings) => void;
  
  // Обновление статусов загрузки
  setLoadingSalons: (isLoading: boolean) => void;
  setLoadingServices: (isLoading: boolean) => void;
  setLoadingCategories: (isLoading: boolean) => void;
  setLoadingSettings: (isLoading: boolean) => void;
  
  // Обновление ошибок
  setError: (key: 'salons' | 'services' | 'categories' | 'settings', error: string | undefined) => void;
  
  // Сброс времени загрузки
  updateLoadTimestamp: () => void;
  
  // Проверка необходимости обновления данных
  needsRefresh: () => boolean;
  
  // Главная функция для загрузки всех данных
  preloadAllData: () => Promise<void>;
}

// Создаем хранилище с локальным персистентным хранилищем
export const usePreloadStore = create<PreloadState>()(
  persist(
    (set, get) => ({
      isFirstLoad: true,
      isAppInitialized: false,
      lastLoadTimestamp: null,
      
      salons: [],
      services: [],
      serviceCategories: [],
      siteSettings: {},
      
      isLoadingSalons: false,
      isLoadingServices: false,
      isLoadingCategories: false,
      isLoadingSettings: false,
      
      errors: {},

      setFirstLoad: (isFirst) => set({ isFirstLoad: isFirst }),
      setInitialized: (isInitialized) => set({ isAppInitialized: isInitialized }),
      
      setSalons: (salons) => set({ salons }),
      setServices: (services) => set({ services }),
      setServiceCategories: (categories) => set({ serviceCategories: categories }),
      setSiteSettings: (settings) => set({ siteSettings: settings }),
      
      setLoadingSalons: (isLoading) => set({ isLoadingSalons: isLoading }),
      setLoadingServices: (isLoading) => set({ isLoadingServices: isLoading }),
      setLoadingCategories: (isLoading) => set({ isLoadingCategories: isLoading }),
      setLoadingSettings: (isLoading) => set({ isLoadingSettings: isLoading }),
      
      setError: (key, error) => set((state) => ({
        errors: { ...state.errors, [key]: error }
      })),
      
      updateLoadTimestamp: () => set({ lastLoadTimestamp: Date.now() }),
      
      // Проверяем, нужно ли обновить данные (прошло больше часа с последней загрузки)
      needsRefresh: () => {
        const { lastLoadTimestamp } = get();
        if (!lastLoadTimestamp) return true;
        
        // Обновляем данные, если прошло больше часа
        const oneHour = 60 * 60 * 1000; // миллисекунд
        return Date.now() - lastLoadTimestamp > oneHour;
      },
      
      // Главная функция для загрузки всех данных
      preloadAllData: async () => {
        // Если данные недавно загружены, не загружаем снова
        if (!get().isFirstLoad && !get().needsRefresh()) {
          return;
        }
        
        // Загрузка салонов
        get().setLoadingSalons(true);
        try {
          // Добавляем случайный параметр чтобы обойти кэширование браузера
          // но на сервере данные будут кэшироваться
          const timestamp = Date.now();
          const salonsResponse = await fetch(`/api/salons/public?t=${timestamp}`, {
            cache: 'no-store',
            headers: {
              'Cache-Control': 'no-cache'
            }
          });
          
          if (!salonsResponse.ok) {
            throw new Error(`Failed to load salons: ${salonsResponse.status}`);
          }
          
          const salonsData = await salonsResponse.json();
          get().setSalons(salonsData);
          get().setError('salons', undefined);
        } catch (error) {
          console.error('Error loading salons:', error);
          get().setError('salons', error instanceof Error ? error.message : 'Unknown error');
        } finally {
          get().setLoadingSalons(false);
        }
        
        // Загрузка услуг
        get().setLoadingServices(true);
        try {
          const timestamp = Date.now();
          const servicesResponse = await fetch(`/api/services?t=${timestamp}`, {
            cache: 'no-store',
            headers: {
              'Cache-Control': 'no-cache'
            }
          });
          
          if (!servicesResponse.ok) {
            throw new Error(`Failed to load services: ${servicesResponse.status}`);
          }
          
          const servicesData = await servicesResponse.json();
          get().setServices(servicesData);
          get().setError('services', undefined);
        } catch (error) {
          console.error('Error loading services:', error);
          get().setError('services', error instanceof Error ? error.message : 'Unknown error');
        } finally {
          get().setLoadingServices(false);
        }
        
        // Загрузка категорий услуг
        get().setLoadingCategories(true);
        try {
          const timestamp = Date.now();
          const categoriesResponse = await fetch(`/api/service-categories?t=${timestamp}`);
          
          if (!categoriesResponse.ok) {
            throw new Error(`Failed to load categories: ${categoriesResponse.status}`);
          }
          
          const categoriesData = await categoriesResponse.json();
          
          // Обработка разных форматов ответа
          if (Array.isArray(categoriesData)) {
            get().setServiceCategories(categoriesData);
          } else if (categoriesData && Array.isArray(categoriesData.categories)) {
            get().setServiceCategories(categoriesData.categories);
          } else if (categoriesData && Array.isArray(categoriesData.data)) {
            get().setServiceCategories(categoriesData.data);
          } else {
            throw new Error('Invalid categories format');
          }
          
          get().setError('categories', undefined);
        } catch (error) {
          console.error('Error loading categories:', error);
          get().setError('categories', error instanceof Error ? error.message : 'Unknown error');
        } finally {
          get().setLoadingCategories(false);
        }
        
        // Загрузка настроек сайта
        get().setLoadingSettings(true);
        try {
          const timestamp = Date.now();
          const settingsResponse = await fetch(`/api/site-settings?t=${timestamp}`);
          
          if (!settingsResponse.ok) {
            throw new Error(`Failed to load settings: ${settingsResponse.status}`);
          }
          
          const settingsData = await settingsResponse.json();
          get().setSiteSettings(settingsData.data || {});
          get().setError('settings', undefined);
        } catch (error) {
          console.error('Error loading settings:', error);
          get().setError('settings', error instanceof Error ? error.message : 'Unknown error');
        } finally {
          get().setLoadingSettings(false);
        }
        
        // Обновляем время загрузки
        get().updateLoadTimestamp();
        
        // Отмечаем, что первая загрузка завершена
        get().setFirstLoad(false);
        get().setInitialized(true);
      },
    }),
    {
      name: 'salon-preload-store',
      // Сохраняем только последнее время загрузки и статус первой загрузки
      partialize: (state) => ({
        lastLoadTimestamp: state.lastLoadTimestamp,
        isFirstLoad: state.isFirstLoad,
        isAppInitialized: state.isAppInitialized
      })
    }
  )
); 