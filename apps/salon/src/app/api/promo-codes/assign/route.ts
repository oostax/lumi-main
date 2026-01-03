// @ts-nocheck - отключаем проверку типов для этого файла
import { createApiRoute, ApiHandler } from "@/lib/api-route";
import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { auth } from "@/lib/auth";
import { v4 as uuidv4 } from "uuid";
import { NotificationService } from "@/lib/notification-service";

/**
 * Назначение промокода пользователю
 * POST /api/promo-codes/assign
 * Body: { promoCodeId: string, userId: string }
 */
export async function POST(request: NextRequest) {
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

    const body = await request.json();
    const { promoCodeId, userId } = body;

    if (!promoCodeId || !userId) {
      return NextResponse.json(
        { error: "Необходимо указать promoCodeId и userId" },
        { status: 400 }
      );
    }

    // Проверяем существование промокода
    const promoCode = await prisma.promoCode.findUnique({
      where: { id: promoCodeId }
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
        { error: "Только персональные промокоды могут быть назначены пользователям" },
        { status: 400 }
      );
    }

    // Проверяем существование пользователя
    const user = await prisma.user.findUnique({
      where: { id: userId }
    });

    if (!user) {
      return NextResponse.json(
        { error: "Пользователь не найден" },
        { status: 404 }
      );
    }

    // Проверяем, не назначен ли уже этот промокод пользователю
    const existingAssignment = await prisma.personalPromoCode.findUnique({
      where: {
        userId_promoCodeId: {
          userId,
          promoCodeId
        }
      }
    });

    if (existingAssignment) {
      return NextResponse.json(
        { message: "Промокод уже назначен этому пользователю" },
        { status: 200 }
      );
    }

    // Назначаем промокод пользователю
    const id = uuidv4();
    await prisma.personalPromoCode.create({
      data: {
        id,
        userId,
        promoCodeId
      }
    });

    // Отправляем уведомление пользователю о персональном промокоде
    if (promoCode.isActive && user.telegramId) {
      try {
        // Инициализируем сервис уведомлений
        const notificationService = new NotificationService();
        await notificationService.init();
        
        // Отправляем уведомление о персональном промокоде
        const notifyResult = await notificationService.notifyNewPersonalPromoCode(
          userId,
          {
            code: promoCode.code,
            description: promoCode.description || undefined,
            discountType: promoCode.discountType,
            discountValue: promoCode.discountValue,
            startDate: promoCode.startDate,
            endDate: promoCode.endDate || undefined
          }
        );
        
        console.log(`Personal promo code notification ${notifyResult ? 'sent' : 'failed'} to user ${userId}`);
      } catch (notifyError) {
        console.error(`Failed to send personal promo code notification to user ${userId}:`, notifyError);
        // Не прерываем выполнение, так как промокод уже назначен успешно
      }
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("[PROMO_CODE_ASSIGN]", error);
    return NextResponse.json(
      { error: "Внутренняя ошибка сервера" },
      { status: 500 }
    );
  }
}

/**
 * Отмена назначения промокода пользователю
 * DELETE /api/promo-codes/assign
 * Body: { promoCodeId: string, userId: string }
 */
export async function DELETE(request: NextRequest) {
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

    const { searchParams } = new URL(request.url);
    const promoCodeId = searchParams.get("promoCodeId");
    const userId = searchParams.get("userId");

    if (!promoCodeId || !userId) {
      return NextResponse.json(
        { error: "Необходимо указать promoCodeId и userId" },
        { status: 400 }
      );
    }

    // Удаляем назначение
    await prisma.personalPromoCode.deleteMany({
      where: {
        userId,
        promoCodeId
      }
    });

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("[PROMO_CODE_ASSIGN_DELETE]", error);
    return NextResponse.json(
      { error: "Внутренняя ошибка сервера" },
      { status: 500 }
    );
  }
} 