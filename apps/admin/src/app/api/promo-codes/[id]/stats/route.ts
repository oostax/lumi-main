import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { PromoCodeService } from "@/lib/promo-code-service";

/**
 * GET /api/promo-codes/[id]/stats
 * Получить статистику использования промокода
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
    const stats = await promoCodeService.getPromoCodeStats(id);

    return NextResponse.json(stats);
  } catch (error) {
    console.error("Error fetching promo code stats:", error);
    return NextResponse.json(
      {
        error: "Failed to fetch promo code stats",
        details: error instanceof Error ? error.message : String(error),
      },
      { status: 500 }
    );
  }
}



