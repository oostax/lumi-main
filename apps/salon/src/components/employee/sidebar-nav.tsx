"use client"

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Home, ChevronLeft, ChevronRight } from "lucide-react";
import { ThemeToggle } from "@/components/theme-toggle";
import React, { ReactNode, useState, useEffect } from "react";
import { cn } from "@/lib/utils";

interface NavItem {
  name: string;
  href: string;
  icon: ReactNode;
}

export function EmployeeSideNav({ navigation }: { navigation: NavItem[] }) {
  const pathname = usePathname();
  const [isCollapsed, setIsCollapsed] = useState(false);
  const [isMounted, setIsMounted] = useState(false);
  
  // Инициализация состояния и загрузка сохраненных настроек
  useEffect(() => {
    setIsMounted(true);
    // Проверяем сохраненное состояние сайдбара
    const savedCollapsedState = localStorage.getItem('employeeSidebarCollapsed');
    if (savedCollapsedState) {
      setIsCollapsed(savedCollapsedState === 'true');
    }
  }, []);
  
  // Установка data-атрибута на HTML при изменении состояния
  useEffect(() => {
    if (isMounted) {
      document.documentElement.setAttribute('data-sidebar-collapsed', String(isCollapsed));
    }
  }, [isCollapsed, isMounted]);
  
  // Функция переключения состояния панели
  const toggleCollapse = () => {
    const newState = !isCollapsed;
    setIsCollapsed(newState);
    localStorage.setItem('employeeSidebarCollapsed', String(newState));
  };
  
  // Если компонент еще не монтирован, возвращаем пустое пространство
  if (!isMounted) {
    return <div className="w-16"></div>;
  }
  
  return (
    <div className="relative h-full">
      {/* Заголовок с кнопкой сворачивания */}
      <div className="flex items-center justify-between px-4 py-3 mb-4 border-b border-border/30">
        {!isCollapsed && <span className="font-semibold text-sm">Панель сотрудника</span>}
        <Button
          variant="ghost"
          size="sm"
          className={`${isCollapsed ? 'mx-auto' : 'ml-auto'} h-8 w-8 p-0 rounded-full hover:bg-primary/10`}
          onClick={toggleCollapse}
          title={isCollapsed ? "Развернуть меню" : "Свернуть меню"}
        >
          {isCollapsed ? <ChevronRight size={16} /> : <ChevronLeft size={16} />}
        </Button>
      </div>
      
      <nav className={`space-y-1 ${isCollapsed ? 'flex flex-col items-center' : 'px-2'}`}>
        {navigation.map((item) => {
          const isActive = 
            (item.href === "/employee-dashboard" && pathname === "/employee-dashboard") || 
            (item.href !== "/employee-dashboard" && pathname?.startsWith(item.href));
          
          return (
            <Link key={item.name} href={item.href} className={isCollapsed ? 'w-full flex justify-center' : 'w-full'}>
              <Button
                variant={isActive ? "secondary" : "ghost"}
                className={cn(
                  isCollapsed ? 'w-10 h-10 p-0 flex items-center justify-center' : 'w-full justify-start',
                  isActive ? "bg-primary/10 text-primary font-medium" : ""
                )}
                title={isCollapsed ? item.name : undefined}
              >
                <div className={cn(
                  "flex items-center justify-center",
                  isCollapsed ? "w-4 h-4" : ""
                )}>
                  {item.icon}
                </div>
                {!isCollapsed && <span className="ml-2">{item.name}</span>}
              </Button>
            </Link>
          );
        })}
        
        <Link href="/" className={isCollapsed ? 'w-full flex justify-center' : 'w-full'}>
          <Button
            variant="ghost"
            className={cn(
              isCollapsed ? 'w-10 h-10 p-0 flex items-center justify-center' : 'w-full justify-start'
            )}
            title={isCollapsed ? "На главную" : undefined}
          >
            <div className={cn(
              "flex items-center justify-center",
              isCollapsed ? "w-4 h-4" : ""
            )}>
              <Home size={16} />
            </div>
            {!isCollapsed && <span className="ml-2">На главную</span>}
          </Button>
        </Link>
        
        <div className="mt-4 w-full flex justify-center">
          <ThemeToggle />
        </div>
      </nav>
    </div>
  );
} 