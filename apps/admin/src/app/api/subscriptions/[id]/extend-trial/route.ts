import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { CompanySubscriptionService } from "@/lib/company-subscription-service";

/**
 * POST /api/subscriptions/[id]/extend-trial
 * Продлить триал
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
    const days = body.days;

    if (!days || days <= 0) {
      return NextResponse.json(
        { error: "days must be a positive number" },
        { status: 400 }
      );
    }

    const subscriptionService = new CompanySubscriptionService();
    const company = await subscriptionService.extendTrial(id, days);

    return NextResponse.json(company);
  } catch (error) {
    console.error("Error extending trial:", error);
    return NextResponse.json(
      {
        error: "Failed to extend trial",
        details: error instanceof Error ? error.message : String(error),
      },
      { status: 500 }
    );
  }
}

