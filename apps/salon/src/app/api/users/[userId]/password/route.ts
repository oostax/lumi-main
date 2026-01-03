// @ts-nocheck - отключаем проверку типов для этого файла
import { createApiRoute, ApiHandler } from "@/lib/api-route";
import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import bcrypt from "bcryptjs";

export async function POST(
  request: Request,
  { params }: { params: { userId: string } }
) {
  try {
    // Получаем id пользователя из параметров URL
    const userId = (params).userId;
    
    // Проверяем авторизацию
    const session = await auth();
    
    if (!session?.user) {
      return new NextResponse("Unauthorized", { status: 401 });
    }
    
    // Пользователь может менять только свой пароль (или админ может менять любой)
    if (session.user.id !== userId && session.user.role !== "ADMIN") {
      return new NextResponse("Not allowed", { status: 403 });
    }
    
    // Получаем данные из тела запроса
    const body = await request.json();
    const { currentPassword, newPassword } = body;
    
    // Проверяем наличие обязательных полей
    if (!currentPassword || !newPassword) {
      return new NextResponse("Missing required fields", { status: 400 });
    }
    
    // Получаем пользователя из БД
    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: {
        id: true,
        password: true
      }
    });
    
    if (!user || !user.password) {
      return new NextResponse("User not found or no password set", { status: 404 });
    }
    
    // Проверяем текущий пароль
    const isCurrentPasswordValid = await bcrypt.compare(currentPassword, user.password);
    
    if (!isCurrentPasswordValid) {
      return new NextResponse("Incorrect password", { status: 400 });
    }
    
    // Хешируем новый пароль
    const hashedPassword = await bcrypt.hash(newPassword, 10);
    
    // Обновляем пароль в БД
    await prisma.user.update({
      where: { id: userId },
      data: { 
        password: hashedPassword,
        updatedAt: new Date()
      }
    });
    
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("[CHANGE_PASSWORD]", error);
    return new NextResponse("Internal error", { status: 500 });
  }
} 