// @ts-nocheck - отключаем проверку типов для этого файла
import { createApiRoute, ApiHandler } from "@/lib/api-route";
import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { auth } from "@/lib/auth";

export async function GET(
  request: NextRequest
) {
  try {
    // Получаем параметры из URL
    const url = new URL(request.url);
    const employeeId = url.searchParams.get("employeeId");
    
    if (!employeeId) {
      return NextResponse.json(
        { error: "Employee ID не указан" },
        { status: 400 }
      );
    }

    // Проверяем авторизацию
    const session = await auth();
    if (!session?.user) {
      return NextResponse.json(
        { error: "Не авторизован" },
        { status: 401 }
      );
    }

    // Получаем текущего пользователя
    const currentUserId = session.user.id;

    // Проверяем, является ли пользователь сотрудником
    const isEmployee = session.user.role === "EMPLOYEE";

    if (!isEmployee) {
      // Если пользователь не сотрудник, он может записаться к любому сотруднику
      return NextResponse.json({
        isSelfBooking: false
      });
    }

    // Проверяем, совпадает ли employeeId с сотрудником, связанным с текущим пользователем
    const userEmployee = await prisma.employee.findFirst({
      where: {
        userId: currentUserId
      }
    });

    if (!userEmployee) {
      // Пользователь имеет роль EMPLOYEE, но не связан с записью сотрудника
      return NextResponse.json({
        isSelfBooking: false
      });
    }

    // Определяем, пытается ли сотрудник записаться к самому себе
    const isSelfBooking = userEmployee.id === employeeId;

    return NextResponse.json({
      isSelfBooking,
      employeeId: userEmployee.id
    });

  } catch (error) {
    console.error("Ошибка при проверке сотрудника:", error);
    return NextResponse.json(
      { error: "Внутренняя ошибка сервера" },
      { status: 500 }
    );
  }
} 