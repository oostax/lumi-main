"use client";

import { useState, useEffect } from "react";
import { format, startOfWeek, endOfWeek, eachDayOfInterval, addDays, isEqual, parseISO, addWeeks, subWeeks, startOfDay } from "date-fns";
import { ru } from "date-fns/locale";
import {
  ChevronLeft,
  ChevronRight,
  Save,
  ArrowLeft,
  Building2,
  CalendarIcon,
  PlusCircle,
  Trash2,
  X,
  XCircle,
  Calendar
} from "lucide-react";
import { toast } from "sonner";
import Link from "next/link";
import { motion, AnimatePresence } from "framer-motion";
import { Calendar as UiCalendar } from "@/components/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, DialogFooter, DialogClose } from "@/components/ui/dialog";

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Separator } from "@/components/ui/separator";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Employee } from "@/generated/client";
import { useRouter } from "next/navigation";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

interface BreakPeriod {
  start: string;
  end: string;
}

interface WorkingHours {
  enabled: boolean;
  start: string;
  end: string;
  breakStart?: string;
  breakEnd?: string;
  breaks?: BreakPeriod[];
  hasBreaks: boolean;
}

interface EmployeeSchedule {
  workingDays: Record<string, WorkingHours>;
  regularHours: {
    monday: WorkingHours;
    tuesday: WorkingHours;
    wednesday: WorkingHours;
    thursday: WorkingHours;
    friday: WorkingHours;
    saturday: WorkingHours;
    sunday: WorkingHours;
  };
}

interface Salon {
  id: string;
  name: string;
}

interface EmployeeWithSalons extends Employee {
  employeeSalons?: {
    salon: Salon;
  }[];
}

const DEFAULT_HOURS: WorkingHours = {
  enabled: true,
  start: "09:00",
  end: "18:00",
  breakStart: "13:00",
  breakEnd: "14:00",
  hasBreaks: true,
  breaks: []
};

const DEFAULT_SCHEDULE: EmployeeSchedule = {
  workingDays: {},
  regularHours: {
    monday: { ...DEFAULT_HOURS },
    tuesday: { ...DEFAULT_HOURS },
    wednesday: { ...DEFAULT_HOURS },
    thursday: { ...DEFAULT_HOURS },
    friday: { ...DEFAULT_HOURS },
    saturday: { ...DEFAULT_HOURS, enabled: false },
    sunday: { ...DEFAULT_HOURS, enabled: false },
  },
};

const DAYS_OF_WEEK = [
  "monday",
  "tuesday",
  "wednesday",
  "thursday",
  "friday",
  "saturday",
  "sunday",
];

const DAY_NAMES = {
  monday: "Понедельник",
  tuesday: "Вторник",
  wednesday: "Среда",
  thursday: "Четверг",
  friday: "Пятница",
  saturday: "Суббота",
  sunday: "Воскресенье",
};

import { ShiftGenerator } from "./shift-generator";
import { Switch } from "@/components/ui/switch";

// ... existing imports

