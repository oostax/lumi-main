'use client';

import { useQuery, useMutation } from '@tanstack/react-query';
import { toast } from 'sonner';
import { queryClient, queryKeys } from '@/lib/query-client';

export type SiteSettings = {
  id: string;
  salonId: string;
  logo: string | null;
  primaryColor: string;
  secondaryColor: string;
  accentColor: string;
  fontFamily: string;
  contactEmail: string | null;
  contactPhone: string | null;
  socialLinks: {
    instagram?: string;
    facebook?: string;
    twitter?: string;
    vk?: string;
    telegram?: string;
  };
  workingHours: {
    monday: { start: string; end: string; isWorkingDay: boolean };
    tuesday: { start: string; end: string; isWorkingDay: boolean };
    wednesday: { start: string; end: string; isWorkingDay: boolean };
    thursday: { start: string; end: string; isWorkingDay: boolean };
    friday: { start: string; end: string; isWorkingDay: boolean };
    saturday: { start: string; end: string; isWorkingDay: boolean };
    sunday: { start: string; end: string; isWorkingDay: boolean };
  };
  createdAt: string;
  updatedAt: string;
};

type UpdateSiteSettingsData = Partial<Omit<SiteSettings, 'id' | 'createdAt' | 'updatedAt'>>;

/**
 * Хук для получения настроек сайта
 * @param salonId ID салона
 */
export function useSiteSettings(salonId: string) {
  return useQuery({
    queryKey: queryKeys.settings.detail(salonId),
    queryFn: async () => {
      const response = await fetch(`/api/settings/${salonId}`);
      if (!response.ok) {
        throw new Error('Не удалось загрузить настройки сайта');
      }
      return response.json() as Promise<SiteSettings>;
    },
    staleTime: 1000 * 60 * 15, // 15 минут
  });
}

/**
 * Хук для обновления настроек сайта
 */
export function useUpdateSiteSettings() {
  return useMutation({
    mutationFn: async ({ 
      salonId, 
      data 
    }: { 
      salonId: string; 
      data: UpdateSiteSettingsData 
    }) => {
      const response = await fetch(`/api/settings/${salonId}`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(data),
      });

      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.message || 'Не удалось обновить настройки сайта');
      }

      return response.json() as Promise<SiteSettings>;
    },
    onSuccess: (data) => {
      // Инвалидируем кэш настроек сайта
      queryClient.invalidateQueries({ queryKey: queryKeys.settings.detail(data.salonId) });
      toast.success('Настройки сайта успешно обновлены');
    },
    onError: (error: Error) => {
      toast.error(`Ошибка при обновлении настроек: ${error.message}`);
    },
  });
}

/**
 * Хук для загрузки логотипа сайта
 */
export function useUploadLogo() {
  return useMutation({
    mutationFn: async ({ 
      salonId, 
      file 
    }: { 
      salonId: string; 
      file: File 
    }) => {
      const formData = new FormData();
      formData.append('logo', file);

      const response = await fetch(`/api/settings/${salonId}/logo`, {
        method: 'POST',
        body: formData,
      });

      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.message || 'Не удалось загрузить логотип');
      }

      return response.json() as Promise<{ logo: string }>;
    },
    onSuccess: (data, variables) => {
      // Обновляем кэш настроек сайта
      queryClient.setQueryData(
        queryKeys.settings.detail(variables.salonId),
        (oldData: SiteSettings | undefined) => {
          if (!oldData) return undefined;
          return {
            ...oldData,
            logo: data.logo,
          };
        }
      );
      toast.success('Логотип успешно загружен');
    },
    onError: (error: Error) => {
      toast.error(`Ошибка при загрузке логотипа: ${error.message}`);
    },
  });
}

/**
 * Хук для удаления логотипа сайта
 */
export function useDeleteLogo() {
  return useMutation({
    mutationFn: async ({ salonId }: { salonId: string }) => {
      const response = await fetch(`/api/settings/${salonId}/logo`, {
        method: 'DELETE',
      });

      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.message || 'Не удалось удалить логотип');
      }

      return response.json();
    },
    onSuccess: (_, variables) => {
      // Обновляем кэш настроек сайта
      queryClient.setQueryData(
        queryKeys.settings.detail(variables.salonId),
        (oldData: SiteSettings | undefined) => {
          if (!oldData) return undefined;
          return {
            ...oldData,
            logo: null,
          };
        }
      );
      toast.success('Логотип успешно удален');
    },
    onError: (error: Error) => {
      toast.error(`Ошибка при удалении логотипа: ${error.message}`);
    },
  });
} 