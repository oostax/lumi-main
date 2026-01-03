'use client';

import { useEffect } from 'react';
import { usePathname } from 'next/navigation';

export function ScrollToTop() {
  const pathname = usePathname();

  useEffect(() => {
    // При изменении пути прокручиваем страницу вверх
    window.scrollTo(0, 0);
  }, [pathname]);

  return null; // Компонент не рендерит ничего в DOM
} 