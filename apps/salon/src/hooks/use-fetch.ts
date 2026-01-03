import { useState, useCallback } from 'react';

type RequestState<T> = {
  data: T | null;
  isLoading: boolean;
  error: Error | null;
};

type FetchOptions = RequestInit & {
  /** Добавлять ли X-Server-Auth заголовок к запросам автоматически */
  withAuth?: boolean;
};

/**
 * Хук для выполнения API-запросов с управлением состоянием загрузки и ошибок
 * @returns Объект с данными, состоянием загрузки, ошибкой и функцией для выполнения запроса
 */
export function useFetch<T>() {
  const [state, setState] = useState<RequestState<T>>({
    data: null,
    isLoading: false,
    error: null,
  });

  /**
   * Выполняет запрос к API и обновляет состояние
   * @param url URL для запроса
   * @param options Опции для fetch
   * @returns Данные запроса
   */
  const fetchData = useCallback(async (url: string, options: FetchOptions = {}): Promise<T | null> => {
    setState(prev => ({ ...prev, isLoading: true, error: null }));
    
    try {
      // Добавляем авторизационный заголовок, если это требуется
      const headers = new Headers(options.headers);
      
      if (options.withAuth) {
        // Получаем токен из сессии или localStorage
        const token = typeof window !== 'undefined' ? localStorage.getItem('authToken') : null;
        if (token) {
          headers.append('Authorization', `Bearer ${token}`);
        }
      }
      
      // Выполняем запрос
      const response = await fetch(url, {
        ...options,
        headers,
      });
      
      // Если ответ не успешный, выбрасываем ошибку
      if (!response.ok) {
        const errorData = await response.json().catch(() => null);
        throw new Error(
          errorData?.message || `Request failed with status ${response.status}`
        );
      }
      
      // Парсим JSON-ответ
      const data = await response.json();
      
      // Обновляем состояние
      setState({
        data,
        isLoading: false,
        error: null,
      });
      
      return data;
    } catch (error) {
      // Обрабатываем ошибку
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      console.error(`API request error: ${url}`, error);
      
      setState(prev => ({
        ...prev,
        isLoading: false,
        error: error instanceof Error ? error : new Error(errorMessage),
      }));
      
      return null;
    }
  }, []);

  /**
   * Сбрасывает состояние запроса
   */
  const reset = useCallback(() => {
    setState({
      data: null,
      isLoading: false,
      error: null,
    });
  }, []);

  return {
    ...state,
    fetchData,
    reset,
  };
} 