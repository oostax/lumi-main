"use client";

import { useState, useEffect } from "react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Checkbox } from "@/components/ui/checkbox";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { 
  IconCalendar, 
  IconCopy, 
  IconTrash, 
  IconCheck, 
  IconX, 
  IconPlus,
  IconChevronLeft,
  IconChevronRight
} from "@tabler/icons-react";
import { toast } from "sonner";

interface Schedule {
  id?: string;
  dayOfWeek: number;
  startTime: string;
  endTime: string;
}

interface Exception {
  id?: string;
  date: string;
  endDate?: string;
  type: "vacation" | "sick" | "absent" | "custom";
  reason?: string;
  startTime?: string;
  endTime?: string;
}

interface Props {
  employeeId: string;
  salonId: string;
}

const DAYS = ["Понедельник", "Вторник", "Среда", "Четверг", "Пятница", "Суббота", "Воскресенье"];

const EXCEPTION_TYPES = {
  vacation: { label: "Отпуск", color: "bg-orange-500", textColor: "text-orange-700" },
  sick: { label: "Больничный", color: "bg-red-500", textColor: "text-red-700" },
  absent: { label: "Прогул", color: "bg-yellow-500", textColor: "text-yellow-700" },
  custom: { label: "Особое время", color: "bg-blue-500", textColor: "text-blue-700" },
};

