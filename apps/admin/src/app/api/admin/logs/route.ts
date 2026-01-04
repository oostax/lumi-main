import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { getAdminLogs } from "@/lib/trial-management";

export async function GET(request: NextRequest) {
  try {
    const session = await auth();
    if (!session || session.user?.role !== "ADMIN") {
      return NextResponse.json(
        { error: "Only admins can view logs" },
        { status: 403 }
      );
    }

    const { searchParams } = new URL(request.url);
    const filters = {
      userId: searchParams.get("userId") || undefined,
      action: searchParams.get("action") || undefined,
      companyId: searchParams.get("companyId") || undefined,
      limit: Math.min(parseInt(searchParams.get("limit") || "100", 10), 500),
      offset: Math.max(parseInt(searchParams.get("offset") || "0", 10), 0),
    };

    const logs = await getAdminLogs(filters);

    return NextResponse.json({
      success: true,
      logs,
      pagination: { ...filters, count: logs.length },
    });
  } catch (error) {
    console.error("Error fetching logs:", error);
    return NextResponse.json({ error: "Failed to fetch logs" }, { status: 500 });
  }
}
