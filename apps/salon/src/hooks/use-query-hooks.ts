'use client';

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { queryKeys, queryClient } from '@/lib/query-client';
import { toast } from 'sonner';

// Типы для различных сущностей
interface FilterParams {
  [key: string]: string | number | boolean | undefined;
}

// Базовый тип для всех сущностей
type Entity = {
  id: string;
  name: string;
};

// Тип Salon
type Salon = Entity & {
  address: string;
  phone: string;
  image?: string | null;
};

// Тип Service
type Service = Entity & {
  description?: string;
  price: number;
  duration: number;
  categoryId?: string | null;
  image?: string | null;
};

// Тип Employee
type Employee = Entity & {
  position?: string;
  image?: string | null;
  bio?: string;
};

// Тип Appointment
type Appointment = {
  id: string;
  date: string;
  notes?: string;
  status: 'PENDING' | 'CONFIRMED' | 'COMPLETED' | 'CANCELLED' | 'NO_SHOW';
  service: Service;
  employee: Employee;
  salon: Salon;
  userId: string;
};

// Тип для создания записи
interface AppointmentCreationData {
  userId?: string;
  employeeId?: string;
  serviceId?: string;
  date?: string;
  notes?: string;
  [key: string]: any;
}

// Улучшенная функция для получения строки запроса
function getQueryString(filters: FilterParams): string {
  const queryParams = new URLSearchParams();
  Object.entries(filters).forEach(([key, value]) => {
    if (value !== undefined && value !== null) {
      queryParams.append(key, String(value));
    }
  });
  return queryParams.toString();
}

// Общая функция-хук для запроса с оптимизированными настройками кэша
// Выделена в отдельный хук, чтобы корректно работать с правилами React Hooks
function useApiQuery<T>(
  url: string,
  queryKey: readonly unknown[] | unknown[],
  options: {
    staleTime?: number;
    cacheTime?: number;
    retry?: number | boolean;
    refetchOnWindowFocus?: boolean;
    enabled?: boolean;
  } = {}
) {
  const {
    staleTime = 1000 * 60 * 5, // 5 минут по умолчанию
    cacheTime = 1000 * 60 * 30, // 30 минут по умолчанию
    retry = 1,
    refetchOnWindowFocus = true,
    enabled = true,
  } = options;

  return useQuery({
    queryKey,
    queryFn: async () => {
      const response = await fetch(url);
      if (!response.ok) {
        throw new Error(`Network response was not ok: ${response.status}`);
      }
      return response.json() as Promise<T>;
    },
    staleTime,
    gcTime: cacheTime,
    retry,
    refetchOnWindowFocus,
    enabled,
  });
}

// Хуки для салонов
export function useSalons(filters: FilterParams = {}) {
  const queryString = getQueryString(filters);
  const url = `/api/salons${queryString ? `?${queryString}` : ''}`;
  
  return useApiQuery<Salon[]>(
    url,
    queryKeys.salons.list(filters),
    { 
      staleTime: 1000 * 60 * 15, // Держать данные свежими 15 минут
      refetchOnWindowFocus: false, // Не обновлять при фокусе (данные меняются редко)
    }
  );
}

export function useSalon(id: string) {
  return useApiQuery<Salon>(
    `/api/salons/${id}`,
    queryKeys.salons.detail(id),
    { 
      staleTime: 1000 * 60 * 15, // 15 минут
      refetchOnWindowFocus: false,
      retry: 2,
    }
  );
}

// Хуки для услуг
export function useServices(filters: FilterParams = {}) {
  const queryString = getQueryString(filters);
  const url = `/api/services${queryString ? `?${queryString}` : ''}`;
  
  return useApiQuery<Service[]>(
    url,
    queryKeys.services.list(filters),
    { 
      staleTime: 1000 * 60 * 15, // 15 минут 
      refetchOnWindowFocus: false,
    }
  );
}

export function useService(id: string) {
  return useApiQuery<Service>(
    `/api/services/${id}`,
    queryKeys.services.detail(id),
    { 
      staleTime: 1000 * 60 * 15, // 15 минут
      refetchOnWindowFocus: false,
    }
  );
}

