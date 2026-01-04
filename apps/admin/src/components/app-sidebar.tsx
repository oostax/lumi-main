"use client"

import * as React from "react"
import Link from "next/link"
import { usePathname } from "next/navigation"
import {
  IconDashboard,
  IconBuildingWarehouse,
  IconSettings,
  IconServer,
} from "@tabler/icons-react"

import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarSeparator,
} from "@/components/ui/sidebar"
import { NavMain } from "@/components/nav-main"

interface AppSidebarProps {
  user?: {
    email?: string | null
    name?: string | null
  }
}

export function AppSidebar({ user }: AppSidebarProps) {
  const mainNavigation = [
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
  ]

  const secondaryNavigation = [
    {
      title: "Аккаунты",
      href: "/accounts",
      icon: IconServer,
    },
    {
      title: "Настройки",
      href: "/settings",
      icon: IconSettings,
    },
  ]

  return (
    <Sidebar variant="inset" collapsible="icon">
      <SidebarHeader className="border-b border-border/50 py-3">
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton
              asChild
              size="lg"
              className="data-[slot=sidebar-menu-button]:!p-2 hover:bg-muted/70 transition-colors duration-200 rounded-lg"
            >
              <Link href="/dashboard" className="gap-3">
                <div className="flex aspect-square size-8 items-center justify-center rounded-lg bg-blue-600 text-white font-bold text-sm">
                  L
                </div>
                <div className="flex flex-col">
                  <span className="text-sm font-semibold">Lumi</span>
                  <span className="text-xs text-muted-foreground">Admin</span>
                </div>
              </Link>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarHeader>

      <SidebarContent className="px-0">
        <div className="px-2 py-3">
          <p className="px-2 text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-3">Главное</p>
          <NavMain items={mainNavigation.map(item => ({
            title: item.title,
            href: item.href,
            icon: item.icon,
          }))} />
        </div>

        <SidebarSeparator className="my-2 mx-2" />

        <div className="px-2 py-3">
          <p className="px-2 text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-3">Управление</p>
          <NavMain items={secondaryNavigation.map(item => ({
            title: item.title,
            href: item.href,
            icon: item.icon,
          }))} />
        </div>
      </SidebarContent>

      <SidebarFooter className="border-t border-border/50 py-3">
        <SidebarMenu>
          <SidebarMenuItem>
            <div className="flex items-center gap-3 px-3 py-2 rounded-lg hover:bg-muted/70 transition-colors duration-200">
              <div className="size-8 rounded-full bg-gradient-to-br from-blue-500 to-purple-500 flex items-center justify-center text-white text-xs font-bold flex-shrink-0">
                {user?.email?.[0].toUpperCase() || "A"}
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-xs font-medium truncate">{user?.name || "Admin"}</p>
                <p className="text-xs text-muted-foreground truncate">{user?.email}</p>
              </div>
            </div>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarFooter>
    </Sidebar>
  )
}
