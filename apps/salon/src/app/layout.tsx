import type { Metadata, Viewport } from "next";
import { Inter } from "next/font/google";
import "./globals.css";
import { ThemeProvider } from "@/components/theme-provider";
import Script from "next/script";
import { TelegramProvider } from "@/components/telegram-provider";
import { Providers } from "@/components/providers";
import { TelegramAppWrapper } from "@/components/telegram-app-wrapper";
import { TelegramAutoAuth } from "@/components/telegram-auto-auth";
import { Toaster } from "@/components/ui/toaster";
import { ScrollToTop } from "@/components/scroll-to-top";
import PhoneVerificationBanner from "@/components/phone-verification-banner";
import { LoadingProvider } from "@/components/loading-provider";
import { SiteSettingsProvider } from "@/components/site-settings-provider";
import { TelegramBackButton } from "@/components/telegram-back-button";
import { CookieConsentBanner } from "@/components/cookie-consent-banner";
import { EditorProvider, EditModal } from "@/components/inline-editor";

const inter = Inter({ subsets: ["latin", "cyrillic"] });

const links = [
  { href: "/", label: "Home" },
  { href: "/services", label: "Services" },
  { href: "/examples", label: "Examples" },
  { href: "/dashboard", label: "Dashboard" },
];

export const metadata: Metadata = {
  title: "LumiApp",
  description: "Современная CRM система для салонов красоты",
};

