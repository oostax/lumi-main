// @ts-nocheck - отключаем проверку типов для этого файла
import { createApiRoute, ApiHandler } from "@/lib/api-route";
import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { auth } from "@/lib/auth";

/**
 * GET /api/reviews/my
 * Получение списка отзывов, оставленных текущим пользователем
 */
export async function GET(req: NextRequest) {
  try {
    // Получаем текущую сессию
    const session = await auth();
    
    // Проверяем авторизацию
    if (!session?.user) {
      return NextResponse.json(
        { error: "Требуется авторизация" },
        { status: 401 }
      );
    }

    // Получаем ID текущего пользователя и email
    const userId = session.user.id;
    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: { email: true }
    });

    if (!user || !user.email) {
      return NextResponse.json([]);
    }

    // Получаем отзывы пользователя из таблицы EmployeeReview по email
    const userReviews = await prisma.employeeReview.findMany({
      where: {
        authorEmail: user.email
      },
      select: {
        id: true,
        rating: true,
        content: true,
        createdAt: true,
        updatedAt: true,
        employeeId: true
      },
      orderBy: {
        createdAt: 'desc'
      }
    });

    // Преобразуем к формату, совместимому с предыдущей версией API
    const formattedReviews = userReviews.map(review => ({
      id: review.id,
      appointmentId: review.employeeId, // Используем employeeId как временный заменитель
      rating: review.rating,
      comment: review.content,
      createdAt: review.createdAt,
      updatedAt: review.updatedAt
    }));

    return NextResponse.json(formattedReviews);
  } catch (error) {
    console.error("Error fetching user reviews:", error);
    return NextResponse.json(
      { error: "Не удалось получить отзывы пользователя" },
      { status: 500 }
    );
  }
} 