export default function EmployeeScheduleClient({ employee }: { employee: EmployeeWithSalons }) {
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [activeTab, setActiveTab] = useState("calendar"); // Default to calendar view
  const [schedule, setSchedule] = useState<EmployeeSchedule>(DEFAULT_SCHEDULE);
  const [currentMonth, setCurrentMonth] = useState<Date>(new Date());

  // Состояние для выбранного салона
  const [selectedSalonId, setSelectedSalonId] = useState<string>("");
  const [allSalonSchedules, setAllSalonSchedules] = useState<Record<string, EmployeeSchedule>>({});

  // Получаем список салонов
  const salons = employee.employeeSalons?.map(es => es.salon) || [];

  // Animation variants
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

  // Устанавливаем выбранный салон при первой загрузке
  useEffect(() => {
    if (salons.length > 0 && !selectedSalonId) {
      setSelectedSalonId(salons[0].id);
    }
  }, [salons, selectedSalonId]);

  // Загружаем данные расписания для выбранного салона
  useEffect(() => {
    if (!selectedSalonId) return;

    const loadSchedule = async () => {
      setLoading(true);
      try {
        // Проверяем, не загружали ли мы уже расписание для этого салона
        if (allSalonSchedules[selectedSalonId]) {
          setSchedule(allSalonSchedules[selectedSalonId]);
          setLoading(false);
          return;
        }

        // Загружаем расписание для выбранного салона
        const response = await fetch(`/api/employees/me/schedule?salonId=${selectedSalonId}`);

        if (!response.ok) {
          throw new Error('Не удалось загрузить расписание');
        }

        const data = await response.json();
        const workingHours = data.workingHours || DEFAULT_SCHEDULE;

        // Сохраняем расписание для этого салона
        setAllSalonSchedules(prev => ({
          ...prev,
          [selectedSalonId]: workingHours
        }));

        setSchedule(workingHours);
      } catch (error) {
        console.error("Ошибка при загрузке расписания:", error);
        toast.error("Не удалось загрузить расписание для выбранного салона");
        setSchedule(DEFAULT_SCHEDULE);
      } finally {
        setLoading(false);
      }
    };

    loadSchedule();
  }, [selectedSalonId, allSalonSchedules]);

  // Сохранение расписания
  const saveSchedule = async () => {
    if (!selectedSalonId) {
      toast.error("Не выбран салон");
      return;
    }

    setSaving(true);
    try {
      const response = await fetch(`/api/employees/me/schedule`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          salonId: selectedSalonId,
          workingHours: schedule,
        }),
      });

      if (!response.ok) {
        const data = await response.json();
        throw new Error(data.error || "Не удалось сохранить расписание");
      }

      // Обновляем сохраненное расписание в кэше
      setAllSalonSchedules(prev => ({
        ...prev,
        [selectedSalonId]: schedule
      }));

      toast.success("Расписание успешно сохранено");
      router.refresh();
    } catch (error) {
      console.error("Ошибка при сохранении расписания:", error);
      toast.error(error instanceof Error ? error.message : "Не удалось сохранить расписание");
    } finally {
      setSaving(false);
    }
  };

  // Обработчик смены салона
  const handleSalonChange = (salonId: string) => {
    setSelectedSalonId(salonId);
  };

  // Изменение регулярного расписания
  const handleRegularHoursChange = (day: string, field: keyof WorkingHours, value: unknown) => {
    setSchedule((prev) => ({
      ...prev,
      regularHours: {
        ...prev.regularHours,
        [day]: {
          ...prev.regularHours[day as keyof typeof prev.regularHours],
          [field]: value,
        },
      },
    }));
  };

  // Добавление нового перерыва
  const addBreak = (day: string) => {
    setSchedule((prev) => {
      const daySchedule = prev.regularHours[day as keyof typeof prev.regularHours];
      const updatedBreaks = [...(daySchedule.breaks || []), { start: "12:00", end: "13:00" }];

      return {
        ...prev,
        regularHours: {
          ...prev.regularHours,
          [day]: {
            ...daySchedule,
            breaks: updatedBreaks
          },
        },
      };
    });
  };

  // Удаление перерыва
  const removeBreak = (day: string, index: number) => {
    setSchedule((prev) => {
      const daySchedule = prev.regularHours[day as keyof typeof prev.regularHours];
      const updatedBreaks = [...(daySchedule.breaks || [])];
      updatedBreaks.splice(index, 1);

      return {
        ...prev,
        regularHours: {
          ...prev.regularHours,
          [day]: {
            ...daySchedule,
            breaks: updatedBreaks
          },
        },
      };
    });
  };

  // Обновление времени перерыва
  const updateBreakTime = (day: string, index: number, field: keyof BreakPeriod, value: string) => {
    setSchedule((prev) => {
      const daySchedule = prev.regularHours[day as keyof typeof prev.regularHours];
      const updatedBreaks = [...(daySchedule.breaks || [])];
      updatedBreaks[index] = {
        ...updatedBreaks[index],
        [field]: value
      };

      return {
        ...prev,
        regularHours: {
          ...prev.regularHours,
          [day]: {
            ...daySchedule,
            breaks: updatedBreaks
          },
        },
      };
    });
  };

  // Handle shift generation
  const handleShiftGeneration = (dates: string[]) => {
    setSchedule(prev => {
      const newWorkingDays = { ...prev.workingDays };

      dates.forEach(date => {
        // Get default hours from Monday or use defaults
        const defaultHours = prev.regularHours.monday || DEFAULT_HOURS;

        newWorkingDays[date] = {
          ...defaultHours,
          enabled: true
        };
      });

      return {
        ...prev,
        workingDays: newWorkingDays
      };
    });
  };

  // Toggle day status in calendar
  const toggleDayStatus = (date: Date) => {
    const dateKey = format(date, "yyyy-MM-dd");

    setSchedule(prev => {
      const currentDaySettings = prev.workingDays[dateKey];
      const newWorkingDays = { ...prev.workingDays };

      if (currentDaySettings) {
        // Toggle enabled status
        newWorkingDays[dateKey] = {
          ...currentDaySettings,
          enabled: !currentDaySettings.enabled
        };
      } else {
        // If no settings exist, create new working day
        // Use Monday's settings as template or default
        const template = prev.regularHours.monday || DEFAULT_HOURS;
        newWorkingDays[dateKey] = {
          ...template,
          enabled: true // Explicitly set to true when creating
        };
      }

      return {
        ...prev,
        workingDays: newWorkingDays
      };
    });
  };

  // Custom Calendar Day Component
  const CustomDay = ({ date, displayMonth }: { date: Date, displayMonth: Date }) => {
    const dateKey = format(date, "yyyy-MM-dd");
    const daySettings = schedule.workingDays[dateKey];

    // Check if it's a regular working day (if no specific settings)
    const dayOfWeek = format(date, "EEEE").toLowerCase();
    const regularSettings = schedule.regularHours[dayOfWeek as keyof typeof schedule.regularHours];

    // Determine status
    let isWorking = false;
    let isException = false;

    if (daySettings) {
      isWorking = daySettings.enabled;
      isException = true;
    } else if (regularSettings) {
      isWorking = regularSettings.enabled;
    }

    const isCurrentMonth = date.getMonth() === displayMonth.getMonth();
    const isToday = isEqual(startOfDay(date), startOfDay(new Date()));

    return (
      <div
        onClick={() => toggleDayStatus(date)}
        className={cn(
          "h-full w-full p-1 min-h-[80px] border-t border-l relative cursor-pointer transition-colors hover:bg-accent/50",
          !isCurrentMonth && "bg-muted/20 text-muted-foreground",
          isWorking ? "bg-green-50/50 hover:bg-green-100/50" : "bg-red-50/50 hover:bg-red-100/50",
          isException && "font-medium"
        )}
      >
        <div className="flex justify-between items-start">
          <span className={cn(
            "text-sm font-medium rounded-full w-6 h-6 flex items-center justify-center",
            isToday && "bg-primary text-primary-foreground"
          )}>
            {format(date, "d")}
          </span>
          {isException && (
            <Badge variant="secondary" className="text-[10px] h-4 px-1">
              Вручную
            </Badge>
          )}
        </div>

        <div className="mt-2 text-xs">
          {isWorking ? (
            <div className="text-green-700 font-medium">
              {daySettings?.start || regularSettings?.start} - {daySettings?.end || regularSettings?.end}
            </div>
          ) : (
            <div className="text-red-400">Выходной</div>
          )}
        </div>
      </div>
    );
  };

  return (
    <div className="flex flex-col min-h-screen">
      <div className="flex-1 space-y-6 p-6 pt-1 sm:pt-6 animate-in fade-in-5 duration-700">
        <div className="flex items-center justify-between gap-4 animate-in slide-in-from-top-10 duration-1000">
          <div className="flex items-center gap-4">
            <Link href="/employee-dashboard">
              <Button
                variant="outline"
                size="icon"
                className="transition-all hover:scale-105 hover:bg-primary hover:text-white"
              >
                <ArrowLeft className="h-4 w-4" />
              </Button>
            </Link>
            <h1 className="text-xl sm:text-2xl font-bold bg-clip-text text-transparent bg-gradient-to-r from-primary to-primary/70">
              Управление расписанием
            </h1>
          </div>
          <Button
            onClick={saveSchedule}
            className="gap-2"
            disabled={saving || loading}
          >
            <Save className="h-4 w-4" />
            <span>Сохранить</span>
          </Button>
        </div>

        {salons.length === 0 ? (
          <Alert variant="destructive" className="mt-4">
            <AlertTitle>Не найдены салоны</AlertTitle>
            <AlertDescription>
              У вас нет привязанных салонов. Обратитесь к администратору для настройки.
            </AlertDescription>
          </Alert>
        ) : (
          <>
            {/* Выбор салона */}
            <div className="w-full sm:w-1/2 lg:w-1/3 mb-2 animate-in fade-in-0 slide-in-from-top-5 duration-500">
              <div className="flex items-center gap-2 mb-1">
                <Building2 className="h-4 w-4 text-muted-foreground" />
                <Label>Выберите салон для настройки расписания</Label>
              </div>
              <Select value={selectedSalonId} onValueChange={handleSalonChange}>
                <SelectTrigger>
                  <SelectValue placeholder="Выберите салон" />
                </SelectTrigger>
                <SelectContent>
                  {salons.map((salon) => (
                    <SelectItem key={salon.id} value={salon.id}>
                      {salon.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {/* Контент для конфигурации расписания */}
            {loading ? (
              <div className="flex items-center justify-center h-64 w-full">
                <div className="h-8 w-8 border-4 border-t-primary border-r-transparent border-b-transparent border-l-transparent rounded-full animate-spin"></div>
              </div>
            ) : (
              <motion.div
                variants={containerVariants}
                initial="hidden"
                animate="visible"
                className="space-y-6"
              >
                <Tabs value={activeTab} onValueChange={setActiveTab}>
                  <TabsList className="w-full grid grid-cols-2">
                    <TabsTrigger value="calendar">Календарь</TabsTrigger>
                    <TabsTrigger value="weekly">Шаблон недели</TabsTrigger>
                  </TabsList>

                  <div className="mt-6">
                    <TabsContent value="calendar" forceMount className={activeTab === "calendar" ? "block" : "hidden"}>
                      <Card>
                        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                          <div>
                            <CardTitle>Календарь смен</CardTitle>
                            <CardDescription>
                              Нажмите на день, чтобы изменить его статус (рабочий/выходной)
                            </CardDescription>
                          </div>
                          <div className="flex items-center gap-2">
                            <ShiftGenerator onGenerate={handleShiftGeneration} />
                          </div>
                        </CardHeader>
                        <CardContent>
                          <div className="flex items-center justify-between mb-4">
                            <Button variant="outline" onClick={() => setCurrentMonth(subWeeks(currentMonth, 4))}>
                              <ChevronLeft className="h-4 w-4" />
                            </Button>
                            <h2 className="text-lg font-semibold capitalize">
                              {format(currentMonth, "LLLL yyyy", { locale: ru })}
                            </h2>
                            <Button variant="outline" onClick={() => setCurrentMonth(addWeeks(currentMonth, 4))}>
                              <ChevronRight className="h-4 w-4" />
                            </Button>
                          </div>

                          <div className="grid grid-cols-7 gap-px bg-muted rounded-lg overflow-hidden border">
                            {/* Weekday headers */}
                            {["Пн", "Вт", "Ср", "Чт", "Пт", "Сб", "Вс"].map((day) => (
                              <div key={day} className="p-2 text-center text-sm font-medium bg-background">
                                {day}
                              </div>
                            ))}

                            {/* Calendar days */}
                            {eachDayOfInterval({
                              start: startOfWeek(currentMonth, { weekStartsOn: 1 }),
                              end: endOfWeek(addWeeks(startOfWeek(currentMonth, { weekStartsOn: 1 }), 5), { weekStartsOn: 1 })
                            }).slice(0, 42).map((date) => (
                              <div key={date.toISOString()} className="bg-background min-h-[100px]">
                                <CustomDay date={date} displayMonth={currentMonth} />
                              </div>
                            ))}
                          </div>
                        </CardContent>
                      </Card>
                    </TabsContent>

                    <TabsContent value="weekly" forceMount className={activeTab === "weekly" ? "block" : "hidden"}>
                      <motion.div
                        key="weekly"
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        transition={{ duration: 0.2 }}
                      >
                        <Card>
                          <CardHeader>
                            <CardTitle>Еженедельный шаблон</CardTitle>
                            <CardDescription>
                              Настройте стандартное рабочее расписание для каждого дня недели. Эти настройки будут применяться, если для дня не задано исключение в календаре.
                            </CardDescription>
                            <div className="mt-4">
                              <Button
                                variant="outline"
                                size="sm"
                                onClick={() => {
                                  setSchedule(prev => {
                                    const newRegularHours = { ...prev.regularHours };
                                    DAYS_OF_WEEK.forEach(day => {
                                      if (newRegularHours[day as keyof typeof newRegularHours]) {
                                        newRegularHours[day as keyof typeof newRegularHours].enabled = false;
                                      }
                                    });
                                    return { ...prev, regularHours: newRegularHours };
                                  });
                                  toast.success("Все дни недели отключены. Теперь вы можете настроить гибкий график в календаре.");
                                }}
                              >
                                Отключить все дни (Гибкий график)
                              </Button>
                            </div>
                          </CardHeader>
                          <CardContent className="space-y-6">
                            <motion.div
                              variants={containerVariants}
                              className="space-y-6"
                            >
                              {DAYS_OF_WEEK.map((day) => {
                                const dayHours = schedule.regularHours?.[day as keyof typeof schedule.regularHours] || { ...DEFAULT_HOURS };

                                return (
                                  <motion.div
                                    key={day}
                                    variants={itemVariants}
                                    whileHover="hover"
                                    className="border rounded-lg p-4 space-y-4 transition-all hover:border-primary hover:shadow-sm"
                                  >
                                    <div className="flex items-center justify-between">
                                      <div className="flex items-center gap-3">
                                        <Checkbox
                                          id={`enabled-${day}`}
                                          checked={dayHours.enabled}
                                          onCheckedChange={(checked) =>
                                            handleRegularHoursChange(day, "enabled", !!checked)
                                          }
                                        />
                                        <Label
                                          htmlFor={`enabled-${day}`}
                                          className="font-medium cursor-pointer"
                                        >
                                          {DAY_NAMES[day as keyof typeof DAY_NAMES]}
                                        </Label>
                                      </div>

                                      {!dayHours.enabled && (
                                        <span className="text-sm text-muted-foreground">
                                          Выходной
                                        </span>
                                      )}
                                    </div>

                                    {dayHours.enabled && (
                                      <div className="space-y-4">
                                        <div className="grid grid-cols-2 gap-4">
                                          <div className="space-y-2">
                                            <Label htmlFor={`start-${day}`}>Начало работы</Label>
                                            <Input
                                              id={`start-${day}`}
                                              type="time"
                                              value={dayHours.start}
                                              onChange={(e) =>
                                                handleRegularHoursChange(day, "start", e.target.value)
                                              }
                                            />
                                          </div>
                                          <div className="space-y-2">
                                            <Label htmlFor={`end-${day}`}>Конец работы</Label>
                                            <Input
                                              id={`end-${day}`}
                                              type="time"
                                              value={dayHours.end}
                                              onChange={(e) =>
                                                handleRegularHoursChange(day, "end", e.target.value)
                                              }
                                            />
                                          </div>
                                        </div>

                                        <div className="space-y-4">
                                          <div className="flex items-center justify-between">
                                            <div className="flex items-center gap-3">
                                              <Checkbox
                                                id={`breaks-${day}`}
                                                checked={dayHours.hasBreaks}
                                                onCheckedChange={(checked) =>
                                                  handleRegularHoursChange(day, "hasBreaks", !!checked)
                                                }
                                              />
                                              <Label
                                                htmlFor={`breaks-${day}`}
                                                className="font-medium cursor-pointer"
                                              >
                                                Перерывы
                                              </Label>
                                            </div>

                                            {dayHours.hasBreaks && (
                                              <Button
                                                type="button"
                                                variant="outline"
                                                size="sm"
                                                onClick={() => addBreak(day)}
                                              >
                                                Добавить перерыв
                                              </Button>
                                            )}
                                          </div>

                                          <AnimatePresence>
                                            {dayHours.hasBreaks && (dayHours.breaks || []).map((breakPeriod, index) => (
                                              <motion.div
                                                key={index}
                                                initial={{ opacity: 0, scale: 0.9 }}
                                                animate={{ opacity: 1, scale: 1 }}
                                                exit={{ opacity: 0, scale: 0.9 }}
                                                transition={{ duration: 0.2 }}
                                                className="grid grid-cols-2 gap-4 border p-3 rounded-md relative"
                                              >
                                                <Button
                                                  type="button"
                                                  variant="ghost"
                                                  size="icon"
                                                  className="absolute right-1 top-1 h-6 w-6 text-muted-foreground hover:text-destructive"
                                                  onClick={() => removeBreak(day, index)}
                                                >
                                                  &times;
                                                </Button>
                                                <div className="space-y-2">
                                                  <Label>Начало перерыва</Label>
                                                  <Input
                                                    type="time"
                                                    value={breakPeriod.start}
                                                    onChange={(e) =>
                                                      updateBreakTime(day, index, "start", e.target.value)
                                                    }
                                                  />
                                                </div>
                                                <div className="space-y-2">
                                                  <Label>Конец перерыва</Label>
                                                  <Input
                                                    type="time"
                                                    value={breakPeriod.end}
                                                    onChange={(e) =>
                                                      updateBreakTime(day, index, "end", e.target.value)
                                                    }
                                                  />
                                                </div>
                                              </motion.div>
                                            ))}
                                          </AnimatePresence>
                                        </div>
                                      </div>
                                    )}
                                  </motion.div>
                                );
                              })}
                            </motion.div>
                          </CardContent>
                        </Card>
                      </motion.div>
                    </TabsContent>
                  </div>
                </Tabs>
              </motion.div>
            )}
          </>
        )}
      </div>
    </div>
  );
}