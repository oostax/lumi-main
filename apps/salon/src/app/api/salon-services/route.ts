// @ts-nocheck - отключаем проверку типов для этого файла
import { createApiRoute, ApiHandler } from "@/lib/api-route";
import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { auth } from "@/lib/auth";
import { z } from "zod";

// Схема для создания/обновления связи салона с услугой
const salonServiceSchema = z.object({
  serviceId: z.string().min(1, "ID услуги обязателен"),
  salonId: z.string().min(1, "ID салона обязателен"),
  price: z.number().min(0, "Цена не может быть отрицательной"),
  duration: z.number().min(5, "Минимальная длительность - 5 минут"),
  isActive: z.boolean().optional().default(true),
});

// Получение связей салон-услуга
export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const serviceId = searchParams.get("serviceId");
    const salonId = searchParams.get("salonId");
    
    // Проверка аутентификации
    const session = await auth();
    if (!session?.user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    
    let filters = {};
    
    if (serviceId) {
      filters = { ...filters, serviceId };
    }
    
    if (salonId) {
      filters = { ...filters, salonId };
    }
    
    const salonServices = await prisma.salonService.findMany({
      where: filters,
      include: {
        service: {
          select: {
            id: true,
            name: true,
            description: true,
            image: true,
            categoryId: true,
          }
        },
        salon: {
          select: {
            id: true,
            name: true,
            address: true
          }
        }
      }
    });
    
    return NextResponse.json(salonServices);
  } catch (error) {
    console.error("Error fetching salon-service relations:", error);
    return NextResponse.json({ error: "Failed to fetch data" }, { status: 500 });
  }
}

// Добавление услуги в салон
export async function POST(request: Request) {
  try {
    // Проверка аутентификации и прав
    const session = await auth();
    if (!session?.user || !["ADMIN", "MANAGER"].includes(session.user.role as string)) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    
    const body = await request.json();
    
    // Валидация данных
    const validationResult = salonServiceSchema.safeParse(body);
    if (!validationResult.success) {
      return NextResponse.json(
        { error: "Validation error", details: validationResult.error.format() },
        { status: 400 }
      );
    }
    
    const { serviceId, salonId, price, duration, isActive } = validationResult.data;
    
    // Проверка существования услуги и салона
    const service = await prisma.service.findUnique({
      where: { id: serviceId }
    });
    
    if (!service) {
      return NextResponse.json({ error: "Service not found" }, { status: 404 });
    }
    
    const salon = await prisma.salon.findUnique({
      where: { id: salonId }
    });
    
    if (!salon) {
      return NextResponse.json({ error: "Salon not found" }, { status: 404 });
    }
    
    // Проверка существования связи
    const existingRelation = await prisma.salonService.findUnique({
      where: {
        serviceId_salonId: {
          serviceId,
          salonId
        }
      }
    });
    
    if (existingRelation) {
      return NextResponse.json(
        { error: "This service is already available in this salon" },
        { status: 409 }
      );
    }
    
    // Создаем связь
    const salonService = await prisma.salonService.create({
      data: {
        serviceId,
        salonId,
        price,
        duration,
        isActive
      },
      include: {
        service: {
          select: {
            id: true,
            name: true,
            description: true
          }
        },
        salon: {
          select: {
            id: true,
            name: true,
            address: true
          }
        }
      }
    });
    
    return NextResponse.json(
      { message: "Service added to salon successfully", data: salonService },
      { status: 201 }
    );
  } catch (error) {
    console.error("Error adding service to salon:", error);
    return NextResponse.json(
      { error: "Failed to add service to salon" },
      { status: 500 }
    );
  }
}

// Удаление связи салон-услуга
export async function DELETE(request: Request) {
  try {
    // Проверка аутентификации и прав
    const session = await auth();
    if (!session?.user || !["ADMIN", "MANAGER"].includes(session.user.role as string)) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    
    const { searchParams } = new URL(request.url);
    const serviceId = searchParams.get("serviceId");
    const salonId = searchParams.get("salonId");
    
    if (!serviceId || !salonId) {
      return NextResponse.json(
        { error: "Both serviceId and salonId are required" },
        { status: 400 }
      );
    }
    
    // Проверка существования связи
    const salonService = await prisma.salonService.findUnique({
      where: {
        serviceId_salonId: {
          serviceId,
          salonId
        }
      }
    });
    
    if (!salonService) {
      return NextResponse.json(
        { error: "Salon-service relation not found" },
        { status: 404 }
      );
    }
    
    // Удаляем связь
    await prisma.salonService.delete({
      where: {
        serviceId_salonId: {
          serviceId,
          salonId
        }
      }
    });
    
    return NextResponse.json(
      { message: "Service removed from salon successfully" }
    );
  } catch (error) {
    console.error("Error removing service from salon:", error);
    return NextResponse.json(
      { error: "Failed to remove service from salon" },
      { status: 500 }
    );
  }
}

// Обновление связи салон-услуга
export async function PATCH(request: Request) {
  try {
    // Проверка аутентификации и прав
    const session = await auth();
    if (!session?.user || !["ADMIN", "MANAGER"].includes(session.user.role as string)) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    
    const body = await request.json();
    
    // Валидация данных
    const validationResult = salonServiceSchema.safeParse(body);
    if (!validationResult.success) {
      return NextResponse.json(
        { error: "Validation error", details: validationResult.error.format() },
        { status: 400 }
      );
    }
    
    const { serviceId, salonId, price, duration, isActive } = validationResult.data;
    
    // Проверка существования связи
    const salonService = await prisma.salonService.findUnique({
      where: {
        serviceId_salonId: {
          serviceId,
          salonId
        }
      }
    });
    
    if (!salonService) {
      return NextResponse.json(
        { error: "Salon-service relation not found" },
        { status: 404 }
      );
    }
    
    // Обновляем связь
    const updatedSalonService = await prisma.salonService.update({
      where: {
        serviceId_salonId: {
          serviceId,
          salonId
        }
      },
      data: {
        price,
        duration,
        isActive
      },
      include: {
        service: {
          select: {
            id: true,
            name: true,
            description: true
          }
        },
        salon: {
          select: {
            id: true,
            name: true,
            address: true
          }
        }
      }
    });
    
    return NextResponse.json({
      message: "Salon-service relation updated successfully",
      data: updatedSalonService
    });
  } catch (error) {
    console.error("Error updating salon-service relation:", error);
    return NextResponse.json(
      { error: "Failed to update salon-service relation" },
      { status: 500 }
    );
  }
} 