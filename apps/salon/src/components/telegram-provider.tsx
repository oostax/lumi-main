"use client";

// Добавляем объявление типа для window, чтобы включить manualRequestFullscreen
declare global {
  interface Window {
    manualRequestFullscreen?: () => (() => void);
    // Расширяем существующий тип Telegram
    Telegram?: {
      WebApp?: TelegramWebApp;
      Login?: {
        auth: (options: any, callback: (user: unknown) => void) => void;
      };
      WebView?: {
        postEvent: (eventName: string, eventData?: unknown) => void;
        onEvent?: (eventName: string, callback: () => void) => void;
        offEvent?: (eventName: string, callback: () => void) => void;
        receiveEvent?: (eventName: string, eventData?: unknown) => void;
      };
    };
  }
}

import React, { createContext, useContext, useEffect, useState, useCallback } from "react";
import { isTelegramWebApp, getTelegramWebApp, type TelegramWebApp } from "@/lib/telegram";
import { telegramLogger as logger } from "@/lib/logger";

// Константа для отступа в Telegram WebApp на мобильных устройствах
export const TELEGRAM_TOP_PADDING = 100;

// Функция для определения типа устройства
export function isMobileDevice() {
  if (typeof window === 'undefined') return false;
  return window.innerWidth <= 768; // стандартный брейкпоинт для мобильных устройств
}

// Определение типов пользователей Telegram
interface TelegramUser {
  id: number;
  first_name: string;
  last_name?: string;
  username?: string;
  language_code?: string;
  photo_url?: string;
  auth_date?: number;
  hash?: string;
}

// Тип для контекста Telegram
interface TelegramContextType {
  isInTelegram: boolean;
  webApp: TelegramWebApp | null;
  user: TelegramUser | null;
  requestFullscreen: () => void;
  exitFullscreen: () => void;
  expand: () => void;
  setViewportHeight: () => void;
  disableSwipes: () => void;
  enableSwipes: () => void;
  safeAreaInset: {
    top: number;
    right: number;
    bottom: number;
    left: number;
  };
  contentSafeAreaInset: {
    top: number;
    right: number;
    bottom: number;
    left: number;
  };
}

// Создаем контекст с дефолтным значением
const TelegramContext = createContext<TelegramContextType>({
  isInTelegram: false,
  webApp: null,
  user: null,
  requestFullscreen: () => {},
  exitFullscreen: () => {},
  expand: () => {},
  setViewportHeight: () => {},
  disableSwipes: () => {},
  enableSwipes: () => {},
  safeAreaInset: { top: 0, right: 0, bottom: 0, left: 0 },
  contentSafeAreaInset: { top: 0, right: 0, bottom: 0, left: 0 },
});

// Функция для использования контекста
export const useTelegram = () => useContext(TelegramContext);

