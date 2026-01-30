"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";

interface CancelAppointmentDialogProps {
  appointmentId: string;
  serviceName: string;
  onCancel?: () => void;
}

export function CancelAppointmentDialog({
  appointmentId,
  serviceName,
  onCancel,
}: CancelAppointmentDialogProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const router = useRouter();

  const handleCancel = async () => {
    setIsLoading(true);
    try {
      const response = await fetch(`/api/appointments/${appointmentId}`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ status: "CANCELLED" }),
      });

      if (!response.ok) {
        throw new Error("Не удалось отменить запись");
      }

      toast.success("Запись успешно отменена");
      setIsOpen(false);
      
      // Call the onCancel callback if provided
      if (onCancel) {
        onCancel();
      }
      
      router.refresh();
    } catch (error) {
      console.error("Ошибка при отмене записи:", error);
      toast.error("Не удалось отменить запись");
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <Dialog open={isOpen} onOpenChange={setIsOpen}>
      <DialogTrigger asChild>
        <Button
          variant="ghost"
          className="text-sm text-destructive hover:text-destructive/90 hover:bg-destructive/10 px-2 py-1 h-auto"
        >
          Отменить
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-[425px]">
        <DialogHeader>
          <DialogTitle>Отменить запись</DialogTitle>
          <DialogDescription>
            Вы уверены, что хотите отменить запись на услугу &quot;{serviceName}&quot;?
          </DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <Button variant="outline" onClick={() => setIsOpen(false)} disabled={isLoading}>
            Назад
          </Button>
          <Button 
            variant="destructive" 
            onClick={handleCancel} 
            disabled={isLoading}
          >
            {isLoading ? "Отмена записи..." : "Да, отменить"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
} 