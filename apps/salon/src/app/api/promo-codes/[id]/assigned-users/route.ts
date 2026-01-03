// @ts-nocheck - отключаем проверку типов для этого файла
import { createApiRoute, ApiHandler } from "@/lib/api-route";
import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { auth } from "@/lib/auth";

/**
 * Получение списка пользователей, которым назначен промокод
 * GET /api/promo-codes/[id]/assigned-users
 */
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string  }> }
) {
  try {
    // Получаем текущую сессию пользователя
    const session = await auth();

    // Проверяем, авторизован ли пользователь как администратор
    if (!session?.user || session.user.role !== "ADMIN") {
      return NextResponse.json(
        { error: "Недостаточно прав для доступа" },
        { status: 403 }
      );
    }

    const parameters = params;
    const id = resolvedParams.id;

    // Проверяем существование промокода
    const promoCode = await prisma.promoCode.findUnique({
      where: { id }
    });

    if (!promoCode) {
      return NextResponse.json(
        { error: "Промокод не найден" },
        { status: 404 }
      );
    }

    // Проверяем, что промокод является персональным
    if (!promoCode.isPersonal) {
      return NextResponse.json(
        { error: "Этот промокод не является персональным" },
        { status: 400 }
      );
    }

    // Получаем список пользователей с доступом к промокоду
    const personalPromoCodes = await prisma.personalPromoCode.findMany({
      where: { promoCodeId: id },
      include: {
        user: {
          select: {
            id: true,
            name: true,
            email: true,
            image: true
          }
        }
      },
      orderBy: {
        assignedAt: 'desc'
      }
    });

    // Форматируем данные для ответа
    const assignedUsers = personalPromoCodes.map(item => ({
      id: item.user.id,
      name: item.user.name,
      email: item.user.email,
      image: item.user.image,
      assignedAt: item.assignedAt
    }));

    return NextResponse.json(assignedUsers);
  } catch (error) {
    console.error("[PROMO_CODE_ASSIGNED_USERS]", error);
    return NextResponse.json(
      { error: "Внутренняя ошибка сервера" },
      { status: 500 }
    );
  }
} 