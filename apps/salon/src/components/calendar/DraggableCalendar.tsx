"use client";

import { useState, useMemo } from "react";
import { format, startOfWeek, addDays, isSameDay, parseISO } from "date-fns";
import { ru } from "date-fns/locale";
import { 
  DndContext, 
  DragEndEvent, 
  DragStartEvent,
  DragOverlay,
  useSensor,
  useSensors,
  PointerSensor,
  KeyboardSensor,
  closestCenter
} from "@dnd-kit/core";
import { CSS } from "@dnd-kit/utilities";
import { useDraggable, useDroppable } from "@dnd-kit/core";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Clock, User, ChevronLeft, ChevronRight } from "lucide-react";
import { cn } from "@/lib/utils";

interface Employee {
  id: string;
  name: string;
  position: string;
}

interface Service {
  id: string;
  name: string;
  duration: number;
  price: number;
}

interface Customer {
  id: string;
  name: string;
  phone: string;
}

interface Appointment {
  id: string;
  date: string; // ISO string
  status: string;
  employee: Employee;
  service: Service;
  user: Customer;
  notes?: string;
}

interface DraggableCalendarProps {
  appointments: Appointment[];
  employees: Employee[];
  onAppointmentMove: (appointmentId: string, newDate: string, newEmployeeId: string) => Promise<void>;
  onAppointmentClick?: (appointment: Appointment) => void;
}

// Временные слоты (с 9:00 до 21:00 с шагом 30 минут)
const TIME_SLOTS = Array.from({ length: 24 }, (_, i) => {
  const hour = Math.floor(9 + i * 0.5);
  const minute = (i % 2) * 30;
  return `${hour.toString().padStart(2, '0')}:${minute.toString().padStart(2, '0')}`;
});

// Статусы и их цвета
const STATUS_COLORS = {
  PENDING: "bg-yellow-100 dark:bg-yellow-900/20 border-yellow-300 dark:border-yellow-700 text-yellow-800 dark:text-yellow-300",
  CONFIRMED: "bg-blue-100 dark:bg-blue-900/20 border-blue-300 dark:border-blue-700 text-blue-800 dark:text-blue-300",
  COMPLETED: "bg-emerald-100 dark:bg-emerald-900/20 border-emerald-300 dark:border-emerald-700 text-emerald-800 dark:text-emerald-300",
  CANCELLED: "bg-gray-100 dark:bg-gray-800 border-gray-300 dark:border-gray-600 text-gray-600 dark:text-gray-400",
  NO_SHOW: "bg-red-100 dark:bg-red-900/20 border-red-300 dark:border-red-700 text-red-800 dark:text-red-300",
};

const STATUS_LABELS = {
  PENDING: "Ожидает",
  CONFIRMED: "Подтверждено",
  COMPLETED: "Завершено",
  CANCELLED: "Отменено",
  NO_SHOW: "Не явился",
};

// Компонент перетаскиваемой записи
function DraggableAppointment({ appointment, onClick }: { appointment: Appointment; onClick?: () => void }) {
  const { attributes, listeners, setNodeRef, transform, isDragging } = useDraggable({
    id: appointment.id,
    data: { appointment }
  });

  const style = transform ? {
    transform: CSS.Transform.toString(transform),
    zIndex: isDragging ? 50 : 1,
  } : undefined;

  const duration = appointment.service.duration;
  const heightInPixels = (duration / 30) * 40; // 40px за каждые 30 минут

  return (
    <div
      ref={setNodeRef}
      style={{ ...style, height: `${heightInPixels}px` }}
      {...listeners}
      {...attributes}
      onClick={onClick}
      className={cn(
        "absolute w-[calc(100%-8px)] mx-1 rounded-lg border-2 p-2 cursor-move transition-all",
        "hover:shadow-lg hover:scale-[1.02]",
        isDragging && "opacity-50 shadow-2xl",
        STATUS_COLORS[appointment.status as keyof typeof STATUS_COLORS] || STATUS_COLORS.PENDING
      )}
    >
      <div className="flex flex-col gap-1 text-xs">
        <div className="font-semibold truncate">{appointment.user.name}</div>
        <div className="truncate opacity-90">{appointment.service.name}</div>
        <div className="flex items-center gap-1 opacity-75">
          <Clock className="w-3 h-3" />
          <span>{duration} мин</span>
        </div>
      </div>
    </div>
  );
}

