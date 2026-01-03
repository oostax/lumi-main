"use client";

import { Suspense, ReactNode } from "react";
import { useSearchParams, ReadonlyURLSearchParams } from "next/navigation";

// Компонент-обертка для безопасного использования searchParams
export function SearchParamsWrapper({ 
  children, 
  fallback 
}: { 
  children: (searchParams: ReadonlyURLSearchParams) => ReactNode;
  fallback?: ReactNode;
}) {
  const searchParams = useSearchParams();
  
  // Если searchParams равно null, создаем пустой URLSearchParams объект
  if (searchParams === null) {
    const emptySearchParams = new URLSearchParams() as unknown as ReadonlyURLSearchParams;
    return children(emptySearchParams);
  }
  
  return children(searchParams);
}

// Компонент с Suspense для безопасного использования useSearchParams
export function SafeSearchParamsProvider({ 
  children, 
  fallback 
}: { 
  children: (searchParams: ReadonlyURLSearchParams) => ReactNode;
  fallback?: ReactNode;
}) {
  return (
    <Suspense fallback={fallback || <div>Загрузка...</div>}>
      <SearchParamsWrapper>
        {(searchParams) => children(searchParams)}
      </SearchParamsWrapper>
    </Suspense>
  );
} 