"use client";

import { useEffect } from "react";
import { useUnsavedChanges } from "./use-unsaved-changes";

/**
 * Hook to intercept navigation actions when there are unsaved changes
 * This includes handling link clicks and browser back/forward buttons
 * 
 * @param hasUnsavedChanges Boolean flag indicating if there are unsaved changes
 * @param confirmationMessage Message to display when confirming navigation
 */
export function useNavigationHandler(
  hasUnsavedChanges: boolean,
  confirmationMessage: string = "У вас есть несохраненные изменения. Вы уверены, что хотите покинуть страницу?"
) {
  const { handleNavigate } = useUnsavedChanges(
    hasUnsavedChanges,
    confirmationMessage
  );
  
  // Handle click events on links
  useEffect(() => {
    if (!hasUnsavedChanges) return;
    
    const handleLinkClick = (e: MouseEvent) => {
      // Check if the clicked element is a link
      const target = e.target as HTMLElement;
      const linkElement = target.closest('a');
      
      if (!linkElement) return;
      
      // Get the link's href
      const href = linkElement.getAttribute('href');
      
      // Skip if no href or it's an anchor link
      if (!href || href.startsWith('#') || href.startsWith('javascript:')) return;
      
      // Skip for external links, tel:, mailto:, etc.
      if (
        href.startsWith('http://') || 
        href.startsWith('https://') ||
        href.startsWith('tel:') ||
        href.startsWith('mailto:')
      ) return;
      
      // Prevent default link behavior
      e.preventDefault();
      
      // Handle navigation through our confirmation flow
      handleNavigate(href);
    };
    
    // Add event listener to intercept link clicks
    document.addEventListener('click', handleLinkClick);
    
    // Clean up
    return () => {
      document.removeEventListener('click', handleLinkClick);
    };
  }, [hasUnsavedChanges, handleNavigate]);
  
  return { handleNavigate };
} 