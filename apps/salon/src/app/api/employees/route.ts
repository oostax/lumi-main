// @ts-nocheck - отключаем проверку типов для этого файла
import { createApiRoute, ApiHandler } from "@/lib/api-route";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { auth } from "@/lib/auth";
import { PrismaClient } from "@/generated/client";
import { CacheProvider } from '@/lib/cache-provider';
import { serverCache } from "@/lib/server-cache";

// Импортируем модуль логирования
import { apiLogger as logger } from "@/lib/logger";

// Define the Employee interface
interface Employee {
  id: string;
  name: string;
  email: string;
  phone: string;
  position: string;
  bio?: string;
  image?: string | null;
  rating?: number;
  commission?: number;
  employeeSalons?: Array<{
    id: string;
    employeeId: string;
    salonId: string;
    isPrimary?: boolean;
    salon?: {
      id: string;
      name: string;
    }
  }>;
  userId?: string;
}

// Interface for employee salon relationship
interface EmployeeSalon {
  id: string;
  employeeId: string;
  salonId: string;
  isPrimary: boolean;
  salon?: {
    id: string;
    name: string;
  }
}

// Schema for employee creation validation
const employeeCreateSchema = z.object({
  name: z.string().min(1, {
    message: "Name is required",
  }),
  email: z.string().email({
    message: "Valid email is required",
  }),
  phone: z.string().min(5, {
    message: "Phone must be at least 5 characters long",
  }),
  position: z.string().min(1, {
    message: "Position is required",
  }),
  bio: z.string().optional(),
  imageUrl: z.string().optional(),
  salonId: z.string().min(1, {
    message: "Salon ID is required",
  }),
  commission: z.number().min(0).default(0),
  rating: z.number().min(1).max(5).default(5.0),
  userId: z.string().optional(),
});

// Ключи и настройки кэша
const CACHE_KEYS = {
  ALL_EMPLOYEES: "all_employees",
  EMPLOYEE_BY_ID: (id: string) => `employee:${id}`,
  EMPLOYEES_BY_FILTER: (filters: string) => `employees:${filters}`
};
const CACHE_TTL = 60 * 15; // 15 минут

// Добавляем заголовок для кэширования на фронтенде
export const revalidate = 900; // 15 минут

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const salonId = searchParams.get("salonId");
    const serviceId = searchParams.get("serviceId");
    const categoryId = searchParams.get("categoryId");
    const available = searchParams.get("available") === "true";
    const includeAllSalons = searchParams.get("includeAllSalons") === "true";
    
    // Создаем ключ кэша на основе параметров
    const filterKey = JSON.stringify({
      salonId,
      serviceId,
      categoryId,
      available,
      includeAllSalons
    });
    const cacheKey = salonId || serviceId || categoryId || available 
      ? CACHE_KEYS.EMPLOYEES_BY_FILTER(filterKey)
      : CACHE_KEYS.ALL_EMPLOYEES;
    
    // Используем кэш для получения данных
    const employees = await serverCache.get(
      cacheKey,
      async () => {
        // Создаем базовый объект запроса
        const where: any = {};
        
        // Применяем фильтры
        if (salonId) {
          where.employeeSalons = {
            some: { salonId }
          };
        }

        if (serviceId) {
          where.employeeServices = {
            some: { serviceId }
          };
        }

        if (categoryId) {
          where.employeeServices = {
            some: {
              service: { categoryId }
            }
          };
        }

        if (available) {
          where.active = true;
        }
        
        // Выполняем запрос к базе данных
        const data = await prisma.employee.findMany({
          where,
          orderBy: {
            name: "asc"
          },
          include: includeAllSalons ? {
            employeeSalons: {
              include: {
                salon: true
              }
            }
          } : undefined
        });
        
        // Для каждого сотрудника получаем дополнительную информацию
        const result = await Promise.all(data.map(async (employee: unknown) => {
          // Type guard to safely access employee properties
          if (!employee || typeof employee !== 'object') {
            return null;
          }
          
          // Type assertion after basic check
          const employeeObj = employee as {
            id: string;
            employeeSalons?: any[];
            rating?: number;
          };
          
          let employeeSalons = employeeObj.employeeSalons;
          
          // Получаем салоны, если они не были включены в основной запрос
          if (!includeAllSalons) {
            employeeSalons = await prisma.employeeSalon.findMany({
              where: { employeeId: employeeObj.id },
              include: { salon: true }
            });
          }
          
          // Получаем отзывы
          const reviews = await prisma.employeeReview.findMany({
            where: { 
              employeeId: employeeObj.id,
              status: "APPROVED"
            }
          });
          
          // Вычисляем рейтинг
          let rating = employeeObj.rating || 5.0;
          if (reviews.length > 0) {
            const sum = reviews.reduce((acc, review) => acc + review.rating, 0);
            rating = parseFloat((sum / reviews.length).toFixed(1));
          }
          
          // Находим основной салон
          const primarySalon = employeeSalons?.find((es: unknown) => {
            return typeof es === 'object' && es !== null && 'isPrimary' in es && es.isPrimary;
          })?.salon ||
            (employeeSalons && employeeSalons.length > 0 ? employeeSalons[0].salon : null);
          
          // Возвращаем обработанные данные
          return {
            ...employeeObj,
            employeeSalons,
            reviews,
            rating,
            reviewCount: reviews.length,
            primarySalon
          };
        }).filter(Boolean));
        
        return result;
      },
      { ttl: CACHE_TTL }
    );

    return NextResponse.json(employees, {
      headers: {
        "Cache-Control": "public, max-age=900, s-maxage=900" // 15 минут
      }
    });
  } catch (error) {
    console.error("Error fetching employees:", error);
    return NextResponse.json(
      { error: "Failed to fetch employees" },
      { status: 500 }
    );
  }
}

