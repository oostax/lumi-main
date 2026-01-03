"use client";

import React, { useState, useEffect } from "react";
import {
  DndContext,
  closestCenter,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
  DragEndEvent,
  DragStartEvent,
  DragOverlay,
  UniqueIdentifier
} from "@dnd-kit/core";
import {
  arrayMove,
  SortableContext,
  sortableKeyboardCoordinates,
  useSortable,
  rectSortingStrategy
} from "@dnd-kit/sortable";
import { restrictToParentElement } from "@dnd-kit/modifiers";
import { CSS } from "@dnd-kit/utilities";
import { motion } from "framer-motion";
import { cn } from "@/lib/utils";
import { BentoItem } from "./bento-grid";
import { useTheme } from "next-themes";
import { useSortableItems } from "@/hooks/use-sortable-items";

// Добавляем поле id в интерфейс BentoItem
export interface SortableBentoItem extends BentoItem {
  id: string;
}

// Интерфейс для компонента SortableBentoItemComponent
interface SortableBentoItemProps {
  item: SortableBentoItem;
}

// Компонент для сортируемого элемента BentoGrid
const SortableBentoItemComponent = React.memo(({ item }: SortableBentoItemProps) => {
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id: item.id });
  const { theme, resolvedTheme } = useTheme();
  const [mounted, setMounted] = useState(false);
  
  // Check theme via data-theme attribute
  const isDarkMode = typeof document !== 'undefined' 
    ? document.documentElement.getAttribute('data-theme')?.includes('-dark') || false
    : false;

  useEffect(() => {
    setMounted(true);
  }, []);

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    zIndex: isDragging ? 10 : 1,
    opacity: isDragging ? 0.5 : 1,
  };

  // Dynamic background gradient styles for dark mode
  const containerStyle = isDarkMode 
    ? { 
        background: 'linear-gradient(180deg, rgba(45, 55, 95, 0.95) 0%, rgba(35, 42, 75, 0.98) 100%)',
        boxShadow: '0 4px 30px rgba(0, 0, 0, 0.2)'
      } 
    : {};

  const containerClasses = cn(
    "group relative p-5 rounded-xl overflow-hidden transition-all duration-500",
    "border border-gray-100/80 dark:border-white/10",
    isDarkMode ? "bg-transparent" : "bg-white/80 dark:bg-transparent backdrop-blur-sm",
    "hover:shadow-xl hover:shadow-primary/10 dark:hover:shadow-primary/5",
    "hover:-translate-y-1 will-change-transform h-full flex flex-col",
    item.colSpan === 2 ? "md:col-span-2" : "col-span-1",
    {
      "shadow-lg shadow-primary/5 -translate-y-1": item.hasPersistentHover,
      "dark:shadow-primary/5": item.hasPersistentHover,
      "cursor-move": true
    }
  );

  // Add hover background effect - dot pattern
  const hoverEffectElement = (
    <div className={`absolute inset-0 ${
        item.hasPersistentHover
            ? "opacity-100"
            : "opacity-0 group-hover:opacity-100"
    } transition-opacity duration-300`}>
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_center,rgba(14,165,233,0.015)_1px,transparent_1px)] dark:bg-[radial-gradient(circle_at_center,rgba(56,189,248,0.025)_1px,transparent_1px)] bg-[length:4px_4px]" />
    </div>
  );

  // Add border gradient effect
  const borderGradientElement = (
    <div className={`absolute inset-0 -z-10 rounded-xl p-px bg-gradient-to-br from-transparent via-primary/10 to-transparent dark:via-primary/20 ${
        item.hasPersistentHover
            ? "opacity-100"
            : "opacity-0 group-hover:opacity-100"
    } transition-opacity duration-500`} />
  );

  return (
    <div
      ref={setNodeRef}
      style={style}
      {...attributes}
      {...listeners}
      className="touch-manipulation relative cursor-grab active:cursor-grabbing"
    >
      <div className={containerClasses} style={containerStyle}>
        {hoverEffectElement}
        {borderGradientElement}
        <div className="relative flex flex-col h-full">
          {item.image ? (
            <div className="relative w-full aspect-[3/2] rounded-lg overflow-hidden mb-4">
              <img
                src={item.image}
                alt={item.title || ''}
                className="object-cover w-full h-full transition-transform duration-500 group-hover:scale-105"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-black/30 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-300" />
            </div>
          ) : null}
          
          <div className="flex items-center justify-between mb-2">
            <div className="w-10 h-10 rounded-full flex items-center justify-center bg-primary/10 dark:bg-primary/20 group-hover:bg-primary/20 transition-all duration-500 shadow-sm">
              {React.isValidElement(item.icon) 
                ? React.cloneElement(item.icon as React.ReactElement) 
                : null}
            </div>
            {typeof item.status === 'string' && (
              <span className="text-xs font-medium px-3 py-1.5 rounded-full backdrop-blur-sm bg-secondary/10 text-secondary shadow-sm">
                {item.status}
              </span>
            )}
          </div>

          <div className="space-y-2">
            <h3 className="font-medium text-gray-900 dark:text-gray-100 tracking-tight text-base">
              {item.title}
              {typeof item.meta === 'string' && item.meta.trim() !== '' && (
                <span className="ml-2 text-xs text-gray-500 dark:text-gray-400 font-normal">
                  {item.meta}
                </span>
              )}
            </h3>
            <p className="text-sm text-gray-600 dark:text-gray-300 leading-snug font-[425]">
              {item.description}
            </p>
            {item.price && (
              <div className="mt-2 mb-1">
                <span className="text-xl font-bold text-primary">
                  {item.price}
                </span>
              </div>
            )}
          </div>

          <div className="flex items-center justify-between mt-3 mb-2">
            <div className="flex flex-wrap gap-1 items-center text-xs text-gray-500 dark:text-gray-400">
              {Array.isArray(item.tags) && item.tags.map((tag, i) => (
                <span
                  key={i}
                  className="px-2.5 py-1.5 rounded-full bg-primary/5 text-primary backdrop-blur-sm transition-all duration-200 hover:bg-primary/10"
                >
                  {tag}
                </span>
              ))}
            </div>
            {!item.extraContent && item.href && (
              <span className="text-xs text-primary opacity-0 group-hover:opacity-100 transition-all">
                {item.cta || "Explore →"}
              </span>
            )}
          </div>
          
          {item.extraContent && React.isValidElement(item.extraContent) ? (
            <div className="mt-auto">
              {React.cloneElement(item.extraContent as React.ReactElement)}
            </div>
          ) : item.extraContent ? (
            <div className="mt-auto">
              {String(item.extraContent)}
            </div>
          ) : null}
        </div>
      </div>
    </div>
  );
});

