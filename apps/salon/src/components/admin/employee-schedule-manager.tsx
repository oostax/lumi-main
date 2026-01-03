"use client";

import React, { useState, useEffect, useMemo, useCallback, useImperativeHandle, forwardRef, useRef } from 'react';
import { toast } from "sonner";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { 
  IconTrash, 
  IconPlus, 
  IconClock, 
  IconCalendar,
  IconBuildingStore,
  IconCheck,
  IconX,
  IconCircleOff,
  IconCircleCheck
} from "@tabler/icons-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";
import { motion, AnimatePresence } from "framer-motion";
import { Icons } from "@/components/ui/icons";
import axios from 'axios';
import { cn } from '@/lib/utils';
import { ScrollArea } from '@/components/ui/scroll-area';
import { useRouter } from 'next/navigation';

// Working hours data structure
export interface Break {
  start: string;
  end: string;
}

export interface DaySchedule {
  enabled: boolean;
  start: string;
  end: string;
  hasBreaks: boolean;
  breaks: Break[];
}

export interface WorkingHours {
  regularHours: {
    [key: string]: DaySchedule;
  };
  exceptions?: Exception[]; // Add exceptions to WorkingHours
}

export interface Exception {
  date: string; // ISO date string format (YYYY-MM-DD)
  dayOfWeek: number; // 0-6 for Monday-Sunday
  enabled: boolean;
  start?: string;
  end?: string;
  hasBreaks?: boolean;
  breaks?: Break[];
}

interface WorkSchedule {
  id: string;
  employeeId: string;
  salonId: string;
  dayOfWeek: number;
  startTime: string;
  endTime: string;
}

interface Salon {
  id: string;
  name: string;
  address: string;
  isPrimary?: boolean;
}

interface EmployeeScheduleManagerProps {
  employeeId: string;
  salonId?: string;
  mode?: 'temporary' | 'edit';
  tempSalonIds?: string[];
  onScheduleSaved?: (employeeId: string, salonId: string, workingHours: WorkingHours, isValid?: boolean) => void;
}

// Экспортируем интерфейс для ref
export interface EmployeeScheduleManagerRef {
  isValid: () => boolean;
  getSchedule: () => Record<string, WorkingHours>;
  hasScheduleErrors: () => boolean;
}

const dayNames = [
  "Понедельник",
  "Вторник",
  "Среда",
  "Четверг",
  "Пятница",
  "Суббота",
  "Воскресенье"
];

const DAY_NAMES = {
  0: "Понедельник",
  1: "Вторник",
  2: "Среда",
  3: "Четверг",
  4: "Пятница",
  5: "Суббота",
  6: "Воскресенье",
};

const DEFAULT_HOURS: WorkingHours = {
  regularHours: {}
};

const workScheduleSchema = z.object({
  salonId: z.string().min(1, "Выберите салон"),
  dayOfWeek: z.string(),
  startTime: z.string().regex(/^([01]\d|2[0-3]):([0-5]\d)$/, "Формат времени должен быть HH:MM"),
  endTime: z.string().regex(/^([01]\d|2[0-3]):([0-5]\d)$/, "Формат времени должен быть HH:MM"),
}).refine(data => {
  const start = data.startTime.split(":").map(Number);
  const end = data.endTime.split(":").map(Number);
  
  const startMinutes = start[0] * 60 + start[1];
  const endMinutes = end[0] * 60 + end[1];
  
  return startMinutes < endMinutes;
}, {
  message: "Время начала должно быть раньше времени окончания",
  path: ["endTime"]
});

type FormValues = z.infer<typeof workScheduleSchema>;

