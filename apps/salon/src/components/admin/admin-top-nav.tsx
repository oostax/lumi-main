"use client";

import React, { useState } from "react";
import { useSession } from "next-auth/react";
import { motion } from "framer-motion";
import { 
  IconSearch, 
  IconBell, 
  IconSettings,
  IconChevronDown,
  IconUser,
  IconLogout
} from "@tabler/icons-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";

interface AdminTopNavProps {
  onSearch?: (query: string) => void;
}

export function AdminTopNav({ onSearch }: AdminTopNavProps) {
  const { data: session } = useSession();
  const [searchQuery, setSearchQuery] = useState("");
  const [hasNotifications, setHasNotifications] = useState(true); // Mock data
  const notificationCount = 3; // Mock data

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    onSearch?.(searchQuery);
  };

  const userName = session?.user?.name || "Администратор";
  const userEmail = session?.user?.email || "";
  const userInitials = userName
    .split(" ")
    .map((n) => n[0])
    .join("")
    .toUpperCase()
    .slice(0, 2);

  return (
    <motion.div
      initial={{ opacity: 0, y: -20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3 }}
      className="sticky top-0 z-50 w-full min-w-0 max-w-full border-b border-border/40 bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60"
    >
      <div className="flex h-16 items-center justify-between px-4 lg:px-6">
        {/* Логотип (скрыт на больших экранах, т.к. есть сайдбар) */}
        <div className="hidden md:flex items-center gap-2">
          <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-primary to-primary/60 flex items-center justify-center">
            <span className="text-white font-bold text-sm">L</span>
          </div>
        </div>

        {/* Навигационное меню (скрыто, т.к. есть сайдбар) */}
        <nav className="hidden lg:flex items-center gap-1">
          {/* Можно добавить если нужно */}
        </nav>

        {/* Поиск - центральная часть */}
        <div className="flex-1 max-w-2xl mx-4">
          <form onSubmit={handleSearch} className="relative">
            <IconSearch className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              type="search"
              placeholder="Поиск..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-10 pr-4 h-10 bg-muted/50 border-border/50 focus:bg-background transition-colors"
            />
          </form>
        </div>

        {/* Правая часть: уведомления, настройки, профиль */}
        <div className="flex items-center gap-2">
          {/* Уведомления */}
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button
                variant="ghost"
                size="icon"
                className="relative h-10 w-10 rounded-full hover:bg-muted/50"
              >
                <IconBell className="h-5 w-5" />
                {hasNotifications && (
                  <motion.div
                    initial={{ scale: 0 }}
                    animate={{ scale: 1 }}
                    className="absolute top-1 right-1"
                  >
                    <Badge
                      variant="destructive"
                      className="h-5 w-5 flex items-center justify-center p-0 text-xs font-semibold"
                    >
                      {notificationCount > 9 ? "9+" : notificationCount}
                    </Badge>
                  </motion.div>
                )}
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-80">
              <DropdownMenuLabel>Уведомления</DropdownMenuLabel>
              <DropdownMenuSeparator />
              <div className="max-h-96 overflow-y-auto">
                <DropdownMenuItem className="flex flex-col items-start gap-2 py-3">
                  <div className="flex items-center justify-between w-full">
                    <span className="font-medium text-sm">Новая запись</span>
                    <span className="text-xs text-muted-foreground">10:12</span>
                  </div>
                  <span className="text-xs text-muted-foreground">
                    Иван Петров записался на стрижку
                  </span>
                </DropdownMenuItem>
                <DropdownMenuItem className="flex flex-col items-start gap-2 py-3">
                  <div className="flex items-center justify-between w-full">
                    <span className="font-medium text-sm">Отмена записи</span>
                    <span className="text-xs text-muted-foreground">09:45</span>
                  </div>
                  <span className="text-xs text-muted-foreground">
                    Мария Сидорова отменила запись
                  </span>
                </DropdownMenuItem>
                <DropdownMenuItem className="flex flex-col items-start gap-2 py-3">
                  <div className="flex items-center justify-between w-full">
                    <span className="font-medium text-sm">Новый отзыв</span>
                    <span className="text-xs text-muted-foreground">Вчера</span>
                  </div>
                  <span className="text-xs text-muted-foreground">
                    Получен новый отзыв от клиента
                  </span>
                </DropdownMenuItem>
              </div>
              <DropdownMenuSeparator />
              <DropdownMenuItem className="justify-center text-sm">
                Показать все уведомления
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>

          {/* Настройки */}
          <Button
            variant="ghost"
            size="icon"
            className="h-10 w-10 rounded-full hover:bg-muted/50"
            asChild
          >
            <a href="/admin/settings">
              <IconSettings className="h-5 w-5" />
            </a>
          </Button>

          {/* Профиль */}
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button
                variant="ghost"
                className="h-auto px-2 py-1.5 gap-2 hover:bg-muted/50 rounded-full"
              >
                <Avatar className="h-8 w-8">
                  <AvatarImage src={session?.user?.image || undefined} />
                  <AvatarFallback className="bg-gradient-to-br from-primary to-primary/60 text-white text-xs font-semibold">
                    {userInitials}
                  </AvatarFallback>
                </Avatar>
                <div className="hidden md:flex flex-col items-start">
                  <span className="text-sm font-medium leading-none">
                    {userName}
                  </span>
                  <span className="text-xs text-muted-foreground leading-none mt-0.5">
                    Администратор
                  </span>
                </div>
                <IconChevronDown className="hidden md:block h-4 w-4 text-muted-foreground" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-56">
              <DropdownMenuLabel>
                <div className="flex flex-col space-y-1">
                  <p className="text-sm font-medium leading-none">{userName}</p>
                  <p className="text-xs leading-none text-muted-foreground">
                    {userEmail}
                  </p>
                </div>
              </DropdownMenuLabel>
              <DropdownMenuSeparator />
              <DropdownMenuItem className="cursor-pointer">
                <IconUser className="mr-2 h-4 w-4" />
                <span>Профиль</span>
              </DropdownMenuItem>
              <DropdownMenuItem className="cursor-pointer" asChild>
                <a href="/admin/settings">
                  <IconSettings className="mr-2 h-4 w-4" />
                  <span>Настройки</span>
                </a>
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem className="cursor-pointer text-destructive">
                <IconLogout className="mr-2 h-4 w-4" />
                <span>Выйти</span>
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>
    </motion.div>
  );
}