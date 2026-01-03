import { QueryClient } from '@tanstack/react-query';

// Настройки для кэширования данных в React Query
const STALE_TIME = {
  SHORT: 1000 * 60 * 5, // 5 минут
  MEDIUM: 1000 * 60 * 15, // 15 минут
  LONG: 1000 * 60 * 60, // 1 час
};

// Создаем экземпляр клиента запросов с настройками производительности
export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      // Данные считаются свежими в течение 5 минут
      staleTime: STALE_TIME.SHORT,
      
      // Кэшируем данные на 1 час
      gcTime: 1000 * 60 * 60,
      
      // Автоматически рефетчим при потере фокуса вкладки
      refetchOnWindowFocus: true,
      
      // Пытаемся повторить запрос 3 раза с увеличивающейся задержкой
      retry: 3,
      retryDelay: (attempt: number) => Math.min(1000 * 2 ** attempt, 30000),
      
      // Используем данные из кэша при загрузке
      refetchOnMount: 'always',
    },
    mutations: {
      // Не повторяем мутации при ошибке
      retry: false,
    },
  },
});

// Ключи запросов для консистентности
export const queryKeys = {
  salons: {
    all: ['salons'] as const,
    lists: () => [...queryKeys.salons.all, 'list'] as const,
    list: (filters: Record<string, unknown>) => [...queryKeys.salons.lists(), { ...filters }] as const,
    details: () => [...queryKeys.salons.all, 'detail'] as const,
    detail: (id: string) => [...queryKeys.salons.details(), id] as const,
  },
  services: {
    all: ['services'] as const,
    lists: () => [...queryKeys.services.all, 'list'] as const,
    list: (filters: Record<string, unknown>) => [...queryKeys.services.lists(), { ...filters }] as const,
    details: () => [...queryKeys.services.all, 'detail'] as const,
    detail: (id: string) => [...queryKeys.services.details(), id] as const,
  },
  employees: {
    all: ['employees'] as const,
    lists: () => [...queryKeys.employees.all, 'list'] as const,
    list: (filters: Record<string, unknown>) => [...queryKeys.employees.lists(), { ...filters }] as const,
    details: () => [...queryKeys.employees.all, 'detail'] as const,
    detail: (id: string) => [...queryKeys.employees.details(), id] as const,
  },
  appointments: {
    all: ['appointments'] as const,
    lists: () => [...queryKeys.appointments.all, 'list'] as const,
    list: (filters: Record<string, unknown>) => [...queryKeys.appointments.lists(), { ...filters }] as const,
    details: () => [...queryKeys.appointments.all, 'detail'] as const,
    detail: (id: string) => [...queryKeys.appointments.details(), id] as const,
  },
  settings: {
    all: ['settings'] as const,
    site: () => [...queryKeys.settings.all, 'site'] as const,
    user: (userId: string) => [...queryKeys.settings.all, 'user', userId] as const,
    details: () => [...queryKeys.settings.all, 'detail'] as const,
    detail: (id: string) => [...queryKeys.settings.details(), id] as const,
  },
  images: {
    all: ['images'] as const,
    list: (filters: Record<string, unknown> = {}) => [...queryKeys.images.all, { ...filters }] as const,
    optimize: (params: Record<string, unknown>) => [...queryKeys.images.all, 'optimize', { ...params }] as const,
  },
};

// Хелперы для оптимизации запросов
export const queryUtils = {
  // Функция предварительной загрузки данных
  prefetch: {
    salon: async (id: string) => {
      await queryClient.prefetchQuery({
        queryKey: queryKeys.salons.detail(id),
        queryFn: async () => {
          const res = await fetch(`/api/salons/${id}`);
          if (!res.ok) throw new Error('Network response was not ok');
          return res.json();
        },
        staleTime: STALE_TIME.MEDIUM,
      });
    },
    
    services: async (filters: Record<string, unknown> = {}) => {
      await queryClient.prefetchQuery({
        queryKey: queryKeys.services.list(filters),
        queryFn: async () => {
          const queryParams = new URLSearchParams();
          Object.entries(filters).forEach(([key, value]) => {
            if (value != null) queryParams.append(key, String(value));
          });
          
          const res = await fetch(`/api/services?${queryParams}`);
          if (!res.ok) throw new Error('Network response was not ok');
          return res.json();
        },
        staleTime: STALE_TIME.MEDIUM,
      });
    },
  },
  
  // Функция инвалидации кэша
  invalidateQueries: {
    salons: () => queryClient.invalidateQueries({ queryKey: queryKeys.salons.all }),
    salon: (id: string) => queryClient.invalidateQueries({ queryKey: queryKeys.salons.detail(id) }),
    services: () => queryClient.invalidateQueries({ queryKey: queryKeys.services.all }),
    service: (id: string) => queryClient.invalidateQueries({ queryKey: queryKeys.services.detail(id) }),
    employees: () => queryClient.invalidateQueries({ queryKey: queryKeys.employees.all }),
    employee: (id: string) => queryClient.invalidateQueries({ queryKey: queryKeys.employees.detail(id) }),
    appointments: () => queryClient.invalidateQueries({ queryKey: queryKeys.appointments.all }),
    appointment: (id: string) => queryClient.invalidateQueries({ queryKey: queryKeys.appointments.detail(id) }),
    all: () => queryClient.invalidateQueries(),
  },
  
  // Установка данных вручную (например, после мутации)
  setQueryData: {
    salon: (id: string, data: unknown) => {
      queryClient.setQueryData(queryKeys.salons.detail(id), data);
    },
    service: (id: string, data: unknown) => {
      queryClient.setQueryData(queryKeys.services.detail(id), data);
    },
  },
}; 