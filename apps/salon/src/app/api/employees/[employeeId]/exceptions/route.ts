import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";

// GET - получить исключения
export async function GET(
  request: NextRequest,
  { params }: { params: { employeeId: string } }
) {
  try {
    const { searchParams } = new URL(request.url);
    const salonId = searchParams.get("salonId");

    if (!salonId) {
      return NextResponse.json({ error: "salonId is required" }, { status: 400 });
    }

    const exceptions = await prisma.employeeException.findMany({
      where: {
        employeeId: params.employeeId,
        salonId,
      },
      orderBy: {
        date: "asc",
      },
    });

    return NextResponse.json(exceptions);
  } catch (error) {
    console.error("Error fetching exceptions:", error);
    return NextResponse.json({ error: "Failed to fetch exceptions" }, { status: 500 });
  }
}

// POST - создать исключение
export async function POST(
  request: NextRequest,
  { params }: { params: { employeeId: string } }
) {
  try {
    const body = await request.json();
    const { salonId, date, endDate, type, reason, startTime, endTime } = body;

    if (!salonId || !date || !type) {
      return NextResponse.json(
        { error: "salonId, date, and type are required" },
        { status: 400 }
      );
    }

    const exception = await prisma.employeeException.create({
      data: {
        employeeId: params.employeeId,
        salonId,
        date: new Date(date),
        endDate: endDate ? new Date(endDate) : null,
        type,
        reason,
        startTime,
        endTime,
      },
    });

    return NextResponse.json(exception);
  } catch (error) {
    console.error("Error creating exception:", error);
    return NextResponse.json({ error: "Failed to create exception" }, { status: 500 });
  }
}
