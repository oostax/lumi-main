"use client";

import { useState, useEffect, useCallback } from "react";
import { useRouter } from "next/navigation";

/**
 * Hook for tracking unsaved changes and prompting user for confirmation before navigating away.
 * 
 * @param hasUnsavedChanges - Boolean flag indicating if there are unsaved changes
 * @param confirmationMessage - Message to show in the confirmation dialog
 * @returns Object with functions to handle navigation
 */
export function useUnsavedChanges(
  hasUnsavedChanges: boolean,
  confirmationMessage: string = "У вас есть несохраненные изменения. Вы уверены, что хотите покинуть страницу?"
) {
  const router = useRouter();
  const [showConfirmation, setShowConfirmation] = useState(false);
  const [pendingUrl, setPendingUrl] = useState<string | null>(null);

  // Intercept navigation and prompt for confirmation if there are unsaved changes
  const handleNavigate = useCallback(
    (url: string) => {
      if (hasUnsavedChanges) {
        // Show confirmation and store the pending URL
        setShowConfirmation(true);
        setPendingUrl(url);
        return false; // Prevent immediate navigation
      }
      
      // Proceed with navigation if no unsaved changes
      router.push(url);
      return true;
    },
    [hasUnsavedChanges, router]
  );

  // Handle confirmation of navigation
  const handleConfirm = useCallback(() => {
    if (pendingUrl) {
      // Navigate to the pending URL
      router.push(pendingUrl);
    }
    setShowConfirmation(false);
    setPendingUrl(null);
  }, [pendingUrl, router]);

  // Handle cancellation of navigation
  const handleCancel = useCallback(() => {
    setShowConfirmation(false);
    setPendingUrl(null);
  }, []);

  // Add beforeunload event listener for browser refresh/close
  useEffect(() => {
    const handleBeforeUnload = (e: BeforeUnloadEvent) => {
      if (hasUnsavedChanges) {
        e.preventDefault();
        e.returnValue = confirmationMessage;
        return confirmationMessage;
      }
    };

    // Add event listener
    window.addEventListener("beforeunload", handleBeforeUnload);

    // Clean up event listener
    return () => {
      window.removeEventListener("beforeunload", handleBeforeUnload);
    };
  }, [hasUnsavedChanges, confirmationMessage]);

  return {
    showConfirmation,
    handleNavigate,
    handleConfirm,
    handleCancel,
  };
} 