// @ts-nocheck - отключаем проверку типов для этого файла
import { Metadata } from "next";
import { Suspense } from "react";
import { viewport } from "../viewport";

export { viewport };

export const metadata: Metadata = {
  title: "Вход в систему",
  description: "Вход через Email или Telegram",
};

import Link from "next/link";
import UserAuthForm from "@/components/auth/user-auth-form";
import { TelegramAuth } from "@/components/auth/telegram-auth";
import { Button } from "@/components/ui/button";
import { IconArrowLeft } from "@tabler/icons-react";
import AuthPageStyle from "@/components/auth-page-style";
import LoginPageClient from "@/components/auth/login-page-client";

export default function LoginPage() {
  return (
    <Suspense fallback={<div className="flex items-center justify-center min-h-screen">Загрузка...</div>}>
      <LoginPageClient />
    </Suspense>
  );
} 