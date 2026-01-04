import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { toggleCompanyAccess, changeCompanyStatus, logAdminAction } from "@/lib/trial-management";

export async function POST(request: NextRequest) {
  try {
    const session = await auth();
    if (!session || session.user?.role !== "ADMIN") {
      return NextResponse.json(
        { error: "Only admins can manage access" },
        { status: 403 }
      );
    }

    const body = await request.json();
    const { companyId, isAccessible, reason } = body;

    if (!companyId || isAccessible === undefined) {
      return NextResponse.json(
        { error: "companyId and isAccessible are required" },
        { status: 400 }
      );
    }

    const company = await prisma.company.findUnique({
      where: { id: companyId },
      select: { id: true, isAccessible: true, name: true },
    });

    if (!company) {
      return NextResponse.json({ error: "Company not found" }, { status: 404 });
    }

    const result = await toggleCompanyAccess(companyId, isAccessible);

    const ipAddress = request.headers.get("x-forwarded-for") || "unknown";
    const userAgent = request.headers.get("user-agent") || "unknown";

    await logAdminAction(
      session.user.id!,
      isAccessible ? "ENABLE_ACCESS" : "DISABLE_ACCESS",
      companyId,
      "COMPANY",
      companyId,
      { isAccessible: company.isAccessible },
      { isAccessible: result.isAccessible },
      reason || (isAccessible ? "Enabled access" : "Disabled access"),
      ipAddress,
      userAgent
    );

    return NextResponse.json({
      success: true,
      company: {
        id: result.id,
        name: result.name,
        isAccessible: result.isAccessible,
      },
    });
  } catch (error) {
    console.error("Error toggling access:", error);
    return NextResponse.json(
      { error: "Failed to toggle access" },
      { status: 500 }
    );
  }
}

export async function PUT(request: NextRequest) {
  try {
    const session = await auth();
    if (!session || session.user?.role !== "ADMIN") {
      return NextResponse.json(
        { error: "Only admins can change status" },
        { status: 403 }
      );
    }

    const body = await request.json();
    const { companyId, newStatus, reason } = body;

    if (!companyId || !newStatus) {
      return NextResponse.json(
        { error: "companyId and newStatus are required" },
        { status: 400 }
      );
    }

    const company = await prisma.company.findUnique({
      where: { id: companyId },
      select: { id: true, status: true, name: true },
    });

    if (!company) {
      return NextResponse.json({ error: "Company not found" }, { status: 404 });
    }

    const result = await changeCompanyStatus(
      companyId,
      newStatus as any,
      reason,
      true
    );

    const ipAddress = request.headers.get("x-forwarded-for") || "unknown";
    const userAgent = request.headers.get("user-agent") || "unknown";

    await logAdminAction(
      session.user.id!,
      "CHANGE_STATUS",
      companyId,
      "COMPANY",
      companyId,
      { status: company.status },
      { status: result.status },
      reason || `Changed status to ${newStatus}`,
      ipAddress,
      userAgent
    );

    return NextResponse.json({
      success: true,
      company: { id: result.id, name: result.name, status: result.status },
    });
  } catch (error) {
    console.error("Error changing status:", error);
    return NextResponse.json(
      { error: "Failed to change status" },
      { status: 500 }
    );
  }
}
