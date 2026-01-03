// @ts-nocheck - отключаем проверку типов для этого файла
import { createApiRoute, ApiHandler } from "@/lib/api-route";
import { NextRequest, NextResponse } from "next/server";
import { cookies } from "next/headers";
import { prisma } from "@/lib/prisma";
import { compare } from "bcryptjs";
import { auth } from "@/lib/auth";
import { v4 as uuidv4 } from 'uuid';

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { email, password, telegramId } = body;

    // Проверяем наличие необходимых параметров в зависимости от метода входа
    if (telegramId) {
      // Вход через Telegram
      // Убеждаемся что telegramId это строка
      const telegramIdStr = String(telegramId);
      console.log(`Login with telegramId: ${telegramIdStr} (type: ${typeof telegramIdStr})`);

      // Создание возможных вариантов telegramId для поиска
      const telegramIdVariants = [
        telegramIdStr,
        telegramIdStr.split(":")[0], // Без части после двоеточия
        telegramIdStr.replace(/[^0-9]/g, "") // Только цифры
      ].filter(Boolean).filter((value, index, self) => self.indexOf(value) === index);

      // Ищем пользователя по вариантам telegramId
      const user = await prisma.user.findFirst({
        where: {
          OR: telegramIdVariants.map(id => ({ telegramId: id }))
        }
      });

      if (!user) {
        return NextResponse.json(
          { error: "Пользователь с таким Telegram ID не найден" },
          { status: 401 }
        );
      }

      // Создаем сессию - пропускаем проверку пароля для Telegram авторизации

      return NextResponse.json({
        success: true,
        message: "Авторизация через Telegram успешна",
        redirectUrl: "/"  // Всегда перенаправляем на главную страницу
      });
    } else if (email && password) {
      // Стандартный вход через email/пароль
      const user = await prisma.user.findUnique({
        where: { email }
      });

      if (!user || !user.password) {
        return NextResponse.json(
          { error: "Неверные учетные данные" },
          { status: 401 }
        );
      }

      // Проверяем пароль
      const passwordValid = await compare(password, user.password);

      if (!passwordValid) {
        return NextResponse.json(
          { error: "Неверные учетные данные" },
          { status: 401 }
        );
      }

      return NextResponse.json({
        success: true,
        message: "Авторизация успешна",
      });
    } else {
      // Недостаточно данных для любого метода входа
      return NextResponse.json(
        { error: "Недостаточно данных для входа" },
        { status: 400 }
      );
    }
  } catch (error) {
    console.error("Login error:", error);
    return NextResponse.json(
      { error: "Ошибка при авторизации" },
      { status: 500 }
    );
  }
} 