"use client";

import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { formatDateTime } from "@/lib/utils";
import { Download, ExternalLink } from "lucide-react";

interface Invoice {
  id: string;
  invoiceNumber: string;
  invoiceDate: Date | string;
  dueDate: Date | string;
  total: number | { toNumber(): number };
  currency: string;
  status: string;
  paidAt?: Date | string | null;
  pdfUrl?: string | null;
}

interface InvoiceListProps {
  invoices: Invoice[];
}

export function InvoiceList({ invoices }: InvoiceListProps) {
  if (invoices.length === 0) {
    return (
      <div className="text-center py-8">
        <p className="text-sm text-muted-foreground">Инвойсы не найдены</p>
      </div>
    );
  }

  return (
    <div className="space-y-2">
      {invoices.map((invoice) => (
        <div
          key={invoice.id}
          className="flex items-center justify-between p-3 border rounded-lg hover:bg-muted/50 transition-colors"
        >
          <div className="flex-1">
            <div className="flex items-center gap-2">
              <Link
                href={`/invoices/${invoice.id}`}
                className="font-medium hover:underline"
              >
                {invoice.invoiceNumber}
              </Link>
              <Badge
                variant={
                  invoice.status === "PAID"
                    ? "default"
                    : invoice.status === "SENT"
                    ? "secondary"
                    : invoice.status === "OVERDUE" || invoice.status === "FAILED"
                    ? "destructive"
                    : "outline"
                }
              >
                {invoice.status === "DRAFT" && "Черновик"}
                {invoice.status === "SENT" && "Отправлен"}
                {invoice.status === "PAID" && "Оплачен"}
                {invoice.status === "FAILED" && "Ошибка"}
                {invoice.status === "CANCELED" && "Отменен"}
                {invoice.status === "OVERDUE" && "Просрочен"}
              </Badge>
            </div>
            <div className="text-sm text-muted-foreground mt-1">
              {formatDateTime(invoice.dueDate as Date)} •{" "}
              {(typeof invoice.total === 'number' ? invoice.total : invoice.total.toNumber()).toLocaleString("ru-RU")} {invoice.currency}
            </div>
          </div>
          <div className="flex items-center gap-2">
            {invoice.pdfUrl && (
              <Button variant="ghost" size="sm" asChild>
                <a
                  href={invoice.pdfUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  <Download className="h-4 w-4" />
                </a>
              </Button>
            )}
            <Link href={`/invoices/${invoice.id}`}>
              <Button variant="ghost" size="sm">
                <ExternalLink className="h-4 w-4" />
              </Button>
            </Link>
          </div>
        </div>
      ))}
    </div>
  );
}

