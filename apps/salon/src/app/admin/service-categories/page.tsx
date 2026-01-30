"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { motion } from "framer-motion";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { IconCategory, IconEdit, IconPlus, IconTrash } from "@tabler/icons-react";
import { toast } from "sonner";
import { Label } from "@/components/ui/label";
import { ChevronLeft } from "lucide-react";
import { IconDisplay } from "@/components/admin/icon-selector";
import { BentoGrid, BentoItem } from "@/components/ui/bento-grid";

interface ServiceCategory {
  id: string;
  name: string;
  description?: string;
  iconName?: string;
  _count__services: number;
  services?: any[];
}



export default function ServiceCategoriesPage() {
  const router = useRouter();
  const [categories, setCategories] = useState<ServiceCategory[]>([]);
  const [loading, setLoading] = useState(true);
  const [deleteLoading, setDeleteLoading] = useState<string | null>(null);
  const [pendingDeleteId, setPendingDeleteId] = useState<string | null>(null);
  const [openAddDialog, setOpenAddDialog] = useState(false);
  const [openEditDialog, setOpenEditDialog] = useState(false);
  const [categoryToEdit, setCategoryToEdit] = useState<ServiceCategory | null>(null);
  const [categoryName, setCategoryName] = useState("");
  const [categoryDescription, setCategoryDescription] = useState("");
  const [saveLoading, setSaveLoading] = useState(false);

  useEffect(() => {
    fetchCategories();
  }, []);

  const fetchCategories = async () => {
    try {
      setLoading(true);
      const response = await fetch('/api/service-categories');
      if (!response.ok) {
        throw new Error('Не удалось загрузить категории');
      }
      const data = await response.json();
      console.log("Полученные категории:", data);
      setCategories(data);
    } catch (error) {
      console.error('Ошибка при загрузке категорий:', error);
      toast.error('Не удалось загрузить категории');
    } finally {
      setLoading(false);
    }
  };

  const confirmDelete = (category: ServiceCategory) => {
    if (pendingDeleteId === category.id) {
      // Второе нажатие - выполняем удаление
      handleDelete(category);
    } else {
      // Первое нажатие - показываем уведомление
      setPendingDeleteId(category.id);
      
      // Автоматический сброс через 3 секунды
      setTimeout(() => {
        setPendingDeleteId(null);
      }, 3000);
    }
  };

  const handleDelete = async (category: ServiceCategory) => {
    try {
      setDeleteLoading(category.id);
      setPendingDeleteId(null);
      
      const response = await fetch(`/api/service-categories/${category.id}`, {
        method: 'DELETE',
      });
      
      if (!response.ok) {
        const errorData = await response.json();
        
        // Проверяем конкретный текст ошибки
        if (errorData.error && errorData.error.includes("services attached")) {
          throw new Error("Невозможно удалить категорию с прикрепленными услугами");
        }
        
        throw new Error(errorData.error || 'Не удалось удалить категорию');
      }
      
      toast.success('Категория успешно удалена');
      fetchCategories(); // Обновляем список категорий
    } catch (error) {
      console.error('Ошибка при удалении категории:', error);
      toast.error(error instanceof Error ? error.message : 'Не удалось удалить категорию', {
        description: error instanceof Error && error.message.includes("прикрепленными услугами") 
          ? "Сначала переместите или удалите все услуги из этой категории" 
          : undefined,
        duration: 5000
      });
    } finally {
      setDeleteLoading(null);
    }
  };

  const openEditCategoryDialog = (category: ServiceCategory) => {
    router.push(`/admin/service-categories/${category.id}/edit`);
  };

  const openAddCategoryDialog = () => {
    router.push(`/admin/service-categories/add`);
  };

  const handleAddCategory = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!categoryName.trim()) {
      toast.error('Название категории не может быть пустым');
      return;
    }

    try {
      setSaveLoading(true);
      
      const response = await fetch('/api/service-categories', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          name: categoryName.trim(),
          description: categoryDescription.trim() || undefined
        }),
      });
      
      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || 'Не удалось создать категорию');
      }
      
      toast.success('Категория успешно создана');
      setOpenAddDialog(false);
      setCategoryName("");
      setCategoryDescription("");
      fetchCategories(); // Обновляем список категорий
    } catch (error) {
      console.error('Ошибка при создании категории:', error);
      toast.error(error instanceof Error ? error.message : 'Не удалось создать категорию');
    } finally {
      setSaveLoading(false);
    }
  };

  const handleEditCategory = async () => {
    if (!categoryToEdit || !categoryName.trim()) {
      toast.error('Название категории не может быть пустым');
      return;
    }

    try {
      setSaveLoading(true);
      
      const response = await fetch(`/api/service-categories/${categoryToEdit.id}`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          name: categoryName.trim(),
          description: categoryDescription.trim() || undefined
        }),
      });
      
      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || 'Не удалось обновить категорию');
      }
      
      toast.success('Категория успешно обновлена');
      setOpenEditDialog(false);
      setCategoryToEdit(null);
      setCategoryName("");
      setCategoryDescription("");
      fetchCategories(); // Обновляем список категорий
    } catch (error) {
      console.error('Ошибка при обновлении категории:', error);
      toast.error(error instanceof Error ? error.message : 'Не удалось обновить категорию');
    } finally {
      setSaveLoading(false);
    }
  };

  // Определение анимационных вариантов
  const containerVariants = {
    hidden: { opacity: 0 },
    visible: {
      opacity: 1,
      transition: {
        staggerChildren: 0.1
      }
    }
  };

  const itemVariants = {
    hidden: { opacity: 0, y: 20 },
    visible: {
      opacity: 1,
      y: 0,
      transition: { duration: 0.4 }
    }
  };

  const buttonVariants = {
    hover: { scale: 1.05 },
    tap: { scale: 0.95 }
  };

  // Преобразование категорий в формат BentoItem
  const bentoItems: BentoItem[] = categories.map((category) => ({
    id: category.id,
    title: category.name,
    description: category.description || "Нет описания",
    icon: <IconDisplay name={category.iconName || "category"} className="h-4 w-4 text-primary" />,
    status: category._count__services > 0 
      ? `${category._count__services} услуг${category._count__services === 1 ? 'а' : ''}` 
      : "Нет услуг",
    colSpan: 1,
    hasPersistentHover: false,
    extraContent: (
      <div className="flex justify-between items-center mt-4 gap-2 pt-4 border-t border-border/30">
        <motion.div whileHover={{ scale: 1.05 }} whileTap={{ scale: 0.95 }}>
          <Button 
            variant="secondary" 
            onClick={() => openEditCategoryDialog(category)}
            className="h-9 shadow-sm"
            title="Изменить"
          >
            <IconEdit className="h-4 w-4 mr-2" />
            <span>Изменить</span>
          </Button>
        </motion.div>
        <motion.div whileHover={{ scale: 1.05 }} whileTap={{ scale: 0.95 }}>
          <Button 
            variant={pendingDeleteId === category.id ? "destructive" : "outline"} 
            onClick={() => confirmDelete(category)}
            disabled={deleteLoading === category.id}
            className={`h-9 shadow-sm ${pendingDeleteId === category.id ? "animate-pulse border-red-500 bg-red-500/10 text-red-500 hover:bg-red-500 hover:text-white" : "text-red-500/70 hover:text-red-500 hover:border-red-500/30"}`}
            title={pendingDeleteId === category.id ? "Подтвердить" : "Удалить"}
          >
            {deleteLoading === category.id ? (
              <div className="h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent" />
            ) : (
              <>
                <IconTrash className="h-4 w-4 mr-2" />
                <span>{pendingDeleteId === category.id ? "Подтвердить" : "Удалить"}</span>
              </>
            )}
          </Button>
        </motion.div>
      </div>
    )
  }));

  // Кастомная реализация BentoGrid
  const CustomBentoGrid = () => (
    <div className="w-full">
      <BentoGrid items={bentoItems} />
    </div>
  );

  return (
    <div className="space-y-6">
      <motion.div 
        initial={{ opacity: 0, y: -20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5 }}
        className="flex flex-col sm:flex-row sm:justify-between sm:items-center gap-4"
      >
        <div>
          <div className="flex items-center gap-2 mb-2">
            <Link href="/admin/services">
              <motion.div whileHover={{ x: -3 }} whileTap={{ scale: 0.95 }}>
                <Button 
                  variant="outline" 
                  size="sm" 
                  className="border bg-background shadow-xs hover:bg-accent hover:text-accent-foreground dark:bg-input/30 dark:border-input dark:hover:bg-input/50 h-8 rounded-md px-3 has-[>svg]:px-2.5 flex items-center gap-1"
                >
                  <ChevronLeft className="h-4 w-4" />
                  <span className="hidden sm:inline">Назад</span>
                </Button>
              </motion.div>
            </Link>
            <motion.h2 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ delay: 0.2, duration: 0.5 }}
              className="text-2xl md:text-3xl font-bold tracking-tight"
            >
              Категории услуг
            </motion.h2>
          </div>
          <motion.p 
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 0.3, duration: 0.5 }}
            className="text-muted-foreground"
          >
            Управление категориями услуг
          </motion.p>
        </div>
        <motion.div 
          initial={{ opacity: 0, scale: 0.9 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ delay: 0.4, duration: 0.3 }}
          className="flex gap-2"
        >
          <motion.div
            variants={buttonVariants}
            whileHover="hover"
            whileTap="tap"
          >
            <Button onClick={openAddCategoryDialog} className="w-full sm:w-auto">
              <IconPlus className="h-4 w-4 mr-2" />
              <span>Добавить категорию</span>
            </Button>
          </motion.div>
        </motion.div>
      </motion.div>

      {loading ? (
        <div className="flex justify-center py-20">
          <div className="animate-spin rounded-full h-12 w-12 border-t-4 border-primary border-r-transparent border-b-transparent border-l-transparent"></div>
        </div>
      ) : (
        <>
          {categories.length > 0 ? (
            <motion.div 
              variants={containerVariants}
              initial="hidden"
              animate="visible"
            >
              <CustomBentoGrid />
            </motion.div>
          ) : (
            <motion.div 
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5 }}
              className="col-span-full text-center p-10 border rounded-lg bg-muted/20"
            >
              <motion.div 
                initial={{ scale: 0.8, opacity: 0 }}
                animate={{ scale: 1, opacity: 0.2, rotate: [0, 10, 0, -10, 0] }}
                transition={{ 
                  opacity: { duration: 0.5 },
                  scale: { duration: 0.5 },
                  rotate: { duration: 2, repeat: Infinity, repeatType: "reverse" }
                }}
              >
                <IconCategory className="h-10 w-10 mx-auto text-muted-foreground mb-4" />
              </motion.div>
              <motion.h3 
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ delay: 0.3 }}
                className="font-medium text-lg mb-2"
              >
                Категории услуг отсутствуют
              </motion.h3>
              <motion.p 
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ delay: 0.4 }}
                className="text-muted-foreground max-w-md mx-auto mb-4"
              >
                Добавьте категории для систематизации ваших услуг.
                Это поможет клиентам быстрее находить нужные услуги.
              </motion.p>
              <motion.div 
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.5 }}
                whileHover={{ scale: 1.05 }}
                whileTap={{ scale: 0.95 }}
              >
                <Button onClick={openAddCategoryDialog}>
                  <IconPlus className="h-4 w-4 mr-2" />
                  <span>Добавить категорию</span>
                </Button>
              </motion.div>
            </motion.div>
          )}
        </>
      )}

      {/* Edit Category Dialog */}
      <Dialog open={openEditDialog} onOpenChange={setOpenEditDialog}>
        <DialogContent className="sm:max-w-[425px] fixed left-[50%] top-[50%] translate-x-[-50%] translate-y-[-50%] w-[calc(100%-32px)] max-h-[85vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Редактирование категории</DialogTitle>
            <DialogDescription>
              Измените название и описание категории услуг.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <div className="space-y-2">
              <Label htmlFor="editCategoryName">Название категории</Label>
              <Input
                id="editCategoryName"
                placeholder="Название категории"
                value={categoryName}
                onChange={(e) => setCategoryName(e.target.value)}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="editCategoryDescription">Описание категории</Label>
              <Input
                id="editCategoryDescription"
                placeholder="Описание категории"
                value={categoryDescription}
                onChange={(e) => setCategoryDescription(e.target.value)}
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setOpenEditDialog(false)}>
              Отмена
            </Button>
            <Button onClick={handleEditCategory} disabled={saveLoading}>
              {saveLoading ? "Сохранение..." : "Сохранить"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      
      {/* Add Category Dialog - apply the same styling to the Add dialog */}
      <Dialog open={openAddDialog} onOpenChange={setOpenAddDialog}>
        <DialogContent className="sm:max-w-[425px] fixed left-[50%] top-[50%] translate-x-[-50%] translate-y-[-50%] w-[calc(100%-32px)] max-h-[85vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Новая категория</DialogTitle>
            <DialogDescription>
              Добавьте новую категорию для услуг.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <div className="space-y-2">
              <Label htmlFor="categoryName">Название категории</Label>
              <Input
                id="categoryName"
                placeholder="Например: Стрижки"
                value={categoryName}
                onChange={(e) => setCategoryName(e.target.value)}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="categoryDescription">Описание категории</Label>
              <Input
                id="categoryDescription"
                placeholder="Описание категории"
                value={categoryDescription}
                onChange={(e) => setCategoryDescription(e.target.value)}
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setOpenAddDialog(false)}>
              Отмена
            </Button>
            <Button onClick={handleAddCategory} disabled={saveLoading}>
              {saveLoading ? "Сохранение..." : "Сохранить"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
} 