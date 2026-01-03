"use client"

import { useState } from "react";
import { format, parse } from "date-fns";
import { ru } from "date-fns/locale";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { ChevronDown, ChevronUp } from "lucide-react";

interface WorkingHours {
  enabled: boolean;
  start: string;
  end: string;
  breakStart?: string;
  breakEnd?: string;
  breaks?: BreakPeriod[];
  hasBreaks: boolean;
}

interface BreakPeriod {
  start: string;
  end: string;
}

interface SpecialDaysListProps {
  workingDays: Record<string, WorkingHours>;
}

export function SpecialDaysList({ workingDays }: SpecialDaysListProps) {
  const [expandedDays, setExpandedDays] = useState<Record<string, boolean>>({});

  const toggleDay = (dateKey: string) => {
    setExpandedDays((prev) => ({
      ...prev,
      [dateKey]: !prev[dateKey],
    }));
  };
  
  if (Object.keys(workingDays).length === 0) {
    return (
      <div className="text-center py-10 text-muted-foreground">
        Нет специальных дней в вашем расписании
      </div>
    );
  }
  
  return (
    <div className="space-y-4">
      {Object.keys(workingDays)
        .sort()
        .map((dateKey) => {
          const date = parse(dateKey, "yyyy-MM-dd", new Date());
          const dayName = format(date, "EEEE", { locale: ru });
          const formattedDate = format(date, "d MMMM yyyy", { locale: ru });
          const daySchedule = workingDays[dateKey];
          const isExpanded = expandedDays[dateKey] || false;
          
          return (
            <div key={dateKey} className="border rounded-lg p-4">
              <div 
                className="flex flex-wrap justify-between items-center cursor-pointer"
                onClick={() => toggleDay(dateKey)}
              >
                <div>
                  <h3 className="font-medium">
                    {formattedDate} ({dayName})
                  </h3>
                </div>
                <div className="flex items-center space-x-2">
                  <div className={`w-3 h-3 rounded-full ${daySchedule.enabled ? 'bg-green-500' : 'bg-red-500'}`}></div>
                  <span>
                    {daySchedule.enabled ? 'Рабочий день' : 'Выходной день'}
                  </span>
                  {isExpanded ? (
                    <ChevronUp className="h-4 w-4 ml-2" />
                  ) : (
                    <ChevronDown className="h-4 w-4 ml-2" />
                  )}
                </div>
              </div>
              
              {isExpanded && daySchedule.enabled && (
                <div className="mt-4 space-y-4">
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <div>
                      <Label>Начало работы</Label>
                      <div className="mt-1">
                        <Input
                          type="time"
                          value={daySchedule.start}
                          disabled
                        />
                      </div>
                    </div>
                    <div>
                      <Label>Конец работы</Label>
                      <div className="mt-1">
                        <Input
                          type="time"
                          value={daySchedule.end}
                          disabled
                        />
                      </div>
                    </div>
                  </div>
                  
                  {daySchedule.hasBreaks && daySchedule.breakStart && daySchedule.breakEnd && (
                    <div>
                      <Label>Обеденный перерыв</Label>
                      <div className="mt-2 grid grid-cols-1 gap-4 sm:grid-cols-2">
                        <Input
                          type="time"
                          value={daySchedule.breakStart}
                          disabled
                        />
                        <Input
                          type="time"
                          value={daySchedule.breakEnd}
                          disabled
                        />
                      </div>
                    </div>
                  )}
                  
                  {daySchedule.breaks && daySchedule.breaks.length > 0 && (
                    <div>
                      <Label>Дополнительные перерывы</Label>
                      <div className="mt-2 space-y-2">
                        {daySchedule.breaks.map((breakItem, idx) => (
                          <div key={idx} className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                            <Input
                              type="time"
                              value={breakItem.start}
                              disabled
                            />
                            <Input
                              type="time"
                              value={breakItem.end}
                              disabled
                            />
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
          );
        })}
    </div>
  );
} 