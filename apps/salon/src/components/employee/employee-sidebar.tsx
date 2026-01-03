"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { IconHome, IconUsers, IconCalendarEvent, IconSettings, IconMenu2, IconX, IconChevronRight, IconExternalLink, IconCash, IconChevronLeft, IconMessageStar, IconUserCircle, IconClock } from "@tabler/icons-react";
import { motion, AnimatePresence } from "framer-motion";

interface SidebarItem {
  title: string;
  icon: React.ReactNode;
  href: string;
}

export function EmployeeSidebar() {
  const pathname = usePathname();
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [isMounted, setIsMounted] = useState(false);
  const [isDesktop, setIsDesktop] = useState(false);
  const [isCollapsed, setIsCollapsed] = useState(false);
  
  // Set isMounted to true when component mounts (client-side only)
  useEffect(() => {
    setIsMounted(true);
    setIsDesktop(window.innerWidth >= 768);
    
    // Проверяем сохраненное состояние сайдбара
    const savedCollapsedState = localStorage.getItem('employeeSidebarCollapsed');
    if (savedCollapsedState) {
      setIsCollapsed(savedCollapsedState === 'true');
    }
    
    const handleResize = () => {
      setIsDesktop(window.innerWidth >= 768);
    };
    
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);
  
  // Закрыть меню при изменении маршрута
  useEffect(() => {
    setIsMobileMenuOpen(false);
  }, [pathname]);
  
  // Блокировать прокрутку body при открытом мобильном меню
  useEffect(() => {
    if (isMobileMenuOpen) {
      document.body.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = 'auto';
    }
    
    return () => {
      document.body.style.overflow = 'auto';
    };
  }, [isMobileMenuOpen]);
  
  const toggleMobileMenu = () => {
    setIsMobileMenuOpen(!isMobileMenuOpen);
  };
  
  const toggleCollapse = () => {
    const newState = !isCollapsed;
    setIsCollapsed(newState);
    localStorage.setItem('employeeSidebarCollapsed', String(newState));
  };
  
  const sidebarItems: SidebarItem[] = [
    {
      title: "Главная",
      icon: <IconHome className="h-5 w-5" />,
      href: "/employee-dashboard",
    },
    {
      title: "Мои записи",
      icon: <IconCalendarEvent className="h-5 w-5" />,
      href: "/employee-dashboard/appointments",
    },
    {
      title: "Расписание",
      icon: <IconClock className="h-5 w-5" />,
      href: "/employee-dashboard/schedule",
    },
    {
      title: "Мои клиенты",
      icon: <IconUsers className="h-5 w-5" />,
      href: "/employee-dashboard/clients",
    },
    {
      title: "Мои отзывы",
      icon: <IconMessageStar className="h-5 w-5" />,
      href: "/employee-dashboard/reviews",
    },
    {
      title: "Финансы",
      icon: <IconCash className="h-5 w-5" />,
      href: "/employee-dashboard/finance",
    },
    {
      title: "Профиль",
      icon: <IconUserCircle className="h-5 w-5" />,
      href: "/employee-dashboard/profile",
    },
    {
      title: "Вернуться на сайт",
      icon: <IconExternalLink className="h-5 w-5" />,
      href: "/",
    },
  ];

  // Анимация для пунктов меню
  const itemVariants = {
    hidden: { opacity: 0, x: -15 },
    visible: (i: number) => ({
      opacity: 1,
      x: 0,
      transition: {
        delay: i * 0.05,
        duration: 0.3,
      }
    }),
  };
  
  // Анимация для мобильного меню
  const menuVariants = {
    hidden: {
      x: "-100%",
      opacity: 0,
      transition: {
        duration: 0.3,
        ease: "easeInOut"
      }
    },
    visible: {
      x: 0,
      opacity: 1,
      transition: {
        duration: 0.3,
        ease: "easeInOut",
        staggerChildren: 0.1,
        when: "beforeChildren"
      }
    }
  };
  
  // Анимация для затемнения фона
  const overlayVariants = {
    hidden: { opacity: 0 },
    visible: { opacity: 1 },
  };

  // Don't render animations until client-side is ready
  const shouldAnimateMobile = isMounted && isMobileMenuOpen && !isDesktop;

  return (
    <>
      {/* Мобильная шапка */}
      <div className="md:hidden fixed top-0 left-0 right-0 z-[1000] bg-background dark:bg-black text-foreground dark:text-muted-foreground p-4 flex justify-between items-center shadow-md !fixed admin-mobile-header-fixed admin-mobile-header-with-bg">
        <motion.button 
          onClick={toggleMobileMenu}
          className="p-2 rounded-full hover:bg-muted/10 dark:hover:bg-background/10 transition-colors duration-200"
          whileTap={{ scale: 0.9 }}
        >
          {isMobileMenuOpen ? (
            <IconX className="h-6 w-6" />
          ) : (
            <IconMenu2 className="h-6 w-6" />
          )}
        </motion.button>
        <Link href="/employee-dashboard" className="flex items-center">
          <motion.div 
            initial={{ scale: 0.8, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            transition={{ duration: 0.3 }}
            className="text-xl font-semibold"
          >
            Панель сотрудника
          </motion.div>
        </Link>
        <div className="w-10"></div> {/* Пустой div для центрирования заголовка */}
      </div>
      
      {/* Мобильное меню - выезжающее сбоку */}
      <AnimatePresence>
        {shouldAnimateMobile && (
          <>
            {/* Затемнение фона */}
            <motion.div
              className="fixed inset-0 bg-black/40 z-[1001] md:hidden"
              initial="hidden"
              animate="visible"
              exit="hidden"
              variants={overlayVariants}
              onClick={toggleMobileMenu}
            />
            
            {/* Меню */}
            <motion.div
              className="fixed left-0 top-0 bottom-0 w-3/4 max-w-[300px] z-[1002] bg-card shadow-xl dark:shadow-primary/10 pt-16 overflow-y-auto"
              initial="hidden"
              animate="visible"
              exit="hidden"
              variants={menuVariants}
            >
              <div className="p-4">
                <motion.nav className="flex flex-col gap-2">
                  {sidebarItems.map((item, i) => (
                    <motion.div
                      key={item.title}
                      custom={i}
                      variants={itemVariants}
                    >
                      <Link
                        href={item.href}
                        className={`flex items-center gap-3 px-3 py-2 rounded-md transition-colors ${
                          pathname === item.href
                            ? "bg-primary text-primary-foreground"
                            : "hover:bg-muted/50 dark:hover:bg-muted/30"
                        }`}
                      >
                        {item.icon}
                        <span>{item.title}</span>
                      </Link>
                    </motion.div>
                  ))}
                </motion.nav>
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>
      
      {/* Десктопная боковая панель */}
      <div
        className={`hidden md:flex flex-col border-r shadow-sm relative ${
          isCollapsed ? "w-16" : "w-64"
        } transition-all duration-300 ease-in-out`}
      >
        {/* Кнопка сворачивания */}
        <button
          className="absolute -right-3 top-20 bg-primary text-primary-foreground rounded-full p-1 shadow-md hover:scale-110 transition-transform"
          onClick={toggleCollapse}
        >
          {isCollapsed ? (
            <IconChevronRight className="h-4 w-4" />
          ) : (
            <IconChevronLeft className="h-4 w-4" />
          )}
        </button>
        
        {/* Заголовок панели */}
        <div className="p-4 border-b">
          <Link href="/employee-dashboard" className="flex items-center gap-2">
            {isCollapsed ? (
              <IconUserCircle className="h-6 w-6" />
            ) : (
              <>
                <IconUserCircle className="h-6 w-6" />
                <span className="font-semibold">Панель сотрудника</span>
              </>
            )}
          </Link>
        </div>
        
        {/* Навигация */}
        <nav className="flex-1 p-4">
          <ul className="space-y-2">
            {sidebarItems.map((item) => (
              <li key={item.title}>
                <Link
                  href={item.href}
                  className={`flex items-center gap-3 px-3 py-2 rounded-md transition-colors ${
                    pathname === item.href
                      ? "bg-primary text-primary-foreground"
                      : "hover:bg-muted/50 dark:hover:bg-muted/30"
                  }`}
                >
                  {item.icon}
                  {!isCollapsed && <span>{item.title}</span>}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      </div>
    </>
  );
} 