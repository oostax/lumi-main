import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { upgradeToPro, logAdminAction } from "@/lib/trial-management";

export async function POST(request: NextRequest) {
  try {
    const session = await auth();
    if (!session || session.user?.role !== "ADMIN") {
      return NextResponse.json(
        { error: "Only admins can upgrade" },
        { status: 403 }
      );
    }

    const body = await request.json();
    const { companyId, plan = "PROFESSIONAL", reason } = body;

    if (!companyId) {
      return NextResponse.json(
        { error: "companyId is required" },
        { status: 400 }
      );
    }

    const company = await prisma.company.findUnique({
      where: { id: companyId },
      select: { id: true, name: true, status: true, plan: true },
    });

    if (!company) {
      return NextResponse.json({ error: "Company not found" }, { status: 404 });
    }

    const result = await upgradeToPro(companyId, plan as any);

    const ipAddress = request.headers.get("x-forwarded-for") || "unknown";
    const userAgent = request.headers.get("user-agent") || "unknown";

    await logAdminAction(
      session.user.id!,
      "UPGRADE_PLAN",
      companyId,
      "COMPANY",
      companyId,
      { status: company.status, plan: company.plan },
      { status: result.status, plan: result.plan },
      reason || `Upgraded to ${plan}`,
      ipAddress,
      userAgent
    );

    return NextResponse.json({
      success: true,
      company: {
        id: result.id,
        name: result.name,
        status: result.status,
        plan: result.plan,
      },
    });
  } catch (error) {
    console.error("Error upgrading:", error);
    return NextResponse.json({ error: "Failed to upgrade" }, { status: 500 });
  }
}
