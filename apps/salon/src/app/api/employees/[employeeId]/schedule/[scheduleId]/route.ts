import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";

// PATCH - обновить время
export async function PATCH(
  request: NextRequest,
  { params }: { params: { employeeId: string; scheduleId: string } }
) {
  try {
    const body = await request.json();
    const { startTime, endTime } = body;

    const schedule = await prisma.employeeSchedule.update({
      where: {
        id: params.scheduleId,
      },
      data: {
        ...(startTime && { startTime }),
        ...(endTime && { endTime }),
      },
    });

    return NextResponse.json(schedule);
  } catch (error) {
    console.error("Error updating schedule:", error);
    return NextResponse.json({ error: "Failed to update schedule" }, { status: 500 });
  }
}

// DELETE - удалить день
export async function DELETE(
  request: NextRequest,
  { params }: { params: { employeeId: string; scheduleId: string } }
) {
  try {
    await prisma.employeeSchedule.delete({
      where: {
        id: params.scheduleId,
      },
    });

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Error deleting schedule:", error);
    return NextResponse.json({ error: "Failed to delete schedule" }, { status: 500 });
  }
}
