"use client";

import { useState, useEffect, useCallback, memo } from "react";
import { useRouter } from "next/navigation";
import { format } from "date-fns";
import { ru } from "date-fns/locale";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Button } from "@/components/ui/button";
import { useTenantConfig } from "@/hooks/use-tenant-config";
import { getIndustryConfig } from "@/lib/industry-config";


import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  CardDescription
} from "@/components/ui/card";
import { BookingCalendar } from "@/components/booking-calendar";
import { motion, AnimatePresence } from "framer-motion";
import { ClipboardList, MapPin, Scissors, Clock, User, CalendarCheck, BadgeCheck, Check, Info, X, Loader2, Gift, Tag, Clipboard, Store, CalendarIcon, Ticket, CreditCard } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarImage, AvatarFallback } from "@/components/ui/avatar";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter
} from "@/components/ui/dialog";
import { ScrollArea } from "@/components/ui/scroll-area";
import { logger } from "@/lib/logger";
import { useToast } from "@/components/ui/use-toast";
import { Checkbox } from "@/components/ui/checkbox";
import Link from "next/link";

// Добавляем объявление типа window.gtag для TypeScript
declare global {
  interface Window {
    gtag?: (...args: unknown[]) => void;
  }
}

// Define types
type Salon = {
  id: string;
  name: string;
  address: string;
  features?: string[]; // Массив особенностей салона
  rating?: number; // Средний рейтинг салона
};

type Service = {
  id: string;
  name: string;
  duration: number;
  price: number;
  salonId?: string;
  salon?: Salon;
  salonServices?: {
    salonId: string;
    salon: Salon;
  }[];
  salons?: {
    salonId: string;
    salonName?: string;
    id?: string;
  }[];
};

type Employee = {
  id: string;
  name: string;
  position: string;
  avatar?: string;
  image?: string;
  bio?: string;
  specializations?: string[];
  experience?: string;
  rating?: number;
};

// Тип для личного промокода
type PersonalPromoCode = {
  id: string;
  code: string;
  description: string | null;
  discountType: "PERCENTAGE" | "FIXED_AMOUNT";
  discountValue: number;
  assignedAt: string;
};

interface BookingFormProps {
  salons: Salon[];
  services: Service[];
  defaultServiceId?: string;
  defaultSalonId?: string;
  defaultEmployeeId?: string;
  disabledDates?: Date[];
  userId: string;
}

