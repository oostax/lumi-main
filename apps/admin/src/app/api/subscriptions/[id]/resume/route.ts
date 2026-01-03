import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { CompanySubscriptionService } from "@/lib/company-subscription-service";

/**
 * POST /api/subscriptions/[id]/resume
 * Возобновить подписку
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
    const subscriptionService = new CompanySubscriptionService();
    const company = await subscriptionService.resumeSubscription(id);

    return NextResponse.json(company);
  } catch (error) {
    console.error("Error resuming subscription:", error);
    return NextResponse.json(
      {
        error: "Failed to resume subscription",
        details: error instanceof Error ? error.message : String(error),
      },
      { status: 500 }
    );
  }
}

