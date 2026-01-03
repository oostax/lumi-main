"use client"

import * as React from "react"
import { ThemeProvider as NextThemesProvider } from "next-themes"
import { useSiteSettings } from "./site-settings-provider"

export function ThemeProvider({
  children,
  ...props
}: React.ComponentProps<typeof NextThemesProvider>) {
  const [mounted, setMounted] = React.useState(false)
  const { settings, refreshSettings } = useSiteSettings()
  
  React.useEffect(() => {
    setMounted(true)
    
    const initializeTheme = () => {
      try {
        // Базовые классы Telegram WebApp, которые всегда должны быть
        const baseClasses = ["telegram-webapp", "telegram-mobile"]
        
        // Получаем текущий режим темы
        const isDarkMode = window.matchMedia('(prefers-color-scheme: dark)').matches
        
        // Получаем сохраненную тему из localStorage
        const storedTheme = localStorage.getItem('theme')
        
        // Проверяем тему из настроек сайта
        const siteTheme = settings.baseTheme || 'black'
        console.log(`Site theme from settings: ${siteTheme}`)
        
        // Определяем базовую тему и режим
        let baseThemeName = siteTheme
        let shouldBeDark = isDarkMode
        
        // Если есть сохраненная тема, используем её
        if (storedTheme) {
          // Проверяем, темная ли это тема
          shouldBeDark = storedTheme.endsWith('-dark')
          
          // Получаем базовое имя темы (без -dark суффикса)
          baseThemeName = shouldBeDark ? storedTheme.replace('-dark', '') : storedTheme
        } else {
          // Если нет сохраненной темы, используем тему из настроек сайта
          baseThemeName = siteTheme.endsWith('-dark') ? siteTheme.replace('-dark', '') : siteTheme
        }
        
        // Формируем полное имя темы с учетом режима
        const finalTheme = shouldBeDark ? `${baseThemeName}-dark` : baseThemeName
        
        // Устанавливаем data-theme атрибут напрямую для более быстрого применения
        document.documentElement.setAttribute('data-theme', finalTheme)
        
        // Добавляем/удаляем класс dark в зависимости от режима
        if (shouldBeDark) {
          document.documentElement.classList.add('dark')
        } else {
          document.documentElement.classList.remove('dark')
        }
        
        // Добавляем базовые классы для Telegram WebApp
        baseClasses.forEach(className => {
          if (!document.documentElement.classList.contains(className)) {
            document.documentElement.classList.add(className)
          }
        })
        
        // Сохраняем в localStorage текущую тему
        localStorage.setItem('theme', finalTheme)
        
        console.log("ThemeProvider initialized:", { 
          baseThemeName, 
          shouldBeDark, 
          finalTheme, 
          storedTheme, 
          siteTheme
        })
      } catch (error) {
        console.error("Error initializing theme:", error)
      }
    }
    
    // Инициализируем тему при монтировании компонента
    if (mounted && typeof window !== 'undefined') {
      // Проверяем, есть ли базовая тема в настройках
      if (settings && settings.baseTheme) {
        console.log("Using existing settings:", settings)
        initializeTheme()
      } else {
        // Проверяем наличие кэшированных настроек в localStorage
        try {
          const cachedSettings = localStorage.getItem('site-settings-cache')
          if (cachedSettings) {
            const parsedSettings = JSON.parse(cachedSettings)
            if (parsedSettings.baseTheme) {
              console.log("Using cached settings:", parsedSettings)
              initializeTheme()
              return
            }
          }
        } catch (error) {
          console.error("Error reading cached settings:", error)
        }
        
        // Если настройки не найдены в кэше, загружаем их с сервера
        console.log("No settings found, refreshing from API")
        refreshSettings().then(() => {
          console.log("Settings refreshed from API")
          initializeTheme()
        })
      }
    }
    
    // Слушаем изменения настроек сайта
    const handleSettingsChange = (event: CustomEvent) => {
      console.log("Settings changed event received:", event.detail)
      if (event.detail?.settings?.baseTheme) {
        const newBaseTheme = event.detail.settings.baseTheme
        console.log(`Applying new baseTheme: ${newBaseTheme}`)
        
        // Принудительно обновляем настройки в localStorage
        localStorage.removeItem('site-settings-cache')
        localStorage.removeItem('site-settings-cache-expiry')
        
        // Обновляем текущее состояние темы
        const isDarkMode = document.documentElement.classList.contains('dark')
        const newTheme = isDarkMode ? `${newBaseTheme}-dark` : newBaseTheme
        
        // Применяем новую тему
        document.documentElement.setAttribute('data-theme', newTheme)
        localStorage.setItem('theme', newTheme)
        
        console.log(`Applied new theme: ${newTheme} (isDarkMode: ${isDarkMode})`)
      }
    }
    
    if (typeof window !== 'undefined') {
      window.addEventListener('settingsChanged', handleSettingsChange as EventListener)
    }
    
    return () => {
      if (typeof window !== 'undefined') {
        window.removeEventListener('settingsChanged', handleSettingsChange as EventListener)
      }
    }
  }, [mounted, settings, refreshSettings])

  return (
    <NextThemesProvider 
      {...props}
      attribute="class"
      defaultTheme={settings.baseTheme || "loanza"}
      value={{
        light: settings.baseTheme || "loanza",
        dark: `${settings.baseTheme || "loanza"}-dark`,
        black: "black",
        "black-dark": "black-dark",
        loanza: "loanza",
        "loanza-dark": "loanza-dark",
        aurora: "aurora",
        "aurora-dark": "aurora-dark",
        sunset: "sunset",
        "sunset-dark": "sunset-dark",
        emerald: "emerald",
        "emerald-dark": "emerald-dark",
        cosmic: "cosmic",
        "cosmic-dark": "cosmic-dark",
        system: settings.baseTheme || "loanza"
      }}
      enableSystem={true}
      enableColorScheme={false}
      forcedTheme={mounted ? undefined : settings.baseTheme || "loanza"}
    >
      {children}
    </NextThemesProvider>
  )
}