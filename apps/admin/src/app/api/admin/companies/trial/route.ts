import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import {
  createCompanyTrial,
  extendCompanyTrial,
  findTrialsExpiringWithinDays,
  logAdminAction,
} from "@/lib/trial-management";

export async function GET(request: NextRequest) {
  try {
    const session = await auth();
    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const companyId = searchParams.get("companyId");

    if (!companyId) {
      return NextResponse.json(
        { error: "companyId is required" },
        { status: 400 }
      );
    }

    const company = await prisma.company.findUnique({
      where: { id: companyId },
      select: {
        id: true,
        name: true,
        status: true,
        trialEndsAt: true,
        isAccessible: true,
      },
    });

    if (!company) {
      return NextResponse.json({ error: "Company not found" }, { status: 404 });
    }

    return NextResponse.json(company);
  } catch (error) {
    console.error("Error fetching trial info:", error);
    return NextResponse.json(
      { error: "Failed to fetch trial information" },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const session = await auth();
    if (!session || session.user?.role !== "ADMIN") {
      return NextResponse.json(
        { error: "Only admins can manage trials" },
        { status: 403 }
      );
    }

    const body = await request.json();
    const { companyId, trialDaysCount = 7 } = body;

    if (!companyId) {
      return NextResponse.json(
        { error: "companyId is required" },
        { status: 400 }
      );
    }

    const company = await prisma.company.findUnique({
      where: { id: companyId },
    });

    if (!company) {
      return NextResponse.json({ error: "Company not found" }, { status: 404 });
    }

    const result = await createCompanyTrial(companyId, trialDaysCount);

    const ipAddress = request.headers.get("x-forwarded-for") || "unknown";
    const userAgent = request.headers.get("user-agent") || "unknown";

    await logAdminAction(
      session.user.id!,
      "CREATE_TRIAL",
      companyId,
      "COMPANY",
      companyId,
      { status: company.status },
      { status: result.status, trialEndsAt: result.trialEndsAt },
      `Created trial for ${trialDaysCount} days`,
      ipAddress,
      userAgent
    );

    return NextResponse.json({ success: true, company: result });
  } catch (error) {
    console.error("Error creating trial:", error);
    return NextResponse.json(
      { error: "Failed to create trial" },
      { status: 500 }
    );
  }
}
