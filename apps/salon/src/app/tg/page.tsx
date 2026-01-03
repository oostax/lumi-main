"use client";

// @ts-nocheck - отключаем проверку типов для этого файла
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { signIn, useSession } from "next-auth/react";
import { useTelegram } from "@/components/telegram-provider";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { toast } from "sonner";
import { IconBrandTelegram } from "@tabler/icons-react";



export default function TelegramPage() {
  const { data: session, status } = useSession();
  const router = useRouter();
  const { webApp, user } = useTelegram();
  const [loading, setLoading] = useState(false);
  const [phone, setPhone] = useState("");
  const [name, setName] = useState("");
  const [verifying, setVerifying] = useState(false);
  const [verificationCode, setVerificationCode] = useState("");

  // Проверяем состояние авторизации и перенаправляем если нужно
  useEffect(() => {
    // Если пользователь уже авторизован
    if (status === "authenticated" && session?.user) {
      router.push("/appointments");
    }

    // Если есть пользователь Telegram, заполняем его имя
    if (user) {
      setName(`${user.first_name || ""} ${user.last_name || ""}`.trim());
    }
  }, [status, session, router, user]);

  // Обработка авторизации пользователя
  const handleAuth = async () => {
    if (!user) {
      toast.error("Не удалось получить данные пользователя Telegram");
      return;
    }

    if (!phone) {
      toast.error("Введите номер телефона");
      return;
    }

    if (!name) {
      toast.error("Введите ваше имя");
      return;
    }

    setLoading(true);

    try {
      // Предполагаем, что на этом этапе мы уже получили телефон от пользователя через бота
      const response = await fetch('/api/telegram/auth', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          telegramId: user.id.toString(),
          firstName: user.first_name,
          lastName: user.last_name,
          phone,
          name,
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        toast.error(data.error || "Ошибка авторизации");
        return;
      }

      // Если авторизация в API успешна, авторизуемся через NextAuth
      const authResponse = await signIn("credentials", {
        telegramId: user.id.toString(),
        redirect: false,
      });

      if (authResponse?.error) {
        toast.error("Ошибка при входе в систему");
        return;
      }

      // Перенаправляем на страницу записи
      toast.success("Авторизация успешна");
      router.push("/appointments");
    } catch (error) {
      console.error("Ошибка авторизации:", error);
      toast.error("Что-то пошло не так при авторизации");
    } finally {
      setLoading(false);
    }
  };

  // Если статус загружается, показываем спиннер
  if (status === "loading") {
    return (
      <div className="flex h-screen items-center justify-center">
        <Spinner size="lg" />
      </div>
    );
  }

  // Если пользователь не найден в системе, показываем форму регистрации
  return (
    <div className="container max-w-md py-8">
      <Card>
        <CardHeader className="space-y-1">
          <CardTitle className="text-2xl font-bold">Добро пожаловать!</CardTitle>
          <CardDescription>
            Для использования приложения, пожалуйста, укажите свои данные
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid gap-4">
            <div className="grid gap-2">
              <Label htmlFor="name">Ваше имя</Label>
              <Input
                id="name"
                placeholder="Иван Иванов"
                value={name}
                onChange={(e) => setName(e.target.value)}
              />
            </div>

            <div className="grid gap-2">
              <Label htmlFor="phone">Номер телефона</Label>
              <Input
                id="phone"
                placeholder="+7 (XXX) XXX-XX-XX"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
              />
              <p className="text-xs text-muted-foreground">
                Укажите номер телефона для связи и записи
              </p>
            </div>

            {verifying ? (
              <div className="grid gap-2">
                <Label htmlFor="code">Код подтверждения</Label>
                <Input
                  id="code"
                  placeholder="Введите код из сообщения"
                  value={verificationCode}
                  onChange={(e) => setVerificationCode(e.target.value)}
                />
              </div>
            ) : null}

            <Button 
              className="w-full" 
              onClick={handleAuth} 
              disabled={loading}
            >
              {loading ? (
                <>
                  <Spinner className="mr-2 h-4 w-4" />
                  Подождите...
                </>
              ) : (
                <>
                  <IconBrandTelegram className="mr-2 h-4 w-4" />
                  Продолжить
                </>
              )}
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
} 