import { Metadata } from "next";
import { Suspense } from "react";
import { viewport } from "../viewport";

export { viewport };

export const metadata: Metadata = {
  title: "Вход в систему",
  description: "Вход через Email или Telegram",
};

import LoginPageClient from "@/components/auth/login-page-client";

export default function LoginPage() {
  return (
    <Suspense fallback={<div className="flex items-center justify-center min-h-screen">Загрузка...</div>}>
      <LoginPageClient />
    </Suspense>
  );
} 