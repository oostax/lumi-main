"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { IconHome, IconUsers, IconScissors, IconCalendarEvent, IconBuilding, IconSettings, IconMenu2, IconX, IconChevronRight, IconExternalLink, IconCash, IconChevronLeft, IconMessageStar, IconDiscount } from "@tabler/icons-react";
import { motion, AnimatePresence } from "framer-motion";
import { ThemeToggle } from "@/components/theme-toggle";
import { SortableSidebar, SidebarItem } from "@/components/admin/sortable-sidebar";
import { toast } from "sonner";
import { useSiteSettings } from "@/components/site-settings-provider";
import { getTenantConfig } from "@/lib/tenant-config";
import { getIndustryConfig } from "@/lib/industry-config";

export function AdminSidebar() {
  const { settings } = useSiteSettings();
  
  // Получаем industry напрямую из env или settings (без useState для избежания мерцания)
  const industry = process.env.NEXT_PUBLIC_COMPANY_INDUSTRY || settings.industry || 'BEAUTY';
  
  const industryConfig = getIndustryConfig(industry);
  const { terminology } = industryConfig;
  const pathname = usePathname();
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [isMounted, setIsMounted] = useState(false);
  const [isDesktop, setIsDesktop] = useState(false);
  const [isCollapsed, setIsCollapsed] = useState(false);
  const [sidebarItems, setSidebarItems] = useState<SidebarItem[]>([]);
  
  // Set isMounted to true when component mounts (client-side only)
  useEffect(() => {
    setIsMounted(true);
    setIsDesktop(window.innerWidth >= 768);
    
    // Проверяем сохраненное состояние сайдбара
    const savedCollapsedState = localStorage.getItem('adminSidebarCollapsed');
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
    localStorage.setItem('adminSidebarCollapsed', String(newState));
  };
  
  // Загрузка порядка элементов из localStorage
  useEffect(() => {
    const defaultSidebarItems: SidebarItem[] = [
      {
        id: "home",
        title: "Главная",
        icon: <IconHome className="h-5 w-5" />,
        href: "/admin",
      },
      {
        id: "services",
        title: "Услуги",
        icon: <IconScissors className="h-5 w-5" />,
        href: "/admin/services",
      },
      {
        id: "employees",
        title: "Сотрудники",
        icon: <IconUsers className="h-5 w-5" />,
        href: "/admin/employees",
      },
      {
        id: "appointments",
        title: "Записи",
        icon: <IconCalendarEvent className="h-5 w-5" />,
        href: "/admin/appointments",
      },
      {
        id: "reviews",
        title: "Отзывы",
        icon: <IconMessageStar className="h-5 w-5" />,
        href: "/admin/reviews",
      },
      {
        id: "finances",
        title: "Финансы",
        icon: <IconCash className="h-5 w-5" />,
        href: "/admin/finances",
      },
      {
        id: "promo-codes",
        title: "Промокоды",
        icon: <IconDiscount className="h-5 w-5" />,
        href: "/admin/promo-codes",
      },
      {
        id: "customers",
        title: "Клиенты",
        icon: <IconUsers className="h-5 w-5" />,
        href: "/admin/customers",
      },
      {
        id: "salons",
        title: terminology.locations.charAt(0).toUpperCase() + terminology.locations.slice(1),
        icon: <IconBuilding className="h-5 w-5" />,
        href: "/admin/salons",
      },
      {
        id: "settings",
        title: "Настройки",
        icon: <IconSettings className="h-5 w-5" />,
        href: "/admin/settings",
      },
      {
        id: "website",
        title: "Вернуться на сайт",
        icon: <IconExternalLink className="h-5 w-5" />,
        href: "/",
      },
    ];

    try {
      const savedSidebarItems = localStorage.getItem('admin-sidebar-items');
      if (savedSidebarItems) {
        const parsedItems = JSON.parse(savedSidebarItems);
        // Проверяем, что загруженные данные содержат все необходимые элементы
        const allIdsPresent = defaultSidebarItems.every(
          defaultItem => parsedItems.some(
            (item: SidebarItem) => item.id === defaultItem.id
          )
        );
        
        if (allIdsPresent) {
          // Восстанавливаем иконки из defaultSidebarItems, так как они не сохраняются в localStorage
          const itemsWithIcons = parsedItems.map((item: SidebarItem) => {
            const defaultItem = defaultSidebarItems.find(di => di.id === item.id);
            return {
              ...item,
              icon: defaultItem ? defaultItem.icon : null
            };
          });
          setSidebarItems(itemsWithIcons);
        } else {
          setSidebarItems(defaultSidebarItems);
        }
      } else {
        setSidebarItems(defaultSidebarItems);
      }
    } catch (error) {
      console.error("Error loading sidebar items from localStorage:", error);
      setSidebarItems(defaultSidebarItems);
    }
  }, []);

  // Обновление активного состояния для элементов боковой панели
  useEffect(() => {
    if (sidebarItems.length > 0) {
      const updatedItems = sidebarItems.map(item => ({
        ...item,
        isActive: item.href === "/admin" 
          ? pathname === "/admin" 
          : pathname === item.href || pathname?.startsWith(`${item.href}/`)
      }));
      setSidebarItems(updatedItems);
    }
  }, [pathname, sidebarItems.length]);
  
  // Сохранение порядка элементов в localStorage
  const handleReorderSidebarItems = (items: SidebarItem[]) => {
    // Сохраняем активное состояние
    const reorderedItems = items.map(item => ({
      ...item,
      isActive: item.href === "/admin" 
        ? pathname === "/admin" 
        : pathname === item.href || pathname?.startsWith(`${item.href}/`)
    }));
    
    setSidebarItems(reorderedItems);
    
    try {
      // Сохраняем в localStorage только id, title и href (без иконок и isActive)
      const itemsToSave = reorderedItems.map(({ id, title, href }) => ({ id, title, href }));
      localStorage.setItem('admin-sidebar-items', JSON.stringify(itemsToSave));
      toast.success("Порядок элементов сохранен");
    } catch (error) {
      console.error("Error saving sidebar items to localStorage:", error);
      toast.error("Не удалось сохранить порядок элементов");
    }
  };
  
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

  // Скрыть вторую ссылку "Вернуться на сайт" в нижней части боковой панели
  if (typeof document !== 'undefined') {
    // Удаляем только на клиентской стороне
    document.addEventListener('DOMContentLoaded', () => {
      // Найти лишнюю кнопку "Вернуться на сайт" по CSS-селектору из фото
      const duplicateLinks = document.querySelectorAll<HTMLAnchorElement>("a.flex.items-center.gap-2.text-muted-foreground\\/80");
      
      // Проверяем, есть ли дублирующиеся ссылки (больше одной)
      if (duplicateLinks.length > 1) {
        // Найдем и удалим самую нижнюю ссылку
        for (const link of duplicateLinks) {
          const spanElement = link.querySelector('span');
          if (spanElement && spanElement.textContent === 'Вернуться на сайт' && 
              link.closest('nav') === null) { // Если ссылка не находится внутри nav элемента
            link.style.display = 'none';
            break;
          }
        }
      }
    });
  }

  return (
    <>
      {/* Мобильная шапка */}
      <div className="md:hidden fixed top-0 left-0 right-0 z-[1000] bg-background dark:bg-black text-foreground dark:text-muted-foreground p-4 flex justify-between items-center shadow-md !fixed admin-mobile-header-fixed admin-mobile-header-with-bg max-md:flex md:!hidden lg:!hidden xl:!hidden">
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
        <Link href="/admin" className="flex items-center">
          <motion.div 
            initial={{ scale: 0.8, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            transition={{ duration: 0.5 }}
            className="flex items-center"
          >
            <span className="text-xl font-bold">Panel</span>
          </motion.div>
        </Link>
      </div>

      {/* Затемнение фона при открытом мобильном меню */}
      <AnimatePresence>
        {isMobileMenuOpen && !isDesktop && (
          <motion.div
            initial="hidden"
            animate="visible"
            exit="hidden"
            variants={overlayVariants}
            className="md:hidden fixed inset-0 bg-black/50 z-40"
            onClick={() => setIsMobileMenuOpen(false)}
          />
        )}
      </AnimatePresence>

      {/* Боковая панель - Десктоп вариант (статичный) */}
      {isMounted && isDesktop && (
        <motion.div 
          animate={{ 
            width: isCollapsed ? "4rem" : "16rem",
          }}
          transition={{ duration: 0.3 }}
          className="hidden md:flex md:flex-col fixed h-screen top-0 left-0 bg-muted dark:bg-background text-muted-foreground dark:text-foreground border-r border-border dark:border-border/10 z-[900] shrink-0 overflow-y-auto overflow-x-hidden"
        >
          {/* Логотип для десктопа */}
          <div className="p-5 border-b border-border/20 dark:border-border/10 flex justify-between items-center">
            {!isCollapsed && (
              <Link href="/admin" className="flex items-center">
                <div className="flex items-center">
                  <span className="text-xl font-bold">
                    Admin
                  </span>
                </div>
              </Link>
            )}
            
            {/* Кнопка сворачивания/разворачивания */}
            <motion.button
              onClick={toggleCollapse}
              className={`p-2 rounded-full hover:bg-background/10 dark:hover:bg-muted/10 transition-colors duration-200 ${isCollapsed ? 'w-full flex justify-center' : 'ml-auto'}`}
              whileTap={{ scale: 0.9 }}
              aria-label={isCollapsed ? "Развернуть меню" : "Свернуть меню"}
            >
              {isCollapsed ? (
                <IconChevronRight className="h-5 w-5" />
              ) : (
                <IconChevronLeft className="h-5 w-5" />
              )}
            </motion.button>
          </div>
          
          {/* Навигационное меню с возможностью сортировки */}
          <SortableSidebar 
            items={sidebarItems}
            onReorder={handleReorderSidebarItems}
            isCollapsed={isCollapsed}
          />
          
          {/* Theme Toggle button */}
          <div className={`
            p-3 border-t border-border/20 dark:border-border/10
            ${isCollapsed ? 'flex justify-center' : ''}
          `}>
            <ThemeToggle />
          </div>
        </motion.div>
      )}

      {/* Боковая панель - Мобильный вариант (с анимацией) */}
      {isMounted && !isDesktop && (
        <motion.aside
          className="fixed h-full z-[1001] md:hidden bg-muted dark:bg-background text-muted-foreground dark:text-foreground top-[160px] pt-2"
          initial={false}
          animate={{
            width: shouldAnimateMobile ? "16rem" : "0rem",
            x: shouldAnimateMobile ? 0 : -50,
            opacity: shouldAnimateMobile ? 1 : 0
          }}
          transition={{ duration: 0.3, ease: "easeInOut" }}
        >          
          {/* Навигационное меню с возможностью сортировки (такое же, как на десктопе) */}
          {shouldAnimateMobile && (
            <div className="h-[calc(100vh-160px)] flex flex-col">
              {/* Используем тот же SortableSidebar для мобильного вида */}
              <SortableSidebar 
                items={sidebarItems}
                onReorder={handleReorderSidebarItems}
                isCollapsed={false}
                className="overflow-y-auto py-4 px-3 flex-1"
              />
              
              {/* Theme Toggle button */}
              <div className="p-3 border-t border-border/20 dark:border-border/10 flex">
                <ThemeToggle />
              </div>
            </div>
          )}
        </motion.aside>
      )}
    </>
  );
} 