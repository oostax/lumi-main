import { telegramLogger as logger } from "@/lib/logger";

// Объединенный тип Telegram WebApp с полным набором методов и свойств
export interface TelegramWebApp {
  version: string;
  platform?: string;
  initData: string;
  initDataUnsafe: {
    user?: {
      id: number;
      first_name: string;
      last_name?: string;
      username?: string;
      language_code?: string;
      phone_number?: string;
      [key: string]: any;
    };
    start_param?: string;
    auth_date: string;
    hash: string;
    [key: string]: any;
  };
  colorScheme: "dark" | "light";
  themeParams: {
    bg_color?: string;
    text_color?: string;
    hint_color?: string;
    link_color?: string;
    button_color?: string;
    button_text_color?: string;
  };
  isExpanded?: boolean;
  viewportHeight?: number;
  viewportStableHeight?: number;
  headerColor?: string;
  backgroundColor?: string;
  isClosingConfirmationEnabled?: boolean;
  isFullscreen?: boolean;
  ready: () => void;
  expand: () => void;
  unexpand: () => void;
  close: () => void;
  enableClosingConfirmation: () => void;
  disableClosingConfirmation: () => void;
  isVersionAtLeast: (version: string) => boolean;
  requestFullscreen: ((enterFullscreen: boolean) => void) | (() => boolean);
  showPopup: (params: {
    title?: string;
    message: string;
    buttons?: Array<{
      type?: "default" | "ok" | "close" | "cancel" | "destructive";
      text?: string;
      id?: string;
    }>;
  }, callback?: (buttonId: string) => void) => void;
  showAlert: (message: string, callback?: () => void) => void;
  showConfirm: (message: string, callback?: (confirmed: boolean) => void) => void;
  setHeaderColor: (color: string) => void;
  setBackgroundColor: (color: string) => void;
  // Управление вертикальными свайпами
  disableVerticalSwipes?: () => void;
  enableVerticalSwipes?: () => void;
  isVerticalSwipesEnabled?: boolean;
  // Управление полноэкранным режимом
  exitFullscreen?: () => boolean;
  // Контроль области отображения
  setViewportHeight?: (height: number) => void;
  // Безопасные области (Safe Area Insets) для разных платформ
  safeAreaInset?: {
    top: number;
    right: number;
    bottom: number;
    left: number;
  };
  contentSafeAreaInset?: {
    top: number;
    right: number;
    bottom: number;
    left: number;
  };
  // Кнопка возврата (для Android)
  BackButton?: {
    show: () => void;
    hide: () => void;
    onClick: (callback: () => void) => void;
    offClick: (callback: () => void) => void;
    isVisible: boolean;
  };
  // Новые методы в WebApp API версии 9.0+
  requestContact?: (callback: (result: boolean) => void) => void;
  switchInlineQuery?: (query: string, chooseChatTypes?: string[]) => void;
  openLink?: (url: string) => void;
  openTelegramLink?: (url: string) => void;
  openInvoice?: (url: string, callback?: (status: string) => void) => void;
  setBackButton?: (callback: () => void) => void;
  showScanQrPopup?: (params: unknown, callback?: (text: string) => void) => void;
  closeScanQrPopup?: () => void;
  MainButton?: {
    show: () => void;
    hide: () => void;
    enable: () => void;
    disable: () => void;
    setText: (text: string) => void;
    onClick: (callback: () => void) => void;
    offClick: (callback: () => void) => void;
    showProgress: (leaveActive: boolean) => void;
    hideProgress: () => void;
    isVisible: boolean;
    isActive: boolean;
    isProgressVisible: boolean;
    text: string;
    color: string;
    textColor: string;
  };
  HapticFeedback?: {
    impactOccurred: (style: string) => void;
    notificationOccurred: (type: string) => void;
    selectionChanged: () => void;
  };
  onEvent?: (eventName: string, callback: () => void) => void;
  offEvent?: (eventName: string, callback: () => void) => void;
  postEvent?: (eventName: string, eventData?: unknown) => void;
}

