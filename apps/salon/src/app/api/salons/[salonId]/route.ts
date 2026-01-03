// @ts-nocheck - отключаем проверку типов для этого файла
import { createApiRoute, ApiHandler } from "@/lib/api-route";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/lib/db";
import { auth } from "@/lib/auth";
import { serverCache } from "@/lib/server-cache";
import { CacheProvider } from "@/lib/cache-provider";

// Ключи и настройки кэша
const CACHE_KEY = (id: string) => `salon:${id}`;
const CACHE_TTL = 60 * 15; // 15 минут

// Schema for salon updates
const salonUpdateSchema = z.object({
  name: z.string().min(1, "Name is required"),
  address: z.string().min(1, "Address is required"),
  phone: z.string().min(1, "Phone is required"),
  email: z.string().email("Invalid email format").optional().or(z.literal("")),
  description: z.string().optional().or(z.literal("")),
  image: z.string().optional().nullable(),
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

export async function GET(
  req: Request,
  { params }: { params: { salonId: string } }
) {
  try {
    const parameters = params;
    const salonId = parameters.salonId;

    const session = await auth();

    if (!session?.user) {
      return new NextResponse("Unauthorized", { status: 401 });
    }

    if (!salonId) {
      return new NextResponse("Salon ID is required", { status: 400 });
    }

    // Проверяем параметр refresh для принудительного обновления кэша
    const { searchParams } = new URL(req.url);
    const forceRefresh = searchParams.get('refresh') === 'true';

    // Использовать кэширование с помощью serverCache
    const salon = await serverCache.get(
      CACHE_KEY(salonId),
      async () => {
        console.log(`[SALON_GET] Cache miss for salon ID: ${salonId}`);
        
        // Выполняем запрос к базе данных
        return db.salon.findUnique({
          where: {
            id: salonId,
          },
          include: {
            employeeSalons: {
              include: {
                employee: {
                  select: {
                    id: true,
                    name: true,
                    position: true,
                    image: true,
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
                    description: true,
                    price: true,
                    duration: true,
                    categoryId: true,
                    image: true,
                  }
                }
              }
            }
          }
        });
      },
      { ttl: CACHE_TTL, forceRefresh }
    );

    if (!salon) {
      return new NextResponse("Salon not found", { status: 404 });
    }

    return NextResponse.json(salon, {
      headers: {
        "Cache-Control": "public, max-age=900, s-maxage=900" // 15 минут
      }
    });
  } catch (error) {
    console.error("[SALON_GET]", error);
    return new NextResponse("Internal error", { status: 500 });
  }
}

export async function PATCH(
  req: Request,
  { params }: { params: { salonId: string } }
) {
  try {
    const session = await auth();
    const parameters = params;
    const salonId = parameters.salonId;

    if (!session?.user) {
      return new NextResponse("Unauthorized", { status: 401 });
    }

    if (session.user.role !== "ADMIN") {
      return new NextResponse("Forbidden", { status: 403 });
    }

    if (!salonId) {
      return new NextResponse("Salon ID is required", { status: 400 });
    }

    const salon = await db.salon.findUnique({
      where: {
        id: salonId,
      }
    });

    if (!salon) {
      return new NextResponse("Salon not found", { status: 404 });
    }

    const body = await req.json();
    console.log('Received salon data:', body);
    
    // Check if this is a partial update for openingHours only
    const isOpeningHoursUpdate = 
      body.openingHours && 
      !body.name && 
      !body.address && 
      !body.phone;

    if (isOpeningHoursUpdate) {
      // Handle partial update for openingHours only
      const processedOpeningHours = body.openingHours && typeof body.openingHours === 'object' 
        ? body.openingHours 
        : undefined;

      const updatedSalon = await db.salon.update({
        where: {
          id: salonId,
        },
        data: {
          openingHours: processedOpeningHours,
        }
      });

      // Инвалидируем кэш для обновленного салона
      serverCache.invalidate(CACHE_KEY(salonId));
      CacheProvider.invalidate.salon(salonId);

      return NextResponse.json(updatedSalon);
    } else {
      // Handle full salon update
      const validationResult = salonUpdateSchema.safeParse(body);

      if (!validationResult.success) {
        console.error('Validation error:', validationResult.error.format());
        return NextResponse.json(validationResult.error.format(), { status: 400 });
      }

      const { name, address, phone, email, description, image, features, openingHours } = body;
      
      // Ensure openingHours is an object or undefined
      const processedOpeningHours = openingHours && typeof openingHours === 'object' 
        ? openingHours 
        : undefined;

      // Check if salon name already exists (excluding current salon)
      const existingSalon = await db.salon.findFirst({
        where: {
          name,
          id: {
            not: salonId
          }
        }
      });

      if (existingSalon) {
        return new NextResponse("Salon with this name already exists", { status: 409 });
      }

      const updatedSalon = await db.salon.update({
        where: {
          id: salonId,
        },
        data: {
          name,
          address,
          phone,
          email,
          description,
          image,
          features,
          openingHours: processedOpeningHours,
        }
      });

      // Инвалидируем кэш для обновленного салона и общего списка салонов
      serverCache.invalidate(CACHE_KEY(salonId));
      CacheProvider.invalidate.salon(salonId);
      CacheProvider.invalidate.salons();

      return NextResponse.json(updatedSalon);
    }
  } catch (error) {
    console.error("[SALON_PATCH]", error);
    return new NextResponse("Internal error", { status: 500 });
  }
}

export async function DELETE(
  req: Request,
  { params }: { params: { salonId: string } }
) {
  try {
    const session = await auth();
    const parameters = params;
    const salonId = parameters.salonId;

    if (!session?.user) {
      return new NextResponse("Unauthorized", { status: 401 });
    }

    if (session.user.role !== "ADMIN") {
      return new NextResponse("Forbidden", { status: 403 });
    }

    if (!salonId) {
      return new NextResponse("Salon ID is required", { status: 400 });
    }

    // Check if salon exists
    const salon = await db.salon.findUnique({
      where: {
        id: salonId,
      },
      include: {
        employeeSalons: {
          include: {
            employee: true,
          }
        },
        appointments: {
          where: {
            date: {
              gte: new Date()
            }
          }
        }
      }
    });

    if (!salon) {
      return new NextResponse("Salon not found", { status: 404 });
    }

    // Check if salon has employees
    if (salon.employeeSalons && salon.employeeSalons.length > 0) {
      console.log(`Salon has ${salon.employeeSalons.length} associated employees - deletion prevented`);
      return new NextResponse("Cannot delete salon with associated employees. Please remove employees from this salon first.", { status: 400 });
    }

    // Check if salon has upcoming appointments
    if (salon.appointments.length > 0) {
      return new NextResponse("Cannot delete salon with upcoming appointments", { status: 400 });
    }

    // Delete the salon
    await db.salon.delete({
      where: {
        id: salonId,
      }
    });

    return new NextResponse(null, { status: 204 });
  } catch (error) {
    console.error("[SALON_DELETE]", error);
    return new NextResponse("Internal error", { status: 500 });
  }
} 