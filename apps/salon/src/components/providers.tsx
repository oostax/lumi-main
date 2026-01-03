"use client";

import { SessionProvider } from "next-auth/react";
import { TelegramProvider } from "@/components/telegram-provider";
import { ThemeProvider } from "@/components/theme-provider";
import { Toaster } from "@/components/ui/sonner";
import { ReactQueryProvider } from "./react-query-provider";
import { LoadingProvider } from "./loading-provider";
import { SiteSettingsProvider } from "./site-settings-provider";

export function Providers({ children }: { children: React.ReactNode }) {
  return (
    <SessionProvider refetchInterval={0} refetchOnWindowFocus={false}>
      <ReactQueryProvider>
        <TelegramProvider>
          <ThemeProvider 
            attribute="class"
            defaultTheme="system"
            enableSystem
            themes={["light", "dark", "slate", "zinc", "blue", "stone", "gray", "neutral", "black", "slate-dark", "zinc-dark", "blue-dark", "stone-dark", "gray-dark", "neutral-dark", "black-dark"]}
          >
            <LoadingProvider>
              <SiteSettingsProvider>
                <Toaster position="bottom-right" />
                {children}
              </SiteSettingsProvider>
            </LoadingProvider>
          </ThemeProvider>
        </TelegramProvider>
      </ReactQueryProvider>
    </SessionProvider>
  );
} 