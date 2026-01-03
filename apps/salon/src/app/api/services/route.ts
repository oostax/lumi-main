// @ts-nocheck - отключаем проверку типов для этого файла
import { NextRequest } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { auth } from "@/lib/auth";
import { ApiError } from "@/lib/api-error";
import { serverCache } from "@/lib/server-cache";
import { createApiRoute, createGetRoute, createPostRoute } from "@/lib/api-route";

// Ключи и настройки кэша
const CACHE_KEYS = {
  ALL_SERVICES: "all_services",
  SERVICE_BY_CATEGORY: (categoryId: string) => `services:category:${categoryId}`
};

// Уменьшаем TTL кэша для снижения потребления памяти
const CACHE_TTL = 180; // 3 минуты (было 300 - 5 минут)

// Добавляем заголовок для кэширования на фронтенде
export const revalidate = 900; // 15 минут

// Схема для параметров запроса
const getServicesQuerySchema = z.object({
  salonId: z.string().optional(),
  categoryId: z.string().optional(),
  refresh: z.enum(['true', 'false']).optional(),
  limit: z.string().optional(), // Добавляем параметр лимита для пагинации
  offset: z.string().optional() // Добавляем параметр смещения для пагинации
});

// Схема для создания услуги
const serviceCreateSchema = z.object({
  name: z.string().min(1, "Название услуги обязательно"),
  description: z.string().optional(),
  price: z.number().min(0, "Цена не может быть отрицательной"),
  duration: z.number().min(5, "Длительность должна быть не менее 5 минут"),
  image: z.string().optional(),
  salonId: z.string().min(1, "ID салона обязателен"),
  categoryId: z.string().min(1, "ID категории обязателен"),
});

// Схема для обновления услуги
const serviceUpdateSchema = z.object({
  id: z.string().min(1, "ID услуги обязателен"),
  name: z.string().min(1, "Название услуги обязательно").optional(),
  description: z.string().optional(),
  price: z.number().min(0, "Цена не может быть отрицательной").optional(),
  duration: z.number().min(5, "Длительность должна быть не менее 5 минут").optional(),
  image: z.string().optional(),
  salonId: z.string().min(1, "ID салона обязателен").optional(),
  categoryId: z.string().min(1, "ID категории обязателен").optional(),
});

// Вспомогательная функция для преобразования BigInt в Number
function parseBigInt(data: unknown): any {
  if (Array.isArray(data)) {
    return data.map(item => parseBigInt(item));
  } else if (data && typeof data === 'object') {
    const result: Record<string, any> = { ...data as object };
    for (const key in result) {
      if (typeof result[key] === 'bigint') {
        result[key] = Number(result[key]);
      } else if (typeof result[key] === 'object') {
        result[key] = parseBigInt(result[key]);
      }
    }
    return result;
  }
  return data;
}

/**
 * GET обработчик для получения услуг
 */
const getServices = async (req: NextRequest, params: Record<string, any>) => {
  // Получаем параметры запроса
  const { salonId, categoryId, refresh, limit, offset } = params;
  const forceRefresh = refresh === "true";
    
  // Преобразуем параметры пагинации в числа
  const pageLimit = limit ? parseInt(limit, 10) : 50; // По умолчанию 50 записей
  const pageOffset = offset ? parseInt(offset, 10) : 0;
  
  // Формируем ключ кэша
  const cacheKey = `services:${salonId || "all"}:${categoryId || "all"}:${pageLimit}:${pageOffset}`;
    
  // Используем кэш для получения данных
  const servicesData = await serverCache.get(
      cacheKey,
      async () => {
      // Формируем условия запроса
      const where: any = {};
      if (salonId) where.salonId = salonId;
      if (categoryId) where.categoryId = categoryId;
      
      // Получаем услуги с пагинацией
      const services = await prisma.service.findMany({
        where,
              include: {
            employeeServices: {
              include: {
                employee: {
                  select: {
                    id: true,
                    name: true,
                  position: true,
                  image: true
                }
              }
            }
          },
            salonServices: {
            include: {
              salon: {
          select: {
            id: true,
            name: true,
                  address: true,
                  image: true
          }
              }
            }
          }
        },
        orderBy: {
          name: 'asc'
        },
        skip: pageOffset,
        take: pageLimit
        });
        
      // Преобразуем данные для совместимости с фронтендом
      const formattedServices = services.map(service => {
        return {
          ...service,
          employees: service.employeeServices?.map(es => es.employee) || [],
          salons: service.salonServices?.map(ss => ss.salon) || [],
          // Удаляем ненужные поля
          employeeServices: undefined,
          salonServices: undefined
        };
      });
      
      // Получаем общее количество для пагинации
      const totalCount = await prisma.service.count({ where });
          
          return {
        data: formattedServices,
        pagination: {
          total: totalCount,
          limit: pageLimit,
          offset: pageOffset,
          hasMore: pageOffset + services.length < totalCount
        }
      };
      },
    { ttl: CACHE_TTL, forceRefresh, tags: ['services'] }
    );
    
  return {
    success: true,
    ...servicesData,
    timestamp: new Date().toISOString()
  };
};