export async function POST(req: Request) {
  try {
    const session = await auth();

    if (!session?.user) {
      return new NextResponse("Unauthorized", { status: 401 });
    }

    if (session.user.role !== "ADMIN") {
      return new NextResponse("Forbidden", { status: 403 });
    }

    const body = await req.json();
    const validationResult = employeeCreateSchema.safeParse(body);

    if (!validationResult.success) {
      return NextResponse.json(validationResult.error.format(), { status: 400 });
    }

    // Используем транзакцию для атомарных операций с базой данных
    const employee = await prisma.$transaction(async (tx) => {
      // Проверяем существование салона в рамках транзакции
      const salon = await tx.salon.findUnique({
        where: {
          id: body.salonId,
        }
      });

      if (!salon) {
        throw new Error("Salon not found");
      }

      // Проверяем, не существует ли уже сотрудник с таким email
      const employeeWithSameEmail = await tx.employee.findFirst({
        where: {
          email: body.email,
        }
      });

      if (employeeWithSameEmail) {
        throw new Error("Employee with this email already exists");
      }

      // Дополнительные данные для создания сотрудника
      const employeeData: any = {
        name: body.name,
        email: body.email,
        phone: body.phone,
        position: body.position,
        bio: body.bio || "",
        image: body.imageUrl || null,
        commission: body.commission || 0,
        rating: body.rating || 5.0,
        employeeSalons: {
          create: {
            salonId: body.salonId,
            isPrimary: true
          }
        }
      };

      // Если указан userId, обрабатываем связь с пользователем
      if (body.userId) {
        // Проверяем существование пользователя
        const user = await tx.user.findUnique({
          where: {
            id: body.userId
          }
        });

        if (!user) {
          throw new Error("User not found");
        }

        // Проверяем, не является ли пользователь уже сотрудником
        const existingEmployee = await tx.employee.findFirst({
          where: {
            userId: body.userId
          }
        });

        if (existingEmployee) {
          throw new Error("This user is already an employee");
        }

        // Добавляем userId в данные сотрудника
        employeeData.userId = user.id;

        // Обновляем роль пользователя на EMPLOYEE, если она была CLIENT
        if (user.role === "CLIENT") {
          await tx.user.update({
            where: { id: user.id },
            data: { role: "EMPLOYEE" }
          });
          
          logger.info(`Updated user ${user.id} role from CLIENT to EMPLOYEE`);
        }
      }

      // Создаем сотрудника
      const createdEmployee = await tx.employee.create({
        data: employeeData,
        include: {
          employeeSalons: {
            include: {
              salon: {
                select: {
                  id: true, 
                  name: true
                }
              }
            }
          },
          user: {
            select: {
              id: true,
              name: true,
              email: true,
              role: true
            }
          }
        }
      });

      logger.info(`Created employee ${createdEmployee.id} for salon ${body.salonId}`);
      
      return createdEmployee;
    }, {
      maxWait: 5000, // максимальное время ожидания транзакции
      timeout: 10000 // максимальное время выполнения транзакции
    });

    // Инвалидируем кэш сотрудников
    CacheProvider.invalidate.employees();
    
    return NextResponse.json(employee);
  } catch (error) {
    // Обрабатываем ошибки, особенно те, которые были выброшены из транзакции
    const errorMessage = error instanceof Error ? error.message : "Internal error";
    
    logger.error("[EMPLOYEE_POST]", { error: errorMessage });
    
    // Возвращаем клиентские ошибки с соответствующим статусом
    if (
      errorMessage === "Salon not found" || 
      errorMessage === "User not found"
    ) {
      return new NextResponse(errorMessage, { status: 404 });
    } else if (
      errorMessage === "Employee with this email already exists" || 
      errorMessage === "This user is already an employee"
    ) {
      return new NextResponse(errorMessage, { status: 409 });
    }
    
    return new NextResponse("Internal server error", { status: 500 });
  }
} 