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
  verticalListSortingStrategy,
  useSortable
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { restrictToParentElement } from "@dnd-kit/modifiers";
import { cn } from "@/lib/utils";
import { IconGripVertical } from "@tabler/icons-react";
import { motion } from "framer-motion";
import Link from "next/link";

// Интерфейс для элемента боковой панели
export interface SidebarItem {
  id: string;
  title: string;
  href: string;
  icon: React.ReactNode;
  isActive?: boolean;
}

// Интерфейс для компонента SortableSidebarItem
interface SortableSidebarItemProps {
  item: SidebarItem;
  isCollapsed?: boolean;
}

// Компонент для сортируемого элемента боковой панели
export const SortableSidebarItem = ({ item, isCollapsed }: SortableSidebarItemProps) => {
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id: item.id });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    zIndex: isDragging ? 10 : 1,
    opacity: isDragging ? 0.5 : 1,
  };

  return (
    <li ref={setNodeRef} style={style} className="relative">
      <Link 
        href={item.href}
        className={`
          relative flex items-center gap-3 rounded-lg px-3 py-2.5 
          transition-all duration-200 group overflow-hidden
          ${isCollapsed ? 'justify-center' : ''}
          ${item.isActive 
            ? "bg-background/80 dark:bg-muted/80 text-foreground dark:text-muted-foreground font-medium shadow-sm" 
            : "text-muted-foreground/90 dark:text-foreground/80 hover:bg-background/60 dark:hover:bg-muted/60 hover:text-foreground dark:hover:text-muted-foreground"
          }
        `}
        title={isCollapsed ? item.title : ''}
      >
        {/* Анимированный индикатор активного пункта */}
        {item.isActive && (
          <motion.div 
            className="absolute left-0 top-0 bottom-0 w-1 bg-foreground/80 dark:bg-muted-foreground/80 rounded-r"
            layoutId="activeIndicator"
            transition={{ type: "spring", stiffness: 300, damping: 30 }}
          />
        )}
        
        <span className="flex items-center justify-center">
          {React.isValidElement(item.icon) 
            ? React.cloneElement(item.icon as React.ReactElement) 
            : null}
        </span>
        
        {!isCollapsed && (
          <>
            <span className="text-sm whitespace-nowrap">
              {item.title}
            </span>
            
            <div 
              className="ml-auto cursor-grab active:cursor-grabbing touch-none opacity-0 group-hover:opacity-100 transition-opacity"
              {...attributes}
              {...listeners}
            >
              <IconGripVertical size={16} className="text-muted-foreground/50" />
            </div>
          </>
        )}
      </Link>
    </li>
  );
};

// Интерфейс для компонента SortableSidebar
interface SortableSidebarProps {
  items: SidebarItem[];
  onReorder?: (items: SidebarItem[]) => void;
  isCollapsed?: boolean;
  className?: string;
}

// Основной компонент для сортируемой боковой панели
export const SortableSidebar = ({
  items,
  onReorder,
  isCollapsed = false,
  className,
}: SortableSidebarProps) => {
  const [activeId, setActiveId] = useState<UniqueIdentifier | null>(null);
  const [localItems, setLocalItems] = useState<SidebarItem[]>(items);

  useEffect(() => {
    setLocalItems(items);
  }, [items]);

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
      setLocalItems((items) => {
        const oldIndex = items.findIndex((item) => item.id === active.id);
        const newIndex = items.findIndex((item) => item.id === over.id);
        
        const newItems = arrayMove(items, oldIndex, newIndex);
        
        if (onReorder) {
          onReorder(newItems);
        }
        
        return newItems;
      });
    }
    
    setActiveId(null);
  };

  const activeItem = activeId ? localItems.find(item => item.id === activeId) : null;

  return (
    <nav className={cn("flex-1 overflow-y-auto py-6 px-3", className)}>
      <DndContext
        sensors={sensors}
        collisionDetection={closestCenter}
        onDragStart={handleDragStart}
        onDragEnd={handleDragEnd}
        modifiers={[restrictToParentElement]}
      >
        <SortableContext items={localItems.map(item => item.id)} strategy={verticalListSortingStrategy}>
          <ul className="space-y-2">
            {localItems.map((item) => (
              <SortableSidebarItem 
                key={item.id} 
                item={item} 
                isCollapsed={isCollapsed}
              />
            ))}
          </ul>
        </SortableContext>
        <DragOverlay>
          {activeItem ? (
            <div className="opacity-80 w-full">
              <div className={`
                relative flex items-center gap-3 rounded-lg px-3 py-2.5 
                transition-all duration-200 bg-background/80 dark:bg-muted/80 
                text-foreground dark:text-muted-foreground font-medium shadow-sm
                ${isCollapsed ? 'justify-center' : ''}
              `}>
                <span className="flex items-center justify-center">
                  {/* Клонируем icon вместо прямого использования, чтобы избежать ошибки */}
                  {React.isValidElement(activeItem.icon) 
                    ? React.cloneElement(activeItem.icon as React.ReactElement) 
                    : null}
                </span>
                
                {!isCollapsed && (
                  <span className="text-sm whitespace-nowrap">
                    {activeItem.title}
                  </span>
                )}
              </div>
            </div>
          ) : null}
        </DragOverlay>
      </DndContext>
    </nav>
  );
}; 