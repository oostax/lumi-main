import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { db } from "@/lib/db";
import { logger } from '@/lib/production-logger';


/**
 * GET /api/admin/dashboard/clients
 * Список клиентов для Client List карточек
 */
export async function GET(request: NextRequest) {
  try {
    const session = await auth();
    if (!session?.user || session.user.role !== "ADMIN") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const limit = parseInt(searchParams.get("limit") || "3", 10);

    // Получаем последних активных клиентов (с последними записями)
    const recentClients = await db.user.findMany({
      where: { role: "CLIENT" },
      take: limit,
      orderBy: { updatedAt: "desc" },
      include: {
        appointments: {
          take: 1,
          orderBy: { createdAt: "desc" },
          include: {
            service: {
              select: { name: true },
            },
            salon: {
              select: { name: true },
            },
          },
        },
      },
    });

    // Форматируем данные для отображения
    const clients = recentClients.map((client) => ({
      id: client.id,
      name: client.name || "Неизвестный клиент",
      email: client.email || client.phone || "Нет контакта",
      lastAppointment: client.appointments[0]
        ? {
            service: client.appointments[0].service.name,
            salon: client.appointments[0].salon.name,
            date: client.appointments[0].date,
          }
        : null,
      updatedAt: client.updatedAt,
    }));

    return NextResponse.json({ clients });
  } catch (error) {
    logger.error("Error fetching clients:", error);
    return NextResponse.json(
      { error: "Failed to fetch clients" },
      { status: 500 }
    );
  }
}
