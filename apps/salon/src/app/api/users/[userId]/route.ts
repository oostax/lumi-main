// @ts-nocheck - отключаем проверку типов для этого файла
import { createApiRoute, ApiHandler } from "@/lib/api-route";
import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { SecureDataHandler } from "@/app/api/utils/secure-data";
import { maskEmail, maskPhone } from "@/lib/masking";

// Список полей, которые содержат чувствительные данные
const sensitiveFields = ['email', 'phone'];

export async function GET(
  request: Request,
  { params }: { params: { userId: string } }
) {
  try {
    const session = await auth();
    const userId = (await params).userId;

    if (!session?.user) {
      return new NextResponse("Unauthorized", { status: 401 });
    }

    // Только админ может просматривать профили других пользователей
    if (session.user.id !== userId && session.user.role !== "ADMIN") {
      return new NextResponse("Not allowed", { status: 403 });
    }

    // Получаем данные пользователя из базы данных
    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: {
        id: true,
        name: true,
        email: true,
        phone: true,
        image: true,
        role: true,
        createdAt: true,
        telegramId: true
      }
    });

    if (!user) {
      return new NextResponse("User not found", { status: 404 });
    }

    // Если пользователь запрашивает не свой профиль и не является админом, 
    // маскируем чувствительные данные
    if (session.user.id !== userId && session.user.role !== "ADMIN") {
      return NextResponse.json(SecureDataHandler.maskSensitiveData(user, {
        email: maskEmail,
        phone: maskPhone
      }));
    }

    return NextResponse.json(user);
  } catch (error) {
    console.error("[USER_GET]", error);
    return new NextResponse("Internal error", { status: 500 });
  }
}

export async function PATCH(
  request: Request,
  { params }: { params: { userId: string } }
) {
  try {
    const session = await auth();
    const userId = (await params).userId;

    if (!session?.user) {
      return new NextResponse("Unauthorized", { status: 401 });
    }

    // For phone verification from Google sign-up, we'll allow this specific update without auth check
    const body = await request.json();
    const { name, email, phone, password, role } = body;
    
    const isPhoneVerification = Object.keys(body).length === 1 && phone && !name && !email && !password && !role;

    // Allow users to update their own info or admin to update anyone's info
    // Or allow phone verification update specifically
    if (!isPhoneVerification && session.user.id !== userId && session.user.role !== "ADMIN") {
      return new NextResponse("Forbidden", { status: 403 });
    }

    // Normalize phone number if provided - remove '+' prefix
    let normalizedPhone = phone;
    if (phone && phone.startsWith('+')) {
      normalizedPhone = phone.slice(1);
    }

    // Prepare update data
    const updateData: any = {};
    if (name !== undefined) updateData.name = name;
    if (email !== undefined) updateData.email = email;
    if (normalizedPhone !== undefined) updateData.phone = normalizedPhone;
    if (role !== undefined && session.user.role === "ADMIN") updateData.role = role;
    updateData.updatedAt = new Date();

    // Шифруем чувствительные данные (это делается автоматически в middleware PrismaClient)
    
    // Обновляем данные пользователя
    const updatedUser = await prisma.user.update({
      where: { id: userId },
      data: updateData,
      select: {
        id: true,
        name: true,
        email: true,
        phone: true,
        image: true,
        role: true,
        updatedAt: true
      }
    });

    return NextResponse.json(updatedUser);
  } catch (error) {
    console.error("[USER_PATCH]", error);
    return new NextResponse("Internal error", { status: 500 });
  }
}

export async function DELETE(
  request: Request,
  { params }: { params: { userId: string } }
) {
  try {
    const userId = (await params).userId;
    const session = await auth();

    if (!session?.user || session.user.role !== "ADMIN") {
      return new NextResponse("Unauthorized", { status: 401 });
    }

    // Удаляем пользователя
    await prisma.user.delete({
      where: { id: userId }
    });

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("[USER_DELETE]", error);
    return new NextResponse("Internal error", { status: 500 });
  }
} 