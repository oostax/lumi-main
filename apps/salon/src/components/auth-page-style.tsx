"use client";

import { CSSProperties, useEffect } from "react";
import { useTelegram } from "@/components/telegram-provider";

interface AuthPageStyleProps {
  children: React.ReactNode;
  type: "login" | "register" | "reset-password" | "forgot-password";
  title?: string;
}

/**
 * Общий компонент для стилизации страниц авторизации, регистрации и восстановления пароля
 */
export default function AuthPageStyle({ children, type, title }: AuthPageStyleProps) {
  const { isInTelegram, safeAreaInset } = useTelegram();
  
  // Определяем заголовок в зависимости от типа страницы
  const pageTitle = title || {
    'login': 'Вход в аккаунт',
    'register': 'Регистрация',
    'reset-password': 'Сброс пароля',
    'forgot-password': 'Восстановление пароля'
  }[type];

  useEffect(() => {
    // Проверяем, что код выполняется в браузере
    if (typeof window !== "undefined") {
      // Проверяем, мобильное ли устройство (ширина < 768px)
      const isMobile = window.innerWidth < 768;
      
      if (isMobile) {
        // Добавляем класс к body для мобильных устройств
        document.body.classList.add("login-page");
        
        // Убираем класс при размонтировании компонента
        return () => {
          document.body.classList.remove("login-page");
        };
      }
    }
  }, []);

  // Стили для контейнера
  const containerStyle: CSSProperties = {
    display: "flex",
    flexDirection: "column",
    alignItems: "center",
    justifyContent: "center",
    minHeight: "100vh",
    padding: isInTelegram ? `${safeAreaInset.top + 10}px 20px ${safeAreaInset.bottom + 10}px` : "20px",
    position: "relative",
  };

  // Определяем дополнительные классы в зависимости от типа страницы
  const containerClass = `relative w-full login-page-container ${type === 'register' ? 'register-page-container' : ''}`;
  const childrenWrapperClass = `z-10 w-full max-w-md mx-auto md:shadow-lg md:rounded-lg md:border md:p-8 md:bg-card ${type === 'register' ? 'form-register-container' : ''}`;

  return (
    <div className={containerClass} style={containerStyle}>
      <div className={childrenWrapperClass}>
        <div className="mb-6 text-center">
          <h1 className="text-2xl font-bold tracking-tight animate-fade-in-up" style={{ animationDuration: '0.8s' }}>{pageTitle}</h1>
          <p className="text-sm text-muted-foreground mt-1 animate-fade-in" style={{ animationDuration: '1s', animationDelay: '200ms' }}>
            {type === 'login' && 'Войдите в свой аккаунт, чтобы продолжить'}
            {type === 'register' && 'Создайте аккаунт для доступа к сервису'}
            {type === 'reset-password' && 'Создайте новый пароль для вашего аккаунта'}
            {type === 'forgot-password' && 'Укажите email для восстановления доступа'}
          </p>
        </div>
        
        {/* Содержимое страницы */}
        {children}
      </div>
    </div>
  );
} 