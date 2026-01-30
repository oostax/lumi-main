"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useSession } from "next-auth/react";
import { UserNav } from "@/components/user-nav";
import { Button } from "@/components/ui/button";
import { useTelegram, isMobileDevice } from "@/components/telegram-provider";
import {
  Sheet,
  SheetContent,
  SheetTrigger,
  SheetClose,
} from "@/components/ui/sheet";
import { Menu, XIcon, Sparkles } from "lucide-react";
import { useTelegramAutoAuth } from "@/components/telegram-auto-auth";
import { Spinner } from "@/components/ui/spinner";
import { MANUAL_LOGOUT_KEY } from "@/hooks/use-telegram-auth";
import { ThemeToggle } from "@/components/theme-toggle";
import { useSiteSettings } from "@/components/site-settings-provider";
import { EditModeToggle } from "./inline-editor";
import { getTenantConfig, isModuleEnabled } from "@/lib/tenant-config";
import { getIndustryConfig } from "@/lib/industry-config";
import { motion } from "framer-motion";

// Константа для проверки флага выхода из localStorage
const LOGOUT_TIMESTAMP_KEY = "telegram_logout_timestamp";

// Оптимизированный компонент ссылки без лишней логики загрузки
function NavLink({ href, className, onClick, children }: { href: string; className?: string; onClick?: () => void; children: React.ReactNode }) {
  return (
    <Link href={href} className={className} onClick={onClick}>
      {children}
    </Link>
  );
}

