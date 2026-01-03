"use client";

import { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { ReviewForm } from "@/components/review-form";
import { StarIcon, CheckIcon } from "lucide-react";

interface LeaveReviewDialogProps {
  employeeId: string;
  employeeName: string;
  appointmentId: string;
  serviceName: string;
}

export function LeaveReviewDialog({
  employeeId,
  employeeName,
  appointmentId,
  serviceName,
}: LeaveReviewDialogProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [hasSubmittedReview, setHasSubmittedReview] = useState(false);
  const [isLoading, setIsLoading] = useState(true);

  // Создаем уникальный ключ для хранения данных в localStorage
  const storageKey = `review_submitted_${appointmentId}`;
  
  // Проверяем, оставил ли пользователь отзыв
  useEffect(() => {
    // Проверяем в localStorage
    const savedReviewStatus = localStorage.getItem(storageKey);
    
    if (savedReviewStatus === 'true') {
      setHasSubmittedReview(true);
      setIsLoading(false);
      return;
    }
    
    // Если в localStorage нет данных, устанавливаем отзыв как неотправленный
    setHasSubmittedReview(false);
        setIsLoading(false);
  }, [storageKey]);

  const handleSuccess = () => {
    setHasSubmittedReview(true);
    setIsOpen(false);
    
    // Сохраняем информацию о том, что отзыв был оставлен
    localStorage.setItem(storageKey, 'true');
  };

  if (isLoading) {
    return (
      <Button
        variant="outline"
        className="text-sm gap-1.5 px-2 py-1 h-auto opacity-70 cursor-wait"
        size="sm"
        disabled
      >
        <div className="h-3 w-3 rounded-full border-2 border-current border-r-transparent animate-spin mr-1"></div>
        Проверка...
      </Button>
    );
  }

  if (hasSubmittedReview) {
    return (
      <div className="flex items-center text-sm text-emerald-600 dark:text-emerald-500 gap-1.5 px-2 py-1">
        <CheckIcon className="h-3.5 w-3.5" />
        <span>Вы оставили отзыв</span>
      </div>
    );
  }

  return (
    <Dialog open={isOpen} onOpenChange={setIsOpen}>
      <DialogTrigger asChild>
        <Button
          variant="secondary"
          className="text-sm gap-1.5 px-2 py-1 h-auto"
          size="sm"
        >
          <StarIcon className="h-3.5 w-3.5" />
          Оставить отзыв
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-[550px] border-border/50 bg-background/95 backdrop-blur-sm shadow-md">
        <DialogHeader>
          <DialogTitle>Оставить отзыв о мастере</DialogTitle>
          <DialogDescription>
            Поделитесь своим опытом работы с мастером {employeeName} 
            по услуге &quot;{serviceName}&quot;
          </DialogDescription>
        </DialogHeader>
        
        <div className="py-2">
          <ReviewForm 
            employeeId={employeeId} 
            appointmentId={appointmentId}
            onSuccess={handleSuccess} 
          />
        </div>
      </DialogContent>
    </Dialog>
  );
} 