"use client";

import React from "react";
import { motion, AnimatePresence } from "framer-motion";
import { SaveChangesButton } from "./save-changes-button";

interface FloatingSaveButtonProps {
  hasChanges: boolean;
  isSaving: boolean;
  onSave: () => void;
  text?: string;
  savingText?: string;
  position?: "bottom-right" | "bottom-center" | "top-right";
}

export function FloatingSaveButton({
  hasChanges,
  isSaving,
  onSave,
  text = "Сохранить изменения",
  savingText = "Сохранение...",
  position = "bottom-right",
}: FloatingSaveButtonProps) {
  // Position classes based on the position prop
  const positionClasses = {
    "bottom-right": "fixed bottom-6 right-6",
    "bottom-center": "fixed bottom-6 left-1/2 transform -translate-x-1/2",
    "top-right": "fixed top-6 right-6",
  };
  
  return (
    <AnimatePresence>
      {(hasChanges || isSaving) && (
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: 20 }}
          transition={{ duration: 0.3 }}
          className={`${positionClasses[position]} z-50`}
        >
          <SaveChangesButton
            hasChanges={hasChanges}
            isSaving={isSaving}
            onSave={onSave}
            text={text}
            savingText={savingText}
            className="shadow-lg"
          />
        </motion.div>
      )}
    </AnimatePresence>
  );
} 