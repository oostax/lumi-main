import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { createPasswordResetToken } from "@/lib/password-reset";
import { logger } from '@/lib/production-logger';
import { emailService } from '@/lib/email-service';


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
    
    // Определяем, находимся ли мы в режиме разработки
    const isDevelopment = process.env.NODE_ENV === 'development';
    
    // Отправляем email с ссылкой для сброса пароля
    const emailSent = await emailService.sendPasswordResetEmail(
      user.email,
      resetLink,
      user.name || undefined
    );
    
    if (!emailSent) {
      // Если email не отправлен (SMTP не настроен), логируем ссылку
      logger.warn("Email not sent (SMTP not configured). Password reset link:", { 
        email: user.email,
        resetLink: isDevelopment ? resetLink : '[HIDDEN]'
      });
      
      // В режиме разработки возвращаем ссылку в ответе
      if (isDevelopment) {
        return NextResponse.json({ 
          success: true,
          message: "SMTP не настроен. Ссылка для сброса пароля:",
          resetLink: resetLink 
        });
      }
    } else {
      logger.info("Password reset email sent successfully", { email: user.email });
    }
    
    // Всегда возвращаем успешный ответ для безопасности
    return NextResponse.json({ 
      success: true,
      message: "Если пользователь с таким email существует, на него отправлена ссылка для сброса пароля"
    });
  } catch (error) {
    logger.error("Password reset request error:", error);
    return NextResponse.json(
      { error: "An error occurred while processing your request" },
      { status: 500 }
    );
  }
} 