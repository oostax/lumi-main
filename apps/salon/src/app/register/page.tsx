// @ts-nocheck - отключаем проверку типов для этого файла
import { Metadata } from "next";
import { Suspense } from "react";
import { viewport } from "../viewport";

export { viewport };

export const metadata: Metadata = {
  title: "Регистрация",
  description: "Создайте свой аккаунт",
};

import RegisterPageClient from "@/components/auth/register-page-client";

export default function RegisterPage() {
  return (
    <Suspense fallback={<div className="flex items-center justify-center min-h-screen">Загрузка...</div>}>
      <RegisterPageClient />
    </Suspense>
  );
} 