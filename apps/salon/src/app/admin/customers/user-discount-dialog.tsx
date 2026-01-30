"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { toast } from "sonner";
import { Percent } from "lucide-react";
import { Separator } from "@/components/ui/separator";

interface UserDiscountDialogProps {
  open: boolean;
  onClose: () => void;
  userId: string;
  userName: string;
  currentDiscount: number;
  onDiscountUpdated: () => void;
}

export function UserDiscountDialog({
  open,
  onClose,
  userId,
  userName,
  currentDiscount,
  onDiscountUpdated,
}: UserDiscountDialogProps) {
  const [newDiscount, setNewDiscount] = useState<number>(currentDiscount);
  const [isUpdating, setIsUpdating] = useState<boolean>(false);

  // Обработчик изменения значения скидки
  const handleDiscountChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const value = parseFloat(e.target.value);
    // Ограничиваем значение скидки от 0 до 100
    if (isNaN(value)) {
      setNewDiscount(0);
    } else {
      setNewDiscount(Math.min(Math.max(0, value), 100));
    }
  };

  // Обработчик сохранения новой скидки
  const handleSaveDiscount = async () => {
    setIsUpdating(true);
    try {
      const response = await fetch(`/api/users/${userId}/discount`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          discount: newDiscount,
        }),
      });

      if (!response.ok) {
        throw new Error("Не удалось обновить скидку");
      }

      toast.success(
        newDiscount > 0
          ? `Для пользователя ${userName} установлена скидка ${newDiscount}%`
          : `Скидка для пользователя ${userName} отменена`
      );
      
      // Вызываем обратный вызов для обновления данных на странице
      onDiscountUpdated();
      onClose();
    } catch (error) {
      console.error("Error updating discount:", error);
      toast.error("Ошибка при обновлении скидки");
    } finally {
      setIsUpdating(false);
    }
  };

  // Предустановленные значения скидок для быстрого выбора
  const presetDiscounts = [5, 10, 15, 20, 25, 30, 50];

  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Percent className="h-5 w-5 text-primary" />
            Персональная скидка
          </DialogTitle>
          <DialogDescription>
            Установите персональную скидку для пользователя {userName}
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 py-4">
          <div className="space-y-2">
            <label htmlFor="discount" className="text-sm font-medium leading-none">
              Размер скидки (%)
            </label>
            <Input
              id="discount"
              type="number"
              min="0"
              max="100"
              value={newDiscount}
              onChange={handleDiscountChange}
            />
          </div>

          <Separator />

          <div className="space-y-2">
            <label className="text-sm font-medium leading-none">
              Быстрый выбор
            </label>
            <div className="flex flex-wrap gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setNewDiscount(0)}
                className={`${newDiscount === 0 ? "bg-primary/10" : ""}`}
              >
                0%
              </Button>
              {presetDiscounts.map((discount) => (
                <Button
                  key={discount}
                  variant="outline"
                  size="sm"
                  onClick={() => setNewDiscount(discount)}
                  className={`${newDiscount === discount ? "bg-primary/10" : ""}`}
                >
                  {discount}%
                </Button>
              ))}
            </div>
          </div>
        </div>

        <DialogFooter>
          <Button
            variant="ghost"
            onClick={onClose}
            disabled={isUpdating}
          >
            Отмена
          </Button>
          <Button
            onClick={handleSaveDiscount}
            disabled={isUpdating || newDiscount === currentDiscount}
          >
            {isUpdating ? "Сохранение..." : "Сохранить"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
} 