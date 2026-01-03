// @ts-nocheck - отключаем проверку типов для этого файла
import { createApiRoute, ApiHandler } from "@/lib/api-route";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/lib/db";
import { auth } from "@/lib/auth";
import { serverCache } from "@/lib/server-cache";

// Ключи и настройки кэша
const CACHE_KEYS = {
  ALL_SALONS: "all_salons",
};
const CACHE_TTL = 60 * 15; // 15 минут

// Добавляем заголовок для кэширования на фронтенде
export const revalidate = 900; // 15 минут

// Schema for salon creation validation
const salonSchema = z.object({
  name: z.string().min(1, {
    message: "Name is required",
  }),
  address: z.string().min(1, {
    message: "Address is required",
  }),
  phone: z.string().min(1, {
    message: "Phone is required",
  }),
  email: z.string().email("Invalid email format").optional().nullable(),
  description: z.string().optional().nullable(),
  features: z.array(z.string()).optional(),
  openingHours: z.record(
    z.string(),
    z.object({
      isOpen: z.boolean(),
      opening: z.string(),
      closing: z.string()
    })
  ).optional().nullable(),
});

// Получить все салоны
export async function GET(req: NextRequest) {
  try {
    const session = await auth();

    if (!session?.user) {
      return new NextResponse("Unauthorized", { status: 401 });
    }

    const { searchParams } = new URL(req.url);
    const forceRefresh = searchParams.get('refresh') === 'true';
    
    // Используем кэш для получения данных
    const salons = await serverCache.get(
      CACHE_KEYS.ALL_SALONS,
      async () => {
        console.log('[SALONS_GET] Cache miss, fetching from database');
        
        // Выполняем запрос к базе данных
        const salons = await db.salon.findMany({
          orderBy: {
            name: "asc",
          },
          include: {
            employeeSalons: {
              include: { 
                employee: {
                  select: { 
                    id: true,
                    name: true,
                    image: true
                  }
                }
              }
            },
            salonServices: {
              include: { 
                service: {
                  select: {
                    id: true,
                    name: true,
                    price: true
                  }
                }
              }
            },
            _count: {
              select: {
                employeeSalons: true,
                salonServices: true,
              }
            }
          }
        });
        
        // Обрабатываем данные салонов
        return salons.map(salon => ({
          ...salon,
          employeeCount: salon._count.employeeSalons,
          serviceCount: salon._count.salonServices
        }));
      },
      { ttl: CACHE_TTL, forceRefresh }
    );

    return NextResponse.json(salons, {
      headers: {
        "Cache-Control": "public, max-age=900, s-maxage=900" // 15 минут
      }
    });
  } catch (error) {
    console.error("[SALONS_GET]", error);
    return new NextResponse("Internal error", { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const session = await auth();

    if (!session?.user) {
      return new NextResponse("Unauthorized", { status: 401 });
    }

    const userRole = session.user.role;

    if (userRole !== "ADMIN") {
      return new NextResponse("Forbidden", { status: 403 });
    }

    const body = await req.json();
    const validationResult = salonSchema.safeParse(body);

    if (!validationResult.success) {
      return NextResponse.json(validationResult.error.format(), { status: 400 });
    }

    // Check if salon with the same name already exists
    const existingSalon = await db.salon.findFirst({
      where: {
        name: body.name,
      }
    });

    if (existingSalon) {
      return new NextResponse("Salon with this name already exists", { status: 400 });
    }

    const salon = await db.salon.create({
      data: {
        name: body.name,
        address: body.address,
        phone: body.phone,
        email: body.email,
        description: body.description,
        features: body.features,
        openingHours: body.openingHours,
      }
    });
    
    // Инвалидируем кэш всех салонов при создании нового
    serverCache.invalidate(CACHE_KEYS.ALL_SALONS);

    return NextResponse.json(salon);
  } catch (error) {
    console.error("[SALON_POST]", error);
    return new NextResponse("Internal error", { status: 500 });
  }
} 