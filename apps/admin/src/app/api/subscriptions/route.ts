import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { CompanySubscriptionService } from "@/lib/company-subscription-service";

/**
 * GET /api/subscriptions
 * Получить список компаний с подписками (план = подписка)
 */
export async function GET(request: NextRequest) {
  try {
    const session = await auth();
    if (!session?.user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const searchParams = request.nextUrl.searchParams;
    const status = searchParams.get("status");
    const plan = searchParams.get("plan");
    const search = searchParams.get("search");

    const subscriptionService = new CompanySubscriptionService();
    const companies = await subscriptionService.getCompaniesWithSubscriptions({
      status: status as any,
      plan: plan as any,
      search: search || undefined,
    });

    return NextResponse.json(companies);
  } catch (error) {
    console.error("Error fetching subscriptions:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}
