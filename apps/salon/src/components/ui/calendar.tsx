"use client"

import * as React from "react"
import { ChevronLeft, ChevronRight } from "lucide-react"
import { DayPicker, DayClickEventHandler } from "react-day-picker"
import { ru } from "date-fns/locale"
import { format, isBefore, startOfDay } from "date-fns"

import { cn } from "@/lib/utils"
import { buttonVariants } from "@/components/ui/button"

export type CalendarProps = React.ComponentProps<typeof DayPicker> & {
  onDateLabel?: (date: Date | undefined) => React.ReactNode
}

function Calendar({
  className,
  classNames,
  showOutsideDays = true,
  onDateLabel,
  ...props
}: CalendarProps) {
  // Для совместимости с предыдущей логикой
  const defaultSelected = 'selected' in props && 'mode' in props && props.mode === 'single' 
    ? props.selected as Date | undefined
    : undefined;
  
  // Для отслеживания выбранной даты внутри компонента
  const [selectedDate, setSelectedDate] = React.useState<Date | undefined>(defaultSelected);
  
  // При изменении пропса selected обновляем внутреннее состояние
  React.useEffect(() => {
    if ('selected' in props && 'mode' in props && props.mode === 'single') {
      setSelectedDate(props.selected as Date | undefined);
    }
  }, [props]);
  
  return (
    <div className="flex flex-col items-center justify-center w-full">
      <DayPicker
        showOutsideDays={showOutsideDays}
        className={cn("p-3 flex flex-col items-center justify-center", className)}
        locale={ru}
        weekStartsOn={1}
        formatters={{
          formatWeekdayName: () => ''
        }}
        modifiersClassNames={{
          selected: "bg-primary text-primary-foreground font-bold hover:bg-primary hover:text-primary-foreground focus:bg-primary focus:text-primary-foreground rounded-md shadow-sm border-2 border-primary",
          disabled: "text-muted-foreground opacity-50 line-through cursor-not-allowed"
        }}
        classNames={{
          root: "w-full",
          months: "flex flex-col items-center justify-center",
          month: "space-y-2 w-full",
          caption: "flex justify-between items-center px-1 py-2 w-full",
          caption_label: "text-sm font-medium flex-1 text-center",
          nav: "flex w-full justify-between",
          nav_button: cn(
            buttonVariants({ variant: "outline" }),
            "h-7 w-7 bg-transparent p-0 opacity-100 hover:opacity-80 border border-input"
          ),
          nav_button_previous: "",
          nav_button_next: "",
          table: "w-full border-collapse space-y-1",
          head_row: "hidden",
          head_cell: "hidden",
          row: "flex w-full mt-2 justify-center",
          cell: "h-9 w-9 text-center text-sm p-0 relative [&:has([aria-selected].day-range-end)]:rounded-r-md [&:has([aria-selected].day-outside)]:bg-accent/50 [&:has([aria-selected])]:bg-accent first:[&:has([aria-selected])]:rounded-l-md last:[&:has([aria-selected])]:rounded-r-md focus-within:relative focus-within:z-20",
          day: cn(
            buttonVariants({ variant: "ghost" }),
            "h-9 w-9 p-0 font-normal aria-selected:opacity-100"
          ),
          day_range_end: "day-range-end",
          day_selected:
            "bg-primary text-primary-foreground hover:bg-primary hover:text-primary-foreground focus:bg-primary focus:text-primary-foreground font-bold rounded-md shadow-sm border-2 border-primary",
          day_today: "bg-accent text-accent-foreground font-semibold border border-primary/50",
          day_outside:
            "day-outside text-muted-foreground opacity-50 aria-selected:bg-accent/50 aria-selected:text-muted-foreground aria-selected:opacity-30",
          day_disabled: "text-muted-foreground opacity-50 line-through cursor-not-allowed",
          day_range_middle:
            "aria-selected:bg-accent/40 aria-selected:text-accent-foreground border-y border-accent",
          day_hidden: "invisible",
          ...classNames,
        }}
        {...props}
      />
      {onDateLabel && (
        <div className="mt-2 text-center text-sm text-muted-foreground min-h-[24px]">
          {onDateLabel(selectedDate)}
        </div>
      )}
    </div>
  )
}
Calendar.displayName = "Calendar"

export { Calendar } 