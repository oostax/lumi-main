"use client";

// @ts-nocheck - отключаем проверку типов для этого файла
import { useState } from "react";
import { useRouter } from "next/navigation";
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
import { ArrowLeft, Copy, ExternalLink } from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";

const formSchema = z.object({
  email: z.string().email({
    message: "Пожалуйста, введите корректный email адрес",
  }),
});

type FormValues = z.infer<typeof formSchema>;

export default function ForgotPasswordPage() {
  const router = useRouter();
  const [isLoading, setIsLoading] = useState(false);
  const [success, setSuccess] = useState(false);
  const [resetLink, setResetLink] = useState<string | null>(null);

  const form = useForm<FormValues>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      email: "",
    },
  });

  async function onSubmit(values: FormValues) {
    setIsLoading(true);

    try {
      const response = await fetch("/api/password-reset/request", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ email: values.email }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || "Произошла ошибка. Пожалуйста, попробуйте позже.");
      }

      setSuccess(true);
      
      // Сохраняем ссылку для сброса пароля, если она есть (только в режиме разработки)
      if (data.resetLink) {
        setResetLink(data.resetLink);
      }
      
      toast.success("Инструкции по восстановлению пароля отправлены на ваш email");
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

  // Функция для копирования ссылки в буфер обмена
  const copyToClipboard = (text: string) => {
    navigator.clipboard.writeText(text)
      .then(() => toast.success("Ссылка скопирована в буфер обмена"))
      .catch(() => toast.error("Не удалось скопировать ссылку"));
  };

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
          <CardTitle className="text-xl">Восстановление пароля</CardTitle>
          <CardDescription>
            Введите email адрес, связанный с вашей учетной записью, и мы отправим ссылку для сброса пароля.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {success ? (
            <div className="space-y-4">
              <div className="bg-green-50 p-4 rounded-md border border-green-100">
                <h3 className="text-green-800 font-medium">Запрос отправлен!</h3>
                <p className="text-green-700 text-sm mt-1">
                  Если учетная запись с указанным email существует, мы отправили инструкции 
                  по восстановлению пароля. Пожалуйста, проверьте свою почту.
                </p>
              </div>
              
              {resetLink && (
                <Alert className="mt-4">
                  <AlertTitle className="flex items-center">
                    Тестовая ссылка для сброса пароля
                  </AlertTitle>
                  <AlertDescription className="space-y-2 mt-2">
                    <p className="text-sm">
                      Это режим разработки. Используйте эту ссылку для тестирования сброса пароля:
                    </p>
                    <div className="flex items-center justify-between bg-secondary p-2 rounded text-xs overflow-hidden">
                      <div className="truncate mr-2">{resetLink}</div>
                      <div className="flex space-x-1">
                        <Button 
                          variant="ghost" 
                          size="icon" 
                          className="h-6 w-6"
                          onClick={() => copyToClipboard(resetLink)}
                        >
                          <Copy className="h-3 w-3" />
                        </Button>
                        <Button 
                          variant="ghost" 
                          size="icon" 
                          className="h-6 w-6"
                          asChild
                        >
                          <Link href={resetLink} target="_blank">
                            <ExternalLink className="h-3 w-3" />
                          </Link>
                        </Button>
                      </div>
                    </div>
                  </AlertDescription>
                </Alert>
              )}
            </div>
          ) : (
            <Form {...form}>
              <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
                <FormField
                  control={form.control}
                  name="email"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Email</FormLabel>
                      <FormControl>
                        <Input
                          placeholder="example@example.com"
                          type="email"
                          disabled={isLoading}
                          {...field}
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <Button
                  className="w-full"
                  type="submit"
                  disabled={isLoading}
                >
                  {isLoading ? "Отправка..." : "Восстановить пароль"}
                </Button>
              </form>
            </Form>
          )}
        </CardContent>
        <CardFooter className="flex justify-center">
          <div className="text-sm text-muted-foreground">
            Вспомнили пароль?{" "}
            <Link href="/login" className="text-primary hover:underline">
              Войти
            </Link>
          </div>
        </CardFooter>
      </Card>
    </div>
  );
} 