"use client";

import { useState } from "react";
import { signIn } from "next-auth/react";
import { useRouter, useSearchParams } from "next/navigation";
import { z } from "zod";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import Link from "next/link";

const formSchema = z.object({
  email: z.string().email({
    message: "Введите корректный email адрес",
  }),
  password: z.string().min(6, {
    message: "Пароль должен быть не менее 6 символов",
  }),
});

type FormValues = z.infer<typeof formSchema>;

export default function UserAuthForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const callbackUrl = searchParams?.get("callbackUrl") || "/";
  const [isLoading, setIsLoading] = useState(false);

  const form = useForm<FormValues>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      email: "",
      password: "",
    },
  });

  async function onSubmit(data: FormValues) {
    setIsLoading(true);

    try {
      const response = await signIn("credentials", {
        email: data.email,
        password: data.password,
        redirect: false,
      });

      if (response?.error) {
        toast.error(response.error);
        setIsLoading(false);
        return;
      }

      // После успешной авторизации проверяем роль пользователя
      const roleResponse = await fetch('/api/users/role', {
        method: 'GET',
        headers: {
          'Content-Type': 'application/json',
        },
      });

      const roleData = await roleResponse.json();
      
      if (roleResponse.ok && roleData.role) {
        // Определяем URL для редиректа в зависимости от роли
        let targetUrl = callbackUrl;
        
        // Если callbackUrl не указан или это корневой URL, используем роль-специфичный URL
        if (!callbackUrl || callbackUrl === '/') {
          if (roleData.role === 'ADMIN') {
            targetUrl = '/admin';
          } else if (roleData.role === 'EMPLOYEE') {
            targetUrl = '/employee-dashboard';
          } else {
            targetUrl = '/';
          }
        }
        
        // Добавляем небольшую задержку перед редиректом
        await new Promise(resolve => setTimeout(resolve, 500));
        
        router.push(targetUrl);
        router.refresh();
        toast.success("Успешный вход");
      } else {
        // Если не удалось определить роль, идем на дефолтный URL
        router.push(callbackUrl);
        router.refresh();
        toast.success("Успешный вход");
      }
    } catch (error) {
      toast.error("Что-то пошло не так");
      console.error(error);
      setIsLoading(false);
    }
  }

  return (
    <div className="grid gap-6">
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
          <FormField
            control={form.control}
            name="password"
            render={({ field }) => (
              <FormItem>
                <div className="flex items-center justify-between">
                  <FormLabel>Пароль</FormLabel>
                  <Link
                    href="/forgot-password"
                    className="text-sm text-muted-foreground hover:text-primary"
                  >
                    Забыли пароль?
                  </Link>
                </div>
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
          <Button className="w-full" type="submit" disabled={isLoading}>
            {isLoading ? "Вход..." : "Войти"}
          </Button>
        </form>
      </Form>
    </div>
  );
} 