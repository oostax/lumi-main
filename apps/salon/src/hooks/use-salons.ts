"use client";

import { useState, useEffect } from "react";

interface Salon {
  id: string;
  name: string;
  address: string;
  phone: string;
  email?: string;
  description?: string;
  image?: string;
  openHours?: string;
  features?: string[];
}

export function useSalons() {
  const [salons, setSalons] = useState<Salon[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<Error | null>(null);

  useEffect(() => {
    const fetchSalons = async () => {
      try {
        setIsLoading(true);
        setError(null);
        
        // Try to get from sessionStorage first
        const cachedData = sessionStorage.getItem('salons');
        if (cachedData) {
          const parsedData = JSON.parse(cachedData);
          setSalons(parsedData);
          setIsLoading(false);
          
          // Still fetch fresh data in the background
          refreshSalonsData();
          return;
        }
        
        await fetchFreshSalonsData();
      } catch (err) {
        setError(err instanceof Error ? err : new Error('Unknown error occurred'));
        setIsLoading(false);
      }
    };
    
    const refreshSalonsData = async () => {
      try {
        await fetchFreshSalonsData(false);
      } catch (err) {
        // Silent background refresh, don't update error state
      }
    };
    
    const fetchFreshSalonsData = async (updateLoadingState = true) => {
      if (updateLoadingState) {
        setIsLoading(true);
      }
      
      try {
        const response = await fetch('/api/salons/public', {
          cache: 'no-store',
          headers: {
            'Cache-Control': 'no-cache'
          }
        });
        
        if (!response.ok) {
          throw new Error(`Failed to fetch salons: ${response.status} ${response.statusText}`);
        }
        
        const text = await response.text();
        
        let data;
        try {
          data = JSON.parse(text);
        } catch (parseError) {
          throw new Error("Invalid JSON response");
        }
        
        setSalons(data);
        
        // Cache the response in sessionStorage
        try {
          sessionStorage.setItem('salons', JSON.stringify(data));
        } catch (storageErr) {
          // Ignore storage errors
        }
        
        if (updateLoadingState) {
          setIsLoading(false);
        }
      } catch (fetchError) {
        throw fetchError;
      }
    };

    fetchSalons();
  }, []);

  return { salons, isLoading, error };
} 