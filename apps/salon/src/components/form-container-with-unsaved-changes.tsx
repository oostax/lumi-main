"use client";

import React, { useState, useEffect } from "react";
import { useUnsavedChanges } from "@/hooks/use-unsaved-changes";
import { UnsavedChangesDialog } from "@/components/unsaved-changes-dialog";

interface FormContainerWithUnsavedChangesProps {
  children: React.ReactNode;
  hasUnsavedChanges: boolean;
  confirmationMessage?: string;
  className?: string;
  eventName?: string; // Optional event name to dispatch unsaved changes events
}

/**
 * A container component that adds unsaved changes tracking to any form
 */
export function FormContainerWithUnsavedChanges({
  children,
  hasUnsavedChanges,
  confirmationMessage = "У вас есть несохраненные изменения. Вы уверены, что хотите покинуть страницу?",
  className = "",
  eventName,
}: FormContainerWithUnsavedChangesProps) {
  // Set up the unsaved changes hook for navigation protection
  const {
    showConfirmation,
    handleNavigate,
    handleConfirm,
    handleCancel
  } = useUnsavedChanges(hasUnsavedChanges, confirmationMessage);
  
  // Notify parent components about unsaved changes via custom events
  useEffect(() => {
    if (eventName) {
      const changeEvent = new CustomEvent(eventName, {
        detail: { hasChanges: hasUnsavedChanges }
      });
      window.dispatchEvent(changeEvent);
    }
  }, [hasUnsavedChanges, eventName]);
  
  return (
    <div className={className}>
      {/* Dialog for confirming navigation away with unsaved changes */}
      <UnsavedChangesDialog
        open={showConfirmation}
        onConfirm={handleConfirm}
        onCancel={handleCancel}
        description={confirmationMessage}
      />
      
      {/* Render the form content */}
      {children}
    </div>
  );
} 