/**
 * POST обработчик для создания услуги
 */
const createService = async (req: NextRequest) => {
    const session = await auth();

  // Проверяем права доступа
  if (!session?.user || session.user.role !== "ADMIN") {
    throw ApiError.unauthorized("Только администраторы могут создавать услуги");
    }

  // Получаем данные из запроса
  const data = await req.json();
  
  // Валидируем данные
  const validatedData = serviceCreateSchema.parse(data);
  
  // Создаем услугу
  const service = await prisma.service.create({
    data: validatedData,
    include: {
      employeeServices: true,
      salonServices: {
        include: {
          salon: true
        }
      }
    }
  });
  
  // Форматируем данные для ответа
  const formattedService = {
    ...service,
    salons: service.salonServices?.map(ss => ss.salon) || [],
    salonServices: undefined
  };
  
  // Инвалидируем кэш
  serverCache.invalidateByTag('services');
  
  return {
    success: true,
    data: formattedService
  };
};
    
/**
 * PUT обработчик для обновления услуги
 */
const updateService = async (req: NextRequest) => {
  const session = await auth();

  // Проверяем права доступа
  if (!session?.user || session.user.role !== "ADMIN") {
    throw ApiError.unauthorized("Только администраторы могут обновлять услуги");
    }

  // Получаем данные из запроса
  const data = await req.json();
  
  // Валидируем данные
  const validatedData = serviceUpdateSchema.parse(data);
  const { id, ...updateData } = validatedData;
      
  // Обновляем услугу
  const service = await prisma.service.update({
    where: { id },
    data: updateData,
    include: {
      employeeServices: true,
      salonServices: {
        include: {
          salon: true
        }
      }
    }
  });
  
  // Форматируем данные для ответа
  const formattedService = {
    ...service,
    salons: service.salonServices?.map(ss => ss.salon) || [],
    salonServices: undefined
  };
  
  // Инвалидируем кэш
  serverCache.invalidateByTag('services');
  
      return {
    success: true,
    data: formattedService
      };
};
    
/**
 * DELETE обработчик для удаления услуги
 */
const deleteService = async (req: NextRequest) => {
  const session = await auth();
  
  // Проверяем права доступа
  if (!session?.user || session.user.role !== "ADMIN") {
    throw ApiError.unauthorized("Только администраторы могут удалять услуги");
        }
  
  // Получаем ID услуги из URL
  const url = new URL(req.url);
  const id = url.searchParams.get('id');
  
  if (!id) {
    throw ApiError.badRequest("ID услуги не указан");
    }
    
  // Удаляем услугу
  await prisma.service.delete({
    where: { id }
  });
    
  // Инвалидируем кэш
  serverCache.invalidateByTag('services');
    
  return {
    success: true
  };
};

// Создаем обработчики маршрутов
const getRoute = createGetRoute(getServices, { validation: { query: getServicesQuerySchema } });
const postRoute = createPostRoute(createService);

// Экспортируем обработчики
export { getRoute as GET, postRoute as POST };
export const PUT = createApiRoute({ PUT: updateService });
export const DELETE = createApiRoute({ DELETE: deleteService }); 