export function EmployeeScheduleComplete({ employeeId, salonId }: Props) {
  const [schedules, setSchedules] = useState<Schedule[]>([]);
  const [exceptions, setExceptions] = useState<Exception[]>([]);
  const [loading, setLoading] = useState(true);
  const [editingDay, setEditingDay] = useState<number | null>(null);
  const [editingField, setEditingField] = useState<"start" | "end" | null>(null);
  const [editValue, setEditValue] = useState("");
  
  // Calendar state
  const [currentDate, setCurrentDate] = useState(new Date());
  
  // Exception dialog
  const [exceptionDialog, setExceptionDialog] = useState(false);
  const [exceptionForm, setExceptionForm] = useState({
    date: "",
    endDate: "",
    type: "vacation" as Exception["type"],
    reason: "",
    startTime: "",
    endTime: "",
  });

  useEffect(() => {
    fetchData();
  }, [employeeId, salonId]);

  const fetchData = async () => {
    try {
      const [schedulesRes, exceptionsRes] = await Promise.all([
        fetch(`/api/employees/${employeeId}/schedule?salonId=${salonId}`),
        fetch(`/api/employees/${employeeId}/exceptions?salonId=${salonId}`),
      ]);

      if (schedulesRes.ok) {
        const data = await schedulesRes.json();
        setSchedules(Array.isArray(data) ? data : []);
      }
      
      if (exceptionsRes.ok) {
        const data = await exceptionsRes.json();
        setExceptions(Array.isArray(data) ? data : []);
      }
    } catch (error) {
      console.error("Error fetching data:", error);
      setSchedules([]);
      setExceptions([]);
    } finally {
      setLoading(false);
    }
  };

  const getScheduleForDay = (day: number) => {
    if (!Array.isArray(schedules)) return undefined;
    return schedules.find((s) => s.dayOfWeek === day);
  };

  const handleToggleDay = async (day: number) => {
    const existing = getScheduleForDay(day);
    
    if (existing) {
      try {
        await fetch(`/api/employees/${employeeId}/schedule/${existing.id}`, { method: "DELETE" });
        setSchedules(schedules.filter((s) => s.id !== existing.id));
        toast.success("День удален");
      } catch (error) {
        toast.error("Ошибка удаления");
      }
    } else {
      try {
        const response = await fetch(`/api/employees/${employeeId}/schedule`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            employeeId,
            salonId,
            dayOfWeek: day,
            startTime: "09:00",
            endTime: "18:00",
          }),
        });
        
        if (response.ok) {
          const newSchedule = await response.json();
          setSchedules([...schedules, newSchedule]);
          toast.success("День добавлен");
        }
      } catch (error) {
        toast.error("Ошибка добавления");
      }
    }
  };

  const handleTimeClick = (day: number, field: "start" | "end") => {
    const schedule = getScheduleForDay(day);
    if (!schedule) return;
    
    setEditingDay(day);
    setEditingField(field);
    setEditValue(field === "start" ? schedule.startTime : schedule.endTime);
  };

  const handleTimeSave = async () => {
    if (editingDay === null || !editingField) return;
    
    const schedule = getScheduleForDay(editingDay);
    if (!schedule) return;

    try {
      const response = await fetch(`/api/employees/${employeeId}/schedule/${schedule.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          [editingField === "start" ? "startTime" : "endTime"]: editValue,
        }),
      });

      if (response.ok) {
        const updated = await response.json();
        setSchedules(schedules.map((s) => (s.id === schedule.id ? updated : s)));
        toast.success("Время обновлено");
        setEditingDay(null);
        setEditingField(null);
      }
    } catch (error) {
      toast.error("Ошибка обновления");
    }
  };

  const handleAddException = async () => {
    if (!exceptionForm.date) {
      toast.error("Укажите дату");
      return;
    }

    try {
      const response = await fetch(`/api/employees/${employeeId}/exceptions`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...exceptionForm,
          employeeId,
          salonId,
        }),
      });

      if (response.ok) {
        const newException = await response.json();
        setExceptions([...exceptions, newException]);
        toast.success("Исключение добавлено");
        setExceptionDialog(false);
        setExceptionForm({
          date: "",
          endDate: "",
          type: "vacation",
          reason: "",
          startTime: "",
          endTime: "",
        });
      }
    } catch (error) {
      toast.error("Ошибка добавления");
    }
  };

  const handleDeleteException = async (id: string) => {
    try {
      await fetch(`/api/employees/${employeeId}/exceptions/${id}`, { method: "DELETE" });
      setExceptions(exceptions.filter((e) => e.id !== id));
      toast.success("Исключение удалено");
    } catch (error) {
      toast.error("Ошибка удаления");
    }
  };

  // Calendar logic
  const getDaysInMonth = (date: Date) => {
    const year = date.getFullYear();
    const month = date.getMonth();
    const firstDay = new Date(year, month, 1);
    const lastDay = new Date(year, month + 1, 0);
    const daysInMonth = lastDay.getDate();
    const startDayOfWeek = firstDay.getDay() === 0 ? 6 : firstDay.getDay() - 1; // Monday = 0
    
    const days = [];
    for (let i = 0; i < startDayOfWeek; i++) {
      days.push(null);
    }
    for (let i = 1; i <= daysInMonth; i++) {
      days.push(new Date(year, month, i));
    }
    return days;
  };

  const getDayStatus = (date: Date | null) => {
    if (!date) return null;
    
    const dateStr = date.toISOString().split('T')[0];
    const exception = exceptions.find(e => {
      const start = new Date(e.date);
      const end = e.endDate ? new Date(e.endDate) : start;
      return date >= start && date <= end;
    });
    
    if (exception) {
      return { type: exception.type, label: EXCEPTION_TYPES[exception.type].label };
    }
    
    const dayOfWeek = date.getDay() === 0 ? 6 : date.getDay() - 1;
    const schedule = getScheduleForDay(dayOfWeek);
    
    return schedule ? { type: "work", label: "Работает" } : { type: "off", label: "Выходной" };
  };

  const days = getDaysInMonth(currentDate);

  if (loading) {
    return <div className="p-8 text-center">Загрузка...</div>;
  }

  return (
    <Card className="shadow-lg border-gray-200/60 bg-gradient-to-br from-white/95 to-gray-50/98 dark:from-gray-900/95 dark:to-gray-800/98">
      <CardHeader>
        <CardTitle className="text-xl flex items-center gap-2">
          <IconCalendar className="h-5 w-5 text-primary" />
          График работы врача
        </CardTitle>
        <CardDescription>
          Настройте регулярное расписание и добавьте исключения (отпуск, больничный)
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-6">
        
        {/* РЕГУЛЯРНОЕ РАСПИСАНИЕ */}
        <div className="space-y-3">
          <h3 className="font-semibold text-sm flex items-center gap-2">
            📊 Регулярное расписание
          </h3>
          <div className="rounded-lg border border-gray-200 overflow-hidden">
            <table className="w-full">
              <thead className="bg-muted/50">
                <tr>
                  <th className="text-left p-3 font-semibold text-sm">День</th>
                  <th className="text-left p-3 font-semibold text-sm">Начало</th>
                  <th className="text-left p-3 font-semibold text-sm">Конец</th>
                </tr>
              </thead>
              <tbody>
                {DAYS.map((day, index) => {
                  const schedule = getScheduleForDay(index);
                  const isActive = !!schedule;
                  const isEditingStart = editingDay === index && editingField === "start";
                  const isEditingEnd = editingDay === index && editingField === "end";

                  return (
                    <tr key={index} className={`border-t transition-colors ${isActive ? "bg-primary/5" : ""}`}>
                      <td className="p-3">
                        <div className="flex items-center gap-2">
                          <Checkbox checked={isActive} onCheckedChange={() => handleToggleDay(index)} />
                          <span className={isActive ? "font-medium" : "text-muted-foreground"}>{day}</span>
                        </div>
                      </td>
                      <td className="p-3">
                        {isEditingStart ? (
                          <div className="flex items-center gap-1">
                            <Input
                              type="time"
                              value={editValue}
                              onChange={(e) => setEditValue(e.target.value)}
                              className="w-28"
                              autoFocus
                            />
                            <Button size="icon" variant="ghost" onClick={handleTimeSave} className="h-7 w-7">
                              <IconCheck className="h-4 w-4 text-green-600" />
                            </Button>
                            <Button size="icon" variant="ghost" onClick={() => { setEditingDay(null); setEditingField(null); }} className="h-7 w-7">
                              <IconX className="h-4 w-4 text-red-600" />
                            </Button>
                          </div>
                        ) : schedule ? (
                          <button
                            onClick={() => handleTimeClick(index, "start")}
                            className="font-mono hover:bg-primary/10 px-2 py-1 rounded transition-colors"
                          >
                            {schedule.startTime}
                          </button>
                        ) : (
                          <span className="text-muted-foreground">—</span>
                        )}
                      </td>
                      <td className="p-3">
                        {isEditingEnd ? (
                          <div className="flex items-center gap-1">
                            <Input
                              type="time"
                              value={editValue}
                              onChange={(e) => setEditValue(e.target.value)}
                              className="w-28"
                              autoFocus
                            />
                            <Button size="icon" variant="ghost" onClick={handleTimeSave} className="h-7 w-7">
                              <IconCheck className="h-4 w-4 text-green-600" />
                            </Button>
                            <Button size="icon" variant="ghost" onClick={() => { setEditingDay(null); setEditingField(null); }} className="h-7 w-7">
                              <IconX className="h-4 w-4 text-red-600" />
                            </Button>
                          </div>
                        ) : schedule ? (
                          <button
                            onClick={() => handleTimeClick(index, "end")}
                            className="font-mono hover:bg-primary/10 px-2 py-1 rounded transition-colors"
                          >
                            {schedule.endTime}
                          </button>
                        ) : (
                          <span className="text-muted-foreground">—</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>

        {/* КАЛЕНДАРЬ */}
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="font-semibold text-sm flex items-center gap-2">
              📆 Календарь ({currentDate.toLocaleDateString('ru', { month: 'long', year: 'numeric' })})
            </h3>
            <div className="flex items-center gap-1">
              <Button
                size="icon"
                variant="ghost"
                onClick={() => setCurrentDate(new Date(currentDate.getFullYear(), currentDate.getMonth() - 1))}
              >
                <IconChevronLeft className="h-4 w-4" />
              </Button>
              <Button
                size="sm"
                variant="ghost"
                onClick={() => setCurrentDate(new Date())}
              >
                Сегодня
              </Button>
              <Button
                size="icon"
                variant="ghost"
                onClick={() => setCurrentDate(new Date(currentDate.getFullYear(), currentDate.getMonth() + 1))}
              >
                <IconChevronRight className="h-4 w-4" />
              </Button>
            </div>
          </div>

          <div className="grid grid-cols-7 gap-1 p-3 bg-muted/30 rounded-lg">
            {["Пн", "Вт", "Ср", "Чт", "Пт", "Сб", "Вс"].map((day) => (
              <div key={day} className="text-center text-xs font-semibold text-muted-foreground p-2">
                {day}
              </div>
            ))}
            {days.map((date, index) => {
              if (!date) {
                return <div key={`empty-${index}`} className="aspect-square" />;
              }
              
              const status = getDayStatus(date);
              const isToday = date.toDateString() === new Date().toDateString();
              
              let bgColor = "bg-gray-100";
              if (status?.type === "work") bgColor = "bg-green-100";
              if (status?.type === "off") bgColor = "bg-gray-100";
              if (status?.type === "vacation") bgColor = "bg-orange-100";
              if (status?.type === "sick") bgColor = "bg-red-100";
              if (status?.type === "absent") bgColor = "bg-yellow-100";
              if (status?.type === "custom") bgColor = "bg-blue-100";
              
              return (
                <div
                  key={date.toISOString()}
                  className={`aspect-square flex items-center justify-center rounded-md text-sm transition-all ${bgColor} ${isToday ? "ring-2 ring-primary font-bold" : ""} hover:opacity-80 cursor-pointer`}
                  title={status?.label}
                >
                  {date.getDate()}
                </div>
              );
            })}
          </div>

          <div className="flex gap-2 flex-wrap text-xs">
            <div className="flex items-center gap-1">
              <div className="w-3 h-3 rounded bg-green-100" />
              <span>Работа</span>
            </div>
            <div className="flex items-center gap-1">
              <div className="w-3 h-3 rounded bg-orange-100" />
              <span>Отпуск</span>
            </div>
            <div className="flex items-center gap-1">
              <div className="w-3 h-3 rounded bg-red-100" />
              <span>Больничный</span>
            </div>
            <div className="flex items-center gap-1">
              <div className="w-3 h-3 rounded bg-yellow-100" />
              <span>Прогул</span>
            </div>
            <div className="flex items-center gap-1">
              <div className="w-3 h-3 rounded bg-gray-100" />
              <span>Выходной</span>
            </div>
          </div>
        </div>

        {/* ИСКЛЮЧЕНИЯ */}
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="font-semibold text-sm flex items-center gap-2">
              📋 Исключения
            </h3>
            <Button size="sm" onClick={() => setExceptionDialog(true)} className="gap-2">
              <IconPlus className="h-4 w-4" />
              Добавить исключение
            </Button>
          </div>

          {exceptions.length === 0 ? (
            <div className="text-center py-6 text-muted-foreground text-sm">
              Нет исключений
            </div>
          ) : (
            <div className="space-y-2">
              {exceptions.map((exception) => (
                <div key={exception.id} className="flex items-center justify-between p-3 bg-muted/30 rounded-lg">
                  <div className="flex items-center gap-3">
                    <Badge className={EXCEPTION_TYPES[exception.type].color}>
                      {EXCEPTION_TYPES[exception.type].label}
                    </Badge>
                    <div>
                      <p className="font-medium text-sm">
                        {new Date(exception.date).toLocaleDateString('ru')}
                        {exception.endDate && ` - ${new Date(exception.endDate).toLocaleDateString('ru')}`}
                      </p>
                      {exception.reason && (
                        <p className="text-xs text-muted-foreground">{exception.reason}</p>
                      )}
                    </div>
                  </div>
                  <Button
                    size="icon"
                    variant="ghost"
                    onClick={() => handleDeleteException(exception.id!)}
                    className="h-8 w-8"
                  >
                    <IconTrash className="h-4 w-4 text-red-500" />
                  </Button>
                </div>
              ))}
            </div>
          )}
        </div>
      </CardContent>

      {/* ДИАЛОГ ДОБАВЛЕНИЯ ИСКЛЮЧЕНИЯ */}
      <Dialog open={exceptionDialog} onOpenChange={setExceptionDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Добавить исключение</DialogTitle>
            <DialogDescription>
              Укажите период и причину отсутствия или изменения графика
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label>Тип</Label>
              <Select value={exceptionForm.type} onValueChange={(value: any) => setExceptionForm({ ...exceptionForm, type: value })}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {Object.entries(EXCEPTION_TYPES).map(([key, value]) => (
                    <SelectItem key={key} value={key}>
                      {value.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>Дата начала</Label>
                <Input
                  type="date"
                  value={exceptionForm.date}
                  onChange={(e) => setExceptionForm({ ...exceptionForm, date: e.target.value })}
                />
              </div>
              <div className="space-y-2">
                <Label>Дата окончания (опц.)</Label>
                <Input
                  type="date"
                  value={exceptionForm.endDate}
                  onChange={(e) => setExceptionForm({ ...exceptionForm, endDate: e.target.value })}
                />
              </div>
            </div>
            <div className="space-y-2">
              <Label>Причина (опц.)</Label>
              <Textarea
                value={exceptionForm.reason}
                onChange={(e) => setExceptionForm({ ...exceptionForm, reason: e.target.value })}
                placeholder="Укажите причину..."
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setExceptionDialog(false)}>
              Отмена
            </Button>
            <Button onClick={handleAddException}>
              Добавить
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </Card>
  );
}
