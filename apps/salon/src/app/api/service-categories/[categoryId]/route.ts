// @ts-nocheck - отключаем проверку типов для этого файла
import { createApiRoute, ApiHandler } from "@/lib/api-route";
import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { auth } from "@/lib/auth";
import { z } from "zod";
import { serverCache } from "@/lib/server-cache";

// Ключи и настройки кэша
const CACHE_KEY = (id: string) => `service_category:${id}`;
const CACHE_TTL = 60 * 60; // 1 час (категории меняются редко)

// Validation schema for updating categories
const categoryUpdateSchema = z.object({
  name: z.string().min(2, "Name must contain at least 2 characters"),
  description: z.string().optional(),
  iconName: z.string().optional(),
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

// Get a single service category
export async function GET(
  req: Request,
  { params }: { params: { categoryId: string } }
) {
  try {
    const session = await auth();

    if (!session?.user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const paramsObj = await Promise.resolve(params);
    const categoryId = paramsObj?.categoryId;
    
    if (!categoryId) {
      return NextResponse.json({ error: "Category ID is required" }, { status: 400 });
    }

    // Используем кэш для получения категории с услугами
    const categoryWithServices = await serverCache.get(
      CACHE_KEY(categoryId),
      async () => {
        console.log(`[CATEGORY_GET] Cache miss for category ID: ${categoryId}`);
        
        // Fetch category with service count
        const categoryResults = await prisma.$queryRaw`
          SELECT 
            sc.id, 
            sc.name, 
            sc.description, 
            sc."iconName",
            sc."createdAt", 
            sc."updatedAt", 
            COUNT(s.id) AS "_count__services"
          FROM "ServiceCategory" sc
          LEFT JOIN "Service" s ON sc.id = s."categoryId"
          WHERE sc.id = ${categoryId}
          GROUP BY sc.id
        `;

        const categoryRaw = Array.isArray(categoryResults) && categoryResults.length > 0 
          ? categoryResults[0] 
          : null;

        if (!categoryRaw) {
          return null;
        }

        // Преобразуем BigInt в Number
        const category = parseBigInt(categoryRaw);

        // Get services for this category
        const servicesRaw = await prisma.$queryRaw`
          SELECT * FROM "Service" WHERE "categoryId" = ${categoryId}
        `;

        // Преобразуем BigInt в Number
        const services = parseBigInt(servicesRaw);

        // Add services to the category object
        return {
          ...category,
          services: services
        };
      },
      { ttl: CACHE_TTL }
    );

    if (!categoryWithServices) {
      return NextResponse.json({ error: "Category not found" }, { status: 404 });
    }

    return NextResponse.json(categoryWithServices, {
      headers: {
        "Cache-Control": "public, max-age=3600, s-maxage=3600" // 1 час
      }
    });
  } catch (error) {
    console.error("Error fetching category:", error);
    return NextResponse.json({ error: "Failed to fetch category" }, { status: 500 });
  }
}

// Update a service category
export async function PATCH(
  req: Request,
  { params }: { params: { categoryId: string } }
) {
  try {
    const session = await auth();

    if (!session?.user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    if (session?.user?.role !== "ADMIN") {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const paramsObj = await Promise.resolve(params);
    const categoryId = paramsObj?.categoryId;
    
    if (!categoryId) {
      return NextResponse.json({ error: "Category ID is required" }, { status: 400 });
    }

    // Check if category exists
    const categoryResults = await prisma.$queryRaw`
      SELECT 
        id, 
        name, 
        description,
        "iconName",
        "createdAt", 
        "updatedAt" 
      FROM "ServiceCategory" 
      WHERE id = ${categoryId}
    `;

    const categoryRaw = Array.isArray(categoryResults) && categoryResults.length > 0 
      ? categoryResults[0] 
      : null;

    const category = parseBigInt(categoryRaw);

    if (!category) {
      return NextResponse.json({ error: "Category not found" }, { status: 404 });
    }

    const body = await req.json();
    const validationResult = categoryUpdateSchema.safeParse(body);

    if (!validationResult.success) {
      return NextResponse.json(
        { error: "Validation error", details: validationResult.error.format() }, 
        { status: 400 }
      );
    }

    // Check if category name already exists (excluding current category)
    const existingCategoryResults = await prisma.$queryRaw`
      SELECT * FROM "ServiceCategory" 
      WHERE name = ${body.name} AND id != ${categoryId}
    `;

    const existingCategory = Array.isArray(existingCategoryResults) && existingCategoryResults.length > 0;

    if (existingCategory) {
      return NextResponse.json(
        { error: "Category with this name already exists" }, 
        { status: 409 }
      );
    }

    // Update the category
    await prisma.$executeRaw`
      UPDATE "ServiceCategory" 
      SET name = ${body.name}, 
          description = ${body.description || null}, 
          "iconName" = ${body.iconName || category.iconName || "scissors"}, 
          "updatedAt" = NOW()
      WHERE id = ${categoryId}
    `;

    // Get the updated category
    const updatedCategoryResults = await prisma.$queryRaw`
      SELECT 
        id, 
        name, 
        description,
        "iconName",
        "createdAt", 
        "updatedAt" 
      FROM "ServiceCategory" 
      WHERE id = ${categoryId}
    `;

    const updatedCategoryRaw = Array.isArray(updatedCategoryResults) && updatedCategoryResults.length > 0 
      ? updatedCategoryResults[0] 
      : null;

    const updatedCategory = parseBigInt(updatedCategoryRaw);

    // Инвалидируем кэш для текущей категории и общий кэш категорий
    serverCache.invalidate(CACHE_KEY(categoryId));
    serverCache.invalidate("service_categories");

    return NextResponse.json(updatedCategory);
  } catch (error) {
    console.error("Error updating category:", error);
    return NextResponse.json({ error: "Failed to update category" }, { status: 500 });
  }
}

// Delete a service category
export async function DELETE(
  req: Request,
  { params }: { params: { categoryId: string } }
) {
  try {
    const session = await auth();

    if (!session?.user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    if (session?.user?.role !== "ADMIN") {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const paramsObj = await Promise.resolve(params);
    const categoryId = paramsObj?.categoryId;
    
    if (!categoryId) {
      return NextResponse.json({ error: "Category ID is required" }, { status: 400 });
    }

    // Check if category exists
    const categoryResults = await prisma.$queryRaw`
      SELECT * FROM "ServiceCategory" WHERE id = ${categoryId}
    `;

    const categoryRaw = Array.isArray(categoryResults) && categoryResults.length > 0 
      ? categoryResults[0] 
      : null;
    
    const category = parseBigInt(categoryRaw);

    if (!category) {
      return NextResponse.json({ error: "Category not found" }, { status: 404 });
    }

    // Update services to set category to null
    await prisma.$executeRaw`
      UPDATE "Service" 
      SET "categoryId" = NULL
      WHERE "categoryId" = ${categoryId}
    `;

    // Delete the category
    await prisma.$executeRaw`
      DELETE FROM "ServiceCategory" WHERE id = ${categoryId}
    `;

    // Инвалидируем кэш для текущей категории и общий кэш категорий
    serverCache.invalidate(CACHE_KEY(categoryId));
    serverCache.invalidate("service_categories");
    // Инвалидируем все кэши категорий
    serverCache.invalidate(/^service_category:/);

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Error deleting category:", error);
    return NextResponse.json({ error: "Failed to delete category" }, { status: 500 });
  }
} 