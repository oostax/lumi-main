"use client";

import { useState, useEffect, useCallback } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { format, parse, addDays, set, isAfter, isBefore, addMinutes } from "date-fns";
import { ru } from "date-fns/locale";
import { Calendar } from "@/components/ui/calendar";
import { Clock } from "lucide-react";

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
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { cn } from "@/lib/utils";
import { ScrollArea } from "@/components/ui/scroll-area";

interface RescheduleAppointmentDialogProps {
  appointmentId: string;
  serviceName: string;
  employeeId: string;
  serviceId: string;
  currentDateTime: Date;
  serviceDuration: number;
  onReschedule?: (newDate: Date) => void;
}

// Доступные временные слоты (с 9:00 до 20:00 каждые 30 минут)
const timeSlots = [
  "09:00", "09:30", "10:00", "10:30", "11:00", "11:30", "12:00", "12:30",
  "13:00", "13:30", "14:00", "14:30", "15:00", "15:30", "16:00", "16:30",
  "17:00", "17:30", "18:00", "18:30", "19:00", "19:30", "20:00"
];

export function RescheduleAppointmentDialog({
  appointmentId,
  serviceName,
  employeeId,
  serviceId,
  currentDateTime,
  serviceDuration,
  onReschedule,
}: RescheduleAppointmentDialogProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [loadingSlots, setLoadingSlots] = useState(false);
  const [selectedDate, setSelectedDate] = useState<Date | undefined>(new Date());
  const [selectedTime, setSelectedTime] = useState<string | undefined>();
  const [availableTimeSlots, setAvailableTimeSlots] = useState<string[]>([]);
  const router = useRouter();

  // Загрузка доступных временных слотов при изменении даты
  useEffect(() => {
    if (selectedDate && isOpen) {
      fetchAvailableSlots(selectedDate);
    }
  }, [selectedDate, isOpen, employeeId]);

  const fetchAvailableSlots = useCallback(async (date: Date) => {
    if (!selectedDate || !appointmentId) return;
    
    setLoadingSlots(true);

    try {
      const formattedDate = format(date, 'yyyy-MM-dd');
      // Используем UTC формат текущего времени для корректного сравнения
      const currentUTCTime = `${currentDateTime.getUTCHours().toString().padStart(2, '0')}:${currentDateTime.getUTCMinutes().toString().padStart(2, '0')}`;
      
      const response = await fetch(
        `/api/employees/${employeeId}/available-slots?date=${formattedDate}&serviceId=${serviceId}&appointmentId=${appointmentId}`,
        {
          method: 'GET',
          headers: {
            'Content-Type': 'application/json',
          },
        }
      );

      if (!response.ok) {
        throw new Error('Failed to fetch available slots');
      }

      const data = await response.json();
      
      // Извлекаем доступные временные слоты из ответа
      let availableTimes = data.availableSlots
        ? data.availableSlots
            .filter((slot: { time: string; available: boolean }) => slot.available)
            .map((slot: { time: string; available: boolean }) => slot.time)
        : [];
      
      // Текущее время записи в UTC формате не должно быть доступно
      if (data.currentAppointmentTime) {
        // Если API вернул currentAppointmentTime, используем его для фильтрации
        availableTimes = availableTimes.filter((time: string) => time !== data.currentAppointmentTime);
      } 
      
      // Также исключаем наше известное текущее время в UTC
      availableTimes = availableTimes.filter((time: string) => time !== currentUTCTime);
      
      // Логируем для отладки
      console.log("Текущий слот UTC:", currentUTCTime);
      console.log("Доступные слоты после фильтрации:", availableTimes);
      
      setAvailableTimeSlots(availableTimes);
    } catch (error) {
      console.error('Error fetching available slots:', error);
      toast.error("Не удалось загрузить доступное время");
      setAvailableTimeSlots([]);
    } finally {
      setLoadingSlots(false);
    }
  }, [selectedDate, appointmentId, employeeId, serviceId, currentDateTime, toast]);

  const handleReschedule = async () => {
    if (!selectedDate || !selectedTime) {
      toast.error("Выберите дату и время");
      return;
    }

    // Извлекаем часы и минуты из выбранного времени
    const [hours, minutes] = selectedTime.split(':').map(Number);
    
    // Создаем новую дату с выбранным временем в UTC формате
    const newDateTime = new Date(selectedDate);
    newDateTime.setUTCHours(hours, minutes, 0, 0);
    
    // Форматируем дату в строку для отправки на сервер, используя UTC компоненты
    const dateString = `${newDateTime.getUTCFullYear()}-${String(newDateTime.getUTCMonth() + 1).padStart(2, '0')}-${String(newDateTime.getUTCDate()).padStart(2, '0')} ${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}:00`;
    
    console.log("Отправляемая дата:", dateString);

    setIsLoading(true);
    try {
      const response = await fetch(`/api/appointments/${appointmentId}`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          date: dateString,
          serviceId: serviceId,
          employeeId: employeeId
        }),
      });
      
      console.log("Статус ответа:", response.status);

      if (!response.ok) {
        const errorData = await response.json();
        console.error("Ошибка API:", errorData);
        throw new Error(errorData.error || "Не удалось изменить время записи");
      }

      toast.success("Время записи успешно изменено");
      setIsOpen(false);
      
      // Call the onReschedule callback if provided
      if (onReschedule) {
        onReschedule(newDateTime);
      }
      
      router.refresh();
    } catch (error) {
      console.error("Ошибка при изменении времени записи:", error);
      toast.error(error instanceof Error ? error.message : "Не удалось изменить время записи");
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <Dialog open={isOpen} onOpenChange={setIsOpen}>
      <DialogTrigger asChild>
        <Button
          variant="outline"
          size="sm"
          className="text-sm px-2 py-1 h-auto"
        >
          Перенести
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-[400px] sm:top-[50%] sm:translate-y-[-50%] top-[100px] translate-y-0">
        <DialogHeader>
          <DialogTitle>Перенос записи</DialogTitle>
          <DialogDescription>
            Выберите новую дату и время для услуги "{serviceName}"
          </DialogDescription>
        </DialogHeader>
        
        <div className="space-y-3 py-3">
          <div className="space-y-1">
            <h4 className="text-sm font-medium">Текущее время</h4>
            <p className="text-sm text-muted-foreground">
              {format(new Date(currentDateTime), "PPP 'в' ", { locale: ru })}
              {currentDateTime.getUTCHours().toString().padStart(2, '0')}:
              {currentDateTime.getUTCMinutes().toString().padStart(2, '0')}
            </p>
          </div>

          <div className="space-y-1">
            <h4 className="text-sm font-medium">Выберите новую дату</h4>
            <Calendar
              mode="single"
              selected={selectedDate}
              onSelect={setSelectedDate}
              disabled={(date) => date < new Date() || date > addDays(new Date(), 30)}
              className="rounded-md border mx-auto"
            />
          </div>

          <div className="space-y-1">
            <h4 className="text-sm font-medium">Выберите новое время</h4>
            
            {loadingSlots && (
              <div className="flex items-center justify-center py-2">
                <div className="h-5 w-5 animate-spin rounded-full border-2 border-primary border-t-transparent" />
                <span className="ml-2 text-sm text-muted-foreground">Загрузка доступного времени...</span>
              </div>
            )}
            
            {!loadingSlots && availableTimeSlots.length === 0 && (
              <p className="text-sm text-muted-foreground py-1">Нет доступного времени</p>
            )}
            
            {!loadingSlots && availableTimeSlots.length > 0 && (
              <div className="max-h-[150px] overflow-y-auto pr-1">
                <div className="grid grid-cols-3 gap-1.5 py-1">
                  {availableTimeSlots.map((time) => (
                    <Button
                      key={time}
                      variant={selectedTime === time ? "default" : "outline"}
                      className={cn(
                        "h-9 px-0",
                        selectedTime === time && "bg-primary text-primary-foreground"
                      )}
                      onClick={() => setSelectedTime(time)}
                    >
                      {time}
                    </Button>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>

        <DialogFooter className="gap-2">
          <Button variant="outline" onClick={() => setIsOpen(false)} disabled={isLoading}>
            Отмена
          </Button>
          <Button 
            onClick={handleReschedule} 
            disabled={isLoading || !selectedDate || !selectedTime}
          >
            {isLoading ? "Сохранение..." : "Сохранить"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
} 