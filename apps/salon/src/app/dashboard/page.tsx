// @ts-nocheck - отключаем проверку типов для этого файла
import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { AppSidebar } from "@/components/app-sidebar"
import { ChartAreaInteractive } from "@/components/chart-area-interactive"
import { DataTable } from "@/components/data-table"
import { SectionCards } from "@/components/section-cards"
import { SiteHeader } from "@/components/site-header"
import {
  SidebarInset,
  SidebarProvider,
} from "@/components/ui/sidebar"
import { prisma } from "@/lib/prisma";

export default async function DashboardPage() {
  const session = await auth();
  
  // Redirect to login if not authenticated
  if (!session?.user) {
    redirect("/login?callbackUrl=/dashboard");
  }

  // Получаем реальные данные из базы данных
  const appointments = await prisma.appointment.findMany({
    take: 30,
    orderBy: {
      date: 'desc'
    },
    include: {
      user: {
        select: {
          id: true,
          name: true,
          phone: true
        }
      },
      employee: {
        select: {
          id: true,
          name: true
        }
      },
      service: {
        select: {
          id: true,
          name: true
        }
      }
    }
  });
  
  // Преобразуем данные в формат, ожидаемый компонентом DataTable
  const tableData = appointments.map((appointment, index) => ({
    id: index + 1,
    header: appointment.service?.name || "Услуга не указана",
    type: "Запись",
    status: appointment.status,
    target: appointment.user?.name || "Клиент не указан",
    limit: appointment.user?.phone || "Телефон не указан",
    reviewer: appointment.employee?.name || "Мастер не указан"
  }));

  return (
    <SidebarProvider
      style={
        {
          "--sidebar-width": "calc(var(--spacing) * 72)",
          "--header-height": "calc(var(--spacing) * 12)",
        } as React.CSSProperties
      }
    >
      <AppSidebar variant="inset" />
      <SidebarInset>
        <SiteHeader />
        <div className="flex flex-1 flex-col pt-[var(--header-height)]">
          <div className="@container/main flex flex-1 flex-col gap-2">
            <div className="flex flex-col gap-4 py-4 md:gap-6 md:py-6">
              <SectionCards />
              <div className="px-4 lg:px-6">
                <ChartAreaInteractive />
              </div>
              <DataTable data={tableData} />
            </div>
          </div>
        </div>
      </SidebarInset>
    </SidebarProvider>
  )
}
