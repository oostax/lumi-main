"use client"

import * as React from "react"
import { Moon, Sun } from "lucide-react"
import { useTheme } from "next-themes"

import { Button } from "@/components/ui/button"

export function ThemeToggle() {
  const { theme, setTheme, resolvedTheme } = useTheme()
  const [mounted, setMounted] = React.useState(false)
  const [isDarkMode, setIsDarkMode] = React.useState(false)
  const [baseTheme, setBaseTheme] = React.useState<string>('black') // По умолчанию black
  
  // Убедимся, что компонент монтирован и инициализируем состояние иконки
  React.useEffect(() => {
    setMounted(true)
    
    const initializeToggle = async () => {
      try {
        // Получаем базовую тему из API
        const response = await fetch('/api/site-settings')
        if (response.ok) {
          const data = await response.json()
          if (data?.baseTheme) {
            // Проверяем сохраненную тему в localStorage
            const savedTheme = localStorage.getItem('theme')
            
            // Извлекаем базовую тему без -dark суффикса
            let extractedBaseTheme = data.baseTheme
            if (extractedBaseTheme.endsWith('-dark')) {
              extractedBaseTheme = extractedBaseTheme.replace('-dark', '')
            }
            
            console.log(`Setting baseTheme to: ${extractedBaseTheme} (from API)`)
            setBaseTheme(extractedBaseTheme)
            
            // Определяем текущую тему
            const themeToUse = savedTheme || data.baseTheme
            console.log(`Theme to use: ${themeToUse} (savedTheme: ${savedTheme || 'none'})`)
            
            // Определяем текущий режим темы
            const isDark = themeToUse.endsWith('-dark')
            setIsDarkMode(isDark)
            
            // Устанавливаем тему через next-themes API если она отличается от текущей
            if (theme !== themeToUse) {
              console.log(`Setting theme to: ${themeToUse} (current: ${theme})`)
              setTheme(themeToUse)
            }
            
            console.log("ThemeToggle initialized:", { 
              isDarkMode: isDark, 
              baseTheme: extractedBaseTheme, 
              savedTheme,
              themeToUse,
              resolvedTheme, 
              theme 
            })
          }
        }
      } catch (error) {
        console.error("Error initializing theme toggle:", error)
      }
    }
    
    initializeToggle()
  }, [theme, resolvedTheme, setTheme])
  
  const toggleTheme = () => {
    // Инвертируем состояние темного режима
    const newIsDark = !isDarkMode
    setIsDarkMode(newIsDark)
    
    console.log(`Toggle theme - baseTheme: ${baseTheme}, newIsDark: ${newIsDark}`)
    
    // Формируем новую тему на основе базовой темы и нового режима
    const newTheme = newIsDark ? `${baseTheme}-dark` : baseTheme
    console.log(`Toggling to new theme: ${newTheme}`)
    
    // Напрямую устанавливаем атрибуты в DOM
    if (typeof window !== 'undefined') {
      document.documentElement.setAttribute('data-theme', newTheme)
      if (newIsDark) {
        document.documentElement.classList.add('dark')
      } else {
        document.documentElement.classList.remove('dark')
      }
      
      // Сохраняем согласованные настройки в localStorage
      localStorage.setItem('theme', newTheme)
      localStorage.setItem('themeMode', newIsDark ? 'dark' : 'light')
    }
    
    // Устанавливаем тему через next-themes API
    setTheme(newTheme)
  }
  
  // Если компонент не монтирован, не рендерим ничего или рендерим заглушку
  if (!mounted) {
    return <Button variant="outline" size="icon" />
  }

  return (
    <Button
      variant="outline"
      size="icon"
      onClick={toggleTheme}
      aria-label="Смена темы"
    >
      <Sun className={`h-[1.2rem] w-[1.2rem] transition-all ${
        isDarkMode ? '-rotate-90 scale-0' : 'rotate-0 scale-100'
      }`} />
      <Moon className={`absolute h-[1.2rem] w-[1.2rem] transition-all ${
        isDarkMode ? 'rotate-0 scale-100' : 'rotate-90 scale-0'
      }`} />
      <span className="sr-only">Смена темы</span>
    </Button>
  )
} 