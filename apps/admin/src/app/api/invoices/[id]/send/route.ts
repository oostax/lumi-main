import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { InvoiceService } from "@/lib/invoice-service";

/**
 * POST /api/invoices/[id]/send
 * Отправить инвойс на email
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
    const invoiceService = new InvoiceService();
    await invoiceService.sendInvoiceEmail(id);

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Error sending invoice:", error);
    return NextResponse.json(
      {
        error: "Failed to send invoice",
        details: error instanceof Error ? error.message : String(error),
      },
      { status: 500 }
    );
  }
}



