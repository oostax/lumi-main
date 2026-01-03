"use client";

import { useState, useCallback, useEffect } from "react";
import { signIn } from "next-auth/react";
import type { SignInResponse } from "next-auth/react";
import { useTelegram } from "@/components/telegram-provider";
import { toast } from "sonner";
import { authLogger as logger } from "@/lib/logger";
import { useRouter, useSearchParams } from 'next/navigation';
import { TelegramWebApp } from "@/lib/telegram";

export const MANUAL_LOGOUT_KEY = "telegram_manual_logout";

export interface UseTelegramAuthOptions {
  /**
   * Колбэк, вызываемый при успешной авторизации
   */
  onSuccess?: () => void;
  
  /**
   * Колбэк, вызываемый при ошибке авторизации
   */
  onError?: (error: unknown) => void;
  
  /**
   * Редирект после успешной авторизации
   */
  redirectUrl?: string;
}

/**
 * Хук для работы с Telegram авторизацией
 */
export function useTelegramAuth(options: UseTelegramAuthOptions = {}) {
  // Get Telegram context directly in the component body
  // Always call the hook, even if it might throw
  const telegramContext = useTelegram();
  
  // Safely access Telegram properties
  const isInTelegram = telegramContext?.isInTelegram || false;
  const telegramWebApp = telegramContext?.webApp;
  const telegramUser = telegramContext?.user;
  
  // Проверяем наличие данных пользователя и initData
  const hasInitData = Boolean(telegramWebApp?.initData && telegramWebApp.initData.length > 0);
  const hasUser = Boolean(telegramUser && telegramUser.id);
  
  // Более строгая проверка для определения наличия Telegram данных
  const hasTelegramData = isInTelegram && (hasInitData || hasUser);
  
  const [phoneNumber, setPhoneNumber] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [isAuthAttempted, setIsAuthAttempted] = useState(false);
  const [isReady, setIsReady] = useState(false);
  const [tgData, setTgData] = useState<any>(null);
  const [manualLogout, setManualLogout] = useState<boolean>(false);
  const router = useRouter();
  const searchParams = useSearchParams();
  
  // Initialize Telegram WebApp
  useEffect(() => {
    if (typeof window === 'undefined') return;
    
    // Check if we have the manual logout flag
    const hasManualLogout = localStorage.getItem(MANUAL_LOGOUT_KEY) === 'true';
    setManualLogout(hasManualLogout);
    
    // Try to load Telegram WebApp
    try {
      const telegram = window.Telegram?.WebApp;
      
      if (telegram) {
        // Initialize Telegram WebApp
        telegram.ready();
        setIsReady(true);
        
        // Parse init data
        if (telegram.initData && telegram.initDataUnsafe) {
          setTgData(telegram.initDataUnsafe);
          logger.debug('Telegram WebApp initialized with data:', telegram.initDataUnsafe);
        } else {
          logger.debug('Telegram WebApp initialized but no data available');
        }
      } else {
        // Check if we have tgAuthData in URL
        const tgAuthData = searchParams?.get('tgAuthData');
        if (tgAuthData) {
          try {
            const parsedData = JSON.parse(decodeURIComponent(tgAuthData));
            setTgData(parsedData);
            logger.debug('Using Telegram auth data from URL:', parsedData);
          } catch (e) {
            logger.error('Failed to parse Telegram auth data from URL:', e);
          }
        } else {
          logger.debug('No Telegram WebApp found and no auth data in URL');
        }
      }
    } catch (error) {
      logger.error('Error initializing Telegram WebApp:', error);
    } finally {
      setIsLoading(false);
    }
  }, [searchParams]);
  
  /**
   * Обработка авторизации через Telegram
   */
  const handleTelegramAuth = useCallback(async (phone?: string) => {
    logger.debug("handleTelegramAuth called");
    
    if (!isInTelegram) {
      toast.error("Функция доступна только в Telegram");
      setIsLoading(false);
      return;
    }

    try {
      // Получаем данные пользователя Telegram
      const userData = telegramUser;
      
      logger.debug("User data for auth:", userData);
      
      if (!userData) {
        toast.error("Не удалось получить данные пользователя Telegram");
        setIsLoading(false);
        return;
      }
      
      // Используем номер телефона, если он был получен от Telegram
      const userPhone = phoneNumber || phone;
      
      if (!userPhone) {
        toast.error("Номер телефона не получен");
        setIsLoading(false);
        return;
      }
      
      logger.debug("Using phone:", userPhone);

      // Отправляем запрос на API для авторизации пользователя
      logger.debug("Sending request to /api/telegram/auth");
      const response = await fetch('/api/telegram/auth', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          telegramId: userData.id.toString(),
          firstName: userData.first_name,
          lastName: userData.last_name,
          username: userData.username,
          phone: userPhone
        }),
      });

      const data = await response.json();
      logger.debug("Auth API response:", data);
      
      if (!response.ok) {
        logger.error("Auth failed:", data.error);
        toast.error(data.error || "Ошибка авторизации");
        options.onError?.(data.error);
        setIsLoading(false);
        return;
      }
      
      // Если авторизация прошла успешно, выполняем вход через NextAuth
      if (options.redirectUrl) {
        // С редиректом
        await signIn("credentials", {
          telegramId: userData.id.toString(),
          redirect: true,
          callbackUrl: options.redirectUrl
        });
        // В этом случае не будет возвращаемого значения, т.к. происходит редирект
        return;
      } else {
        // Без редиректа - получаем результат
        const signInResult = await signIn("credentials", {
          telegramId: userData.id.toString(),
          redirect: false
        }) as SignInResponse;
        
        if (signInResult.error) {
          logger.error("Sign in error:", signInResult.error);
          toast.error(signInResult.error || "Ошибка входа");
          options.onError?.(signInResult.error);
        } else {
          logger.debug("Sign in successful");
          toast.success("Вход выполнен успешно");
          // Сбрасываем флаг выхода
          if (typeof window !== 'undefined') {
            localStorage.removeItem(MANUAL_LOGOUT_KEY);
          }
          
          options.onSuccess?.();
        }
      }
    } catch (error) {
      logger.error("Telegram auth error:", error);
      toast.error("Ошибка при авторизации");
      options.onError?.(error);
    } finally {
      setIsLoading(false);
    }
  }, [isInTelegram, telegramUser, phoneNumber, options]);
  
  /**
   * Запрос телефона у пользователя Telegram
   */
  const requestContact = useCallback(async () => {
    setIsLoading(true);
    
    try {
      if (!telegramWebApp) {
        toast.error("Функция доступна только в Telegram");
        setIsLoading(false);
        return;
      }
      
      // Получаем телефон от пользователя через webhook
      const userData = telegramUser;
      
      if (!userData) {
        toast.error("Не удалось получить данные пользователя Telegram");
        setIsLoading(false);
        return;
      }
      
      const telegramId = userData.id.toString();
      
      // Пробуем найти телефон пользователя
      const response = await fetch(`/api/telegram/webhook/get-contact?telegramId=${telegramId}`);
      
      if (!response.ok) {
        // Если телефон не найден, запрашиваем контакт у пользователя
        // (эта функция будет работать только если приложение открыто в Telegram)
        if (telegramWebApp && telegramWebApp.requestContact) {
          telegramWebApp.requestContact((result: boolean) => {
            if (result) {
              // Контакт предоставлен, обновляем страницу для получения телефона
              window.location.reload();
            } else {
              toast.error("Для входа необходимо предоставить номер телефона");
              setIsLoading(false);
            }
          });
        } else {
          toast.error("Запрос контакта не поддерживается в этой версии Telegram");
          setIsLoading(false);
        }
        return;
      }
      
      const data = await response.json();
      setPhoneNumber(data.phone);
      
      // Если получили телефон, переходим к авторизации
      await handleTelegramAuth(data.phone);
    } catch (error) {
      logger.error("Error requesting contact:", error);
      toast.error("Ошибка при запросе контакта");
      options.onError?.(error);
      setIsLoading(false);
    }
  }, [telegramWebApp, telegramUser, options, handleTelegramAuth]);
  
  /**
   * Проверяет, существует ли пользователь и выполняет автоматический вход
   */
  const checkUserAndAutoLogin = useCallback(async () => {
    if (isAuthAttempted) {
      return false;
    }
    
    // Проверяем флаг ручного выхода
    if (typeof window !== 'undefined' && localStorage.getItem(MANUAL_LOGOUT_KEY) === 'true') {
      logger.debug("Manual logout flag detected, skipping auto login");
      setIsAuthAttempted(true);
      return false;
    }
    
    // Проверяем, находимся ли в Telegram и есть ли информация о пользователе
    if (!isInTelegram || !telegramUser) {
      logger.debug("Not in Telegram or no user data");
      setIsAuthAttempted(true);
      return false;
    }
    
    setIsAuthAttempted(true);
    setIsLoading(true);
    
    // Устанавливаем таймаут для защиты от "вечной загрузки"
    const timeoutId = setTimeout(() => {
      logger.debug("Auto auth timeout reached, forcing completion");
      setIsLoading(false);
      return false;
    }, 5000); // 5 секунд - максимальное время ожидания
    
    try {
      // Проверяем, существует ли пользователь с таким Telegram ID
      const userData = telegramUser;
      const telegramId = userData.id.toString(); // Ensure telegramId is a string
      logger.debug(`Checking if user exists with telegramId: ${telegramId} (type: ${typeof telegramId})`);
      
      const checkResponse = await fetch(`/api/telegram/auth?telegramId=${telegramId}`);
      
      if (checkResponse.ok) {
        logger.debug("User exists, performing auto sign-in");
        
        // Если пользователь существует, выполняем вход
        const signInResult = await signIn("credentials", {
          telegramId: telegramId, // Pass as string
          redirect: false
        }) as SignInResponse;
        
        if (signInResult.error) {
          logger.error("Auto sign-in error:", signInResult.error);
          options.onError?.(signInResult.error);
          return false;
        }
        
        logger.debug("Auto sign-in successful");
        // Сбрасываем флаг выхода
        if (typeof window !== 'undefined') {
          localStorage.removeItem(MANUAL_LOGOUT_KEY);
        }
        
        options.onSuccess?.();
        return true;
      } else {
        logger.debug("User not found in auto sign-in check");
        return false;
      }
    } catch (error) {
      logger.error("Error during auto sign-in check:", error);
      options.onError?.(error);
      return false;
    } finally {
      setIsLoading(false);
      clearTimeout(timeoutId);
    }
  }, [isInTelegram, telegramUser, options, isAuthAttempted]);
  
  // Function to sign out from Telegram
  const logout = useCallback(() => {
    localStorage.setItem(MANUAL_LOGOUT_KEY, 'true');
    setManualLogout(true);
    
    if (window.Telegram?.WebApp) {
      try {
        window.Telegram.WebApp.close();
      } catch (e) {
        logger.error('Error closing Telegram WebApp:', e);
      }
    }
    
    router.push('/login');
    toast.success('Вы успешно вышли из аккаунта');
  }, [router]);
  
  // Function to clear manual logout flag
  const clearManualLogout = useCallback(() => {
    localStorage.removeItem(MANUAL_LOGOUT_KEY);
    setManualLogout(false);
  }, []);

  return {
    isLoading,
    phoneNumber,
    isAuthAttempted,
    requestContact,
    handleTelegramAuth,
    checkUserAndAutoLogin,
    isInTelegram,
    webApp: telegramWebApp,
    user: telegramUser,
    hasTelegramData,
    isReady,
    tgData,
    manualLogout,
    logout,
    clearManualLogout,
    telegramWebApp: typeof window !== 'undefined' ? window.Telegram?.WebApp : null
  };
} 