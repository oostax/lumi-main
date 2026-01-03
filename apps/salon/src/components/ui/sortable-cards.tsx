"use client";

import React, { useState } from "react";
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
  rectSortingStrategy,
  useSortable
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { restrictToParentElement } from "@dnd-kit/modifiers";
import { Card } from "@/components/ui/card";
import { cn } from "@/lib/utils";

// Интерфейс для элемента, который можно сортировать
export interface SortableItem {
  id: string | number;
  content: React.ReactNode;
  [key: string]: any; // Дополнительные свойства
}

// Интерфейс для компонента SortableCard
interface SortableCardProps {
  item: SortableItem;
  className?: string;
}

// Компонент для сортируемой карточки
export const SortableCard = React.memo(({ item, className }: SortableCardProps) => {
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
    <div
      ref={setNodeRef}
      style={style}
      {...attributes}
      {...listeners}
      className={cn(
        "relative cursor-grab active:cursor-grabbing touch-none",
        isDragging ? "z-10" : "",
        className
      )}
    >
      {React.isValidElement(item.content) 
        ? React.cloneElement(item.content as React.ReactElement) 
        : typeof item.content === 'string'
          ? item.content
          : null}
    </div>
  );
});

// Интерфейс для компонента SortableCards
interface SortableCardsProps {
  items: SortableItem[];
  onReorder?: (items: SortableItem[]) => void;
  className?: string;
  cardClassName?: string;
  gridClassName?: string;
  renderItem?: (item: SortableItem) => React.ReactNode;
}

// Основной компонент для сортируемых карточек
export const SortableCards = ({
  items,
  onReorder,
  className,
  cardClassName,
  gridClassName,
  renderItem,
}: SortableCardsProps) => {
  const [activeId, setActiveId] = useState<UniqueIdentifier | null>(null);
  const [localItems, setLocalItems] = useState<SortableItem[]>(items);

  React.useEffect(() => {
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

  // Оптимизируем рендеринг карточек с помощью useMemo
  const sortableCards = React.useMemo(() => {
    return localItems.map((item) => (
      <SortableCard 
        key={item.id} 
        item={item} 
        className={cardClassName}
      />
    ));
  }, [localItems, cardClassName]);

  return (
    <div className={cn("w-full", className)}>
      <DndContext
        sensors={sensors}
        collisionDetection={closestCenter}
        onDragStart={handleDragStart}
        onDragEnd={handleDragEnd}
        modifiers={[restrictToParentElement]}
      >
        <SortableContext items={localItems.map(item => item.id)} strategy={rectSortingStrategy}>
          <div className={cn("grid gap-4", gridClassName || "grid-cols-1 md:grid-cols-2 lg:grid-cols-3")}>
            {sortableCards}
          </div>
        </SortableContext>
        <DragOverlay>
          {activeItem ? (
            <div className="opacity-80">
              {renderItem ? renderItem(activeItem) : (
                React.isValidElement(activeItem.content) 
                  ? React.cloneElement(activeItem.content as React.ReactElement)
                  : typeof activeItem.content === 'string'
                    ? activeItem.content
                    : null
              )}
            </div>
          ) : null}
        </DragOverlay>
      </DndContext>
    </div>
  );
};

// Компонент для сортируемого списка
export const SortableList = ({
  items,
  onReorder,
  className,
  itemClassName,
  renderItem,
}: Omit<SortableCardsProps, 'gridClassName' | 'cardClassName'> & {
  itemClassName?: string;
}) => {
  const [activeId, setActiveId] = useState<UniqueIdentifier | null>(null);
  const [localItems, setLocalItems] = useState<SortableItem[]>(items);

  React.useEffect(() => {
    setLocalItems(items);
  }, [items]);

  const sensors = useSensors(
    useSensor(PointerSensor, {
      activationConstraint: {
        distance: 8,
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

  // Оптимизируем рендеринг элементов списка с помощью useMemo
  const sortableItems = React.useMemo(() => {
    return localItems.map((item) => (
      <li key={item.id}>
        <SortableCard 
          item={item} 
          className={itemClassName}
        />
      </li>
    ));
  }, [localItems, itemClassName]);

  return (
    <div className={cn("w-full", className)}>
      <DndContext
        sensors={sensors}
        collisionDetection={closestCenter}
        onDragStart={handleDragStart}
        onDragEnd={handleDragEnd}
        modifiers={[restrictToParentElement]}
      >
        <SortableContext items={localItems.map(item => item.id)} strategy={rectSortingStrategy}>
          <ul className="space-y-2">
            {sortableItems}
          </ul>
        </SortableContext>
        <DragOverlay>
          {activeItem ? (
            <div className="opacity-80">
              {renderItem ? renderItem(activeItem) : (
                React.isValidElement(activeItem.content) 
                  ? React.cloneElement(activeItem.content as React.ReactElement)
                  : typeof activeItem.content === 'string'
                    ? activeItem.content
                    : null
              )}
            </div>
          ) : null}
        </DragOverlay>
      </DndContext>
    </div>
  );
}; 