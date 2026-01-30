import { PromoCodesClient } from "@/components/admin/promo-codes/promo-codes-client";
import { Metadata } from "next";

import { viewport } from "../../viewport";

export { viewport };

export const metadata: Metadata = {
  title: "Управление промокодами | Панель администратора",
  description: "Управление промокодами в системе.",
};

export default function PromoCodesPage() {
  return (
    <div className="flex-1 space-y-4 p-4 md:p-8 pt-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-3xl font-bold tracking-tight">Промокоды</h2>
          <p className="text-muted-foreground">
            Управление промокодами и скидками для клиентов
          </p>
        </div>
      </div>

      <div className="grid gap-4">
        <PromoCodesClient />
      </div>
    </div>
  );
} 