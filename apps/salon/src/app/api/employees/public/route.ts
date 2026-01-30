import { NextRequest, NextResponse } from "next/server";
import { CacheProvider } from "@/lib/cache-provider";
import { logger } from '@/lib/production-logger';
import { getPrismaForTenant } from "@/lib/db";
import { serverCache } from "@/lib/server-cache";


export async function GET(request: NextRequest) {
  try {
    // Получаем tenant из headers или query parameter
    const tenantSlugFromHeader = request.headers.get('x-tenant-slug');
    const tenantSlugFromQuery = request.nextUrl.searchParams.get('tenant');
    const tenantSlug = tenantSlugFromQuery || tenantSlugFromHeader;

    logger.info(`API: Запрос на получение публичной информации о сотрудниках (tenant: ${tenantSlug || 'default'})`);
    
    // Получаем Prisma клиент для tenant
    const tenantPrisma = getPrismaForTenant(tenantSlug);

    // Используем tenant-specific cache key
    const cacheKey = tenantSlug ? `employees_public_${tenantSlug}` : 'employees_public';

    // Получаем данные с кэшированием
    const employees = await serverCache.get(cacheKey, async () => {
      return await tenantPrisma.employee.findMany({
        where: { isActive: true },
        include: {
          user: {
            select: {
              name: true,
              email: true,
              phone: true,
            }
          },
          employeeServices: {
            include: {
              service: {
                select: {
                  name: true,
                }
              }
            }
          },
          employeeSalons: {
            include: {
              salon: {
                select: {
                  id: true,
                  name: true,
                  address: true,
                }
              }
            }
          }
        }
      });
    }, { ttl: 60 * 5 }); // Кэшируем на 5 минут
    
    logger.info(`API: Найдено сотрудников: ${employees?.length || 0}`);

    // Проверяем, есть ли результаты
    if (!employees || employees.length === 0) {
      logger.info("API: Сотрудники не найдены");
      // Возвращаем пустой массив, если нет сотрудников
      return NextResponse.json([], { status: 200 });
    }

    // Преобразуем данные в нужный формат для публичного API
    const formattedEmployees = employees.map(emp => {
      try {
        // Получаем услуги сотрудника
        const services = emp.employeeServices?.map(es => es.service?.name) || [];
        // Фильтруем null и undefined значения
        const specializations = services.filter(Boolean);
        
        // Получаем первый салон из списка
        const primarySalon = emp.employeeSalons?.[0]?.salon;
        
        return {
          id: emp.id,
          name: emp.user?.name || 'Специалист',
          position: emp.specialization || 'Специалист',
          experience: emp.experience || 1,
          rating: typeof emp.rating === 'number' ? emp.rating.toFixed(1) : "5.0",
          reviewCount: emp.reviewsCount || 0,
          specializations: specializations.length > 0 ? specializations : ['Общие услуги'],
          image: emp.photoUrl,
          available: emp.isActive,
          bio: emp.bio || '',
          salon: primarySalon ? {
            id: primarySalon.id,
            name: primarySalon.name,
            address: primarySalon.address
          } : null
        };
      } catch (empError) {
        logger.error(`API: Ошибка при обработке сотрудника ${emp.id}:`, empError);
        // Возвращаем минимальные данные в случае ошибки обработки
        return {
          id: emp.id,
          name: emp.name || 'Неизвестный специалист',
          position: emp.position || 'Специалист',
          experience: 1,
          rating: "5.0",
          reviewCount: 0,
          specializations: ['Общие услуги'],
          image: null,
          available: true,
          bio: '',
          salon: null
        };
      }
    });

    logger.info(`API: Успешно форматированы данные о ${formattedEmployees.length} сотрудниках`);
    return NextResponse.json(formattedEmployees, { status: 200 });
  } catch (error) {
    logger.error('API: Критическая ошибка при получении списка сотрудников:', error);
    
    // Детальная диагностическая информация
    if (error instanceof Error) {
      logger.error('API: Стек ошибки:', error.stack);
      logger.error('API: Сообщение ошибки:', error.message);
    }
    
    // В случае ошибки возвращаем пустой массив и статус 500
    return NextResponse.json({ error: "Ошибка загрузки данных о сотрудниках" }, { status: 500 });
  }
} 