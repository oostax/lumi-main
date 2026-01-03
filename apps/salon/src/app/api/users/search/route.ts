// @ts-nocheck - отключаем проверку типов для этого файла
import { createApiRoute, ApiHandler } from "@/lib/api-route";
import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { auth } from "@/lib/auth";

export async function GET(req: Request) {
  try {
    // Проверяем авторизацию пользователя
    const session = await auth();
    if (!session || !session.user) {
      return new NextResponse("Unauthorized", { status: 401 });
    }

    // Проверяем, что пользователь имеет роль администратора
    if (session.user.role !== "ADMIN") {
      return new NextResponse("Forbidden", { status: 403 });
    }

    // Получаем параметр поиска из URL
    const url = new URL(req.url);
    const searchTerm = url.searchParams.get("term");

    if (!searchTerm || searchTerm.length < 3) {
      return NextResponse.json([], { status: 200 });
    }

    // Ищем пользователей по имени, email или телефону
    const users = await prisma.user.findMany({
      where: {
        OR: [
          {
            name: {
              contains: searchTerm,
              mode: "insensitive", // Поиск без учета регистра
            },
          },
          {
            email: {
              contains: searchTerm,
              mode: "insensitive",
            },
          },
          {
            phone: {
              contains: searchTerm,
              mode: "insensitive",
            },
          },
        ],
        // Исключаем пользователей, которые уже являются сотрудниками или администраторами
        role: {
          not: {
            in: ["ADMIN", "EMPLOYEE"]
          }
        },
        employee: null, // Убедимся, что у пользователя нет связанной записи сотрудника
      },
      select: {
        id: true,
        name: true,
        email: true,
        phone: true,
        image: true,
      },
      take: 10, // Ограничиваем количество результатов
    });

    return NextResponse.json(users);
  } catch (error) {
    console.error("[USERS_SEARCH]", error);
    return new NextResponse("Internal error", { status: 500 });
  }
}