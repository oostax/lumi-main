import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { InvoiceService } from "@/lib/invoice-service";

/**
 * GET /api/invoices/[id]
 * Получить инвойс по ID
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
    const invoiceService = new InvoiceService();
    const invoice = await invoiceService.getInvoice(id);

    if (!invoice) {
      return NextResponse.json(
        { error: "Invoice not found" },
        { status: 404 }
      );
    }

    return NextResponse.json(invoice);
  } catch (error) {
    console.error("Error fetching invoice:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}

/**
 * PATCH /api/invoices/[id]
 * Обновить инвойс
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

    const invoiceService = new InvoiceService();
    const invoice = await invoiceService.updateInvoice(id, {
      status: body.status,
      subtotal: body.subtotal,
      discount: body.discount,
      tax: body.tax,
      total: body.total,
      dueDate: body.dueDate ? new Date(body.dueDate) : undefined,
      paidAt: body.paidAt ? new Date(body.paidAt) : undefined,
      pdfUrl: body.pdfUrl,
      notes: body.notes,
      metadata: body.metadata,
    });

    return NextResponse.json(invoice);
  } catch (error) {
    console.error("Error updating invoice:", error);
    return NextResponse.json(
      {
        error: "Failed to update invoice",
        details: error instanceof Error ? error.message : String(error),
      },
      { status: 500 }
    );
  }
}