// Переделываем компонент с использованием forwardRef
const EmployeeScheduleManager = forwardRef<EmployeeScheduleManagerRef, EmployeeScheduleManagerProps>(({ 
  employeeId, 
  salonId, 
  mode = 'edit',
  tempSalonIds = [],
  onScheduleSaved
}, ref) => {
  const router = useRouter();
  const isTemporaryMode = mode === 'temporary';
  
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [salons, setSalons] = useState<{ id: string; name: string }[]>([]);
  const [selectedSalonId, setSelectedSalonId] = useState<string | null>(salonId || null);
  const [workingHours, setWorkingHours] = useState<WorkingHours>({ regularHours: {} });
  
  // Для хранения отдельных расписаний для каждого салона
  const [salonSchedules, setSalonSchedules] = useState<Record<string, WorkingHours>>({});
  // Для хранения всех расписаний при редактировании
  const [allEmployeeSalonSchedules, setAllEmployeeSalonSchedules] = useState<Record<string, WorkingHours>>({});
  // Для хранения времени работы салонов
  const [salonWorkingHours, setSalonWorkingHours] = useState<Record<string, Record<string, unknown>>>({});
  // Для отслеживания, какие часы работы салона уже загружены
  const loadedSalonHours = useRef<Set<string>>(new Set());
  // Для отслеживания, было ли уже выполнено начальное получение всех расписаний
  const allSchedulesLoaded = useRef<boolean>(false);
  // Для отслеживания, какие расписания уже загружены
  const loadedSchedules = useRef<Set<string>>(new Set());
  
  // Интерфейс для типизации ошибок расписания
  interface DayError {
    message: string;
    type: 'overlap' | 'outOfBounds'; // Явно указываем возможные типы ошибок
    details?: string;
  }
  
  // Добавляем состояние для отслеживания ошибок
  const [scheduleErrors, setScheduleErrors] = useState<Record<string, Record<string, DayError>>>({});
  
  // For handling schedule mode (regular or exceptions)
  const [scheduleMode, setScheduleMode] = useState<"regular" | "exceptions">("regular");
  // For storing exceptions
  const [exceptions, setExceptions] = useState<Exception[]>([]);
  
  const dayMapping = [
    { id: "0", name: "Понедельник" },
    { id: "1", name: "Вторник" },
    { id: "2", name: "Среда" },
    { id: "3", name: "Четверг" },
    { id: "4", name: "Пятница" },
    { id: "5", name: "Суббота" },
    { id: "6", name: "Воскресенье" }
  ];

  // Track if we've already fetched salons
  const salonsInitialized = useRef<boolean>(false);

  // Вспомогательная функция для конвертации времени в минуты
  const timeToMinutes = (time: string): number => {
    const [hours, minutes] = time.split(':').map(Number);
    return hours * 60 + minutes;
  };

  // Функция для получения имени салона по ID
  const getSalonNameById = (id: string): string => {
    const salon = salons.find(s => s.id === id);
    return salon ? salon.name : 'Неизвестный салон';
  };

  // Функция для проверки, находится ли время работы сотрудника в пределах времени работы салона
  const isWithinSalonHours = (
    dayId: string,
    start: string,
    end: string,
    salonId: string,
  ): boolean => {
    // Если нет данных о времени работы салона, пропускаем проверку
    if (!salonWorkingHours[salonId]) {
      return true;
    }
    
    // Маппинг числовых идентификаторов дней на названия дней недели
    const dayMapping: Record<string, string> = {
      "0": "monday",
      "1": "tuesday",
      "2": "wednesday",
      "3": "thursday",
      "4": "friday",
      "5": "saturday",
      "6": "sunday"
    };
    
    // Получаем название дня недели
    const dayName = dayMapping[dayId];
    
    // Если нет данных о рабочих часах для этого дня, пропускаем проверку
    if (!salonWorkingHours[salonId][dayName]) {
      return true;
    }
    
    const salonHours = salonWorkingHours[salonId][dayName] as Record<string, any>;
    
    // Если у салона отключен этот день, сотрудник не может работать
    // Проверяем два возможных формата: isOpen или enabled
    if ((salonHours.isOpen === false) || (salonHours.enabled === false)) {
      return false;
    }
    
    // Конвертируем время в минуты для сравнения
    const employeeStart = timeToMinutes(start);
    const employeeEnd = timeToMinutes(end);
    
    // Обрабатываем оба возможных формата: opening/closing или start/end
    const salonStart = timeToMinutes(salonHours.opening || salonHours.start);
    const salonEnd = timeToMinutes(salonHours.closing || salonHours.end);
    
    // Добавляем небольшой допуск (1 минута) для сравнения граничных значений
    const isValid = (employeeStart >= salonStart && employeeEnd <= salonEnd);
    
    return isValid;
  };

  // Функция для проверки пересечений времени
  const checkTimeOverlap = (
    dayId: string, 
    start: string, 
    end: string, 
    currentSalonId: string, 
    isEnabled: boolean
  ): boolean => {
    if (!isEnabled) return false; // Если день выключен, пересечений нет
    
    const schedulesToCheck = isTemporaryMode ? salonSchedules : allEmployeeSalonSchedules;
    
    // Если нет данных о расписаниях или меньше двух записей, пересечений быть не может
    if (!schedulesToCheck || Object.keys(schedulesToCheck).length <= 1) {
      // Очищаем ошибку пересечения для этого дня, если она существует
      if (scheduleErrors[currentSalonId]?.[dayId]?.type === 'overlap') {
        setScheduleErrors(prev => {
          const newErrors = { ...prev };
          if (newErrors[currentSalonId]) {
            const { [dayId]: _, ...rest } = newErrors[currentSalonId];
            newErrors[currentSalonId] = rest;
            
            // Если больше нет ошибок для этого салона, удаляем запись салона
            if (Object.keys(newErrors[currentSalonId]).length === 0) {
              delete newErrors[currentSalonId];
            }
          }
          return newErrors;
        });
      }
      
      return false;
    }
    
    // Начальное и конечное время в минутах для текущего расписания
    const currentStart = timeToMinutes(start);
    const currentEnd = timeToMinutes(end);
    
    let hasOverlap = false;
    
    // Перебираем все расписания и ищем пересечения
    for (const [schedSalonId, schedule] of Object.entries(schedulesToCheck)) {
      // Пропускаем текущий салон и пустые расписания
      if (schedSalonId === currentSalonId || !schedule || !schedule.regularHours) {
        continue;
      }
      
      // Проверяем день в другом салоне
      const otherDayData = schedule.regularHours[dayId];
      if (!otherDayData || !otherDayData.enabled) {
        continue; // Пропускаем неактивные дни
      }
      
      // Конвертируем время в минуты для удобства сравнения
      const otherStart = timeToMinutes(otherDayData.start);
      const otherEnd = timeToMinutes(otherDayData.end);
      
      // Проверяем пересечение диапазонов времени
      if (
        (currentStart >= otherStart && currentStart < otherEnd) || // Начало текущего периода внутри другого
        (currentEnd > otherStart && currentEnd <= otherEnd) ||     // Конец текущего периода внутри другого
        (currentStart <= otherStart && currentEnd >= otherEnd)     // Текущий период полностью содержит другой
      ) {
        // Есть пересечение
        const salonName = getSalonNameById(schedSalonId);
        const errorMessage = `Пересечение с расписанием в салоне ${salonName}`;
        const errorDetails = `Ваше время: ${start}-${end}, время в другом салоне: ${otherDayData.start}-${otherDayData.end}`;
        
        // Добавляем ошибку пересечения для этого дня
        setScheduleErrors(prev => {
          const newErrors = { ...prev };
          if (!newErrors[currentSalonId]) {
            newErrors[currentSalonId] = {};
          }
          
          newErrors[currentSalonId][dayId] = {
            type: 'overlap',
            message: errorMessage,
            details: errorDetails
          };
          
          return newErrors;
        });
        
        hasOverlap = true;
        break;
      }
    }
    
    // Если пересечений нет, очищаем ошибку пересечения для этого дня
    if (!hasOverlap && scheduleErrors[currentSalonId]?.[dayId]?.type === 'overlap') {
      setScheduleErrors(prev => {
        const newErrors = { ...prev };
        if (newErrors[currentSalonId]) {
          const { [dayId]: _, ...rest } = newErrors[currentSalonId];
          newErrors[currentSalonId] = rest;
          
          // Если больше нет ошибок для этого салона, удаляем запись салона
          if (Object.keys(newErrors[currentSalonId]).length === 0) {
            delete newErrors[currentSalonId];
          }
        }
        return newErrors;
      });
    }
    
    return hasOverlap;
  };
  
  // Fetch salons for the employee
  const fetchSalonsForEmployee = async () => {
    if (salonsInitialized.current) {
      return;
    }
    
    if (isTemporaryMode) {
      try {
        const { data } = await axios.get('/api/salons');
        if (data && Array.isArray(data)) {
          const filteredSalons = data
            .filter(salon => tempSalonIds.includes(salon.id))
            .map(salon => ({
              id: salon.id,
              name: salon.name
            }));
          
          setSalons(filteredSalons);
          
          // Select the first salon if none is selected
          if (filteredSalons.length > 0 && !selectedSalonId) {
            setSelectedSalonId(filteredSalons[0].id);
          }
        }
        
        // Mark as initialized
        salonsInitialized.current = true;
      } catch (error) {
        toast.error('Ошибка при загрузке салонов');
      }
    } else {
      // In edit mode, fetch from the employee's salons
      try {
        const { data } = await axios.get(`/api/employees/${employeeId}/salons`);
        if (data && Array.isArray(data)) {
          // Properly extract salon information from the API response
          const mappedSalons = data.map(employeeSalon => ({
            id: employeeSalon.salon.id,
            name: employeeSalon.salon.name
          }));
          
          setSalons(mappedSalons);
          
          // If no salon is selected yet, select the first one
          if (mappedSalons.length > 0 && !selectedSalonId) {
            setSelectedSalonId(mappedSalons[0].id);
          }
        }
        
        // Mark as initialized
        salonsInitialized.current = true;
      } catch (error) {
        console.error('Error loading employee salons:', error);
        toast.error('Ошибка при загрузке салонов сотрудника');
      }
    }
  };

  // Fetch schedules for all salons associated with the employee
  const fetchAllSchedules = async () => {
    if (isTemporaryMode) return;

    if (allSchedulesLoaded.current) {
      return;
    }

    allSchedulesLoaded.current = true;

    try {
      // Fetch schedules for each salon
      const schedulePromises = salons.map(async salon => {
        // Skip if already loaded
        if (!loadedSchedules.current.has(`${employeeId}_${salon.id}`)) {
          // Fetch regular schedule
          const regularScheduleResponse = await axios.get(`/api/employees/${employeeId}/schedule?salonId=${salon.id}`);
          const regularScheduleData = regularScheduleResponse.data.workingHours || {};
          
          // Fetch exceptions
          const exceptionsResponse = await axios.get(`/api/employees/${employeeId}/schedule/exceptions?salonId=${salon.id}`);
          const exceptionsData = exceptionsResponse.data.exceptions || [];
          
          // Combine regular schedule with exceptions
          const combinedSchedule: WorkingHours = {
            regularHours: regularScheduleData.regularHours || {},
            exceptions: exceptionsData
          };
          
          // Mark as loaded
          loadedSchedules.current.add(`${employeeId}_${salon.id}`);
          
          return { salonId: salon.id, schedule: combinedSchedule };
        }
        return null;
      });

      const loadedData = await Promise.all(schedulePromises);
      const filteredData = loadedData.filter(Boolean);
      
      // Update all schedules
      const newSchedules = filteredData.reduce((acc, item) => {
        if (item) {
          acc[item.salonId] = item.schedule;
        }
        return acc;
      }, { ...allEmployeeSalonSchedules });
      
      setAllEmployeeSalonSchedules(newSchedules);
      
      // If selectedSalonId exists, update the working hours for the selected salon
      if (selectedSalonId && newSchedules[selectedSalonId]) {
        setWorkingHours(newSchedules[selectedSalonId]);
        setExceptions(newSchedules[selectedSalonId].exceptions || []);
      }
    } catch (error) {
      toast.error('Ошибка при загрузке расписаний');
    }
  };

  // Fetch schedule for a specific salon
  const fetchSchedule = async (salonId: string = selectedSalonId || '') => {
    if (!salonId || !employeeId) return;

    // Check if this schedule has already been loaded
    if (loadedSchedules.current.has(`${employeeId}_${salonId}`)) {
      // If already loaded in salonSchedules, use that
      if (salonSchedules[salonId]) {
        setWorkingHours(salonSchedules[salonId]);
        // Set exceptions if they exist in the loaded schedule
        if (salonSchedules[salonId].exceptions) {
          setExceptions(salonSchedules[salonId].exceptions || []);
        }
        return;
      }
    }

    setLoading(true);
    try {
      // Fetch regular schedule
      const regularScheduleResponse = await axios.get(`/api/employees/${employeeId}/schedule?salonId=${salonId}`);
      const regularScheduleData = regularScheduleResponse.data.workingHours || {};
      
      // Fetch exceptions
      const exceptionsResponse = await axios.get(`/api/employees/${employeeId}/schedule/exceptions?salonId=${salonId}`);
      const exceptionsData = exceptionsResponse.data.exceptions || [];
      
      // Combine regular schedule with exceptions
      const combinedSchedule: WorkingHours = {
        regularHours: regularScheduleData.regularHours || {},
        exceptions: exceptionsData
      };

      // Mark this schedule as loaded
      loadedSchedules.current.add(`${employeeId}_${salonId}`);
      
      // Update the current working hours
      setWorkingHours(combinedSchedule);
      
      // Set exceptions from the loaded schedule
      setExceptions(exceptionsData);
      
      // Store in salon schedules
      setSalonSchedules(prev => ({
        ...prev,
        [salonId]: combinedSchedule
      }));
      
      // If in edit mode, also store in all employee salon schedules
      if (!isTemporaryMode) {
        setAllEmployeeSalonSchedules(prev => ({
          ...prev,
          [salonId]: combinedSchedule
        }));
      }
    } catch (error) {
      console.error('Ошибка при получении расписания:', error);
      toast.error('Не удалось загрузить расписание');
    } finally {
      setLoading(false);
    }
  };
  
  // Initialize default schedule with all days
  const initializeDefaultSchedule = () => {
    const defaultSchedule: WorkingHours = {
      regularHours: {}
    };
    
    // Create default schedule for all days
    dayMapping.forEach(day => {
      defaultSchedule.regularHours[day.id] = {
        enabled: false,
        start: "09:00",
        end: "18:00",
        hasBreaks: false,
        breaks: []
      };
    });
    
    if (isTemporaryMode && selectedSalonId) {
      // В режиме временного создания сохраняем расписание для конкретного салона
      setSalonSchedules(prev => ({
        ...prev,
        [selectedSalonId]: defaultSchedule
      }));
    }
    
    setWorkingHours(defaultSchedule);
  };

  // Загрузка времени работы салона
  const fetchSalonWorkingHours = async (salonId: string) => {
    // Если часы работы для этого салона уже загружены, не загружаем повторно
    if (loadedSalonHours.current.has(salonId)) {
      return;
    }
    
    try {
      const response = await axios.get(`/api/salons/${salonId}/hours`);
      if (response.data && response.data.workingHours) {
        // Преобразуем формат часов работы салона к единому виду
        const normalizedHours: Record<string, unknown> = {};
        
        Object.entries(response.data.workingHours).forEach(([day, data]: [string, any]) => {
          normalizedHours[day] = {
            enabled: data.isOpen !== undefined ? data.isOpen : data.enabled,
            start: data.opening !== undefined ? data.opening : data.start,
            end: data.closing !== undefined ? data.closing : data.end
          };
        });
        
        setSalonWorkingHours(prev => ({
          ...prev,
          [salonId]: normalizedHours
        }));
        
        // Отмечаем, что часы работы для этого салона загружены
        loadedSalonHours.current.add(salonId);
      }
    } catch (error) {
      console.error(`Ошибка при загрузке времени работы салона ${salonId}:`, error);
    }
  };

  // Effect для загрузки времени работы салонов
  useEffect(() => {
    // Проверяем, есть ли что загружать
    if (!salons.length && !tempSalonIds.length) return;
    if (loading) return;
    
    const loadSalonHours = async () => {
      const salonIds = isTemporaryMode ? tempSalonIds : salons.map(s => s.id);
      
      // Фильтруем только те салоны, для которых нет данных
      const salonsToLoad = salonIds.filter(id => id && !loadedSalonHours.current.has(id));
      
      if (salonsToLoad.length === 0) {
        return;
      }
      
      for (const sid of salonsToLoad) {
        await fetchSalonWorkingHours(sid);
      }
    };
    
    loadSalonHours();
  }, [salons.length, tempSalonIds.length, isTemporaryMode, loading]);

  // Effect to fetch salons when component mounts
  useEffect(() => {
    fetchSalonsForEmployee();
  }, [employeeId, tempSalonIds]);
  
  // Effect to fetch all schedules after salons are loaded
  useEffect(() => {
    // Запускаем fetchAllSchedules только если:
    // 1. Не временный режим
    // 2. Есть салоны для проверки
    // 3. Не выполняется сейчас загрузка
    // 4. Еще не выполнялась полная загрузка всех расписаний
    if (!isTemporaryMode && salons.length > 0 && !loading && !allSchedulesLoaded.current) {
      fetchAllSchedules();
    }
  }, [isTemporaryMode, salons.length, loading]);

  // Effect to fetch schedules when salon changes
  useEffect(() => {
    if (selectedSalonId) {
      if (isTemporaryMode) {
        // Для режима создания, используем сохраненное расписание или создаем новое
        if (salonSchedules[selectedSalonId]) {
          setWorkingHours(salonSchedules[selectedSalonId]);
        } else {
          initializeDefaultSchedule();
        }
      } else {
        // Предотвращаем повторные запросы при переключении салонов
        // Загружаем только если данные еще не загружены
        const scheduleKey = `${employeeId}-${selectedSalonId}`;
        if (!loadedSchedules.current.has(scheduleKey) || !allEmployeeSalonSchedules[selectedSalonId]) {
          fetchSchedule();
        } else {
          setWorkingHours(allEmployeeSalonSchedules[selectedSalonId]);
        }
      }
    }
  }, [selectedSalonId, isTemporaryMode]);

  // Handle salon selection
  const handleSalonChange = (value: string) => {
    if (isTemporaryMode && selectedSalonId) {
      // Сохраняем текущее расписание для текущего салона перед переключением
      setSalonSchedules(prev => ({
        ...prev,
        [selectedSalonId]: workingHours
      }));
    }
    
    // Полностью очищаем ошибки при переключении салона
    setScheduleErrors({});
    
    setSelectedSalonId(value);
    
    // После переключения салона запускаем отложенную валидацию
    setTimeout(() => {
      debouncedValidateAllSalons();
    }, 100);
  };
  
  // Проверка на наличие ошибок в расписании
  const hasScheduleErrors = useMemo(() => {
    // Проверка ошибок для текущего выбранного салона
    const hasSalonErrors = selectedSalonId && 
      scheduleErrors[selectedSalonId] && 
      Object.keys(scheduleErrors[selectedSalonId]).length > 0;
    
    // Проверяем, есть ли салоны с не пустыми объектами ошибок
    const hasAnyErrors = Object.keys(scheduleErrors).some(salonId => 
      scheduleErrors[salonId] && Object.keys(scheduleErrors[salonId]).length > 0
    );
    
    return {
      current: hasSalonErrors,
      any: hasAnyErrors,
      check: () => hasAnyErrors
    };
  }, [scheduleErrors, selectedSalonId]);

  // Функция для очистки пустых объектов ошибок салонов
  const cleanEmptySalonErrors = useCallback(() => {
    let hasChanged = false;
    
    setScheduleErrors(prev => {
      const newErrors = { ...prev };
      
      // Удаляем салоны с пустыми объектами ошибок
      Object.keys(newErrors).forEach(salonId => {
        if (Object.keys(newErrors[salonId]).length === 0) {
          delete newErrors[salonId];
          hasChanged = true;
        }
      });
      
      // Возвращаем предыдущее состояние, если изменений нет
      return hasChanged ? newErrors : prev;
    });
  }, []);

  // Вызываем очистку пустых ошибок только при первом рендере
  // и после явных изменений ошибок, а не автоматически при каждом изменении
  useEffect(() => {
    // Запускаем очистку только при монтировании компонента
    cleanEmptySalonErrors();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);  // Пустой массив зависимостей означает, что эффект запустится только при монтировании

  // Функция для безопасной очистки ошибок, которая может вызываться из обработчиков событий
  const safeCleanErrors = useCallback(() => {
    // Запускаем очистку в микрозадаче, чтобы избежать проблем с батчингом React
    setTimeout(() => {
      cleanEmptySalonErrors();
    }, 0);
  }, [cleanEmptySalonErrors]);

  // Вызываем очистку после явного обновления ошибок
  useEffect(() => {
    if (selectedSalonId) {
      safeCleanErrors();
    }
  }, [selectedSalonId, safeCleanErrors]);

  // Экспортируем состояние наличия ошибок для родительского компонента
  useEffect(() => {
    if (isTemporaryMode && onScheduleSaved) {
      // Передаем информацию о состоянии ошибок в родительский компонент
      const isValid = !hasScheduleErrors.any;
      
      // Используем тот же метод, что и для сохранения расписания, но добавляем флаг валидности
      if (selectedSalonId) {
        onScheduleSaved(employeeId, selectedSalonId, workingHours, isValid);
      }
    }
  }, [hasScheduleErrors.any, workingHours, selectedSalonId]);

  // Экспортируем функцию для проверки валидности расписания
  useImperativeHandle(ref, () => ({
    isValid: () => !hasScheduleErrors.any,
    getSchedule: () => salonSchedules,
    hasScheduleErrors: hasScheduleErrors.check
  }), [hasScheduleErrors, salonSchedules]);

  // Обновить функцию toggleDay для использования отложенной валидации
  const toggleDay = (dayId: string) => {
    setWorkingHours(prev => {
      const updatedHours = { ...prev };
      const dayData = updatedHours.regularHours[dayId] || {
        start: "09:00",
        end: "18:00",
        hasBreaks: false,
        breaks: [],
        enabled: false // Добавляем значение по умолчанию
      };
      
      const newEnabledState = !dayData.enabled;
      
      // Всегда сначала активируем день, независимо от проверок
      updatedHours.regularHours[dayId] = {
        ...dayData,
        enabled: newEnabledState
      };
      
      // Если включаем день, проверяем возможность работы в этот день
      if (newEnabledState && selectedSalonId) {
        // Создаем объект для ошибок текущего дня
        let dayError: DayError | null = null;
        
        // Проверка пересечений с другими салонами
        const hasOverlap = checkTimeOverlap(
          dayId, 
          dayData.start, 
          dayData.end, 
          selectedSalonId, 
          newEnabledState
        );
        
        if (hasOverlap) {
          toast.warning(`Обнаружено пересечение расписания с другим салоном. Пожалуйста, измените время работы, чтобы избежать пересечений.`);
          dayError = {
            type: 'overlap',
            message: "Пересечение с расписанием в другом салоне"
          };
        }
        
        // Проверка времени работы салона
        if (!isWithinSalonHours(dayId, dayData.start, dayData.end, selectedSalonId)) {
          toast.warning(`Время работы сотрудника должно быть в пределах времени работы салона. Пожалуйста, скорректируйте время.`);
          dayError = {
            type: 'outOfBounds',
            message: "Выходит за пределы времени работы салона"
          };
        }
        
        // Обновляем состояние ошибок
        const currentSalonErrors = { ...scheduleErrors };
        if (!currentSalonErrors[selectedSalonId]) {
          currentSalonErrors[selectedSalonId] = {};
        }
        
        if (dayError) {
          currentSalonErrors[selectedSalonId][dayId] = dayError;
        } else if (currentSalonErrors[selectedSalonId]?.[dayId]) {
          delete currentSalonErrors[selectedSalonId][dayId];
          if (Object.keys(currentSalonErrors[selectedSalonId]).length === 0) {
            delete currentSalonErrors[selectedSalonId];
          }
        }
        
        setScheduleErrors(currentSalonErrors);
      } else if (!newEnabledState && selectedSalonId) {
        // Если день выключаем, удаляем связанные с ним ошибки
        const currentSalonErrors = { ...scheduleErrors };
        if (currentSalonErrors[selectedSalonId]) {
          delete currentSalonErrors[selectedSalonId][dayId];
          
          // Если больше нет ошибок для этого салона, удаляем запись салона
          if (Object.keys(currentSalonErrors[selectedSalonId]).length === 0) {
            delete currentSalonErrors[selectedSalonId];
          }
        }
        
        setScheduleErrors(currentSalonErrors);
      }
      
      // В режиме создания сразу обновляем расписание для текущего салона
      if (isTemporaryMode && selectedSalonId) {
        setSalonSchedules(prevSchedules => ({
          ...prevSchedules,
          [selectedSalonId]: updatedHours
        }));
      }
      
      return updatedHours;
    });
    
    // После изменения, запускаем отложенную валидацию
    setTimeout(() => {
      debouncedValidateAllSalons();
    }, 100);
  };
  
  // Обновить функцию updateTime для использования отложенной валидации
  const updateTime = (dayId: string, field: 'start' | 'end', value: string) => {
    setWorkingHours(prev => {
      const updatedHours = { ...prev };
      const dayData = updatedHours.regularHours[dayId] || {
        enabled: true,
        start: "09:00",
        end: "18:00",
        hasBreaks: false,
        breaks: []
      };
      
      // Создаем обновленные данные
      const updatedDayData = {
        ...dayData,
        [field]: value
      };
      
      // Обновляем данные в любом случае
      updatedHours.regularHours[dayId] = updatedDayData;
      
      // Проверяем пересечения и время работы салона, если день активен
      if (dayData.enabled && selectedSalonId) {
        const startTime = field === 'start' ? value : dayData.start;
        const endTime = field === 'end' ? value : dayData.end;
        
        // Сначала очищаем все ошибки для этого дня
        if (scheduleErrors[selectedSalonId]?.[dayId]) {
          setScheduleErrors(prev => {
            const newErrors = { ...prev };
            if (newErrors[selectedSalonId]) {
              const { [dayId]: _, ...rest } = newErrors[selectedSalonId];
              newErrors[selectedSalonId] = rest;
              
              if (Object.keys(newErrors[selectedSalonId]).length === 0) {
                delete newErrors[selectedSalonId];
              }
            }
            return newErrors;
          });
        }
        
        // Создаем объект для ошибок текущего дня
        let dayError: DayError | null = null;
        
        // Проверка пересечений с другими салонами
        const hasOverlap = checkTimeOverlap(
          dayId, 
          startTime, 
          endTime, 
          selectedSalonId, 
          true
        );
        
        if (hasOverlap) {
          dayError = {
            type: 'overlap',
            message: "Пересечение с расписанием в другом салоне"
          };
        }
        
        // Проверка времени работы салона
        if (!isWithinSalonHours(dayId, startTime, endTime, selectedSalonId)) {
          dayError = {
            type: 'outOfBounds',
            message: "Выходит за пределы времени работы салона"
          };
        }
        
        // Обновляем состояние ошибок только если есть ошибка
        if (dayError) {
          setScheduleErrors(prev => {
            const newErrors = { ...prev };
            if (!newErrors[selectedSalonId]) {
              newErrors[selectedSalonId] = {};
            }
            
            newErrors[selectedSalonId][dayId] = dayError;
            return newErrors;
          });
        }
      }
      
      // В режиме создания сразу обновляем расписание для текущего салона
      if (isTemporaryMode && selectedSalonId) {
        setSalonSchedules(prevSchedules => ({
          ...prevSchedules,
          [selectedSalonId]: updatedHours
        }));
      }
      
      return updatedHours;
    });
    
    // После изменения, запускаем отложенную валидацию
    setTimeout(() => {
      debouncedValidateAllSalons();
    }, 100);
  };
  
  // Toggle breaks for a day
  const toggleBreaks = (dayId: string) => {
    setWorkingHours(prev => {
      const updatedHours = { ...prev };
      const dayData = updatedHours.regularHours[dayId] || {
        enabled: true,
        start: "09:00",
        end: "18:00",
        hasBreaks: false,
        breaks: []
      };
      
      // If toggling on, add a default break
      let updatedBreaks = dayData.breaks;
      if (!dayData.hasBreaks && updatedBreaks.length === 0) {
        updatedBreaks = [{ start: "13:00", end: "14:00" }];
      }
      
      updatedHours.regularHours[dayId] = {
        ...dayData,
        hasBreaks: !dayData.hasBreaks,
        breaks: updatedBreaks
      };
      
      // Очищаем ошибки при изменении перерывов
      if (selectedSalonId && scheduleErrors[selectedSalonId]?.[dayId]) {
        setScheduleErrors(prev => {
          const newErrors = { ...prev };
          if (newErrors[selectedSalonId]) {
            const { [dayId]: _, ...rest } = newErrors[selectedSalonId];
            newErrors[selectedSalonId] = rest;
            
            if (Object.keys(newErrors[selectedSalonId]).length === 0) {
              delete newErrors[selectedSalonId];
            }
          }
          return newErrors;
        });
      }
      
      // После изменения перерывов, проверяем рабочее время снова
      setTimeout(() => {
        if (selectedSalonId && dayData.enabled) {
          // Проверяем ограничения по времени работы салона
          if (!isWithinSalonHours(dayId, dayData.start, dayData.end, selectedSalonId)) {
            setScheduleErrors(prev => {
              const newErrors = { ...prev };
              if (!newErrors[selectedSalonId]) {
                newErrors[selectedSalonId] = {};
              }
              
              newErrors[selectedSalonId][dayId] = {
                type: 'outOfBounds',
                message: "Выходит за пределы времени работы салона"
              };
              
              return newErrors;
            });
          }
          
          // Также проверяем пересечения
          checkTimeOverlap(dayId, dayData.start, dayData.end, selectedSalonId, true);
        }
      }, 100);
      
      // В режиме создания сразу обновляем расписание для текущего салона
      if (isTemporaryMode && selectedSalonId) {
        setSalonSchedules(prevSchedules => ({
          ...prevSchedules,
          [selectedSalonId]: updatedHours
        }));
      }
      
      return updatedHours;
    });
    
    // После изменения, запускаем отложенную валидацию
    setTimeout(() => {
      debouncedValidateAllSalons();
    }, 100);
  };
  
  // Add a break to a day
  const addBreak = (dayId: string) => {
    setWorkingHours(prev => {
      const updatedHours = { ...prev };
      const dayData = updatedHours.regularHours[dayId] || {
        enabled: true,
        start: "09:00",
        end: "18:00",
        hasBreaks: true,
        breaks: []
      };
      
      const newBreak = { start: "13:00", end: "14:00" };
      
      updatedHours.regularHours[dayId] = {
        ...dayData,
        hasBreaks: true,
        breaks: [...dayData.breaks, newBreak]
      };
      
      // В режиме создания сразу обновляем расписание для текущего салона
      if (isTemporaryMode && selectedSalonId) {
        setSalonSchedules(prevSchedules => ({
          ...prevSchedules,
          [selectedSalonId]: updatedHours
        }));
      }
      
      return updatedHours;
    });
  };
  
  // Update break time
  const updateBreakTime = (dayId: string, breakIndex: number, field: 'start' | 'end', value: string) => {
    setWorkingHours(prev => {
      const updatedHours = { ...prev };
      const dayData = updatedHours.regularHours[dayId];
      
      if (dayData && dayData.breaks && dayData.breaks[breakIndex]) {
        const updatedBreaks = [...dayData.breaks];
        updatedBreaks[breakIndex] = {
          ...updatedBreaks[breakIndex],
          [field]: value
        };
        
        updatedHours.regularHours[dayId] = {
          ...dayData,
          breaks: updatedBreaks
        };
        
        // В режиме создания сразу обновляем расписание для текущего салона
        if (isTemporaryMode && selectedSalonId) {
          setSalonSchedules(prevSchedules => ({
            ...prevSchedules,
            [selectedSalonId]: updatedHours
          }));
        }
      }
      
      return updatedHours;
    });
  };
  
  // Remove a break
  const removeBreak = (dayId: string, breakIndex: number) => {
    setWorkingHours(prev => {
      const updatedHours = { ...prev };
      const dayData = updatedHours.regularHours[dayId];
      
      if (dayData && dayData.breaks) {
        const updatedBreaks = dayData.breaks.filter((_, i) => i !== breakIndex);
        
        updatedHours.regularHours[dayId] = {
          ...dayData,
          hasBreaks: updatedBreaks.length > 0,
          breaks: updatedBreaks
        };
        
        // В режиме создания сразу обновляем расписание для текущего салона
        if (isTemporaryMode && selectedSalonId) {
          setSalonSchedules(prevSchedules => ({
            ...prevSchedules,
            [selectedSalonId]: updatedHours
          }));
        }
      }
      
      return updatedHours;
    });
  };
  
  // Save schedule for the current salon
  const saveSchedule = async () => {
    if (!employeeId || hasScheduleErrors.any) {
      toast.error('Невозможно сохранить расписание из-за ошибок');
      return;
    }
    
    setSaving(true);
    const schedulesToSave = isTemporaryMode ? salonSchedules : allEmployeeSalonSchedules;
    
    try {
      // Сохраняем все расписания, которые были изменены
      const savePromises = Object.entries(schedulesToSave).map(([salonId, schedule]) => {
        // Make sure we have up-to-date schedule data
        const currentSchedule = {
          regularHours: schedule.regularHours,
          exceptions: schedule.exceptions || exceptions
        };
        
        // Создаем промис для сохранения расписания этого салона
        return axios.post(`/api/employees/${employeeId}/schedule`, {
          salonId: salonId,
          workingHours: currentSchedule
        }).then(() => {
          // Update the all employee salon schedules state
          setAllEmployeeSalonSchedules(prev => ({
            ...prev,
            [salonId]: currentSchedule
          }));
          
          return salonId; // Возвращаем ID салона для отчетности
        });
      });
      
      // Дожидаемся выполнения всех запросов
      const savedSalons = await Promise.all(savePromises);
      
      if (savedSalons.length > 0) {
        toast.success(`Расписание успешно сохранено для ${savedSalons.length} салонов`);
      } else {
        toast.info('Нет изменений для сохранения');
      }
    } catch (error) {
      console.error('Ошибка при сохранении расписания:', error);
      toast.error('Не удалось сохранить расписание');
    } finally {
      setSaving(false);
    }
  };

  // Добавляем функцию для удаления салона из расписания
  const handleRemove = (salonId: string) => {
    setSalonSchedules(prev => {
      const updated = { ...prev };
      delete updated[salonId];
      return updated;
    });
    
    // Удаляем ошибки для этого салона
    setScheduleErrors(prev => {
      const updated = { ...prev };
      delete updated[salonId];
      return updated;
    });
  };

  // Функция принудительной очистки ошибок
  const clearAllErrors = () => {
    setScheduleErrors({});
    toast.success('Ошибки расписания очищены');
  };

  // Функция для валидации всех расписаний во всех салонах
  const validateAllSalons = useCallback(() => {
    // Берем все салоны, для которых есть расписание
    const salonsToCheck = isTemporaryMode 
      ? Object.keys(salonSchedules) 
      : Object.keys(allEmployeeSalonSchedules);
    
    // Если нет салонов для проверки, просто выходим
    if (salonsToCheck.length === 0) {
      return true;
    }
    
    // Временно сохраняем все найденные ошибки
    const allErrors: Record<string, Record<string, DayError>> = {};
    
    // Проверяем каждый салон
    for (const salonId of salonsToCheck) {
      const schedule = isTemporaryMode 
        ? salonSchedules[salonId] 
        : allEmployeeSalonSchedules[salonId];
      
      if (!schedule || !schedule.regularHours) continue;
      
      // Проверяем каждый день в расписании
      for (const [dayId, dayData] of Object.entries(schedule.regularHours)) {
        if (!dayData.enabled) continue;
        
        // Проверяем ограничения по времени работы салона
        if (!isWithinSalonHours(dayId, dayData.start, dayData.end, salonId)) {
          if (!allErrors[salonId]) {
            allErrors[salonId] = {};
          }
          
          allErrors[salonId][dayId] = {
            type: 'outOfBounds',
            message: "Выходит за пределы времени работы салона"
          };
        }
        
        // Проверяем пересечения с другими салонами
        // Это делаем только если есть более одного салона
        if (salonsToCheck.length > 1) {
          // Проверяем каждый другой салон
          for (const otherSalonId of salonsToCheck) {
            if (otherSalonId === salonId) continue;
            
            const otherSchedule = isTemporaryMode 
              ? salonSchedules[otherSalonId] 
              : allEmployeeSalonSchedules[otherSalonId];
            
            if (!otherSchedule || !otherSchedule.regularHours) continue;
            
            // Проверяем тот же день в другом салоне
            const otherDayData = otherSchedule.regularHours[dayId];
            if (!otherDayData || !otherDayData.enabled) continue;
            
            // Проверяем пересечение времени
            const currentStart = timeToMinutes(dayData.start);
            const currentEnd = timeToMinutes(dayData.end);
            const otherStart = timeToMinutes(otherDayData.start);
            const otherEnd = timeToMinutes(otherDayData.end);
            
            if (
              (currentStart >= otherStart && currentStart < otherEnd) || 
              (currentEnd > otherStart && currentEnd <= otherEnd) ||    
              (currentStart <= otherStart && currentEnd >= otherEnd)    
            ) {
              if (!allErrors[salonId]) {
                allErrors[salonId] = {};
              }
              
              allErrors[salonId][dayId] = {
                type: 'overlap',
                message: `Пересечение с расписанием в салоне ${getSalonNameById(otherSalonId)}`,
                details: `Время в другом салоне: ${otherDayData.start}-${otherDayData.end}`
              };
              
              break; // Прерываем проверку других салонов, если нашли пересечение
            }
          }
        }
      }
    }
    
    // Обновляем состояние ошибок только если есть изменения
    // Это помогает предотвратить ненужные перерисовки
    const currentErrorsJSON = JSON.stringify(scheduleErrors);
    const newErrorsJSON = JSON.stringify(allErrors);
    
    if (currentErrorsJSON !== newErrorsJSON) {
      setScheduleErrors(allErrors);
    }
    
    return Object.keys(allErrors).length === 0;
  }, [
    isTemporaryMode, 
    salonSchedules, 
    allEmployeeSalonSchedules, 
    isWithinSalonHours, 
    timeToMinutes, 
    getSalonNameById,
    scheduleErrors
  ]);

  // Создаем debounced версию validateAllSalons
  const debouncedValidateAllSalons = useCallback(
    (() => {
      let timeoutId: NodeJS.Timeout | null = null;
      return () => {
        if (timeoutId) {
          clearTimeout(timeoutId);
        }
        timeoutId = setTimeout(() => {
          validateAllSalons();
          timeoutId = null;
        }, 300);
      };
    })(),
    [validateAllSalons]
  );

  // Улучшаем отображение ошибок
  const getSalonsWithErrors = useCallback(() => {
    return Object.keys(scheduleErrors).map(salonId => 
      getSalonNameById(salonId)
    ).join(', ');
  }, [scheduleErrors, getSalonNameById]);

  // Добавляем useEffect, который запустит валидацию один раз при загрузке данных
  useEffect(() => {
    const validateSchedules = () => {
      // Skip validation if there are no salons, schedules are not loaded, or loading is in progress
      if (salons.length === 0 || !allSchedulesLoaded.current || loading) {
        return;
      }

      // Use setTimeout to defer validation and avoid blocking rendering
      setTimeout(() => {
        validateAllSalons();
      }, 0);
    };

    validateSchedules();
  }, [salons.length, allSchedulesLoaded.current, loading]);
  
  // Add a new exception
  const addException = () => {
    // Get the current date in YYYY-MM-DD format
    const today = new Date();
    const dateString = today.toISOString().split('T')[0];
    const dayOfWeek = today.getDay() === 0 ? 6 : today.getDay() - 1; // Convert Sunday=0 to our format where Monday=0
    
    const newException: Exception = {
      date: dateString,
      dayOfWeek,
      enabled: false, // Default to day off
      start: "09:00",
      end: "18:00",
      hasBreaks: false,
      breaks: []
    };
    
    setExceptions(prev => [...prev, newException]);
    
    // Switch to exceptions tab if not already there
    setScheduleMode("exceptions");
  };

  // Update an exception
  const updateException = (index: number, field: keyof Exception, value: any) => {
    setExceptions(prev => {
      const updated = [...prev];
      
      if (field === 'date') {
        // If date changes, also update the day of week
        const date = new Date(value as string);
        const dayOfWeek = date.getDay() === 0 ? 6 : date.getDay() - 1;
        updated[index] = {
          ...updated[index],
          date: value as string,
          dayOfWeek
        };
      } else {
        updated[index] = {
          ...updated[index],
          [field]: value
        };
      }
      
      // If setting to enabled and no breaks array exists, initialize it
      if (field === 'enabled' && value === true && !updated[index].breaks) {
        updated[index].breaks = [];
      }
      
      // If toggling hasBreaks on, initialize the breaks array if needed
      if (field === 'hasBreaks' && value === true && (!updated[index].breaks || updated[index].breaks.length === 0)) {
        updated[index].breaks = [{ start: "13:00", end: "14:00" }];
      }
      
      return updated;
    });
    
    // If in temporary mode, update the schedule for the current salon
    if (isTemporaryMode && selectedSalonId) {
      setSalonSchedules(prev => {
        const updatedSchedules = { ...prev };
        if (updatedSchedules[selectedSalonId]) {
          updatedSchedules[selectedSalonId] = {
            ...updatedSchedules[selectedSalonId],
            exceptions: [...exceptions]
          };
        }
        return updatedSchedules;
      });
    }
  };

  // Remove an exception
  const removeException = (index: number) => {
    setExceptions(prev => prev.filter((_, i) => i !== index));
    
    // If in temporary mode, update the schedule for the current salon
    if (isTemporaryMode && selectedSalonId) {
      setSalonSchedules(prev => {
        const updatedSchedules = { ...prev };
        if (updatedSchedules[selectedSalonId]) {
          updatedSchedules[selectedSalonId] = {
            ...updatedSchedules[selectedSalonId],
            exceptions: exceptions.filter((_, i) => i !== index)
          };
        }
        return updatedSchedules;
      });
    }
  };

  // Add a break to an exception
  const addExceptionBreak = (exceptionIndex: number) => {
    setExceptions(prev => {
      const updated = [...prev];
      if (!updated[exceptionIndex].breaks) {
        updated[exceptionIndex].breaks = [];
      }
      
      updated[exceptionIndex].breaks?.push({ start: "13:00", end: "14:00" });
      return updated;
    });
  };

  // Update a break in an exception
  const updateExceptionBreak = (
    exceptionIndex: number, 
    breakIndex: number, 
    field: keyof Break, 
    value: string
  ) => {
    setExceptions(prev => {
      const updated = [...prev];
      const exception = updated[exceptionIndex];
      
      if (exception.breaks && exception.breaks[breakIndex]) {
        exception.breaks[breakIndex] = {
          ...exception.breaks[breakIndex],
          [field]: value
        };
      }
      
      return updated;
    });
  };

  // Remove a break from an exception
  const removeExceptionBreak = (exceptionIndex: number, breakIndex: number) => {
    setExceptions(prev => {
      const updated = [...prev];
      const exception = updated[exceptionIndex];
      
      if (exception.breaks) {
        exception.breaks = exception.breaks.filter((_, i) => i !== breakIndex);
        
        // If no breaks left, set hasBreaks to false
        if (exception.breaks.length === 0) {
          exception.hasBreaks = false;
        }
      }
      
      return updated;
    });
  };
  
  return (
    <Card>
      <CardHeader className="py-2">
        <div className="flex items-center justify-between">
          <CardTitle className="text-base">График работы</CardTitle>
          <div className="flex items-center gap-2">
            {hasScheduleErrors.any && (
              <span className="text-xs font-normal px-2 py-1 rounded bg-red-100 text-red-600 whitespace-nowrap">
                Есть ошибки в расписании
              </span>
            )}
            {!isTemporaryMode && (
              <Button 
                variant="outline" 
                size="sm" 
                onClick={saveSchedule}
                disabled={hasScheduleErrors.any}
              >
                Сохранить
              </Button>
            )}
          </div>
        </div>
      </CardHeader>
      
      <CardContent>
        <div className="space-y-4">
          <div className='pt-4'>
            <Label htmlFor="salon-select">Выберите салон</Label>
            <Select value={selectedSalonId || ''} onValueChange={handleSalonChange}>
              <SelectTrigger id="salon-select" className="w-full">
                <SelectValue placeholder="Выберите салон" />
              </SelectTrigger>
              <SelectContent>
                <SelectGroup>
                  {salons.map(salon => (
                    <SelectItem key={salon.id} value={salon.id}>
                      {salon.name}
                    </SelectItem>
                  ))}
                </SelectGroup>
              </SelectContent>
            </Select>
          </div>

          {loading ? (
            <div className="flex justify-center p-4">
              <Icons.spinner className="h-6 w-6 animate-spin" />
            </div>
          ) : (
            <Tabs 
              value={scheduleMode} 
              onValueChange={(value) => setScheduleMode(value as "regular" | "exceptions")}
            >
              <TabsList className="grid w-full grid-cols-2">
                <TabsTrigger value="regular">Расписание</TabsTrigger>
                <TabsTrigger value="exceptions">Исключения</TabsTrigger>
              </TabsList>
              
              <TabsContent value="regular">
                <ScrollArea className="h-[500px] pr-4">
                  <div className="space-y-6">
                    {dayMapping.map(day => {
                      // Get day data, or provide defaults
                      const dayData = workingHours.regularHours[day.id] || {
                        enabled: false,
                        start: "09:00",
                        end: "18:00",
                        hasBreaks: false,
                        breaks: []
                      };
                      
                      return (
                        <div key={day.id} className={cn(
                          "border rounded-md p-4", 
                          dayData.enabled ? "" : "opacity-75",
                          selectedSalonId && scheduleErrors[selectedSalonId]?.[day.id] ? "border-red-500 border-2" : ""
                        )}>
                          <div className="flex items-center space-x-2 mb-4">
                            <Checkbox 
                              id={`day-${day.id}`} 
                              checked={dayData.enabled}
                              onCheckedChange={() => toggleDay(day.id)}
                            />
                            <Label htmlFor={`day-${day.id}`} className="font-medium">
                              {day.name}
                            </Label>
                          </div>
                          
                          {dayData.enabled && (
                            <div className="space-y-4 pl-6">
                              <div className="grid grid-cols-2 gap-4">
                                <div>
                                  <Label htmlFor={`${day.id}-start-${selectedSalonId}`}>Время начала</Label>
                                  <div className="flex space-x-2 items-center mt-1">
                                    <div className="space-y-1">
                                      <Label htmlFor={`${day.id}-start-${selectedSalonId}`} className="text-xs">
                                        Начало
                                      </Label>
                                      <Input
                                        id={`${day.id}-start-${selectedSalonId}`}
                                        className={`h-8 w-24 ${
                                          selectedSalonId && 
                                          scheduleErrors[selectedSalonId]?.[day.id] 
                                            ? 'border-red-500 focus-visible:ring-red-500 text-foreground' 
                                            : ''
                                        }`}
                                        type="time"
                                        value={dayData.start}
                                        onChange={(e) => updateTime(day.id, 'start', e.target.value)}
                                        disabled={!dayData.enabled}
                                      />
                                    </div>
                                  </div>
                                  {selectedSalonId && scheduleErrors[selectedSalonId]?.[day.id] && (
                                    <p className="text-xs text-red-500 mt-1">
                                      {Object.keys(scheduleErrors[selectedSalonId][day.id]).length > 0 
                                        ? Object.values(scheduleErrors[selectedSalonId][day.id])[0].message 
                                        : "Ошибка в расписании"}
                                    </p>
                                  )}
                                </div>
                                <div>
                                  <Label htmlFor={`${day.id}-end-${selectedSalonId}`}>Время окончания</Label>
                                  <div className="flex space-x-2 items-center mt-1">
                                    <div className="space-y-1">
                                      <Label htmlFor={`${day.id}-end-${selectedSalonId}`} className="text-xs">
                                        Конец
                                      </Label>
                                      <Input
                                        id={`${day.id}-end-${selectedSalonId}`}
                                        className={`h-8 w-24 ${
                                          selectedSalonId && 
                                          scheduleErrors[selectedSalonId]?.[day.id] 
                                            ? 'border-red-500 focus-visible:ring-red-500 text-foreground' 
                                            : ''
                                        }`}
                                        type="time"
                                        value={dayData.end}
                                        onChange={(e) => updateTime(day.id, 'end', e.target.value)}
                                        disabled={!dayData.enabled}
                                      />
                                    </div>
                                  </div>
                                </div>
                              </div>
                              
                              <div className="flex items-center space-x-2">
                                <Checkbox 
                                  id={`breaks-${day.id}`} 
                                  checked={dayData.hasBreaks}
                                  onCheckedChange={() => toggleBreaks(day.id)}
                                />
                                <Label htmlFor={`breaks-${day.id}`}>Перерывы</Label>
                              </div>
                              
                              {dayData.hasBreaks && (
                                <div className="pl-6 space-y-3">
                                  {dayData.breaks.map((breakItem, index) => (
                                    <div key={index} className="grid grid-cols-[1fr_1fr_auto] gap-2 items-end">
                                      <div>
                                        <Label htmlFor={`break-start-${day.id}-${index}`}>Начало перерыва</Label>
                                        <Input 
                                          id={`break-start-${day.id}-${index}`}
                                          className={`h-8 w-24 ${
                                            selectedSalonId && 
                                            scheduleErrors[selectedSalonId]?.[day.id] 
                                              ? 'border-red-500 focus-visible:ring-red-500 text-foreground' 
                                              : ''
                                          }`}
                                          type="time"
                                          value={breakItem.start}
                                          onChange={(e) => updateBreakTime(day.id, index, 'start', e.target.value)}
                                          disabled={!dayData.enabled}
                                        />
                                      </div>
                                      <div>
                                        <Label htmlFor={`break-end-${day.id}-${index}`}>Конец перерыва</Label>
                                        <Input 
                                          id={`break-end-${day.id}-${index}`}
                                          className={`h-8 w-24 ${
                                            selectedSalonId && 
                                            scheduleErrors[selectedSalonId]?.[day.id] 
                                              ? 'border-red-500 focus-visible:ring-red-500 text-foreground' 
                                              : ''
                                          }`}
                                          type="time"
                                          value={breakItem.end}
                                          onChange={(e) => updateBreakTime(day.id, index, 'end', e.target.value)}
                                          disabled={!dayData.enabled}
                                        />
                                      </div>
                                      <div>
                                        <Button 
                                          variant="ghost" 
                                          size="icon" 
                                          onClick={() => removeBreak(day.id, index)}
                                        >
                                          <IconX className="h-4 w-4" />
                                        </Button>
                                      </div>
                                    </div>
                                  ))}
                                  <div>
                                    <Button 
                                      variant="ghost" 
                                      size="icon" 
                                      onClick={() => addBreak(day.id)}
                                    >
                                      <IconPlus className="h-4 w-4" />
                                    </Button>
                                  </div>
                                </div>
                              )}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </ScrollArea>
              </TabsContent>
              
              <TabsContent value="exceptions">
                <div className="space-y-4 py-2">
                  <div className="flex justify-end items-center">
                    <Button 
                      variant="outline" 
                      size="sm" 
                      onClick={addException}
                    >
                      <IconPlus className="h-4 w-4 mr-1" />
                      Добавить исключение
                    </Button>
                  </div>
                  {exceptions.length === 0 ? (
                    <div className="text-center py-6 text-muted-foreground">
                      Нет исключений в расписании
                    </div>
                  ) : (
                    <ScrollArea className="h-[400px]">
                      <div className="space-y-4">
                        {exceptions.map((exception, index) => {
                          const date = new Date(exception.date);
                          const dayName = date.toLocaleDateString('ru-RU', { weekday: 'long' });
                          
                          return (
                            <div 
                              key={index} 
                              className={cn(
                                "p-4 rounded-lg border mb-4",
                                exception.enabled 
                                  ? "border-primary/40 bg-primary/5" 
                                  : "border-destructive/40 bg-destructive/5"
                              )}
                            >
                              <div className="flex justify-between items-start mb-2">
                                <div>
                                  <div className="flex items-center space-x-3">
                                    <Input
                                      type="date"
                                      value={exception.date}
                                      onChange={(e) => updateException(index, 'date', e.target.value)}
                                      className="w-40"
                                    />
                                  </div>
                                  <div className="text-sm text-muted-foreground mt-1">
                                    {dayName}
                                  </div>
                                </div>
                                <div className="flex items-center gap-2">
                                  <Badge variant={exception.enabled ? "outline" : "destructive"}>
                                    {exception.enabled ? "Рабочий день" : "Выходной"}
                                  </Badge>
                                  <Button 
                                    variant="ghost" 
                                    size="icon" 
                                    onClick={() => removeException(index)}
                                    className="h-8 w-8 text-destructive"
                                  >
                                    <IconTrash className="h-5 w-5" />
                                  </Button>
                                </div>
                              </div>
                              
                              <div className="flex items-center gap-2 mt-3">
                                <Checkbox 
                                  id={`exception-${index}-enabled`}
                                  checked={exception.enabled}
                                  onCheckedChange={(checked) => 
                                    updateException(index, 'enabled', Boolean(checked))
                                  }
                                />
                                <Label 
                                  htmlFor={`exception-${index}-enabled`}
                                  className="cursor-pointer font-medium"
                                >
                                  {exception.enabled ? "Отметить как выходной" : "Отметить как рабочий день"}
                                </Label>
                              </div>
                              
                              {exception.enabled && (
                                <div className="space-y-4 animate-in fade-in-0 slide-in-from-top-5 duration-300 mt-3 pt-3 border-t">
                                  <div className="grid grid-cols-2 gap-4">
                                    <div className="space-y-2">
                                      <Label>Начало</Label>
                                      <Input
                                        type="time"
                                        value={exception.start || "09:00"}
                                        onChange={(e) => updateException(index, 'start', e.target.value)}
                                      />
                                    </div>
                                    <div className="space-y-2">
                                      <Label>Конец</Label>
                                      <Input
                                        type="time"
                                        value={exception.end || "18:00"}
                                        onChange={(e) => updateException(index, 'end', e.target.value)}
                                      />
                                    </div>
                                  </div>
                                  
                                  <div className="flex items-center gap-2">
                                    <Checkbox 
                                      id={`exception-${index}-breaks`}
                                      checked={exception.hasBreaks}
                                      onCheckedChange={(checked) => 
                                        updateException(index, 'hasBreaks', Boolean(checked))
                                      }
                                    />
                                    <Label 
                                      htmlFor={`exception-${index}-breaks`}
                                      className="cursor-pointer"
                                    >
                                      Перерывы
                                    </Label>
                                  </div>
                                
                                  {exception.hasBreaks && exception.breaks && (
                                    <div className="space-y-4">
                                      {exception.breaks.map((breakItem, breakIndex) => (
                                        <div key={breakIndex} className="grid grid-cols-[1fr_1fr_auto] gap-4 items-end border p-3 rounded-md relative">
                                          <Button 
                                            variant="ghost" 
                                            size="icon" 
                                            className="absolute right-1 top-1 h-6 w-6 text-muted-foreground hover:text-destructive"
                                            onClick={() => removeExceptionBreak(index, breakIndex)}
                                          >
                                            &times;
                                          </Button>
                                          <div className="space-y-2">
                                            <Label>Начало перерыва</Label>
                                            <Input 
                                              type="time"
                                              value={breakItem.start}
                                              onChange={(e) => updateExceptionBreak(
                                                index, breakIndex, 'start', e.target.value
                                              )}
                                            />
                                          </div>
                                          <div className="space-y-2">
                                            <Label>Конец перерыва</Label>
                                            <Input 
                                              type="time"
                                              value={breakItem.end}
                                              onChange={(e) => updateExceptionBreak(
                                                index, breakIndex, 'end', e.target.value
                                              )}
                                            />
                                          </div>
                                        </div>
                                      ))}
                                      <Button 
                                        variant="outline" 
                                        size="sm"
                                        onClick={() => addExceptionBreak(index)}
                                        className="mt-2"
                                      >
                                        <IconPlus className="h-4 w-4 mr-1" />
                                        Добавить перерыв
                                      </Button>
                                    </div>
                                  )}
                                </div>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    </ScrollArea>
                  )}
                </div>
              </TabsContent>
            </Tabs>
          )}
        </div>
      </CardContent>
    </Card>
  );
});

export default EmployeeScheduleManager;