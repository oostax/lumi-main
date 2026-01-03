import { type ClassValue, clsx } from "clsx"
import { twMerge } from "tailwind-merge"

// Функция для объединения tailwind классов
export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

// Функция для форматирования даты и времени
export function formatDateTime(date: Date): string {
  const options: Intl.DateTimeFormatOptions = {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit'
  };
  
  return date.toLocaleDateString('ru-RU', options);
}

/**
 * Функция для форматирования времени с учетом часового пояса MSK (UTC+3)
 * Правильно отображает время записи в московском часовом поясе
 */
export function formatTimeWithTimeZone(date: Date): string {
  // Получаем часы и минуты напрямую из UTC даты
  // Важно: время в базе уже хранится в UTC+3 (Москва)
  const hours = date.getUTCHours();
  const minutes = date.getUTCMinutes();
  
  // Форматируем время вручную
  return `${hours.toString().padStart(2, '0')}:${minutes.toString().padStart(2, '0')}`;
}

// Функция для форматирования валюты
export function formatCurrency(amount: number): string {
  return new Intl.NumberFormat('ru-RU', {
    style: 'currency',
    currency: 'RUB',
    minimumFractionDigits: 0,
    maximumFractionDigits: 0
  }).format(amount);
}

/**
 * Debounce function to prevent excessive function calls
 * @param fn The function to debounce
 * @param delay The delay in milliseconds
 * @returns A debounced function
 */
export function debounce<T extends (...args: unknown[]) => unknown>(
  fn: T, 
  delay: number
): (...args: Parameters<T>) => void {
  let timeoutId: ReturnType<typeof setTimeout> | undefined;
  
  return function(...args: Parameters<T>) {
    if (timeoutId) clearTimeout(timeoutId);
    
    timeoutId = setTimeout(() => {
      fn(...args);
      timeoutId = undefined;
    }, delay);
  };
}

/**
 * Throttle function to limit the number of times a function can be called
 * @param fn The function to throttle
 * @param limit The time limit in milliseconds
 * @returns A throttled function
 */
export function throttle<T extends (...args: unknown[]) => unknown>(
  fn: T, 
  limit: number
): (...args: Parameters<T>) => void {
  let lastCall = 0;
  let timeoutId: ReturnType<typeof setTimeout> | undefined;
  
  return function(...args: Parameters<T>) {
    const now = Date.now();
    
    if (now - lastCall < limit) {
      // If we're in the throttle period, schedule the function call
      if (timeoutId) clearTimeout(timeoutId);
      timeoutId = setTimeout(() => {
        lastCall = now;
        fn(...args);
        timeoutId = undefined;
      }, limit - (now - lastCall));
    } else {
      // If we're outside the throttle period, call immediately
      lastCall = now;
      fn(...args);
    }
  };
}

/**
 * Ensures the date is correctly preserved with its timezone information
 * This solves the issue where a date like 9:00 AM gets converted to 6:00 AM UTC
 * when stored in the database via toISOString()
 */
export function preserveTimezone(date: Date): Date {
  // Для московского времени (UTC+3) нам нужно явно указать смещение
  // Мы хотим сохранить время как локальное московское время
  const year = date.getFullYear();
  const month = date.getMonth();
  const day = date.getDate();
  const hours = date.getHours();
  const minutes = date.getMinutes();
  
  // Мы хотим сохранить время напрямую без корректировки
  return new Date(Date.UTC(year, month, day, hours, minutes, 0));
}
