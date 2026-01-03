"use client";

import React from "react";
import { Button } from "@/components/ui/button";
import { motion } from "framer-motion";
import { Save, Loader2 } from "lucide-react";

interface SaveChangesButtonProps {
  hasChanges: boolean;
  isSaving: boolean;
  onSave: () => void;
  className?: string;
  text?: string;
  savingText?: string;
  showIcon?: boolean;
  variant?: "default" | "destructive" | "outline" | "secondary" | "ghost" | "link";
  size?: "default" | "sm" | "lg" | "icon";
}

export function SaveChangesButton({
  hasChanges,
  isSaving,
  onSave,
  className = "",
  text = "Сохранить изменения",
  savingText = "Сохранение...",
  showIcon = true,
  variant = "default",
  size = "default",
}: SaveChangesButtonProps) {
  // If there are no changes and we're not saving, don't render the button
  if (!hasChanges && !isSaving) {
    return null;
  }
  
  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.9 }}
      animate={{ opacity: 1, scale: 1 }}
      exit={{ opacity: 0, scale: 0.9 }}
      transition={{ duration: 0.2 }}
      className={className}
      whileHover={{ scale: 1.03 }}
      whileTap={{ scale: 0.97 }}
    >
      <Button
        onClick={onSave}
        disabled={isSaving || !hasChanges}
        variant={variant}
        size={size}
        className="relative overflow-hidden"
      >
        {isSaving ? (
          <>
            <Loader2 className={`h-4 w-4 animate-spin ${showIcon ? "mr-2" : "mr-0"}`} />
            {savingText}
          </>
        ) : (
          <>
            {showIcon && <Save className="h-4 w-4 mr-2" />}
            {text}
          </>
        )}
        
        {/* Loading animation overlay */}
        {isSaving && (
          <motion.div 
            className="absolute inset-0 bg-primary/20" 
            initial={{ x: '-100%' }}
            animate={{ x: '100%' }}
            transition={{ repeat: Infinity, duration: 1, ease: "linear" }}
          />
        )}
      </Button>
    </motion.div>
  );
} 