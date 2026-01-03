import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { PaymentService } from "@/lib/payment-service";

/**
 * GET /api/payments/[id]
 * Получить платеж по ID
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
    const paymentService = new PaymentService();
    const payment = await paymentService.getPayment(id);

    if (!payment) {
      return NextResponse.json(
        { error: "Payment not found" },
        { status: 404 }
      );
    }

    return NextResponse.json(payment);
  } catch (error) {
    console.error("Error fetching payment:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}

/**
 * PATCH /api/payments/[id]
 * Обновить платеж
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

    const paymentService = new PaymentService();
    const payment = await paymentService.updatePayment(id, {
      status: body.status,
      transactionId: body.transactionId,
      providerData: body.providerData,
      paidAt: body.paidAt ? new Date(body.paidAt) : undefined,
      notes: body.notes,
      metadata: body.metadata,
    });

    return NextResponse.json(payment);
  } catch (error) {
    console.error("Error updating payment:", error);
    return NextResponse.json(
      {
        error: "Failed to update payment",
        details: error instanceof Error ? error.message : String(error),
      },
      { status: 500 }
    );
  }
}



