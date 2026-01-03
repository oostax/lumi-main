"use client";

import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { formatDateTime } from "@/lib/utils";
import { ExternalLink } from "lucide-react";

interface Payment {
  id: string;
  amount: number | { toNumber(): number };
  currency: string;
  paymentMethod: string;
  status: string;
  paidAt?: Date | string | null;
  createdAt: Date | string;
  transactionId?: string | null;
}

interface PaymentHistoryProps {
  payments: Payment[];
}

export function PaymentHistory({ payments }: PaymentHistoryProps) {
  if (payments.length === 0) {
    return (
      <div className="text-center py-8">
        <p className="text-sm text-muted-foreground">Платежи не найдены</p>
      </div>
    );
  }

  const getPaymentMethodLabel = (method: string) => {
    const labels: Record<string, string> = {
      MANUAL: "Ручной",
      CARD: "Карта",
      BANK_TRANSFER: "Банковский перевод",
      STRIPE: "Stripe",
      YOOKASSA: "ЮKassa",
      CLOUDPAYMENTS: "CloudPayments",
    };
    return labels[method] || method;
  };

  return (
    <div className="space-y-2">
      {payments.map((payment) => (
        <div
          key={payment.id}
          className="flex items-center justify-between p-3 border rounded-lg hover:bg-muted/50 transition-colors"
        >
          <div className="flex-1">
            <div className="flex items-center gap-2">
              <span className="font-medium">
                {(typeof payment.amount === 'number' ? payment.amount : payment.amount.toNumber()).toLocaleString("ru-RU")} {payment.currency}
              </span>
              <Badge
                variant={
                  payment.status === "COMPLETED"
                    ? "default"
                    : payment.status === "PENDING" || payment.status === "PROCESSING"
                    ? "secondary"
                    : payment.status === "FAILED"
                    ? "destructive"
                    : payment.status === "REFUNDED" || payment.status === "PARTIALLY_REFUNDED"
                    ? "outline"
                    : "outline"
                }
              >
                {payment.status === "PENDING" && "Ожидает"}
                {payment.status === "PROCESSING" && "В обработке"}
                {payment.status === "COMPLETED" && "Завершен"}
                {payment.status === "FAILED" && "Ошибка"}
                {payment.status === "REFUNDED" && "Возвращен"}
                {payment.status === "PARTIALLY_REFUNDED" && "Частично возвращен"}
              </Badge>
            </div>
            <div className="text-sm text-muted-foreground mt-1">
              {getPaymentMethodLabel(payment.paymentMethod)} •{" "}
              {payment.paidAt
                ? formatDateTime(payment.paidAt as Date)
                : formatDateTime(payment.createdAt as Date)}
              {payment.transactionId && ` • ${payment.transactionId}`}
            </div>
          </div>
          <Link href={`/payments/${payment.id}`}>
            <ExternalLink className="h-4 w-4 text-muted-foreground hover:text-foreground" />
          </Link>
        </div>
      ))}
    </div>
  );
}

