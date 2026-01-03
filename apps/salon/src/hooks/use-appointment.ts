'use client';

import { useQuery, useMutation } from '@tanstack/react-query';
import { toast } from 'sonner';
import { queryClient, queryKeys } from '@/lib/query-client';

export type AppointmentStatus = 'pending' | 'confirmed' | 'completed' | 'cancelled';

export type Appointment = {
  id: string;
  serviceId: string;
  employeeId: string;
  clientName: string;
  clientPhone: string;
  clientEmail?: string | null;
  date: string; // ISO формат даты
  startTime: string; // формат HH:MM
  endTime: string; // формат HH:MM
  status: AppointmentStatus;
  notes?: string | null;
  salonId: string;
  createdAt: string;
  updatedAt: string;
};

type AppointmentCreateData = Omit<Appointment, 'id' | 'status' | 'endTime' | 'createdAt' | 'updatedAt'>;
type AppointmentUpdateData = Partial<Omit<Appointment, 'id' | 'createdAt' | 'updatedAt'>>;

/**
 * Хук для получения списка записей
 * @param filters Фильтры для запроса
 */
export function useAppointments(filters: Record<string, unknown> = {}) {
  return useQuery({
    queryKey: queryKeys.appointments.list(filters),
    queryFn: async () => {
      const queryParams = new URLSearchParams();
      Object.entries(filters).forEach(([key, value]) => {
        if (value != null) queryParams.append(key, String(value));
      });
      
      const response = await fetch(`/api/appointments?${queryParams}`);
      if (!response.ok) {
        throw new Error('Не удалось загрузить список записей');
      }
      return response.json() as Promise<Appointment[]>;
    },
    staleTime: 1000 * 60 * 5, // 5 минут
  });
}

/**
 * Хук для получения данных записи по ID
 * @param id ID записи
 */
export function useAppointment(id: string) {
  return useQuery({
    queryKey: queryKeys.appointments.detail(id),
    queryFn: async () => {
      const response = await fetch(`/api/appointments/${id}`);
      if (!response.ok) {
        throw new Error('Не удалось загрузить данные записи');
      }
      return response.json() as Promise<Appointment>;
    },
    staleTime: 1000 * 60 * 5, // 5 минут
    enabled: !!id, // Запрос выполняется только если есть ID
  });
}

/**
 * Хук для создания новой записи
 */
export function useCreateAppointment() {
  return useMutation({
    mutationFn: async (data: AppointmentCreateData) => {
      const response = await fetch('/api/appointments', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(data),
      });

      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.message || 'Не удалось создать запись');
      }

      return response.json() as Promise<Appointment>;
    },
    onSuccess: (data) => {
      // Инвалидируем кэш списка записей
      queryClient.invalidateQueries({ queryKey: queryKeys.appointments.lists() });
      toast.success(`Запись успешно создана на ${formatDate(data.date)}`);
    },
    onError: (error: Error) => {
      toast.error(`Ошибка при создании записи: ${error.message}`);
    },
  });
}

/**
 * Хук для обновления данных записи
 */
export function useUpdateAppointment() {
  return useMutation({
    mutationFn: async ({ 
      id, 
      data 
    }: { 
      id: string; 
      data: AppointmentUpdateData 
    }) => {
      const response = await fetch(`/api/appointments/${id}`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(data),
      });

      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.message || 'Не удалось обновить данные записи');
      }

      return response.json() as Promise<Appointment>;
    },
    onSuccess: (data) => {
      // Инвалидируем кэш записи и списка записей
      queryClient.invalidateQueries({ queryKey: queryKeys.appointments.detail(data.id) });
      queryClient.invalidateQueries({ queryKey: queryKeys.appointments.lists() });
      toast.success(`Запись успешно обновлена`);
    },
    onError: (error: Error) => {
      toast.error(`Ошибка при обновлении данных записи: ${error.message}`);
    },
  });
}

/**
 * Хук для отмены записи
 */
export function useCancelAppointment() {
  return useMutation({
    mutationFn: async (id: string) => {
      const response = await fetch(`/api/appointments/${id}/cancel`, {
        method: 'POST',
      });

      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.message || 'Не удалось отменить запись');
      }

      return response.json() as Promise<Appointment>;
    },
    onSuccess: (data) => {
      // Инвалидируем кэш записи и списка записей
      queryClient.invalidateQueries({ queryKey: queryKeys.appointments.detail(data.id) });
      queryClient.invalidateQueries({ queryKey: queryKeys.appointments.lists() });
      toast.success(`Запись успешно отменена`);
    },
    onError: (error: Error) => {
      toast.error(`Ошибка при отмене записи: ${error.message}`);
    },
  });
}

/**
 * Хук для подтверждения записи
 */
export function useConfirmAppointment() {
  return useMutation({
    mutationFn: async (id: string) => {
      const response = await fetch(`/api/appointments/${id}/confirm`, {
        method: 'POST',
      });

      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.message || 'Не удалось подтвердить запись');
      }

      return response.json() as Promise<Appointment>;
    },
    onSuccess: (data) => {
      // Инвалидируем кэш записи и списка записей
      queryClient.invalidateQueries({ queryKey: queryKeys.appointments.detail(data.id) });
      queryClient.invalidateQueries({ queryKey: queryKeys.appointments.lists() });
      toast.success(`Запись успешно подтверждена`);
    },
    onError: (error: Error) => {
      toast.error(`Ошибка при подтверждении записи: ${error.message}`);
    },
  });
}

/**
 * Хук для завершения записи
 */
export function useCompleteAppointment() {
  return useMutation({
    mutationFn: async (id: string) => {
      const response = await fetch(`/api/appointments/${id}/complete`, {
        method: 'POST',
      });

      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.message || 'Не удалось завершить запись');
      }

      return response.json() as Promise<Appointment>;
    },
    onSuccess: (data) => {
      // Инвалидируем кэш записи и списка записей
      queryClient.invalidateQueries({ queryKey: queryKeys.appointments.detail(data.id) });
      queryClient.invalidateQueries({ queryKey: queryKeys.appointments.lists() });
      toast.success(`Запись успешно завершена`);
    },
    onError: (error: Error) => {
      toast.error(`Ошибка при завершении записи: ${error.message}`);
    },
  });
}

/**
 * Хук для проверки доступности временных слотов
 */
export function useAvailableTimeSlots(params: {
  serviceId?: string;
  employeeId?: string;
  date?: string;
  salonId: string;
}) {
  const { serviceId, employeeId, date, salonId } = params;
  
  return useQuery({
    queryKey: ['availableTimeSlots', { serviceId, employeeId, date, salonId }],
    queryFn: async () => {
      const queryParams = new URLSearchParams();
      if (serviceId) queryParams.append('serviceId', serviceId);
      if (employeeId) queryParams.append('employeeId', employeeId);
      if (date) queryParams.append('date', date);
      queryParams.append('salonId', salonId);
      
      const response = await fetch(`/api/appointments/available-slots?${queryParams}`);
      if (!response.ok) {
        throw new Error('Не удалось загрузить доступные временные слоты');
      }
      return response.json() as Promise<string[]>; // Массив доступных временных слотов в формате HH:MM
    },
    staleTime: 1000 * 60 * 5, // 5 минут
    enabled: !!salonId && !!date, // Запрос выполняется только если есть salonId и date
  });
}

// Вспомогательная функция для форматирования даты
function formatDate(dateString: string): string {
  const date = new Date(dateString);
  return new Intl.DateTimeFormat('ru-RU', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(date);
} 