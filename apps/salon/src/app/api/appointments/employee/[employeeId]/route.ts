import { createApiRoute, ApiHandler } from "@/lib/api-route";
import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ employeeId: string }> }
) {
  try {
    // Получаем employeeId из параметров
    const parameters = await context.params;
    const employeeId = parameters.employeeId;
    
    if (!employeeId) {
      return NextResponse.json(
        { error: "EmployeeId не указан" },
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

    // Проверяем, что пользователь имеет право просматривать эти записи
    // (администратор или сотрудник, просматривающий свои записи)
    const isAdmin = session.user.role === "ADMIN";
    let hasAccess = isAdmin;

    if (!isAdmin && session.user.role === "EMPLOYEE") {
      // Проверяем, что запрашиваемый employeeId принадлежит текущему пользователю
      const employee = await prisma.employee.findFirst({
        where: {
          id: employeeId,
          userId: session.user.id
        }
      });
      
      hasAccess = !!employee;
    }

    if (!hasAccess) {
      return NextResponse.json(
        { error: "Доступ запрещен" },
        { status: 403 }
      );
    }

    // Получаем все записи к этому сотруднику
    const appointments = await prisma.appointment.findMany({
      where: {
        employeeId: employeeId
      },
      include: {
        user: {
          select: {
            id: true,
            name: true,
            email: true,
            phone: true,
            image: true
          }
        },
        service: true,
        salon: {
          select: {
            id: true,
            name: true
          }
        }
      },
      orderBy: {
        date: 'desc'
      }
    });

    return NextResponse.json(appointments);
  } catch (error) {
    console.error("Ошибка при получении записей:", error);
    return NextResponse.json(
      { error: "Внутренняя ошибка сервера" },
      { status: 500 }
    );
  }
} 