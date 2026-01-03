"use client";

import { useState } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { StarIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Form,
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Textarea } from "@/components/ui/textarea";
import { useToast } from "@/components/ui/use-toast";

// Схема валидации отзыва
const reviewSchema = z.object({
  content: z.string().min(10, {
    message: "Отзыв должен содержать не менее 10 символов",
  }).max(500, {
    message: "Отзыв не должен превышать 500 символов",
  }),
  rating: z.number().min(1, {
    message: "Пожалуйста, поставьте оценку от 1 до 5",
  }).max(5),
});

type ReviewFormValues = z.infer<typeof reviewSchema>;

interface ReviewFormProps {
  employeeId: string;
  appointmentId?: string;
  onSuccess?: () => void;
}

export function ReviewForm({ employeeId, appointmentId, onSuccess }: ReviewFormProps) {
  const { toast } = useToast();
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [hoverRating, setHoverRating] = useState(0);
  
  // Настройка формы с react-hook-form и zod
  const form = useForm<ReviewFormValues>({
    resolver: zodResolver(reviewSchema),
    defaultValues: {
      content: "",
      rating: 0,
    },
  });
  
  // Обработчик отправки формы
  async function onSubmit(values: ReviewFormValues) {
    if (values.rating === 0) {
      toast({
        title: "Необходима оценка",
        description: "Пожалуйста, поставьте оценку от 1 до 5 звезд",
        variant: "destructive",
      });
      return;
    }
    
    setIsSubmitting(true);
    
    try {
      const reviewData = {
        ...values,
        appointmentId: appointmentId,
      };
      
      const response = await fetch(`/api/employees/${employeeId}/reviews`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(reviewData),
      });
      
      if (response.ok) {
        toast({
          title: "Отзыв отправлен на модерацию",
          description: "Спасибо за ваш отзыв! Он будет опубликован после проверки администратором.",
        });
        
        form.reset();
        
        if (onSuccess) {
          onSuccess();
        }
      } else {
        const error = await response.json();
        toast({
          title: "Ошибка при отправке",
          description: error.message || "Не удалось отправить отзыв. Пожалуйста, попробуйте позже.",
          variant: "destructive",
        });
      }
    } catch (error) {
      toast({
        title: "Ошибка",
        description: "Произошла ошибка при отправке отзыва. Проверьте подключение к интернету.",
        variant: "destructive",
      });
    } finally {
      setIsSubmitting(false);
    }
  }
  
  // Обработчики для рейтинга звездами
  const handleStarClick = (rating: number) => {
    form.setValue("rating", rating);
    form.trigger("rating");
  };
  
  const handleStarHover = (rating: number) => {
    setHoverRating(rating);
  };
  
  const handleStarLeave = () => {
    setHoverRating(0);
  };
  
  return (
    <div className="p-6 rounded-lg border border-border/30 bg-background/90 backdrop-blur-sm shadow-sm">
      <h3 className="text-xl font-semibold mb-4 text-foreground">Оставить отзыв</h3>
      
      <Form {...form}>
        <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
          {/* Рейтинг звездами */}
          <div className="space-y-2">
            <FormLabel>Ваша оценка</FormLabel>
            <div 
              className="flex gap-1" 
              onMouseLeave={handleStarLeave}
            >
              {[1, 2, 3, 4, 5].map((star) => (
                <div
                  key={star}
                  onClick={() => handleStarClick(star)}
                  onMouseEnter={() => handleStarHover(star)}
                  className="cursor-pointer p-1"
                >
                  <StarIcon
                    className={`h-7 w-7 ${
                      (hoverRating > 0 ? star <= hoverRating : star <= form.getValues("rating"))
                        ? "fill-amber-400 text-amber-400"
                        : "text-muted-foreground/30"
                    } transition-colors`}
                  />
                </div>
              ))}
            </div>
            {form.formState.errors.rating && (
              <p className="text-sm font-medium text-destructive">
                {form.formState.errors.rating.message}
              </p>
            )}
          </div>
          
          {/* Содержание отзыва */}
          <FormField
            control={form.control}
            name="content"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Ваш отзыв</FormLabel>
                <FormControl>
                  <Textarea
                    placeholder="Поделитесь вашими впечатлениями о работе мастера..."
                    className="min-h-[120px] resize-none bg-background border-border/30 focus-visible:ring-amber-400/30"
                    {...field}
                  />
                </FormControl>
                <FormDescription>
                  {field.value.length}/500 символов
                </FormDescription>
                <FormMessage />
              </FormItem>
            )}
          />
          
          <Button
            type="submit"
            className="w-full rounded-full"
            disabled={isSubmitting}
            style={{ 
              background: "linear-gradient(to right, #f59e0b, #f97316)",
              borderColor: "transparent"
            }}
          >
            {isSubmitting ? "Отправка..." : "Отправить отзыв"}
          </Button>
        </form>
      </Form>
    </div>
  );
}