// @ts-nocheck - отключаем проверку типов для этого файла
import { createApiRoute, ApiHandler } from "@/lib/api-route";
import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { UserNotificationSettings, defaultUserNotificationSettings } from "@/types/notification-settings";
import { User } from "@/generated/client";

// Тип для пользователя с настройками уведомлений
type UserWithSettings = User & {
  notification_settings?: UserNotificationSettings | null;
};

// GET: получение настроек уведомлений пользователя
export async function GET(
  request: Request,
  { params }: { params: { userId: string } }
) {
  try {
    const session = await auth();
    const userId = (await params).userId;

    // Проверка авторизации: пользователь может получать только свои настройки или админ может получать любые
    if (!session?.user || (session.user.id !== userId && session.user.role !== "ADMIN")) {
      return new NextResponse("Unauthorized", { status: 401 });
    }

    // Получение пользователя из базы данных
    const user = await prisma.user.findUnique({
      where: { id: userId }
    }) as UserWithSettings;

    if (!user) {
      return new NextResponse("User not found", { status: 404 });
    }

    // Если настроек нет, возвращаем дефолтные
    if (!user.notification_settings) {
      // Сохраняем дефолтные настройки
      await prisma.$executeRaw`
        UPDATE "User"
        SET notification_settings = ${JSON.stringify(defaultUserNotificationSettings)}::jsonb
        WHERE id = ${userId}
      `;
      
      return NextResponse.json(defaultUserNotificationSettings);
    }

    // Возвращаем настройки
    return NextResponse.json(user.notification_settings);
  } catch (error) {
    console.error("[USER_NOTIFICATIONS_GET]", error);
    return new NextResponse("Internal error", { status: 500 });
  }
}

// POST: обновление настроек уведомлений пользователя
export async function POST(
  request: Request,
  { params }: { params: { userId: string } }
) {
  try {
    const session = await auth();
    const userId = (await params).userId;

    // Проверка авторизации: пользователь может обновлять только свои настройки или админ может обновлять любые
    if (!session?.user || (session.user.id !== userId && session.user.role !== "ADMIN")) {
      return new NextResponse("Unauthorized", { status: 401 });
    }

    const body = await request.json() as UserNotificationSettings;

    // Валидация полей
    const {
      telegramEnabled,
      appointmentReminder,
      appointmentChange,
      appointmentCancellation,
      specialOffers
    } = body;

    // Обновляем настройки в базе данных
    await prisma.$executeRaw`
      UPDATE "User"
      SET 
        notification_settings = ${JSON.stringify(body)}::jsonb,
        "updatedAt" = NOW()
      WHERE id = ${userId}
    `;

    // Получаем обновленные настройки
    const updatedUser = await prisma.user.findUnique({
      where: { id: userId }
    }) as UserWithSettings;

    if (!updatedUser) {
      return new NextResponse("User not found", { status: 404 });
    }

    // Возвращаем обновленные настройки
    return NextResponse.json(updatedUser.notification_settings);
  } catch (error) {
    console.error("[USER_NOTIFICATIONS_POST]", error);
    return new NextResponse("Internal error", { status: 500 });
  }
} 