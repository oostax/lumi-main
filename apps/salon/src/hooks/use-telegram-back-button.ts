"use client";

import { useEffect, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { getTelegramWebApp, isTelegramWebApp } from "@/lib/telegram";

export function useTelegramBackButton(homeRoute: string = "/") {
  const router = useRouter();
  const pathname = usePathname();
  const [isBackButtonVisible, setIsBackButtonVisible] = useState(false);
  
  useEffect(() => {
    // Don't run if not in Telegram WebApp
    if (typeof window === "undefined" || !isTelegramWebApp()) {
      console.log("[TelegramBackButton] Not in Telegram WebApp environment");
      return;
    }

    const webApp = getTelegramWebApp();
    if (!webApp || !webApp.BackButton) {
      console.log("[TelegramBackButton] WebApp or BackButton not available");
      return;
    }

    console.log("[TelegramBackButton] Current path:", pathname, "Home route:", homeRoute);

    // Check if current path is not the home route
    const isNotHomePage = pathname !== homeRoute;
    
    // Update back button visibility based on current page
    if (isNotHomePage) {
      console.log("[TelegramBackButton] Showing back button for non-home page");
      webApp.BackButton.show();
      setIsBackButtonVisible(true);
    } else {
      console.log("[TelegramBackButton] Hiding back button for home page");
      webApp.BackButton.hide();
      setIsBackButtonVisible(false);
    }

    // Set up back button handler
    const handleBackButtonClick = () => {
      console.log("[TelegramBackButton] Back button clicked, navigating back");
      router.back();
    };

    // Register click handler
    webApp.BackButton.onClick(handleBackButtonClick);
    
    // Cleanup when unmounting or when route changes
    return () => {
      console.log("[TelegramBackButton] Cleaning up back button handler");
      if (webApp.BackButton) {
        webApp.BackButton.offClick(handleBackButtonClick);
      }
    };
  }, [pathname, homeRoute, router]);

  return { isBackButtonVisible };
} 