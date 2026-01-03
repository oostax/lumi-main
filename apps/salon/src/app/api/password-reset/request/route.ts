// @ts-nocheck - отключаем проверку типов для этого файла
import { createApiRoute, ApiHandler } from "@/lib/api-route";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { createPasswordResetToken } from "@/lib/password-reset";

// Схема валидации
const requestSchema = z.object({
  email: z.string().email("Некорректный email адрес"),
});

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    
    // Валидация данных
    const validationResult = requestSchema.safeParse(body);
    if (!validationResult.success) {
      return NextResponse.json(
        { error: "Validation error", details: validationResult.error.format() },
        { status: 400 }
      );
    }
    
    const { email } = validationResult.data;
    
    // Находим пользователя по email
    const user = await prisma.user.findUnique({
      where: { email },
    });
    
    // Не сообщаем, что пользователь не найден для безопасности
    if (!user) {
      // Возвращаем положительный ответ даже если пользователь не найден
      // чтобы не дать возможность перебирать email адреса
      return NextResponse.json({ success: true });
    }
    
    // Создаем токен для сброса пароля с помощью нашей временной функции
    const token = createPasswordResetToken(user.id, user.email || "");

    // Формируем ссылку для сброса пароля
    const baseUrl = process.env.NEXT_PUBLIC_APP_URL || 
      `${request.headers.get('x-forwarded-proto') || 'http'}://${request.headers.get('host')}`;
    const resetLink = `${baseUrl}/reset-password?token=${token}`;
    
    // TODO: Отправка email с ссылкой
    console.log("Password reset link for user", user.email, ":", resetLink);
    
    // Определяем, находимся ли мы в режиме разработки
    const isDevelopment = process.env.NODE_ENV === 'development';
    
    // В режиме разработки возвращаем ссылку в ответе
    if (isDevelopment) {
      return NextResponse.json({ 
        success: true,
        message: "Ссылка для сброса пароля сгенерирована",
        // В реальном приложении не стоит возвращать ссылку в ответе API
        // для безопасности, но в режиме разработки это удобно для тестирования
        resetLink: resetLink 
      });
    }
    
    // В реальном приложении здесь должен быть код для отправки email
    // Например, используя SendGrid, Nodemailer и т.д.
    
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Password reset request error:", error);
    return NextResponse.json(
      { error: "An error occurred while processing your request" },
      { status: 500 }
    );
  }
} 