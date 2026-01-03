"use client"

import { usePathname } from "next/navigation";
import {
  CalendarDays,
  ClipboardList,
  LayoutDashboard,
  User,
  Home,
} from "lucide-react";
import { ThemeToggle } from "@/components/theme-toggle";

export function MobileNav() {
  const pathname = usePathname();
  
  const navigation = [
    {
      name: "Панель",
      href: "/employee-dashboard",
      icon: <LayoutDashboard className="h-5 w-5" />,
      active: pathname === "/employee-dashboard",
    },
    {
      name: "Записи",
      href: "/employee-dashboard/appointments",
      icon: <CalendarDays className="h-5 w-5" />,
      active: pathname?.includes("/employee-dashboard/appointments") || false,
    },
    {
      name: "Профиль",
      href: "/employee-dashboard/profile",
      icon: <User className="h-5 w-5" />,
      active: pathname?.includes("/employee-dashboard/profile") || false,
    },
    {
      name: "Расписание",
      href: "/employee-dashboard/schedule",
      icon: <ClipboardList className="h-5 w-5" />,
      active: pathname?.includes("/employee-dashboard/schedule") || false,
    },
    {
      name: "Главная",
      href: "/",
      icon: <Home className="h-5 w-5" />,
      active: false,
    },
  ];

  return (
    <div className="fixed bottom-0 left-0 z-40 w-full border-t bg-background md:hidden pb-2">
      <div className="flex items-center justify-around">
        {navigation.map((item) => (
          <a
            key={item.name}
            href={item.href}
            className="flex-1"
          >
            <div
              className={`flex flex-col items-center justify-center py-3 ${
                item.active ? "text-primary" : "text-muted-foreground"
              }`}
            >
              {item.icon}
              <span className="mt-1 text-xs">
                {item.name}
              </span>
            </div>
          </a>
        ))}
        <div className="flex-1">
          <div className="flex flex-col items-center justify-center py-3 text-muted-foreground">
            <ThemeToggle />
          </div>
        </div>
      </div>
    </div>
  );
} 