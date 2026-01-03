import { useState, useEffect } from "react";
import { BentoItem } from "@/components/ui/bento-grid";

type SortableItem = {
  id: string;
  [key: string]: any;
};

/**
 * Хук для управления сортируемыми элементами и сохранения их порядка в localStorage
 * @param storageKey Ключ для localStorage
 * @param initialItems Начальные данные
 * @returns Обработанные данные и функции для управления сортировкой
 */
export function useSortableItems<T extends SortableItem>(
  storageKey: string,
  initialItems: T[]
) {
  const [items, setItems] = useState<T[]>(initialItems);
  const [sortableMode, setSortableMode] = useState(false);
  
  // Загрузка сохраненного порядка при инициализации
  useEffect(() => {
    if (initialItems.length > 0) {
      try {
        const savedOrder = localStorage.getItem(storageKey);
        if (savedOrder) {
          const orderIds = JSON.parse(savedOrder) as string[];
          // Сортируем элементы в соответствии с сохраненным порядком
          const orderedItems = [...initialItems];
          orderedItems.sort((a, b) => {
            const indexA = orderIds.indexOf(a.id);
            const indexB = orderIds.indexOf(b.id);
            
            // Если элемент не найден в сохраненном порядке, оставляем его в конце
            if (indexA === -1) return 1;
            if (indexB === -1) return -1;
            
            return indexA - indexB;
          });
          
          setItems(orderedItems);
        } else {
          setItems(initialItems);
        }
      } catch (error) {
        console.error(`Error loading order from localStorage: ${storageKey}`, error);
        setItems(initialItems);
      }
    }
  }, [storageKey, initialItems]);

  // Обновляем состояние при изменении входных данных
  useEffect(() => {
    if (initialItems.length > 0 && items.length === 0) {
      setItems(initialItems);
    }
  }, [initialItems, items.length]);

  // Функция для обработки изменения порядка элементов
  const handleReorder = (newItems: SortableItem[]) => {
    try {
      // Получаем идентификаторы в новом порядке
      const newOrderIds = newItems.map((item) => item.id);
      
      // Сохраняем новый порядок в localStorage
      localStorage.setItem(storageKey, JSON.stringify(newOrderIds));
      
      // Обновляем порядок элементов в состоянии
      const newOrderedItems = [...items] as T[];
      newOrderedItems.sort((a, b) => {
        const indexA = newOrderIds.indexOf(a.id);
        const indexB = newOrderIds.indexOf(b.id);
        
        if (indexA === -1) return 1;
        if (indexB === -1) return -1;
        
        return indexA - indexB;
      });
      
      setItems(newOrderedItems);
      return true;
    } catch (error) {
      console.error(`Error saving order to localStorage: ${storageKey}`, error);
      return false;
    }
  };

  // Функция для преобразования элементов в формат BentoItem
  const toBentoItems = (mapper: (item: T) => BentoItem): BentoItem[] => {
    return items.map(mapper);
  };

  return {
    items,
    setItems,
    sortableMode,
    setSortableMode,
    handleReorder,
    toBentoItems
  };
} 