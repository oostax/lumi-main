"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { z } from "zod";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { toast } from "sonner";
import { motion } from "framer-motion";
import { IconArrowLeft, IconCategory } from "@tabler/icons-react";
import { ChevronLeft } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Form, FormControl, FormDescription, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Input } from "@/components/ui/input";

// Схема валидации для категории услуг
const categorySchema = z.object({
  name: z.string().min(2, "Название должно содержать не менее 2 символов"),
  description: z.string().optional(),
  iconName: z.string().optional(),
});

type FormValues = z.infer<typeof categorySchema>;

// Интерфейс для категорию
interface ServiceCategory {
  id: string;
  name: string;
  description?: string | null;
  iconName?: string | null;
  _count?: {
    services: number;
  };
}

interface EditCategoryFormProps {
  category: ServiceCategory;
}

export function EditCategoryForm({ category }: EditCategoryFormProps) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  
  // Инициализация формы
  const form = useForm<FormValues>({
    resolver: zodResolver(categorySchema),
    defaultValues: {
      name: category.name,
      description: category.description || "",
      iconName: category.iconName || "",
    },
    mode: "onChange",
  });

  // Обработка отправки формы
  async function onSubmit(values: FormValues) {
    setLoading(true);

    try {
      const response = await fetch(`/api/service-categories/${category.id}`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(values),
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || 'Не удалось обновить категорию');
      }

      toast.success('Категория успешно обновлена');
      router.push('/admin/service-categories');
      router.refresh();
    } catch (error) {
      console.error('Ошибка при обновлении категории:', error);
      toast.error(error instanceof Error ? error.message : "Ошибка при обновлении категории");
    } finally {
      setLoading(false);
    }
  }

  // Animation variants
  const fadeIn = {
    hidden: { opacity: 0, y: -20 },
    visible: { 
      opacity: 1, 
      y: 0,
      transition: { duration: 0.5 }
    }
  };

  const formAnimation = {
    hidden: { opacity: 0 },
    visible: {
      opacity: 1,
      transition: {
        staggerChildren: 0.1
      }
    }
  };

  const formItemAnimation = {
    hidden: { opacity: 0, y: 20 },
    visible: { 
      opacity: 1, 
      y: 0,
      transition: { duration: 0.4 }
    }
  };

  const cardAnimation = {
    hidden: { opacity: 0, scale: 0.98 },
    visible: { 
      opacity: 1, 
      scale: 1,
      transition: { duration: 0.5 }
    }
  };

  return (
    <div className="space-y-6">
      <motion.div 
        variants={fadeIn}
        initial="hidden"
        animate="visible"
        className="flex flex-col sm:flex-row sm:justify-between sm:items-center gap-4"
      >
        <div>
          <div className="flex items-center gap-2 mb-2">
            <Link href="/admin/service-categories">
              <Button 
                variant="outline" 
                size="sm" 
                className="border bg-background shadow-xs hover:bg-accent hover:text-accent-foreground dark:bg-input/30 dark:border-input dark:hover:bg-input/50 h-8 rounded-md px-3 has-[>svg]:px-2.5 flex items-center gap-1"
              >
                <ChevronLeft className="h-4 w-4" />
                <span className="hidden sm:inline">Назад</span>
              </Button>
            </Link>
            <h2 className="text-2xl md:text-3xl font-bold tracking-tight">Редактирование категории</h2>
          </div>
          <p className="text-muted-foreground">
            Изменение данных категории услуг
          </p>
        </div>
      </motion.div>

      <motion.div
        variants={cardAnimation}
        initial="hidden"
        animate="visible"
      >
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <IconCategory className="h-5 w-5" />
              <span>Информация о категории</span>
            </CardTitle>
          </CardHeader>
          <CardContent>
            <Form {...form}>
              <motion.form 
                onSubmit={form.handleSubmit(onSubmit)} 
                className="space-y-6"
                variants={formAnimation}
                initial="hidden"
                animate="visible"
              >
                <motion.div variants={formItemAnimation}>
                  <FormField
                    control={form.control}
                    name="name"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Название категории</FormLabel>
                        <FormControl>
                          <Input placeholder="Введите название категории" {...field} />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </motion.div>

                <motion.div variants={formItemAnimation}>
                  <FormField
                    control={form.control}
                    name="description"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Описание категории</FormLabel>
                        <FormControl>
                          <Input placeholder="Введите описание категории" {...field} />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </motion.div>

                <motion.div variants={formItemAnimation}>
                  <FormField
                    control={form.control}
                    name="iconName"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Иконка категории</FormLabel>
                        <FormControl>
                         
                        </FormControl>
                        <FormDescription>
                          Выберите иконку, которая будет отображаться рядом с категорией
                        </FormDescription>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </motion.div>

                <motion.div 
                  variants={formItemAnimation}
                  className="flex justify-end gap-2"
                >
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => router.push('/admin/service-categories')}
                  >
                    Отмена
                  </Button>
                  <Button
                    type="submit"
                    disabled={loading || !form.formState.isDirty}
                  >
                    {loading ? "Сохранение..." : "Сохранить"}
                  </Button>
                </motion.div>
              </motion.form>
            </Form>
          </CardContent>
        </Card>
      </motion.div>
    </div>
  );
} 