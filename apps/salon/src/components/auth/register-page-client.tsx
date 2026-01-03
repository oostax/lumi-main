"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import UserAuthForm from "@/components/auth/user-auth-form";
import { TelegramAuth } from "@/components/auth/telegram-auth";
import { Button } from "@/components/ui/button";
import { IconArrowLeft } from "@tabler/icons-react";
import AuthPageStyle from "@/components/auth-page-style";
import { useTelegram } from "@/components/telegram-provider";
import { isTelegramWebApp } from "@/lib/telegram";
import { useTelegramAutoAuth } from "@/components/telegram-auto-auth";
import { Spinner } from "@/components/ui/spinner";
import { MANUAL_LOGOUT_KEY } from "@/hooks/use-telegram-auth";
import RegisterForm from "@/components/auth/register-form";

export default function RegisterPageClient() {
  const { isAutoAuthInProgress, isAutoAuthAttempted } = useTelegramAutoAuth();
  const { isInTelegram: contextIsInTelegram } = useTelegram();
  const [isInTelegram, setIsInTelegram] = useState(false);
  const [manualLogout, setManualLogout] = useState(false);
  
  useEffect(() => {
    // Check for manual logout flag on component mount
    const logoutFlag = localStorage.getItem(MANUAL_LOGOUT_KEY) === "true";
    setManualLogout(logoutFlag);
    
    // Надежная двойная проверка для определения Telegram окружения
    const isTelegramApp = isTelegramWebApp();
    setIsInTelegram(isTelegramApp && contextIsInTelegram);
  }, [contextIsInTelegram]);

  // Only show loading if we're in Telegram and auto-auth is in progress and there was no manual logout
  if (isInTelegram && isAutoAuthInProgress && !manualLogout) {
    return (
      <div className="flex flex-col items-center justify-center min-h-screen">
        <Spinner size="lg" />
        <p className="mt-4 text-sm text-muted-foreground">Проверка авторизации...</p>
      </div>
    );
  }

  return (
    <>
      <div className="pt-4 pl-4 pb-0 w-full md:max-w-lg mx-auto animate-fade-in" style={{ animationDuration: "0.5s" }}>
        <Link href="/" className="inline-block">
          <Button variant="outline" size="sm" className="animate-slide-in hover:animate-shake">
            <IconArrowLeft className="h-4 w-4 mr-1" />
            Назад
          </Button>
        </Link>
      </div>
      
      <AuthPageStyle type="register" title="Создание аккаунта">
        <div className="grid gap-4 py-2">
          <RegisterForm />
        </div>

        <div className="relative my-2 mt-4 animate-fade-in" style={{ animationDelay: "600ms" }}>
          <div className="absolute inset-0 flex items-center">
            <span className="w-full border-t" />
          </div>
          <div className="relative flex justify-center text-xs uppercase">
            <span className="bg-background px-2 text-muted-foreground translate-y-1 hover:animate-float">   
              или
            </span>
          </div>
        </div>

        <div className="flex justify-center animate-fade-in-up" style={{ animationDelay: "700ms" }}>
          {/* Показываем компонент TelegramAuth */}
          <TelegramAuth />
        </div>

        <p className="mt-4 px-8 text-center text-sm text-muted-foreground animate-fade-in" style={{ animationDelay: "800ms" }}>
          Уже есть аккаунт?{" "}
          <Link
            href="/login"
            className="underline underline-offset-4 hover:text-primary hover:animate-float"
          >
            Войти
          </Link>
        </p>
      </AuthPageStyle>
    </>
  );
} 