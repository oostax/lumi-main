"use client"

import * as React from "react"
import { format } from "date-fns"
import { Calendar as CalendarIcon } from "lucide-react"
import { DateRange } from "react-day-picker"
import { ru } from "date-fns/locale"
import { addDays } from "date-fns"
import { logger } from '@/lib/logger'

import { cn } from "@/lib/utils"
import { Button } from "@/components/ui/button"
import { Calendar } from "@/components/ui/calendar"
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover"

interface DatePickerWithRangeProps {
  date: DateRange | undefined
  setDate: (date: DateRange | undefined) => void
  className?: string
}

export function DatePickerWithRange({
  date,
  setDate,
  className,
}: DatePickerWithRangeProps) {
  const [isOpen, setIsOpen] = React.useState(false);
  const [localDateRange, setLocalDateRange] = React.useState<DateRange | undefined>(date);
  
  // Update local state when props change
  React.useEffect(() => {
    setLocalDateRange(date);
  }, [date]);
  
  // Handle applying the date range
  const applyDateRange = () => {
    if (localDateRange?.from) {
      // If only from date is selected, set to date to the same day for single day selection
      const finalRange = {
        from: localDateRange.from,
        to: localDateRange.to || localDateRange.from
      };
      setDate(finalRange);
      setIsOpen(false);
    }
  };
  
  // Handle calendar date selection
  const handleSelectRange = (range: DateRange | undefined) => {
    setLocalDateRange(range);
    
    logger.debug("Date selected:", range);
    
    if (range && range.from && range.to) {
      setDate(range);
      setIsOpen(false);
    }
  };
  
  return (
    <div className={cn("grid gap-2", className)}>
      <Popover open={isOpen} onOpenChange={setIsOpen}>
        <PopoverTrigger asChild>
          <Button
            id="date"
            variant={"outline"}
            className={cn(
              "w-full justify-start text-left font-normal hover:bg-accent/80 transition-colors",
              !date && "text-muted-foreground",
              date?.from && date?.to && "border-primary/50 shadow-sm"
            )}
          >
            <CalendarIcon className="mr-2 h-4 w-4" />
            {date?.from ? (
              date.to && date.to.getTime() !== date.from.getTime() ? (
                <>
                  <span className="font-medium">{format(date.from, "dd.MM.yyyy", { locale: ru })}</span>
                  <span className="mx-1 text-muted-foreground">—</span>
                  <span className="font-medium">{format(date.to, "dd.MM.yyyy", { locale: ru })}</span>
                </>
              ) : (
                <span className="font-medium">{format(date.from, "dd.MM.yyyy", { locale: ru })}</span>
              )
            ) : (
              <span>Выберите период</span>
            )}
          </Button>
        </PopoverTrigger>
        <PopoverContent className="w-auto p-0 border rounded-lg shadow-md" align="start">
          <div className="p-3 border-b">
            <h3 className="text-center font-medium">Выберите период</h3>
            <p className="text-center text-sm text-muted-foreground mt-1">
              {localDateRange?.from && localDateRange?.to
                ? `Выбрано с ${format(localDateRange.from, "dd.MM.yyyy")} по ${format(localDateRange.to, "dd.MM.yyyy")}`
                : localDateRange?.from
                ? `Начальная дата: ${format(localDateRange.from, "dd.MM.yyyy")}, выберите конечную дату`
                : "Выберите начальную и конечную дату"}
            </p>
          </div>
          <Calendar
            initialFocus
            mode="range"
            defaultMonth={localDateRange?.from}
            selected={localDateRange}
            onSelect={handleSelectRange}
            numberOfMonths={2}
            locale={ru}
          />
          <div className="p-3 border-t flex justify-between">
            <Button variant="outline" size="sm" onClick={() => {
              // Set to current month
              const today = new Date();
              const firstDayOfMonth = new Date(today.getFullYear(), today.getMonth(), 1);
              const lastDayOfMonth = new Date(today.getFullYear(), today.getMonth() + 1, 0);
              
              const monthRange = {
                from: firstDayOfMonth,
                to: lastDayOfMonth
              };
              
              setLocalDateRange(monthRange);
              setDate(monthRange);
              setIsOpen(false);
            }}>
              Текущий месяц
            </Button>
            <div className="flex gap-2">
              <Button variant="outline" size="sm" onClick={() => {
                setIsOpen(false);
                setLocalDateRange(date);
              }}>
                Отмена
              </Button>
              <Button size="sm" onClick={applyDateRange} disabled={!localDateRange?.from}>
                Применить
              </Button>
            </div>
          </div>
        </PopoverContent>
      </Popover>
    </div>
  )
} 