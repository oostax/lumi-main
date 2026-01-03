import { Separator } from "@/components/ui/separator"
import { SidebarTrigger } from "@/components/ui/sidebar"

export function SiteHeader() {
  return (
    <header className="fixed top-0 left-0 right-0 z-[1000] flex h-[var(--header-height)] shrink-0 items-center gap-2 border-b bg-background/80 backdrop-blur-xl transition-all duration-300 group-has-data-[collapsible=icon]/sidebar-wrapper:h-[var(--header-height)] shadow-sm">
      <div className="flex w-full items-center justify-between px-4 lg:px-6">
        <div className="flex w-full items-center gap-2">
          <SidebarTrigger className="-ml-1 hover:bg-muted/50 transition-colors" />
          <Separator
            orientation="vertical"
            className="mx-2 data-[orientation=vertical]:h-4"
          />
          <div className="flex items-center gap-2">
            <div className="h-8 w-8 rounded-lg bg-gradient-to-br from-blue-500 to-purple-500 flex items-center justify-center">
              <span className="text-white font-bold text-sm">L</span>
            </div>
            <h1 className="text-base font-semibold bg-gradient-to-r from-blue-600 to-purple-600 bg-clip-text text-transparent">Lumi Admin</h1>
          </div>
        </div>
        <div className="text-xs text-muted-foreground font-medium px-3 py-1 bg-muted/50 rounded-full">
          Панель управления
        </div>
      </div>
    </header>
  )
}

