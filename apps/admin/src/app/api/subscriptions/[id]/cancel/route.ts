import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { CompanySubscriptionService } from "@/lib/company-subscription-service";

/**
 * POST /api/subscriptions/[id]/cancel
 * Отменить подписку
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
    const cancelAtPeriodEnd = body.cancelAtPeriodEnd ?? false;

    const subscriptionService = new CompanySubscriptionService();
    const company = await subscriptionService.cancelSubscription(
      id,
      cancelAtPeriodEnd
    );

    return NextResponse.json(company);
  } catch (error) {
    console.error("Error canceling subscription:", error);
    return NextResponse.json(
      {
        error: "Failed to cancel subscription",
        details: error instanceof Error ? error.message : String(error),
      },
      { status: 500 }
    );
  }
}

