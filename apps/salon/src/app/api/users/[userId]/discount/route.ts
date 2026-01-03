// @ts-nocheck - отключаем проверку типов для этого файла
import { createApiRoute, ApiHandler } from "@/lib/api-route";
import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

/**
 * Обновление персональной скидки пользователя
 * PATCH /api/users/[userId]/discount
 */
export async function PATCH(
  request: NextRequest,
  { params }: { params: { userId: string } }
) {
  try {
    // Получаем текущую сессию пользователя
    const session = await auth();
    
    // Проверяем авторизацию (только админ может менять скидку)
    if (!session?.user || session.user.role !== "ADMIN") {
      return NextResponse.json(
        { error: "Недостаточно прав для выполнения операции" },
        { status: 403 }
      );
    }
    
    // Получаем ID пользователя из параметров URL
    const parameters = params;
    const userId = parameters.userId;
    
    // Получаем данные запроса
    const body = await request.json();
    const { discount } = body;
    
    // Проверяем корректность скидки
    if (typeof discount !== "number" || discount < 0 || discount > 100) {
      return NextResponse.json(
        { error: "Некорректное значение скидки. Допустимый диапазон от 0 до 100." },
        { status: 400 }
      );
    }
    
    // Обновляем скидку в базе данных
    const updatedUser = await prisma.user.update({
      where: { id: userId },
      data: { personalDiscount: discount },
      select: {
        id: true,
        name: true,
        email: true,
        personalDiscount: true,
      },
    });
    
    // Возвращаем обновленные данные
    return NextResponse.json({
      success: true,
      user: updatedUser,
    });
    
  } catch (error) {
    console.error("[USER_DISCOUNT_UPDATE]", error);
    return NextResponse.json(
      { error: "Внутренняя ошибка сервера" },
      { status: 500 }
    );
  }
}

export async function GET(
  request: Request,
  { params }: { params: { userId: string  } }
) {
  try {
    const session = await auth();
    
    if (!session?.user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    
    const parameters = await params;
    const userId = parameters.userId;
    
    // Получаем данные пользователя
    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: {
        id: true,
        name: true,
        email: true,
        personalDiscount: true,
      },
    });
    
    if (!user) {
      return NextResponse.json({ error: "Пользователь не найден" }, { status: 404 });
    }
    
    return NextResponse.json({
      success: true,
      user: user,
    });
  } catch (error) {
    console.error("[USER_DISCOUNT_GET]", error);
    return NextResponse.json(
      { error: "Внутренняя ошибка сервера" },
      { status: 500 }
    );
  }
}
 