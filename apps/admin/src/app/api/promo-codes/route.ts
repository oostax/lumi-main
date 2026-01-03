import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { PromoCodeService } from "@/lib/promo-code-service";

/**
 * GET /api/promo-codes
 * Получить список промокодов
 */
export async function GET(request: NextRequest) {
  try {
    const session = await auth();
    if (!session?.user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const searchParams = request.nextUrl.searchParams;
    const isActive = searchParams.get("isActive");
    const search = searchParams.get("search");

    const promoCodeService = new PromoCodeService();
    const promoCodes = await promoCodeService.getPromoCodes({
      isActive: isActive ? isActive === "true" : undefined,
      search: search || undefined,
    });

    return NextResponse.json(promoCodes);
  } catch (error) {
    console.error("Error fetching promo codes:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}

/**
 * POST /api/promo-codes
 * Создать новый промокод
 */
export async function POST(request: NextRequest) {
  try {
    const session = await auth();
    if (!session?.user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await request.json();
    const {
      code,
      description,
      discountType,
      discountValue,
      applicablePlans,
      validFrom,
      validUntil,
      maxUses,
      isSingleUse,
      metadata,
    } = body;

    if (!code || !discountType || !discountValue || !applicablePlans || !validFrom) {
      return NextResponse.json(
        { error: "Missing required fields" },
        { status: 400 }
      );
    }

    const promoCodeService = new PromoCodeService();
    const promoCode = await promoCodeService.createPromoCode({
      code,
      description,
      discountType,
      discountValue,
      applicablePlans,
      validFrom: new Date(validFrom),
      validUntil: validUntil ? new Date(validUntil) : undefined,
      maxUses,
      isSingleUse,
      metadata,
    });

    return NextResponse.json(promoCode, { status: 201 });
  } catch (error) {
    console.error("Error creating promo code:", error);
    return NextResponse.json(
      {
        error: "Failed to create promo code",
        details: error instanceof Error ? error.message : String(error),
      },
      { status: 500 }
    );
  }
}



