import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { CompanySubscriptionService } from "@/lib/company-subscription-service";

/**
 * POST /api/subscriptions/[id]/change-plan
 * Изменить план подписки
 */
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await auth();
    if (!session?.user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { id } = await params;
    const body = await request.json();
    const { newPlan, newBillingPeriod, prorated } = body;

    if (!newPlan) {
      return NextResponse.json(
        { error: "newPlan is required" },
        { status: 400 }
      );
    }

    const subscriptionService = new CompanySubscriptionService();
    const company = await subscriptionService.changePlan({
      companyId: id,
      newPlan,
      newBillingPeriod,
      prorated: prorated ?? false,
      promoCodeId: body.promoCodeId,
    });

    return NextResponse.json(company);
  } catch (error) {
    console.error("Error changing plan:", error);
    return NextResponse.json(
      {
        error: "Failed to change plan",
        details: error instanceof Error ? error.message : String(error),
      },
      { status: 500 }
    );
  }
}

