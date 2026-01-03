import Link from "next/link";
import { redirect } from "next/navigation";
import { Button } from "@/components/ui/button";
import {
  CalendarDays,
  ClipboardList,
  LayoutDashboard,
  LogOut,
  User,
  Home,
  BanknoteIcon,
  Star
} from "lucide-react";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { MobileNav } from "@/components/employee/mobile-nav";
import { ThemeToggle } from "@/components/theme-toggle";
import { EmployeeSideNav } from "@/components/employee/sidebar-nav";

export default async function EmployeeDashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await auth();
  
  // Redirect non-authenticated users
  if (!session?.user) {
    redirect("/login?callbackUrl=/employee-dashboard");
  }
  
  // Verify both role and employee record existence
  if (session.user.role !== "EMPLOYEE") {
    redirect("/login?callbackUrl=/employee-dashboard&error=not_employee");
  }
  
  // Check for employee record
  const employee = await prisma.employee.findFirst({
    where: { userId: session.user.id },
    select: { id: true, name: true, image: true },
  });
  
  if (!employee) {
    redirect("/login?callbackUrl=/employee-dashboard&error=no_employee_record");
  }
  
  // Проверка навигации
  const navigation = [
    {
      name: "Панель управления",
      href: "/employee-dashboard",
      icon: <LayoutDashboard size={16} />,
    },
    {
      name: "Мои записи",
      href: "/employee-dashboard/appointments",
      icon: <CalendarDays size={16} />,
    },
    {
      name: "Мой профиль",
      href: "/employee-dashboard/profile",
      icon: <User size={16} />,
    },
    {
      name: "Расписание",
      href: "/employee-dashboard/schedule",
      icon: <ClipboardList size={16} />,
    },
    {
      name: "Финансы",
      href: "/employee-dashboard/finance",
      icon: <BanknoteIcon size={16} />,
    },
    {
      name: "Отзывы",
      href: "/employee-dashboard/reviews",
      icon: <Star size={16} />,
    },
  ];
  
  return (
    <div className="flex min-h-screen flex-col">
      <div className="flex flex-1">
        <aside className="hidden md:block sidebar-employee transition-all duration-300 border-r bg-background overflow-hidden">
          <div className="flex h-full flex-col py-4">
            <EmployeeSideNav navigation={navigation} />
          </div>
        </aside>
        <main className="flex-1 container overflow-auto pb-20 md:pb-6 px-4 py-6">{children}</main>
      </div>
      <MobileNav />
    </div>
  );
} 