// Оборачиваем компонент в memo для предотвращения лишних перерисовок
export const BookingForm = memo(function BookingFormBase({
  salons,
  services,
  defaultServiceId,
  defaultSalonId,
  defaultEmployeeId,
  disabledDates,
  userId
}: BookingFormProps) {
  const router = useRouter();
  const { toast } = useToast();
  const tenantConfig = useTenantConfig();
  const industryConfig = getIndustryConfig(tenantConfig.industry);
  const { terminology } = industryConfig;
  const [loading, setLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [currentStep, setCurrentStep] = useState(1);
  const [formSubmitted, setFormSubmitted] = useState(false);

  // Form state
  const [salonId, setSalonId] = useState<string>(defaultSalonId || "");
  const [serviceId, setServiceId] = useState<string>(defaultServiceId || "");
  const [employeeId, setEmployeeId] = useState<string>(defaultEmployeeId || "");
  const [selectedDateTime, setSelectedDateTime] = useState<Date | null>(null);
  const [notes, setNotes] = useState<string>("");
  const [consent, setConsent] = useState<boolean>(false);

  // Filtered data
  const [filteredServices, setFilteredServices] = useState<Service[]>([]);
  const [employees, setEmployees] = useState<Employee[]>([]);

  // Selected service info
  const [selectedService, setSelectedService] = useState<Service | null>(null);
  const [selectedEmployee, setSelectedEmployee] = useState<Employee | null>(null);
  const [selectedSalon, setSelectedSalon] = useState<Salon | null>(null);

  // Track steps completion
  const [stepsCompleted, setStepsCompleted] = useState({
    salon: false,
    service: false,
    employee: false,
    datetime: false
  });

  const [openEmployeeDetails, setOpenEmployeeDetails] = useState(false);
  const [selectedEmployeeDetails, setSelectedEmployeeDetails] = useState<Employee | null>(null);
  const [employeeDetailsLoading, setEmployeeDetailsLoading] = useState(false);

  // Добавляем состояния для работы с промокодом
  const [promoCode, setPromoCode] = useState<string>("");
  const [isApplyingPromoCode, setIsApplyingPromoCode] = useState<boolean>(false);
  const [appliedPromoCode, setAppliedPromoCode] = useState<{
    code: string;
    discountType: string;
    discountValue: number;
    discountAmount: number;
  } | null>(null);
  const [originalPrice, setOriginalPrice] = useState<number>(0);
  const [finalPrice, setFinalPrice] = useState<number>(0);

  // Добавляем состояние для личных промокодов
  const [personalPromoCodes, setPersonalPromoCodes] = useState<PersonalPromoCode[]>([]);
  const [isLoadingPersonalCodes, setIsLoadingPersonalCodes] = useState(false);

  // Добавляем состояние для общих промокодов
  const [generalPromoCodes, setGeneralPromoCodes] = useState<PersonalPromoCode[]>([]);
  const [isLoadingGeneralCodes, setIsLoadingGeneralCodes] = useState(false);

  // Filter services by selected salon
  useEffect(() => {
    if (salonId) {
      // Сначала фильтруем услуги по выбранному салону
      const initialFiltered = services.filter(service => {
        // Проверяем, есть ли у услуги прямое поле salonId или используем структуру salonServices
        if (service.salonId === salonId) {
          return true;
        }

        // Проверяем поле salonServices, если оно есть
        if (service.salonServices) {
          return service.salonServices.some(ss => ss.salonId === salonId);
        }

        // Проверяем массив salons, если он есть (используется в некоторых API)
        if (Array.isArray(service.salons)) {
          return service.salons.some((salon: unknown) => {
            const s = salon as { salonId?: string; id?: string };
            return s.salonId === salonId || s.id === salonId;
          });
        }

        return false;
      });

      // Теперь для каждой предварительно отфильтрованной услуги проверяем наличие сотрудников в этом салоне
      const checkEmployeesForServices = async () => {
        setLoading(true);
        const availableServices = [];

        for (const service of initialFiltered) {
          try {
            // Проверяем наличие сотрудников для этой услуги в выбранном салоне
            const response = await fetch(`/api/services/${service.id}/employees?salonId=${salonId}`, {
              cache: 'no-store'
            });

            if (response.ok) {
              const employees = await response.json();
              // Если есть хотя бы один сотрудник, добавляем услугу в список доступных
              if (Array.isArray(employees) && employees.length > 0) {
                availableServices.push(service);
              }
            }
          } catch (error) {
            console.error(`Error checking employees for service ${service.id}:`, error);
          }
        }

        setFilteredServices(availableServices);
        setLoading(false);
      };

      checkEmployeesForServices();

      const salon = salons.find(s => s.id === salonId) || null;
      setSelectedSalon(salon);
      setStepsCompleted(prev => ({ ...prev, salon: true }));
    } else {
      setFilteredServices([]);
      setSelectedSalon(null);
      setStepsCompleted(prev => ({ ...prev, salon: false }));
    }

    // Reset dependent fields
    if (serviceId && !defaultServiceId) {
      setServiceId("");
      setStepsCompleted(prev => ({ ...prev, service: false }));
    }

    if (employeeId) {
      setEmployeeId("");
      setSelectedEmployee(null);
      setStepsCompleted(prev => ({ ...prev, employee: false }));
    }

    if (selectedDateTime) {
      setSelectedDateTime(null);
      setStepsCompleted(prev => ({ ...prev, datetime: false }));
    }
  }, [salonId, services, defaultServiceId]);

  // Update selected service
  useEffect(() => {
    if (serviceId) {
      const service = services.find(s => s.id === serviceId) || null;
      setSelectedService(service);
      setStepsCompleted(prev => ({ ...prev, service: true }));

      // Fetch employees for this service
      fetchEmployeesForService(serviceId);
    } else {
      setSelectedService(null);
      setEmployees([]);
      setStepsCompleted(prev => ({ ...prev, service: false }));
    }

    // Reset dependent fields
    if (employeeId) {
      setEmployeeId("");
      setSelectedEmployee(null);
      setStepsCompleted(prev => ({ ...prev, employee: false }));
    }

    if (selectedDateTime) {
      setSelectedDateTime(null);
      setStepsCompleted(prev => ({ ...prev, datetime: false }));
    }
  }, [serviceId, services]);

  // Update steps when employee is selected
  useEffect(() => {
    if (employeeId) {
      // Проверяем, не пытается ли сотрудник записаться к самому себе
      checkSelfBooking(employeeId);

      const employee = employees.find(e => e.id === employeeId) || null;
      setSelectedEmployee(employee);
      setStepsCompleted(prev => ({ ...prev, employee: true }));
    } else {
      setSelectedEmployee(null);
      setStepsCompleted(prev => ({ ...prev, employee: false }));
    }
  }, [employeeId, employees]);

  // Update steps when date/time is selected
  useEffect(() => {
    if (selectedDateTime) {
      setStepsCompleted(prev => ({ ...prev, datetime: true }));
    } else {
      setStepsCompleted(prev => ({ ...prev, datetime: false }));
    }
  }, [selectedDateTime]);

  // Handle step changes - add refetch of time slots when returning to step 3
  useEffect(() => {
    // If we're returning to the time selection screen (step 3), refetch available times
    if (currentStep === 3 && employeeId && serviceId) {
      // This will trigger the calendar component to refetch available slots
      setSelectedDateTime(null);
    }
  }, [currentStep, employeeId, serviceId]);

  // Preselect values when defaultServiceId is provided
  useEffect(() => {
    if (defaultServiceId && defaultSalonId) {
      setSalonId(defaultSalonId);
      setServiceId(defaultServiceId);

      // Debug logging for Telegram
      const isTelegramApp = typeof window !== 'undefined' && window.Telegram && window.Telegram.WebApp;
      if (isTelegramApp) {
        console.log("Telegram WebApp - initializing with defaults:", {
          defaultSalonId,
          defaultServiceId
        });
      }
    }
  }, [defaultServiceId, defaultSalonId]);

  // Special check for Telegram to ensure serviceId is set
  useEffect(() => {
    const isTelegramApp = typeof window !== 'undefined' && window.Telegram && window.Telegram.WebApp;
    if (isTelegramApp && currentStep === 3 && !serviceId) {
      // If we're on the date/time step but serviceId is missing, go back to service selection
      console.log("Telegram WebApp - missing serviceId on date/time step, redirecting to step 1");
      setCurrentStep(1);
      toast({ variant: "destructive", description: "Пожалуйста, выберите услугу" });
    }
  }, [currentStep, serviceId]);

  // Fetch employees for the selected service
  const fetchEmployeesForService = useCallback(async (serviceId: string) => {
    try {
      setEmployees([]); // Clear current list while fetching

      // Ensure we're only showing employees that work in the selected salon
      const url = salonId
        ? `/api/services/${serviceId}/employees?salonId=${salonId}`
        : `/api/services/${serviceId}/employees`;

      const response = await fetch(url, {
        cache: 'no-store' // Отключаем кеширование для предотвращения повторной загрузки
      });

      if (response.ok) {
        const data = await response.json();
        if (Array.isArray(data) && data.length > 0) {
          setEmployees(data);
        } else {
          toast({ variant: "destructive", description: `Для этой услуги нет доступных ${terminology.specialists}` });
          setEmployees([]);
        }
      } else {
        const data = await response.json();
        console.error("API error:", data.error);
        toast({ variant: "destructive", description: data.error || `Не удалось загрузить список ${terminology.specialists}` });
        setEmployees([]);
      }
    } catch (error) {
      console.error("Error fetching employees:", error);
      toast({ variant: "destructive", description: `Ошибка при загрузке ${terminology.specialists}. Пожалуйста, попробуйте позже.` });
      setEmployees([]);
    }
  }, [salonId]);

  // Функция проверки записи к самому себе
  const checkSelfBooking = async (selectedEmployeeId: string) => {
    try {
      const response = await fetch(`/api/employees/check-self?employeeId=${selectedEmployeeId}`);
      const data = await response.json();

      if (data.isSelfBooking) {
        toast({ variant: "destructive", description: "Вы не можете записаться к самому себе" });
        setEmployeeId("");
        setSelectedEmployee(null);
        setStepsCompleted(prev => ({ ...prev, employee: false }));
      }
    } catch (error) {
      console.error("Ошибка при проверке сотрудника:", error);
    }
  };

  // Добавляем функцию для получения цены услуги в выбранном салоне
  const getServicePriceForSalon = useCallback((service: Service | null, salonId: string | null) => {
    if (!service || !salonId) return 0;

    // 1. Check salonServices array (full structure)
    if (service.salonServices && Array.isArray(service.salonServices)) {
      const salonService = service.salonServices.find(ss => ss.salonId === salonId);
      if (salonService && 'price' in salonService && typeof salonService.price === 'number') {
        return salonService.price;
      }
    }

    // 2. Check salons array (API structure)
    if (service.salons && Array.isArray(service.salons)) {
      const salonInfo = service.salons.find(s => (s.salonId === salonId || s.id === salonId));
      if (salonInfo && 'price' in salonInfo && typeof salonInfo.price === 'number') {
        return salonInfo.price;
      }
    }

    // 3. Check if there's a direct salon property with matching ID
    if (service.salonId === salonId && typeof service.price === 'number') {
      return service.price;
    }

    // 4. If salon object exists, check if it's the current salon
    if (service.salon && service.salon.id === salonId && typeof service.price === 'number') {
      return service.price;
    }

    // Fallback: return the default price
    return typeof service.price === 'number' ? service.price : 0;
  }, []);

  // Изменяем эффект для расчета финальной цены при изменении выбранного сервиса или салона
  useEffect(() => {
    if (selectedService && salonId) {
      const price = getServicePriceForSalon(selectedService, salonId);
      setOriginalPrice(price);

      // Обновляем финальную цену с учетом промокода, если он есть
      if (appliedPromoCode) {
        let discountAmount = 0;

        if (appliedPromoCode.discountType === "PERCENTAGE") {
          discountAmount = (price * appliedPromoCode.discountValue) / 100;
        } else {
          discountAmount = appliedPromoCode.discountValue;
        }

        // Ограничиваем размер скидки ценой услуги
        discountAmount = Math.min(discountAmount, price);

        // Обновляем размер скидки
        setAppliedPromoCode({
          ...appliedPromoCode,
          discountAmount: discountAmount
        });

        setFinalPrice(price - discountAmount);
      } else {
        setFinalPrice(price);
      }
    }
  }, [selectedService, salonId, appliedPromoCode, getServicePriceForSalon]);

  // Добавляем функцию для применения промокода
  const handleApplyPromoCode = async () => {
    if (!promoCode || promoCode.length < 3) {
      toast({ variant: "destructive", description: "Введите корректный промокод" });
      return;
    }

    setIsApplyingPromoCode(true);

    try {
      const response = await fetch(`/api/promo-codes/validate`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          code: promoCode,
          userId,
          serviceId: selectedService?.id,
          fromInputField: true // Указываем, что запрос идет из поля ввода
        }),
      });

      const data = await response.json();

      if (response.ok && data.isValid) {
        // Получаем актуальную стоимость услуги для выбранного салона
        const currentPrice = selectedService && salonId ?
          getServicePriceForSalon(selectedService, salonId) :
          originalPrice;

        // Рассчитываем размер скидки
        let discountAmount = 0;

        if (data.discountType === "PERCENTAGE") {
          discountAmount = (currentPrice * data.discountValue) / 100;
        } else {
          discountAmount = data.discountValue;
        }

        // Ограничиваем размер скидки ценой услуги
        discountAmount = Math.min(discountAmount, currentPrice);

        // Устанавливаем информацию о промокоде
        setAppliedPromoCode({
          code: promoCode,
          discountType: data.discountType,
          discountValue: data.discountValue,
          discountAmount: discountAmount
        });

        // Обновляем финальную цену
        setFinalPrice(currentPrice - discountAmount);

        toast({ description: "Промокод успешно применен" });
      } else {
        toast({ variant: "destructive", description: data.message || "Недействительный промокод" });
        setAppliedPromoCode(null);
        setFinalPrice(originalPrice);
      }
    } catch (error) {
      console.error("Error applying promo code:", error);
      toast({ variant: "destructive", description: "Ошибка при применении промокода" });
      setAppliedPromoCode(null);
      setFinalPrice(originalPrice);
    } finally {
      setIsApplyingPromoCode(false);
    }
  };

  // Функция для удаления примененного промокода
  const handleRemovePromoCode = () => {
    setAppliedPromoCode(null);
    setPromoCode("");
    setFinalPrice(originalPrice);
    toast({ description: "Промокод отменен" });
  };

  // Эффект для загрузки персональных промокодов пользователя
  useEffect(() => {
    const fetchPersonalPromoCodes = async () => {
      if (!userId) return;

      setIsLoadingPersonalCodes(true);

      try {
        const response = await fetch('/api/user/personal-promo-codes');

        if (!response.ok) {
          throw new Error('Failed to fetch personal promo codes');
        }

        const data = await response.json();
        setPersonalPromoCodes(data);
      } catch (error) {
        console.error('Error fetching personal promo codes:', error);
        toast({ variant: "destructive", description: 'Не удалось загрузить персональные промокоды' });
      } finally {
        setIsLoadingPersonalCodes(false);
      }
    };

    fetchPersonalPromoCodes();
  }, [userId]);

  // Эффект для загрузки общих промокодов пользователя
  useEffect(() => {
    const fetchGeneralPromoCodes = async () => {
      if (!userId) return;

      setIsLoadingGeneralCodes(true);

      try {
        const response = await fetch('/api/user/general-promo-codes');

        if (!response.ok) {
          throw new Error('Failed to fetch general promo codes');
        }

        const data = await response.json();
        setGeneralPromoCodes(data);
      } catch (error) {
        console.error('Error fetching general promo codes:', error);
      } finally {
        setIsLoadingGeneralCodes(false);
      }
    };

    fetchGeneralPromoCodes();
  }, [userId]);

  // Добавляем функцию для применения личного промокода
  const handleApplyPersonalPromoCode = async (code: string) => {
    setIsApplyingPromoCode(true);

    try {
      const response = await fetch(`/api/promo-codes/validate`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          code: code,
          userId,
          serviceId: selectedService?.id
        }),
      });

      const data = await response.json();

      if (response.ok && data.isValid) {
        // Получаем актуальную стоимость услуги для выбранного салона
        const currentPrice = selectedService && salonId ?
          getServicePriceForSalon(selectedService, salonId) :
          originalPrice;

        // Рассчитываем размер скидки
        let discountAmount = 0;

        if (data.discountType === "PERCENTAGE") {
          discountAmount = (currentPrice * data.discountValue) / 100;
        } else {
          discountAmount = data.discountValue;
        }

        // Ограничиваем размер скидки ценой услуги
        discountAmount = Math.min(discountAmount, currentPrice);

        // Устанавливаем информацию о промокоде
        setAppliedPromoCode({
          code: code,
          discountType: data.discountType,
          discountValue: data.discountValue,
          discountAmount: discountAmount
        });

        // Очищаем поле ввода промокода
        setPromoCode("");

        // Обновляем финальную цену
        setFinalPrice(currentPrice - discountAmount);

        toast({ description: "Промокод успешно применен" });
      } else {
        toast({ variant: "destructive", description: data.message || "Недействительный промокод" });
        setAppliedPromoCode(null);
        setFinalPrice(originalPrice);
      }
    } catch (error) {
      console.error("Error applying personal promo code:", error);
      toast({ variant: "destructive", description: "Ошибка при применении промокода" });
      setAppliedPromoCode(null);
      setFinalPrice(originalPrice);
    } finally {
      setIsApplyingPromoCode(false);
    }
  };

  // Модифицируем функцию создания записи
  const handleSubmit = async () => {
    if (!selectedService || !selectedSalon || !selectedEmployee || !selectedDateTime) {
      toast({ variant: "destructive", description: "Пожалуйста, заполните все поля" });
      return;
    }

    if (!consent) {
      toast({ variant: "destructive", description: "Необходимо согласие на обработку персональных данных" });
      return;
    }

    // Set loading state
    setLoading(true);

    try {
      // Prepare appointment data
      const appointmentData = {
        date: selectedDateTime.toISOString(),
        duration: selectedService.duration,
        price: originalPrice,
        finalPrice: finalPrice,
        discountAmount: appliedPromoCode ? appliedPromoCode.discountAmount : 0,
        promoCode: appliedPromoCode ? appliedPromoCode.code : null,
        notes: notes || '',
        userId: userId,
        serviceId: selectedService.id,
        salonId: selectedSalon.id,
        employeeId: selectedEmployee.id,
      };

      logger.debug("appointmentData", appointmentData);

      // Make API request to create appointment
      const response = await fetch("/api/appointments", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(appointmentData),
      });

      const data = await response.json();

      if (response.ok) {
        setFormSubmitted(true);
        toast({ description: "Запись успешно создана!" });

        // Если был использован промокод, сохраняем его ID в localStorage
        if (appliedPromoCode) {
          // В случае с персональными или общими промокодами, нам нужно найти их ID
          // Сначала ищем среди персональных
          const usedPromoCode =
            personalPromoCodes.find(code => code.code === appliedPromoCode.code) ||
            generalPromoCodes.find(code => code.code === appliedPromoCode.code);

          if (usedPromoCode) {
            // Сохраняем ID использованного промокода
            const storedCodes = localStorage.getItem('recentlyUsedPromoCodes');
            let codes = storedCodes ? JSON.parse(storedCodes) : [];

            if (!Array.isArray(codes)) codes = [];

            // Добавляем новый ID, если его еще нет в массиве
            if (!codes.includes(usedPromoCode.id)) {
              codes.push(usedPromoCode.id);
              localStorage.setItem('recentlyUsedPromoCodes', JSON.stringify(codes));
            }
          }
        }

        // Trigger analytics event
        if (window.gtag) {
          window.gtag('event', 'appointment_created', {
            'event_category': 'appointments',
            'event_label': selectedService.name,
            'value': finalPrice
          });
        }

        // Reset form after successful submission
        setCurrentStep(1);
        setServiceId("");
        setSalonId("");
        setEmployeeId("");
        setSelectedDateTime(null);
        setNotes("");
        setPromoCode("");
        setAppliedPromoCode(null);

        // Redirect to appointments page
        setTimeout(() => {
          router.push(`/appointments`);
        }, 1500);
      } else {
        // Handle specific error cases
        if (response.status === 409) {
          if (data.reason === 'time_slot_taken') {
            toast({ variant: "destructive", description: "Это время уже занято другим клиентом. Пожалуйста, выберите другое время." });
            setCurrentStep(3); // Go back to time selection
            setSelectedDateTime(null);
          } else if (data.reason === 'time_overlap') {
            toast({ variant: "destructive", description: "Выбранное время пересекается с существующей записью. Пожалуйста, выберите другое время." });
            setCurrentStep(3); // Go back to time selection
            setSelectedDateTime(null);
          } else {
            toast({ variant: "destructive", description: data.error || "Невозможно создать запись на это время" });
          }
        } else {
          throw new Error(data.error || "Не удалось создать запись");
        }
      }
    } catch (error) {
      console.error("Error creating appointment:", error);
      toast({ variant: "destructive", description: "Ошибка при создании записи. Пожалуйста, попробуйте еще раз." });
    } finally {
      setLoading(false);
    }
  };

  // Animation variants
  const fadeIn = {
    hidden: { opacity: 0 },
    visible: {
      opacity: 1,
      transition: { duration: 0.5 }
    },
    exit: {
      opacity: 0,
      transition: { duration: 0.2 }
    }
  };

  // Функция для рендеринга индикатора шага (активный, выполненный или будущий)
  const renderStepIndicator = (step: number, icon: React.ReactNode, label: string) => {
    const isCurrent = currentStep === step;
    const isCompleted = step < currentStep;

    return (
      <div className="flex flex-col items-center justify-center">
        <div
          className={`
            flex h-10 w-10 items-center justify-center rounded-full border-2
            ${isCurrent ? 'border-primary bg-primary text-primary-foreground' :
              isCompleted ? 'border-primary bg-primary/10 text-primary' :
                'border-muted bg-muted/50 text-muted-foreground'
            }
            transition-all duration-200
          `}
        >
          {icon}
        </div>
        <span className={`
          mt-2 text-xs sm:text-sm font-medium 
          ${isCurrent ? 'text-primary' :
            isCompleted ? 'text-primary' :
              'text-muted-foreground'
          }
        `}>
          {label}
        </span>
      </div>
    );
  };

  // Function to handle datetime selection from calendar
  const handleDateTimeSelect = (dateTime: Date | null) => {
    setSelectedDateTime(dateTime);
    // Do not automatically move to confirmation step
  };

  // Show employee details with fetching additional data
  const handleShowEmployeeDetails = async (employee: Employee, e: React.MouseEvent) => {
    e.stopPropagation(); // Prevent selecting the employee when clicking details

    // Перенаправляем на страницу мастера вместо открытия диалога
    router.push(`/stylists/${employee.id}`);
  };

  // Отрендерит весь список промокодов пользователя
  const renderPromoCodes = () => {
    // Если уже есть примененный промокод, показываем его
    if (appliedPromoCode) {
      return (
        <div className="bg-primary/10 rounded-lg p-4 mb-4">
          <div className="flex justify-between items-center">
            <div>
              <p className="font-medium text-primary flex items-center">
                <Tag className="h-4 w-4 mr-1.5" />
                {appliedPromoCode.code}
              </p>
              <p className="text-sm text-muted-foreground">
                Скидка: {appliedPromoCode.discountType === "PERCENTAGE"
                  ? `${appliedPromoCode.discountValue}%`
                  : `${appliedPromoCode.discountValue} ₽`}
              </p>
            </div>
            <Button
              variant="ghost"
              size="sm"
              onClick={handleRemovePromoCode}
              className="text-destructive"
            >
              <X className="h-4 w-4 mr-1" />
              Отменить
            </Button>
          </div>
        </div>
      );
    }

    const isLoading = isLoadingPersonalCodes || isLoadingGeneralCodes;
    const hasPersonalCodes = personalPromoCodes.length > 0;
    const hasGeneralCodes = generalPromoCodes.length > 0;

    if (isLoading) {
      return (
        <div className="flex justify-center items-center py-4">
          <Loader2 className="h-5 w-5 animate-spin mr-2 text-primary" />
          <span className="text-sm text-muted-foreground">Загрузка промокодов...</span>
        </div>
      );
    }

    return (
      <>
        {/* Доступные промокоды */}
        {(hasPersonalCodes || hasGeneralCodes) && (
          <div className="mb-4">
            {/* Персональные промокоды */}
            {hasPersonalCodes && (
              <div className="mb-3">
                <h4 className="text-sm font-medium mb-2 flex items-center">
                  <Gift className="h-4 w-4 mr-1.5 text-primary" />
                  Ваши персональные промокоды
                </h4>

                <div className="space-y-3">
                  <AnimatePresence>
                    {personalPromoCodes.map((personalCode, index) => (
                      <motion.div
                        key={personalCode.id}
                        initial={{ opacity: 0, y: 10 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: -10 }}
                        transition={{ duration: 0.3, delay: index * 0.1 }}
                        className="bg-muted/50 border border-border rounded-lg p-3 flex justify-between items-center"
                      >
                        <div className="flex-1">
                          <div className="flex items-center space-x-1">
                            <span className="font-semibold">{personalCode.code}</span>
                            <Badge variant="outline" className="ml-2 bg-primary/10 text-xs">
                              Персональный
                            </Badge>
                          </div>
                          <p className="text-xs text-muted-foreground mt-1">
                            Скидка: {personalCode.discountType === "PERCENTAGE"
                              ? `${personalCode.discountValue}%`
                              : `${personalCode.discountValue} ₽`}
                            {personalCode.description && ` • ${personalCode.description}`}
                          </p>
                        </div>

                        <div className="flex gap-2">
                          <Button
                            size="sm"
                            variant="secondary"
                            className="h-8 px-3"
                            onClick={() => handleApplyPersonalPromoCode(personalCode.code)}
                            disabled={isApplyingPromoCode}
                          >
                            {isApplyingPromoCode ? (
                              <Loader2 className="h-3.5 w-3.5 mr-1 animate-spin" />
                            ) : (
                              <Check className="h-3.5 w-3.5 mr-1" />
                            )}
                            Применить
                          </Button>
                        </div>
                      </motion.div>
                    ))}
                  </AnimatePresence>
                </div>
              </div>
            )}

            {/* Общие промокоды */}
            {hasGeneralCodes && (
              <div className="mb-3">
                <h4 className="text-sm font-medium mb-2 flex items-center">
                  <Ticket className="h-4 w-4 mr-1.5 text-primary" />
                  Доступные промокоды
                </h4>

                <div className="space-y-3">
                  <AnimatePresence>
                    {generalPromoCodes.map((generalCode, index) => (
                      <motion.div
                        key={generalCode.id}
                        initial={{ opacity: 0, y: 10 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: -10 }}
                        transition={{ duration: 0.3, delay: index * 0.1 }}
                        className="bg-muted/50 border border-border rounded-lg p-3 flex justify-between items-center"
                      >
                        <div className="flex-1">
                          <div className="flex items-center space-x-1">
                            <span className="font-semibold">{generalCode.code}</span>
                          </div>
                          <p className="text-xs text-muted-foreground mt-1">
                            Скидка: {generalCode.discountType === "PERCENTAGE"
                              ? `${generalCode.discountValue}%`
                              : `${generalCode.discountValue} ₽`}
                            {generalCode.description && ` • ${generalCode.description}`}
                          </p>
                        </div>

                        <div className="flex gap-2">
                          <Button
                            size="sm"
                            variant="secondary"
                            className="h-8 px-3"
                            onClick={() => handleApplyPersonalPromoCode(generalCode.code)}
                            disabled={isApplyingPromoCode}
                          >
                            {isApplyingPromoCode ? (
                              <Loader2 className="h-3.5 w-3.5 mr-1 animate-spin" />
                            ) : (
                              <Check className="h-3.5 w-3.5 mr-1" />
                            )}
                            Применить
                          </Button>
                        </div>
                      </motion.div>
                    ))}
                  </AnimatePresence>
                </div>
              </div>
            )}

            {/* Разделитель */}
            <div className="mt-3">
              <div className="relative">
                <div className="absolute inset-0 flex items-center">
                  <span className="w-full border-t"></span>
                </div>
                <div className="relative flex justify-center text-xs">
                  <span className="bg-background px-2 text-muted-foreground">
                    или введите другой промокод
                  </span>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Поле ввода промокода */}
        <div className="flex space-x-2 items-start mt-3">
          <div className="flex-1">
            <Input
              placeholder="Введите промокод"
              value={promoCode}
              onChange={(e) => setPromoCode(e.target.value.toUpperCase())}
              className="w-full"
              disabled={isApplyingPromoCode}
            />
          </div>
          <Button
            onClick={handleApplyPromoCode}
            disabled={!promoCode || promoCode.length < 3 || isApplyingPromoCode}
            variant="secondary"
          >
            {isApplyingPromoCode ? (
              <>
                <Loader2 className="h-4 w-4 mr-1 animate-spin" />
                Проверка...
              </>
            ) : "Применить"}
          </Button>
        </div>
      </>
    );
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5 }}
      style={{ overflow: 'visible', position: 'relative', height: 'auto' }}
      className="booking-form-container"
    >
      {/* Employee Details Dialog */}
      <Dialog open={openEmployeeDetails} onOpenChange={setOpenEmployeeDetails}>
        <DialogContent className="max-w-lg">
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.3 }}
          >
            <DialogHeader className="flex flex-col items-center text-center space-y-4 pt-3">
              <motion.div
                initial={{ scale: 0.8, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                transition={{
                  type: "spring",
                  stiffness: 300,
                  damping: 20,
                  delay: 0.1
                }}
                className="relative"
              >
                <div className="relative overflow-hidden rounded-full border-4 border-primary/10 shadow-xl">
                  <Avatar className="h-28 w-28 md:h-32 md:w-32">
                    <AvatarImage
                      src={selectedEmployeeDetails?.image || selectedEmployeeDetails?.avatar}
                      alt={selectedEmployeeDetails?.name || ""}
                      className="object-cover"
                    />
                    <AvatarFallback className="bg-primary/5 text-primary text-2xl">
                      {selectedEmployeeDetails?.name ? selectedEmployeeDetails.name.split(' ').map(n => n[0]).join('').toUpperCase() : ""}
                    </AvatarFallback>
                  </Avatar>
                </div>
                {selectedEmployeeDetails?.rating && (
                  <motion.div
                    initial={{ scale: 0, opacity: 0 }}
                    animate={{ scale: 1, opacity: 1 }}
                    transition={{ delay: 0.3, duration: 0.2 }}
                    className="absolute -bottom-2 -right-2 bg-primary text-primary-foreground rounded-full px-2 py-1 text-xs font-medium flex items-center gap-1 shadow-md"
                  >
                    <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="h-3 w-3 fill-current"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"></polygon></svg>
                    {typeof selectedEmployeeDetails.rating === 'number'
                      ? selectedEmployeeDetails.rating.toFixed(1)
                      : selectedEmployeeDetails.rating}
                  </motion.div>
                )}
              </motion.div>
              <div className="space-y-1">
                <motion.div
                  initial={{ opacity: 0, y: 5 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: 0.2 }}
                >
                  <DialogTitle className="text-xl">
                    {selectedEmployeeDetails?.name}
                  </DialogTitle>
                </motion.div>
                <motion.div
                  initial={{ opacity: 0, y: 5 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: 0.3 }}
                >
                  <DialogDescription className="text-base">
                    {selectedEmployeeDetails?.position}
                  </DialogDescription>
                </motion.div>
              </div>
            </DialogHeader>
          </motion.div>

          <ScrollArea className="max-h-[60vh] mt-2 pr-4">
            {employeeDetailsLoading ? (
              <div className="space-y-4 p-1 animate-pulse">
                <div className="rounded-lg bg-muted/30 p-3 border h-24"></div>
                <div className="rounded-lg bg-muted/30 p-3 border h-32"></div>
                <div className="rounded-lg bg-muted/30 p-3 border h-20"></div>
              </div>
            ) : (
              <motion.div
                className="space-y-5 p-1"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ delay: 0.2 }}
              >
                <motion.div
                  initial={{ opacity: 0, x: -10 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: 0.3 }}
                  className="rounded-lg bg-muted/20 p-4 border shadow-sm"
                >
                  <h4 className="font-medium mb-2 flex items-center gap-2 text-primary">
                    <User className="h-4 w-4" />
                    О {terminology.specialist}
                  </h4>
                  <p className="text-sm text-muted-foreground">
                    {selectedEmployeeDetails?.bio ||
                      "Опытный профессионал с индивидуальным подходом к каждому клиенту. Специализируется на создании стильных образов и предоставлении качественных услуг."}
                  </p>
                </motion.div>

                <motion.div
                  initial={{ opacity: 0, x: -10 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: 0.4 }}
                  className="rounded-lg bg-muted/20 p-4 border shadow-sm"
                >
                  <h4 className="font-medium mb-3 flex items-center gap-2 text-primary">
                    <Scissors className="h-4 w-4" />
                    Специализация
                  </h4>
                  <ul className="text-sm space-y-2 pl-1">
                    {selectedEmployeeDetails?.specializations ? (
                      selectedEmployeeDetails.specializations.map((spec, index) => (
                        <motion.li
                          key={index}
                          initial={{ opacity: 0, x: -5 }}
                          animate={{ opacity: 1, x: 0 }}
                          transition={{ delay: 0.4 + index * 0.1 }}
                          className="flex items-center gap-2"
                        >
                          <div className="rounded-full bg-primary/10 p-1 flex-shrink-0">
                            <Check className="h-3 w-3 text-primary" />
                          </div>
                          <span>{spec}</span>
                        </motion.li>
                      ))
                    ) : (
                      <>
                        <motion.li
                          initial={{ opacity: 0, x: -5 }}
                          animate={{ opacity: 1, x: 0 }}
                          transition={{ delay: 0.5 }}
                          className="flex items-center gap-2"
                        >
                          <div className="rounded-full bg-primary/10 p-1 flex-shrink-0">
                            <Check className="h-3 w-3 text-primary" />
                          </div>
                          <span>Стрижки различной сложности</span>
                        </motion.li>
                        <motion.li
                          initial={{ opacity: 0, x: -5 }}
                          animate={{ opacity: 1, x: 0 }}
                          transition={{ delay: 0.6 }}
                          className="flex items-center gap-2"
                        >
                          <div className="rounded-full bg-primary/10 p-1 flex-shrink-0">
                            <Check className="h-3 w-3 text-primary" />
                          </div>
                          <span>Окрашивание волос</span>
                        </motion.li>
                        <motion.li
                          initial={{ opacity: 0, x: -5 }}
                          animate={{ opacity: 1, x: 0 }}
                          transition={{ delay: 0.7 }}
                          className="flex items-center gap-2"
                        >
                          <div className="rounded-full bg-primary/10 p-1 flex-shrink-0">
                            <Check className="h-3 w-3 text-primary" />
                          </div>
                          <span>Укладка и прически</span>
                        </motion.li>
                      </>
                    )}
                  </ul>
                </motion.div>

                <motion.div
                  initial={{ opacity: 0, x: -10 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: 0.5 }}
                  className="rounded-lg bg-muted/20 p-4 border shadow-sm"
                >
                  <h4 className="font-medium mb-2 flex items-center gap-2 text-primary">
                    <Badge className="h-4 w-4" />
                    Опыт работы
                  </h4>
                  <p className="text-sm text-muted-foreground">
                    {selectedEmployeeDetails?.experience ||
                      `Более 5 лет успешной работы в индустрии ${industryConfig.name.toLowerCase()}. Регулярно проходит курсы повышения квалификации.`}
                  </p>
                </motion.div>
              </motion.div>
            )}
          </ScrollArea>

          <DialogFooter className="mt-2">
            <motion.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.6 }}
              className="w-full"
            >
              <Button
                onClick={() => setOpenEmployeeDetails(false)}
                className="w-full"
                size="lg"
              >
                Закрыть
              </Button>
            </motion.div>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Success notification positioned outside of Card component */}
      {formSubmitted && (
        <motion.div
          className="fixed inset-0 z-[9999] flex flex-col items-center justify-center bg-background/95 backdrop-blur-sm"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 0.3 }}
          style={{ position: 'fixed', top: 0, left: 0, right: 0, bottom: 0 }}
        >
          <motion.div
            initial={{ scale: 0.5, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            transition={{
              duration: 0.5,
              delay: 0.2,
              type: "spring",
              stiffness: 200
            }}
            className="p-3 sm:p-4 bg-primary/10 rounded-full mb-4 sm:mb-6"
          >
            <BadgeCheck className="h-10 w-10 sm:h-16 sm:w-16 text-primary" />
          </motion.div>
          <motion.h2
            initial={{ y: 20, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            transition={{ delay: 0.3, duration: 0.5 }}
            className="text-xl sm:text-2xl font-bold mb-2"
          >
            Запись создана!
          </motion.h2>
          <motion.p
            initial={{ y: 20, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            transition={{ delay: 0.4, duration: 0.5 }}
            className="text-sm sm:text-base text-muted-foreground text-center max-w-sm mb-4 sm:mb-6 px-4"
          >
            Ваша запись успешно создана. Переадресация на страницу со всеми записями...
          </motion.p>
          <motion.div
            initial={{ y: 20, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            transition={{ delay: 0.5, duration: 0.5 }}
            className="w-full max-w-[200px] px-4"
          >
            <Button disabled className="w-full">
              <span className="mr-2">Перенаправление</span>
              <div className="h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent" />
            </Button>
          </motion.div>
        </motion.div>
      )}

      <Card className="relative overflow-visible max-h-none">
        <CardHeader className="bg-muted/30 pb-4 sm:pb-8">
          <CardTitle className="text-xl sm:text-2xl">Запись на услуги</CardTitle>
          <CardDescription className="text-sm sm:text-base">
            Заполните информацию для бронирования услуги
          </CardDescription>

          <div className="flex justify-between items-center mt-4 sm:mt-6 max-w-2xl mx-auto px-2">
            <div className="flex-1 relative mx-1 sm:mx-3">
              {renderStepIndicator(1, <MapPin className="h-5 w-5 sm:h-5 sm:w-5" />, "Услуга")}
            </div>

            <div className="flex-1 relative mx-1 sm:mx-3">
              {renderStepIndicator(2, <User className="h-5 w-5 sm:h-5 sm:w-5" />, terminology.specialist.charAt(0).toUpperCase() + terminology.specialist.slice(1))}
            </div>

            <div className="flex-1 relative mx-1 sm:mx-3">
              {renderStepIndicator(3, <Clock className="h-5 w-5 sm:h-5 sm:w-5" />, "Время")}
            </div>

            <div className="flex-1 mx-1 sm:mx-3">
              {renderStepIndicator(4, <ClipboardList className="h-5 w-5 sm:h-5 sm:w-5" />, "Детали")}
            </div>
          </div>
        </CardHeader>

        <CardContent className="pt-4 sm:pt-8 px-4 sm:px-6 overflow-visible">
          <form className="space-y-4 sm:space-y-6" onSubmit={(e) => e.preventDefault()}>
            <AnimatePresence mode="wait">
              {currentStep === 1 && (
                <motion.div
                  key="step1"
                  variants={fadeIn}
                  initial="hidden"
                  animate="visible"
                  exit="exit"
                  className="space-y-4 sm:space-y-6"
                >
                  <div>
                    <h3 className="text-center text-base sm:text-lg font-medium mb-4 flex items-center justify-center gap-2">
                      <MapPin className="h-5 w-5 text-primary" />
                      Выберите {terminology.location}
                    </h3>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      {salons.map((salon) => (
                        <motion.div
                          key={salon.id}
                          whileHover={{ scale: 1.005 }}
                          whileTap={{ scale: 0.99 }}
                          style={{ transformOrigin: 'center center' }}
                          onClick={() => setSalonId(salon.id)}
                          className={`cursor-pointer border rounded-2xl p-5 transition-all duration-300 relative overflow-hidden ${salonId === salon.id
                              ? 'border-primary bg-gradient-to-br from-primary/10 to-primary/5 shadow-lg shadow-primary/10 dark:shadow-primary/5'
                              : 'border-border/60 hover:border-primary/30 hover:bg-muted/30 hover:shadow-md'
                            }`}
                        >
                          {salonId === salon.id && (
                            <motion.div
                              initial={{ opacity: 0 }}
                              animate={{ opacity: 1 }}
                              className="absolute top-0 right-0 w-16 h-16 overflow-hidden"
                            >
                              <div className="absolute top-0 right-0 bg-primary text-primary-foreground text-xs w-24 text-center py-1 rotate-45 translate-y-2 translate-x-6 shadow-sm">
                                Выбран
                              </div>
                            </motion.div>
                          )}

                          <div className="flex items-start gap-4">
                            <div className={`p-3 rounded-xl ${salonId === salon.id
                                ? 'bg-primary text-primary-foreground shadow-md'
                                : 'bg-muted text-muted-foreground group-hover:bg-primary/20'
                              } transition-all duration-300`}>
                              <MapPin className="h-6 w-6" />
                            </div>
                            <div className="flex-1">
                              <h4 className={`font-medium text-base mb-1.5 flex items-center ${salonId === salon.id ? 'text-primary' : ''
                                }`}>
                                {salon.name}
                                {salonId === salon.id && (
                                  <motion.div
                                    initial={{ scale: 0 }}
                                    animate={{ scale: 1 }}
                                    transition={{ type: "spring", damping: 10 }}
                                    className="ml-2"
                                  >
                                    <Check className="h-4 w-4 text-primary" />
                                  </motion.div>
                                )}
                              </h4>
                              <p className="text-sm text-muted-foreground flex items-center">
                                {salon.rating !== undefined ? (
                                  <>
                                    <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="currentColor" stroke="none" className="text-amber-400 mr-1.5">
                                      <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"></polygon>
                                    </svg>
                                    <span className="font-medium text-amber-600">
                                      {salon.rating.toFixed(1)}
                                    </span>
                                  </>
                                ) : (
                                  <>
                                    <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="currentColor" stroke="none" className="text-amber-400 mr-1.5">
                                      <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"></polygon>
                                    </svg>
                                    <span className="font-medium text-amber-600">5.0</span>
                                  </>
                                )}
                              </p>
                              <div className="mt-3 flex items-center text-sm text-muted-foreground">
                                <MapPin className="h-3.5 w-3.5 mr-1.5 text-primary/70" />
                                {salon.address}
                              </div>
                              <div className="mt-2 flex flex-wrap gap-2">
                                {salon.features && salon.features.length > 0 ? (
                                  salon.features.map((feature, index) => (
                                    <Badge
                                      key={`${salon.id}-feature-${index}`}
                                      variant="outline"
                                      className="bg-primary/5 text-xs py-0"
                                    >
                                      {feature}
                                    </Badge>
                                  ))
                                ) : (
                                  <span className="text-xs text-muted-foreground italic">
                                    Нет информации об особенностях
                                  </span>
                                )}
                              </div>
                            </div>
                          </div>

                          <div className={`absolute bottom-0 left-0 right-0 h-1 ${salonId === salon.id ? 'bg-primary' : 'bg-transparent'} transition-all duration-300`}></div>
                        </motion.div>
                      ))}
                    </div>
                  </div>

                  <AnimatePresence>
                    {salonId && (
                      <motion.div
                        initial={{ opacity: 0, height: 0 }}
                        animate={{ opacity: 1, height: "auto" }}
                        exit={{ opacity: 0, height: 0 }}
                        transition={{ duration: 0.3 }}
                        className="space-y-4"
                      >
                        <h3 className="text-center text-base sm:text-lg font-medium mb-4 flex items-center justify-center gap-2">
                          <Scissors className="h-5 w-5 text-primary" />
                          Выберите услугу
                        </h3>

                        <div className="flex flex-col items-center gap-3 max-h-[350px] overflow-y-auto px-2 py-2">
                          {filteredServices.map((service) => (
                            <motion.div
                              key={service.id}
                              whileHover={{ scale: 1.005 }}
                              whileTap={{ scale: 0.98 }}
                              style={{ transformOrigin: 'center', width: '100%' }}
                              onClick={() => setServiceId(service.id)}
                              className={`cursor-pointer border h-[60px] rounded-lg p-3 transition-all duration-300 relative overflow-hidden w-full ${serviceId === service.id
                                  ? 'border-primary bg-primary/5'
                                  : 'border-border bg-background hover:bg-muted/30'
                                }`}
                              tabIndex={0}
                            >
                              <div className="flex items-center h-full">
                                <div className={`mr-4 p-2 rounded-lg ${serviceId === service.id
                                    ? 'bg-primary text-primary-foreground'
                                    : 'bg-muted text-muted-foreground'
                                  }`}>
                                  <Scissors className="h-4 w-4" />
                                </div>

                                <div className="flex flex-col flex-1">
                                  <h4 className={`font-medium text-base ${serviceId === service.id ? 'text-primary' : ''
                                    }`}>
                                    {service.name}
                                  </h4>

                                  <div className="flex items-center text-xs text-muted-foreground">
                                    <Clock className="h-3 w-3 mr-1" />
                                    <span>{service.duration} мин.</span>
                                  </div>
                                </div>

                                <div className="flex items-center text-xs font-medium ml-auto mr-2">
                                  <CreditCard className="h-3 w-3 mr-1 text-muted-foreground" />
                                  <span>{service.price} ₽</span>
                                </div>

                                {serviceId === service.id && (
                                  <Check className="h-4 w-4 text-primary ml-2" />
                                )}
                              </div>
                            </motion.div>
                          ))}
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>

                  <div className="pt-2 sm:pt-4 flex justify-end">
                    <Button
                      type="button"
                      disabled={!serviceId}
                      onClick={() => setCurrentStep(2)}
                      size="default"
                      className="text-sm sm:text-base h-10 sm:h-11 px-5 sm:px-6"
                    >
                      Далее
                    </Button>
                  </div>
                </motion.div>
              )}

              {currentStep === 2 && (
                <motion.div
                  key="step2"
                  variants={fadeIn}
                  initial="hidden"
                  animate="visible"
                  exit="exit"
                  className="space-y-4 sm:space-y-6"
                >
                  <h3 className="text-center text-base sm:text-lg font-medium mb-4 flex items-center justify-center gap-2">
                    <User className="h-5 w-5 text-primary" />
                    Выберите {terminology.specialist}
                  </h3>

                  <div className="grid gap-4 sm:grid-cols-2">
                    {employees.map((employee) => (
                      <motion.div
                        key={employee.id}
                        whileHover={{ scale: 1.005 }}
                        whileTap={{ scale: 0.99 }}
                        style={{ transformOrigin: 'center center' }}
                        onClick={(e) => {
                          e.stopPropagation();
                          setEmployeeId(employee.id);
                        }}
                        className={`cursor-pointer border rounded-2xl p-5 transition-all duration-300 relative overflow-hidden ${employeeId === employee.id
                            ? 'border-primary bg-gradient-to-br from-primary/10 to-primary/5 shadow-lg shadow-primary/10 dark:shadow-primary/5'
                            : 'border-border/60 hover:border-primary/30 hover:bg-muted/30 hover:shadow-md'
                          }`}
                      >
                        {employeeId === employee.id && (
                          <motion.div
                            initial={{ opacity: 0 }}
                            animate={{ opacity: 1 }}
                            className="absolute top-0 right-0 w-16 h-16 overflow-hidden"
                          >
                            <div className="absolute top-0 right-0 bg-primary text-primary-foreground text-xs w-24 text-center py-1 rotate-45 translate-y-2 translate-x-6 shadow-sm">
                              Выбран
                            </div>
                          </motion.div>
                        )}

                        <div className="flex items-start gap-4">
                          <div className={`p-1 rounded-xl overflow-hidden ${employeeId === employee.id
                              ? 'ring-2 ring-primary shadow-md'
                              : 'ring-1 ring-border'
                            }`}>
                            <Avatar className="h-14 w-14">
                              <AvatarImage
                                src={employee.image || employee.avatar}
                                alt={employee.name}
                              />
                              <AvatarFallback className={`${employeeId === employee.id
                                  ? 'bg-primary text-primary-foreground'
                                  : 'bg-muted text-muted-foreground'
                                }`}>
                                {employee.name.split(' ').map(n => n[0]).join('').toUpperCase()}
                              </AvatarFallback>
                            </Avatar>
                          </div>
                          <div className="flex-1">
                            <h4 className={`font-medium text-base mb-1.5 flex items-center ${employeeId === employee.id ? 'text-primary' : ''
                              }`}>
                              {employee.name}
                              {employeeId === employee.id && (
                                <motion.div
                                  initial={{ scale: 0 }}
                                  animate={{ scale: 1 }}
                                  transition={{ type: "spring", damping: 10 }}
                                  className="ml-2"
                                >
                                  <Check className="h-4 w-4 text-primary" />
                                </motion.div>
                              )}
                            </h4>
                            <div className="flex items-center">
                              <span className="text-sm text-amber-600 flex items-center self-center">
                                <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="currentColor" stroke="none" className="text-amber-400 mr-1.5">
                                  <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"></polygon>
                                </svg>
                                <span className="font-medium">
                                  {typeof employee.rating === 'number'
                                    ? employee.rating.toFixed(1)
                                    : "5.0"}
                                </span>
                              </span>
                            </div>
                            <p className="text-sm text-muted-foreground mt-1.5">{employee.position}</p>

                            <div className="mt-3 flex items-center justify-between">
                              <Button
                                variant="ghost"
                                size="sm"
                                className="h-8 px-2 gap-1 hover:bg-primary/10"
                                onClick={(e) => handleShowEmployeeDetails(employee, e)}
                              >
                                <Info className="h-3.5 w-3.5" />
                                <span className="text-xs">Подробнее</span>
                              </Button>

                              {employee.specializations && employee.specializations.length > 0 && (
                                <div className="flex flex-wrap gap-1 justify-end">
                                  <Badge variant="outline" className="bg-primary/5 text-xs py-0">
                                    {employee.specializations[0]}
                                  </Badge>
                                </div>
                              )}
                            </div>
                          </div>
                        </div>

                        <div className={`absolute bottom-0 left-0 right-0 h-1 ${employeeId === employee.id ? 'bg-primary' : 'bg-transparent'} transition-all duration-300`}></div>
                      </motion.div>
                    ))}
                  </div>

                  <div className="pt-2 sm:pt-4 flex flex-wrap justify-between gap-2">
                    <Button
                      type="button"
                      variant="outline"
                      onClick={() => setCurrentStep(1)}
                      size="default"
                      className="text-sm sm:text-base h-10 sm:h-11 px-5 sm:px-6"
                    >
                      Назад
                    </Button>
                    <Button
                      type="button"
                      disabled={!employeeId}
                      onClick={() => setCurrentStep(3)}
                      size="default"
                      className="text-sm sm:text-base h-10 sm:h-11 px-5 sm:px-6"
                    >
                      Далее
                    </Button>
                  </div>
                </motion.div>
              )}

              {currentStep === 3 && (
                <motion.div
                  key="step3"
                  variants={fadeIn}
                  initial="hidden"
                  animate="visible"
                  exit="exit"
                  className="space-y-4 sm:space-y-6"
                >
                  <div>
                    <h3 className="text-center text-base sm:text-lg font-medium mb-4 flex items-center justify-center gap-2">
                      <Clock className="h-5 w-5 text-primary" />
                      Выберите дату и время
                    </h3>
                    <p className="text-xs sm:text-sm text-muted-foreground mb-4 text-center">
                      Доступное время для записи к {selectedEmployee?.name}
                    </p>

                    <div className="pt-1 sm:pt-2 mb-6">
                      <BookingCalendar
                        serviceId={serviceId}
                        employeeId={employeeId}
                        serviceDuration={selectedService?.duration || 60}
                        onSelectDateTime={handleDateTimeSelect}
                        salonId={salonId} // Pass the salon ID to the BookingCalendar
                      />
                    </div>
                  </div>

                  <AnimatePresence>
                    {selectedDateTime && (
                      <motion.div
                        initial={{ opacity: 0, y: 20 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: -10 }}
                        transition={{ duration: 0.4, type: "spring", stiffness: 100 }}
                        className="cursor-pointer border rounded-2xl p-5 transition-all duration-300 relative overflow-hidden border-primary bg-gradient-to-br from-primary/10 to-primary/5 shadow-lg shadow-primary/10 dark:shadow-primary/5"
                      >
                        <motion.div
                          initial={{ opacity: 0 }}
                          animate={{ opacity: 1 }}
                          className="absolute top-0 right-0 w-16 h-16 overflow-hidden"
                        >
                          <div className="absolute top-0 right-0 bg-primary text-primary-foreground text-xs w-24 text-center py-1 rotate-45 translate-y-2 translate-x-6 shadow-sm">
                            Выбрано
                          </div>
                        </motion.div>

                        <div className="flex items-start gap-4">
                          <div className="p-3 rounded-xl bg-primary text-primary-foreground shadow-md transition-all duration-300">
                            <CalendarCheck className="h-6 w-6" />
                          </div>
                          <div className="flex-1">
                            <h4 className="font-medium text-base mb-2 text-primary">
                              {format(selectedDateTime, "EEEE, d MMMM", { locale: ru })}
                            </h4>
                            <div className="flex items-center gap-3 mt-2">
                              <span className="flex items-center text-sm font-medium text-muted-foreground">
                                <Clock className="h-4 w-4 mr-1.5 text-primary/70" />
                                {selectedDateTime && selectedDateTime.getUTCHours().toString().padStart(2, '0')}:{selectedDateTime && selectedDateTime.getUTCMinutes().toString().padStart(2, '0')}
                              </span>
                            </div>
                            <div className="mt-3 flex items-center justify-between">
                              <div className="flex items-center text-sm text-muted-foreground">
                                <User className="h-3.5 w-3.5 mr-1.5 text-primary/70" />
                                {selectedEmployee?.name}
                              </div>
                              <div className="text-sm font-medium">
                                {selectedService?.duration} мин.
                              </div>
                            </div>
                          </div>
                        </div>

                        <div className="absolute bottom-0 left-0 right-0 h-1 bg-primary transition-all duration-300"></div>
                      </motion.div>
                    )}
                  </AnimatePresence>

                  <div className="pt-4 sm:pt-6 flex flex-wrap justify-between gap-2">
                    <Button
                      type="button"
                      variant="outline"
                      onClick={() => setCurrentStep(2)}
                      size="default"
                      className="text-sm sm:text-base h-10 sm:h-11 px-5 sm:px-6"
                    >
                      Назад
                    </Button>
                    <motion.div
                      whileHover={{ scale: 1.03 }}
                      whileTap={{ scale: 0.97 }}
                    >
                      <Button
                        type="button"
                        disabled={!selectedDateTime}
                        onClick={() => setCurrentStep(4)}
                        size="default"
                        className="text-sm sm:text-base h-10 sm:h-11 px-5 sm:px-6"
                      >
                        Далее
                      </Button>
                    </motion.div>
                  </div>
                </motion.div>
              )}

              {currentStep === 4 && (
                <motion.div
                  initial={{ opacity: 0, x: 20 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: -20 }}
                  transition={{ duration: 0.3 }}
                >
                  <div className="space-y-4">
                    {/* Сводная карточка */}
                    <div className="border-primary rounded-2xl p-5 mb-5 bg-gradient-to-br from-primary/10 to-primary/5 shadow-lg shadow-primary/10 dark:shadow-primary/5 relative overflow-hidden">
                      <motion.div
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        className="absolute top-0 right-0 w-16 h-16 overflow-hidden"
                      >
                        <div className="absolute top-0 right-0 bg-primary text-primary-foreground text-xs w-24 text-center py-1 rotate-45 translate-y-2 translate-x-6 shadow-sm">
                          Выбрано
                        </div>
                      </motion.div>

                      <h3 className="text-lg font-medium mb-3 flex items-center">
                        <Clipboard className="h-5 w-5 mr-2 text-primary" />
                        Сводка заказа
                      </h3>

                      <div className="space-y-3">
                        {/* Услуга */}
                        <div className="flex justify-between">
                          <div className="flex items-start gap-2">
                            <Scissors className="h-4 w-4 mt-0.5 text-primary/70" />
                            <div>
                              <p className="font-medium">Услуга</p>
                              <p className="text-sm text-muted-foreground">{selectedService?.name}</p>
                            </div>
                          </div>
                          <div className="text-sm font-medium">
                            {selectedService?.duration} мин.
                          </div>
                        </div>

                        {/* Специалист */}
                        <div className="pt-2 border-t">
                          <div className="flex items-start gap-2">
                            <User className="h-4 w-4 mt-0.5 text-primary/70" />
                            <div>
                              <p className="font-medium">{terminology.specialist.charAt(0).toUpperCase() + terminology.specialist.slice(1)}</p>
                              <p className="text-sm text-muted-foreground">{selectedEmployee?.name}</p>
                            </div>
                          </div>
                        </div>

                        {/* Локация */}
                        <div className="pt-2 border-t">
                          <div className="flex items-start gap-2">
                            <Store className="h-4 w-4 mt-0.5 text-primary/70" />
                            <div>
                              <p className="font-medium">{terminology.location.charAt(0).toUpperCase() + terminology.location.slice(1)}</p>
                              <p className="text-sm text-muted-foreground">{selectedSalon?.name}</p>
                              <p className="text-xs text-muted-foreground">{selectedSalon?.address}</p>
                            </div>
                          </div>
                        </div>

                        {/* Время */}
                        <div className="pt-2 border-t">
                          <div className="flex items-start gap-2">
                            <CalendarIcon className="h-4 w-4 mt-0.5 text-primary/70" />
                            <div>
                              <p className="font-medium">Дата и время</p>
                              <p className="text-sm text-muted-foreground">
                                {selectedDateTime && format(selectedDateTime, "d MMMM", { locale: ru })}, {" "}
                                <span className="font-medium text-foreground">
                                  {selectedDateTime && format(selectedDateTime, "EEEE", { locale: ru })}
                                </span> {" "}
                                в {selectedDateTime && selectedDateTime.getUTCHours().toString().padStart(2, '0')}:{selectedDateTime && selectedDateTime.getUTCMinutes().toString().padStart(2, '0')}
                              </p>
                            </div>
                          </div>
                        </div>
                      </div>
                    </div>

                    <h3 className="text-lg font-medium">Дополнительная информация</h3>

                    <div className="space-y-4">
                      <Label htmlFor="additional-info">Примечания к записи (необязательно)</Label>
                      <Textarea
                        id="additional-info"
                        placeholder={`Добавьте любую важную информацию для ${terminology.specialist}...`}
                        value={notes}
                        onChange={(e) => setNotes(e.target.value)}
                        className="h-24 resize-none"
                      />
                    </div>

                    {/* Поле для ввода промокода */}
                    <div className="pt-4 border-t mt-6">
                      {renderPromoCodes()}
                    </div>

                    {/* Итоговая стоимость */}
                    <div className="border-t pt-4 mt-6">
                      <div className="flex justify-between items-center mb-2">
                        <span className="text-muted-foreground">Стоимость услуги:</span>
                        <span>{originalPrice} ₽</span>
                      </div>

                      {appliedPromoCode && (
                        <div className="flex justify-between items-center mb-2 text-primary">
                          <span>Скидка:</span>
                          <span>-{appliedPromoCode.discountAmount} ₽</span>
                        </div>
                      )}

                      <div className="flex justify-between items-center font-medium text-lg pt-2 border-t">
                        <span>Итого к оплате:</span>
                        <span className="text-primary">{finalPrice} ₽</span>
                      </div>
                    </div>

                    {/* Согласие на обработку данных */}
                    <div className="flex flex-row items-start space-x-3 space-y-0 rounded-md p-4 border border-border/50 bg-muted/30 mt-4">
                      <Checkbox
                        id="consent"
                        checked={consent}
                        onCheckedChange={(checked) => setConsent(checked as boolean)}
                      />
                      <div className="space-y-1 leading-none">
                        <Label
                          htmlFor="consent"
                          className="text-sm font-medium leading-none peer-disabled:cursor-not-allowed peer-disabled:opacity-70 cursor-pointer"
                        >
                          Я согласен на обработку моих персональных данных в соответствии с{" "}
                          <Link href="/privacy" className="text-primary hover:underline" target="_blank">
                            Политикой конфиденциальности
                          </Link>
                          {" "}и принимаю условия{" "}
                          <Link href="/terms" className="text-primary hover:underline" target="_blank">
                            Пользовательского соглашения
                          </Link>
                        </Label>
                      </div>
                    </div>

                    <div className="pt-6 flex flex-wrap justify-between gap-2">
                      <Button
                        type="button"
                        variant="outline"
                        onClick={() => setCurrentStep(3)}
                        size="default"
                        className="text-sm sm:text-base h-10 sm:h-11 px-5 sm:px-6"
                      >
                        Назад
                      </Button>
                      <motion.div
                        whileHover={{ scale: 1.02, x: 2 }}
                        whileTap={{ scale: 0.98 }}
                      >
                        <Button
                          type="button"
                          onClick={handleSubmit}
                          disabled={loading || !selectedDateTime}
                          size="default"
                          className="text-sm sm:text-base h-10 sm:h-11 px-5 sm:px-6"
                        >
                          {loading ? (
                            <span className="flex items-center">
                              <span className="mr-2">Создание записи</span>
                              <div className="h-4 w-4 sm:h-4 sm:w-4 animate-spin rounded-full border-2 border-current border-t-transparent" />
                            </span>
                          ) : "Подтвердить запись"}
                        </Button>
                      </motion.div>
                    </div>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </form>
        </CardContent>
      </Card>
    </motion.div>
  );
}); 