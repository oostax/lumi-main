"use client";

import { useTelegramBackButton } from "@/hooks/use-telegram-back-button";
import { useEffect } from "react";

interface TelegramBackButtonProps {
  homeRoute?: string;
}

export function TelegramBackButton({ homeRoute = "/" }: TelegramBackButtonProps) {
  // Use the custom hook we created
  const { isBackButtonVisible } = useTelegramBackButton(homeRoute);
  
  // This component doesn't render anything visible,
  // it just sets up the back button functionality
  return null;
} 