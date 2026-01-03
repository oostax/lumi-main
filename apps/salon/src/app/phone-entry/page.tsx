// @ts-nocheck - отключаем проверку типов для этого файла
import { Metadata } from "next";
import { Suspense } from "react";
import { auth } from "@/lib/auth";
import { redirect } from "next/navigation";
import PhoneEntryForm from "@/app/phone-entry/phone-entry-form";

export const metadata: Metadata = {
  title: "Ввод номера телефона",
  description: "Укажите номер телефона для завершения регистрации",
};

export default async function PhoneEntryPage() {
  // Check authentication status
  const session = await auth();
  
  // If user is not authenticated, redirect to login
  if (!session?.user) {
    redirect("/login");
  }
  
  // Make sure user ID exists and is a string
  const userId = session.user.id || "";
  
  // If no user ID, redirect to login as this is an error state
  if (!userId) {
    redirect("/login?error=missing_user_id");
  }
  
  return (
    <Suspense fallback={<div className="flex items-center justify-center min-h-screen">Загрузка...</div>}>
      <div className="container mx-auto px-4 py-8">
        <div className="max-w-md mx-auto bg-card rounded-lg shadow-lg p-6">
          <h1 className="text-2xl font-bold mb-6 text-center">Ввод номера телефона</h1>
          <p className="text-muted-foreground mb-4 text-center">
            Пожалуйста, введите номер телефона для завершения регистрации
          </p>
          <p className="text-muted-foreground mb-6 text-center text-amber-500 font-medium">
            Для завершения регистрации необходимо указать номер телефона
          </p>
          <p className="text-muted-foreground mb-6 text-center text-blue-500 font-medium">
            Номер телефона обязателен для записи на услуги в нашем салоне
          </p>
          
          <PhoneEntryForm userId={userId} />
        </div>
      </div>
    </Suspense>
  );
} 