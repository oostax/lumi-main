import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { CacheProvider } from "@/lib/cache-provider";
import { serverCache } from "@/lib/server-cache";
import { logger } from '@/lib/production-logger';
import { getPrismaForTenant } from "@/lib/db";


// Ключ для кэширования публичных услуг
const PUBLIC_SERVICES_CACHE_KEY = "public_services";

// Функция для преобразования BigInt в обычный JSON
function parseBigInt(data: unknown): any {
  if (!data) return data;
  
  if (Array.isArray(data)) {
    return data.map(item => parseBigInt(item));
  }
  
  if (typeof data === 'object' && data !== null) {
    const result: Record<string, unknown> = {};
    for (const key in data as Record<string, unknown>) {
      if (typeof (data as Record<string, unknown>)[key] === 'bigint') {
        result[key] = Number((data as Record<string, unknown>)[key]);
      } else if (typeof (data as Record<string, unknown>)[key] === 'object') {
        result[key] = parseBigInt((data as Record<string, unknown>)[key]);
      } else {
        result[key] = (data as Record<string, unknown>)[key];
      }
    }
    return result;
  }
  
  return data;
}

// Публичный маршрут для получения услуг без аутентификации
export async function GET(request: NextRequest) {
  logger.info("Public services API endpoint called");
  
  try {
    // Получаем tenant из headers или query parameter
    const tenantSlugFromHeader = request.headers.get('x-tenant-slug');
    const tenantSlugFromQuery = request.nextUrl.searchParams.get('tenant');
    const tenantSlug = tenantSlugFromQuery || tenantSlugFromHeader;

    logger.info(`[PUBLIC_SERVICES_GET] Request for tenant: ${tenantSlug || 'default'}`);

    // Получаем Prisma клиент для tenant
    const tenantPrisma = getPrismaForTenant(tenantSlug);

    // Проверяем, нужно ли принудительно обновить кэш
    const forceRefresh = request.nextUrl.searchParams.get('refresh') === 'true';
    
    // Используем tenant-specific cache key
    const cacheKey = tenantSlug ? `${PUBLIC_SERVICES_CACHE_KEY}_${tenantSlug}` : PUBLIC_SERVICES_CACHE_KEY;
    
    // Если требуется принудительное обновление, инвалидируем кэш
    if (forceRefresh) {
      logger.info(`[PUBLIC_SERVICES_GET] Force refreshing cache for tenant: ${tenantSlug || 'default'}`);
      serverCache.invalidate(cacheKey);
    }
    
    // Используем serverCache для кэширования
    const servicesWithCategories = await serverCache.get(
      cacheKey,
      async () => {
        logger.info(`Cache miss for public services (tenant: ${tenantSlug || 'default'}), fetching from database...`);
        
        // Загружаем услуги через tenant-specific Prisma запрос (без проверки аутентификации)
        const services = await tenantPrisma.service.findMany({
          orderBy: {
            categoryId: 'asc',
          },
          include: {
            employeeServices: {
              include: {
                employee: {
                  include: {
                    employeeSalons: {
                      include: {
                        salon: true,
                      }
                    }
                  }
                }
              }
            }
          }
        });
        
        // Загружаем категории
        const categories = await tenantPrisma.serviceCategory.findMany({
          orderBy: {
            name: 'asc',
          },
        });
        
        // Готовим результаты для клиента
        const result = {
          services: parseBigInt(services),
          categories: parseBigInt(categories),
        };
        
        // Формируем правильную структуру данных для клиента
        const formattedServices = result.services.map((service: unknown) => {
            // Создаем мапу категорий для быстрого поиска
            const categoriesMap: { [key: string]: unknown } = {};
            if (Array.isArray(categories) && categories.length > 0) {
              categories.forEach((cat: unknown) => {
                if (cat && cat.id) {
                  categoriesMap[cat.id] = cat;
                }
              });
            }
            
            // Логируем для диагностики проблемы с categoryId
            logger.info(`Обработка услуги ${service.name}, categoryId: ${service.categoryId}`);
            
            // Добавляем базовую информацию об услуге
            return {
              ...service,
              // Преобразуем employeeServices в массив сотрудников с нужной информацией
              employees: service.employeeServices.map((es: unknown) => {
                const employee = es.employee;
                // Получаем информацию о салоне
                let salon = null;
                if (employee.employeeSalons && employee.employeeSalons.length > 0) {
                  salon = employee.employeeSalons[0].salon;
                }
                
                // Возвращаем только нужные поля сотрудника
                return {
                  id: employee.id,
                  name: employee.name,
                  position: employee.position,
                  avatar: employee.avatar,
                  // Информация о салоне
                  salon: salon ? {
                    id: salon.id,
                    name: salon.name,
                    address: salon.address,
                  } : null,
                };
              }),
              // Добавляем информацию о категории
              category: service.categoryId ? categoriesMap[service.categoryId] || null : null,
            };
        });
        
        return formattedServices;
      }, 
      { ttl: 60 * 60 } // Кэшируем на 1 час
    );
    
    return NextResponse.json(servicesWithCategories);
  } catch (error) {
    logger.error('Ошибка при получении публичных услуг:', error);
    return NextResponse.json(
      { error: 'Не удалось загрузить услуги' },
      { status: 500 }
    );
  }
} 