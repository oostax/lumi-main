import { Prisma } from '@/generated/client';

/**
 * Оптимизатор запросов к базе данных
 * Предоставляет переиспользуемые селекторы и инклюды для уменьшения дублирования кода
 */

/**
 * Базовые селекты для пользователя (без чувствительных данных)
 */
export const userPublicSelect = {
  id: true,
  name: true,
  image: true,
  createdAt: true,
} satisfies Prisma.UserSelect;

/**
 * Безопасный селект пользователя (с частичной информацией)
 */
export const userSafeSelect = {
  ...userPublicSelect,
  email: true,
  phone: true,
  role: true,
  personalDiscount: true,
} satisfies Prisma.UserSelect;

/**
 * Полный селект пользователя (только для владельца или админа)
 */
export const userFullSelect = {
  ...userSafeSelect,
  telegramId: true,
  notification_settings: true,
  createdAt: true,
  updatedAt: true,
} satisfies Prisma.UserSelect;

/**
 * Базовый селект сотрудника
 */
export const employeeBasicSelect = {
  id: true,
  name: true,
  position: true,
  image: true,
  rating: true,
} satisfies Prisma.EmployeeSelect;

/**
 * Расширенный селект сотрудника
 */
export const employeeExtendedSelect = {
  ...employeeBasicSelect,
  bio: true,
  phone: true,
  email: true,
  commission: true,
} satisfies Prisma.EmployeeSelect;

/**
 * Базовый инклюд для записи (Appointment)
 */
export const appointmentBasicInclude = {
  user: {
    select: userPublicSelect
  },
  employee: {
    select: employeeBasicSelect
  },
  service: {
    select: {
      id: true,
      name: true,
      duration: true,
      price: true,
    }
  },
  salon: {
    select: {
      id: true,
      name: true,
      address: true,
    }
  }
} satisfies Prisma.AppointmentInclude;

/**
 * Базовый селект для салона
 */
export const salonBasicSelect = {
  id: true,
  name: true,
  address: true,
  phone: true,
  image: true,
} satisfies Prisma.SalonSelect;

/**
 * Расширенный селект для салона
 */
export const salonExtendedSelect = {
  ...salonBasicSelect,
  description: true,
  email: true,
  openingHours: true,
  features: true,
  createdAt: true,
  updatedAt: true,
} satisfies Prisma.SalonSelect;

/**
 * Базовый селект для услуги
 */
export const serviceBasicSelect = {
  id: true,
  name: true,
  duration: true,
  price: true,
  image: true,
} satisfies Prisma.ServiceSelect;

/**
 * Расширенный селект для услуги
 */
export const serviceExtendedSelect = {
  ...serviceBasicSelect,
  description: true,
  categoryId: true,
} satisfies Prisma.ServiceSelect;

/**
 * Оптимизированные параметры пагинации
 */
export interface PaginationParams {
  page?: number;
  pageSize?: number;
  cursor?: string;
}

/**
 * Стандартная пагинация с offset
 */
export function getPaginationParams(params: PaginationParams) {
  const page = Math.max(1, params.page || 1);
  const pageSize = Math.min(100, Math.max(1, params.pageSize || 10));
  const skip = (page - 1) * pageSize;

  return {
    skip,
    take: pageSize,
    page,
    pageSize,
  };
}

/**
 * Cursor-based пагинация (более эффективна для больших датасетов)
 */
export function getCursorPaginationParams(params: PaginationParams) {
  const pageSize = Math.min(100, Math.max(1, params.pageSize || 10));

  return {
    take: pageSize,
    ...(params.cursor && {
      cursor: { id: params.cursor },
      skip: 1, // Пропускаем курсор
    }),
  };
}

/**
 * Хелпер для построения фильтров поиска
 */
export function buildSearchFilter<T extends string>(
  searchTerm: string | undefined,
  fields: T[]
): Record<string, unknown> | undefined {
  if (!searchTerm || searchTerm.trim().length === 0) {
    return undefined;
  }

  const trimmedSearch = searchTerm.trim();

  return {
    OR: fields.map(field => ({
      [field]: {
        contains: trimmedSearch,
        mode: 'insensitive' as const,
      }
    }))
  };
}

/**
 * Хелпер для построения фильтров по дате
 */
export function buildDateRangeFilter(
  startDate?: Date | string,
  endDate?: Date | string
): { gte?: Date; lte?: Date } | undefined {
  if (!startDate && !endDate) {
    return undefined;
  }

  const filter: { gte?: Date; lte?: Date } = {};

  if (startDate) {
    filter.gte = typeof startDate === 'string' ? new Date(startDate) : startDate;
  }

  if (endDate) {
    filter.lte = typeof endDate === 'string' ? new Date(endDate) : endDate;
  }

  return filter;
}

/**
 * Оптимизированные параметры сортировки
 */
export type SortOrder = 'asc' | 'desc';

export interface SortParams<T extends string> {
  sortBy?: T;
  sortOrder?: SortOrder;
}

export function buildSortParams<T extends string>(
  params: SortParams<T>,
  defaultField: T,
  allowedFields: T[]
): Record<T, SortOrder> {
  const sortBy = params.sortBy && allowedFields.includes(params.sortBy) 
    ? params.sortBy 
    : defaultField;
  
  const sortOrder = params.sortOrder === 'desc' ? 'desc' : 'asc';

  return { [sortBy]: sortOrder } as Record<T, SortOrder>;
}

/**
 * Batch операции для улучшения производительности
 */
export async function batchQuery<T, R>(
  items: T[],
  batchSize: number,
  queryFn: (batch: T[]) => Promise<R[]>
): Promise<R[]> {
  const results: R[] = [];

  for (let i = 0; i < items.length; i += batchSize) {
    const batch = items.slice(i, i + batchSize);
    const batchResults = await queryFn(batch);
    results.push(...batchResults);
  }

  return results;
}

/**
 * Кэширование результатов запросов на уровне приложения
 */
const queryCache = new Map<string, { data: unknown; timestamp: number }>();
const CACHE_TTL = 5 * 60 * 1000; // 5 минут

export async function cachedQuery<T>(
  cacheKey: string,
  queryFn: () => Promise<T>,
  ttl: number = CACHE_TTL
): Promise<T> {
  const now = Date.now();
  const cached = queryCache.get(cacheKey);

  if (cached && now - cached.timestamp < ttl) {
    return cached.data as T;
  }

  const data = await queryFn();
  queryCache.set(cacheKey, { data, timestamp: now });

  return data;
}

/**
 * Очистка кэша
 */
export function clearQueryCache(pattern?: string) {
  if (!pattern) {
    queryCache.clear();
    return;
  }

  for (const key of queryCache.keys()) {
    if (key.includes(pattern)) {
      queryCache.delete(key);
    }
  }
}

