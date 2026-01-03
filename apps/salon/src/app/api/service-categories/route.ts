// @ts-nocheck - отключаем проверку типов для этого файла
import { createApiRoute, ApiHandler } from "@/lib/api-route";
import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { z } from "zod";
import { CacheProvider } from "@/lib/cache-provider";
import { serverCache } from "@/lib/server-cache";

// Схема валидации данных для категории
const categorySchema = z.object({
  name: z.string().min(1, { message: "Название категории обязательно" }),
  description: z.string().optional().nullable(),
  iconName: z.string().optional().nullable()
});

// Ключи и настройки кэша
const CACHE_KEY = "service_categories";
const CACHE_TTL = 60 * 60; // 1 час (категории меняются редко)

// Добавляем заголовок для кэширования на фронтенде
export const revalidate = 3600; // 1 час

// GET /api/service-categories - получение всех категорий
export async function GET(request: Request) {
  try {
    // Проверяем, нужно ли принудительно обновить кэш
    const url = new URL(request.url);
    const forceRefresh = url.searchParams.get('refresh') === 'true';
    
    if (forceRefresh) {
      console.log('[SERVICE_CATEGORIES] Force refreshing cache');
      serverCache.invalidate(CACHE_KEY);
      CacheProvider.invalidate?.categories?.();
    }

    // Используем serverCache для более эффективного кэширования
    const categories = await serverCache.get(
      CACHE_KEY,
      async () => {
        console.log("[CATEGORIES_GET] Cache miss, fetching from database");
        
        try {
          // Получаем категории
          const categoriesData = await prisma.serviceCategory.findMany({
            orderBy: { name: "asc" }
          });
          
          // Получаем количество услуг для каждой категории
          const servicesCountByCategory = await prisma.service.groupBy({
            by: ['categoryId'],
            _count: {
              id: true
            },
            where: {
              categoryId: {
                not: null
              }
            }
          });
          
          // Создаем объект для быстрого поиска количества услуг по ID категории
          const countMap = {};
          servicesCountByCategory.forEach(item => {
            if (item.categoryId) {
              countMap[item.categoryId] = item._count.id;
            }
          });
          
          // Обогащаем категории информацией о количестве услуг
          return categoriesData.map(category => ({
            ...category,
            _count: {
              services: countMap[category.id] || 0
            }
          }));
        } catch (err) {
          console.error("[CATEGORIES_GET] Error loading categories:", err);
          
          // Получаем просто категории в случае ошибки
          const categoriesWithoutCount = await prisma.serviceCategory.findMany({
            orderBy: { name: "asc" }
          });
          
          return categoriesWithoutCount.map(category => ({
            ...category,
            _count: { services: 0 }
          }));
        }
      },
      { ttl: forceRefresh ? 1 : CACHE_TTL } // При принудительном обновлении устанавливаем TTL в 1 секунду
    );

    // Преобразуем данные, чтобы добавить _count__services для совместимости с интерфейсом
    const formattedCategories = categories.map(category => ({
      ...category,
      _count__services: category._count?.services || 0
    }));

    console.log("[CATEGORIES_GET] Returning categories:", formattedCategories.length);

    return NextResponse.json(formattedCategories, {
      headers: {
        "Cache-Control": forceRefresh ? "no-cache" : "public, max-age=3600, s-maxage=3600" 
      }
    });
  } catch (error) {
    console.error("[CATEGORIES_GET]", error);
    return new NextResponse("Internal error", { status: 500 });
  }
}

// POST /api/service-categories - создание новой категории
export async function POST(req: Request) {
  try {
    // Проверка авторизации
    const session = await auth();
    if (!session?.user) {
      return new NextResponse("Unauthorized", { status: 401 });
    }

    // Проверка прав администратора
    if (session.user.role !== "ADMIN") {
      return new NextResponse("Forbidden", { status: 403 });
    }

    // Получение и валидация данных
    const body = await req.json();
    const validationResult = categorySchema.safeParse(body);
    
    if (!validationResult.success) {
      return NextResponse.json(validationResult.error.format(), { status: 400 });
    }

    // Проверка уникальности имени категории
    const existingCategory = await prisma.serviceCategory.findUnique({
      where: { name: body.name }
    });

    if (existingCategory) {
      return new NextResponse("Категория с таким названием уже существует", { status: 400 });
    }

    // Создание категории
    const category = await prisma.serviceCategory.create({
      data: {
        name: body.name,
        description: body.description,
        iconName: body.iconName
      }
    });

    // Инвалидация кэша категорий
    CacheProvider.invalidate?.categories?.();
    serverCache.invalidate(CACHE_KEY);

    return NextResponse.json(category);
  } catch (error) {
    console.error("[CATEGORIES_POST]", error);
    return new NextResponse("Internal error", { status: 500 });
  }
}