// Глобальное объявление для доступа через window
declare global {
  interface Window {
    Telegram?: {
      WebApp?: TelegramWebApp;
      Login?: {
        auth: (options: any, callback: (user: unknown | null) => void) => void;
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

/**
 * Проверяет, запущено ли приложение внутри Telegram WebApp
 * Использует несколько методов проверки для надежного определения
 */
export function isTelegramWebApp(): boolean {
  try {
    // Проверка существования объекта window
    if (typeof window === 'undefined') {
      return false;
    }

    // Проверка существования объекта Telegram и WebApp
    if (!window.Telegram || !window.Telegram.WebApp) {
      console.log("Telegram WebApp объект не найден");
      return false;
    }
    
    const webApp = window.Telegram.WebApp;
    
    // Проверяем базовые свойства
    const hasBasicProperties = typeof webApp.version === 'string' && 
                              typeof webApp.platform === 'string';
    
    // Проверка через режим iframe (более надежный индикатор реального Telegram WebApp)
    const isInIframe = window !== window.parent;
    
    // Проверка наличия Telegram скрипта (менее надежная, может быть на странице, но не в контексте Telegram)
    const hasTelegramScript = document.querySelector('script[src*="telegram-web-app.js"]') !== null;
    
    // Более строгая проверка данных - ключевой индикатор настоящего Telegram WebApp
    const hasInitData = webApp.initData && webApp.initData.length > 0;
    const hasUser = Boolean(webApp.initDataUnsafe && webApp.initDataUnsafe.user);
    
    // Логируем результаты проверок для диагностики
    console.log("Telegram WebApp detection results:", {
      hasBasicProperties,
      isInIframe,
      hasTelegramScript,
      hasInitData,
      hasUser
    });
    
    // Более строгое условие: считаем Telegram только если:
    // 1. Есть базовые свойства И
    // 2. Находимся в iframe (наиболее надежный признак) ИЛИ
    // 3. Есть данные инициализации или информация о пользователе (самые надежные признаки)
    return hasBasicProperties && (isInIframe || hasInitData || hasUser);
  } catch (error) {
    console.error("Error in isTelegramWebApp check:", error);
    return false;
  }
}

// Получает объект Telegram WebApp
export function getTelegramWebApp(): TelegramWebApp | null {
  if (typeof window === 'undefined') return null;
  return window.Telegram?.WebApp || null;
}

// Ручная реализация fullscreen для поддержки старых версий
export function manualRequestFullscreen() {
  if (typeof window === 'undefined') {
    return () => {}; // Возвращаем пустую функцию для SSR
  }
  
  try {
    // Получаем ссылку на объект WebApp
    const app = window.Telegram?.WebApp;
    if (!app) {
      logger.warn("Telegram WebApp not available for fullscreen request");
      return () => {};
    }
    
    // Сначала пробуем встроенные методы
    try {
      // Проверяем версию Telegram WebApp
      if (app.isVersionAtLeast('6.1')) {
        // Используем новый метод requestFullscreen для версии 6.1+
        logger.info("Using Telegram requestFullscreen method");
        app.requestFullscreen(true);
      } else {
        // Используем метод expand для более старых версий
        logger.info("Using Telegram expand method for older version");
        app.expand();
      }
    } catch (e) {
      logger.error("Error using Telegram native fullscreen methods:", e);
    }
    
    // Дополнительно применяем ручные стили как запасной вариант
    logger.info("Applying manual fullscreen styles as fallback");
    
    // Сохраняем исходные стили для возможности восстановления
    const originalStyles = {
      html: document.documentElement.style.cssText,
      body: document.body.style.cssText,
    };
    
    // Применяем стили для полноэкранного режима
    document.documentElement.style.cssText = `
      height: 100% !important;
      overflow: hidden !important;
    `;
    document.body.style.cssText = `
      height: 100% !important;
      overflow: hidden !important;
      margin: 0 !important;
      padding: 0 !important;
    `;
    
    // Добавляем параметр к URL для отслеживания состояния
    const url = new URL(window.location.href);
    url.searchParams.set('fullscreen', 'true');
    window.history.replaceState({}, '', url.toString());
    
    // Возвращаем функцию для выхода из полноэкранного режима
    return function manualExitFullscreen() {
      try {
        // Пробуем использовать нативные методы
        if (app.isVersionAtLeast('6.1')) {
          app.requestFullscreen(false);
        } else {
          app.unexpand();
        }
      } catch (e) {
        logger.error("Error exiting native fullscreen:", e);
      }
      
      // Восстанавливаем исходные стили
      document.documentElement.style.cssText = originalStyles.html;
      document.body.style.cssText = originalStyles.body;
      
      // Убираем параметр из URL
      const exitUrl = new URL(window.location.href);
      exitUrl.searchParams.delete('fullscreen');
      window.history.replaceState({}, '', exitUrl.toString());
    };
  } catch (error) {
    logger.error("Error in manualRequestFullscreen:", error);
    return () => {};
  }
}

export function initTelegramApp() {
  const webApp = getTelegramWebApp();
  if (webApp) {
    webApp.ready();
    webApp.expand();
  }
} 