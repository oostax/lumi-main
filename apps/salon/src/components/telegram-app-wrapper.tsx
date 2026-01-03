"use client";

import { ReactNode, useEffect, useState } from "react";
import { useTelegram, isMobileDevice, TELEGRAM_TOP_PADDING } from "./telegram-provider";
import { logger } from "@/lib/logger";
import { isTelegramWebApp } from "@/lib/telegram";

export function TelegramAppWrapper({ children }: { children: ReactNode }) {
  const [isTelegramApp, setIsTelegramApp] = useState(false);
  const [isMobile, setIsMobile] = useState(false);
  
  // Перемещаем useTelegram внутрь тела компонента
  const telegramContext = useTelegram();
  
  useEffect(() => {
    try {
      // Используем обновленную функцию isTelegramWebApp из lib/telegram
      const isInTelegram = isTelegramWebApp();
      
      // Проверяем наличие Telegram WebApp через контекст
      const isContextAvailable = Boolean(telegramContext.webApp);
      
      // Устанавливаем корректное значение
      setIsTelegramApp(isInTelegram && isContextAvailable);
      
      // Определяем, является ли устройство мобильным
      const mobile = isMobileDevice();
      setIsMobile(mobile);
      
      // Принудительно добавляем CSS стили для отступа только на мобильных
      if (isInTelegram && typeof document !== 'undefined') {
        document.body.classList.add('telegram-webapp');
        
        if (mobile) {
          document.body.classList.add('telegram-mobile');
          logger.debug('TelegramAppWrapper: Mobile device detected, adding mobile classes');
          
          // Добавляем только самые необходимые стили
          const style = document.createElement('style');
          style.textContent = `
            body.telegram-mobile {
              padding-top: ${TELEGRAM_TOP_PADDING}px !important;
            }
            header {
              top: ${TELEGRAM_TOP_PADDING}px !important;
              z-index: 10000 !important;
              position: fixed !important;
              transform: none !important;
              transition: none !important;
              height: 26px;
              bottom: auto !important;
              padding-left: 10px !important;
              padding-right: 10px !important;
            }
            main {
              margin-top: 26px !important;
              padding-top: 10px !important;
            }
            html, body {
              overscroll-behavior-y: none;
            }
          `;
          document.head.appendChild(style);
        } else {
          logger.debug('TelegramAppWrapper: Desktop device detected, no padding added');
          document.body.classList.add('telegram-webapp-desktop');
          
          // Добавляем стили для десктопной версии Telegram с явным сбросом margin/padding для main
          const style = document.createElement('style');
          style.textContent = `
            body.telegram-webapp-desktop main {
              margin-top: 0 !important;
              padding-top: 0 !important;
            }
          `;
          document.head.appendChild(style);
        }
      }
      
      // Обработчик изменения размера окна
      const handleResize = () => {
        const newIsMobile = isMobileDevice();
        if (newIsMobile !== isMobile) {
          setIsMobile(newIsMobile);
          if (isInTelegram && typeof document !== 'undefined') {
            if (newIsMobile) {
              document.body.classList.add('telegram-mobile');
            } else {
              document.body.classList.remove('telegram-mobile');
            }
          }
        }
      };
      
      window.addEventListener('resize', handleResize);
      
      return () => {
        // Удаляем классы и обработчики при размонтировании
        if (typeof document !== 'undefined') {
          document.body.classList.remove('telegram-webapp');
          document.body.classList.remove('telegram-mobile');
        }
        window.removeEventListener('resize', handleResize);
      };
    } catch (error) {
      logger.error("Failed to check Telegram context:", error);
      setIsTelegramApp(false);
    }
  }, [telegramContext.webApp, isMobile]);
  
  return (
    <>
      {isTelegramApp && isMobile && <div className="tg-header-spacer" />}
      {children}
    </>
  );
} 