"use client";

import { Suspense } from "react";
import Link from "next/link";
import { Button } from "@/components/ui/button";

// NotFound компонент без поиска params
function NotFoundContent() {
  return (
    <div className="flex flex-col items-center justify-center min-h-[70vh] px-4">
      <div className="text-9xl font-bold text-primary">404</div>
      <h1 className="mt-4 text-3xl font-bold text-center">Страница не найдена</h1>
      <p className="mt-2 text-center text-muted-foreground">
        Извините, мы не можем найти страницу, которую вы ищете.
      </p>
      <div className="mt-8">
        <Link href="/">
          <Button size="lg">Вернуться на главную</Button>
        </Link>
      </div>
    </div>
  );
}

// Обертка с Suspense для гарантии совместимости с Next.js
export default function NotFound() {
  return (
    <Suspense fallback={<NotFoundContent />}>
      <NotFoundContent />
    </Suspense>
  );
} 