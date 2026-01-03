"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { signOut } from "next-auth/react";
import { useState } from "react";

import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
import { ThemeToggle } from "@/components/theme-toggle";

interface UserNavProps {
  user: {
    name?: string | null;
    email?: string | null;
    image?: string | null;
    role?: string;
  };
}

export function UserNav({ user }: UserNavProps) {
  const router = useRouter();
  const [isAdminLoading, setIsAdminLoading] = useState(false);
  const [isEmployeeLoading, setIsEmployeeLoading] = useState(false);
  const [isProfileLoading, setIsProfileLoading] = useState(false);
  const [isAppointmentsLoading, setIsAppointmentsLoading] = useState(false);
  
  const handleSignOut = async () => {
    try {
      // Используем кастомную функцию signOut из window, если она доступна
      if (typeof window !== 'undefined' && (window as any).signOut) {
        await (window as any).signOut({ redirect: false });
      } else {
        await signOut({ redirect: false });
      }
      toast.success("Вы успешно вышли из системы");
      router.push("/login");
      router.refresh();
    } catch (error) {
      console.error("Error signing out:", error);
      toast.error("Ошибка при выходе из системы");
    }
  };

  const handleAdminNavigation = (e: React.MouseEvent) => {
    e.preventDefault();
    setIsAdminLoading(true);
    router.push("/admin");
  };

  const handleEmployeeNavigation = (e: React.MouseEvent) => {
    e.preventDefault();
    setIsEmployeeLoading(true);
    router.push("/employee-dashboard");
  };

  const handleProfileNavigation = (e: React.MouseEvent) => {
    e.preventDefault();
    setIsProfileLoading(true);
    router.push("/profile");
  };

  const handleAppointmentsNavigation = (e: React.MouseEvent) => {
    e.preventDefault();
    setIsAppointmentsLoading(true);
    router.push("/appointments");
  };

  return (
    <div className="flex items-center gap-2">
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant="ghost" className="relative h-10 w-10 rounded-full">
            <Avatar>
              <AvatarImage src={user.image || ""} alt={user.name || ""} />
              <AvatarFallback>
                {user.name?.substring(0, 2).toUpperCase() || "UN"}
              </AvatarFallback>
            </Avatar>
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" side="top">
          <DropdownMenuLabel>
            <div className="flex flex-col space-y-1">
              <p className="text-sm font-medium leading-none">{user.name}</p>
              <p className="text-xs leading-none text-muted-foreground">
                {user.email}
              </p>
            </div>
          </DropdownMenuLabel>
          <DropdownMenuSeparator />
          <DropdownMenuItem asChild>
            <Link href="/profile" onClick={handleProfileNavigation}>
              {isProfileLoading ? (
                <span className="flex items-center">
                  <span className="animate-spin mr-2 h-4 w-4 border-2 border-t-current border-l-current rounded-full"></span>
                  Загрузка...
                </span>
              ) : (
                "Мой профиль"
              )}
            </Link>
          </DropdownMenuItem>
          <DropdownMenuItem asChild>
            <Link href="/appointments" onClick={handleAppointmentsNavigation}>
              {isAppointmentsLoading ? (
                <span className="flex items-center">
                  <span className="animate-spin mr-2 h-4 w-4 border-2 border-t-current border-l-current rounded-full"></span>
                  Загрузка...
                </span>
              ) : (
                "Мои записи"
              )}
            </Link>
          </DropdownMenuItem>
          {user.role === "ADMIN" && (
            <DropdownMenuItem asChild>
              <Link href="/admin" onClick={handleAdminNavigation}>
                {isAdminLoading ? (
                  <span className="flex items-center">
                    <span className="animate-spin mr-2 h-4 w-4 border-2 border-t-current border-l-current rounded-full"></span>
                    Загрузка...
                  </span>
                ) : (
                  "Панель управления"
                )}
              </Link>
            </DropdownMenuItem>
          )}
          {user.role === "EMPLOYEE" && (
            <DropdownMenuItem asChild>
              <Link href="/employee-dashboard" onClick={handleEmployeeNavigation}>
                {isEmployeeLoading ? (
                  <span className="flex items-center">
                    <span className="animate-spin mr-2 h-4 w-4 border-2 border-t-current border-l-current rounded-full"></span>
                    Загрузка...
                  </span>
                ) : (
                  "Панель сотрудника"
                )}
              </Link>
            </DropdownMenuItem>
          )}
          <DropdownMenuSeparator />
          <DropdownMenuItem onClick={handleSignOut}>
            Выйти
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  );
} 