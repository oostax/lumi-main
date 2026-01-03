'use client';

import { useQuery, useMutation } from '@tanstack/react-query';
import { toast } from 'sonner';
import { queryClient, queryKeys } from '@/lib/query-client';

export type Employee = {
  id: string;
  name: string;
  email: string;
  phone: string;
  avatar: string | null;
  position: string;
  bio: string | null;
  salonId: string;
  serviceIds: string[];
  createdAt: string;
  updatedAt: string;
};

type EmployeeCreateData = Omit<Employee, 'id' | 'avatar' | 'createdAt' | 'updatedAt'>;
type EmployeeUpdateData = Partial<Omit<Employee, 'id' | 'createdAt' | 'updatedAt'>>;

/**
 * Хук для получения списка сотрудников
 * @param filters Фильтры для запроса
 */
export function useEmployees(filters: Record<string, unknown> = {}) {
  return useQuery({
    queryKey: queryKeys.employees.list(filters),
    queryFn: async () => {
      const queryParams = new URLSearchParams();
      Object.entries(filters).forEach(([key, value]) => {
        if (value != null) queryParams.append(key, String(value));
      });
      
      const response = await fetch(`/api/employees?${queryParams}`);
      if (!response.ok) {
        throw new Error('Не удалось загрузить список сотрудников');
      }
      return response.json() as Promise<Employee[]>;
    },
    staleTime: 1000 * 60 * 5, // 5 минут
  });
}

/**
 * Хук для получения данных сотрудника по ID
 * @param id ID сотрудника
 */
export function useEmployee(id: string) {
  return useQuery({
    queryKey: queryKeys.employees.detail(id),
    queryFn: async () => {
      const response = await fetch(`/api/employees/${id}`);
      if (!response.ok) {
        throw new Error('Не удалось загрузить данные сотрудника');
      }
      return response.json() as Promise<Employee>;
    },
    staleTime: 1000 * 60 * 5, // 5 минут
    enabled: !!id, // Запрос выполняется только если есть ID
  });
}

/**
 * Хук для создания нового сотрудника
 */
export function useCreateEmployee() {
  return useMutation({
    mutationFn: async (data: EmployeeCreateData) => {
      const response = await fetch('/api/employees', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(data),
      });

      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.message || 'Не удалось создать сотрудника');
      }

      return response.json() as Promise<Employee>;
    },
    onSuccess: (data) => {
      // Инвалидируем кэш списка сотрудников
      queryClient.invalidateQueries({ queryKey: queryKeys.employees.lists() });
      toast.success(`Сотрудник ${data.name} успешно создан`);
    },
    onError: (error: Error) => {
      toast.error(`Ошибка при создании сотрудника: ${error.message}`);
    },
  });
}

/**
 * Хук для обновления данных сотрудника
 */
export function useUpdateEmployee() {
  return useMutation({
    mutationFn: async ({ 
      id, 
      data 
    }: { 
      id: string; 
      data: EmployeeUpdateData 
    }) => {
      const response = await fetch(`/api/employees/${id}`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(data),
      });

      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.message || 'Не удалось обновить данные сотрудника');
      }

      return response.json() as Promise<Employee>;
    },
    onSuccess: (data) => {
      // Инвалидируем кэш сотрудника и списка сотрудников
      queryClient.invalidateQueries({ queryKey: queryKeys.employees.detail(data.id) });
      queryClient.invalidateQueries({ queryKey: queryKeys.employees.lists() });
      toast.success(`Данные сотрудника ${data.name} успешно обновлены`);
    },
    onError: (error: Error) => {
      toast.error(`Ошибка при обновлении данных сотрудника: ${error.message}`);
    },
  });
}

/**
 * Хук для удаления сотрудника
 */
export function useDeleteEmployee() {
  return useMutation({
    mutationFn: async (id: string) => {
      const response = await fetch(`/api/employees/${id}`, {
        method: 'DELETE',
      });

      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.message || 'Не удалось удалить сотрудника');
      }

      return { id };
    },
    onSuccess: (data) => {
      // Инвалидируем кэш списка сотрудников
      queryClient.invalidateQueries({ queryKey: queryKeys.employees.lists() });
      toast.success('Сотрудник успешно удален');
    },
    onError: (error: Error) => {
      toast.error(`Ошибка при удалении сотрудника: ${error.message}`);
    },
  });
}

/**
 * Хук для загрузки аватара сотрудника
 */
export function useUploadEmployeeAvatar() {
  return useMutation({
    mutationFn: async ({ 
      id, 
      file 
    }: { 
      id: string; 
      file: File 
    }) => {
      const formData = new FormData();
      formData.append('avatar', file);

      const response = await fetch(`/api/employees/${id}/avatar`, {
        method: 'POST',
        body: formData,
      });

      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.message || 'Не удалось загрузить аватар');
      }

      return response.json() as Promise<{ avatar: string }>;
    },
    onSuccess: (data, variables) => {
      // Обновляем кэш сотрудника
      queryClient.setQueryData(
        queryKeys.employees.detail(variables.id),
        (oldData: Employee | undefined) => {
          if (!oldData) return undefined;
          return {
            ...oldData,
            avatar: data.avatar,
          };
        }
      );
      toast.success('Аватар успешно загружен');
    },
    onError: (error: Error) => {
      toast.error(`Ошибка при загрузке аватара: ${error.message}`);
    },
  });
}

/**
 * Хук для удаления аватара сотрудника
 */
export function useDeleteEmployeeAvatar() {
  return useMutation({
    mutationFn: async (id: string) => {
      const response = await fetch(`/api/employees/${id}/avatar`, {
        method: 'DELETE',
      });

      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.message || 'Не удалось удалить аватар');
      }

      return response.json();
    },
    onSuccess: (_, variables) => {
      // Обновляем кэш сотрудника
      queryClient.setQueryData(
        queryKeys.employees.detail(variables),
        (oldData: Employee | undefined) => {
          if (!oldData) return undefined;
          return {
            ...oldData,
            avatar: null,
          };
        }
      );
      toast.success('Аватар успешно удален');
    },
    onError: (error: Error) => {
      toast.error(`Ошибка при удалении аватара: ${error.message}`);
    },
  });
} 