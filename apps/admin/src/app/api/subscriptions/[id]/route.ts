import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { CompanySubscriptionService } from "@/lib/company-subscription-service";

/**
 * GET /api/subscriptions/[id]
 * Получить подписку компании по ID компании
 */
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await auth();
    if (!session?.user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { id } = await params;
    const subscriptionService = new CompanySubscriptionService();
    const company = await subscriptionService.getCompanySubscription(id);

    if (!company) {
      return NextResponse.json(
        { error: "Company subscription not found" },
        { status: 404 }
      );
    }

    return NextResponse.json(company);
  } catch (error) {
    console.error("Error fetching subscription:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}

/**
 * PATCH /api/subscriptions/[id]
 * Обновить подписку компании
 */
export async function PATCH(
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

    const subscriptionService = new CompanySubscriptionService();
    const company = await subscriptionService.updateSubscription(id, {
      plan: body.plan,
      status: body.status,
      billingPeriod: body.billingPeriod,
      subscriptionStartDate: body.subscriptionStartDate ? new Date(body.subscriptionStartDate) : undefined,
      subscriptionEndDate: body.subscriptionEndDate ? new Date(body.subscriptionEndDate) : undefined,
      trialEndsAt: body.trialEndsAt ? new Date(body.trialEndsAt) : undefined,
      subscriptionPrice: body.subscriptionPrice,
      subscriptionDiscount: body.subscriptionDiscount,
      subscriptionDiscountType: body.subscriptionDiscountType,
      subscriptionCurrency: body.subscriptionCurrency,
      promoCodeId: body.promoCodeId,
      autoRenew: body.autoRenew,
      cancelAtPeriodEnd: body.cancelAtPeriodEnd,
    });

    return NextResponse.json(company);
  } catch (error) {
    console.error("Error updating subscription:", error);
    return NextResponse.json(
      {
        error: "Failed to update subscription",
        details: error instanceof Error ? error.message : String(error),
      },
      { status: 500 }
    );
  }
}
