"use client";

import { usePreloadStore } from "@/lib/preload-store";

/**
 * Хук для получения предзагруженных данных и функций для работы с ними.
 * Позволяет компонентам использовать данные, загруженные при первом открытии,
 * вместо отправки новых запросов к API.
 */
export function usePagePreload() {
  const {
    salons,
    services,
    serviceCategories,
    siteSettings,
    isLoadingSalons,
    isLoadingServices,
    isLoadingCategories,
    isLoadingSettings,
    errors,
    needsRefresh,
    preloadAllData,
  } = usePreloadStore();

  /**
   * Получаем данные для страницы, с возможностью принудительной перезагрузки.
   * @param forceRefresh Флаг принудительной перезагрузки данных
   * @returns Объект с предзагруженными данными и статусом загрузки
   */
  const getPageData = async (forceRefresh = false) => {
    // Если нужно обновить данные (прошло много времени) или явно указано forceRefresh
    if (needsRefresh() || forceRefresh) {
      await preloadAllData();
    }

    return {
      salons,
      services,
      serviceCategories,
      siteSettings,
      isLoading: isLoadingSalons || isLoadingServices || isLoadingCategories || isLoadingSettings,
      errors,
    };
  };

  return {
    salons,
    services,
    serviceCategories,
    siteSettings,
    isLoadingSalons,
    isLoadingServices,
    isLoadingCategories,
    isLoadingSettings,
    getPageData,
    preloadAllData,
    errors,
  };
} 