export const viewport: Viewport = {
    width: "device-width",
    initialScale: 1,
    maximumScale: 1,
    userScalable: false,
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="ru" suppressHydrationWarning className="scrollbar-hide">
      <head>
        {/* Дополнительный мета-тег viewport с максимальными настройками против зума */}
        <meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no" />
        
        {/* Скрипт Telegram WebApp для корректной инициализации */}
        <Script
          src="https://telegram.org/js/telegram-web-app.js"
          strategy="beforeInteractive"
        />

        {/* Скрипт для загрузки глобальной темы с сервера и применения её вместе с локальным режимом */}
        <Script id="global-theme-loader" strategy="beforeInteractive">
          {`
            (function() {
              try {
                // Восстанавливаем локальные настройки (только светлый/темный режим)
                const savedMode = localStorage.getItem('themeMode') || 'light';
                
                // Функция для применения глобальной темы вместе с локальным режимом
                function applyThemeWithMode(baseTheme, mode) {
                  const theme = mode === 'dark' ? 
                    (baseTheme === 'light' ? 'dark' : baseTheme + '-dark') : 
                    baseTheme;
                  
                  // Устанавливаем класс на html-элементе
                  if (mode === 'dark') {
                    document.documentElement.classList.add('dark');
                  } else {
                    document.documentElement.classList.remove('dark');
                  }
                  
                  // Устанавливаем data-theme атрибут
                  document.documentElement.setAttribute('data-theme', theme);
                  
                  // Сохраняем тему для next-themes
                  localStorage.setItem('theme', theme);
                  
                  console.log('Applied theme:', theme, 'with mode:', mode);
                }
                
                // Применяем сохраненный режим с дефолтной темой пока загружаем глобальную
                applyThemeWithMode('loanza', savedMode);
                
                // Проверяем, есть ли кэшированные настройки темы
                const cachedBaseTheme = sessionStorage.getItem('site-settings-theme');
                
                if (cachedBaseTheme) {
                  console.log('Using cached base theme:', cachedBaseTheme);
                  applyThemeWithMode(cachedBaseTheme, savedMode);
                } else {
                  // Загружаем глобальные настройки с сервера только если нет в кэше
                  fetch('/api/site-settings')
                    .then(response => response.json())
                    .then(data => {
                      if (data.baseTheme) {
                        // Сохраняем в сессионное хранилище
                        sessionStorage.setItem('site-settings-theme', data.baseTheme);
                        applyThemeWithMode(data.baseTheme, savedMode);
                      }
                    })
                    .catch(error => {
                      console.error('Error loading global theme:', error);
                    });
                }
              } catch(e) {
                console.error('Error in global theme loader:', e);
              }
            })();
          `}
        </Script>

        {/* Скрипт для инъекции COMPANY_INDUSTRY в глобальный scope */}
        <Script id="inject-compunknown-industry" strategy="beforeInteractive">
          {`
            (function() {
              try {
                // Получаем COMPANY_INDUSTRY из environment (переменная передаётся через next/config)
                // Это значение было установлено при деплое на Vercel
                window.__COMPANY_INDUSTRY__ = '${process.env.COMPANY_INDUSTRY || 'BEAUTY'}';
                console.log('Injected COMPANY_INDUSTRY:', window.__COMPANY_INDUSTRY__);
              } catch(e) {
                console.error('Error injecting COMPANY_INDUSTRY:', e);
                // Fallback to BEAUTY if injection fails
                window.__COMPANY_INDUSTRY__ = 'BEAUTY';
              }
            })();
          `}
        </Script>

        {/* Инлайн скрипт для раннего обнаружения Telegram и применения стилей */}
        <Script id="telegram-webapp-detection" strategy="beforeInteractive">
          {`
            (function() {
              try {
                if (window.Telegram && window.Telegram.WebApp) {
                  console.log('Early detection: Running in Telegram WebApp');
                  
                  // Функция для сброса стилей хедера на десктопе - определяем до использования
                  function resetHeaderDesktop() {
                    const header = document.querySelector('header');
                    if (header && window.innerWidth > 768) {
                      // Полностью сбрасываем все инлайн-стили
                      header.removeAttribute('style');
                      // Добавляем базовый стиль для десктопа с отступом слева 100px
                      header.classList.add('desktop-header');
                      header.style.paddingLeft = '100px';
                    }
                  }
                  
                  // Проверка мобильного устройства
                  var isMobile = window.innerWidth <= 768;
                  document.documentElement.classList.add('telegram-webapp');
                  document.body.classList.add('telegram-webapp');
                  
                  if (isMobile) {
                    document.documentElement.classList.add('telegram-mobile');
                    document.body.classList.add('telegram-mobile');
                    console.log('Early detection: Mobile device detected');
                    
                    var style = document.createElement('style');
                    style.textContent = "body.telegram-mobile{padding-top:100px !important} header{top:100px !important; z-index:10000 !important; position:fixed !important; transform:none !important; will-change:transform !important; height:50px !important; bottom:auto !important;} main{padding-top:10px !important;} html,body{overscroll-behavior-y:none;}";
                    
                    // Check if we're on employee dashboard and remove margin-top for those pages
                    if (window.location.pathname.includes('/employee-dashboard')) {
                      style.textContent = "body.telegram-mobile{padding-top:100px !important} header{top:100px !important; z-index:10000 !important; position:fixed !important; transform:none !important; will-change:transform !important; height:50px !important; bottom:auto !important;} main{padding-top:10px !important;} html,body{overscroll-behavior-y:none;}";
                    } else {
                      style.textContent = "body.telegram-mobile{padding-top:100px !important} header{top:100px !important; z-index:10000 !important; position:fixed !important; transform:none !important; will-change:transform !important; height:50px !important; bottom:auto !important;} main{padding-top:10px !important;} html,body{overscroll-behavior-y:none;}";
                    }
                    
                    document.head.appendChild(style);
                  } else {
                    console.log('Early detection: Desktop device detected, no padding added');
                    // Add class for desktop Telegram WebApp but don't add any margin or padding to main
                    document.documentElement.classList.add('telegram-webapp-desktop');
                    document.body.classList.add('telegram-webapp-desktop');
                  }
                  
                  // Улучшенный слушатель изменения размера окна с debounce
                  let resizeTimer;
                  window.addEventListener('resize', function() {
                    if (resizeTimer) clearTimeout(resizeTimer);
                    resizeTimer = setTimeout(function() {
                      var newIsMobile = window.innerWidth <= 768;
                      console.log('Screen resize detected:', newIsMobile ? 'mobile' : 'desktop');
                      
                      if (newIsMobile !== isMobile) {
                        isMobile = newIsMobile;
                        if (isMobile) {
                          document.documentElement.classList.add('telegram-mobile');
                          document.body.classList.add('telegram-mobile');
                          
                          // Применяем мобильные стили хедера
                          var header = document.querySelector('header');
                          if (header) {
                            header.style.position = 'fixed';
                            header.style.top = '100px';
                            header.style.zIndex = '10000';
                            header.style.height = '50px';
                            header.style.width = '100%';
                            header.style.left = '0';
                            header.style.right = '0';
                          }
                        } else {
                          document.documentElement.classList.remove('telegram-mobile');
                          document.body.classList.remove('telegram-mobile');
                          document.documentElement.classList.add('telegram-webapp-desktop');
                          document.body.classList.add('telegram-webapp-desktop');
                          resetHeaderDesktop();
                          
                          // Удаляем мобильные стили хедера
                          var header = document.querySelector('header');
                          if (header) {
                            header.style.position = '';
                            header.style.top = '';
                            header.style.zIndex = '';
                            header.style.height = '';
                            header.style.width = '';
                            header.style.left = '';
                            header.style.right = '';
                            header.style.transform = '';
                            header.style.margin = '';
                            header.style.padding = '';
                          }
                          
                          // Сбрасываем стили для main
                          var main = document.querySelector('main');
                          if (main) {
                            main.style.marginTop = '';
                            main.style.paddingTop = '';
                          }
                          
                          // Сбрасываем padding для body
                          document.body.style.paddingTop = '';
                        }
                      }
                    }, 150); // Уменьшаем задержку для более быстрой реакции
                  });
                  
                  // Устанавливаем обработчик для применения стилей при загрузке страницы - поможет при обновлении
                  document.addEventListener('DOMContentLoaded', function() {
                    console.log('DOMContentLoaded: Re-applying mobile/desktop styles');
                    var currentIsMobile = window.innerWidth <= 768;
                    if (currentIsMobile) {
                      document.documentElement.classList.add('telegram-mobile');
                      document.body.classList.add('telegram-mobile');
                      
                      // Устанавливаем стили для хедера
                      var header = document.querySelector('header');
                      if (header) {
                        header.style.position = 'fixed';
                        header.style.top = '100px';
                        header.style.zIndex = '10000';
                        header.style.height = '50px';
                        header.style.width = '100%';
                        header.style.left = '0';
                        header.style.right = '0';
                      }
                    } else {
                      document.documentElement.classList.remove('telegram-mobile');
                      document.documentElement.classList.add('telegram-webapp-desktop');
                      document.body.classList.add('telegram-webapp-desktop');
                      resetHeaderDesktop();
                    }
                  });
                }
              } catch(e) {
                console.error('Error in Telegram detection script:', e);
              }
            })();
          `}
        </Script>

        {/* Скрипт для фиксации хедера при скролле в Telegram WebApp */}
        <Script id="telegram-header-fix" strategy="afterInteractive">
          {`
            (function() {
              try {
                // Проверяем, находимся ли мы в Telegram WebApp на мобильном устройстве
                if (window.Telegram && window.Telegram.WebApp) {
                  console.log('Setting up header fix for Telegram WebApp');
                  
                  // Функция для фиксации хедера при скролле на мобильном
                  function fixHeaderMobile() {
                    const header = document.querySelector('header');
                    if (header && window.innerWidth <= 768) {
                      header.style.position = 'fixed';
                      header.style.top = '100px';
                      header.style.transform = 'none';
                      header.style.transition = 'none';
                      header.style.zIndex = '10000';
                      header.style.willChange = 'transform';
                      header.style.backfaceVisibility = 'hidden';
                      header.style.height = '50px';
                      header.style.margin = '0';
                      header.style.padding = '0';
                      header.style.bottom = 'auto';
                      header.style.width = '100%';
                      header.style.left = '0';
                      header.style.right = '0';
                    }
                  }
                  
                  // Функция для сброса стилей хедера на десктопе
                  function resetHeaderDesktop() {
                    const header = document.querySelector('header');
                    if (header && window.innerWidth > 768) {
                      // Полностью сбрасываем все инлайн-стили
                      header.removeAttribute('style');
                      // Добавляем базовый стиль для десктопа с отступом слева 100px
                      header.classList.add('desktop-header');
                      header.style.paddingLeft = '100px';
                    }
                  }
                  
                  // Определяем текущий тип устройства и применяем соответствующие стили
                  function handleResize() {
                    if (window.innerWidth <= 768) {
                      document.documentElement.classList.add('telegram-mobile');
                      document.body.classList.add('telegram-mobile');
                      fixHeaderMobile();
                      
                      // Add custom handling for employee dashboard pages
                      const main = document.querySelector('main');
                      if (main && window.location.pathname.includes('/employee-dashboard')) {
                        main.style.marginTop = '0';
                        main.style.paddingTop = '10px';
                      } else if (main) {
                        main.style.paddingTop = '10px';
                      }
                    } else {
                      document.documentElement.classList.remove('telegram-mobile');
                      document.body.classList.add('telegram-webapp-desktop');
                      document.documentElement.classList.add('telegram-webapp-desktop');
                      resetHeaderDesktop();
                      
                      // Сбрасываем стили для main
                      const main = document.querySelector('main');
                      if (main) {
                        main.style.marginTop = '';
                        main.style.paddingTop = '';
                      }
                      
                      // Сбрасываем padding для body
                      document.body.style.paddingTop = '';
                    }
                  }
                  
                  // Применяем настройки при загрузке
                  handleResize();
                  
                  // Отслеживаем изменение размера окна с debounce
                  let resizeTimer;
                  window.addEventListener('resize', function() {
                    if (resizeTimer) clearTimeout(resizeTimer);
                    resizeTimer = setTimeout(handleResize, 150);
                  });
                  
                  // Также применяем после полной загрузки страницы
                  window.addEventListener('load', handleResize);
                  
                  // Повторно применяем стили через короткие промежутки времени для большей надежности
                  // Это поможет при перезагрузке страницы
                  setTimeout(handleResize, 100);
                  setTimeout(handleResize, 500);
                  setTimeout(handleResize, 1000);
                  
                  // И при изменении ориентации устройства
                  window.addEventListener('orientationchange', function() {
                    // Небольшая задержка для корректного определения размеров после изменения ориентации
                    setTimeout(handleResize, 200);
                  });
                }
              } catch(e) {
                console.error('Error in header fix script:', e);
              }
            })();
          `}
        </Script>

        {/* Добавить после существующих скриптов для Telegram WebApp */}
        <Script id="telegram-header-fix-immediate" strategy="beforeInteractive">
          {`
            (function() {
              try {
                // Объявляем функцию для обнаружения мобильного устройства
                function detectMobileAndApplyStyles() {
                  const isMobile = window.innerWidth <= 768;
                  
                  if (window.Telegram && window.Telegram.WebApp) {
                    // Добавляем базовые классы
                    document.documentElement.classList.add('telegram-webapp');
                    document.body.classList.add('telegram-webapp');
                    
                    if (isMobile) {
                      console.log('Immediate mobile detection on page load/refresh');
                      document.documentElement.classList.add('telegram-mobile');
                      document.body.classList.add('telegram-mobile');
                      document.documentElement.classList.remove('telegram-webapp-desktop');
                      document.body.classList.remove('telegram-webapp-desktop');
                      
                      // Фиксируем стили для header сразу
                      const header = document.querySelector('header');
                      if (header) {
                        header.style.transition = 'none';
                        header.style.animation = 'none';
                        header.style.willChange = 'auto';
                        header.style.position = 'fixed';
                        header.style.top = '100px';
                        header.style.left = '0';
                        header.style.right = '0';
                        header.style.zIndex = '10000';
                        header.style.height = '50px';
                      }
                      
                      // Применяем дополнительные стили для mobile
                      document.body.style.paddingTop = '100px';
                    } else {
                      console.log('Immediate desktop detection on page load/refresh');
                      document.documentElement.classList.remove('telegram-mobile');
                      document.body.classList.remove('telegram-mobile');
                      document.documentElement.classList.add('telegram-webapp-desktop');
                      document.body.classList.add('telegram-webapp-desktop');
                      
                      // Сбрасываем стили для header
                      const header = document.querySelector('header');
                      if (header) {
                        header.removeAttribute('style');
                        header.classList.add('desktop-header');
                      }
                      
                      // Сбрасываем дополнительные стили
                      document.body.style.paddingTop = '';
                    }
                  }
                }
                
                // Применяем стили к header немедленно, до загрузки других скриптов
                document.addEventListener('DOMContentLoaded', function() {
                  detectMobileAndApplyStyles();
                });
                
                // Пробуем зафиксировать header даже до DOMContentLoaded
                if (document.readyState === 'loading') {
                  document.addEventListener('readystatechange', function() {
                    if (document.readyState === 'interactive' || document.readyState === 'complete') {
                      detectMobileAndApplyStyles();
                    }
                  });
                } else {
                  // Если страница уже загружена (например, при обновлении)
                  detectMobileAndApplyStyles();
                }
                
                // Также применяем при загрузке страницы и через короткое время после
                window.addEventListener('load', detectMobileAndApplyStyles);
                setTimeout(detectMobileAndApplyStyles, 200);
                setTimeout(detectMobileAndApplyStyles, 500);
                
              } catch(e) {
                console.error('Error in header immediate fix script:', e);
              }
            })();
          `}
        </Script>

        {/* Script to forcefully remove Telegram login iframe */}
        <Script id="remove-telegram-login-iframe" strategy="afterInteractive">
          {`
            (function removeLoginIframe() {
              // Find and remove all Telegram login iframes, not just by ID
              function removeTelegramIframes() {
                // Remove by ID (multiple potential IDs)
                ['telegram-login-LumiaApp', 'telegram-login-LumiApp'].forEach(id => {
                  const iframe = document.getElementById(id);
                  if (iframe) {
                    console.log('Removing Telegram login iframe by ID:', id);
                    iframe.remove();
                  }
                });
                
                // Also remove by iframe attributes
                document.querySelectorAll('iframe[src*="oauth.telegram.org"]').forEach(frame => {
                  console.log('Removing Telegram login iframe by src attribute');
                  frame.remove();
                });
                
                // Also check for iframe inside any telegram login container
                document.querySelectorAll('#telegram-login iframe').forEach(frame => {
                  console.log('Removing Telegram login iframe from container');
                  frame.remove();
                });
              }
              
              // Run immediately
              removeTelegramIframes();
              
              // Also run after a short delay to catch any dynamically added iframes
              setTimeout(removeTelegramIframes, 500);
              
              // And set up a mutation observer to catch any that might be added later
              const observer = new MutationObserver(mutations => {
                for (const mutation of mutations) {
                  if (mutation.addedNodes.length) {
                    removeTelegramIframes();
                    break;
                  }
                }
              });
              
              // Start observing
              observer.observe(document.body, { 
                childList: true,
                subtree: true 
              });
            })();
          `}
        </Script>

        {/* Fix scrolling issues on booking page */}
        <Script id="fix-booking-scrolling" strategy="afterInteractive">
          {`
            (function() {
              try {
                function fixBookingScrolling() {
                  // Check if we're on the booking page
                  if (window.location.pathname.includes('/booking')) {
                    console.log('Fixing booking page scrolling');
                    
                    // Make sure body is scrollable
                    document.body.style.overflow = 'auto';
                    document.body.style.height = 'auto';
                    document.body.style.position = 'relative';
                    document.body.style.overscrollBehavior = 'none';
                    document.body.style.touchAction = 'pan-y';
                    document.body.style.WebkitOverflowScrolling = 'touch';
                    
                    // Fix any nested scrollable elements
                    const scrollContainers = document.querySelectorAll('.scroll-container, [class*="overflow-"]');
                    scrollContainers.forEach(container => {
                      container.style.overflow = 'auto';
                      container.style.height = 'auto';
                      container.style.maxHeight = 'none';
                      container.style.position = 'relative';
                      container.style.WebkitOverflowScrolling = 'touch';
                    });
                    
                    // Make sure main is scrollable
                    const main = document.querySelector('main');
                    if (main) {
                      main.style.overflow = 'auto';
                      main.style.height = 'auto';
                      main.style.position = 'relative';
                      main.style.WebkitOverflowScrolling = 'touch';
                    }
                    
                    // Ensure the right viewport settings for mobile
                    if (window.Telegram && window.Telegram.WebApp) {
                      console.log('Adjusting Telegram WebApp viewport');
                      
                      // Отключаем вертикальные свайпы чтобы предотвратить случайное закрытие приложения
                      if (window.Telegram.WebApp.disableVerticalSwipes) {
                        window.Telegram.WebApp.disableVerticalSwipes();
                        console.log('Disabled vertical swipes to prevent app closure');
                      }

                      if (window.Telegram.WebApp.expand) {
                        window.Telegram.WebApp.expand();
                      }

                      // Set the viewport height after a small delay
                      setTimeout(() => {
                        if (window.Telegram.WebApp.setViewportHeight) {
                          window.Telegram.WebApp.setViewportHeight();
                        }
                      }, 100);
                    }
                    
                    // Fix header position for Telegram
                    if (document.body.classList.contains('telegram-mobile')) {
                      const header = document.querySelector('header');
                      if (header) {
                        header.classList.add('telegram-header');
                        header.style.position = 'fixed';
                        header.style.top = '0';
                        header.style.left = '0';
                        header.style.right = '0';
                        header.style.zIndex = '1000';
                      }
                    }

                    // Предотвращаем случайное закрытие приложения при свайпе вниз
                    document.addEventListener('touchstart', function(e) {
                      if (e.touches[0].clientY < 100) {
                        e.preventDefault();
                      }
                    }, { passive: false });

                    // Добавляем обработчик для предотвращения bouncing эффекта
                    document.addEventListener('touchmove', function(e) {
                      const target = e.target;
                      if (!target || !('scrollTop' in target)) return;
                      const scrollTop = target.scrollTop || 0;
                      const scrollHeight = target.scrollHeight || 0;
                      const clientHeight = target.clientHeight || 0;
                      const isAtTop = scrollTop === 0;
                      const isAtBottom = scrollHeight - scrollTop === clientHeight;
                      
                      if ((isAtTop && e.touches[0].clientY > e.touches[0].screenY) ||
                          (isAtBottom && e.touches[0].clientY < e.touches[0].screenY)) {
                        e.preventDefault();
                      }
                    }, { passive: false });
                  }
                }
                
                // Run once at load
                if (document.readyState === 'interactive' || document.readyState === 'complete') {
                  fixBookingScrolling();
                } else {
                  document.addEventListener('DOMContentLoaded', fixBookingScrolling);
                }
                
                // Also run after page transitions
                window.addEventListener('popstate', fixBookingScrolling);
                
                // Run once more after everything is loaded
                window.addEventListener('load', fixBookingScrolling);
                
                // Fix scrolling after unknown resize
                window.addEventListener('resize', fixBookingScrolling);

                // Run the fix every second for the first 10 seconds to ensure it's applied
                let fixInterval = setInterval(fixBookingScrolling, 1000);
                setTimeout(() => clearInterval(fixInterval), 10000);
                
              } catch(e) {
                console.error('Error fixing booking page scrolling:', e);
              }
            })();
          `}
        </Script>

        <script dangerouslySetInnerHTML={{
          __html: `
            (function() {
              try {
                // Восстанавливаем тему из localStorage только для быстрого первичного отображения
                const savedTheme = localStorage.getItem('theme');
                const userThemeMode = localStorage.getItem('themeMode');
                
                if (savedTheme) {
                  // Применяем data-theme атрибут
                  document.documentElement.setAttribute('data-theme', savedTheme);
                  
                  // Добавляем класс dark если тема темная
                  const isDark = savedTheme === 'dark' || savedTheme.endsWith('-dark') || userThemeMode === 'dark';
                  if (isDark) {
                    document.documentElement.classList.add('dark');
                  } else {
                    document.documentElement.classList.remove('dark');
                  }
                  
                  console.log('Initial theme from localStorage:', savedTheme);
                }
              } catch (e) {
                console.error('Error in initial theme setup:', e);
              }
            })();
          `
        }} />
      </head>
      <body className={`${inter.className} scrollbar-hide`} suppressHydrationWarning>
        <ThemeProvider
          attribute="class"
          defaultTheme="system"
          enableSystem
          disableTransitionOnChange
        >
          <Providers>
            <SiteSettingsProvider>
              <TelegramProvider>
                <TelegramBackButton homeRoute="/" />
                <TelegramAutoAuth>
                  <TelegramAppWrapper>
                    <LoadingProvider>
                      <EditorProvider>
                        <ScrollToTop />
                        <PhoneVerificationBanner />
                        {children}
                        <CookieConsentBanner />
                        <Toaster />
                        <EditModal />
                      </EditorProvider>
                    </LoadingProvider>
                  </TelegramAppWrapper>
                </TelegramAutoAuth>
              </TelegramProvider>
            </SiteSettingsProvider>
          </Providers>
        </ThemeProvider>
      </body>
    </html>
  );
}
