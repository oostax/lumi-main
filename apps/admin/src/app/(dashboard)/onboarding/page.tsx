"use client";

import Link from "next/link";
import { Button } from "@/components/ui/button";
import { OnboardingForm } from "@/components/onboarding-form";
import { ArrowLeft } from "lucide-react";

export default function OnboardingPage() {
  return (
    <div className="space-y-6">
      <div>
        <Link href="/dashboard">
          <Button variant="ghost" size="sm" className="mb-4 gap-2">
            <ArrowLeft className="w-4 h-4" />
            Назад
          </Button>
        </Link>
        <h1 className="text-3xl font-bold tracking-tight">Добавить компанию</h1>
        <p className="text-sm text-muted-foreground mt-1">
          Создание новой компании-клиента в системе
        </p>
      </div>

      <OnboardingForm />
    </div>
  );
}
