// @ts-nocheck - отключаем проверку типов для этого файла
import { createApiRoute, ApiHandler } from "@/lib/api-route";
import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { CacheProvider } from "@/lib/cache-provider";
import { serverCache } from "@/lib/server-cache";
import { Prisma } from "@/generated/client";

// Ключ для кэширования публичных услуг
const PUBLIC_SERVICES_CACHE_KEY = "public_services";

// Функция для преобразования BigInt в обычный JSON
function parseBigInt(data: unknown): any {
  if (!data) return data;
  
  if (Array.isArray(data)) {
    return data.map(item => parseBigInt(item));
  }
  
  if (typeof data === 'object' && data !== null) {
    const result: Record<string, any> = {};
    for (const key in data as Record<string, any>) {
      if (typeof (data as Record<string, any>)[key] === 'bigint') {
        result[key] = Number((data as Record<string, any>)[key]);
      } else if (typeof (data as Record<string, any>)[key] === 'object') {
        result[key] = parseBigInt((data as Record<string, any>)[key]);
      } else {
        result[key] = (data as Record<string, any>)[key];
      }
    }
    return result;
  }
  
  return data;
}

// Публичный маршрут для получения услуг без аутентификации
export async function GET(request: Request) {
  console.log("Public services API endpoint called");
  
  try {
    // Проверяем, нужно ли принудительно обновить кэш
    const { searchParams } = new URL(request.url);
    const forceRefresh = searchParams.get('refresh') === 'true';
    
    // Если требуется принудительное обновление, инвалидируем кэш
    if (forceRefresh) {
      console.log('[PUBLIC_SERVICES_GET] Force refreshing cache');
      serverCache.invalidate(PUBLIC_SERVICES_CACHE_KEY);
      CacheProvider.invalidate.services();
    }
    
    // Используем serverCache для кэширования
    const servicesWithCategories = await serverCache.get(
      PUBLIC_SERVICES_CACHE_KEY,
      async () => {
        console.log("Cache miss for public services, fetching from database...");
        
        // Загружаем услуги через обычный Prisma запрос (без проверки аутентификации)
        const services = await prisma.service.findMany({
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
        const categories = await prisma.serviceCategory.findMany({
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
        const formattedServices = result.services.map((service: any) => {
            // Создаем мапу категорий для быстрого поиска
            const categoriesMap: { [key: string]: unknown } = {};
            if (Array.isArray(categories) && categories.length > 0) {
              categories.forEach((cat: any) => {
                if (cat && cat.id) {
                  categoriesMap[cat.id] = cat;
                }
              });
            }
            
            // Логируем для диагностики проблемы с categoryId
            console.log(`Обработка услуги ${service.name}, categoryId: ${service.categoryId}`);
            
            // Добавляем базовую информацию об услуге
            return {
              ...service,
              // Преобразуем employeeServices в массив сотрудников с нужной информацией
              employees: service.employeeServices.map((es: any) => {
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
    console.error('Ошибка при получении публичных услуг:', error);
    return NextResponse.json(
      { error: 'Не удалось загрузить услуги' },
      { status: 500 }
    );
  }
} 