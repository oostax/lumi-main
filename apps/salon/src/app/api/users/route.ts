// @ts-nocheck - отключаем проверку типов для этого файла
import { createApiRoute, ApiHandler } from "@/lib/api-route";
import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { auth } from "@/lib/auth";

/**
 * Получение списка пользователей
 * GET /api/users
 */
export async function GET(request: NextRequest) {
  try {
    // Получаем текущую сессию пользователя
    const session = await auth();

    // Проверяем, авторизован ли пользователь как администратор
    if (!session?.user || session.user.role !== "ADMIN") {
      return NextResponse.json(
        { error: "Недостаточно прав для выполнения операции" },
        { status: 403 }
      );
    }

    // Получаем параметры запроса
    const { searchParams } = new URL(request.url);
    const searchQuery = searchParams.get("q") || "";
    const limit = Number(searchParams.get("limit")) || 100;

    // Получаем список пользователей с учетом поиска
    const users = await prisma.user.findMany({
      where: {
        OR: [
          { name: { contains: searchQuery, mode: "insensitive" } },
          { email: { contains: searchQuery, mode: "insensitive" } }
        ]
      },
      select: {
        id: true,
        name: true,
        email: true,
        phone: true,
        role: true,
        image: true,
        personalDiscount: true,
        createdAt: true,
        appointments: {
          select: {
            id: true
          }
        }
      },
      orderBy: {
        createdAt: "desc"
      },
      take: limit
    });

    // Преобразуем данные для клиента, подсчитывая количество записей
    const formattedUsers = users.map(user => ({
      id: user.id,
      name: user.name,
      email: user.email,
      phone: user.phone,
      role: user.role,
      image: user.image,
      personalDiscount: user.personalDiscount,
      createdAt: user.createdAt,
      appointments: user.appointments.length
    }));

    return NextResponse.json(formattedUsers);
  } catch (error) {
    console.error("[USERS_GET]", error);
    return NextResponse.json(
      { error: "Внутренняя ошибка сервера" },
      { status: 500 }
    );
  }
} 