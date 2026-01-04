"use client";

import Link from "next/link";
import { Button } from "@/components/ui/button";
import { OnboardingForm } from "@/components/onboarding-form";
import { ArrowLeft } from "lucide-react";

export default function OnboardingPage() {
  return (
    <div className="min-h-screen flex flex-col">
      <div className="flex-1 flex items-center justify-center px-4 py-8">
        <div className="w-full max-w-2xl">
          <Link href="/dashboard" className="mb-6 block">
            <Button variant="ghost" size="sm" className="gap-2">
              <ArrowLeft className="w-4 h-4" />
              Назад
            </Button>
          </Link>

          <div className="text-center mb-8">
            <h1 className="text-3xl font-bold tracking-tight">Добавить компанию</h1>
            <p className="text-sm text-muted-foreground mt-2">
              Создание новой компании-клиента
            </p>
          </div>

          <OnboardingForm />
        </div>
      </div>
    </div>
  );
}
