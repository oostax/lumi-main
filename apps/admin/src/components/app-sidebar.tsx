"use client"

import * as React from "react"
import Link from "next/link"
import { usePathname } from "next/navigation"
import {
  IconDashboard,
  IconBuildingWarehouse,
  IconUserPlus,
  IconSettings,
  IconChartBar,
  IconCreditCard,
  IconInnerShadowTop,
} from "@tabler/icons-react"
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
} from "@/components/ui/sidebar"
import { NavMain } from "@/components/nav-main"
import { NavUser } from "@/components/nav-user"

interface AppSidebarProps {
  user?: {
    email?: string | null
    name?: string | null
  }
}

export function AppSidebar({ user }: AppSidebarProps) {
  const pathname = usePathname()

  const navigation = [
    {
      title: "Dashboard",
      href: "/dashboard",
      icon: IconDashboard,
    },
    {
      title: "Компании",
      href: "/companies",
      icon: IconBuildingWarehouse,
    },
    {
      title: "Добавить компанию",
      href: "/onboarding",
      icon: IconUserPlus,
    },
    {
      title: "Аналитика",
      href: "/analytics",
      icon: IconChartBar,
    },
    {
      title: "Подписки",
      href: "/subscriptions",
      icon: IconCreditCard,
    },
    {
      title: "Настройки",
      href: "/settings",
      icon: IconSettings,
    },
  ]

  return (
    <Sidebar variant="inset" collapsible="offcanvas">
      <SidebarHeader>
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton
              asChild
              size="lg"
              className="data-[slot=sidebar-menu-button]:!p-1.5 hover:bg-muted/50 transition-colors duration-200"
            >
              <Link href="/dashboard">
                <div className="flex aspect-square size-8 items-center justify-center rounded-lg bg-gradient-to-br from-blue-500 to-purple-500 text-white shadow-lg shadow-blue-500/30">
                  <IconInnerShadowTop className="size-4" />
                </div>
                <div className="grid flex-1 text-left text-sm leading-tight">
                  <span className="truncate font-semibold">Lumi</span>
                  <span className="truncate text-xs text-muted-foreground">
                    Admin
                  </span>
                </div>
              </Link>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarHeader>

      <SidebarContent>
        <NavMain items={navigation.map(item => ({
          title: item.title,
          href: item.href,
          icon: item.icon,
        }))} />
      </SidebarContent>

      <SidebarFooter>
        {user && <NavUser user={user} />}
      </SidebarFooter>
    </Sidebar>
  )
}