// Для улучшения отладки добавляем displayName
SortableBentoItemComponent.displayName = 'SortableBentoItemComponent';

// Интерфейс для компонента SortableBentoGrid
interface SortableBentoGridProps {
  items: BentoItem[];
  onReorder?: (items: BentoItem[]) => void;
  className?: string;
  idPrefix?: string;
  storageKey?: string;
  sortable?: boolean;
}

// Основной компонент SortableBentoGrid
export function SortableBentoGrid({
  items = [],
  onReorder,
  className,
  idPrefix = "bento-item",
  storageKey = "sortable-bento-items",
  sortable = false
}: SortableBentoGridProps) {
  // Дополнительная проверка, чтобы items был массивом
  const safeItems = Array.isArray(items) ? items : [];
  
  // Трансформируем обычные BentoItem в SortableBentoItem с id
  const sortableItems: SortableBentoItem[] = React.useMemo(() => {
    return safeItems.map((item, index) => {
      if (!item) return { id: `${idPrefix}-${index}`, title: '', description: '', icon: null };
      
      // Обработка icon - убеждаемся, что это валидный React-элемент
      const icon = React.isValidElement(item.icon) ? item.icon : null;
      
      // Возвращаем обработанный объект
      return {
        ...item,
        icon, // Заменяем на обработанный icon
        id: item.id || `${idPrefix}-${index}`,
      };
    });
  }, [safeItems, idPrefix]);

  // Используем наш кастомный хук для управления сортируемыми элементами
  const { 
    items: localItems, 
    sortableMode,
    setSortableMode,
    handleReorder: handleItemsReorder
  } = useSortableItems<SortableBentoItem>(storageKey, sortableItems);
  
  const [activeId, setActiveId] = useState<UniqueIdentifier | null>(null);

  const sensors = useSensors(
    useSensor(PointerSensor, {
      activationConstraint: {
        distance: 8, // Минимальное расстояние перетаскивания для активации
      },
    }),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
    })
  );

  const handleDragStart = (event: DragStartEvent) => {
    setActiveId(event.active.id);
  };

  const handleDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;

    if (over && active.id !== over.id) {
      const activeIndex = localItems.findIndex(item => item.id === active.id);
      const overIndex = localItems.findIndex(item => item.id === over.id);
      
      if (activeIndex !== -1 && overIndex !== -1) {
        const newItems = arrayMove(localItems, activeIndex, overIndex);
        
        // Сохраняем новый порядок с использованием нашего хука
        const success = handleItemsReorder(newItems);
        
        if (success && onReorder) {
          // Если нужно вызвать внешний обработчик
          onReorder(newItems);
        }
      }
    }
    
    setActiveId(null);
  };

  // Ищем активный элемент по его id
  const activeItem = activeId 
    ? localItems.find(item => item.id === activeId) 
    : null;

  return (
    <DndContext
      sensors={sensors}
      collisionDetection={closestCenter}
      onDragStart={handleDragStart}
      onDragEnd={handleDragEnd}
      modifiers={[restrictToParentElement]}
    >
      <div
        className={cn(
          "grid grid-cols-1 md:grid-cols-3 auto-rows-[minmax(180px,1fr)] gap-4 mx-auto",
          className
        )}
      >
        <SortableContext items={localItems.map(item => item.id)} strategy={rectSortingStrategy}>
          {localItems.map((item) => (
            <SortableBentoItemComponent key={item.id} item={item} />
          ))}
        </SortableContext>
      </div>
      
      <DragOverlay>
        {activeItem ? <SortableBentoItemComponent item={activeItem} /> : null}
      </DragOverlay>
    </DndContext>
  );
} 