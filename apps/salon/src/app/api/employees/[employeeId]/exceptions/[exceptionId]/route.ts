import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";

// DELETE - удалить исключение
export async function DELETE(
  request: NextRequest,
  { params }: { params: { employeeId: string; exceptionId: string } }
) {
  try {
    await prisma.employeeException.delete({
      where: {
        id: params.exceptionId,
      },
    });

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Error deleting exception:", error);
    return NextResponse.json({ error: "Failed to delete exception" }, { status: 500 });
  }
}
