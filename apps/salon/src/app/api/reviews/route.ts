// @ts-nocheck - отключаем проверку типов для этого файла
import { createApiRoute, ApiHandler } from "@/lib/api-route";
import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { auth } from "@/lib/auth";

// Получить все отзывы для отображения на главной странице (с данными о сотрудниках)
export async function GET(request: NextRequest) {
  try {
    const searchParams = request.nextUrl.searchParams;
    
    // Параметры запроса с значениями по умолчанию
    const limit = parseInt(searchParams.get("limit") || "10");
    const page = parseInt(searchParams.get("page") || "1");
    const rating = searchParams.get("rating");
    const sort = searchParams.get("sort") || "date-desc";
    
    // Вычисляем смещение для пагинации
    const skip = (page - 1) * limit;
    
    // Получаем сессию, чтобы проверить роль пользователя
    const session = await auth();
    const isAdmin = session?.user?.role === "ADMIN" || session?.user?.role === "MANAGER";

    // Формируем условия для фильтрации
    const where: any = {};
    
    // Фильтр по рейтингу
    if (rating && rating !== "all") {
      where.rating = parseInt(rating);
    }
    
    // Для обычных пользователей показываем только одобренные отзывы
    // Используем !isAdmin вместо простого условия, чтобы гарантировать, что неаутентифицированные пользователи
    // и пользователи, не являющиеся админами, видят только одобренные отзывы
    if (!isAdmin) {
      where.status = "APPROVED";
    }
    
    // Настройка сортировки
    let orderBy: any = {};
    
    switch (sort) {
      case "date-asc":
        orderBy = { createdAt: "asc" };
        break;
      case "rating-desc":
        orderBy = { rating: "desc" };
        break;
      case "rating-asc":
        orderBy = { rating: "asc" };
        break;
      case "date-desc":
      default:
        orderBy = { createdAt: "desc" };
        break;
    }
    
    // Получаем отзывы с учетом пагинации, фильтров и сортировки
    const reviews = await prisma.employeeReview.findMany({
      where,
      orderBy,
      skip,
      take: limit,
      include: {
        employee: {
          select: {
            id: true,
            name: true,
            position: true,
            employeeSalons: {
              select: {
                salon: {
                  select: {
                    id: true,
                    name: true
                  }
                }
              },
              take: 1 // Берём только один салон для сотрудника
            }
          }
        }
      }
    });
    
    // Получаем общее количество отзывов для статистики
    const totalReviews = await prisma.employeeReview.count({
      where: {
        ...where,
        status: "APPROVED" // Считаем только одобренные отзывы для отображения на публичной странице
      }
    });
    
    // Вычисляем средний рейтинг (только для одобренных отзывов)
    const ratingStats = await prisma.employeeReview.aggregate({
      _avg: {
        rating: true
      },
      where: {
        ...where,
        status: "APPROVED" // Для статистики учитываем только одобренные отзывы
      }
    });
    
    const averageRating = ratingStats._avg.rating || 5.0;
    
    // Возвращаем результат
    return NextResponse.json({
      reviews,
      stats: {
        totalReviews,
        averageRating
      },
      pagination: {
        page,
        limit,
        totalPages: Math.ceil(totalReviews / limit),
        hasMore: skip + reviews.length < totalReviews
      }
    });
  } catch (error) {
    console.error("Error fetching reviews:", error);
    return NextResponse.json(
      { error: "Failed to fetch reviews" },
      { status: 500 }
    );
  }
} 