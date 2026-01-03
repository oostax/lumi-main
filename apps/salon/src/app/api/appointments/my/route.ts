// @ts-nocheck - отключаем проверку типов для этого файла
import { createApiRoute, ApiHandler } from "@/lib/api-route";
import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { auth } from "@/lib/auth";

export async function GET(request: Request) {
  try {
    const session = await auth();

    if (!session?.user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    // Get user's appointments
    const appointments = await prisma.appointment.findMany({
      where: {
        userId: session.user.id,
      },
      include: {
        service: true,
        employee: true,
        salon: true,
        promoCode: true
      },
      orderBy: {
        date: "desc",
      },
    });

    // Get all unique category IDs from the services
    const categoryIds = Array.from(
      new Set(
        appointments
          .map(appointment => appointment.service.categoryId)
          .filter(Boolean)
      )
    );

    // Fetch all categories in a single query
    const categories = categoryIds.length > 0 
      ? await prisma.serviceCategory.findMany({
          where: {
            id: {
              in: categoryIds as string[]
            }
          }
        })
      : [];

    // Create a map for quick category lookup
    const categoryMap = new Map(
      categories.map(category => [category.id, category])
    );

    // Transform data to include full category information
    const formattedAppointments = appointments.map(appointment => {
      const serviceCategory = appointment.service.categoryId
        ? categoryMap.get(appointment.service.categoryId)
        : null;

      return {
        ...appointment,
        service: {
          ...appointment.service,
          category: serviceCategory
        }
      };
    });

    return NextResponse.json(formattedAppointments);
  } catch (error) {
    console.error("Error fetching user appointments:", error);
    return NextResponse.json(
      { error: "Failed to fetch appointments" },
      { status: 500 }
    );
  }
} 