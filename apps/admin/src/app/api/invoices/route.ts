import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { InvoiceService } from "@/lib/invoice-service";

/**
 * GET /api/invoices
 * Получить список инвойсов
 */
export async function GET(request: NextRequest) {
  try {
    const session = await auth();
    if (!session?.user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const searchParams = request.nextUrl.searchParams;
    const status = searchParams.get("status");
    const companyId = searchParams.get("companyId");
    const search = searchParams.get("search");

    const invoiceService = new InvoiceService();
    const invoices = await invoiceService.getInvoices({
      status: status as any,
      companyId: companyId || undefined,
      search: search || undefined,
    });

    return NextResponse.json(invoices);
  } catch (error) {
    console.error("Error fetching invoices:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}

/**
 * POST /api/invoices
 * Создать новый инвойс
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
      subtotal,
      discount,
      tax,
      currency,
      dueDate,
      notes,
      metadata,
    } = body;

    if (!companyId || !subtotal || !dueDate) {
      return NextResponse.json(
        { error: "Missing required fields" },
        { status: 400 }
      );
    }

    const invoiceService = new InvoiceService();
    const invoice = await invoiceService.createInvoice({
      companyId,
      subtotal,
      discount,
      tax,
      currency,
      dueDate: new Date(dueDate),
      notes,
      metadata,
    });

    return NextResponse.json(invoice, { status: 201 });
  } catch (error) {
    console.error("Error creating invoice:", error);
    return NextResponse.json(
      {
        error: "Failed to create invoice",
        details: error instanceof Error ? error.message : String(error),
      },
      { status: 500 }
    );
  }
}

