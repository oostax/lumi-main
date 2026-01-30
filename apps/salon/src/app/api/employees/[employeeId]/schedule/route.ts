import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";

// GET - получить расписание сотрудника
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

    const schedules = await prisma.employeeSchedule.findMany({
      where: {
        employeeId: params.employeeId,
        salonId,
      },
      orderBy: {
        dayOfWeek: "asc",
      },
    });

    return NextResponse.json(schedules);
  } catch (error) {
    console.error("Error fetching schedule:", error);
    return NextResponse.json({ error: "Failed to fetch schedule" }, { status: 500 });
  }
}

// POST - создать день в расписании
export async function POST(
  request: NextRequest,
  { params }: { params: { employeeId: string } }
) {
  try {
    const body = await request.json();
    const { salonId, dayOfWeek, startTime, endTime } = body;

    if (!salonId || dayOfWeek === undefined || !startTime || !endTime) {
      return NextResponse.json(
        { error: "salonId, dayOfWeek, startTime, and endTime are required" },
        { status: 400 }
      );
    }

    const schedule = await prisma.employeeSchedule.create({
      data: {
        employeeId: params.employeeId,
        salonId,
        dayOfWeek,
        startTime,
        endTime,
      },
    });

    return NextResponse.json(schedule);
  } catch (error: any) {
    console.error("Error creating schedule:", error);
    if (error.code === "P2002") {
      return NextResponse.json(
        { error: "Schedule for this day already exists" },
        { status: 409 }
      );
    }
    return NextResponse.json({ error: "Failed to create schedule" }, { status: 500 });
  }
}