export function Header() {
  const { data: session, status: sessionStatus } = useSession();
  const { webApp, isInTelegram } = useTelegram();
  const isMobile = isMobileDevice();
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const { isAutoAuthInProgress, isAutoAuthAttempted } = useTelegramAutoAuth();
  const [showAuthButtons, setShowAuthButtons] = useState(false);
  const [manualLogout, setManualLogout] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  
  // Получаем настройки из провайдера и вычисляем конфигурацию тенанта
  const { settings } = useSiteSettings();
  const tenantConfig = getTenantConfig(settings);
  const inventoryEnabled = isModuleEnabled(tenantConfig, "inventory");
  const industryConfig = getIndustryConfig(tenantConfig.industry);

  // Отслеживание скролла для изменения стиля хедера
  useEffect(() => {
    const handleScroll = () => {
      setScrolled(window.scrollY > 20);
    };

    window.addEventListener("scroll", handleScroll);
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  // Функция для проверки статуса выхода
  function checkLogoutStatus(): boolean {
    if (typeof window === 'undefined') return false;
    
    const logoutFlag = localStorage.getItem(MANUAL_LOGOUT_KEY) === "true";
    const hasTimestamp = Boolean(localStorage.getItem(LOGOUT_TIMESTAMP_KEY));
    
    // Если есть флаг выхода или метка времени выхода, считаем что пользователь вышел
    return logoutFlag || hasTimestamp;
  }

  // Проверяем статус выхода при монтировании и настраиваем слушатели изменений
  useEffect(() => {
    const checkAndUpdateLogoutState = () => {
      const isLoggedOut = checkLogoutStatus();
      
      if (isLoggedOut !== manualLogout) {
        setManualLogout(isLoggedOut);
        
        if (isLoggedOut) {
          setShowAuthButtons(true);
        }
      }
    };
    
    checkAndUpdateLogoutState();
    
    const handleStorageChange = (e: StorageEvent) => {
      if (e.key === MANUAL_LOGOUT_KEY || e.key === LOGOUT_TIMESTAMP_KEY) {
        checkAndUpdateLogoutState();
      }
    };
    
    window.addEventListener('storage', handleStorageChange);
    
    const customEvent = new CustomEvent('custom-storage-check');
    
    const intervalId = setInterval(() => {
      checkAndUpdateLogoutState();
      window.dispatchEvent(customEvent);
    }, 300);
    
    return () => {
      window.removeEventListener('storage', handleStorageChange);
      clearInterval(intervalId);
    };
  }, [manualLogout]);

  // Определяем, нужно ли показывать индикатор загрузки
  const shouldShowLoading = 
    !session?.user &&
    !manualLogout && 
    (isAutoAuthInProgress || (sessionStatus === 'loading' && !isAutoAuthAttempted));

  // Обновляем состояние кнопок авторизации при изменении статуса сессии
  useEffect(() => {
    if (manualLogout) {
      setShowAuthButtons(true);
    } 
    else if (sessionStatus === 'unauthenticated') {
      if (isInTelegram) {
        if (!isAutoAuthInProgress && isAutoAuthAttempted) {
          setShowAuthButtons(true);
        }
      } else {
        setShowAuthButtons(true);
      }
    } 
    else if (sessionStatus === 'authenticated') {
      setShowAuthButtons(false);
    }
  }, [sessionStatus, isAutoAuthInProgress, isAutoAuthAttempted, isInTelegram, manualLogout]);

  // Закрытие меню после перехода по ссылке
  const handleNavigate = () => {
    setIsMenuOpen(false);
  };

  // Определяем класс для хедера
  const headerClass = `${webApp && isMobile ? 'fixed top-[100px]' : 'sticky top-0'} z-[10000] w-full transition-all duration-300 ${
    scrolled
      ? 'bg-background/80 backdrop-blur-xl border-b border-border/50 shadow-sm'
      : 'bg-transparent border-b border-transparent'
  } ${webApp && isMobile ? 'telegram-header !transform-none' : ''}`;

  return (
    <motion.header
      className={headerClass}
      initial={{ y: -100 }}
      animate={{ y: 0 }}
      transition={{ duration: 0.5, ease: "easeOut" }}
    >
      <div className="max-w-7xl mx-auto flex items-center justify-between h-16 px-4 md:px-6">
        <div className="flex items-center gap-8">
          <div className="flex items-center gap-2">
            <NavLink href="/" className="flex items-center space-x-2 group">
              <motion.div
                className="flex items-center justify-center w-10 h-10 rounded-xl bg-primary/10 group-hover:bg-primary/20 transition-all duration-300"
                whileHover={{ scale: 1.05, rotate: 5 }}
                whileTap={{ scale: 0.95 }}
              >
                <Sparkles className="w-5 h-5 text-primary" />
              </motion.div>
              <span className="font-bold text-xl bg-gradient-to-r from-foreground to-foreground/70 bg-clip-text text-transparent">
                {settings?.projectName || "Lumi"}
              </span>
            </NavLink>
            
            <div className="md:hidden">
              <Sheet open={isMenuOpen} onOpenChange={setIsMenuOpen}>
                <SheetTrigger asChild>
                  <motion.div whileTap={{ scale: 0.95 }}>
                    <Button 
                      variant="ghost" 
                      size="icon" 
                      className="md:hidden hover:bg-primary/10"
                    >
                      <Menu className="h-5 w-5" />
                      <span className="sr-only">Меню</span>
                    </Button>
                  </motion.div>
                </SheetTrigger>
                <SheetContent side="left" className="px-6">
                  <div className="flex items-center justify-between mt-4 mb-10">
                    <NavLink href="/" className="flex items-center" onClick={handleNavigate}>
                      <span className="font-bold text-xl">{settings?.projectName || "Lumi"}</span>
                    </NavLink>
                    <SheetClose className="rounded-xs opacity-70 transition-opacity hover:opacity-100">
                      <XIcon className="size-5" />
                      <span className="sr-only">Закрыть</span>
                    </SheetClose>
                  </div>
                  <nav className="flex flex-col gap-6">
                    <NavLink 
                      href="/" 
                      className="text-base font-medium transition-colors hover:text-primary"
                      onClick={handleNavigate}
                    >
                      {industryConfig.terminology.client === 'пациент' ? 'Главная' : 'Главная'}
                    </NavLink>
                    <NavLink 
                      href="/services" 
                      className="text-base font-medium transition-colors hover:text-primary"
                      onClick={handleNavigate}
                    >
                      {industryConfig.terminology.services.charAt(0).toUpperCase() + industryConfig.terminology.services.slice(1)}
                    </NavLink>
                    {inventoryEnabled && (
                      <NavLink 
                        href="/dashboard/inventory" 
                        className="text-base font-medium transition-colors hover:text-primary"
                        onClick={handleNavigate}
                      >
                        Склад
                      </NavLink>
                    )}
                    <NavLink 
                      href="/stylists" 
                      className="text-base font-medium transition-colors hover:text-primary"
                      onClick={handleNavigate}
                    >
                      {industryConfig.terminology.specialists.charAt(0).toUpperCase() + industryConfig.terminology.specialists.slice(1)}
                    </NavLink>
                    <NavLink 
                      href="/salons" 
                      className="text-base font-medium transition-colors hover:text-primary"
                      onClick={handleNavigate}
                    >
                      {industryConfig.terminology.locations.charAt(0).toUpperCase() + industryConfig.terminology.locations.slice(1)}
                    </NavLink>
                  </nav>
                </SheetContent>
              </Sheet>
            </div>
          </div>
          
          <nav className="hidden md:flex items-center gap-2">
            <NavLink 
              href="/" 
              className="text-sm font-medium transition-all duration-200 px-3 py-2 rounded-lg hover:bg-primary/10 hover:text-primary"
            >
              Главная
            </NavLink>
            <NavLink 
              href="/services" 
              className="text-sm font-medium transition-all duration-200 px-3 py-2 rounded-lg hover:bg-primary/10 hover:text-primary"
            >
              {industryConfig.terminology.services.charAt(0).toUpperCase() + industryConfig.terminology.services.slice(1)}
            </NavLink>
            {inventoryEnabled && (
              <NavLink 
                href="/dashboard/inventory" 
                className="text-sm font-medium transition-all duration-200 px-3 py-2 rounded-lg hover:bg-primary/10 hover:text-primary"
              >
                Склад
              </NavLink>
            )}
            <NavLink 
              href="/stylists" 
              className="text-sm font-medium transition-all duration-200 px-3 py-2 rounded-lg hover:bg-primary/10 hover:text-primary"
            >
              {industryConfig.terminology.specialists.charAt(0).toUpperCase() + industryConfig.terminology.specialists.slice(1)}
            </NavLink>
            <NavLink 
              href="/salons" 
              className="text-sm font-medium transition-all duration-200 px-3 py-2 rounded-lg hover:bg-primary/10 hover:text-primary"
            >
              {industryConfig.terminology.locations.charAt(0).toUpperCase() + industryConfig.terminology.locations.slice(1)}
            </NavLink>
          </nav>
        </div>
        
        <div className="flex items-center gap-3">
          <ThemeToggle />
          <EditModeToggle />
          
          {session?.user ? (
            <UserNav user={session.user} />
          ) : shouldShowLoading ? (
            <div className="flex items-center gap-2 px-3">
              <Spinner size="sm" />
              <span className="text-xs text-muted-foreground hidden sm:inline">Проверка...</span>
            </div>
          ) : showAuthButtons ? (
            <div className="flex items-center gap-2">
              <Button 
                variant="ghost" 
                size="sm" 
                className="hidden sm:inline-flex hover:bg-primary/10"
                asChild
              >
                <NavLink href="/login">Войти</NavLink>
              </Button>
              <motion.div whileHover={{ scale: 1.05 }} whileTap={{ scale: 0.95 }}>
                <Button 
                  size="sm" 
                  className="bg-primary hover:bg-primary/90 shadow-sm"
                  asChild
                >
                  <NavLink href="/register">Регистрация</NavLink>
                </Button>
              </motion.div>
            </div>
          ) : null}
        </div>
      </div>
    </motion.header>
  );
} 