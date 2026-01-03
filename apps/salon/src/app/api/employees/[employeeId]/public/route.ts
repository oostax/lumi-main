// @ts-nocheck - отключаем проверку типов для этого файла
import { createApiRoute, ApiHandler } from "@/lib/api-route";
import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function GET(
  req: Request,
  { params }: { params: { employeeId: string } }
) {
  // Declare employeeId at function scope to be available in the catch block
  let employeeId = "unknown";
  
  try {
    employeeId = await Promise.resolve(params).then(p => p.employeeId);
    console.log(`API: Запрос на получение публичной информации о сотруднике ID: ${employeeId}`);
    
    // Получаем данные о сотруднике
    const employee = await prisma.employee.findUnique({
      where: {
        id: employeeId,
      },
      include: {
        employeeSalons: {
          include: {
            salon: {
              select: {
                id: true,
                name: true,
                address: true
              }
            }
          }
        },
        employeeServices: {
          include: {
            service: true // Get the full service to access related data later
          }
        },
        // Включаем отзывы для подсчета их количества, но только одобренные
        reviews: {
          where: {
            status: "APPROVED"
          }
        }
      }
    }) as any;

    // Проверяем, найден ли сотрудник
    if (!employee) {
      console.log(`API: Сотрудник с ID ${employeeId} не найден`);
      return NextResponse.json({ error: "Сотрудник не найден" }, { status: 404 });
    }

    // Получаем услуги сотрудника
    const services = employee.employeeServices?.map((es: unknown) => {
      return (es as { service?: { name?: string } }).service?.name;
    }) || [];
    // Фильтруем null и undefined значения
    const specializations = services.filter(Boolean);
    
    // Получаем количество одобренных отзывов
    const reviewCount = employee.reviews.length;
    
    // Рассчитываем средний рейтинг на основе одобренных отзывов
    let calculatedRating = "5.0";
    if (reviewCount > 0) {
      const averageRating = employee.reviews.reduce((sum: number, review: unknown) => {
        return sum + ((review as { rating?: number }).rating || 0);
      }, 0) / reviewCount;
      calculatedRating = averageRating.toFixed(1);
    }
    
    // Получаем основной салон сотрудника (первый из связанных или помеченный как основной)
    const primarySalon = employee.employeeSalons.find((es: unknown) => {
      return (es as { isPrimary?: boolean }).isPrimary === true;
    }) || (employee.employeeSalons.length > 0 ? employee.employeeSalons[0] : null);
    
    // Собираем уникальные categoryId и их iconName
    const uniqueCategories = new Map<string, string | null>();
    
    // Fetch all service categories separately to get icons
    if (employee.employeeServices && employee.employeeServices.length > 0) {
      const categoryIds = employee.employeeServices
        .map((es: unknown) => {
          return (es as { service?: { categoryId?: string } }).service?.categoryId;
        })
        .filter(Boolean);
      
      if (categoryIds.length > 0) {
        const categories = await prisma.serviceCategory.findMany({
          where: {
            id: {
              in: categoryIds
            }
          },
          select: {
            id: true,
            name: true,
            iconName: true
          }
        });
        
        categories.forEach((category: unknown) => {
          const typedCategory = category as { id: string; iconName: string | null };
          uniqueCategories.set(typedCategory.id, typedCategory.iconName || null);
        });
      }
    }
    
    const categoryIds = Array.from(uniqueCategories.keys());
    const categoryIconNames = Array.from(uniqueCategories.values()).filter(Boolean);
    
    // Форматируем данные сотрудника для публичного API
    const formattedEmployee = {
      id: employee.id,
      name: employee.name,
      position: employee.position || 'Специалист',
      experience: 1, // Default value
      rating: calculatedRating,
      reviewCount: reviewCount,
      specializations: specializations.length > 0 ? specializations : ['Общие услуги'],
      image: employee.image,
      available: true, // Default value
      bio: employee.bio || '',
      salon: primarySalon?.salon ? {
        id: primarySalon.salon.id,
        name: primarySalon.salon.name,
        address: primarySalon.salon.address
      } : null,
      categoryIds: categoryIds,
      categoryIconNames: categoryIconNames
    };

    console.log(`API: Успешно получены данные о сотруднике ${employee.name} (ID: ${employee.id})`);
    return NextResponse.json(formattedEmployee, { status: 200 });
  } catch (error) {
    console.error(`API: Ошибка при получении данных о сотруднике (ID: ${employeeId}):`, error);
    return NextResponse.json({ error: "Ошибка загрузки данных о сотруднике" }, { status: 500 });
  }
} 