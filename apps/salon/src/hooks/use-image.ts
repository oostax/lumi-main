'use client';

import { useQuery, useMutation } from '@tanstack/react-query';
import { toast } from 'sonner';
import { queryClient, queryKeys } from '@/lib/query-client';

/**
 * Интерфейс метаданных изображения, возвращаемых API
 */
interface ImageMetadata {
  fileName: string;
  url: string;
  uploadedAt: string;
  size: number;
  contentType: string;
}

/**
 * Хук для получения списка изображений
 */
export function useImages(options: {
  prefix?: string;
  limit?: number;
  enableQuery?: boolean;
} = {}) {
  return useQuery({
    queryKey: queryKeys.images.list({
      prefix: options.prefix,
      limit: options.limit,
    }),
    queryFn: async () => {
      const queryParams = new URLSearchParams();
      if (options.prefix) queryParams.append('prefix', options.prefix);
      if (options.limit) queryParams.append('limit', options.limit.toString());
      
      const response = await fetch(`/api/images?${queryParams}`);
      if (!response.ok) {
        throw new Error('Не удалось загрузить список изображений');
      }
      
      return response.json() as Promise<ImageMetadata[]>;
    },
    enabled: options.enableQuery !== false,
    staleTime: 1000 * 60 * 5, // 5 минут
  });
}

/**
 * Хук для загрузки изображения
 */
export function useUploadImage() {
  return useMutation({
    mutationFn: async ({
      file,
      folder,
      fileName
    }: {
      file: File;
      folder?: string;
      fileName?: string;
    }) => {
      const formData = new FormData();
      formData.append('file', file);
      if (folder) formData.append('folder', folder);
      if (fileName) formData.append('fileName', fileName);
      
      const response = await fetch('/api/images', {
        method: 'POST',
        body: formData,
      });
      
      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.message || 'Не удалось загрузить изображение');
      }
      
      return response.json() as Promise<{url: string; metadata: ImageMetadata}>;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.images.all });
      toast.success('Изображение успешно загружено');
    },
    onError: (error: Error) => {
      toast.error(`Ошибка при загрузке изображения: ${error.message}`);
    }
  });
}

/**
 * Хук для удаления изображения
 */
export function useDeleteImage() {
  return useMutation({
    mutationFn: async (imageUrl: string) => {
      const response = await fetch('/api/images', {
        method: 'DELETE',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ url: imageUrl }),
      });
      
      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.message || 'Не удалось удалить изображение');
      }
      
      return { url: imageUrl };
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.images.all });
      toast.success('Изображение успешно удалено');
    },
    onError: (error: Error) => {
      toast.error(`Ошибка при удалении изображения: ${error.message}`);
    }
  });
}

/**
 * Хук для оптимизации изображения (изменение размера, формата и т.д.)
 */
export function useOptimizeImage() {
  return useMutation({
    mutationFn: async ({
      url,
      width,
      height,
      format
    }: {
      url: string;
      width?: number;
      height?: number;
      format?: 'webp' | 'jpeg' | 'png';
    }) => {
      const queryParams = new URLSearchParams();
      if (width) queryParams.append('width', width.toString());
      if (height) queryParams.append('height', height.toString());
      if (format) queryParams.append('format', format);
      
      queryParams.append('url', url);
      
      const response = await fetch(`/api/images/optimize?${queryParams}`);
      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.message || 'Не удалось оптимизировать изображение');
      }
      
      return response.json() as Promise<{url: string}>;
    },
    onSuccess: () => {
      toast.success('Изображение успешно оптимизировано');
    },
    onError: (error: Error) => {
      toast.error(`Ошибка при оптимизации изображения: ${error.message}`);
    }
  });
} 