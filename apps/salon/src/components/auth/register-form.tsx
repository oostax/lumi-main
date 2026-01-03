"use client";

import { useState, useEffect, useRef } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { zodResolver } from "@hookform/resolvers/zod";
import { usePathname } from "next/navigation";
import { toast } from "sonner";
import { MANUAL_LOGOUT_KEY } from "@/hooks/use-telegram-auth";
import { signIn } from "next-auth/react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Checkbox } from "@/components/ui/checkbox";
import Link from "next/link";
import { authLogger as logger } from "@/lib/logger";

// Инлайновые стили для предотвращения зума на мобильных устройствах
const noZoomInputStyle = {
  fontSize: '16px', // минимальный размер шрифта, при котором iOS не будет зумить
  touchAction: 'manipulation',
};

// Схема валидации формы
const formSchema = z.object({
  name: z.string().min(2, "Имя должно содержать не менее 2 символов"),
  email: z.string().email("Введите корректный email"),
  password: z.string().min(6, "Пароль должен содержать не менее 6 символов"),
  confirmPassword: z.string().min(6, "Пароль должен содержать не менее 6 символов"),
  phone: z.string().min(10, "Телефон должен содержать не менее 10 цифр"),
  consent: z.boolean().refine(val => val === true, "Необходимо согласие на обработку данных"),
}).refine((data) => data.password === data.confirmPassword, {
  message: "Пароли не совпадают",
  path: ["confirmPassword"],
});

type FormValues = z.infer<typeof formSchema>;

