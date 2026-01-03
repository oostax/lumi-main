import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { PromoCodeService } from "@/lib/promo-code-service";

/**
 * POST /api/promo-codes/validate
 * Проверить промокод
 */
export async function POST(request: NextRequest) {
  try {
    const session = await auth();
    if (!session?.user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await request.json();
    const { code, plan, companyId } = body;

    if (!code || !plan) {
      return NextResponse.json(
        { error: "code and plan are required" },
        { status: 400 }
      );
    }

    const promoCodeService = new PromoCodeService();
    const result = await promoCodeService.validatePromoCode({
      code,
      plan,
      companyId,
    });

    return NextResponse.json(result);
  } catch (error) {
    console.error("Error validating promo code:", error);
    return NextResponse.json(
      {
        error: "Failed to validate promo code",
        details: error instanceof Error ? error.message : String(error),
      },
      { status: 500 }
    );
  }
}



