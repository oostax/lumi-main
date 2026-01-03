// @ts-nocheck - отключаем проверку типов для этого файла
import { createApiRoute, ApiHandler } from "@/lib/api-route";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { hashPassword } from "@/lib/auth-utils";
import { validatePasswordResetToken, removePasswordResetToken } from "@/lib/password-reset";

// Схема валидации
const resetSchema = z.object({
  token: z.string().min(1, "Токен обязателен"),
  password: z.string().min(6, "Пароль должен содержать не менее 6 символов"),
});

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    
    // Валидация данных
    const validationResult = resetSchema.safeParse(body);
    if (!validationResult.success) {
      return NextResponse.json(
        { error: "Validation error", details: validationResult.error.format() },
        { status: 400 }
      );
    }
    
    const { token, password } = validationResult.data;
    
    // Проверяем токен с помощью нашей функции
    const resetToken = validatePasswordResetToken(token);
    
    // Проверяем, найден ли токен
    if (!resetToken) {
      return NextResponse.json(
        { error: "Invalid or expired token" },
        { status: 404 }
      );
    }
    
    // Хешируем новый пароль
    const hashedPassword = await hashPassword(password);
    
    // Обновляем пароль пользователя
    await prisma.user.update({
      where: { id: resetToken.userId },
      data: { password: hashedPassword },
    });
    
    // Удаляем использованный токен
    removePasswordResetToken(token);
    
    return NextResponse.json({ 
      success: true,
      message: "Password has been reset successfully" 
    });
  } catch (error) {
    console.error("Password reset error:", error);
    return NextResponse.json(
      { error: "An error occurred while resetting the password" },
      { status: 500 }
    );
  }
} 