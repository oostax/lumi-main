"use client";

import { useState, useEffect, useMemo, memo, useCallback, useRef } from "react";
import { format, parse, addDays, set, isAfter, isBefore, addMinutes, isToday, startOfDay, isSameDay, getMonth, getYear } from "date-fns";
import { ru } from "date-fns/locale";
import { Clock, Calendar as CalendarIcon, ArrowRight, Check, Loader2, ChevronLeft, ChevronRight, AlertCircle } from "lucide-react";
import { toast } from "sonner";
import { motion, AnimatePresence } from "framer-motion";

import { Calendar } from "@/components/ui/calendar";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { cn, preserveTimezone } from "@/lib/utils";
import { ScrollArea } from "@/components/ui/scroll-area";
import { isTelegramWebApp } from "@/lib/telegram";

// Custom throttle function specifically typed for our use case
function typedThrottle<T extends string>(
  fn: (arg: T) => void, 
  limit: number
): (arg: T) => void {
  let lastCall = 0;
  let timeoutId: ReturnType<typeof setTimeout> | undefined;
  
  return function(arg: T) {
    const now = Date.now();
    
    if (now - lastCall < limit) {
      if (timeoutId) clearTimeout(timeoutId);
      timeoutId = setTimeout(() => {
        lastCall = now;
        fn(arg);
        timeoutId = undefined;
      }, limit - (now - lastCall));
    } else {
      lastCall = now;
      fn(arg);
    }
  };
}

interface BookingCalendarProps {
  serviceId: string;
  employeeId: string | null;
  serviceDuration: number;
  onSelectDateTime: (dateTime: Date | null) => void;
  salonId?: string; // Add salon ID parameter
}

