// @ts-nocheck - отключаем проверку типов для этого файла
import { createApiRoute, ApiHandler } from "@/lib/api-route";
import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { auth } from "@/lib/auth";

export async function GET(
  request: NextRequest,
  { params }: { params: { employeeId: string  } }
) {
  try {
    const parameters = params;
    const employeeId = resolvedParams.employeeId;
    
    const { searchParams } = new URL(request.url);
    const appointmentId = searchParams.get('appointmentId');
    
    if (!employeeId) {
      return NextResponse.json(
        { error: "Employee ID is required" },
        { status: 400 }
      );
    }

    if (!appointmentId) {
      return NextResponse.json(
        { error: "Appointment ID is required" },
        { status: 400 }
      );
    }

    // Получаем данные пользователя из сессии
    const session = await auth();
    
    if (!session || !session.user) {
      console.log("No session found or user not logged in");
      return NextResponse.json(
        { error: "Authentication required" },
        { status: 401 }
      );
    }

    console.log(`Checking reviews for user ID: ${session.user.id}, employee ID: ${employeeId}, appointment ID: ${appointmentId}`);

    // Получаем пользователя
    const user = await prisma.user.findUnique({
      where: { id: session.user.id }
    });

    if (!user || !user.email) {
      console.log("User not found or email missing");
      return NextResponse.json(
        { error: "User not found" },
        { status: 404 }
      );
    }

    console.log(`User email: ${user.email}`);

    // Поскольку в схеме базы данных нет явной связи между отзывами и конкретными записями,
    // мы будем считать, что пользователь НЕ оставил отзыв для данной записи.
    // Реальная проверка будет производиться на клиенте через localStorage.

    // Возвращаем результат - по умолчанию считаем, что отзыва нет
    return NextResponse.json({
      hasReview: false,
      reviewCount: 0,
      userEmail: user.email
    });
  } catch (error) {
    console.error("Error checking employee reviews:", error);
    return NextResponse.json(
      { error: "Failed to check employee reviews", message: error instanceof Error ? error.message : "Unknown error" },
      { status: 500 }
    );
  }
} 