"use client";

// @ts-nocheck - отключаем проверку типов для этого файла
import { useState, useEffect, Suspense } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { z } from "zod";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { toast } from "sonner";
import Link from "next/link";

import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { AlertCircle, ArrowLeft, CheckCircle2 } from "lucide-react";

const formSchema = z.object({
  password: z.string().min(6, {
    message: "Пароль должен содержать не менее 6 символов",
  }),
  confirmPassword: z.string().min(6, {
    message: "Пароль должен содержать не менее 6 символов",
  }),
}).refine((data) => data.password === data.confirmPassword, {
  message: "Пароли не совпадают",
  path: ["confirmPassword"],
});

type FormValues = z.infer<typeof formSchema>;

function ResetPasswordContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [token, setToken] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [success, setSuccess] = useState(false);
  const [isValidToken, setIsValidToken] = useState<boolean | null>(null);
  const [isValidating, setIsValidating] = useState(true);

  useEffect(() => {
    const token = searchParams?.get("token") || null;
    setToken(token);

    // Валидируем токен
    if (token) {
      validateToken(token);
    } else {
      setIsValidToken(false);
      setIsValidating(false);
    }
  }, [searchParams]);

  const validateToken = async (token: string) => {
    try {
      const response = await fetch(`/api/password-reset/validate-token?token=${token}`);
      
      if (response.ok) {
        setIsValidToken(true);
      } else {
        setIsValidToken(false);
      }
    } catch (error) {
      setIsValidToken(false);
    } finally {
      setIsValidating(false);
    }
  };

  const form = useForm<FormValues>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      password: "",
      confirmPassword: "",
    },
  });

  async function onSubmit(values: FormValues) {
    if (!token) return;
    
    setIsLoading(true);

    try {
      const response = await fetch("/api/password-reset/reset", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ 
          token, 
          password: values.password 
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || "Не удалось сбросить пароль. Попробуйте позже.");
      }

      setSuccess(true);
      toast.success("Ваш пароль был успешно изменен!");
    } catch (error) {
      if (error instanceof Error) {
        toast.error(error.message);
      } else {
        toast.error("Произошла ошибка. Пожалуйста, попробуйте позже.");
      }
    } finally {
      setIsLoading(false);
    }
  }

  // Отображение информации о состоянии загрузки
  if (isValidating) {
    return (
      <div className="container flex h-screen max-w-md items-center justify-center">
        <Card className="w-full">
          <CardHeader>
            <CardTitle className="text-xl">Проверка ссылки</CardTitle>
            <CardDescription>
              Пожалуйста, подождите. Мы проверяем ссылку для сброса пароля...
            </CardDescription>
          </CardHeader>
          <CardContent className="flex justify-center py-6">
            <div className="animate-pulse flex items-center">
              <div className="h-4 w-4 bg-blue-200 rounded-full mr-2"></div>
              <div className="h-4 w-32 bg-blue-100 rounded"></div>
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  // Отображение ошибки если токен недействителен
  if (!isValidToken) {
    return (
      <div className="container flex h-screen max-w-md items-center justify-center">
        <Card className="w-full">
          <CardHeader>
            <CardTitle className="text-xl">Недействительная ссылка</CardTitle>
            <CardDescription>
              Ссылка для сброса пароля недействительна или истекла.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Alert variant="destructive">
              <AlertCircle className="h-4 w-4" />
              <AlertTitle>Ошибка</AlertTitle>
              <AlertDescription>
                Возможно, вы уже использовали эту ссылку или срок её действия истек.
                Пожалуйста, запросите новую ссылку для сброса пароля.
              </AlertDescription>
            </Alert>
          </CardContent>
          <CardFooter className="flex justify-center">
            <Button asChild>
              <Link href="/forgot-password">Запросить новую ссылку</Link>
            </Button>
          </CardFooter>
        </Card>
      </div>
    );
  }

  // Отображение формы сброса пароля
  return (
    <div className="container flex h-screen max-w-md items-center justify-center">
      <Card className="w-full">
        <CardHeader>
          <div className="flex items-center mb-2">
            <Link href="/login">
              <Button variant="ghost" size="sm" className="gap-1">
                <ArrowLeft className="h-4 w-4" />
                Назад к входу
              </Button>
            </Link>
          </div>
          <CardTitle className="text-xl">Изменение пароля</CardTitle>
          <CardDescription>
            Создайте новый пароль для вашей учетной записи.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {success ? (
            <div className="bg-green-50 p-4 rounded-md border border-green-100">
              <div className="flex items-center mb-2">
                <CheckCircle2 className="h-5 w-5 text-green-600 mr-2" />
                <h3 className="text-green-800 font-medium">Успешно!</h3>
              </div>
              <p className="text-green-700 text-sm">
                Ваш пароль был успешно изменен. Теперь вы можете войти с новым паролем.
              </p>
              <div className="mt-4">
                <Button asChild>
                  <Link href="/login">Перейти к входу</Link>
                </Button>
              </div>
            </div>
          ) : (
            <Form {...form}>
              <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
                <FormField
                  control={form.control}
                  name="password"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Новый пароль</FormLabel>
                      <FormControl>
                        <Input
                          placeholder="••••••••"
                          type="password"
                          disabled={isLoading}
                          {...field}
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="confirmPassword"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Подтвердите пароль</FormLabel>
                      <FormControl>
                        <Input
                          placeholder="••••••••"
                          type="password"
                          disabled={isLoading}
                          {...field}
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <Button type="submit" className="w-full" disabled={isLoading}>
                  {isLoading ? "Обработка..." : "Изменить пароль"}
                </Button>
              </form>
            </Form>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

// Loading fallback for Suspense
function ResetPasswordLoading() {
  return (
    <div className="container flex h-screen max-w-md items-center justify-center">
      <Card className="w-full">
        <CardHeader>
          <CardTitle className="text-xl">Загрузка...</CardTitle>
          <CardDescription>
            Пожалуйста, подождите...
          </CardDescription>
        </CardHeader>
        <CardContent className="flex justify-center py-6">
          <div className="animate-pulse flex items-center">
            <div className="h-4 w-4 bg-blue-200 rounded-full mr-2"></div>
            <div className="h-4 w-32 bg-blue-100 rounded"></div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}



export default function ResetPasswordPage() {
  return (
    <Suspense fallback={<ResetPasswordLoading />}>
      <ResetPasswordContent />
    </Suspense>
  );
} 