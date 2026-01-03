import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { PaymentService } from "@/lib/payment-service";

/**
 * GET /api/payments
 * Получить список платежей
 */
export async function GET(request: NextRequest) {
  try {
    const session = await auth();
    if (!session?.user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const searchParams = request.nextUrl.searchParams;
    const status = searchParams.get("status");
    const invoiceId = searchParams.get("invoiceId");
    const companyId = searchParams.get("companyId");
    const paymentMethod = searchParams.get("paymentMethod");
    const search = searchParams.get("search");

    const paymentService = new PaymentService();
    const payments = await paymentService.getPayments({
      status: status as any,
      invoiceId: invoiceId || undefined,
      companyId: companyId || undefined,
      paymentMethod: paymentMethod as any,
      search: search || undefined,
    });

    return NextResponse.json(payments);
  } catch (error) {
    console.error("Error fetching payments:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}

/**
 * POST /api/payments
 * Создать новый платеж
 */
export async function POST(request: NextRequest) {
  try {
    const session = await auth();
    if (!session?.user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await request.json();
    const {
      companyId,
      invoiceId,
      amount,
      currency,
      paymentMethod,
      provider,
      transactionId,
      providerData,
      notes,
      metadata,
    } = body;

    if (!companyId || !amount || !paymentMethod) {
      return NextResponse.json(
        { error: "Missing required fields" },
        { status: 400 }
      );
    }

    const paymentService = new PaymentService();
    const payment = await paymentService.createPayment({
      companyId,
      invoiceId,
      amount,
      currency,
      paymentMethod,
      provider,
      transactionId,
      providerData,
      notes,
      metadata,
    });

    return NextResponse.json(payment, { status: 201 });
  } catch (error) {
    console.error("Error creating payment:", error);
    return NextResponse.json(
      {
        error: "Failed to create payment",
        details: error instanceof Error ? error.message : String(error),
      },
      { status: 500 }
    );
  }
}

