import { SidebarTrigger } from "@/components/ui/sidebar"

export function SiteHeader() {
  return (
    <header className="fixed top-0 left-0 right-0 z-[1000] flex h-[var(--header-height)] shrink-0 items-center border-b border-border/50 bg-background transition-all duration-300">
      <div className="flex w-full items-center px-4 lg:px-6">
        <SidebarTrigger className="-ml-1 hover:bg-muted/50 transition-colors" />
      </div>
    </header>
  )
}

