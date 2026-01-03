"use client";

import React, { createContext, useContext } from "react";
import { SafeSearchParamsProvider } from "@/components/search-params-wrapper";

// Контекст для управления состоянием загрузки
interface LoadingContextType {
  isLoading: boolean;
}

const LoadingContext = createContext<LoadingContextType>({
  isLoading: false,
});

export const useLoading = () => useContext(LoadingContext);

export function LoadingProvider({ children }: { children: React.ReactNode }) {
  // Упрощенный провайдер без отслеживания состояния загрузки между страницами
  return (
    <SafeSearchParamsProvider fallback={
      <LoadingContext.Provider value={{ isLoading: false }}>
        {children}
      </LoadingContext.Provider>
    }>
      {() => (
        <LoadingContext.Provider value={{ isLoading: false }}>
          {children}
        </LoadingContext.Provider>
      )}
    </SafeSearchParamsProvider>
  );
} 