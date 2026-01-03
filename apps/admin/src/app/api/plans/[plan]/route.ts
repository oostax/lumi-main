import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { PlanLimitsService } from "@/lib/plan-limits-service";
import { Plan } from "@/generated/client";

/**
 * GET /api/plans/[plan]
 * Получить план по названию
 */
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ plan: string }> }
) {
  try {
    const session = await auth();
    if (!session?.user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { plan } = await params;
    const planLimitsService = new PlanLimitsService();
    const planLimits = await planLimitsService.getPlanLimits(plan as Plan);

    if (!planLimits) {
      return NextResponse.json(
        { error: "Plan not found" },
        { status: 404 }
      );
    }

    return NextResponse.json(planLimits);
  } catch (error) {
    console.error("Error fetching plan:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}

/**
 * PATCH /api/plans/[plan]
 * Обновить план
 */
export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ plan: string }> }
) {
  try {
    const session = await auth();
    if (!session?.user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { plan } = await params;
    const body = await request.json();

    const planLimitsService = new PlanLimitsService();
    const planLimits = await planLimitsService.updatePlanLimits(plan as Plan, {
      maxSalons: body.maxSalons,
      maxEmployees: body.maxEmployees,
      maxClients: body.maxClients,
      maxAppointmentsPerMonth: body.maxAppointmentsPerMonth,
      maxStorageGB: body.maxStorageGB,
      features: body.features,
      monthlyPrice: body.monthlyPrice,
      yearlyPrice: body.yearlyPrice,
      currency: body.currency,
      description: body.description,
      isActive: body.isActive,
      metadata: body.metadata,
    });

    return NextResponse.json(planLimits);
  } catch (error) {
    console.error("Error updating plan:", error);
    return NextResponse.json(
      {
        error: "Failed to update plan",
        details: error instanceof Error ? error.message : String(error),
      },
      { status: 500 }
    );
  }
}



