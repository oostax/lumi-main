"use client";

import { useState, useCallback, useEffect } from "react";
import { UseFormReturn } from "react-hook-form";

/**
 * Hook to track changes in react-hook-form instances
 * @param form The form instance returned by react-hook-form's useForm
 * @returns An object with form change state
 */
export function useFormTracker<T extends Record<string, unknown>>(
  form: UseFormReturn<T>,
  initialValues?: T
) {
  const [hasChanges, setHasChanges] = useState(false);
  const [hasSubmitted, setHasSubmitted] = useState(false);
  
  // Track form changes
  useEffect(() => {
    if (hasSubmitted) {
      setHasChanges(false);
      return;
    }
    
    // Check if the form is dirty (has been modified)
    const isDirty = form.formState.isDirty;
    
    // If initial values are provided, compare current values with initial values
    if (initialValues && !isDirty) {
      const currentValues = form.getValues();
      const hasRealChanges = Object.keys(currentValues).some(key => {
        // Skip comparing file inputs or complex objects that might not serialize well
        if (
          typeof currentValues[key] === "object" && 
          currentValues[key] !== null && 
          !(currentValues[key] instanceof Date)
        ) {
          return false;
        }
        
        // Handle special cases for empty strings vs nulls
        if (
          (currentValues[key] === "" && initialValues[key] == null) ||
          (currentValues[key] == null && initialValues[key] === "")
        ) {
          return false;
        }
        
        return currentValues[key] !== initialValues[key];
      });
      
      setHasChanges(hasRealChanges);
    } else {
      setHasChanges(isDirty);
    }
  }, [form, form.formState.isDirty, form.getValues, initialValues, hasSubmitted]);
  
  // Reset the change state after successful submission
  const handleSubmitSuccess = useCallback(() => {
    setHasSubmitted(true);
    setHasChanges(false);
  }, []);
  
  // Allow manual reset of the change state
  const resetChangeState = useCallback(() => {
    setHasChanges(false);
    setHasSubmitted(false);
  }, []);
  
  return {
    hasChanges,
    resetChangeState,
    handleSubmitSuccess,
  };
} 