"use client";

import { useEffect, useState } from "react";
import { isTelegramWebApp } from "@/lib/telegram";
import { isMobileDevice } from "./telegram-provider";

// This component handles class application only after hydration
export default function ClientHydrationHandler() {
  const [mounted, setMounted] = useState(false);
  
  useEffect(() => {
    // Mark component as mounted
    setMounted(true);
    
    // Add client-hydrated class to document
    document.documentElement.classList.add('client-hydrated');
    
    // Check for Telegram
    try {
      const isInTelegram = isTelegramWebApp();
      const isMobile = isMobileDevice();
      
      if (isInTelegram) {
        // Apply classes safely after hydration
        requestAnimationFrame(() => {
          // Apply base Telegram class
          document.body.classList.add('telegram-webapp');
          
          // Apply mobile-specific classes if needed
          if (isMobile) {
            document.body.classList.add('telegram-mobile');
            
            // Find and update header
            const header = document.querySelector('header');
            if (header) {
              header.classList.add('telegram-header-active');
            }
          } else {
            document.body.classList.add('telegram-webapp-desktop');
          }
        });
      }
    } catch (error) {
      console.error("Error in hydration handler:", error);
    }
  }, []);
  
  // This component doesn't render anything
  return null;
} 