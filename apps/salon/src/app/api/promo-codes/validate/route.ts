// @ts-nocheck - отключаем проверку типов для этого файла
import { createApiRoute, ApiHandler } from "@/lib/api-route";
import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

/**
 * Валидация промокода
 * POST /api/promo-codes/validate
 * Body: { code: string, userId: string, serviceId?: string }
 */
export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { code, userId, serviceId } = body;

    if (!code || !userId) {
      return NextResponse.json(
        { isValid: false, message: "Необходимы код и ID пользователя" },
        { status: 400 }
      );
    }

    // Получаем текущую сессию пользователя для доп. проверки
    const session = await auth();
    
    // Проверяем, что пользователь авторизован и имеет соответствующий ID
    if (!session?.user || session.user.id !== userId) {
      return NextResponse.json(
        { isValid: false, message: "Ошибка авторизации" },
        { status: 401 }
      );
    }

    // Ищем промокод в базе данных
    const promoCode = await prisma.promoCode.findUnique({
      where: { code }
    });

    if (!promoCode) {
      return NextResponse.json(
        { isValid: false, message: "Промокод не найден" },
        { status: 200 }
      );
    }

    // Проверяем, активен ли промокод
    if (!promoCode.isActive) {
      return NextResponse.json(
        { isValid: false, message: "Промокод не активен" },
        { status: 200 }
      );
    }

    // Проверяем даты действия промокода
    const now = new Date();
    if (promoCode.startDate > now) {
      return NextResponse.json(
        { isValid: false, message: "Срок действия промокода еще не наступил" },
        { status: 200 }
      );
    }

    if (promoCode.endDate && promoCode.endDate < now) {
      return NextResponse.json(
        { isValid: false, message: "Срок действия промокода истек" },
        { status: 200 }
      );
    }

    // Проверяем, не превышено ли количество использований
    if (promoCode.maxUses !== null && promoCode.usedCount >= promoCode.maxUses) {
      return NextResponse.json(
        { isValid: false, message: "Превышен лимит использований промокода" },
        { status: 200 }
      );
    }

    // Проверка для входящего запроса от поля ввода промокода
    const isFromInputField = body.fromInputField === true;
    
    // Если запрос от поля ввода, то проверяем, что промокод НЕ персональный
    if (isFromInputField && promoCode.isPersonal) {
      return NextResponse.json(
        { isValid: false, message: "Персональные промокоды не могут быть введены вручную" },
        { status: 200 }
      );
    }

    // Проверяем, является ли промокод персональным
    if (promoCode.isPersonal) {
      // Проверяем, назначен ли промокод конкретно этому пользователю
      const personalPromoCode = await prisma.personalPromoCode.findUnique({
        where: {
          userId_promoCodeId: {
            userId,
            promoCodeId: promoCode.id
          }
        }
      });

      if (!personalPromoCode) {
        return NextResponse.json(
          { isValid: false, message: "Этот промокод вам не доступен" },
          { status: 200 }
        );
      }
    }

    // Проверяем, использовал ли пользователь этот промокод ранее
    const existingUsage = await prisma.usedPromoCode.findUnique({
      where: {
        userId_promoCodeId: {
          userId,
          promoCodeId: promoCode.id
        }
      }
    });

    if (existingUsage) {
      return NextResponse.json(
        { isValid: false, message: "Вы уже использовали этот промокод" },
        { status: 200 }
      );
    }

    // Промокод валиден, возвращаем информацию о нем
    return NextResponse.json({
      isValid: true,
      code: promoCode.code,
      discountType: promoCode.discountType,
      discountValue: promoCode.discountValue,
    });

  } catch (error) {
    console.error("[PROMO_CODE_VALIDATE]", error);
    return NextResponse.json(
      { error: "Внутренняя ошибка сервера" },
      { status: 500 }
    );
  }
} 