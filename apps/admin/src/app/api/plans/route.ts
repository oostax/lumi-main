import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { PlanLimitsService } from "@/lib/plan-limits-service";

/**
 * GET /api/plans
 * Получить список планов
 */
export async function GET(request: NextRequest) {
  try {
    const session = await auth();
    if (!session?.user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const searchParams = request.nextUrl.searchParams;
    const activeOnly = searchParams.get("activeOnly") === "true";

    const planLimitsService = new PlanLimitsService();
    const plans = await planLimitsService.getAllPlanLimits(activeOnly);

    return NextResponse.json(plans);
  } catch (error) {
    console.error("Error fetching plans:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}

/**
 * POST /api/plans
 * Создать или обновить план
 */
export async function POST(request: NextRequest) {
  try {
    const session = await auth();
    if (!session?.user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await request.json();
    const {
      plan,
      maxSalons,
      maxEmployees,
      maxClients,
      maxAppointmentsPerMonth,
      maxStorageGB,
      features,
      monthlyPrice,
      yearlyPrice,
      currency,
      description,
      metadata,
    } = body;

    if (!plan || monthlyPrice === undefined) {
      return NextResponse.json(
        { error: "plan and monthlyPrice are required" },
        { status: 400 }
      );
    }

    const planLimitsService = new PlanLimitsService();
    const planLimits = await planLimitsService.upsertPlanLimits({
      plan,
      maxSalons,
      maxEmployees,
      maxClients,
      maxAppointmentsPerMonth,
      maxStorageGB,
      features,
      monthlyPrice,
      yearlyPrice,
      currency,
      description,
      metadata,
    });

    return NextResponse.json(planLimits, { status: 201 });
  } catch (error) {
    console.error("Error creating/updating plan:", error);
    return NextResponse.json(
      {
        error: "Failed to create/update plan",
        details: error instanceof Error ? error.message : String(error),
      },
      { status: 500 }
    );
  }
}