// Компонент ячейки (куда можно бросить запись)
function DroppableCell({ 
  employeeId, 
  timeSlot, 
  date,
  children 
}: { 
  employeeId: string; 
  timeSlot: string; 
  date: Date;
  children?: React.ReactNode;
}) {
  const dropId = `${employeeId}-${format(date, 'yyyy-MM-dd')}-${timeSlot}`;
  const { setNodeRef, isOver } = useDroppable({
    id: dropId,
    data: { employeeId, timeSlot, date }
  });

  return (
    <div
      ref={setNodeRef}
      className={cn(
        "relative h-20 border-b border-gray-200 dark:border-gray-700 transition-colors",
        isOver && "bg-blue-50 dark:bg-blue-900/20"
      )}
    >
      {children}
    </div>
  );
}

export function DraggableCalendar({ 
  appointments, 
  employees, 
  onAppointmentMove,
  onAppointmentClick 
}: DraggableCalendarProps) {
  const [currentDate, setCurrentDate] = useState(new Date());
  const [activeId, setActiveId] = useState<string | null>(null);
  const [isDraggingItem, setIsDraggingItem] = useState<Appointment | null>(null);

  const sensors = useSensors(
    useSensor(PointerSensor, {
      activationConstraint: {
        distance: 8, // 8px движения для начала drag
      },
    }),
    useSensor(KeyboardSensor)
  );

  // Неделя для отображения
  const weekDays = useMemo(() => {
    const start = startOfWeek(currentDate, { locale: ru });
    return Array.from({ length: 7 }, (_, i) => addDays(start, i));
  }, [currentDate]);

  // Группировка записей по дням и сотрудникам
  const appointmentsByDayAndEmployee = useMemo(() => {
    const grouped: Record<string, Record<string, Appointment[]>> = {};
    
    appointments.forEach(apt => {
      const aptDate = parseISO(apt.date);
      const dayKey = format(aptDate, 'yyyy-MM-dd');
      const empId = apt.employee.id;
      
      if (!grouped[dayKey]) grouped[dayKey] = {};
      if (!grouped[dayKey][empId]) grouped[dayKey][empId] = [];
      
      grouped[dayKey][empId].push(apt);
    });

    return grouped;
  }, [appointments]);

  const handleDragStart = (event: DragStartEvent) => {
    setActiveId(event.active.id as string);
    const appointment = appointments.find(apt => apt.id === event.active.id);
    setIsDraggingItem(appointment || null);
  };

  const handleDragEnd = async (event: DragEndEvent) => {
    const { active, over } = event;
    
    setActiveId(null);
    setIsDraggingItem(null);

    if (!over) return;

    const appointmentId = active.id as string;
    const dropData = over.data.current as { employeeId: string; timeSlot: string; date: Date };
    
    if (!dropData) return;

    // Создаем новую дату с временем из слота
    const [hours, minutes] = dropData.timeSlot.split(':').map(Number);
    const newDate = new Date(dropData.date);
    newDate.setHours(hours, minutes, 0, 0);

    // Вызываем обработчик
    await onAppointmentMove(appointmentId, newDate.toISOString(), dropData.employeeId);
  };

  // Вычисление позиции записи в ячейке
  const getAppointmentPosition = (appointment: Appointment) => {
    const aptDate = parseISO(appointment.date);
    const hours = aptDate.getHours();
    const minutes = aptDate.getMinutes();
    
    // Начало дня в календаре - 9:00
    const startHour = 9;
    const minutesFromStart = (hours - startHour) * 60 + minutes;
    
    // 40px за каждые 30 минут
    const topInPixels = (minutesFromStart / 30) * 40;
    
    return topInPixels;
  };

  const goToPreviousWeek = () => {
    setCurrentDate(prev => addDays(prev, -7));
  };

  const goToNextWeek = () => {
    setCurrentDate(prev => addDays(prev, 7));
  };

  const goToToday = () => {
    setCurrentDate(new Date());
  };

  return (
    <div className="space-y-4">
      {/* Навигация */}
      <Card>
        <div className="p-4 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={goToPreviousWeek}
              className="h-9"
            >
              <ChevronLeft className="w-4 h-4" />
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={goToToday}
              className="h-9"
            >
              Сегодня
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={goToNextWeek}
              className="h-9"
            >
              <ChevronRight className="w-4 h-4" />
            </Button>
          </div>
          
          <div className="text-lg font-semibold text-gray-900 dark:text-white">
            {format(weekDays[0], 'd MMMM', { locale: ru })} - {format(weekDays[6], 'd MMMM yyyy', { locale: ru })}
          </div>

          <div className="w-32" /> {/* Spacer для центрирования */}
        </div>
      </Card>

      {/* Календарь */}
      <DndContext
        sensors={sensors}
        collisionDetection={closestCenter}
        onDragStart={handleDragStart}
        onDragEnd={handleDragEnd}
      >
        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <div className="min-w-[1200px]">
              {/* Заголовок с днями недели */}
              <div className="grid grid-cols-[120px_repeat(7,1fr)] bg-gray-50 dark:bg-gray-900 border-b border-gray-200 dark:border-gray-700">
                <div className="p-3 font-medium text-sm text-gray-600 dark:text-gray-400">
                  Время / Дата
                </div>
                {weekDays.map((day) => (
                  <div
                    key={day.toISOString()}
                    className={cn(
                      "p-3 text-center border-l border-gray-200 dark:border-gray-700",
                      isSameDay(day, new Date()) && "bg-blue-50 dark:bg-blue-900/20"
                    )}
                  >
                    <div className="font-semibold text-sm text-gray-900 dark:text-white">
                      {format(day, 'EEE', { locale: ru })}
                    </div>
                    <div className="text-xs text-gray-600 dark:text-gray-400 mt-1">
                      {format(day, 'd MMM', { locale: ru })}
                    </div>
                  </div>
                ))}
              </div>

              {/* Сотрудники и их записи */}
              {employees.map((employee) => (
                <div key={employee.id} className="border-b border-gray-200 dark:border-gray-700">
                  {/* Имя сотрудника */}
                  <div className="grid grid-cols-[120px_repeat(7,1fr)] bg-gray-50 dark:bg-gray-800">
                    <div className="p-3 border-r border-gray-200 dark:border-gray-700">
                      <div className="flex items-center gap-2">
                        <User className="w-4 h-4 text-gray-400" />
                        <div>
                          <div className="font-medium text-sm text-gray-900 dark:text-white">
                            {employee.name}
                          </div>
                          <div className="text-xs text-gray-500 dark:text-gray-400">
                            {employee.position}
                          </div>
                        </div>
                      </div>
                    </div>
                    {weekDays.map((day) => (
                      <div
                        key={day.toISOString()}
                        className="border-l border-gray-200 dark:border-gray-700"
                      />
                    ))}
                  </div>

                  {/* Временные слоты */}
                  <div className="grid grid-cols-[120px_repeat(7,1fr)]">
                    {/* Время */}
                    <div className="border-r border-gray-200 dark:border-gray-700">
                      {TIME_SLOTS.map((timeSlot) => (
                        <div
                          key={timeSlot}
                          className="h-20 border-b border-gray-200 dark:border-gray-700 p-2 text-xs text-gray-500 dark:text-gray-400"
                        >
                          {timeSlot}
                        </div>
                      ))}
                    </div>

                    {/* Дни недели */}
                    {weekDays.map((day) => (
                      <div
                        key={day.toISOString()}
                        className="border-l border-gray-200 dark:border-gray-700 relative"
                      >
                        {TIME_SLOTS.map((timeSlot) => (
                          <DroppableCell
                            key={timeSlot}
                            employeeId={employee.id}
                            timeSlot={timeSlot}
                            date={day}
                          />
                        ))}

                        {/* Записи для этого дня и сотрудника */}
                        {appointmentsByDayAndEmployee[format(day, 'yyyy-MM-dd')]?.[employee.id]?.map((appointment) => (
                          <div
                            key={appointment.id}
                            style={{ top: `${getAppointmentPosition(appointment)}px` }}
                            className="absolute"
                          >
                            <DraggableAppointment
                              appointment={appointment}
                              onClick={() => onAppointmentClick?.(appointment)}
                            />
                          </div>
                        ))}
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </Card>

        {/* Drag Overlay */}
        <DragOverlay>
          {activeId && isDraggingItem && (
            <div className="w-48 opacity-90">
              <DraggableAppointment appointment={isDraggingItem} />
            </div>
          )}
        </DragOverlay>
      </DndContext>

      {/* Легенда */}
      <Card>
        <div className="p-4">
          <div className="text-sm font-medium text-gray-700 dark:text-gray-300 mb-3">
            Статусы записей:
          </div>
          <div className="flex flex-wrap gap-3">
            {Object.entries(STATUS_LABELS).map(([status, label]) => (
              <div key={status} className="flex items-center gap-2">
                <div className={cn(
                  "w-4 h-4 rounded border-2",
                  STATUS_COLORS[status as keyof typeof STATUS_COLORS]
                )} />
                <span className="text-sm text-gray-600 dark:text-gray-400">
                  {label}
                </span>
              </div>
            ))}
          </div>
        </div>
      </Card>
    </div>
  );
}
