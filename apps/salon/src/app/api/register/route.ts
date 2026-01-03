// @ts-nocheck - отключаем проверку типов для этого файла
import { NextResponse, NextRequest } from "next/server";
import { rateLimiters } from "@/lib/rate-limiter";
import { prisma } from "@/lib/prisma";
import { hashPassword } from "@/lib/auth-utils";
import { z } from "zod";
import { defaultUserNotificationSettings } from "@/types/notification-settings";
import { Prisma } from "@/generated/client";
import { passwordSchema, validatePasswordAgainstUserData } from "@/lib/security/password-policy";
import { sanitizeUserInput, detectXss, detectSqlInjection } from "@/lib/security/input-sanitizer";

// Схема валидации для регистрации (с улучшенной политикой паролей)
const registerSchema = z.object({
  name: z.string().min(2, "Имя должно содержать не менее 2 символов"),
  email: z.string().email("Введите корректный email"),
  phone: z.string().min(10, "Телефон должен содержать не менее 10 цифр").optional(),
  password: passwordSchema,  // ✨ Используем строгую политику паролей
  telegramId: z.string().optional(),
});

async function handlePost(request: NextRequest) {
  try {
    const body = await request.json();
    
    // Валидация данных
    const validationResult = registerSchema.safeParse(body);
    if (!validationResult.success) {
      return NextResponse.json(
        { error: "Validation error", details: validationResult.error.format() },
        { status: 400 }
      );
    }
    
    let { name, email, phone, password, telegramId } = validationResult.data;
    
    // ✨ САНИТИЗАЦИЯ ПОЛЬЗОВАТЕЛЬСКОГО ВВОДА
    name = sanitizeUserInput(name, 'text') || name;
    email = sanitizeUserInput(email, 'email') || email;
    if (phone) {
      phone = sanitizeUserInput(phone, 'phone') || phone;
    }
    
    // ✨ ПРОВЕРКА НА ПОПЫТКИ АТАК
    if (detectXss(name) || detectSqlInjection(name)) {
      console.warn('XSS/SQL injection attempt detected in name:', name);
      return NextResponse.json(
        { error: "Обнаружены недопустимые символы в имени" },
        { status: 400 }
      );
    }
    
    // ✨ ПРОВЕРКА ПАРОЛЯ НА ИСПОЛЬЗОВАНИЕ ЛИЧНЫХ ДАННЫХ
    const passwordCheck = validatePasswordAgainstUserData(password, { 
      name, 
      email, 
      phone 
    });
    
    if (!passwordCheck.valid) {
      return NextResponse.json(
        { error: passwordCheck.message },
        { status: 400 }
      );
    }
    
    // Проверка на существующего пользователя
    const existingUser = await prisma.user.findFirst({
      where: {
        OR: [
          { email },
          ...(phone ? [{ phone }] : []),
          ...(telegramId ? [{ telegramId }] : []),
        ],
      },
    });
    
    if (existingUser) {
      return NextResponse.json(
        { error: "User with this email, phone or Telegram ID already exists" },
        { status: 409 }
      );
    }
    
    // Хеширование пароля
    const hashedPassword = await hashPassword(password);
    console.log("Password hashed for new user");
    
    // Создание пользователя
    try {
      const user = await prisma.user.create({
        data: {
          name,
          email,
          phone,
          password: hashedPassword, // Используем bcrypt-хешированный пароль
          telegramId,
          role: "CLIENT", // По умолчанию регистрируем клиента
          notification_settings: JSON.parse(JSON.stringify(defaultUserNotificationSettings))
        },
        select: {
          id: true,
          name: true,
          email: true,
          phone: true,
          role: true,
          telegramId: true,
        },
      });
      
      console.log(`User created with ID: ${user.id}`);
      return NextResponse.json({ user }, { status: 201 });
    } catch (error) {
      console.error("Failed to create user:", error);
      return NextResponse.json(
        { error: "Failed to create user" },
        { status: 500 }
      );
    }
  } catch (error) {
    console.error("Registration error:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}

export const POST = rateLimiters.strict(handlePost);