// Оборачиваем компонент в memo для предотвращения лишних перерисовок
export const BookingCalendar = memo(function BookingCalendarBase({
  serviceId,
  employeeId,
  serviceDuration,
  onSelectDateTime,
  salonId = "",
}: BookingCalendarProps) {
  const [selectedDate, setSelectedDate] = useState<Date | undefined>(
    addDays(startOfDay(new Date()), 1)
  );
  const [selectedTime, setSelectedTime] = useState<string | undefined>();
  const [availableTimeSlots, setAvailableTimeSlots] = useState<string[]>([]);
  const [loadingSlots, setLoadingSlots] = useState(false);
  const [loadingTimeCheck, setLoadingTimeCheck] = useState(false);
  const [tempDateTime, setTempDateTime] = useState<Date | null>(null);
  const [timeOfDayFilter, setTimeOfDayFilter] = useState<string>("all");
  const [isTelegramApp, setIsTelegramApp] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [lastCheckedTime, setLastCheckedTime] = useState<string | null>(null);
  const [hasExceptionalDate, setHasExceptionalDate] = useState<boolean>(false);
  const [isDayOff, setIsDayOff] = useState<boolean>(false);
  const [employeeDaysOff, setEmployeeDaysOff] = useState<string[]>([]);
  const [currentViewMonth, setCurrentViewMonth] = useState<Date>(new Date());
  
  // Filter time slots by time of day
  const filteredTimeSlots = availableTimeSlots.filter(time => {
    const hour = parseInt(time.split(":")[0]);
    
    if (timeOfDayFilter === "morning") return hour >= 9 && hour < 12;
    if (timeOfDayFilter === "afternoon") return hour >= 12 && hour < 17;
    if (timeOfDayFilter === "evening") return hour >= 17 && hour <= 20;
    return true; // "all"
  });

  // Store last date fetched to prevent redundant fetches
  const [lastFetchedDate, setLastFetchedDate] = useState<string | null>(null);
  const [lastFetchedEmployee, setLastFetchedEmployee] = useState<string | null>(null);
  const [lastFetchedService, setLastFetchedService] = useState<string | null>(null);
  const [lastFetchedSalon, setLastFetchedSalon] = useState<string | null>(null);

  // Create a throttled version of the time selection handler
  const handleTimeSelectionThrottled = useRef<(time: string) => void>(null!);
  
  // Initialize the throttled handler only once
  useEffect(() => {
    // Define the actual handler function
    const selectTimeHandler = (time: string): void => {
      if (!selectedDate || !time || !employeeId || !serviceId) {
        onSelectDateTime(null);
        return;
      }
  
      // Don't re-check if we just checked this time slot
      if (time === lastCheckedTime && selectedTime === time) {
        // Create the full datetime
        const [hours, minutes] = time.split(':').map(Number);
        const dateTime = new Date(selectedDate);
        
        // Fix timezone issue: Ensure the time is set correctly regardless of timezone
        dateTime.setHours(hours, minutes, 0, 0);
        
        // Use the preserveTimezone utility to fix timezone issues
        // This ensures the time displayed to the user (e.g. 9:00 AM) is what gets stored
        onSelectDateTime(preserveTimezone(dateTime));
        return;
      }
  
      setLoadingTimeCheck(true);
      setLastCheckedTime(time);
  
      // Use an immediately invoked async function to handle the async operations
      (async () => {
        try {
          const isTg = isTelegramWebApp();
          // Include salonId in the request if available
          const response = await fetch(
            `/api/employees/${employeeId}/check-availability?` +
            `date=${format(selectedDate, "yyyy-MM-dd")}&` +
            `time=${time}&` +
            `serviceId=${serviceId}` +
            `${salonId ? `&salonId=${salonId}` : ''}` +
            `${isTg ? '&_t=' + Date.now() : ''}`
          );
    
          const data = await response.json();
    
          if (!data.available) {
            setError(data.reason === 'overlap_existing_appointment' 
              ? 'This time slot is already booked'
              : data.reason === 'past_time'
              ? 'Cannot book appointments in the past'
              : data.reason === 'outside_working_hours'
              ? 'This time is outside employee working hours' 
              : data.reason === 'during_break'
              ? 'Employee is on break during this time'
              : 'This time slot is not available'
            );
            onSelectDateTime(null);
            return;
          }
    
          // If available, update selected time and datetime
          setSelectedTime(time);
          setError(null);
    
          // Create the full datetime
          const [hours, minutes] = time.split(':').map(Number);
          const dateTime = new Date(selectedDate);
          
          // Fix timezone issue: Ensure the time is set correctly regardless of timezone
          dateTime.setHours(hours, minutes, 0, 0);
          
          // Use the preserveTimezone utility to fix timezone issues
          onSelectDateTime(preserveTimezone(dateTime));
        } catch (error) {
          setError('Failed to check time slot availability');
          onSelectDateTime(null);
        } finally {
          setLoadingTimeCheck(false);
        }
      })();
    };
    
    // Create a throttled version that only fires once per 800ms
    handleTimeSelectionThrottled.current = typedThrottle(selectTimeHandler, 800);
  }, [employeeId, lastCheckedTime, onSelectDateTime, selectedDate, selectedTime, serviceId, salonId]);
  
  // Handler function that uses the throttled version
  const handleSelectTime = useCallback((time: string) => {
    if (handleTimeSelectionThrottled.current) {
      handleTimeSelectionThrottled.current(time);
    }
  }, []);

  // Check if in Telegram environment
  useEffect(() => {
    const isTg = typeof window !== 'undefined' && isTelegramWebApp();
    setIsTelegramApp(isTg);
    
    if (isTg && selectedDate && employeeId && serviceId) {
      const dateStr = format(selectedDate, "yyyy-MM-dd");
      
      // Only fetch if parameters have changed - also include salonId in the check
      if (dateStr !== lastFetchedDate || 
          employeeId !== lastFetchedEmployee || 
          serviceId !== lastFetchedService ||
          salonId !== lastFetchedSalon) {
        setAvailableTimeSlots([]);
        setSelectedTime(undefined);
        fetchAvailableSlots(selectedDate);
      }
    }
  }, [selectedDate, employeeId, serviceId, salonId, lastFetchedDate, lastFetchedEmployee, lastFetchedService, lastFetchedSalon]);

  // Загрузка доступных временных слотов при изменении даты или сотрудника
  useEffect(() => {
    if (selectedDate && employeeId && serviceId) {
      const dateStr = format(selectedDate, "yyyy-MM-dd");
      
      // Check if we already fetched this combination - include salonId in the check
      if (dateStr === lastFetchedDate && 
          employeeId === lastFetchedEmployee && 
          serviceId === lastFetchedService &&
          salonId === lastFetchedSalon) {
        return;
      }
      
      // Reset time selection when date changes
      setSelectedTime(undefined);
      setTempDateTime(null);
      // Notify parent component that selection has been reset
      onSelectDateTime(null);
      
      // For Telegram mini app, force refresh whenever params change
      if (isTelegramApp) {
        setAvailableTimeSlots([]);
        setLoadingSlots(true);
      }
      
      fetchAvailableSlots(selectedDate);
    } else {
      setAvailableTimeSlots([]);
      setSelectedTime(undefined);
      setTempDateTime(null);
      // Notify parent component that selection has been reset
      onSelectDateTime(null);
    }
  }, [selectedDate, employeeId, serviceId, salonId, isTelegramApp, lastFetchedDate, lastFetchedEmployee, lastFetchedService, lastFetchedSalon]);

  // Используем useCallback вместо useMemo для создания стабильной ссылки на функцию
  const fetchAvailableSlots = useCallback(async (date: Date) => {
    if (!date || !employeeId || !serviceId) {
      if (isTelegramApp) {
        toast.error("Не выбрана услуга или мастер");
      }
      setLoadingSlots(false);
      setAvailableTimeSlots([]);
      return;
    }
    
    const dateStr = format(date, "yyyy-MM-dd");
    
    // If we already fetched this exact combination, return early
    if (dateStr === lastFetchedDate && 
        employeeId === lastFetchedEmployee && 
        serviceId === lastFetchedService && 
        salonId === lastFetchedSalon && 
        availableTimeSlots.length > 0) {
      setLoadingSlots(false);
      return;
    }
    
    setAvailableTimeSlots([]);
    setLoadingSlots(true);
    setHasExceptionalDate(false);
    setIsDayOff(false);
    
    try {
      const timestamp = Date.now();
      const telegramParams = isTelegramApp ? `&telegram=true` : '';
      
      // Include salonId in API request if available
      const apiUrl = `/api/appointments/availability?date=${dateStr}&employeeId=${employeeId}&serviceId=${serviceId}&duration=${serviceDuration}${salonId ? `&salonId=${salonId}` : ''}&_t=${timestamp}${telegramParams}`;
      
      const response = await fetch(apiUrl, { 
        cache: 'no-store',
        headers: {
          'Cache-Control': 'no-store, no-cache, must-revalidate',
          'X-Telegram-App': isTelegramApp ? 'true' : 'false'
        }
      });

      if (!response.ok) {
        const errorText = await response.text();
        if (isTelegramApp && response.status === 400 && errorText.includes("Service ID is required")) {
          setAvailableTimeSlots([]);
          setLoadingSlots(false);
          return;
        }
        throw new Error(`Error ${response.status}: ${errorText}`);
      }

      const slotsData = await response.json();
      
      // Update last fetched parameters to prevent redundant fetches
      setLastFetchedDate(dateStr);
      setLastFetchedEmployee(employeeId);
      setLastFetchedService(serviceId);
      setLastFetchedSalon(salonId);
      
      // Check if this is an exceptional date for the employee
      if (slotsData.schedule && slotsData.schedule.isException) {
        setHasExceptionalDate(true);
        
        // Check if employee is not working on this day
        if (slotsData.workingHours && slotsData.workingHours.enabled === false) {
          setIsDayOff(true);
        }
      }
      
      if (slotsData && slotsData.availableSlots) {
        const now = new Date();
        const isToday = isSameDay(date, now);
        
        const availableTimes = slotsData.availableSlots
          .filter((slot: { time: string; available: boolean }) => {
            if (isToday) {
              const [hours, minutes] = slot.time.split(':').map(Number);
              const slotDate = new Date();
              slotDate.setHours(hours, minutes, 0, 0);
              return slotDate.getTime() >= now.getTime() + 30 * 60 * 1000;
            }
            return true;
          })
          .map((slot: { time: string; available: boolean }) => slot.time);
        
        const sortedTimes = [...availableTimes].sort((a, b) => {
          const [aHour, aMin] = a.split(':').map(Number);
          const [bHour, bMin] = b.split(':').map(Number);
          if (aHour !== bHour) return aHour - bHour;
          return aMin - bMin;
        });
        
        setAvailableTimeSlots(sortedTimes);
        
        if (selectedTime && !availableTimes.includes(selectedTime)) {
          setSelectedTime(undefined);
          setTempDateTime(null);
        }
      }

      // Fetch days off for the current month if we don't have them yet
      if (selectedDate && employeeId && (!employeeDaysOff.length || getMonth(date) !== getMonth(new Date(employeeDaysOff[0])) || getYear(date) !== getYear(new Date(employeeDaysOff[0])))) {
        fetchEmployeeDaysOffForMonth(date);
      }
    } catch (error) {
      toast.error("Не удалось загрузить доступное время");
      setAvailableTimeSlots([]);
      setSelectedTime(undefined);
      setTempDateTime(null);
    } finally {
      setLoadingSlots(false);
    }
  }, [employeeId, serviceId, serviceDuration, salonId, isTelegramApp, lastFetchedDate, lastFetchedEmployee, lastFetchedService, lastFetchedSalon, availableTimeSlots.length, selectedTime, employeeDaysOff, selectedDate]);

  // Обновленная функция для загрузки дней отсутствия мастера
  const fetchEmployeeDaysOffForMonth = useCallback(async (date: Date) => {
    if (!employeeId) return;
    
    try {
      const year = date.getFullYear();
      const month = date.getMonth() + 1; // JavaScript months are 0-indexed
      
      const response = await fetch(
        `/api/employees/${employeeId}/days-off?year=${year}&month=${month}${salonId ? `&salonId=${salonId}` : ''}&_t=${Date.now()}`, 
        { 
          cache: 'no-store',
          headers: {
            'Cache-Control': 'no-store, no-cache, must-revalidate'
          }
        }
      );
      
      if (!response.ok) {
        throw new Error(`Error ${response.status}`);
      }
      
      const data = await response.json();
      if (data.daysOff && Array.isArray(data.daysOff)) {
        setEmployeeDaysOff(data.daysOff);
      } else {
        // Reset to empty array if no valid data
        setEmployeeDaysOff([]);
      }
    } catch (error) {
      console.error("Failed to fetch employee days off:", error);
      // Reset days off array on error
      setEmployeeDaysOff([]);
    }
  }, [employeeId, salonId]);

  // Этот эффект будет вызываться при изменении просматриваемого месяца
  useEffect(() => {
    if (employeeId && currentViewMonth) {
      fetchEmployeeDaysOffForMonth(currentViewMonth);
    }
  }, [employeeId, currentViewMonth, fetchEmployeeDaysOffForMonth]);
  
  // Set up a single initial fetch for Telegram mini app
  useEffect(() => {
    if (isTelegramApp && selectedDate && employeeId && serviceId) {
      fetchAvailableSlots(selectedDate);
    }
  }, [isTelegramApp, selectedDate, employeeId, serviceId, fetchAvailableSlots]);
  
  // Обработчик изменения месяца в календаре
  const handleMonthChange = useCallback((newMonth: Date) => {
    setCurrentViewMonth(newMonth);
  }, []);

  // Функция для определения, является ли дата недоступной
  const isDateDisabled = (date: Date) => {
    // Get start of today without any time component
    const today = startOfDay(new Date());
    
    // Explicitly convert the date parameter to start of day for proper comparison
    const dateToCheck = startOfDay(new Date(date));
    
    // Check if date is in the past (strictly before today)
    const isPast = isBefore(dateToCheck, today);
    
    // Check if date is too far in the future
    const isFarFuture = isAfter(dateToCheck, addDays(today, 30));
    
    // Check if day is employee's day off
    const dateStr = format(dateToCheck, "yyyy-MM-dd");
    
    // 1. Проверяем, есть ли день в списке дней отсутствия
    const isDayOffFromApi = employeeDaysOff.includes(dateStr);
    
    // 2. Проверяем, является ли день выходным (суббота или воскресенье)
    // Получаем день недели (0 = воскресенье, 1 = понедельник)
    const dayOfWeek = dateToCheck.getDay();
    // Проверка выходных (суббота = 6, воскресенье = 0)
    const isWeekend = dayOfWeek === 0 || dayOfWeek === 6;
    
    // Если день явно отмечен как выходной в API или это выходной день недели
    const isDayOff = isDayOffFromApi || isWeekend;
    
    return isPast || isFarFuture || isDayOff;
  };
  
  // Дополнительная функция для проверки, является ли день выходным для отображения модификатора
  const isDayOffForDisplay = useCallback((date: Date) => {
    const dateStr = format(date, "yyyy-MM-dd");
    
    // 1. Проверяем наличие в API
    const isDayOffFromApi = employeeDaysOff.includes(dateStr);
    
    // 2. Проверяем, является ли день выходным (суббота или воскресенье)
    const dayOfWeek = date.getDay();
    const isWeekend = dayOfWeek === 0 || dayOfWeek === 6;
    
    return isDayOffFromApi || isWeekend;
  }, [employeeDaysOff]);
  
  // Функция для форматирования временного слота и добавления класса для утро/день/вечер
  const getTimeSlotInfo = (time: string) => {
    const hour = parseInt(time.split(":")[0]);
    let timeClass = "bg-background border-muted hover:bg-muted/50";
    let badge = "";
    
    if (hour >= 9 && hour < 12) {
      timeClass = "bg-blue-50/80 hover:bg-blue-100/90 dark:bg-blue-900/30 dark:hover:bg-blue-900/40 border-blue-200 dark:border-blue-700 text-blue-700 dark:text-blue-200";
      badge = "Утро";
    } else if (hour >= 12 && hour < 17) {
      timeClass = "bg-amber-50/80 hover:bg-amber-100/90 dark:bg-amber-900/30 dark:hover:bg-amber-900/40 border-amber-200 dark:border-amber-700 text-amber-700 dark:text-amber-200";
      badge = "День";
    } else if (hour >= 17) {
      timeClass = "bg-purple-50/80 hover:bg-purple-100/90 dark:bg-purple-900/30 dark:hover:bg-purple-900/40 border-purple-200 dark:border-purple-700 text-purple-700 dark:text-purple-200";
      badge = "Вечер";
    }
    
    return { timeClass, badge };
  };
  
  // Animation variants
  const containerVariants = {
    hidden: { opacity: 0 },
    visible: {
      opacity: 1,
      transition: {
        staggerChildren: 0.05
      }
    }
  };
  
  const timeSlotVariants = {
    hidden: { opacity: 0, y: 10 },
    visible: {
      opacity: 1,
      y: 0,
      transition: { 
        type: "spring",
        stiffness: 100
      }
    }
  };

  return (
    <div className="space-y-4 sm:space-y-6">
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* Календарь для выбора даты */}
        <div className="bg-muted/30 p-4 sm:p-5 rounded-xl border">
          <h3 className="text-base font-medium mb-4 flex items-center gap-2">
            <CalendarIcon className="h-4 w-4 text-primary" />
            Выберите дату
          </h3>
          
          <Calendar
            mode="single"
            selected={selectedDate}
            onSelect={(date) => {
              setSelectedDate(date);
              // Дополнительная проверка, чтобы предотвратить выбор выходного дня
              if (date) {
                const dateStr = format(date, "yyyy-MM-dd");
                const isDayOffFromApi = employeeDaysOff.includes(dateStr);
                
                // Проверка выходного дня недели
                const dayOfWeek = date.getDay();
                const isWeekend = dayOfWeek === 0 || dayOfWeek === 6;
                
                if (isDayOffFromApi || isWeekend) {
                  setIsDayOff(true);
                } else {
                  setIsDayOff(false);
                }
              } else {
                setIsDayOff(false);
              }
            }}
            disabled={isDateDisabled}
            modifiers={{
              dayOff: isDayOffForDisplay,
              pastDate: (date) => {
                const today = startOfDay(new Date());
                const dateToCheck = startOfDay(new Date(date));
                return isBefore(dateToCheck, today);
              }
            }}
            modifiersClassNames={{
              dayOff: "text-muted-foreground opacity-50 line-through cursor-not-allowed",
              pastDate: "text-muted-foreground opacity-50 line-through cursor-not-allowed",
              selected: "bg-primary text-primary-foreground hover:bg-primary hover:text-primary-foreground focus:bg-primary focus:text-primary-foreground rounded-md font-bold border-2 border-primary shadow-sm"
            }}
            locale={ru}
            className="rounded-md border shadow-sm p-3"
            onMonthChange={handleMonthChange}
            defaultMonth={currentViewMonth}
          />
          
          {isDayOff && (
            <div className="mt-2 flex items-center text-sm text-amber-600 gap-1">
              <AlertCircle className="h-4 w-4" />
              <span>Выходной день в расписании мастера</span>
            </div>
          )}
          
          {hasExceptionalDate && !isDayOff && (
            <div className="mt-2 flex items-center text-sm text-amber-600 gap-1">
              <AlertCircle className="h-4 w-4" />
              <span>Особый день в расписании мастера</span>
            </div>
          )}
        </div>
        
        {/* Временные слоты */}
        <div className="bg-muted/30 p-4 sm:p-5 rounded-xl border">
          <div className="flex flex-col h-full">
            <h3 className="text-base font-medium mb-4 flex items-center gap-2">
              <Clock className="h-4 w-4 text-primary" />
              Выберите время
            </h3>
            
            {/* Фильтры по времени суток */}
            <div className="flex space-x-2 mb-4">
              <Button
                variant={timeOfDayFilter === "all" ? "default" : "outline"}
                size="sm"
                onClick={() => setTimeOfDayFilter("all")}
                className="flex-1 text-xs sm:text-sm"
              >
                Все
              </Button>
              <Button
                variant={timeOfDayFilter === "morning" ? "default" : "outline"}
                size="sm"
                onClick={() => setTimeOfDayFilter("morning")}
                className="flex-1 text-xs sm:text-sm"
              >
                Утро
              </Button>
              <Button
                variant={timeOfDayFilter === "afternoon" ? "default" : "outline"}
                size="sm"
                onClick={() => setTimeOfDayFilter("afternoon")}
                className="flex-1 text-xs sm:text-sm"
              >
                День
              </Button>
              <Button
                variant={timeOfDayFilter === "evening" ? "default" : "outline"}
                size="sm"
                onClick={() => setTimeOfDayFilter("evening")}
                className="flex-1 text-xs sm:text-sm"
              >
                Вечер
              </Button>
            </div>
            
            {!employeeId ? (
              <div className="flex flex-col items-center justify-center flex-1 text-center p-4 border border-dashed rounded-md bg-muted/50">
                <Clock className="h-10 w-10 text-muted-foreground mb-3 opacity-50" />
                <p className="text-muted-foreground">Сначала выберите мастера</p>
              </div>
            ) : !selectedDate ? (
              <div className="flex flex-col items-center justify-center flex-1 text-center p-4 border border-dashed rounded-md bg-muted/50">
                <CalendarIcon className="h-10 w-10 text-muted-foreground mb-3 opacity-50" />
                <p className="text-muted-foreground">Сначала выберите дату</p>
              </div>
            ) : loadingSlots ? (
              <div className="flex flex-col items-center justify-center flex-1 text-center p-4">
                <div className="animate-spin rounded-full h-8 w-8 border-2 border-primary border-t-transparent mb-3"></div>
                <p className="text-muted-foreground">Загрузка доступного времени...</p>
              </div>
            ) : isDayOff ? (
              <div className="flex flex-col items-center justify-center flex-1 text-center p-4 border border-dashed rounded-md bg-muted/50">
                <Calendar className="h-10 w-10 text-muted-foreground mb-3 opacity-0" />
                <p className="text-muted-foreground">Выбранный день - выходной для мастера</p>
                <div className="text-xs text-muted-foreground mt-1">Пожалуйста, выберите другую дату</div>
              </div>
            ) : availableTimeSlots.length === 0 ? (
              <div className="flex flex-col items-center justify-center flex-1 text-center p-4 border border-dashed rounded-md bg-muted/50">
                <Clock className="h-10 w-10 text-muted-foreground mb-3 opacity-50" />
                <p className="text-muted-foreground">Нет доступного времени на эту дату</p>
                <div className="text-xs text-muted-foreground mt-1">Пожалуйста, выберите другую дату</div>
              </div>
            ) : (
              <div className="mobile-scroll-area">
                <div className="grid grid-cols-3 gap-2">
                  {filteredTimeSlots.length > 0 ? (
                    // Показываем только доступные времена, которые возвращает API
                    // API уже фильтрует все недоступные/занятые слоты
                    filteredTimeSlots.map((time) => (
                      <Button
                        key={time}
                        variant={selectedTime === time ? "default" : "outline"}
                        size="sm"
                        onClick={() => handleSelectTime(time)}
                        className={`w-full transition-all ${
                          selectedTime === time 
                            ? "bg-primary text-primary-foreground" 
                            : "hover:border-primary/50"
                        }`}
                        disabled={loadingTimeCheck && lastCheckedTime === time}
                      >
                        {time}
                        {loadingTimeCheck && lastCheckedTime === time ? (
                          <div className="ml-1 h-3 w-3 animate-spin rounded-full border-2 border-white border-t-transparent"></div>
                        ) : selectedTime === time && (
                          <Check className="ml-1 h-3 w-3" />
                        )}
                      </Button>
                    ))
                  ) : (
                    <div className="col-span-3 text-center p-4">
                      <p className="text-muted-foreground">Нет доступного времени в выбранный период</p>
                    </div>
                  )}
                </div>
              </div>
            )}
            
            {error && (
              <div className="mt-3 text-red-500 text-sm">
                {error}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}); 