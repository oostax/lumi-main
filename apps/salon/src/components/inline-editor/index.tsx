'use client';

import React, { createContext, useContext, useState, useEffect } from 'react';
import { cn } from '@/lib/utils';
import { Pencil, X, Save } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { toast } from 'sonner';
import { useSession } from 'next-auth/react';

// Типы для редактируемого контента
export interface EditableField {
  key: string;
  value: string;
  component: string; // "why-choose-us" | "beauty-carousel" | "how-it-works" | "services-showcase"
  fieldType: "text" | "title" | "description" | "html" | "image" | "color" | "price" | "duration" | "number";
}

interface EditorContextType {
  isEditMode: boolean;
  toggleEditMode: () => void;
  startEditing: (field: EditableField) => void;
  saveEdit: (newValue: string) => void;
  cancelEdit: () => void;
  currentField: EditableField | null;
  isEditing: boolean;
  pendingChanges: Record<string, EditableField>;
  saveAllChanges: () => Promise<void>;
  discardAllChanges: () => void;
}

// Создаем контекст для редактора
const EditorContext = createContext<EditorContextType>({
  isEditMode: false,
  toggleEditMode: () => {},
  startEditing: () => {},
  saveEdit: () => {},
  cancelEdit: () => {},
  currentField: null,
  isEditing: false,
  pendingChanges: {},
  saveAllChanges: async () => {},
  discardAllChanges: () => {},
});

// Хук для использования контекста редактора
export const useEditor = () => useContext(EditorContext);

// Провайдер для редактора
export function EditorProvider({ children }: { children: React.ReactNode }) {
  const { data: session } = useSession();
  const [isEditMode, setIsEditMode] = useState(false);
  const [currentField, setCurrentField] = useState<EditableField | null>(null);
  const [isEditing, setIsEditing] = useState(false);
  const [pendingChanges, setPendingChanges] = useState<Record<string, EditableField>>({});

  // Проверяем права администратора при монтировании
  useEffect(() => {
    if (session?.user?.role !== 'ADMIN') {
      setIsEditMode(false);
    }
  }, [session]);

  // Переключение режима редактирования
  const toggleEditMode = () => {
    if (session?.user?.role !== 'ADMIN') {
      toast.error('Только администраторы могут редактировать контент');
      return;
    }
    setIsEditMode(prev => !prev);
  };

  // Начало редактирования конкретного поля
  const startEditing = (field: EditableField) => {
    setCurrentField(field);
    setIsEditing(true);
  };

  // Сохранение изменений в поле
  const saveEdit = (newValue: string) => {
    if (!currentField) return;
    
    // Создаем новое поле с обновленным значением
    const updatedField = { ...currentField, value: newValue };
    
    // Добавляем к ожидающим изменениям
    setPendingChanges(prev => ({
      ...prev,
      [`${currentField.component}.${currentField.key}`]: updatedField,
    }));
    
    setIsEditing(false);
    setCurrentField(null);
    
    toast.success('Изменения добавлены! Нажмите "Сохранить все" для применения.');
  };

  // Отмена редактирования
  const cancelEdit = () => {
    setIsEditing(false);
    setCurrentField(null);
  };

  // Сохранение всех изменений
  const saveAllChanges = async () => {
    if (Object.keys(pendingChanges).length === 0) {
      toast.info('Нет изменений для сохранения');
      return;
    }

    try {
      // Группировка изменений по компонентам
      const changesByComponent: Record<string, Record<string, unknown>> = {};
      
      Object.values(pendingChanges).forEach(field => {
        if (!changesByComponent[field.component]) {
          changesByComponent[field.component] = {};
        }
        changesByComponent[field.component][field.key] = field.value;
      });

      // Сохранение общих настроек
      if (changesByComponent['site-settings']) {
        await fetch('/api/site-settings', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify(changesByComponent['site-settings']),
        });
      }

      // Другие компоненты - пока сохраняем в общие настройки
      // В будущем можно добавить отдельные API для каждого компонента
      const otherComponents = Object.keys(changesByComponent).filter(
        comp => comp !== 'site-settings'
      );
      
      if (otherComponents.length > 0) {
        const componentSettings: Record<string, unknown> = {};
        
        otherComponents.forEach(component => {
          componentSettings[component] = changesByComponent[component];
        });
        
        await fetch('/api/site-settings', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({ 
            components: componentSettings 
          }),
        });
      }

      // Очищаем список ожидающих изменений
      setPendingChanges({});
      
      // Оповещаем о событии изменения настроек
      window.dispatchEvent(new CustomEvent('settingsChanged'));
      
      toast.success('Все изменения успешно сохранены!');
    } catch (error) {
      console.error('Ошибка при сохранении изменений:', error);
      toast.error('Произошла ошибка при сохранении изменений');
    }
  };

  // Отмена всех несохраненных изменений
  const discardAllChanges = () => {
    setPendingChanges({});
    toast.info('Все несохраненные изменения отменены');
  };

  const contextValue = {
    isEditMode,
    toggleEditMode,
    startEditing,
    saveEdit,
    cancelEdit,
    currentField,
    isEditing,
    pendingChanges,
    saveAllChanges,
    discardAllChanges,
  };

  return (
    <EditorContext.Provider value={contextValue}>
      {children}
      {isEditMode && <EditModeControls />}
    </EditorContext.Provider>
  );
}

