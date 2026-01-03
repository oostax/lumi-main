// @ts-nocheck - отключаем проверку типов для этого файла
import { createApiRoute, ApiHandler } from "@/lib/api-route";
import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { auth } from "@/lib/auth";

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

// Schema for service updates
const serviceUpdateSchema = z.object({
  name: z.string().min(2, "Название должно содержать не менее 2 символов").optional(),
  description: z.string().optional().nullable(),
  duration: z.number().min(5, "Минимальная длительность - 5 минут").optional(),
  price: z.number().min(0, "Цена не может быть отрицательной").optional(),
  categoryId: z.string().optional().nullable(),
  salonId: z.string().min(1, "ID салона обязателен").optional(),
  image: z.string().optional().nullable(),
});

export async function GET(
  req: Request,
  { params }: { params: { serviceId: string } }
) {
  try {
    const session = await auth();

    if (!session?.user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const paramsObj = await Promise.resolve(params);
    const serviceId = paramsObj?.serviceId;
    
    if (!serviceId) {
      return NextResponse.json({ error: "Service ID is required" }, { status: 400 });
    }

    // Загружаем услугу напрямую через SQL запрос - обновлено для мультисалонной системы
    const serviceResults = await prisma.$queryRaw`
      SELECT 
        s.*,
        json_agg(
          json_build_object(
            'salonId', sal.id,
            'salonName', sal.name,
            'salonAddress', sal.address,
            'price', ss.price,
            'duration', ss.duration,
            'isActive', ss."isActive"
          )
        ) as salons
      FROM "Service" s
      JOIN "SalonService" ss ON s.id = ss."serviceId"
      JOIN "Salon" sal ON ss."salonId" = sal.id
      WHERE s.id = ${serviceId}
      GROUP BY s.id
    `;

    const serviceArray = parseBigInt(serviceResults);
    
    if (!Array.isArray(serviceArray) || serviceArray.length === 0) {
      return NextResponse.json({ error: "Service not found" }, { status: 404 });
    }
    
    const serviceRaw = serviceArray[0];
    const salons = serviceRaw.salons || [];
    const primarySalon = salons.length > 0 ? salons[0] : null;
    
    // Преобразуем формат в ожидаемый клиентом
    const service = {
      ...serviceRaw,
      salon: primarySalon ? {
        id: primarySalon.salonId,
        name: primarySalon.salonName,
        address: primarySalon.salonAddress
      } : null,
      availableSalons: salons.map((salon: unknown) => {
        const typedSalon = salon as Record<string, any>;
        return {
          salonId: typedSalon.salonId,
          salonName: typedSalon.salonName,
          salonAddress: typedSalon.salonAddress,
          price: typedSalon.price,
          duration: typedSalon.duration,
          isActive: typedSalon.isActive
        };
      })
    };

    // Загружаем категорию если она есть
    let category = null;
    
    if (serviceRaw.categoryId) {
      const categoryResultsRaw = await prisma.$queryRaw`
        SELECT 
          id, 
          name, 
          description, 
          "createdAt", 
          "updatedAt" 
        FROM "ServiceCategory" WHERE id = ${serviceRaw.categoryId}
      `;
      
      const categoryResults = parseBigInt(categoryResultsRaw);
      
      if (Array.isArray(categoryResults) && categoryResults.length > 0) {
        category = categoryResults[0];
      }
    }

    // Объединяем данные услуги и категории
    const serviceWithCategory = {
      ...service,
      category
    };

    return NextResponse.json(serviceWithCategory);
  } catch (error) {
    console.error("Error fetching service:", error);
    return NextResponse.json({ error: "Failed to fetch service" }, { status: 500 });
  }
}

export async function PATCH(
  req: Request,
  { params }: { params: { serviceId: string } }
) {
  try {
    const session = await auth();

    if (!session?.user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    if (session?.user?.role !== "ADMIN") {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    // In Next.js, params is now a Promise and should be properly awaited
    // This code supports both current and future Next.js versions
    const paramsObj = await Promise.resolve(params);
    const serviceId = paramsObj?.serviceId;
    if (!serviceId) {
      return NextResponse.json({ error: "Service ID is required" }, { status: 400 });
    }

    const service = await prisma.service.findUnique({
      where: {
        id: serviceId,
      }
    });

    if (!service) {
      return NextResponse.json({ error: "Service not found" }, { status: 404 });
    }

    const body = await req.json();
    const validationResult = serviceUpdateSchema.safeParse(body);

    if (!validationResult.success) {
      return NextResponse.json(
        { error: "Validation error", details: validationResult.error.format() }, 
        { status: 400 }
      );
    }

    // Check if service name already exists (excluding current service)
    if (body.name) {
      const existingService = await prisma.service.findFirst({
        where: {
          name: body.name,
          id: {
            not: serviceId
          }
        }
      });

      if (existingService) {
        return NextResponse.json(
          { error: "Service with this name already exists" }, 
          { status: 409 }
        );
      }
    }

    // Check if salon exists
    if (body.salonId) {
      const salon = await prisma.salon.findUnique({
        where: {
          id: body.salonId
        }
      });

      if (!salon) {
        return NextResponse.json(
          { error: "Salon not found" }, 
          { status: 404 }
        );
      }
    }

    // Check if category exists if provided
    if (body.categoryId && body.categoryId !== "none") {
      const categoryResultsRaw = await prisma.$queryRaw`
        SELECT 
          id, 
          name, 
          description, 
          "createdAt", 
          "updatedAt" 
        FROM "ServiceCategory" WHERE id = ${body.categoryId}
      `;
      
      const categoryResults = parseBigInt(categoryResultsRaw);
      const categoryExists = Array.isArray(categoryResults) && categoryResults.length > 0;
      
      if (!categoryExists) {
        return NextResponse.json(
          { error: "Category not found" }, 
          { status: 404 }
        );
      }
    }
    
    // Prepare update data
    const updateData: any = {
      ...(body.name !== undefined && { name: body.name }),
      ...(body.description !== undefined && { description: body.description }),
      ...(body.duration !== undefined && { duration: body.duration }),
      ...(body.price !== undefined && { price: body.price }),
      ...(body.image !== undefined && { image: body.image }),
      ...(body.salonId && { salon: { connect: { id: body.salonId } } }),
    };

    // Handle category connection or disconnection
    if (body.categoryId === null || body.categoryId === "none") {
      // Set category to null
      updateData.categoryId = null;
    } else if (body.categoryId) {
      // Set category
      updateData.categoryId = body.categoryId;
    }

    const updatedService = await prisma.service.update({
      where: {
        id: serviceId,
      },
      data: updateData,
      include: {
        salonServices: {
          include: {
            salon: true
          }
        }
      },
    });
    
    // Fetch category for the updated service
    let category = null;
    const updatedServiceWithAny = updatedService as any;
    
    if (updatedServiceWithAny.categoryId) {
      const categoryResultsRaw = await prisma.$queryRaw`
        SELECT 
          id, 
          name, 
          description, 
          "createdAt", 
          "updatedAt" 
        FROM "ServiceCategory" WHERE id = ${updatedServiceWithAny.categoryId}
      `;
      
      const categoryResults = parseBigInt(categoryResultsRaw);
      
      if (Array.isArray(categoryResults) && categoryResults.length > 0) {
        category = categoryResults[0];
      }
    }

    // Формируем объект с одним основным салоном для обратной совместимости
    // Выбираем первый салон из связанных как основной
    const primarySalonService = updatedService.salonServices && updatedService.salonServices.length > 0 
      ? updatedService.salonServices[0] 
      : null;

    const salon = primarySalonService?.salon || null;

    // Return updated service with category and salon info
    const serviceWithCategory = {
      ...updatedService,
      category,
      salon,
      // Скрываем salonServices из ответа для сохранения совместимости
      salonServices: undefined
    };

    return NextResponse.json(serviceWithCategory);
  } catch (error) {
    console.error("Error updating service:", error);
    return NextResponse.json({ error: "Failed to update service" }, { status: 500 });
  }
}

export async function DELETE(
  req: Request,
  { params }: { params: { serviceId: string } }
) {
  try {
    const session = await auth();

    if (!session?.user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    if (session?.user?.role !== "ADMIN") {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    // In Next.js, params is now a Promise and should be properly awaited
    // This code supports both current and future Next.js versions
    const paramsObj = await Promise.resolve(params);
    const serviceId = paramsObj?.serviceId;
    if (!serviceId) {
      return NextResponse.json({ error: "Service ID is required" }, { status: 400 });
    }

    // Check if service exists
    const service = await prisma.service.findUnique({
      where: {
        id: serviceId,
      },
      include: {
        appointments: {
          where: {
            date: {
              gte: new Date()
            }
          }
        }
      }
    });

    if (!service) {
      return NextResponse.json({ error: "Service not found" }, { status: 404 });
    }

    // Check if service has upcoming appointments
    if (service.appointments.length > 0) {
      return NextResponse.json(
        { error: "Cannot delete service with upcoming appointments" }, 
        { status: 400 }
      );
    }

    // First delete employee service connections
    await prisma.employeeService.deleteMany({
      where: {
        serviceId: serviceId
      }
    });

    // Delete the service
    await prisma.service.delete({
      where: {
        id: serviceId,
      }
    });

    return NextResponse.json({ success: true }, { status: 200 });
  } catch (error) {
    console.error("Error deleting service:", error);
    return NextResponse.json({ error: "Failed to delete service" }, { status: 500 });
  }
} 