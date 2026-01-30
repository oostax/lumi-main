"use client";

import { useState, useEffect, useCallback } from "react";

/**
 * Hook for tracking changes in form data compared to original data
 * 
 * @param currentData Current form data object
 * @param originalData Original form data object to compare against
 * @param options Configuration options
 * @returns Object with tracking state and helper functions
 */
export function useFormChanges<T extends Record<string, unknown>>(
  currentData: T,
  originalData: T,
  options: {
    /** Skip tracking until this condition is true (e.g., after initial data load) */
    isReady?: boolean;
    /** Fields to exclude from change tracking */
    excludeFields?: string[];
    /** Custom comparison function for specific fields */
    customCompare?: {
      [key: string]: (current: unknown, original: unknown) => boolean;
    };
  } = {}
) {
  const { isReady = true, excludeFields = [], customCompare = {} } = options;
  
  const [hasChanges, setHasChanges] = useState(false);
  const [changedFields, setChangedFields] = useState<string[]>([]);
  
  // Function to check if a specific field has changed
  const hasFieldChanged = useCallback(
    (fieldName: string): boolean => {
      if (excludeFields.includes(fieldName)) return false;
      
      const currentValue = currentData[fieldName];
      const originalValue = originalData[fieldName];
      
      // Use custom comparison if provided for this field
      if (customCompare[fieldName]) {
        return customCompare[fieldName](currentValue, originalValue);
      }
      
      // Handle null/undefined equality
      if (currentValue === null && originalValue === null) return false;
      if (currentValue === undefined && originalValue === undefined) return false;
      if ((currentValue === null && originalValue === undefined) || 
          (currentValue === undefined && originalValue === null)) return false;
      
      // Handle empty string vs null/undefined
      if ((currentValue === "" && (originalValue === null || originalValue === undefined)) ||
          ((currentValue === null || currentValue === undefined) && originalValue === "")) {
        return false;
      }
      
      // Special handling for dates
      if (currentValue instanceof Date && originalValue instanceof Date) {
        return currentValue.getTime() !== originalValue.getTime();
      }
      
      // Deep compare for objects and arrays
      if (
        typeof currentValue === "object" && 
        currentValue !== null &&
        typeof originalValue === "object" && 
        originalValue !== null
      ) {
        return JSON.stringify(currentValue) !== JSON.stringify(originalValue);
      }
      
      // Default comparison
      return currentValue !== originalValue;
    },
    [currentData, originalData, excludeFields, customCompare]
  );
  
  // Track changes
  useEffect(() => {
    if (!isReady) {
      setHasChanges(false);
      setChangedFields([]);
      return;
    }
    
    // Get all unique field names from both objects
    const allFields = Array.from(
      new Set([...Object.keys(currentData), ...Object.keys(originalData)])
    ).filter(field => !excludeFields.includes(field));
    
    // Check which fields have changed
    const changed = allFields.filter(field => hasFieldChanged(field));
    
    setChangedFields(changed);
    setHasChanges(changed.length > 0);
  }, [currentData, originalData, isReady, hasFieldChanged, excludeFields]);
  
  return {
    hasChanges,
    changedFields,
    hasFieldChanged,
  };
} 