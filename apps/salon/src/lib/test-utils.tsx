/**
 * Test utilities для компонентов
 */

import { ReactElement } from 'react';
import { render, RenderOptions } from '@testing-library/react';

// Mock данные для тестов
export const mockEmployee = {
  id: 'emp-1',
  name: 'Тестовый Сотрудник',
  email: 'test@example.com',
  phone: '+79991234567',
  position: 'Мастер',
  salonId: 'salon-1',
  image: null,
  commission: 10,
};

export const mockSalon = {
  id: 'salon-1',
  name: 'Тестовый Салон',
  address: 'ул. Тестовая, 1',
};

export const mockRevenueData = [
  { date: '2024-01-01', revenue: 15000, appointments: 10 },
  { date: '2024-01-02', revenue: 18000, appointments: 12 },
  { date: '2024-01-03', revenue: 20000, appointments: 15 },
];

export const mockEmployeePerformance = [
  {
    id: 'emp-1',
    name: 'Анна Иванова',
    revenue: 150000,
    appointments: 45,
    rating: 4.8,
    completionRate: 95,
  },
  {
    id: 'emp-2',
    name: 'Мария Петрова',
    revenue: 120000,
    appointments: 38,
    rating: 4.6,
    completionRate: 92,
  },
];

// Custom render для компонентов с провайдерами
const customRender = (
  ui: ReactElement,
  options?: Omit<RenderOptions, 'wrapper'>
) => render(ui, { ...options });

export * from '@testing-library/react';
export { customRender as render };

// Утилиты для работы с async операциями в тестах
export const waitFor = (callback: () => void, timeout = 1000): Promise<void> => {
  return new Promise((resolve, reject) => {
    const startTime = Date.now();
    const interval = setInterval(() => {
      try {
        callback();
        clearInterval(interval);
        resolve();
      } catch (error) {
        if (Date.now() - startTime > timeout) {
          clearInterval(interval);
          reject(error);
        }
      }
    }, 50);
  });
};

// Mock функции для API
export const mockApiSuccess = <T,>(data: T, delay = 100): Promise<T> => {
  return new Promise((resolve) => {
    setTimeout(() => resolve(data), delay);
  });
};

export const mockApiError = (message: string, delay = 100): Promise<never> => {
  return new Promise((_, reject) => {
    setTimeout(() => reject(new Error(message)), delay);
  });
};

// Mock для toast
export const mockToast = {
  success: jest.fn(),
  error: jest.fn(),
  info: jest.fn(),
  warning: jest.fn(),
};
