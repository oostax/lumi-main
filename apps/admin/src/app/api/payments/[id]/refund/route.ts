import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { PaymentService } from "@/lib/payment-service";

/**
 * POST /api/payments/[id]/refund
 * Возврат платежа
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
    const { amount, reason } = body;

    const paymentService = new PaymentService();
    const payment = await paymentService.refundPayment(id, {
      amount,
      reason,
    });

    return NextResponse.json(payment);
  } catch (error) {
    console.error("Error refunding payment:", error);
    return NextResponse.json(
      {
        error: "Failed to refund payment",
        details: error instanceof Error ? error.message : String(error),
      },
      { status: 500 }
    );
  }
}