// Компонент с элементами управления режимом редактирования
function EditModeControls() {
  const { isEditMode, pendingChanges, saveAllChanges, discardAllChanges } = useEditor();
  
  const pendingCount = Object.keys(pendingChanges).length;
  
  if (!isEditMode) return null;
  
  return (
    <div className="fixed bottom-4 right-4 z-50 flex gap-2">
      <div className="bg-background border border-border shadow-lg rounded-full px-4 py-2 flex items-center gap-2">
        {pendingCount > 0 && (
          <>
            <span className="text-sm">
              Изменений: <span className="font-bold text-primary">{pendingCount}</span>
            </span>
            <Button size="sm" onClick={discardAllChanges} variant="ghost" className="h-8 w-8 p-0 rounded-full">
              <X className="h-4 w-4" />
            </Button>
            <Button size="sm" onClick={saveAllChanges} variant="default" className="h-8 gap-1 rounded-full">
              <Save className="h-4 w-4" />
              <span>Сохранить все</span>
            </Button>
            <Separator />
          </>
        )}
        <div className="text-xs text-muted-foreground">Режим редактирования</div>
      </div>
    </div>
  );
}

// Разделитель для UI
function Separator() {
  return <div className="h-6 w-px bg-border mx-1"></div>;
}

// Основной компонент для редактируемого контента
export function EditableContent({
  component,
  field,
  fieldType = "text",
  children,
  className,
}: {
  component: string;
  field: string;
  fieldType?: "text" | "title" | "description" | "html" | "image" | "color" | "price" | "duration" | "number";
  children: React.ReactNode;
  className?: string;
}) {
  const { isEditMode, startEditing, currentField, isEditing, pendingChanges } = useEditor();
  
  // Определяем, является ли этот компонент текущим редактируемым
  const isCurrentlyEditing = isEditing && 
    currentField?.component === component && 
    currentField?.key === field;

  // Получаем значение, которое нужно показать (из ожидающих изменений или текущее)
  const displayValue = pendingChanges[`${component}.${field}`]?.value;
  
  // Если мы не в режиме редактирования, просто показываем контент
  if (!isEditMode) {
    return children;
  }

  // В режиме редактирования добавляем кнопку для активации редактирования
  return (
    <div 
      className={cn(
        "group relative", 
        isCurrentlyEditing ? "outline outline-2 outline-primary" : "",
        className
      )}
    >
      {displayValue ? displayValue : children}
      
      {!isCurrentlyEditing && (
        <button
          onClick={() => {
            const value = typeof children === 'string' ? children : '';
            startEditing({
              component,
              key: field,
              value,
              fieldType,
            });
          }}
          className="absolute top-0 right-0 bg-primary text-primary-foreground opacity-0 group-hover:opacity-100 rounded-full p-1 transform -translate-y-1/2 translate-x-1/2 transition-opacity"
          title="Редактировать"
        >
          <Pencil className="h-3 w-3" />
        </button>
      )}
    </div>
  );
}

// Модальное окно для редактирования
export function EditModal() {
  const { isEditing, currentField, saveEdit, cancelEdit } = useEditor();
  const [editValue, setEditValue] = useState('');
  
  // Установка начального значения при открытии модального окна
  useEffect(() => {
    if (currentField) {
      setEditValue(currentField.value);
    }
  }, [currentField]);
  
  if (!isEditing || !currentField) return null;
  
  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
      <div className="bg-background rounded-lg p-6 w-full max-w-md">
        <h3 className="text-lg font-medium mb-4">Редактирование контента</h3>
        
        {currentField.fieldType === "text" && (
          <input
            type="text"
            value={editValue}
            onChange={e => setEditValue(e.target.value)}
            className="w-full p-2 border rounded mb-4"
            autoFocus
          />
        )}
        
        {(currentField.fieldType === "description" || currentField.fieldType === "html") && (
          <textarea
            value={editValue}
            onChange={e => setEditValue(e.target.value)}
            className="w-full p-2 border rounded mb-4 min-h-32"
            autoFocus
          />
        )}
        
        <div className="flex justify-end gap-2">
          <Button variant="outline" onClick={cancelEdit}>
            Отмена
          </Button>
          <Button onClick={() => saveEdit(editValue)}>
            Сохранить
          </Button>
        </div>
      </div>
    </div>
  );
}

// Кнопка для переключения режима редактирования
export function EditModeToggle() {
  const { isEditMode, toggleEditMode } = useEditor();
  const { data: session } = useSession();
  
  // Показываем кнопку только для администраторов
  if (session?.user?.role !== 'ADMIN') {
    return null;
  }
  
  return (
    <Button
      variant={isEditMode ? "default" : "ghost"}
      size="sm"
      onClick={toggleEditMode}
      title={isEditMode ? "Выключить режим редактирования" : "Включить режим редактирования"}
      className="rounded-full"
    >
      <Pencil className="h-4 w-4 mr-2" />
      {isEditMode ? "Редактирование включено" : "Редактировать"}
    </Button>
  );
} 