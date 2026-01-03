"use client";

import { useEffect, useState, useRef } from "react";
import { signIn } from "next-auth/react";
import { Button } from "@/components/ui/button";
import { useRouter, useSearchParams } from "next/navigation";
import { toast } from "sonner";
import { IconBrandTelegram } from "@tabler/icons-react";
import { isTelegramWebApp, getTelegramWebApp, TelegramWebApp } from "@/lib/telegram";
import { useTelegram } from "@/components/telegram-provider";
import Script from "next/script";
import { Spinner } from "@/components/ui/spinner";
import { MANUAL_LOGOUT_KEY } from "@/hooks/use-telegram-auth";

export function TelegramAuth() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const callbackUrl = searchParams?.get("callbackUrl") || "/";
  const [isLoading, setIsLoading] = useState(false);
  const [isTelegramApp, setIsTelegramApp] = useState(false);
  const [telegramInfo, setTelegramInfo] = useState<any>(null);
  const [phoneNumber, setPhoneNumber] = useState<string | null>(null);
  const [scriptLoaded, setScriptLoaded] = useState(false);
  const telegramContext = useTelegram();
  const initAttempted = useRef(false);
  const [isAuthInProgress, setIsAuthInProgress] = useState(false);
  const [autoAuthAttempted, setAutoAuthAttempted] = useState(true);
  const [showingButtonsAfterAutoAuthFail, setShowingButtonsAfterAutoAuthFail] = useState(true);
  const [isCheckingAutoAuth, setIsCheckingAutoAuth] = useState(false);
  const [manualLogout, setManualLogout] = useState(false);

  // Обработчик загрузки скрипта Telegram WebApp
  const handleScriptLoad = () => {
    console.log("Telegram WebApp script loaded inside component");
    setScriptLoaded(true);
    initializeTelegramWebApp();
  };

  // Принудительное разворачивание в полноэкранный режим
  const forceFullScreen = () => {
    console.log("Forcing fullscreen mode");
    if (window.Telegram?.WebApp) {
      console.log("Calling WebApp.expand()");
      window.Telegram.WebApp.expand();
      
      // Пробуем использовать новый метод requestFullscreen, если доступен
      if (window.Telegram.WebApp.requestFullscreen) {
        console.log("Calling WebApp.requestFullscreen()");
        const result = window.Telegram.WebApp.requestFullscreen(true);
        console.log("RequestFullscreen result:", result);
      }
      
      // Отключаем вертикальные свайпы, если метод доступен
      if (window.Telegram.WebApp.disableVerticalSwipes) {
        console.log("Calling WebApp.disableVerticalSwipes()");
        window.Telegram.WebApp.disableVerticalSwipes();
      }
    } else {
      console.log("Telegram WebApp not available, using context");
      telegramContext.expand();
      telegramContext.requestFullscreen();
    }
  };

  // Инициализация Telegram Web App
  const initializeTelegramWebApp = () => {
    if (initAttempted.current) {
      console.log("WebApp initialization already attempted");
      return;
    }

    initAttempted.current = true;
    console.log("Initializing Telegram WebApp");
    
    // Проверяем наличие Telegram WebApp при запуске
    try {
      // Проверяем доступность Telegram WebApp API
      if (typeof window !== "undefined") {
        if (isTelegramWebApp()) {
          console.log("In Telegram environment");
          setIsTelegramApp(true);
          
          // Пытаемся получить объект WebApp
          const app = getTelegramWebApp();
          
          if (app) {
            console.log("Telegram WebApp found directly, version:", app.version);
            
            // Собираем данные о WebApp
            setTelegramInfo({
              version: app.version,
              platform: app.platform,
              initData: app.initData,
              initDataUnsafe: app.initDataUnsafe,
              colorScheme: app.colorScheme,
              viewportHeight: app.viewportHeight,
              viewportStableHeight: app.viewportStableHeight
            });
            
            // Проверяем наличие пользовательских данных
            if (app.initDataUnsafe?.user) {
              console.log("User data available:", app.initDataUnsafe.user);
              
              // Проверяем, есть ли у пользователя номер телефона в данных
              if (app.initDataUnsafe.user.phone_number) {
                console.log("Phone number found in user data:", app.initDataUnsafe.user.phone_number);
                setPhoneNumber(app.initDataUnsafe.user.phone_number);
              }
            } else {
              console.log("No user data in initDataUnsafe");
            }
            
            // Инициализация WebApp
            console.log("Calling WebApp.ready()");
            app.ready();
            
            // Вызываем expand() для активации полноэкранного режима
            forceFullScreen();
            
            // Добавляем обработчики событий для поддержания полноэкранного режима
            const keepFullScreen = () => forceFullScreen();
            
            window.addEventListener('touchstart', keepFullScreen);
            window.addEventListener('click', keepFullScreen);
            window.addEventListener('scroll', keepFullScreen);
            
            // Повторно вызываем через интервал для дополнительной надежности
            const interval = setInterval(forceFullScreen, 1000);
            
            // Очищаем обработчики при размонтировании компонента
            return () => {
              window.removeEventListener('touchstart', keepFullScreen);
              window.removeEventListener('click', keepFullScreen);
              window.removeEventListener('scroll', keepFullScreen);
              clearInterval(interval);
            };
          } else {
            console.log("Telegram WebApp not found, attempting to load script");
            
            // Загружаем скрипт вручную
            const script = document.createElement('script');
            script.src = 'https://telegram.org/js/telegram-web-app.js';
            script.async = true;
            script.onload = () => {
              console.log("WebApp script loaded manually");
              if (window.Telegram?.WebApp) {
                window.Telegram.WebApp.ready();
                console.log("WebApp.ready() called after manual script load");
                initTelegramWebApp(); // Повторная инициализация
              }
            };
            
            // Добавляем скрипт в документ, если он еще не загружен
            const existingScript = document.querySelector('script[src*="telegram-web-app.js"]');
            if (!existingScript) {
              document.head.appendChild(script);
            }
          }
        } else {
          console.log("Not running in Telegram WebApp environment");
        }
      }
    } catch (error) {
      console.error("Error initializing Telegram WebApp:", error);
    }
  };

  // Функция для инициализации после ручной загрузки скрипта
  const initTelegramWebApp = () => {
    try {
      if (window.Telegram?.WebApp) {
        const app = window.Telegram.WebApp;
        setIsTelegramApp(true);
        
        // Обновляем информацию
        setTelegramInfo({
          version: app.version,
          platform: app.platform,
          initData: app.initData,
          initDataUnsafe: app.initDataUnsafe,
          colorScheme: app.colorScheme,
          viewportHeight: app.viewportHeight,
          viewportStableHeight: app.viewportStableHeight
        });
        
        // Если есть данные пользователя, включая номер телефона
        if (app.initDataUnsafe?.user?.phone_number) {
          setPhoneNumber(app.initDataUnsafe.user.phone_number);
        }
        
        // Инициализируем WebApp
        app.ready();
        forceFullScreen();
      }
    } catch (error) {
      console.error("Error in initTelegramWebApp:", error);
    }
  };
  
  // Проверка, открыто ли приложение в Telegram при монтировании компонента
  useEffect(() => {
    console.log("TelegramAuth component mounted");
    
    // Инициализация при монтировании
    initializeTelegramWebApp();
    
    // Подписываемся на событие видимости страницы для повторной инициализации
    // когда пользователь возвращается на страницу
    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        console.log("Page became visible, re-initializing");
        initAttempted.current = false; // Сбрасываем флаг, чтобы попытаться снова
        initializeTelegramWebApp();
      }
    };
    
    document.addEventListener('visibilitychange', handleVisibilityChange);
    
    // Автоматическая попытка авторизации, если номер телефона уже есть
    const autoAuthTimer = setTimeout(() => {
      if (phoneNumber && isTelegramApp && !isAuthInProgress) {
        console.log("Auto auth with existing phone number:", phoneNumber);
        handleTelegramAuth(phoneNumber);
      }
    }, 500);
    
    return () => {
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      clearTimeout(autoAuthTimer);
    };
  }, [phoneNumber, isTelegramApp, isAuthInProgress]);

  // Check for manual logout on component mount
  useEffect(() => {
    if (typeof window !== 'undefined') {
      const logoutFlag = localStorage.getItem(MANUAL_LOGOUT_KEY) === "true";
      setManualLogout(logoutFlag);
      
      // If the user manually logged out, skip auto auth checks
      if (logoutFlag) {
        setIsCheckingAutoAuth(false);
        setAutoAuthAttempted(true);
        setShowingButtonsAfterAutoAuthFail(true);
      }
    }
  }, []);

  // Эффект для проверки и автоматической авторизации пользователя
  useEffect(() => {
    const checkAutoAuth = async () => {
      // Check if we're on the registration page
      const isRegistrationPage = window.location.pathname.includes('/register');
      
      // Skip auto-auth on registration page
      if (isRegistrationPage) {
        console.log("On registration page, skipping auto auth");
        setIsCheckingAutoAuth(false);
        setAutoAuthAttempted(true);
        setShowingButtonsAfterAutoAuthFail(true);
        return;
      }
      
      // Skip if we're not in the Telegram app or if auto auth was already attempted
      if (!isTelegramApp || autoAuthAttempted || initAttempted.current || !telegramContext.user) {
        setIsCheckingAutoAuth(false);
        setAutoAuthAttempted(true);
        return;
      }

      // Check if the user manually logged out
      const manualLogout = localStorage.getItem(MANUAL_LOGOUT_KEY) === "true";
      if (manualLogout) {
        console.log("User manually logged out, skipping auto auth");
        setIsCheckingAutoAuth(false);
        setAutoAuthAttempted(true);
        setShowingButtonsAfterAutoAuthFail(true);
        return;
      }
      
      console.log("Checking auto auth for Telegram user");
      
      setIsCheckingAutoAuth(true);
      setAutoAuthAttempted(true);
      setIsLoading(true);

      try {
        const userData = telegramContext.user;
        console.log("Checking if user exists with telegramId:", userData.id);
        
        const checkResponse = await fetch(`/api/telegram/auth?telegramId=${userData.id}`);
        
        if (checkResponse.ok) {
          console.log("User exists, performing auto sign-in");
          
          const signInResult = await signIn("credentials", {
            telegramId: userData.id.toString(),
            redirect: false
          });
          
          if (signInResult?.error) {
            console.error("Auto sign-in error:", signInResult.error);
            setShowingButtonsAfterAutoAuthFail(true);
          } else {
            console.log("Auto sign-in successful");
          }
        } else {
          console.log("User not found in auto sign-in check");
          setShowingButtonsAfterAutoAuthFail(true);
        }
      } catch (error) {
        console.error("Error during auto sign-in check:", error);
        setShowingButtonsAfterAutoAuthFail(true);
      } finally {
        setIsLoading(false);
        setIsCheckingAutoAuth(false);
      }
    };

    if (telegramContext.isInTelegram) {
      checkAutoAuth();
    } else {
      setIsCheckingAutoAuth(false);
    }
  }, [telegramContext]);

  // Обновленная функция запроса номера телефона по стандарту Telegram
  const requestPhoneNumber = () => {
    console.log("Requesting phone number");
    setIsLoading(true);
    
    if (!isTelegramApp) {
      toast.error("Функция доступна только в Telegram");
      setIsLoading(false);
      return;
    }
    
    // Прямое обращение к window.Telegram.WebApp
    if (window.Telegram?.WebApp) {
      const WebApp = window.Telegram.WebApp;
      
      // Новый метод с использованием PopUp
      try {
        // Сначала пробуем использовать стандартный метод requestContact если он доступен
        if (WebApp.requestContact) {
          console.log("Using native WebApp.requestContact()");
          
          WebApp.requestContact((success: boolean, data?: any) => {
            console.log("Contact request result:", success);
            console.log("Contact data:", data);
            
            if (success && data) {
              // Обработка полученных данных контакта
              let userPhone = null;
              
              try {
                // Анализируем полученные данные
                if (data.phone_number) {
                  userPhone = data.phone_number;
                } else if (data.contact && data.contact.phone_number) {
                  userPhone = data.contact.phone_number;
                }
                
                if (userPhone) {
                  console.log("Phone number received:", userPhone);
                  setPhoneNumber(userPhone);
                  checkUserExistsAndAuth(userPhone);
                  return;
                }
              } catch (err) {
                console.error("Error extracting phone number:", err);
              }
            }
            
            // Если метод не сработал или данные не получены, используем альтернативный метод
            usePopupMethodForPhone();
          });
        } else {
          // Если метод requestContact не доступен, используем альтернативный метод
          console.log("WebApp.requestContact not available, using alternative method");
          usePopupMethodForPhone();
        }
      } catch (error) {
        console.error("Error in requestContact:", error);
        usePopupMethodForPhone();
      }
    } else {
      console.log("WebApp not available");
      toast.error("Не удалось инициализировать Telegram WebApp");
      setIsLoading(false);
    }
  };
  
  // Альтернативный метод запроса номера телефона через ShowPopup
  const usePopupMethodForPhone = () => {
    console.log("Using popup method for phone number");
    
    try {
      const WebApp = window.Telegram?.WebApp;
      
      if (!WebApp) {
        toast.error("Telegram WebApp не доступен");
        setIsLoading(false);
        return;
      }
      
      // Получаем ID пользователя из Telegram WebApp
      const userData = WebApp.initDataUnsafe?.user;
      if (userData && userData.id) {
        // Сразу запрашиваем номер из webhook, минуя промежуточные диалоги
        getPhoneFromWebhook(userData.id);
      } else if (WebApp.MainButton) {
        // Если данные пользователя не доступны, используем кнопку
        WebApp.MainButton.setText('Получить контакт');
        WebApp.MainButton.show();
        WebApp.MainButton.onClick(() => {
          // Пробуем получить ID пользователя повторно
          const user = WebApp.initDataUnsafe?.user;
          if (user && user.id) {
            getPhoneFromWebhook(user.id);
          } else {
            toast.error("Не удалось идентифицировать пользователя");
            setIsLoading(false);
          }
        });
      } else {
        toast.error("Не удается запросить номер телефона");
        setIsLoading(false);
      }
    } catch (error) {
      console.error("Error in usePopupMethodForPhone:", error);
      toast.error("Ошибка при запросе номера телефона");
      setIsLoading(false);
    }
  };

  // Функция для получения номера телефона из webhook по telegramId
  const getPhoneFromWebhook = async (telegramId?: number) => {
    if (!telegramId) {
      toast.error("Не удалось идентифицировать пользователя Telegram");
      setIsLoading(false);
      return;
    }
    
    // Убеждаемся, что telegramId это строка
    const telegramIdStr = String(telegramId);
    console.log(`Getting phone from webhook for telegramId: ${telegramIdStr} (type: ${typeof telegramIdStr})`);
    
    // Показываем уведомление о попытке получения номера
    const requestToastId = toast.loading("Загрузка...", { duration: 3000 });
    
    try {
      // Сначала пробуем получить пользователя напрямую по telegramId
      const authResponse = await fetch(`/api/telegram/auth?telegramId=${telegramIdStr}`);
      
      if (authResponse.ok) {
        const authData = await authResponse.json();
        if (authData.success && authData.user.phone) {
          console.log("Phone number retrieved from user auth:", authData.user.phone);
          toast.dismiss(requestToastId);
          setPhoneNumber(authData.user.phone);
          // Продолжаем процесс авторизации с полученным номером
          checkUserExistsAndAuth(authData.user.phone);
          return;
        }
      } 
      
      // Если не получили номер из auth, пробуем webhook
      const response = await fetch('/api/telegram/webhook/get-contact', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          telegramId: telegramIdStr
        }),
      });
      
      // Закрываем уведомление о загрузке
      toast.dismiss(requestToastId);
      
      const data = await response.json();
      
      if (response.ok && data.phone) {
        console.log("Phone number received from webhook:", data.phone);
        setPhoneNumber(data.phone);
        // Продолжаем процесс авторизации с полученным номером
        checkUserExistsAndAuth(data.phone);
      } else {
        console.log("Failed to get phone from webhook:", data);
        
        if (data.message) {
          // Показываем сообщение от сервера, если оно есть
          toast.error(data.message);
        } else {
          toast.error("Не удалось получить номер телефона. Пожалуйста, повторите попытку.");
        }
        
        setIsLoading(false);
      }
    } catch (error) {
      // Закрываем уведомление о загрузке в случае ошибки
      toast.dismiss(requestToastId);
      
      console.error("Error getting phone from webhook:", error);
      toast.error("Ошибка при получении номера телефона");
      setIsLoading(false);
    }
  };

  // Функция для проверки существования пользователя и авторизации
  async function checkUserExistsAndAuth(phone: string) {
    console.log("Checking if user exists with phone:", phone);
    
    // Предотвращаем повторную авторизацию
    if (isAuthInProgress) {
      console.log("Auth already in progress, skipping user check");
      return;
    }

    try {
      // Получаем данные пользователя Telegram
      const userData = window.Telegram?.WebApp?.initDataUnsafe?.user || 
                      telegramContext.user;
      
      if (!userData) {
        toast.error("Не удалось получить данные пользователя Telegram");
        setIsLoading(false);
        return;
      }

      const telegramId = userData.id.toString();

      // Проверяем существует ли пользователь с таким номером телефона
      const checkResponse = await fetch('/api/users/check', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          phone: phone,
          telegramId: telegramId
        }),
      });

      const checkData = await checkResponse.json();
      
      if (!checkResponse.ok) {
        console.log("User check failed:", checkData);
        
        // Если пользователь не найден, перенаправляем на регистрацию
        if (checkResponse.status === 404 || checkData.error?.includes("не найден")) {
          toast.info("Необходимо зарегистрироваться");
          router.push(`/register?phone=${encodeURIComponent(phone)}&telegramId=${encodeURIComponent(telegramId)}`);
          setIsLoading(false);
          return;
        }
        
        toast.error(checkData.error || "Ошибка проверки пользователя");
        setIsLoading(false);
        return;
      }

      // Если пользователь существует, выполняем авторизацию
      console.log("User exists, proceeding with auth");
      await handleTelegramAuth(phone);
      
    } catch (error) {
      console.error("Error checking user:", error);
      toast.error("Ошибка при проверке пользователя");
      setIsLoading(false);
    }
  }

  // Функция для отправки запроса на авторизацию через Telegram
  const handleTelegramAuth = async (phone?: string) => {
    if (isAuthInProgress) return;
    setIsAuthInProgress(true);
    setIsLoading(true);
    
    try {
      // Получаем данные пользователя Telegram из всех доступных источников
      const userData = window.Telegram?.WebApp?.initDataUnsafe?.user || 
                      telegramContext.user;
      
      console.log("User data for auth:", userData);
      
      if (!userData) {
        // Если нет данных пользователя Telegram, пробуем получить из текущего контекста
        const currentWebApp = window.Telegram?.WebApp;
        if (currentWebApp?.initDataUnsafe?.user) {
          console.log("Found user data in current WebApp context:", currentWebApp.initDataUnsafe.user);
          const tempUserData = currentWebApp.initDataUnsafe.user;
          
          // Используем номер телефона, если он был получен от Telegram или передан как параметр
          const userPhone = phoneNumber || phone || (tempUserData as any).phone_number;
          
          if (!userPhone) {
            console.log("No phone number available, requesting it");
            // Если нет номера телефона, запрашиваем его
            requestPhoneNumber();
            return;
          }
          
          // Продолжаем авторизацию с данными из контекста
          return await proceedWithTelegramAuth(tempUserData, userPhone);
        }
        
        toast.error("Не удалось получить данные пользователя Telegram");
        setIsLoading(false);
        return;
      }
      
      // Используем номер телефона, если он был получен от Telegram или передан как параметр
      const userPhone = phoneNumber || phone || (userData as any).phone_number;
      
      // Проверяем наличие номера телефона
      if (!userPhone) {
        console.log("No phone number, requesting it");
        requestPhoneNumber();
        return;
      }
      
      // Продолжаем авторизацию с данными из Telegram
      await proceedWithTelegramAuth(userData, userPhone);
    } catch (error) {
      console.error("Error during Telegram auth:", error);
      toast.error("Произошла ошибка при авторизации");
      setIsLoading(false);
      setIsAuthInProgress(false);
    }
  };
  
  // Обработка авторизации через Telegram с имеющимися данными
  const proceedWithTelegramAuth = async (userData: any, userPhone: string) => {
    if (isAuthInProgress) return;
    setIsAuthInProgress(true);
    setIsLoading(true);
    
    try {
      // Обязательно приводим telegramId к строке
      const telegramId = userData.id.toString();
      console.log(`Proceeding with auth, telegramId: ${telegramId} (type: ${typeof telegramId}), phone: ${userPhone}`);
      
      const response = await fetch('/api/telegram/auth', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          telegramId: telegramId,
          firstName: userData.first_name,
          lastName: userData.last_name,
          username: userData.username,
          phone: userPhone
        }),
      });

      const data = await response.json();
      console.log("Auth API response:", data);

      if (!response.ok) {
        console.error("Auth API error:", data);
        
        if (response.status === 404 || data.error?.includes("не найден")) {
          toast.info("Необходимо зарегистрироваться");
          router.push(`/register?phone=${encodeURIComponent(userPhone || '')}&telegramId=${encodeURIComponent(telegramId)}`);
          setIsLoading(false);
          setIsAuthInProgress(false);
          return;
        }
        
        toast.error(data.error || "Ошибка авторизации через Telegram");
        setIsLoading(false);
        setIsAuthInProgress(false);
        return;
      }

      // Если авторизация успешна, входим через NextAuth
      console.log("Signing in via NextAuth with telegramId");
      const authResponse = await signIn("credentials", {
        telegramId: telegramId,
        redirect: false,
      });

      console.log("NextAuth response:", authResponse);

      if (authResponse?.error) {
        console.error("NextAuth error:", authResponse.error);
        toast.error(authResponse.error);
        setIsLoading(false);
        setIsAuthInProgress(false);
        return;
      }

      toast.success("Успешный вход через Telegram");
      
      // Всегда перенаправляем на главную страницу после успешной авторизации
      // Сбрасываем флаг ручного выхода
      if (typeof window !== 'undefined') {
        localStorage.removeItem(MANUAL_LOGOUT_KEY);
      }
      
      // Добавляем достаточную задержку для установки сессии
      await new Promise(resolve => setTimeout(resolve, 1000));
      
      // Используем window.location для полной перезагрузки страницы
      window.location.href = "/";
    } catch (error) {
      console.error("Error in proceedWithTelegramAuth:", error);
      toast.error("Произошла ошибка при авторизации");
      setIsLoading(false);
      setIsAuthInProgress(false);
    }
  };

  if (isCheckingAutoAuth && !manualLogout) {
    return (
      <div className="flex justify-center items-center py-4">
        <Spinner className="w-6 h-6" />
        <span className="ml-2 text-sm text-muted-foreground">Проверка авторизации...</span>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {!autoAuthAttempted || (isLoading && !showingButtonsAfterAutoAuthFail && !manualLogout) ? (
        <div className="flex items-center justify-center py-4">
          <div className="animate-spin rounded-full h-6 w-6 border-t-2 border-b-2 border-primary"></div>
          <span className="ml-2 text-sm">Выполняется авторизация...</span>
        </div>
      ) : (
        <>
          {isTelegramApp ? (
            <Button 
              onClick={() => handleTelegramAuth()} 
              disabled={isLoading} 
              className="w-full md:w-auto gap-2 animate-pulse-once hover:scale-105 transition-transform"
              variant="secondary"
            >
              <IconBrandTelegram className="h-4 w-4" /> 
              {isLoading ? "Авторизация..." : "Войти через Telegram"}
            </Button>
          ) : (
            <>
              <Script 
                src="https://telegram.org/js/telegram-widget.js?22" 
                data-telegram-login={process.env.NEXT_PUBLIC_TELEGRAM_BOT_NAME} 
                data-size="large"
                data-radius="8"
                data-auth-url={`${process.env.NEXT_PUBLIC_BASE_URL}/api/telegram/callback`}
                data-request-access="write"
                data-userpic="false"
                data-lang="ru"
                onLoad={handleScriptLoad}
                strategy="afterInteractive"
              />
              <div id="telegram-login" className="flex justify-center animate-fade-in hover:scale-105 transition-transform" style={{ animationDelay: '200ms', transformOrigin: 'center' }}>
                <Button 
                  onClick={() => requestPhoneNumber()} 
                  disabled={isLoading} 
                  className="gap-2"
                  variant="secondary"
                >
                  <IconBrandTelegram className="h-4 w-4" /> 
                  {isLoading ? "Загрузка..." : "Войти через Telegram"}
                </Button>
              </div>
            </>
          )}
        </>
      )}
    </div>
  );
} 