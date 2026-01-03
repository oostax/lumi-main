// @ts-nocheck - отключаем проверку типов для этого файла
import { createApiRoute, ApiHandler } from "@/lib/api-route";
import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { auth } from "@/lib/auth";

export async function GET(req: NextRequest) {
  try {
    // Получаем данные текущего пользователя из сессии
    const session = await auth();
    
    if (!session || !session.user) {
      return NextResponse.json(
        { error: "Не авторизован" },
        { status: 401 }
      );
    }
    
    // Проверяем существование пользователя в базе и получаем его роль
    const user = await prisma.user.findUnique({
      where: {
        id: session.user.id
      },
      select: {
        id: true,
        role: true
      }
    });
    
    if (!user) {
      return NextResponse.json(
        { error: "Пользователь не найден" },
        { status: 404 }
      );
    }
    
    // Возвращаем роль пользователя
    return NextResponse.json({
      role: user.role
    });
    
  } catch (error) {
    console.error("Ошибка при получении роли пользователя:", error);
    return NextResponse.json(
      { error: "Ошибка на сервере при получении роли пользователя" },
      { status: 500 }
    );
  }
} 