// Хуки для сотрудников
export function useEmployees(filters: FilterParams = {}) {
  const queryString = getQueryString(filters);
  const url = `/api/employees${queryString ? `?${queryString}` : ''}`;
  
  return useApiQuery<Employee[]>(
    url,
    queryKeys.employees.list(filters),
    { 
      staleTime: 1000 * 60 * 5, // 5 минут (данные могут меняться чаще)
    }
  );
}

export function useEmployee(id: string) {
  return useApiQuery<Employee>(
    `/api/employees/${id}`,
    queryKeys.employees.detail(id),
    { staleTime: 1000 * 60 * 5 }
  );
}

// Хуки для записей
export function useAppointments(filters: FilterParams = {}) {
  const queryString = getQueryString(filters);
  const url = `/api/appointments${queryString ? `?${queryString}` : ''}`;
  
  return useApiQuery<Appointment[]>(
    url,
    queryKeys.appointments.list(filters),
    { 
      staleTime: 1000 * 60 * 2, // 2 минуты (динамичные данные)
      refetchOnWindowFocus: true, // Обновлять при возврате на вкладку
      retry: 1, // Меньше повторов для динамичных данных
    }
  );
}

export function useAppointment(id: string) {
  return useApiQuery<Appointment>(
    `/api/appointments/${id}`,
    queryKeys.appointments.detail(id),
    { 
      staleTime: 1000 * 60, // 1 минута
      refetchOnWindowFocus: true,
    }
  );
}

// Мутации для создания и отмены записи
export function useCreateAppointment() {
  const queryClient = useQueryClient();
  
  return useMutation({
    mutationFn: async (appointmentData: AppointmentCreationData) => {
      const response = await fetch('/api/appointments', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(appointmentData),
      });
      
      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || 'Failed to create appointment');
      }
      
      return response.json();
    },
    onSuccess: (data, variables: AppointmentCreationData) => {
      toast.success('Запись успешно создана!');
      
      // Инвалидируем соответствующие кэши
      queryClient.invalidateQueries({ queryKey: queryKeys.appointments.all });
      
      // Если у нас есть userId, инвалидируем только необходимые запросы
      if (variables.userId) {
        queryClient.invalidateQueries({ 
          queryKey: queryKeys.appointments.list({ userId: variables.userId }),
          exact: false
        });
      }
      
      // Если у нас есть employeeId, инвалидируем запросы связанные с этим сотрудником
      if (variables.employeeId) {
        queryClient.invalidateQueries({ 
          queryKey: queryKeys.appointments.list({ employeeId: variables.employeeId }),
          exact: false
        });
      }
    },
    onError: (error: Error) => {
      toast.error(`Ошибка при создании записи: ${error.message}`);
    },
  });
}

export function useCancelAppointment() {
  const queryClient = useQueryClient();
  
  return useMutation({
    mutationFn: async ({ id, reason }: { id: string; reason?: string }) => {
      const response = await fetch(`/api/appointments/${id}`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ 
          status: 'CANCELLED', 
          notes: reason 
        }),
      });
      
      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || 'Failed to cancel appointment');
      }
      
      return response.json();
    },
    onSuccess: (data) => {
      toast.success('Запись успешно отменена');
      
      // Извлекаем идентификаторы из ответа для точечной инвалидации кэша
      const { appointment } = data;
      if (appointment) {
        // Инвалидируем конкретную запись
        queryClient.invalidateQueries({ 
          queryKey: queryKeys.appointments.detail(appointment.id) 
        });
        
        // Инвалидируем списки, где эта запись могла быть
        if (appointment.userId) {
          queryClient.invalidateQueries({ 
            queryKey: queryKeys.appointments.list({ userId: appointment.userId }),
            exact: false
          });
        }
        
        if (appointment.employeeId) {
          queryClient.invalidateQueries({ 
            queryKey: queryKeys.appointments.list({ employeeId: appointment.employeeId }),
            exact: false
          });
        }
        
        // Инвалидируем записи на конкретную дату
        if (appointment.date) {
          const appointmentDate = new Date(appointment.date).toISOString().split('T')[0];
          queryClient.invalidateQueries({ 
            queryKey: queryKeys.appointments.list({ date: appointmentDate }),
            exact: false
          });
        }
      } else {
        // Если нет данных о конкретной записи, инвалидируем все запросы о записях
        queryClient.invalidateQueries({ queryKey: queryKeys.appointments.all });
      }
    },
    onError: (error: Error) => {
      toast.error(`Ошибка при отмене записи: ${error.message}`);
    },
  });
} 