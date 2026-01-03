'use client';

import { useQuery, useMutation } from '@tanstack/react-query';
import { toast } from 'sonner';
import { queryClient, queryKeys } from '@/lib/query-client';

export type Service = {
  id: string;
  name: string;
  description: string | null;
  price: number;
  duration: number; // в минутах
  image: string | null;
  salonId: string;
  categoryId: string | null;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
};

type ServiceCreateData = Omit<Service, 'id' | 'image' | 'createdAt' | 'updatedAt'>;
type ServiceUpdateData = Partial<Omit<Service, 'id' | 'createdAt' | 'updatedAt'>>;

/**
 * Хук для получения списка услуг
 * @param filters Фильтры для запроса
 */
export function useServices(filters: Record<string, unknown> = {}) {
  return useQuery({
    queryKey: queryKeys.services.list(filters),
    queryFn: async () => {
      const queryParams = new URLSearchParams();
      Object.entries(filters).forEach(([key, value]) => {
        if (value != null) queryParams.append(key, String(value));
      });
      
      const response = await fetch(`/api/services?${queryParams}`);
      if (!response.ok) {
        throw new Error('Не удалось загрузить список услуг');
      }
      return response.json() as Promise<Service[]>;
    },
    staleTime: 1000 * 60 * 5, // 5 минут
  });
}

/**
 * Хук для получения данных услуги по ID
 * @param id ID услуги
 */
export function useService(id: string) {
  return useQuery({
    queryKey: queryKeys.services.detail(id),
    queryFn: async () => {
      const response = await fetch(`/api/services/${id}`);
      if (!response.ok) {
        throw new Error('Не удалось загрузить данные услуги');
      }
      return response.json() as Promise<Service>;
    },
    staleTime: 1000 * 60 * 5, // 5 минут
    enabled: !!id, // Запрос выполняется только если есть ID
  });
}

/**
 * Хук для создания новой услуги
 */
export function useCreateService() {
  return useMutation({
    mutationFn: async (data: ServiceCreateData) => {
      const response = await fetch('/api/services', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(data),
      });

      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.message || 'Не удалось создать услугу');
      }

      return response.json() as Promise<Service>;
    },
    onSuccess: (data) => {
      // Инвалидируем кэш списка услуг
      queryClient.invalidateQueries({ queryKey: queryKeys.services.lists() });
      toast.success(`Услуга "${data.name}" успешно создана`);
    },
    onError: (error: Error) => {
      toast.error(`Ошибка при создании услуги: ${error.message}`);
    },
  });
}

/**
 * Хук для обновления данных услуги
 */
export function useUpdateService() {
  return useMutation({
    mutationFn: async ({ 
      id, 
      data 
    }: { 
      id: string; 
      data: ServiceUpdateData 
    }) => {
      const response = await fetch(`/api/services/${id}`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(data),
      });

      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.message || 'Не удалось обновить данные услуги');
      }

      return response.json() as Promise<Service>;
    },
    onSuccess: (data) => {
      // Инвалидируем кэш услуги и списка услуг
      queryClient.invalidateQueries({ queryKey: queryKeys.services.detail(data.id) });
      queryClient.invalidateQueries({ queryKey: queryKeys.services.lists() });
      toast.success(`Услуга "${data.name}" успешно обновлена`);
    },
    onError: (error: Error) => {
      toast.error(`Ошибка при обновлении данных услуги: ${error.message}`);
    },
  });
}

/**
 * Хук для удаления услуги
 */
export function useDeleteService() {
  return useMutation({
    mutationFn: async (id: string) => {
      const response = await fetch(`/api/services/${id}`, {
        method: 'DELETE',
      });

      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.message || 'Не удалось удалить услугу');
      }

      return { id };
    },
    onSuccess: (data) => {
      // Инвалидируем кэш списка услуг
      queryClient.invalidateQueries({ queryKey: queryKeys.services.lists() });
      toast.success('Услуга успешно удалена');
    },
    onError: (error: Error) => {
      toast.error(`Ошибка при удалении услуги: ${error.message}`);
    },
  });
}

/**
 * Хук для загрузки изображения услуги
 */
export function useUploadServiceImage() {
  return useMutation({
    mutationFn: async ({ 
      id, 
      file 
    }: { 
      id: string; 
      file: File 
    }) => {
      const formData = new FormData();
      formData.append('image', file);

      const response = await fetch(`/api/services/${id}/image`, {
        method: 'POST',
        body: formData,
      });

      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.message || 'Не удалось загрузить изображение');
      }

      return response.json() as Promise<{ image: string }>;
    },
    onSuccess: (data, variables) => {
      // Обновляем кэш услуги
      queryClient.setQueryData(
        queryKeys.services.detail(variables.id),
        (oldData: Service | undefined) => {
          if (!oldData) return undefined;
          return {
            ...oldData,
            image: data.image,
          };
        }
      );
      toast.success('Изображение успешно загружено');
    },
    onError: (error: Error) => {
      toast.error(`Ошибка при загрузке изображения: ${error.message}`);
    },
  });
}

/**
 * Хук для удаления изображения услуги
 */
export function useDeleteServiceImage() {
  return useMutation({
    mutationFn: async (id: string) => {
      const response = await fetch(`/api/services/${id}/image`, {
        method: 'DELETE',
      });

      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.message || 'Не удалось удалить изображение');
      }

      return response.json();
    },
    onSuccess: (_, variables) => {
      // Обновляем кэш услуги
      queryClient.setQueryData(
        queryKeys.services.detail(variables),
        (oldData: Service | undefined) => {
          if (!oldData) return undefined;
          return {
            ...oldData,
            image: null,
          };
        }
      );
      toast.success('Изображение успешно удалено');
    },
    onError: (error: Error) => {
      toast.error(`Ошибка при удалении изображения: ${error.message}`);
    },
  });
} 