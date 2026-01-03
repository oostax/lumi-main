import { createApiRoute, ApiHandler } from "@/lib/api-route";
import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ userId: string }> }
) {
  try {
    // Получаем userId из параметров
    const userId = (await context.params).userId;
    
    if (!userId) {
      return NextResponse.json(
        { error: "UserId не указан" },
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

    // Проверяем права доступа (можно запрашивать только свои данные или администратор)
    const isAdmin = session.user.role === "ADMIN";
    const isEmployee = session.user.role === "EMPLOYEE";
    const isSelf = session.user.id === userId;

    if (!isAdmin && !isSelf) {
      return NextResponse.json(
        { error: "Доступ запрещен" },
        { status: 403 }
      );
    }

    // Получаем данные сотрудника по userId
    const employee = await prisma.employee.findFirst({
      where: {
        userId: userId
      },
      include: {
        employeeSalons: {
          include: {
            salon: {
              select: {
                id: true,
                name: true
              }
            }
          }
        },
        employeeServices: {
          include: {
            service: true
          }
        }
      }
    });

    if (!employee) {
      return NextResponse.json(
        { error: "Сотрудник не найден" },
        { status: 404 }
      );
    }

    return NextResponse.json(employee);
  } catch (error) {
    console.error("Ошибка при получении данных сотрудника:", error);
    return NextResponse.json(
      { error: "Внутренняя ошибка сервера" },
      { status: 500 }
    );
  }
} 