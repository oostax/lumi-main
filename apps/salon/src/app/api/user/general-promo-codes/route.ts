// @ts-nocheck - отключаем проверку типов для этого файла
import { createApiRoute, ApiHandler } from "@/lib/api-route";
import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { auth } from "@/lib/auth";

/**
 * Получение общих промокодов для пользователя
 * GET /api/user/general-promo-codes
 */
export async function GET() {
  try {
    // Получаем текущую сессию пользователя
    const session = await auth();

    // Проверяем, авторизован ли пользователь
    if (!session?.user) {
      return NextResponse.json(
        { error: "Необходимо авторизоваться" },
        { status: 401 }
      );
    }

    const userId = session.user.id;

    // Получаем все общие (не персональные) промокоды
    const generalPromoCodes = await prisma.promoCode.findMany({
      where: { 
        isPersonal: false,
        isActive: true
      },
      select: {
        id: true,
        code: true,
        description: true,
        discountType: true,
        discountValue: true,
        startDate: true,
        endDate: true,
        isActive: true,
        usedCount: true,
        maxUses: true
      }
    });

    // Получаем список промокодов, которые пользователь уже использовал
    const usedPromoCodes = await prisma.usedPromoCode.findMany({
      where: {
        userId
      },
      select: {
        promoCodeId: true
      }
    });

    // Создаем множество ID использованных промокодов для быстрого поиска
    const usedPromoCodeIds = new Set(usedPromoCodes.map(record => record.promoCodeId));

    // Фильтруем только активные, не использованные промокоды
    const activePromoCodes = generalPromoCodes
      .filter(promoCode => {
        const now = new Date();
        
        // Проверяем срок действия
        if (new Date(promoCode.startDate) > now) return false;
        if (promoCode.endDate && new Date(promoCode.endDate) < now) return false;
        
        // Проверяем, не превышено ли количество использований
        if (promoCode.maxUses !== null && promoCode.usedCount >= promoCode.maxUses) return false;
        
        // Проверяем, не использовал ли пользователь этот промокод ранее
        if (usedPromoCodeIds.has(promoCode.id)) return false;
        
        return true;
      })
      .map(promoCode => ({
        id: promoCode.id,
        code: promoCode.code,
        description: promoCode.description,
        discountType: promoCode.discountType,
        discountValue: promoCode.discountValue
      }));

    return NextResponse.json(activePromoCodes);
  } catch (error) {
    console.error("[GENERAL_PROMO_CODES]", error);
    return NextResponse.json(
      { error: "Внутренняя ошибка сервера" },
      { status: 500 }
    );
  }
} 