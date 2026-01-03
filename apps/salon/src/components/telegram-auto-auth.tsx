"use client";

import { useEffect, useState, createContext, useContext } from "react";
import { signIn, useSession, signOut } from "next-auth/react";
import { useTelegram } from "@/components/telegram-provider";
import { toast } from "sonner";
import { MANUAL_LOGOUT_KEY, useTelegramAuth } from "@/hooks/use-telegram-auth";
import { authLogger as logger } from "@/lib/logger";

// Константы для работы с логаутом
const LOGOUT_TIMESTAMP_KEY = "telegram_logout_timestamp";
const LOGOUT_BLOCK_DURATION = 24 * 60 * 60 * 1000; // 24 часа в миллисекундах

// Create a context to track the auto auth status
export const TelegramAutoAuthContext = createContext({
  isAutoAuthInProgress: false,
  isAutoAuthAttempted: false
});

export function useTelegramAutoAuth() {
  return useContext(TelegramAutoAuthContext);
}

export function TelegramAutoAuth({ children }: { children: React.ReactNode }) {
  const { data: session, status } = useSession();
  const telegramContext = useTelegram();
  const [isAutoAuthInProgress, setIsAutoAuthInProgress] = useState(false);
  const [isAutoAuthAttempted, setIsAutoAuthAttempted] = useState(false);
  
  // Четко определяем, был ли выход
  const [wasManualLogout, setWasManualLogout] = useState(false);
  
  // Проверка флага выхода - единая точка
  function checkLogoutStatus(): boolean {
    if (typeof window === 'undefined') return false;
    
    const logoutFlag = localStorage.getItem(MANUAL_LOGOUT_KEY) === "true";
    const logoutTimestampStr = localStorage.getItem(LOGOUT_TIMESTAMP_KEY);
    
    if (logoutFlag) {
      logger.debug("Manual logout flag detected");
      
      // Если пользователь явно вышел, не пытаемся автоматически авторизовать его
      return true;
    }
    
    // Проверяем, не прошло ли время блокировки после выхода
    if (logoutTimestampStr) {
      const logoutTimestamp = parseInt(logoutTimestampStr, 10);
      const now = Date.now();
      
      if (logoutTimestamp && !isNaN(logoutTimestamp)) {
        const timeDiff = now - logoutTimestamp;
        
        // Если с момента выхода прошло меньше установленного времени блокировки,
        // считаем, что пользователь вышел и не хочет автоматически авторизовываться
        if (timeDiff < LOGOUT_BLOCK_DURATION) {
          logger.debug(`Logout block still active: ${Math.round(timeDiff / 1000 / 60)} minutes passed`);
          return true;
        } else {
          // Время блокировки прошло, можно сбросить флаг
          logger.debug("Logout block expired");
          localStorage.removeItem(LOGOUT_TIMESTAMP_KEY);
        }
      }
    }
    
    return false;
  }
  
  // Начальная инициализация - выполняется один раз при загрузке
  useEffect(() => {
    logger.debug("TelegramAutoAuth initializing");
    
    // Проверяем статус выхода
    const isLoggedOut = checkLogoutStatus();
    setWasManualLogout(isLoggedOut);
    
    if (isLoggedOut) {
      // Если пользователь вышел, сразу отмечаем, что попытка авторизации сделана
      logger.debug("User previously logged out, skipping auto-auth");
      setIsAutoAuthAttempted(true);
      return;
    }
    
    // Если пользователь не вышел, начинаем проверку авторизации
    setIsAutoAuthInProgress(true);
    
    // Защита от "вечного ожидания" - таймаут 5 секунд
    const maxTimeout = setTimeout(() => {
      logger.debug("Max timeout reached for auto-auth, forcing completion");
      setIsAutoAuthInProgress(false);
      setIsAutoAuthAttempted(true);
    }, 5000);
    
    return () => clearTimeout(maxTimeout);
  }, []);
  
  // Если пользователь вышел, не пытаемся автоматически авторизовать его
  useEffect(() => {
    if (wasManualLogout) {
      // Защита от повторной авторизации после выхода
      logger.debug("User has manually logged out, preventing auto-auth");
      setIsAutoAuthInProgress(false);
      setIsAutoAuthAttempted(true);
      return;
    }
    
    // Мониторим изменения в localStorage
    const handleStorageChange = (e: StorageEvent) => {
      if (e.key === MANUAL_LOGOUT_KEY && e.newValue === "true") {
        logger.debug("Manual logout detected via storage event");
        setWasManualLogout(true);
        setIsAutoAuthInProgress(false);
        setIsAutoAuthAttempted(true);
      }
    };
    
    if (typeof window !== 'undefined') {
      window.addEventListener('storage', handleStorageChange);
      return () => window.removeEventListener('storage', handleStorageChange);
    }
  }, [wasManualLogout]);
  
  // Мониторим статус авторизации
  useEffect(() => {
    // Если пользователь авторизован, завершаем процесс
    if (status === 'authenticated' && session?.user) {
      logger.debug("User is authenticated, ending auto-auth process");
      setIsAutoAuthInProgress(false);
      setIsAutoAuthAttempted(true);
      return;
    }
    
    // Если авторизация завершилась с любым результатом, завершаем процесс
    if (status === 'unauthenticated' && isAutoAuthAttempted) {
      logger.debug("Auth attempt finished, ending auto-auth process");
      setIsAutoAuthInProgress(false);
    }
  }, [status, session, isAutoAuthAttempted]);
  
  // Выполняем автоматическую авторизацию, если нужно
  useEffect(() => {
    // Не делаем ничего, если пользователь явно вышел или авторизация уже выполнена
    if (wasManualLogout || isAutoAuthAttempted || !isAutoAuthInProgress) {
      return;
    }
    
    // Не делаем ничего, если пользователь уже авторизован
    if (status === 'authenticated') {
      logger.debug("User already authenticated, skipping auto-auth");
      setIsAutoAuthInProgress(false);
      setIsAutoAuthAttempted(true);
      return;
    }
    
    // Выполняем авто-авторизацию только если мы:
    // 1. В Telegram WebApp
    // 2. Есть данные пользователя
    // 3. Пользователь не выходил явно
    if (!telegramContext.isInTelegram || !telegramContext.user?.id) {
      logger.debug("Not in Telegram or no user data, skipping auto-auth");
      setIsAutoAuthInProgress(false);
      setIsAutoAuthAttempted(true);
      return;
    }
    
    // Дополнительная проверка флага выхода перед авторизацией
    if (checkLogoutStatus()) {
      logger.debug("Manual logout detected before auth attempt, aborting");
      setWasManualLogout(true);
      setIsAutoAuthInProgress(false);
      setIsAutoAuthAttempted(true);
      return;
    }
    
    // Выполняем автоматическую авторизацию с небольшой задержкой
    const autoAuthTimeout = setTimeout(async () => {
      try {
        logger.debug("Starting auto-auth process");
        const telegramId = telegramContext.user?.id.toString();
        
        // Добавляем подробное логирование и обработку краевых случаев
        if (!telegramId) {
          logger.error("No telegramId available for auto-auth");
          setIsAutoAuthInProgress(false);
          setIsAutoAuthAttempted(true);
          return;
        }

        logger.debug(`Checking if user exists with telegramId: ${telegramId}`);
        
        try {
          // Проверяем, существует ли пользователь
          const checkResponse = await fetch(`/api/telegram/auth?telegramId=${telegramId}`);
          
          if (!checkResponse.ok) {
            logger.debug(`User with telegramId ${telegramId} not found, skipping auto-auth`);
            setIsAutoAuthInProgress(false);
            setIsAutoAuthAttempted(true);
            return;
          }
          
          // Пытаемся получить данные пользователя из ответа
          const userData = await checkResponse.json();
          logger.debug("User check response:", userData);
          
          if (!userData.success) {
            logger.error("User check returned unsuccessful status");
            setIsAutoAuthInProgress(false);
            setIsAutoAuthAttempted(true);
            return;
          }
          
          // Финальная проверка флага выхода перед авторизацией
          if (checkLogoutStatus()) {
            logger.debug("Manual logout detected before signIn, aborting");
            setWasManualLogout(true);
            setIsAutoAuthInProgress(false);
            setIsAutoAuthAttempted(true);
            return;
          }
          
          // Авторизуемся с полученным telegramId
          logger.debug(`Proceeding with auto sign-in using telegramId: ${telegramId}`);
          const signInResult = await signIn("credentials", {
            telegramId: telegramId,
            redirect: false
          });
          
          if (signInResult?.error) {
            logger.error(`Auto sign-in error: ${signInResult.error}`);
            toast.error("Не удалось выполнить автоматический вход");
          } else {
            logger.debug("Auto sign-in successful");
            // Сбрасываем флаг выхода
            if (typeof window !== 'undefined') {
              localStorage.removeItem(MANUAL_LOGOUT_KEY);
              localStorage.removeItem(LOGOUT_TIMESTAMP_KEY);
            }
          }
        } catch (error) {
          logger.error("Error during auto-auth process:", error);
          toast.error("Ошибка при проверке авторизации");
        } finally {
          // Независимо от результата, завершаем процесс
          setIsAutoAuthInProgress(false);
          setIsAutoAuthAttempted(true);
        }
      } catch (error) {
        logger.error("Error during auto-auth:", error);
        setIsAutoAuthInProgress(false);
        setIsAutoAuthAttempted(true);
      }
    }, 300);
    
    return () => clearTimeout(autoAuthTimeout);
  }, [telegramContext, status, isAutoAuthAttempted, isAutoAuthInProgress, wasManualLogout]);
  
  // Функция для выхода - гарантированно предотвращает повторную авторизацию
  const handleLogout = async () => {
    logger.debug("Manual logout triggered");
    if (typeof window !== 'undefined') {
      // Устанавливаем флаг выхода
      localStorage.setItem(MANUAL_LOGOUT_KEY, 'true');
      
      // Сохраняем время выхода для блокировки повторной авторизации
      localStorage.setItem(LOGOUT_TIMESTAMP_KEY, Date.now().toString());
      
      // Обновляем состояние
      setWasManualLogout(true);
      setIsAutoAuthInProgress(false);
      setIsAutoAuthAttempted(true);
    }
    
    // Выполняем стандартный выход
    await signOut();
  };
  
  // Заменяем стандартную функцию выхода на нашу
  if (typeof window !== 'undefined') {
    (window as any).originalSignOut = signOut;
    (window as any).signOut = handleLogout;
  }
  
  return (
    <TelegramAutoAuthContext.Provider value={{ isAutoAuthInProgress, isAutoAuthAttempted }}>
      {children}
    </TelegramAutoAuthContext.Provider>
  );
} 