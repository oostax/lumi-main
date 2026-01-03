"use client"

import { useState } from "react";
import { 
  Tabs, 
  TabsContent, 
  TabsList, 
  TabsTrigger 
} from "@/components/ui/tabs";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export interface WorkingHours {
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

interface ScheduleTabsProps {
  daysOfWeek: string[];
  dayNames: Record<string, string>;
  regularHours: Record<string, WorkingHours>;
  onChange?: (day: string, updatedSchedule: WorkingHours) => void;
}

export function ScheduleTabs({ 
  daysOfWeek, 
  dayNames, 
  regularHours,
  onChange
}: ScheduleTabsProps) {
  const [activeTab, setActiveTab] = useState("monday");

  const handleScheduleChange = (day: string, field: keyof WorkingHours, value: unknown) => {
    if (!onChange) return;
    
    const updatedSchedule = {
      ...regularHours[day],
      [field]: value
    };
    
    onChange(day, updatedSchedule);
  };

  return (
    <Tabs defaultValue="monday" value={activeTab} onValueChange={setActiveTab}>
      <TabsList className="mb-4 flex flex-wrap">
        {daysOfWeek.map((day) => (
          <TabsTrigger key={day} value={day} className="flex-1">
            {dayNames[day as keyof typeof dayNames]}
          </TabsTrigger>
        ))}
      </TabsList>
      
      {daysOfWeek.map((day) => {
        const daySchedule = regularHours[day as keyof typeof regularHours];
        
        return (
          <TabsContent key={day} value={day} className="space-y-4">
            <div className="flex items-center space-x-2">
              <div className={`w-3 h-3 rounded-full ${daySchedule.enabled ? 'bg-green-500' : 'bg-red-500'}`}></div>
              <label className="font-medium flex items-center cursor-pointer">
                <input 
                  type="checkbox"
                  className="sr-only"
                  checked={daySchedule.enabled}
                  onChange={(e) => onChange && handleScheduleChange(day, 'enabled', e.target.checked)}
                />
                <span className="ml-2">
                  {daySchedule.enabled ? 'Рабочий день' : 'Выходной день'}
                </span>
              </label>
            </div>
            
            {daySchedule.enabled && (
              <>
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div>
                    <Label htmlFor={`${day}-start`}>Начало работы</Label>
                    <div className="mt-1">
                      <Input
                        id={`${day}-start`}
                        type="time"
                        value={daySchedule.start}
                        onChange={(e) => onChange && handleScheduleChange(day, 'start', e.target.value)}
                      />
                    </div>
                  </div>
                  <div>
                    <Label htmlFor={`${day}-end`}>Конец работы</Label>
                    <div className="mt-1">
                      <Input
                        id={`${day}-end`}
                        type="time"
                        value={daySchedule.end}
                        onChange={(e) => onChange && handleScheduleChange(day, 'end', e.target.value)}
                      />
                    </div>
                  </div>
                </div>
                
                <div className="mt-4">
                  <div className="flex items-center space-x-2">
                    <div className={`w-3 h-3 rounded-full ${daySchedule.hasBreaks ? 'bg-yellow-500' : 'bg-gray-300'}`}></div>
                    <label className="font-medium flex items-center cursor-pointer">
                      <input 
                        type="checkbox"
                        className="sr-only"
                        checked={daySchedule.hasBreaks}
                        onChange={(e) => onChange && handleScheduleChange(day, 'hasBreaks', e.target.checked)}
                      />
                      <span className="ml-2">
                        {daySchedule.hasBreaks ? 'Обеденный перерыв' : 'Без перерыва'}
                      </span>
                    </label>
                  </div>
                  
                  {daySchedule.hasBreaks && daySchedule.breakStart && daySchedule.breakEnd && (
                    <div className="mt-2 grid grid-cols-1 gap-4 sm:grid-cols-2">
                      <div>
                        <Label htmlFor={`${day}-break-start`}>Начало перерыва</Label>
                        <div className="mt-1">
                          <Input
                            id={`${day}-break-start`}
                            type="time"
                            value={daySchedule.breakStart}
                            onChange={(e) => onChange && handleScheduleChange(day, 'breakStart', e.target.value)}
                          />
                        </div>
                      </div>
                      <div>
                        <Label htmlFor={`${day}-break-end`}>Конец перерыва</Label>
                        <div className="mt-1">
                          <Input
                            id={`${day}-break-end`}
                            type="time"
                            value={daySchedule.breakEnd}
                            onChange={(e) => onChange && handleScheduleChange(day, 'breakEnd', e.target.value)}
                          />
                        </div>
                      </div>
                    </div>
                  )}
                </div>
                
                {daySchedule.breaks && daySchedule.breaks.length > 0 && (
                  <div className="mt-4">
                    <Label>Дополнительные перерывы</Label>
                    <div className="mt-2 space-y-2">
                      {daySchedule.breaks.map((breakItem, idx) => (
                        <div key={idx} className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                          <Input
                            type="time"
                            value={breakItem.start}
                            onChange={(e) => {
                              if (!onChange || !daySchedule.breaks) return;
                              
                              const updatedBreaks = [...daySchedule.breaks];
                              updatedBreaks[idx] = {
                                ...updatedBreaks[idx],
                                start: e.target.value
                              };
                              
                              handleScheduleChange(day, 'breaks', updatedBreaks);
                            }}
                          />
                          <Input
                            type="time"
                            value={breakItem.end}
                            onChange={(e) => {
                              if (!onChange || !daySchedule.breaks) return;
                              
                              const updatedBreaks = [...daySchedule.breaks];
                              updatedBreaks[idx] = {
                                ...updatedBreaks[idx],
                                end: e.target.value
                              };
                              
                              handleScheduleChange(day, 'breaks', updatedBreaks);
                            }}
                          />
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </>
            )}
          </TabsContent>
        );
      })}
    </Tabs>
  );
} 