// Компонент формы регистрации
export default function RegisterForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const phoneFromUrl = searchParams?.get("phone") || "";
  const telegramIdFromUrl = searchParams?.get("telegramId") || "";
  const [isLoading, setIsLoading] = useState(false);
  const [verificationCode, setVerificationCode] = useState("");
  const [enteredCode, setEnteredCode] = useState("");
  const [isCodeSent, setIsCodeSent] = useState(false);
  const [isCodeVerified, setIsCodeVerified] = useState(false);
  const [isRequestingCode, setIsRequestingCode] = useState(false);
  const formContainerRef = useRef<HTMLDivElement>(null);

  // Функция для скрытия клавиатуры
  const hideKeyboard = () => {
    if (typeof document !== "undefined") {
      // Используем трюк с активным элементом для скрытия клавиатуры
      const activeElement = document.activeElement as HTMLElement;
      if (activeElement && activeElement.tagName === "INPUT") {
        activeElement.blur();
      }
    }
  };

  // Обработчик клика за пределами полей ввода для скрытия клавиатуры
  const handleBackgroundClick = (e: React.MouseEvent) => {
    const target = e.target as HTMLElement;
    if (target.tagName !== "INPUT" && target.tagName !== "BUTTON") {
      hideKeyboard();
    }
  };

  // Функция для автоматической прокрутки к активному полю ввода
  useEffect(() => {
    const handleFocus = (e: FocusEvent) => {
      if (!formContainerRef.current) return;

      const target = e.target as HTMLElement;
      if (target.tagName === "INPUT") {
        // Добавляем небольшую задержку, чтобы дождаться открытия клавиатуры
        setTimeout(() => {
          // Вычисляем позицию поля ввода относительно видимой области
          const rect = target.getBoundingClientRect();
          const isVisible =
            rect.top >= 0 &&
            rect.bottom <= window.innerHeight;

          // Если поле не полностью видимо, прокручиваем к нему
          if (!isVisible) {
            // Скролл с учетом открывшейся клавиатуры - увеличиваем отступ для мобильных устройств
            const isMobile = window.innerWidth < 768;
            const scrollOffset = isMobile ? 350 : 250; // Больший отступ для мобильных устройств
            const scrollPosition = rect.top - scrollOffset;

            window.scrollTo({
              top: window.scrollY + scrollPosition,
              behavior: 'smooth'
            });
          }
        }, 400); // Увеличиваем задержку для более надежного срабатывания после появления клавиатуры
      }
    };

    // Добавляем обработчик события фокуса
    document.addEventListener('focus', handleFocus, true);

    return () => {
      document.removeEventListener('focus', handleFocus, true);
    };
  }, []);

  // Инициализация формы
  const form = useForm<FormValues>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      name: "",
      email: "",
      phone: phoneFromUrl,
      password: "",
      confirmPassword: "",
      consent: false,
    },
  });

  // Установка номера телефона из URL при загрузке компонента
  useEffect(() => {
    if (phoneFromUrl) {
      form.setValue("phone", phoneFromUrl);
    }
  }, [phoneFromUrl, form]);

  // Запрос кода подтверждения
  const requestVerificationCode = async () => {
    const phone = form.getValues("phone");

    if (!phone || phone.length < 10) {
      toast.error("Введите корректный номер телефона");
      return;
    }

    setIsRequestingCode(true);

    try {
      // Формируем данные запроса
      const requestData: Record<string, string> = { phone };

      // Добавляем telegramId, если он доступен
      if (telegramIdFromUrl) {
        // Убеждаемся, что telegramId это строка
        requestData.telegramId = String(telegramIdFromUrl);
        logger.debug(`Adding telegramId to verification request: ${requestData.telegramId} (type: ${typeof requestData.telegramId})`);
      }

      // Отправляем запрос на сервер
      const response = await fetch("/api/verification/send", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(requestData),
      });

      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.error || "Ошибка при отправке кода");
      }

      const data = await response.json();

      if (data.success) {
        setIsCodeSent(true);

        if (data.sentToTelegram) {
          toast.success("Код подтверждения отправлен в Telegram");
        } else {
          toast.success("Код подтверждения отправлен");
          // Для демонстрации мы получаем код с сервера, только если он не был отправлен в Telegram
          if (data.code) {
            setVerificationCode(data.code);
          }
        }
      } else {
        throw new Error(data.error || "Не удалось отправить код");
      }
    } catch (error) {
      logger.error("Verification code request error:", error);
      toast.error(error instanceof Error ? error.message : "Произошла ошибка при отправке кода");
    } finally {
      setIsRequestingCode(false);
    }
  };

  // Проверка кода подтверждения
  const verifyCode = async () => {
    if (!enteredCode) {
      toast.error("Введите код подтверждения");
      return;
    }

    try {
      // Отправляем запрос на сервер для проверки кода
      const response = await fetch("/api/verification/verify", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          phone: form.getValues("phone"),
          code: enteredCode
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || "Ошибка при проверке кода");
      }

      if (data.verified) {
        setIsCodeVerified(true);
        toast.success("Номер телефона подтвержден");
      } else {
        toast.error(data.error || "Неверный код подтверждения");
      }
    } catch (error) {
      logger.error("Code verification error:", error);
      toast.error(error instanceof Error ? error.message : "Ошибка при проверке кода");
    }
  };

  // Обработка отправки формы
  async function onSubmit(values: FormValues) {
    if (!isCodeVerified) {
      toast.error("Пожалуйста, подтвердите номер телефона");
      return;
    }

    setIsLoading(true);

    try {
      // Формируем данные для регистрации
      const registerData: any = {
        name: values.name,
        email: values.email,
        phone: values.phone,
        password: values.password,
      };

      // Добавляем telegramId, если он доступен
      if (telegramIdFromUrl) {
        // Убеждаемся, что telegramId это строка
        registerData.telegramId = String(telegramIdFromUrl);
        logger.debug(`Adding telegramId to register request: ${registerData.telegramId} (type: ${typeof registerData.telegramId})`);
      }

      const res = await fetch("/api/register", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(registerData),
      });

      if (!res.ok) {
        const error = await res.json();
        throw new Error(error.error || "Ошибка при регистрации");
      }

      toast.success("Регистрация прошла успешно!");

      // Определяем метод входа в зависимости от наличия telegramId
      if (telegramIdFromUrl) {
        // Если есть telegramId, входим через Telegram
        try {
          const telegramStr = String(telegramIdFromUrl);
          logger.debug(`Attempting Telegram auth after registration with telegramId: ${telegramStr}`);

          // Используем client-side signIn напрямую
          const result = await signIn("credentials", {
            telegramId: telegramStr,
            redirect: false
          });

          if (result?.error) {
            logger.error(`Failed to sign in with Telegram after registration: ${result.error}`);
            toast.error("Регистрация успешна, но не удалось выполнить вход автоматически");
            router.push("/login");
            return;
          }

          // Сбрасываем флаг ручного выхода
          if (typeof window !== 'undefined') {
            localStorage.removeItem(MANUAL_LOGOUT_KEY);
          }

          // Сообщаем пользователю об успешной регистрации и входе
          toast.success("Вы успешно вошли в систему!");

          // Перенаправляем на главную страницу после небольшой задержки
          setTimeout(() => {
            router.push("/");
          }, 500);
        } catch (telegramError) {
          logger.error("Error during Telegram login after registration:", telegramError);
          router.push("/login");
        }
      } else {
        // Если нет telegramId, входим через email/пароль
        try {
          const result = await signIn("credentials", {
            email: values.email,
            password: values.password,
            redirect: false
          });

          if (result?.error) {
            logger.error(`Failed to sign in after registration: ${result.error}`);
            toast.error("Регистрация успешна, но не удалось выполнить вход автоматически");
            router.push("/login");
            return;
          }

          // Сообщаем пользователю об успешной регистрации и входе
          toast.success("Вы успешно вошли в систему!");

          // Перенаправляем на главную страницу после небольшой задержки
          setTimeout(() => {
            router.push("/");
          }, 500);
        } catch (loginError) {
          logger.error("Error during login after registration:", loginError);
          toast.error("Регистрация успешна, но не удалось выполнить автоматический вход");
          router.push("/login");
        }
      }
    } catch (error) {
      logger.error("Registration error:", error);
      toast.error(error instanceof Error ? error.message : "Произошла ошибка при регистрации");
      setIsLoading(false);
    }
  }

  return (
    <div className="w-full" onClick={handleBackgroundClick} ref={formContainerRef}>
      <Form {...form}>
        <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
          <FormField
            control={form.control}
            name="name"
            render={({ field }) => (
              <FormItem className="animate-fade-in-up" style={{ animationDelay: "0ms" }}>
                <FormLabel>Имя</FormLabel>
                <FormControl>
                  <Input placeholder="Иван Иванов" {...field} style={noZoomInputStyle} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />

          <FormField
            control={form.control}
            name="email"
            render={({ field }) => (
              <FormItem className="animate-fade-in-up" style={{ animationDelay: "100ms" }}>
                <FormLabel>Email</FormLabel>
                <FormControl>
                  <Input type="email" placeholder="example@example.com" {...field} style={noZoomInputStyle} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />

          <FormField
            control={form.control}
            name="password"
            render={({ field }) => (
              <FormItem className="animate-fade-in-up" style={{ animationDelay: "200ms" }}>
                <FormLabel>Пароль</FormLabel>
                <FormControl>
                  <Input type="password" {...field} style={noZoomInputStyle} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />

          <FormField
            control={form.control}
            name="confirmPassword"
            render={({ field }) => (
              <FormItem className="animate-fade-in-up" style={{ animationDelay: "300ms" }}>
                <FormLabel>Подтверждение пароля</FormLabel>
                <FormControl>
                  <Input type="password" {...field} style={noZoomInputStyle} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />

          <div className="border-t pt-4 animate-fade-in-up" style={{ animationDelay: "400ms" }}>
            <FormField
              control={form.control}
              name="phone"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Телефон</FormLabel>
                  <div className="flex gap-2">
                    <FormControl>
                      <Input
                        type="tel"
                        placeholder="+7 (999) 123-45-67"
                        disabled={phoneFromUrl !== "" || isCodeSent}
                        {...field}
                        style={noZoomInputStyle}
                      />
                    </FormControl>
                    <Button
                      type="button"
                      variant="outline"
                      onClick={requestVerificationCode}
                      disabled={isCodeSent || isRequestingCode || !form.getValues("phone")}
                      className="animate-pulse-once hover:animate-button-glow"
                    >
                      {isRequestingCode ? "Отправка..." : "Подтвердить"}
                    </Button>
                  </div>
                  <FormMessage />
                </FormItem>
              )}
            />

            {isCodeSent && (
              <div className="mt-4 animate-slide-in">
                <Label htmlFor="verification-code">Код подтверждения</Label>
                <div className="flex gap-2 mt-1">
                  <Input
                    id="verification-code"
                    value={enteredCode}
                    onChange={(e) => setEnteredCode(e.target.value)}
                    className={isCodeVerified ? "border-green-500 animate-float" : ""}
                    placeholder="Введите 4-значный код"
                    maxLength={4}
                    disabled={isCodeVerified}
                    onBlur={() => hideKeyboard()}
                    style={noZoomInputStyle}
                  />
                  <Button
                    type="button"
                    variant={isCodeVerified ? "outline" : "default"}
                    onClick={verifyCode}
                    disabled={isCodeVerified || !enteredCode}
                    className={isCodeVerified ? "animate-pulse-once animate-float" : "hover:animate-button-glow"}
                  >
                    {isCodeVerified ? "Подтверждено" : "Проверить"}
                  </Button>
                </div>
                {isCodeVerified && (
                  <p className="text-xs text-green-600 mt-1 animate-fade-in">Телефон успешно подтвержден</p>
                )}
              </div>
            )}
          </div>

          <FormField
            control={form.control}
            name="consent"
            render={({ field }) => (
              <FormItem className="flex flex-row items-start space-x-3 space-y-0 rounded-md p-4 animate-fade-in-up" style={{ animationDelay: "450ms" }}>
                <FormControl>
                  <Checkbox
                    checked={field.value}
                    onCheckedChange={field.onChange}
                  />
                </FormControl>
                <div className="space-y-1 leading-none">
                  <FormLabel>
                    Я согласен на обработку моих персональных данных в соответствии с{" "}
                    <Link href="/privacy" className="text-primary hover:underline" target="_blank">
                      Политикой конфиденциальности
                    </Link>
                    {" "}и принимаю условия{" "}
                    <Link href="/terms" className="text-primary hover:underline" target="_blank">
                      Пользовательского соглашения
                    </Link>
                  </FormLabel>
                  <FormMessage />
                </div>
              </FormItem>
            )}
          />

          <Button
            type="submit"
            className="w-full animate-fade-in hover:animate-button-glow"
            style={{ animationDelay: "500ms" }}
            disabled={isLoading || !isCodeVerified}
          >
            {isLoading ? "Регистрация..." : "Зарегистрироваться"}
          </Button>
        </form>
      </Form>
    </div>
  );
}