import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { db } from "@/lib/db";
import { logger } from '@/lib/production-logger';


export async function GET(request: NextRequest) {
  try {
    const session = await auth();
    if (!session?.user || session.user.role !== "ADMIN") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const limit = parseInt(searchParams.get("limit") || "10", 10);

    // Получаем последние записи
    const appointments = await db.appointment.findMany({
      take: limit,
      orderBy: { createdAt: "desc" },
      include: {
        user: {
          select: {
            id: true,
            name: true,
            email: true,
            phone: true,
          },
        },
        service: {
          select: {
            id: true,
            name: true,
          },
        },
        employee: {
          select: {
            id: true,
            name: true,
          },
        },
        salon: {
          select: {
            id: true,
            name: true,
          },
        },
      },
    });

    return NextResponse.json(appointments);
  } catch (error) {
    logger.error("Error fetching recent appointments:", error);
    return NextResponse.json(
      { error: "Failed to fetch recent appointments" },
      { status: 500 }
    );
  }
}