export function TelegramProvider({ children }: { children: React.ReactNode }) {
  const [isInTelegram, setIsInTelegram] = useState(false);
  const [webApp, setWebApp] = useState<TelegramWebApp | null>(null);
  const [user, setUser] = useState<TelegramUser | null>(null);
  const [safeAreaInset, setSafeAreaInset] = useState({ top: 0, right: 0, bottom: 0, left: 0 });
  const [contentSafeAreaInset, setContentSafeAreaInset] = useState({ top: 0, right: 0, bottom: 0, left: 0 });
  const [manualExitFullscreen, setManualExitFullscreen] = useState<(() => void) | null>(null);

  const enhancedRequestFullscreen = useCallback(() => {
    logger.debug("enhancedRequestFullscreen called");
    if (webApp) {
      try {
        logger.debug("calling WebApp.requestFullscreen()");
        if (webApp.requestFullscreen) {
          const result = webApp.requestFullscreen(true);
          return !!result;
        }
      } catch (error) {
        logger.error("Error calling WebApp.requestFullscreen:", error);
        logger.debug("falling back to manual requestFullscreen");
        
        if (typeof window !== 'undefined') {
          const exitFunc = window.manualRequestFullscreen?.();
          setManualExitFullscreen(() => exitFunc);
        }
      }
    }
    
    return false;
  }, [webApp]);

  const enhancedExitFullscreen = useCallback(() => {
    logger.debug("enhancedExitFullscreen called");
    if (webApp) {
      try {
        logger.debug("calling WebApp.exitFullscreen()");
        if (webApp.exitFullscreen) {
          const result = webApp.exitFullscreen();
          return result;
        }
      } catch (error) {
        logger.error("Error calling WebApp.exitFullscreen:", error);
        logger.debug("falling back to manual exitFullscreen");
        
        if (manualExitFullscreen) {
          manualExitFullscreen();
          setManualExitFullscreen(null);
        }
      }
    }
    
    return false;
  }, [webApp, manualExitFullscreen]);

  // Функции для управления Telegram WebApp
  const expand = useCallback(() => {
    logger.debug("expanding WebApp");
    if (webApp && webApp.expand) {
      try {
        webApp.expand();
      } catch (error) {
        logger.error("Error expanding WebApp:", error);
      }
    }
  }, [webApp]);

  const disableSwipes = useCallback(() => {
    logger.debug("disabling vertical swipes");
    if (webApp && webApp.disableVerticalSwipes) {
      try {
        webApp.disableVerticalSwipes();
      } catch (error) {
        logger.error("Error disabling vertical swipes:", error);
      }
    }
  }, [webApp]);

  const enableSwipes = useCallback(() => {
    logger.debug("enabling vertical swipes");
    if (webApp && webApp.enableVerticalSwipes) {
      try {
        // Проверяем, не находимся ли мы на странице booking
        if (typeof window !== 'undefined' && window.location.pathname.includes('/booking')) {
          logger.debug("on booking page - keeping swipes disabled");
          return; // Не включаем свайпы на странице бронирования
        }
        webApp.enableVerticalSwipes();
      } catch (error) {
        logger.error("Error enabling vertical swipes:", error);
      }
    }
  }, [webApp]);

  const setViewportHeight = useCallback(() => {
    if (webApp && webApp.setViewportHeight) {
      try {
        webApp.setViewportHeight(window.innerHeight);
      } catch (error) {
        logger.error("Error setting viewport height:", error);
      }
    }
  }, [webApp]);

  // Инициализация Telegram Web App
  useEffect(() => {
    logger.debug("TelegramProvider: initializing");
    
    // Определяем, запущено ли приложение в Telegram
    const isInTg = isTelegramWebApp();
    logger.debug("TelegramProvider: isInTelegram =", isInTg);
    setIsInTelegram(isInTg);
    
    if (isInTg) {
      logger.debug("TelegramProvider: getting Telegram WebApp instance");
      const app = getTelegramWebApp();
      
      if (app) {
        setWebApp(app);
        logger.debug("TelegramProvider: WebApp instance found, version:", app.version);
        
        // Инициализируем WebApp
        try {
          // Сообщаем Telegram, что приложение готово
          app.ready();
          logger.debug("TelegramProvider: WebApp.ready() called");
          
          // Сразу проверяем наличие пользовательских данных
          if (app.initDataUnsafe?.user) {
            console.log(`DIRECT LOG: Setting initial user data: ID=${app.initDataUnsafe.user.id}`);
            setUser(app.initDataUnsafe.user);
          } else {
            console.log("DIRECT LOG: No initial user data available");
          }
        } catch (error) {
          logger.error("Error initializing WebApp:", error);
        }
        
        // Создаем интервал проверки пользовательских данных
        console.log("DIRECT LOG: Setting up user data check interval");
        const userCheckInterval = setInterval(() => {
          if (app.initDataUnsafe && app.initDataUnsafe.user) {
            const currentUser = app.initDataUnsafe.user;
            
            // Обновляем пользователя если он изменился или его не было
            if (!user || user.id !== currentUser.id) {
              console.log(`DIRECT LOG: Setting user data from interval check: ID=${currentUser.id}`);
              setUser(currentUser);
              
              // Чистим localStorage от флага выхода при обнаружении данных Telegram
              if (typeof window !== 'undefined') {
                const logoutFlag = localStorage.getItem("telegram_manual_logout");
                if (logoutFlag === "true") {
                  console.log("DIRECT LOG: Found user data - clearing manual logout flag from provider");
                  localStorage.removeItem("telegram_manual_logout");
                }
              }
            }
          }
        }, 1000); // Интервал 1 секунда для проверки данных пользователя
        
        // Обработчик события видимости страницы
        const handleVisibilityChange = () => {
          if (document.visibilityState === 'visible') {
            logger.debug("Page became visible, checking WebApp data");
            
            // Перепроверяем данные пользователя при возвращении на страницу
            if (app.initDataUnsafe?.user) {
              console.log(`DIRECT LOG: Refreshing user data on visibility change: ID=${app.initDataUnsafe.user.id}`);
              setUser(app.initDataUnsafe.user);
            }
          }
        };
        
        // Подписываемся на изменение видимости
        document.addEventListener('visibilitychange', handleVisibilityChange);
        
        // Инжектим стили для адаптации под Telegram WebApp
        const injectStyle = () => {
          try {
            // Для мобильных устройств добавляем padding сверху по размеру status bar
            if (/Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(navigator.userAgent)) {
              if (app.setViewportHeight) {
                try {
                  app.setViewportHeight(window.innerHeight);
                } catch (error) {
                  logger.error("Error setting viewport height:", error);
                }
              }
              
              // Узнаем размер safe area
              if (app.safeAreaInset) {
                const style = document.createElement('style');
                style.textContent = `
                  :root {
                    --tg-viewport-height: ${window.innerHeight}px;
                    --tg-viewport-stable-height: ${window.innerHeight}px;
                    --tg-safe-area-top: ${app.safeAreaInset.top}px;
                    --tg-safe-area-bottom: ${app.safeAreaInset.bottom}px;
                  }
                  body {
                    margin: 0;
                    padding: 0;
                  }
                `;
                document.head.appendChild(style);
                logger.debug("TelegramProvider: injected CSS styles for mobile Telegram WebApp");
              }
            } else {
              logger.debug("TelegramProvider: desktop device detected, no padding added");
            }
            
            // Отключаем вертикальные свайпы, чтобы пользователь не закрыл приложение случайно
            if (app.disableVerticalSwipes) {
              try {
                logger.debug("TelegramProvider: disabling vertical swipes");
                app.disableVerticalSwipes();
              } catch (error) {
                logger.error("Error disabling vertical swipes:", error);
              }
            }
            
            // Устанавливаем максимальную высоту окна
            if (app.expand) {
              try {
                logger.debug("TelegramProvider: expanding app to maximum height");
                app.expand();
              } catch (error) {
                logger.error("Error expanding WebApp:", error);
              }
            }
            
            // Если есть информация о пользователе, сохраним ее
            if (app.initDataUnsafe && app.initDataUnsafe.user) {
              logger.debug("TelegramProvider: user data found:", app.initDataUnsafe.user);
              setUser(app.initDataUnsafe.user);
            } else {
              logger.debug("TelegramProvider: no user data in initDataUnsafe");
            }
            
            // Обработка safeArea
            if (app.safeAreaInset) {
              setSafeAreaInset({
                top: app.safeAreaInset.top || 0,
                right: app.safeAreaInset.right || 0,
                bottom: app.safeAreaInset.bottom || 0,
                left: app.safeAreaInset.left || 0
              });
            }
            
            // Обработка contentSafeAreaInset (добавлено в более новых версиях WebApp)
            if (app.contentSafeAreaInset) {
              setContentSafeAreaInset({
                top: app.contentSafeAreaInset.top || 0,
                right: app.contentSafeAreaInset.right || 0,
                bottom: app.contentSafeAreaInset.bottom || 0,
                left: app.contentSafeAreaInset.left || 0
              });
            }
            
            // Попытка запросить полноэкранный режим
            setTimeout(() => {
              try {
                // Проверяем версию Telegram WebApp
                const version = parseFloat(app.version || '0');
                logger.debug("TelegramProvider: trying to request fullscreen");
                
                // Полноэкранный режим не поддерживается в версии 6.0,
                // поэтому используем альтернативный подход в зависимости от версии
                let result = false;
                
                // Используем expand как основной метод во всех версиях
                if (app.expand) {
                  try {
                    app.expand();
                    logger.debug("TelegramProvider: used expand for fullscreen");
                  } catch (error) {
                    logger.error("Error expanding app:", error);
                  }
                }
                
                // Только если версия > 6.0, пробуем requestFullscreen
                if (app.requestFullscreen && version > 6.0) {
                  try {
                    const requestResult = app.requestFullscreen(true);
                    result = !!requestResult;
                    logger.debug("TelegramProvider: fullscreen result:", result);
                  } catch (error) {
                    logger.error("Error requesting fullscreen:", error);
                  }
                } else {
                  logger.debug("TelegramProvider: requestFullscreen not available for version", version);
                }
                
                // Если не получилось, попробуем еще методы через секунду
                if (!result) {
                  setTimeout(async () => {
                    // Используем ручной метод как запасной вариант
                    logger.debug("TelegramProvider: native requestFullscreen didn't work, using manual method");
                    
                    try {
                      if (typeof window !== 'undefined' && window.manualRequestFullscreen) {
                        const exitFunc = window.manualRequestFullscreen();
                        setManualExitFullscreen(() => exitFunc);
                        logger.debug("TelegramProvider: trying manual fullscreen method");
                      }
                    } catch (error) {
                      logger.error("Error in manual fullscreen request:", error);
                    }
                  }, 1000);
                }
              } catch (error) {
                logger.error("Error requesting fullscreen:", error);
              }
            }, 500);
            
            // Получаем и сохраняем safeAreaInset
            if (app.safeAreaInset) {
              logger.debug("TelegramProvider: safeAreaInset found:", app.safeAreaInset);
              setSafeAreaInset(app.safeAreaInset);
            }
            
            // Получаем и сохраняем contentSafeAreaInset
            if (app.contentSafeAreaInset) {
              logger.debug("TelegramProvider: contentSafeAreaInset found:", app.contentSafeAreaInset);
              setContentSafeAreaInset(app.contentSafeAreaInset);
            }
          } catch (error) {
            logger.error("Error initializing Telegram WebApp:", error);
          }
        };
        
        injectStyle();
        
        return () => {
          clearInterval(userCheckInterval);
          document.removeEventListener('visibilitychange', handleVisibilityChange);
        };
      } else {
        logger.debug("TelegramProvider: getTelegramWebApp() returned null");
      }
    } else {
      // Не в Telegram WebApp
      logger.debug("TelegramProvider: not running in Telegram WebApp");
    }
  }, []);

  // Значение контекста
  const contextValue: TelegramContextType = {
    isInTelegram,
    webApp,
    user,
    requestFullscreen: enhancedRequestFullscreen,
    exitFullscreen: enhancedExitFullscreen,
    expand,
    setViewportHeight,
    disableSwipes,
    enableSwipes,
    safeAreaInset,
    contentSafeAreaInset,
  };

  return (
    <TelegramContext.Provider value={contextValue}>
      {children}
    </TelegramContext.Provider>
  );
} 