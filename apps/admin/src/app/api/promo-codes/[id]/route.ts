import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { PromoCodeService } from "@/lib/promo-code-service";

/**
 * GET /api/promo-codes/[id]
 * Получить промокод по ID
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
    const promoCodeService = new PromoCodeService();
    const promoCode = await promoCodeService.getPromoCode(id);

    if (!promoCode) {
      return NextResponse.json(
        { error: "Promo code not found" },
        { status: 404 }
      );
    }

    return NextResponse.json(promoCode);
  } catch (error) {
    console.error("Error fetching promo code:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}

/**
 * PATCH /api/promo-codes/[id]
 * Обновить промокод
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

    const promoCodeService = new PromoCodeService();
    const promoCode = await promoCodeService.updatePromoCode(id, {
      description: body.description,
      discountType: body.discountType,
      discountValue: body.discountValue,
      applicablePlans: body.applicablePlans,
      validFrom: body.validFrom ? new Date(body.validFrom) : undefined,
      validUntil: body.validUntil ? new Date(body.validUntil) : undefined,
      maxUses: body.maxUses,
      isActive: body.isActive,
      isSingleUse: body.isSingleUse,
      metadata: body.metadata,
    });

    return NextResponse.json(promoCode);
  } catch (error) {
    console.error("Error updating promo code:", error);
    return NextResponse.json(
      {
        error: "Failed to update promo code",
        details: error instanceof Error ? error.message : String(error),
      },
      { status: 500 }
    );
  }
}

/**
 * DELETE /api/promo-codes/[id]
 * Удалить промокод
 */
export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await auth();
    if (!session?.user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { id } = await params;
    const promoCodeService = new PromoCodeService();
    await promoCodeService.deletePromoCode(id);

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Error deleting promo code:", error);
    return NextResponse.json(
      {
        error: "Failed to delete promo code",
        details: error instanceof Error ? error.message : String(error),
      },
      { status: 500 }
    );
  }
}



