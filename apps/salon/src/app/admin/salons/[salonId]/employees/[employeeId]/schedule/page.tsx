"use client";

import { useState, useEffect } from "react";
import { useParams, useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { IconArrowLeft, IconCheck, IconTrash } from "@tabler/icons-react";
import Link from "next/link";
import { motion } from "framer-motion";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";

interface Salon {
  id: string;
  name: string;
}

interface Employee {
  id: string;
  name: string;
  position: string;
}

interface Break {
  start: string;
  end: string;
}

interface DaySchedule {
  enabled: boolean;
  start: string;
  end: string;
  hasBreaks?: boolean;
  breaks?: Break[];
}

interface WorkingHours {
  regularHours: {
    [key: string]: DaySchedule;
  };
}

interface EmployeeSalon {
  id: string;
  employeeId: string;
  salonId: string;
  isPrimary: boolean;
  workingHours?: WorkingHours | null;
  salon: {
    name: string;
  };
}

const daysOfWeek = [
  { value: "1", label: "Понедельник" },
  { value: "2", label: "Вторник" },
  { value: "3", label: "Среда" },
  { value: "4", label: "Четверг" },
  { value: "5", label: "Пятница" },
  { value: "6", label: "Суббота" },
  { value: "0", label: "Воскресенье" },
];

const containerVariants = {
  hidden: { opacity: 0 },
  visible: {
    opacity: 1,
    transition: {
      staggerChildren: 0.1
    }
  }
};

const itemVariants = {
  hidden: { opacity: 0, y: 10 },
  visible: {
    opacity: 1,
    y: 0,
    transition: { duration: 0.3 }
  }
};

const EmployeeSchedulePage = () => {
  const params = useParams();
  const router = useRouter();
  const salonId = params?.salonId as string;
  const employeeId = params?.employeeId as string;

  const [salon, setSalon] = useState<Salon | null>(null);
  const [employee, setEmployee] = useState<Employee | null>(null);
  const [employeeSalon, setEmployeeSalon] = useState<EmployeeSalon | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  
  // Состояние для нового расписания
  const [newSchedules, setNewSchedules] = useState<{
    [key: string]: { enabled: boolean; start: string; end: string }
  }>({
    "0": { enabled: false, start: "10:00", end: "18:00" },
    "1": { enabled: false, start: "09:00", end: "18:00" },
    "2": { enabled: false, start: "09:00", end: "18:00" },
    "3": { enabled: false, start: "09:00", end: "18:00" },
    "4": { enabled: false, start: "09:00", end: "18:00" },
    "5": { enabled: false, start: "10:00", end: "16:00" },
    "6": { enabled: false, start: "10:00", end: "16:00" },
  });

  useEffect(() => {
    const fetchSalon = async () => {
      try {
        const response = await fetch(`/api/salons/${salonId}`);
        
        if (!response.ok) {
          throw new Error('Не удалось загрузить данные салона');
        }
        
        const data = await response.json();
        setSalon(data);
      } catch (error) {
        console.error('Ошибка при загрузке данных салона:', error);
        toast.error('Не удалось загрузить данные салона');
      }
    };

    const fetchEmployee = async () => {
      try {
        const response = await fetch(`/api/employees/${employeeId}`);
        
        if (!response.ok) {
          throw new Error('Не удалось загрузить данные сотрудника');
        }
        
        const data = await response.json();
        setEmployee(data);
      } catch (error) {
        console.error('Ошибка при загрузке данных сотрудника:', error);
        toast.error('Не удалось загрузить данные сотрудника');
      }
    };

    const fetchSchedules = async () => {
      try {
        setIsLoading(true);
        
        // Получаем связь сотрудник-салон, которая содержит расписание
        const response = await fetch(`/api/employees/${employeeId}/salons?salonId=${salonId}`);
        
        if (!response.ok) {
          throw new Error('Не удалось загрузить график работы');
        }
        
        const data = await response.json();
        
        // Устанавливаем данные employeeSalon
        if (data && data.length > 0) {
          setEmployeeSalon(data[0]);
          
          // Инициализируем состояние расписания из workingHours, если оно существует
          if (data[0].workingHours && data[0].workingHours.regularHours) {
            const workingHours = data[0].workingHours as WorkingHours;
            const updatedSchedules = { ...newSchedules };
            
            Object.entries(workingHours.regularHours).forEach(([day, schedule]) => {
              const daySchedule = schedule as DaySchedule;
              updatedSchedules[day] = {
                enabled: daySchedule.enabled,
                start: daySchedule.start,
                end: daySchedule.end
              };
            });
            
            setNewSchedules(updatedSchedules);
          }
        }
      } catch (error) {
        console.error('Ошибка при загрузке графика работы:', error);
        toast.error('Не удалось загрузить график работы');
      } finally {
        setIsLoading(false);
      }
    };

    if (salonId && employeeId) {
      Promise.all([fetchSalon(), fetchEmployee(), fetchSchedules()]);
    }
  }, [salonId, employeeId]);

  const handleToggleDay = (dayOfWeek: string) => {
    setNewSchedules(prev => ({
      ...prev,
      [dayOfWeek]: {
        ...prev[dayOfWeek],
        enabled: !prev[dayOfWeek].enabled
      }
    }));
  };

  const handleTimeChange = (dayOfWeek: string, field: 'start' | 'end', value: string) => {
    setNewSchedules(prev => ({
      ...prev,
      [dayOfWeek]: {
        ...prev[dayOfWeek],
        [field]: value
      }
    }));
  };

  const saveSchedule = async () => {
    try {
      setIsSaving(true);
      
      // Создаем структуру workingHours согласно схеме
      const workingHours: WorkingHours = {
        regularHours: {}
      };
      
      // Заполняем данными из newSchedules
      Object.entries(newSchedules).forEach(([day, schedule]) => {
        workingHours.regularHours[day] = {
          enabled: schedule.enabled,
          start: schedule.start,
          end: schedule.end,
          hasBreaks: false,
          breaks: []
        };
      });
      
      // Обновляем расписание в EmployeeSalon
      const response = await fetch(`/api/employees/${employeeId}/salons/${salonId}/schedule`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ workingHours }),
      });
      
      if (!response.ok) {
        throw new Error('Не удалось сохранить график работы');
      }
      
      const updatedEmployeeSalon = await response.json();
      setEmployeeSalon(updatedEmployeeSalon);
      
      toast.success('График работы успешно сохранен');
    } catch (error) {
      console.error('Ошибка при сохранении графика работы:', error);
      toast.error('Не удалось сохранить график работы');
    } finally {
      setIsSaving(false);
    }
  };

  const applyToAllWeekdays = () => {
    const template = { start: "09:00", end: "18:00", enabled: true };
    const weekdays = ["1", "2", "3", "4", "5"]; // Пн-Пт
    
    setNewSchedules(prev => {
      const updated = { ...prev };
      weekdays.forEach(day => {
        updated[day] = template;
      });
      return updated;
    });
  };

  const applyToWeekends = () => {
    const template = { start: "10:00", end: "16:00", enabled: true };
    const weekends = ["0", "6"]; // Сб-Вс
    
    setNewSchedules(prev => {
      const updated = { ...prev };
      weekends.forEach(day => {
        updated[day] = template;
      });
      return updated;
    });
  };

  const clearAllSchedules = () => {
    const emptySchedules = { ...newSchedules };
    Object.keys(emptySchedules).forEach(day => {
      emptySchedules[day] = {
        ...emptySchedules[day],
        enabled: false
      };
    });
    setNewSchedules(emptySchedules);
  };

  if (isLoading || !salon || !employee) {
    return (
      <div className="flex justify-center items-center min-h-[60vh]">
        <div className="animate-spin rounded-full h-12 w-12 border-t-4 border-primary border-t-primary border-r-transparent border-b-transparent border-l-transparent"></div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-4">
        <Link href={`/admin/salons/${salonId}/employees`}>
          <Button variant="outline" size="sm" className="flex items-center gap-1">
            <IconArrowLeft className="h-4 w-4" />
            <span className="hidden sm:inline">Назад</span>
          </Button>
        </Link>
        <div>
          <h2 className="text-2xl font-bold tracking-tight">График работы</h2>
          <p className="text-muted-foreground">
            Настройка графика работы сотрудника <span className="font-medium">{employee.name}</span> в салоне <span className="font-medium">{salon.name}</span>
          </p>
        </div>
      </div>

      <motion.div
        variants={containerVariants}
        initial="hidden"
        animate="visible"
        className="space-y-6"
      >
        <Card>
          <CardHeader>
            <CardTitle className="flex justify-between items-center">
              <span>График работы</span>
              <div className="flex gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={clearAllSchedules}
                  className="flex items-center gap-1"
                >
                  <IconTrash className="h-4 w-4" />
                  <span className="hidden sm:inline">Очистить все</span>
                </Button>
                <Button
                  variant="default"
                  size="sm"
                  onClick={saveSchedule}
                  disabled={isSaving}
                  className="flex items-center gap-1"
                >
                  <IconCheck className="h-4 w-4" />
                  <span>
                    {isSaving ? 'Сохранение...' : 'Сохранить график'}
                  </span>
                </Button>
              </div>
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-6">
            <motion.div 
              variants={itemVariants}
              className="bg-muted/40 p-4 rounded-lg mb-6"
            >
              <h3 className="text-lg font-medium mb-3">Быстрые настройки</h3>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <motion.button
                  whileHover={{ scale: 1.02 }}
                  whileTap={{ scale: 0.98 }}
                  onClick={applyToAllWeekdays}
                  className="p-3 rounded-md border border-input bg-background hover:bg-accent hover:text-accent-foreground transition-colors"
                >
                  <div className="text-sm font-medium">Стандартное расписание</div>
                  <div className="text-xs text-muted-foreground mt-1">Пн-Пт: 9:00 - 18:00</div>
                </motion.button>
                
                <motion.button
                  whileHover={{ scale: 1.02 }}
                  whileTap={{ scale: 0.98 }}
                  onClick={applyToWeekends}
                  className="p-3 rounded-md border border-input bg-background hover:bg-accent hover:text-accent-foreground transition-colors"
                >
                  <div className="text-sm font-medium">Выходные дни</div>
                  <div className="text-xs text-muted-foreground mt-1">Сб-Вс: 10:00 - 16:00</div>
                </motion.button>
                
                <motion.button
                  whileHover={{ scale: 1.02 }}
                  whileTap={{ scale: 0.98 }}
                  onClick={() => {
                    applyToAllWeekdays();
                    applyToWeekends();
                  }}
                  className="p-3 rounded-md border border-input bg-background hover:bg-accent hover:text-accent-foreground transition-colors"
                >
                  <div className="text-sm font-medium">Полная неделя</div>
                  <div className="text-xs text-muted-foreground mt-1">Пн-Пт: 9-18, Сб-Вс: 10-16</div>
                </motion.button>
              </div>
            </motion.div>

            <div className="bg-card rounded-lg overflow-hidden border">
              <div className="bg-muted py-3 px-4 border-b">
                <div className="grid grid-cols-12 font-medium text-sm text-muted-foreground">
                  <div className="col-span-3">День недели</div>
                  <div className="col-span-2">Статус</div>
                  <div className="col-span-7">Часы работы</div>
                </div>
              </div>
              
              <div className="divide-y">
                {daysOfWeek.map((day) => (
                  <motion.div 
                    key={day.value}
                    variants={itemVariants} 
                    className="grid grid-cols-12 gap-2 items-center py-4 px-4 hover:bg-muted/30 transition-colors"
                  >
                    <div className="col-span-3">
                      <p className="font-medium">{day.label}</p>
                    </div>
                    <div className="col-span-2">
                      <div className="flex items-center space-x-2">
                        <Switch
                          id={`day-${day.value}`}
                          checked={newSchedules[day.value].enabled}
                          onCheckedChange={() => handleToggleDay(day.value)}
                        />
                        <Label htmlFor={`day-${day.value}`} className="text-sm">
                          {newSchedules[day.value].enabled ? 'Работает' : 'Выходной'}
                        </Label>
                      </div>
                    </div>
                    <div className="col-span-7">
                      {newSchedules[day.value].enabled && (
                        <div className="flex items-center gap-2">
                          <div className="relative flex-1 min-w-0">
                            <input
                              type="time"
                              value={newSchedules[day.value].start}
                              onChange={(e) => handleTimeChange(day.value, 'start', e.target.value)}
                              className="w-full h-9 px-3 py-1.5 rounded-md border border-input bg-background text-sm"
                            />
                          </div>
                          <span className="px-1 text-muted-foreground">—</span>
                          <div className="relative flex-1 min-w-0">
                            <input
                              type="time"
                              value={newSchedules[day.value].end}
                              onChange={(e) => handleTimeChange(day.value, 'end', e.target.value)}
                              className="w-full h-9 px-3 py-1.5 rounded-md border border-input bg-background text-sm"
                            />
                          </div>
                        </div>
                      )}
                    </div>
                  </motion.div>
                ))}
              </div>
            </div>
          </CardContent>
        </Card>
      </motion.div>
    </div>
  );
};

export default EmployeeSchedulePage; 