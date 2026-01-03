// @ts-nocheck - отключаем проверку типов для этого файла
import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { cookies } from "next/headers";
import { signJwtAccessToken } from "@/lib/jwt";
import { auth as getAuth } from "@/lib/auth";
import { verifyPassword } from "@/lib/auth-utils";

// Это НЕ БЕЗОПАСНЫЙ endpoint только для отладки.
// В production полностью отключен, даже при наличии флагов окружения.
export async function POST(request: NextRequest) {
  // Полностью запрещаем использование в production
  if (process.env.NODE_ENV === 'production') {
    return NextResponse.json({ error: "This endpoint is disabled in production" }, { status: 403 });
  }

  // В не-production окружениях требуем явного включения через флаг
  if (process.env.ALLOW_DEBUG_ENDPOINTS !== 'true') {
    return NextResponse.json({ error: "Debug endpoints are not enabled" }, { status: 403 });
  }

  try {
    const body = await request.json();
    const { email, password, adminKey } = body;

    // Дополнительная проверка с adminKey для безопасности
    if (!adminKey || adminKey !== process.env.ADMIN_SECRET_KEY) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    if (!email || !password) {
      return NextResponse.json({ error: "Email and password are required" }, { status: 400 });
    }

    console.log(`Debug login attempt for ${email}`);

    // Попытка найти пользователя
    let user = null;

    try {
      // Сначала пробуем прямой поиск
      user = await prisma.user.findUnique({ where: { email } });
      
      // Если не найдено, выполняем поиск по всем пользователям
      if (!user) {
        const allUsers = await prisma.user.findMany();
        user = allUsers.find(u => u.email && u.email.toLowerCase() === email.toLowerCase());
      }
    } catch (error) {
      console.error("Error finding user:", error);
      return NextResponse.json({ error: "Failed to find user" }, { status: 500 });
    }

    if (!user) {
      console.log(`User not found: ${email}`);
      return NextResponse.json({ error: "User not found" }, { status: 404 });
    }

    // Проверяем пароль с детальным логгированием
    let passwordValid = false;
    
    try {
      passwordValid = await verifyPassword(password, user.password);
      console.log(`Password verification result: ${passwordValid ? "valid" : "invalid"}`);
    } catch (error) {
      console.error("Password verification error:", error);
    }

    // Для отладки можем предоставить доступ даже при неверном пароле
    const accessDespitePassword = body.forceAccess === true && adminKey === process.env.ADMIN_SECRET_KEY;
    
    if (!passwordValid && !accessDespitePassword) {
      return NextResponse.json({ error: "Invalid credentials" }, { status: 401 });
    }

    // Если доступ принудительный, записываем это в логи
    if (accessDespitePassword) {
      console.warn(`FORCING ACCESS for user ${user.id} (${user.email}) without password check`);
    }

    // Возвращаем информацию о пользователе для отладки
    return NextResponse.json({
      success: true,
      user: {
        id: user.id,
        email: user.email,
        name: user.name,
        role: user.role
      },
      message: accessDespitePassword ? "Forced access granted" : "Login successful",
      note: "This is a debug endpoint and should not be used in production"
    });
  } catch (error) {
    console.error("Debug login error:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
} 