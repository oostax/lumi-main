/**
 * Утилиты для работы с API
 */

export interface ApiError {
  message: string;
  code?: string;
  details?: unknown;
}

export interface RetryOptions {
  maxRetries?: number;
  retryDelay?: number;
  onRetry?: (attempt: number, error: Error) => void;
}

/**
 * Выполняет API запрос с повторными попытками при ошибке
 * @param fn Функция для выполнения
 * @param options Опции повтора
 * @returns Результат выполнения функции
 */
export async function withRetry<T>(
  fn: () => Promise<T>,
  options: RetryOptions = {}
): Promise<T> {
  const {
    maxRetries = 3,
    retryDelay = 1000,
    onRetry,
  } = options;

  let lastError: Error;

  for (let attempt = 1; attempt <= maxRetries; attempt++) {
    try {
      return await fn();
    } catch (error) {
      lastError = error as Error;

      if (attempt < maxRetries) {
        onRetry?.(attempt, lastError);
        
        // Экспоненциальная задержка
        await new Promise(resolve => 
          setTimeout(resolve, retryDelay * Math.pow(2, attempt - 1))
        );
      }
    }
  }

  throw lastError!;
}

/**
 * Парсит ошибку API в удобочитаемый формат
 * @param error Ошибка от API
 * @returns Объект с информацией об ошибке
 */
export function parseApiError(error: unknown): ApiError {
  if (error instanceof Response) {
    return {
      message: `Ошибка сервера: ${error.status} ${error.statusText}`,
      code: error.status.toString(),
    };
  }

  if (error instanceof Error) {
    return {
      message: error.message,
    };
  }

  if (typeof error === 'object' && error !== null) {
    const err = error as Record<string, unknown>;
    return {
      message: (err.message as string) || (err.error as string) || 'Неизвестная ошибка',
      code: err.code as string,
      details: err.details,
    };
  }

  return {
    message: 'Произошла неизвестная ошибка',
  };
}

/**
 * Выполняет fetch запрос с обработкой ошибок
 * @param url URL для запроса
 * @param options Опции fetch
 * @returns Promise с данными ответа
 */
export async function fetchWithErrorHandling<T = unknown>(
  url: string,
  options?: RequestInit
): Promise<T> {
  try {
    const response = await fetch(url, options);

    if (!response.ok) {
      const errorData = await response.json().catch(() => ({}));
      throw {
        message: errorData.error || errorData.message || `HTTP ${response.status}`,
        code: response.status.toString(),
        details: errorData,
      };
    }

    return await response.json();
  } catch (error) {
    throw parseApiError(error);
  }
}

/**
 * Создаёт обработчик ошибок с пользовательским сообщением
 * @param context Контекст операции (для логирования)
 * @returns Функция-обработчик ошибок
 */
export function createErrorHandler(context: string) {
  return (error: unknown) => {
    const apiError = parseApiError(error);
    console.error(`[${context}]`, apiError);
    return apiError;
  };
}
