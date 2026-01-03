// @ts-nocheck - отключаем проверку типов для этого файла
import { createApiRoute, ApiHandler } from "@/lib/api-route";
import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { auth } from "@/lib/auth";

/**
 * Получение информации о промокоде по ID
 * GET /api/promo-codes/[id]
 */
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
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
    const id = parameters.id;

    // Получаем промокод по ID с использованием SQL-запроса
    const promoCode = await prisma.$queryRaw`
      SELECT * FROM "PromoCode" WHERE id = ${id} LIMIT 1
    `;

    if (!promoCode || (promoCode as any[]).length === 0) {
      return NextResponse.json(
        { error: "Промокод не найден" },
        { status: 404 }
      );
    }

    return NextResponse.json((promoCode as any[])[0]);
  } catch (error) {
    console.error("[PROMO_CODE_GET]", error);
    return NextResponse.json(
      { error: "Внутренняя ошибка сервера" },
      { status: 500 }
    );
  }
}

/**
 * Обновление промокода
 * PATCH /api/promo-codes/[id]
 */
export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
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

    const parameters = params;
    const id = parameters.id;
    const body = await request.json();

    // Проверяем, существует ли промокод
    const existingPromoCode = await prisma.$queryRaw`
      SELECT * FROM "PromoCode" WHERE id = ${id} LIMIT 1
    `;

    if (!existingPromoCode || (existingPromoCode as any[]).length === 0) {
      return NextResponse.json(
        { error: "Промокод не найден" },
        { status: 404 }
      );
    }

    const code = body.code?.toUpperCase();
    const startDate = body.startDate ? new Date(body.startDate) : undefined;
    const endDate = body.endDate ? new Date(body.endDate) : null;
    const now = new Date();
    
    // Обновляем промокод SQL-запросом
    await prisma.$executeRaw`
      UPDATE "PromoCode" 
      SET 
        "code" = COALESCE(${code}, "code"),
        "description" = ${body.description},
        "discountType" = COALESCE(${body.discountType}::"DiscountType", "discountType"),
        "discountValue" = COALESCE(${body.discountValue}, "discountValue"),
        "maxUses" = ${body.maxUses},
        "isPersonal" = COALESCE(${body.isPersonal}, "isPersonal"),
        "startDate" = COALESCE(${startDate}, "startDate"),
        "endDate" = ${endDate},
        "isActive" = COALESCE(${body.isActive}, "isActive"),
        "updatedAt" = ${now}
      WHERE id = ${id}
    `;

    // Получаем обновленный промокод
    const updatedPromoCode = await prisma.$queryRaw`
      SELECT * FROM "PromoCode" WHERE id = ${id} LIMIT 1
    `;

    return NextResponse.json((updatedPromoCode as any[])[0]);
  } catch (error) {
    console.error("[PROMO_CODE_PATCH]", error);
    
    // Проверяем, если ошибка связана с уникальностью кода
    if ((error as any).code === "23505") {
      return NextResponse.json(
        { error: "Промокод с таким кодом уже существует" },
        { status: 400 }
      );
    }
    
    return NextResponse.json(
      { error: "Внутренняя ошибка сервера" },
      { status: 500 }
    );
  }
}

/**
 * Удаление промокода
 * DELETE /api/promo-codes/[id]
 */
export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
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

    const parameters = params;
    const id = parameters.id;

    // Проверяем, существует ли промокод
    const existingPromoCode = await prisma.$queryRaw`
      SELECT * FROM "PromoCode" WHERE id = ${id} LIMIT 1
    `;

    if (!existingPromoCode || (existingPromoCode as any[]).length === 0) {
      return NextResponse.json(
        { error: "Промокод не найден" },
        { status: 404 }
      );
    }

    // Удаляем промокод
    await prisma.$executeRaw`
      DELETE FROM "PromoCode" WHERE id = ${id}
    `;

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("[PROMO_CODE_DELETE]", error);
    return NextResponse.json(
      { error: "Внутренняя ошибка сервера" },
      { status: 500 }
    );
  }
} 