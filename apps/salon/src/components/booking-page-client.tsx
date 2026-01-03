"use client";

import { Header } from "@/components/header";
import { BookingForm } from "@/components/booking-form";
import { useTelegram } from "@/components/telegram-provider";
import { useEffect, useState, useRef } from "react";
import { useSession } from "next-auth/react";
import { motion, AnimatePresence } from "framer-motion";
import { 
  CalendarIcon, 
  Clock, 
  Users, 
  MapPin, 
  Scissors, 
  Info, 
  ChevronRight,
  BadgeCheck,
  Calendar,
  CalendarCheck,
  Star,
  Sparkles,
  Timer,
  Banknote,
  Clock4,
  Search,
  Tag,
  X,
  Loader2,
  Gift,
  Ticket,
  Check
} from "lucide-react";
import Image from "next/image";
import { toast } from "sonner";
import { 
  Card, 
  CardContent, 
  CardDescription, 
  CardFooter, 
  CardHeader, 
  CardTitle 
} from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { Badge } from "@/components/ui/badge";
import { logger } from '@/lib/logger';
import { BentoGrid, BentoItem } from "@/components/ui/bento-grid";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { BookingCalendar } from "@/components/booking-calendar";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { format } from "date-fns";
import { ru } from "date-fns/locale";
import { CoachSchedulingCard } from "@/components/coach-scheduling-card";
import { HowItWorks } from "@/components/how-it-works";

// Use the same types as in BookingForm
type Salon = {
  id: string;
  name: string;
  address: string;
  phone: string;
  image?: string;
};

type Service = {
  id: string;
  name: string;
  description?: string;
  duration: number;
  price: number;
  salonId?: string;
  salon?: Salon;
  category?: string;
  iconName?: string;
  salonServices?: {
    salonId: string;
    salon: Salon;
  }[];
  salons?: {
    salonId: string;
    salonName?: string;
    id?: string;
  }[];
  popularity?: number;
  appointmentCount?: number;
};

// Добавляем тип для личного промокода
type PersonalPromoCode = {
  id: string;
  code: string;
  description: string | null;
  discountType: "PERCENTAGE" | "FIXED_AMOUNT";
  discountValue: number;
  assignedAt: string;
};

// Define Employee type
type Employee = {
  id: string;
  name: string;
  image?: string;
  position?: string;
  rating?: number;
  bio?: string;
  services?: any[];
  reviews?: any[];
};

export function BookingPageClient({ 
  serviceId 
}: { 
  serviceId?: string 
}) {
  const { data: session, status } = useSession();
  const { webApp } = useTelegram();
  const [loading, setLoading] = useState(true);
  const [services, setServices] = useState<Service[]>([]);
  const [salons, setSalons] = useState<Salon[]>([]);
  const [currentStep, setCurrentStep] = useState(1);
  const [selectedServiceId, setSelectedServiceId] = useState<string | null>(serviceId || null);
  const [selectedSalonId, setSelectedSalonId] = useState<string | null>(null);
  const [showAuthWarning, setShowAuthWarning] = useState(false);
  const timeChecked = useRef(false);
  const [salonSearchQuery, setSalonSearchQuery] = useState("");
  const [serviceSearchQuery, setServiceSearchQuery] = useState("");
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [selectedEmployeeId, setSelectedEmployeeId] = useState<string | null>(null);
  const [isLoadingEmployees, setIsLoadingEmployees] = useState(false);
  const [selectedDateTime, setSelectedDateTime] = useState<Date | null>(null);
  const [notes, setNotes] = useState<string>("");
  const [submitting, setSubmitting] = useState(false);
  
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
  
  // Используем ref для отслеживания последнего запроса
  const lastRequestIdRef = useRef<string>('');
  
  const isTelegramApp = Boolean(webApp);
  
  // Функция для создания доступного времени записи
  const generateAvailableTimeSlots = (): DaySchedule[] => {
    const currentDate = new Date();
    const result: DaySchedule[] = [];
    
    // Генерируем расписание на неделю вперед
    for (let i = 0; i < 7; i++) {
      const date = new Date(currentDate);
      date.setDate(date.getDate() + i);
      
      // Форматируем дату
      const formattedDate = format(date, "dd MMM", { locale: ru });
      
      // Определяем название дня
      let dayName = format(date, "EEE", { locale: ru });
      if (i === 0) {
        dayName = "Сегодня";
      } else if (i === 1) {
        dayName = "Завтра";
      }
      
      // Генерируем случайные слоты времени
      const slots: TimeSlot[] = [];
      const workingHours = [];
      
      // Рабочие часы с 10:00 до 20:00
      for (let hour = 10; hour < 20; hour++) {
        // Каждый час и полчаса
        workingHours.push(`${hour}:00`);
        workingHours.push(`${hour}:30`);
      }
      
      // Выбираем случайные доступные слоты
      for (const time of workingHours) {
        const [hours, minutes] = time.split(':').map(Number);
        const formattedTime = `${hours.toString().padStart(2, '0')}:${minutes.toString().padStart(2, '0')} ${hours >= 12 ? "PM" : "AM"}`;
        
        // 70% вероятность, что слот будет доступен
        const available = Math.random() > 0.3;
        slots.push({ time: formattedTime, available });
      }
      
      const hasAvailability = slots.some(slot => slot.available);
      
      result.push({
        date: formattedDate,
        dayName,
        dayNumber: date.getDate(),
        slots,
        hasAvailability
      });
    }
    
    return result;
  };
  
  // Генерируем расписание при первой загрузке
  const [weekSchedule, setWeekSchedule] = useState(generateAvailableTimeSlots());
  
  // Effect to fetch services and salons
  useEffect(() => {
    const fetchData = async () => {
      try {
        const [servicesRes, salonsRes] = await Promise.all([
          fetch('/api/services'),
          fetch('/api/salons')
        ]);

        if (servicesRes.ok && salonsRes.ok) {
          const [servicesData, salonsData] = await Promise.all([
            servicesRes.json(),
            salonsRes.json()
          ]);

          // Log the raw data for debugging
          console.log('Raw services data:', servicesData);

          // Validate and transform services data
          const validServices = Array.isArray(servicesData) 
            ? servicesData
                .filter((service): service is Service => 
                  service && 
                  typeof service === 'object' && 
                  typeof service.id === 'string' && 
                  typeof service.name === 'string' &&
                  typeof service.duration === 'number' &&
                  typeof service.price === 'number'
                )
                .map(service => ({
                  ...service,
                  // Ensure all required fields have default values
                  description: service.description || "Профессиональная услуга от наших мастеров",
                  category: service.category || "Услуга",
                  duration: service.duration || 0,
                  price: service.price || 0
                }))
            : [];

          // Log the transformed data for debugging
          console.log('Transformed services:', validServices);

          // Validate and transform salons data
          const validSalons = Array.isArray(salonsData)
            ? salonsData.filter((salon): salon is Salon =>
                salon &&
                typeof salon === 'object' &&
                typeof salon.id === 'string' &&
                typeof salon.name === 'string' &&
                typeof salon.address === 'string' &&
                typeof salon.phone === 'string'
              )
            : [];

          setServices(validServices);
          setSalons(validSalons);
        } else {
          console.error('Error fetching data:', {
            services: servicesRes.status,
            salons: salonsRes.status
          });
          toast.error('Ошибка при загрузке данных');
        }
      } catch (error) {
        console.error('Error fetching data:', error);
        toast.error('Ошибка при загрузке данных');
      } finally {
        setLoading(false);
      }
    };

    if (session?.user) {
      fetchData();
    }
  }, [session]);

  // Effect to handle initial service ID
  useEffect(() => {
    if (serviceId) {
      setSelectedServiceId(serviceId);
      // Если у нас уже есть ID услуги и массив услуг, то сразу переходим к выбору мастера
      if (services.length > 0) {
        const service = services.find(s => s.id === serviceId);
        if (service?.salonId) {
          setSelectedSalonId(service.salonId);
          setCurrentStep(3);
          // Важно: передаем конкретные значения, не полагаясь на состояние
          fetchEmployees(serviceId, service.salonId);
        }
      }
    }
  }, [serviceId, services]);

  const fetchEmployees = async (serviceId?: string, salonId?: string) => {
    try {
      // Проверяем, что параметры переданы или используем текущие состояния
      const currentServiceId = serviceId || selectedServiceId;
      const currentSalonId = salonId || selectedSalonId;
      
      // Проверяем, что у нас есть все необходимые параметры
      if (!currentServiceId || !currentSalonId) {
        console.error('Отсутствуют необходимые параметры:', {
          serviceId: currentServiceId,
          salonId: currentSalonId
        });
        toast.error('Не удалось загрузить мастеров: отсутствуют параметры');
        return;
      }
      
      // Очищаем список мастеров и показываем состояние загрузки
      setEmployees([]);
      setIsLoadingEmployees(true);
      
      // Создаем уникальный идентификатор для текущего запроса
      const requestId = `${currentSalonId}-${currentServiceId}-${Date.now()}`;
      lastRequestIdRef.current = requestId;

      console.log(`Загрузка мастеров для salon=${currentSalonId}, service=${currentServiceId}`);
      
      const res = await fetch(`/api/employees?salonId=${currentSalonId}&serviceId=${currentServiceId}`);
      
      // Проверяем, не устарел ли наш запрос
      if (lastRequestIdRef.current !== requestId) {
        console.log('Ignoring stale request', requestId);
        return; // Этот запрос устарел, игнорируем результат
      }
      
      if (res.ok) {
        const data = await res.json();
        console.log('Получены данные о мастерах:', data);
        
        // Еще раз проверяем, актуален ли запрос перед обновлением интерфейса
        if (lastRequestIdRef.current === requestId) {
          if (Array.isArray(data) && data.length > 0) {
            // Проверяем и конвертируем данные
            const validEmployees = data.map(item => {
              // Проверяем, что item это объект с необходимыми полями
              if (item && typeof item === 'object' && 'id' in item && typeof item.id === 'string') {
                return {
                  id: item.id,
                  name: typeof item.name === 'string' ? item.name : 'Имя не указано',
                  image: typeof item.image === 'string' ? item.image : undefined,
                  position: typeof item.position === 'string' ? item.position : undefined,
                  rating: typeof item.rating === 'number' ? item.rating : undefined
                } as Employee;
              }
              
              // В случае неправильного формата возвращаем null
              console.warn('Некорректный формат данных о мастере:', item);
              return null;
            }).filter(Boolean) as Employee[]; // Отфильтровываем null и приводим к типу Employee[]
            
            setEmployees(validEmployees);
          } else {
            console.warn('Список мастеров пуст или в неверном формате:', data);
            setEmployees([]);
            toast.error('Нет доступных мастеров для выбранной услуги в этом салоне');
          }
        }
      } else {
        console.error('Error fetching employees:', res.status);
        toast.error('Ошибка при загрузке мастеров');
        if (lastRequestIdRef.current === requestId) {
          setEmployees([]);
        }
      }
    } catch (error) {
      console.error('Error fetching employees:', error);
      toast.error('Ошибка при загрузке мастеров');
    } finally {
      // В любом случае скрываем индикатор загрузки
      setIsLoadingEmployees(false);
    }
  };

  // Эффективнее проверять популярность по полю popularity или на основе количества заказов
  const isServicePopular = (service: Service) => {
    // Проверяем наличие поля popularity или appointmentCount
    if (service.popularity !== undefined) {
      return service.popularity > 7; // Условный порог популярности
    }
    if (service.appointmentCount !== undefined) {
      return service.appointmentCount > 10; // Если больше 10 записей - популярная
    }
    
    // Безопасно приводим к строке
    const name = typeof service.name === 'string' ? service.name.toLowerCase() : '';
    const iconName = typeof service.iconName === 'string' ? service.iconName.toLowerCase() : '';
    const category = typeof service.category === 'string' ? service.category.toLowerCase() : '';
    
    // Если нет других данных, используем резервный способ определения популярных услуг
    return service.price > 800 && name.includes('спа') || 
           iconName === 'spa' || 
           name.includes('массаж') ||
           category.includes('популярн');
  };

  // Получаем соответствующую иконку для категории услуги
  const getServiceIcon = (service: Service): React.ReactElement => {
    // Проверяем iconName и безопасно приводим к строке
    const iconName = typeof service.iconName === 'string' ? service.iconName.toLowerCase() : '';
    const category = typeof service.category === 'string' ? service.category.toLowerCase() : '';
    
    // Расширенный набор иконок
    if (iconName.includes('spa') || category.includes('spa') || category.includes('спа')) {
      return <Sparkles className="w-4 h-4 text-purple-500" />;
    }
    if (iconName.includes('manicure') || category.includes('ман') || category.includes('ногт')) {
      return <Star className="w-4 h-4 text-pink-500" />;
    }
    if (iconName.includes('haircut') || category.includes('стриж') || category.includes('воло')) {
      return <Scissors className="w-4 h-4 text-blue-500" />;
    }
    if (iconName.includes('massage') || category.includes('масс')) {
      return <Sparkles className="w-4 h-4 text-emerald-500" />;
    }
    if (iconName.includes('makeup') || category.includes('макияж')) {
      return <Star className="w-4 h-4 text-rose-500" />;
    }
    
    // Стандартная иконка по умолчанию
    return <Scissors className="w-4 h-4 text-primary" />;
  };

  // После выбора услуги сразу перейти к выбору мастера
  const handleServiceSelect = (serviceId: string) => {
    // Очищаем список мастеров перед переходом к их выбору
    setEmployees([]);
    setSelectedServiceId(serviceId);
    setCurrentStep(3);
    
    // Передаем конкретные значения serviceId и salonId, не полагаясь на состояние
    // которое может еще не обновиться
    if (selectedSalonId) {
      fetchEmployees(serviceId, selectedSalonId);
    } else {
      console.error('Не выбран салон');
      toast.error('Ошибка: не выбран салон');
    }
  };

  const createSalonBentoItems = (salons: Salon[]): BentoItem[] => {
    if (!Array.isArray(salons)) {
      console.error('Salons is not an array:', salons);
      return [];
    }

    return salons.map((salon, index) => ({
      title: salon.name,
      description: salon.address,
      icon: <MapPin className="h-4 w-4 text-primary" />,
      status: "Открыто",
      tags: [
        "Пн-Вс: 10:00 - 20:00",
        salon.phone
      ],
      colSpan: index % 3 === 0 ? 2 : 1,
      hasPersistentHover: index % 3 === 0,
      onClick: () => handleSalonSelect(salon.id),
      image: salon.image || "/bg/salon-default.jpg",
    }));
  };

  const handleSalonSelect = (salonId: string) => {
    setSelectedSalonId(salonId);
    setCurrentStep(2);
  };

  const createServiceBentoItems = (services: Service[], selectedId: string | null = null): BentoItem[] => {
    if (!Array.isArray(services)) {
      console.error('Services is not an array:', services);
      return [];
    }

    return services
      .map(service => {
        if (!service?.id || !service?.name) {
          console.error('Invalid service data:', service);
          return null;
        }

        try {
          // Convert all object values to strings to prevent React child errors
          const formattedPrice = new Intl.NumberFormat('ru-RU', {
            style: 'currency',
            currency: 'RUB',
            maximumFractionDigits: 0
          }).format(service.price || 0);

          const formattedDuration = `${service.duration || 0} мин`;

          // Get appropriate icon based on service type or use default
          let iconElement = <Scissors className="w-4 h-4 text-primary" />;
          if (service.iconName) {
            try {
              const iconMap: Record<string, React.ReactElement> = {
                'spa': <Sparkles className="w-4 h-4 text-purple-500" />,
                'haircut': <Scissors className="w-4 h-4 text-blue-500" />,
                'manicure': <Star className="w-4 h-4 text-amber-500" />,
                'massage': <Sparkles className="w-4 h-4 text-emerald-500" />,
              };
              
              if (service.iconName.toLowerCase() in iconMap) {
                iconElement = iconMap[service.iconName.toLowerCase()];
              }
    } catch (error) {
              console.error('Error creating icon for service:', service.iconName);
            }
          }

          const item: BentoItem = {
            title: String(service.name),
            description: "", 
            icon: iconElement,
            onClick: () => handleServiceSelect(service.id),
            extraContent: (
              <div className="flex justify-between items-center mt-1">
                <div className="flex items-center gap-1.5">
                  <Clock4 className="w-3.5 h-3.5 text-muted-foreground" />
                  <span className="text-xs text-muted-foreground">{formattedDuration}</span>
                </div>
                <span className="text-base font-bold text-primary">
                  {formattedPrice}
                </span>
              </div>
            )
          };

          return item;
        } catch (error) {
          console.error('Error creating bento item for service:', service, error);
          return null;
        }
      })
      .filter((item): item is BentoItem => item !== null);
  };

  // Filter salons by search query
  const getFilteredSalons = () => {
    if (!salonSearchQuery.trim()) return salons;
    
    const query = salonSearchQuery.toLowerCase().trim();
    return salons.filter(salon => 
      salon.name.toLowerCase().includes(query) || 
      salon.address.toLowerCase().includes(query)
    );
  };

  // Filter services by search query and salon
  const getFilteredServices = () => {
    if (!selectedSalonId || !services.length) return [];
    
    let filteredServices = services.filter(service => {
      // Check if service is available in the selected salon
      if (service.salonId === selectedSalonId) return true;
      if (service.salon?.id === selectedSalonId) return true;
      
      // Check salonServices array
      if (service.salonServices?.some(ss => ss.salonId === selectedSalonId)) return true;
      
      // Check salons array
      if (service.salons?.some(s => s.salonId === selectedSalonId || s.id === selectedSalonId)) return true;
      
      return false;
    });

    // Apply search filter if query exists
    if (serviceSearchQuery.trim()) {
      const query = serviceSearchQuery.toLowerCase().trim();
      filteredServices = filteredServices.filter(service => 
        service.name.toLowerCase().includes(query) || 
        (service.description && service.description.toLowerCase().includes(query)) ||
        (service.category && service.category.toLowerCase().includes(query))
      );
    }
    
    return filteredServices;
  };

  // Handle employee selection
  const handleEmployeeSelect = (employeeId: string) => {
    setSelectedEmployeeId(employeeId);
    setCurrentStep(4); // Переходим к выбору даты/времени
  };

  // Go to previous step
  const handleBack = () => {
    if (currentStep > 1) {
      // Если возвращаемся с экрана выбора мастера, очищаем их список
      if (currentStep === 3) {
        setEmployees([]);
      }
      setCurrentStep(currentStep - 1);
    }
  };

  // Обработчик выбора даты и времени
  const handleDateTimeSelect = (dateTime: Date | null) => {
    setSelectedDateTime(dateTime);
    
    if (dateTime) {
      console.log('Выбранные дата и время:', dateTime);
    }
  };

  // Новая функция для перехода к итоговой сводке
  const handleProceedToSummary = () => {
    if (selectedDateTime) {
      setCurrentStep(5); // Переход к финальному шагу
    }
  };

  // Эффект для расчета финальной цены при выборе услуги
  useEffect(() => {
    if (selectedServiceId) {
      const service = services.find(s => s.id === selectedServiceId);
      if (service) {
        const price = service.price || 0;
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
    }
  }, [selectedServiceId, services, appliedPromoCode]);

  // Эффект для загрузки персональных промокодов пользователя
  useEffect(() => {
    const fetchPersonalPromoCodes = async () => {
      if (!session?.user?.id) return;
      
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
        toast.error('Не удалось загрузить персональные промокоды');
      } finally {
        setIsLoadingPersonalCodes(false);
      }
    };
    
    fetchPersonalPromoCodes();
  }, [session?.user?.id]);
  
  // Эффект для загрузки общих промокодов пользователя
  useEffect(() => {
    const fetchGeneralPromoCodes = async () => {
      if (!session?.user?.id) return;
      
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
  }, [session?.user?.id]);

  // Добавляем функцию для применения промокода
  const handleApplyPromoCode = async () => {
    if (!promoCode || promoCode.length < 3) {
      toast.error("Введите корректный промокод");
      return;
    }
    
    setIsApplyingPromoCode(true);
    
    try {
      // Реальный API-запрос для проверки промокода
      const response = await fetch(`/api/promo-codes/validate`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          code: promoCode,
          userId: session?.user?.id,
          serviceId: selectedServiceId,
          fromInputField: true
        }),
      });
      
      const data = await response.json();
      
      if (response.ok && data.isValid) {
        // Получаем актуальную стоимость услуги
        const service = services.find(s => s.id === selectedServiceId);
        if (service) {
          const currentPrice = service.price || 0;
          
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
          
          toast.success("Промокод успешно применен");
        }
      } else {
        toast.error(data.message || "Недействительный промокод");
        setAppliedPromoCode(null);
        setFinalPrice(originalPrice);
      }
    } catch (error) {
      console.error("Error applying promo code:", error);
      toast.error("Ошибка при применении промокода");
      setAppliedPromoCode(null);
      setFinalPrice(originalPrice);
    } finally {
      setIsApplyingPromoCode(false);
    }
  };
  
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
          userId: session?.user?.id,
          serviceId: selectedServiceId
        }),
      });
      
      const data = await response.json();
      
      if (response.ok && data.isValid) {
        // Получаем актуальную стоимость услуги
        const service = services.find(s => s.id === selectedServiceId);
        if (service) {
          const currentPrice = service.price || 0;
          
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
          
          toast.success("Промокод успешно применен");
        }
      } else {
        toast.error(data.message || "Недействительный промокод");
        setAppliedPromoCode(null);
        setFinalPrice(originalPrice);
      }
    } catch (error) {
      console.error("Error applying personal promo code:", error);
      toast.error("Ошибка при применении промокода");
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
    toast.success("Промокод отменен");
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

  // Функция создания записи
  const handleCreateAppointment = async () => {
    try {
      setSubmitting(true);
      
      // Подготовка данных для заказа
      const appointmentData = {
        date: selectedDateTime?.toISOString(),
        duration: getSelectedServiceDuration(),
        price: originalPrice,
        finalPrice: finalPrice,
        discountAmount: appliedPromoCode ? appliedPromoCode.discountAmount : 0,
        promoCode: appliedPromoCode ? appliedPromoCode.code : null,
        notes: notes || '',
        userId: session?.user?.id, 
        serviceId: selectedServiceId,
        salonId: selectedSalonId,
        employeeId: selectedEmployeeId,
      };
      
      console.log('Создание записи:', appointmentData);
      
      // Здесь будет вызов API для создания записи
      // const response = await fetch("/api/appointments", {
      //   method: "POST",
      //   headers: { "Content-Type": "application/json" },
      //   body: JSON.stringify(appointmentData),
      // });
      
      // Имитация успешного запроса
      await new Promise(resolve => setTimeout(resolve, 1500));
      
      toast.success('Запись успешно создана!');
      
      // Сброс формы
      setCurrentStep(1);
      setSelectedServiceId(null);
      setSelectedSalonId(null);
      setSelectedEmployeeId(null);
      setSelectedDateTime(null);
      setNotes("");
      setPromoCode("");
      setAppliedPromoCode(null);
      
    } catch (error) {
      console.error('Ошибка при создании записи:', error);
      toast.error('Произошла ошибка при создании записи');
    } finally {
      setSubmitting(false);
    }
  };

  // Получаем продолжительность выбранной услуги
  const getSelectedServiceDuration = (): number => {
    if (!selectedServiceId) return 60; // Значение по умолчанию
    
    const service = services.find(s => s.id === selectedServiceId);
    return service?.duration || 60;
  };
  
  if (status === 'loading' || loading) {
    return (
      <div className="flex items-center justify-center min-h-screen h-full bg-background">
        <div className="flex flex-col items-center gap-4">
          <div className="animate-spin rounded-full h-12 w-12 border-t-4 border-primary border-r-transparent border-b-transparent border-l-transparent"></div>
          <p className="text-muted-foreground animate-pulse">Загрузка данных...</p>
        </div>
      </div>
    );
  }
  
  // Показываем загрузку для пользователей Telegram, которые еще не аутентифицированы
  if (!session?.user) {
    if (isTelegramApp) {
      return (
        <div className="flex items-center justify-center min-h-screen h-full bg-background">
          <div className="flex flex-col items-center gap-4">
            <div className="animate-spin rounded-full h-12 w-12 border-t-4 border-primary border-r-transparent border-b-transparent border-l-transparent"></div>
            <p className="text-muted-foreground animate-pulse">Выполняем вход...</p>
          </div>
        </div>
      );
    }
    return null; // This should never render as we redirect above
  }

  // Animation variants
  const fadeIn = {
    hidden: { opacity: 0, y: 20 },
    visible: { 
      opacity: 1, 
      y: 0,
      transition: {
        duration: 0.5
      }
    }
  };

  const staggerContainer = {
    hidden: { opacity: 0 },
    visible: {
      opacity: 1,
      transition: {
        staggerChildren: 0.1
      }
    }
  };

  const itemVariant = {
    hidden: { opacity: 0, y: 20 },
    visible: {
      opacity: 1,
      y: 0,
      transition: { duration: 0.4 }
    }
  };

  // Добавляем типы и функции для интеграции CoachSchedulingCard
  
  // Тип для слотов времени
  type TimeSlot = {
    time: string;
    available: boolean;
  };

  // Тип для дневного расписания
  type DaySchedule = {
    date: string;
    dayName: string;
    dayNumber: number;
    slots: TimeSlot[];
    hasAvailability: boolean;
  };
  
  // Функция для преобразования выбранного мастера в формат для CoachSchedulingCard
  const getCoachFromSelectedEmployee = (): {
    name: string;
    title: string;
    location: string;
    rating: number;
    reviewCount: number;
    imageUrl: string;
  } => {
    // Находим выбранного мастера
    const employee = employees.find(e => e.id === selectedEmployeeId);
    
    // Находим выбранный салон
    const salon = salons.find(s => s.id === selectedSalonId);
    
    // Если не найден мастер или салон, возвращаем значения по умолчанию
    if (!employee || !salon) {
      return {
        name: "Мастер не выбран",
        title: "Специалист",
        location: "Адрес салона",
        rating: 5,
        reviewCount: 0,
        imageUrl: "https://via.placeholder.com/300"
      };
    }
    
    return {
      name: employee.name,
      title: employee.position || "Специалист",
      location: salon.name,
      rating: employee.rating || 5,
      reviewCount: (employee.reviews?.length || 0),
      imageUrl: employee.image || "https://via.placeholder.com/300"
    };
  };
  
  // Обработчик выбора времени в компоненте CoachSchedulingCard
  const handleCoachTimeSlotSelect = (day: string, time: string) => {
    // Парсим выбранную дату и время
    const dateParts = day.split(' ');
    const currentYear = new Date().getFullYear();
    
    // Конвертируем месяц из текста в число
    const monthMap: {[key: string]: number} = {
      'янв': 0, 'фев': 1, 'мар': 2, 'апр': 3, 'май': 4, 'июн': 5,
      'июл': 6, 'авг': 7, 'сен': 8, 'окт': 9, 'ноя': 10, 'дек': 11
    };
    
    // Извлекаем день и месяц из строки
    const dayNum = parseInt(dateParts[0]);
    const monthStr = dateParts[1].toLowerCase();
    const month = monthMap[monthStr] || 0;
    
    // Извлекаем часы и минуты из строки времени
    const [timeStr, period] = time.split(' ');
    const [hours, minutes] = timeStr.split(':').map(Number);
    
    // Конвертируем 12-часовой формат в 24-часовой
    let hour = hours;
    if (period === 'PM' && hours < 12) {
      hour += 12;
    } else if (period === 'AM' && hours === 12) {
      hour = 0;
    }
    
    // Создаем объект Date
    const selectedDate = new Date(currentYear, month, dayNum, hour, minutes);
    
    // Обновляем состояние выбранной даты и времени
    setSelectedDateTime(selectedDate);
    
    // Переходим к следующему шагу после небольшой задержки для анимации
    setTimeout(() => {
      setCurrentStep(5);
    }, 500);
    
    // Выводим уведомление об успешном выборе времени
    toast.success(`Время выбрано: ${format(selectedDate, "d MMMM в HH:mm", { locale: ru })}`);
  };
  
  // Обработчик изменения недели
  const handleWeekChange = (direction: "prev" | "next") => {
    // В реальном приложении здесь должна быть логика загрузки данных для новой недели
    console.log(`Changing week to: ${direction}`);
    
    toast.info(`Загрузка доступного времени для ${direction === "next" ? "следующей" : "предыдущей"} недели...`);
    
    // Здесь можно было бы вызвать API для получения доступного времени для новой недели
    // В демо просто обновляем текущее расписание с новыми случайными слотами
    setWeekSchedule(generateAvailableTimeSlots());
  };

  return (
    <div className="min-h-screen bg-background flex flex-col">
      <Header />
      <main className="flex-grow">
        <div className="container mx-auto max-w-7xl px-4 py-8 relative">
          <div className="flex flex-col lg:flex-row gap-8">
            <div className="lg:w-2/3">
              
              {/* Заголовок */}
              <div className="text-center lg:text-left mb-8">
              <motion.h1
                  className="text-3xl md:text-4xl font-bold text-foreground mb-4"
                  initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.5 }}
              >
                Онлайн-запись
              </motion.h1>
              <motion.p
                  className="text-muted-foreground max-w-2xl lg:max-w-none mx-auto"
                  initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.5, delay: 0.1 }}
              >
                Выберите удобное время и забронируйте услугу у лучших мастеров
              </motion.p>

              <motion.div 
                  className="flex flex-wrap items-center justify-center lg:justify-start gap-3 mt-6"
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.5, delay: 0.2 }}
              >
                <div className="flex items-center gap-2 text-sm px-4 py-2 rounded-full bg-primary/10 text-primary">
                  <Clock className="h-4 w-4" />
                  <span>Занимает менее 1 минуты</span>
                </div>
                <div className="flex items-center gap-2 text-sm px-4 py-2 rounded-full bg-muted/70 text-muted-foreground">
                  <Users className="h-4 w-4" />
                  <span>Выбор профессионального мастера</span>
                </div>
                <div className="flex items-center gap-2 text-sm px-4 py-2 rounded-full bg-muted/70 text-muted-foreground">
                  <BadgeCheck className="h-4 w-4" />
                  <span>Мгновенное подтверждение</span>
                </div>
              </motion.div>
        </div>
        
              {/* Основной контент для десктопа */}
              <div className="space-y-8">
                {currentStep === 1 && (
                <div className="space-y-6">
                  <div className="flex flex-col items-center justify-center text-center mb-8">
                    <h2 className="text-2xl font-bold mb-2">Выберите салон</h2>
                    <p className="text-muted-foreground">Выберите удобное расположение салона</p>
                  </div>
                  
                  <div className="relative mb-6">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                    <Input
                      type="text"
                      placeholder="Поиск салона по названию или адресу..."
                      className="pl-10 pr-4 py-2"
                      value={salonSearchQuery}
                      onChange={(e) => setSalonSearchQuery(e.target.value)}
                    />
                  </div>
                  
                  {getFilteredSalons().length > 0 ? (
                    <BentoGrid items={createSalonBentoItems(getFilteredSalons())} />
                  ) : (
                    <div className="text-center text-muted-foreground py-8">
                      {salons.length > 0 ? (
                        <p>Ничего не найдено. Попробуйте изменить запрос.</p>
                      ) : (
                        <p>Загрузка салонов...</p>
                      )}
                    </div>
                  )}
                </div>
                )}

                {currentStep === 2 && (
                  <div className="space-y-6">
                  <div className="flex items-center justify-between mb-8">
                    <Button
                      variant="ghost"
                      size="icon"
                      onClick={handleBack}
                      className="h-8 w-8 p-0 text-muted-foreground hover:text-primary"
                    >
                      <ChevronRight className="h-5 w-5 rotate-180" />
                    </Button>
                    <div className="text-center">
                      <h2 className="text-2xl font-bold mb-2">Выберите услугу</h2>
                      <p className="text-muted-foreground">Широкий выбор профессиональных услуг</p>
                    </div>
                    <div className="w-8"></div> {/* Spacer to center the heading */}
                  </div>
                  
                  {salons.find(s => s.id === selectedSalonId) && (
                    <div className="mb-4 p-3 bg-muted/30 rounded-lg flex items-center gap-3">
                      <MapPin className="h-4 w-4 text-primary" />
                      <div>
                        <p className="font-medium">{salons.find(s => s.id === selectedSalonId)?.name}</p>
                        <p className="text-sm text-muted-foreground">{salons.find(s => s.id === selectedSalonId)?.address}</p>
                      </div>
                    </div>
                  )}
                  
                  <div className="relative mb-6">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                    <Input
                      type="text"
                      placeholder="Поиск услуги..."
                      className="pl-10 pr-4 py-2"
                      value={serviceSearchQuery}
                      onChange={(e) => setServiceSearchQuery(e.target.value)}
                    />
                  </div>
                  
                  {getFilteredServices().length > 0 ? (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      {getFilteredServices().map(service => (
                        <button 
                          key={service.id}
                          onClick={() => handleServiceSelect(service.id)}
                          className="block w-full text-left"
                        >
                          <div 
                            className="dark:bg-zinc-900/90 bg-muted/40 rounded-lg p-3.5 hover:bg-primary/5 transition-colors duration-300 relative overflow-hidden group"
                            style={{
                              backgroundImage: 'radial-gradient(circle at bottom right, rgba(0,0,0,0.05) 0%, rgba(0,0,0,0) 70%)',
                              boxShadow: 'inset 0 1px 0 0 rgba(255,255,255,0.05), 0 2px 8px rgba(0,0,0,0.1)'
                            }}
                          >
                            <div className="flex items-center gap-3">
                              <div className="w-10 h-10 rounded-lg bg-black/10 dark:bg-white/5 flex items-center justify-center text-primary backdrop-blur-sm group-hover:bg-primary/15 transition-colors">
                                {getServiceIcon(service)}
                              </div>
                              <div>
                                <div className="font-semibold">{service.name}</div>
                                <div className="flex items-center gap-3 mt-1 text-muted-foreground">
                                  <div className="flex items-center gap-1 text-xs">
                                    <Clock4 className="w-3 h-3" />
                                    <span>{service.duration} мин</span>
                                  </div>
                                </div>
                              </div>
                              {isServicePopular(service) && (
                                <div className="absolute top-3 right-3">
                                  <Badge variant="outline" className="text-xs py-0 h-5 px-1.5 bg-primary/10 border-primary/20 text-primary">
                                    Популярная
                                  </Badge>
                                </div>
                              )}
                            </div>
                            <div className="flex justify-end mt-2">
                              <span className="text-lg font-bold text-primary">
                                {new Intl.NumberFormat('ru-RU', {
                                  style: 'currency',
                                  currency: 'RUB',
                                  maximumFractionDigits: 0
                                }).format(service.price)}
                              </span>
                            </div>
                          </div>
                        </button>
                      ))}
                    </div>
                  ) : (
                    <div className="text-center text-muted-foreground py-8">
                      <p className="mb-2">В этом салоне пока нет доступных услуг</p>
                      <Button variant="outline" onClick={handleBack}>Выбрать другой салон</Button>
                    </div>
                  )}
                  </div>
                )}

                {currentStep === 3 && (
                  <div className="space-y-6">
                  <div className="flex items-center justify-between mb-8">
                    <Button
                      variant="ghost"
                      size="icon"
                      onClick={handleBack}
                      className="h-8 w-8 p-0 text-muted-foreground hover:text-primary"
                    >
                      <ChevronRight className="h-5 w-5 rotate-180" />
                    </Button>
                    <div className="text-center">
                      <h2 className="text-2xl font-bold mb-2">Выберите мастера</h2>
                      <p className="text-muted-foreground">Профессиональные мастера для вашей услуги</p>
                    </div>
                    <div className="w-8"></div>
                  </div>
                  
                  {/* Selected salon and service info */}
                  <div className="space-y-2 mb-4">
                    {salons.find(s => s.id === selectedSalonId) && (
                      <div className="p-3 bg-muted/30 rounded-lg flex items-center gap-3">
                        <MapPin className="h-4 w-4 text-primary" />
                        <div>
                          <p className="font-medium">{salons.find(s => s.id === selectedSalonId)?.name}</p>
                          <p className="text-sm text-muted-foreground">{salons.find(s => s.id === selectedSalonId)?.address}</p>
                        </div>
                      </div>
                    )}
                    
                    {services.find(s => s.id === selectedServiceId) && (
                      <div className="p-3 bg-muted/30 rounded-lg flex items-center gap-3">
                        <Scissors className="h-4 w-4 text-primary" />
                        <div>
                          <p className="font-medium">{services.find(s => s.id === selectedServiceId)?.name}</p>
                          <div className="flex items-center gap-3 text-sm text-muted-foreground">
                            <div className="flex items-center gap-1">
                              <Clock4 className="w-3 h-3" />
                              <span>{services.find(s => s.id === selectedServiceId)?.duration} мин</span>
                            </div>
                            <span className="font-semibold text-primary">
                              {new Intl.NumberFormat('ru-RU', {
                                style: 'currency',
                                currency: 'RUB',
                                maximumFractionDigits: 0
                              }).format(services.find(s => s.id === selectedServiceId)?.price || 0)}
                            </span>
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                  
                  {/* Employee list */}
                  {isLoadingEmployees ? (
                    <div className="flex items-center justify-center py-12">
                      <div className="flex flex-col items-center gap-4">
                        <div className="animate-spin rounded-full h-8 w-8 border-t-2 border-primary border-r-transparent border-b-transparent border-l-transparent"></div>
                        <p className="text-sm text-muted-foreground animate-pulse">Загрузка мастеров...</p>
                      </div>
                    </div>
                  ) : employees.length > 0 ? (
                    <motion.div 
                      className="grid grid-cols-1 gap-3"
                      initial="hidden"
                      animate="visible"
                      variants={{
                        hidden: { opacity: 0 },
                        visible: {
                          opacity: 1,
                          transition: {
                            staggerChildren: 0.12
                          }
                        }
                      }}
                    >
                      {employees.map((employee, index) => (
                        <motion.button 
                          key={employee.id} 
                          className="block w-full text-left"
                          onClick={() => handleEmployeeSelect(employee.id)}
                          variants={{
                            hidden: { opacity: 0, y: 20 },
                            visible: { 
                              opacity: 1, 
                              y: 0,
                              transition: {
                                duration: 0.4,
                                ease: "easeOut"
                              }
                            }
                          }}
                          whileHover={{ 
                            scale: 1.02, 
                            boxShadow: "0 10px 25px -5px rgba(0, 0, 0, 0.1), 0 8px 10px -6px rgba(0, 0, 0, 0.1)" 
                          }}
                          whileTap={{ scale: 0.98 }}
                        >
                          <div className="dark:bg-zinc-900/90 bg-muted/40 rounded-lg p-3 hover:bg-primary/5 transition-colors relative overflow-hidden group"
                            style={{
                              backgroundImage: 'radial-gradient(circle at bottom right, rgba(0,0,0,0.05) 0%, rgba(0,0,0,0) 70%)',
                              boxShadow: 'inset 0 1px 0 0 rgba(255,255,255,0.05), 0 2px 8px rgba(0,0,0,0.1)'
                            }}
                          >
                            <motion.div 
                              className="absolute inset-0 bg-gradient-to-r from-primary/10 to-transparent opacity-0 group-hover:opacity-100 transition-opacity"
                              layoutId={`employee-hover-bg-${employee.id}`}
                              initial={{ opacity: 0 }}
                              animate={{ opacity: selectedEmployeeId === employee.id ? 0.3 : 0 }}
                            />
                            
                            {selectedEmployeeId === employee.id && (
                              <motion.div 
                                className="absolute top-0 right-0 w-16 h-16 overflow-hidden"
                                initial={{ opacity: 0, scale: 0.5 }}
                                animate={{ opacity: 1, scale: 1 }}
                                transition={{ duration: 0.3, type: "spring" }}
                              >
                                <div className="absolute top-0 right-0 bg-primary text-primary-foreground text-xs w-24 text-center py-1 rotate-45 translate-y-2 translate-x-6 shadow-sm">
                                  Выбран
                                </div>
                              </motion.div>
                            )}
                            
                            <div className="flex items-center gap-3">
                              <motion.div 
                                className={`w-12 h-12 rounded-full bg-black/10 dark:bg-white/5 flex items-center justify-center overflow-hidden ${
                                  selectedEmployeeId === employee.id ? "ring-2 ring-primary" : ""
                                }`}
                                initial={{ scale: 0.8, opacity: 0 }}
                                animate={{ scale: 1, opacity: 1 }}
                                transition={{ 
                                  delay: index * 0.05 + 0.2,
                                  duration: 0.35,
                                  type: "spring",
                                  stiffness: 200
                                }}
                              >
                                {employee.image ? (
                                  <Image 
                                    src={employee.image} 
                                    alt={employee.name}
                                    width={48}
                                    height={48}
                                    className="object-cover w-full h-full"
                                  />
                                ) : (
                                  <Users className="w-6 h-6 text-muted-foreground" />
                                )}
                              </motion.div>
                              <div>
                                <motion.div 
                                  initial={{ opacity: 0, x: -10 }}
                                  animate={{ opacity: 1, x: 0 }}
                                  transition={{ delay: index * 0.05 + 0.3, duration: 0.3 }}
                                  className={`font-semibold ${selectedEmployeeId === employee.id ? "text-primary" : ""}`}
                                >
                                  {employee.name}
                                  {selectedEmployeeId === employee.id && (
                                    <motion.div 
                                      initial={{ scale: 0 }}
                                      animate={{ scale: 1 }}
                                      transition={{ type: "spring", damping: 6, stiffness: 200 }}
                                      className="inline-block ml-2"
                                    >
                                      <BadgeCheck className="h-4 w-4 text-primary inline-block" />
                                    </motion.div>
                                  )}
                                </motion.div>
                                <motion.div 
                                  initial={{ opacity: 0, x: -10 }}
                                  animate={{ opacity: 1, x: 0 }}
                                  transition={{ delay: index * 0.05 + 0.4, duration: 0.3 }}
                                  className="text-xs mt-0.5 text-muted-foreground"
                                >
                                  {employee.position || "SPA-массажист"}
                                </motion.div>
                              </div>
                              {employee.rating && (
                                <motion.div
                                  initial={{ opacity: 0, scale: 0.5 }}
                                  animate={{ opacity: 1, scale: 1 }}
                                  transition={{ delay: index * 0.05 + 0.5, duration: 0.3 }}
                                  className="ml-auto mr-3 flex items-center"
                                >
                                  <div className="bg-amber-50 dark:bg-amber-950/30 text-amber-600 dark:text-amber-400 text-xs px-2 py-0.5 rounded-md flex items-center">
                                    <Star className="h-3 w-3 fill-amber-500 mr-1" />
                                    <span>
                                      {typeof employee.rating === 'number' 
                                        ? employee.rating.toFixed(1)
                                        : employee.rating}
                                    </span>
                                  </div>
                                </motion.div>
                              )}
                            </div>
                          </div>
                        </motion.button>
                      ))}
                    </motion.div>
                  ) : (
                    <motion.div 
                      className="text-center text-muted-foreground py-8"
                      initial={{ opacity: 0, y: 20 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ duration: 0.4 }}
                    >
                      <p className="mb-2">Нет доступных мастеров для выбранной услуги</p>
                      <Button variant="outline" onClick={handleBack}>Выбрать другую услугу</Button>
                    </motion.div>
                  )}
                  </div>
                )}

                {currentStep === 4 && (
                  <div className="space-y-6">
                  <div className="flex items-center justify-between mb-8">
                    <Button
                      variant="ghost"
                      size="icon"
                      onClick={handleBack}
                      className="h-8 w-8 p-0 text-muted-foreground hover:text-primary"
                    >
                      <ChevronRight className="h-5 w-5 rotate-180" />
                    </Button>
                    <div className="text-center">
                      <h2 className="text-2xl font-bold mb-2">Выберите дату и время</h2>
                      <p className="text-muted-foreground">Укажите удобное для вас время посещения</p>
                    </div>
                    <div className="w-8"></div> {/* Spacer to center the heading */}
                  </div>
                  
                  {/* Информация о выбранных сервисе и мастере */}
                  <div className="mb-6 space-y-2">
                    {salons.find(s => s.id === selectedSalonId) && (
                      <div className="p-3 bg-muted/30 rounded-lg flex items-center gap-3">
                        <MapPin className="h-4 w-4 text-primary" />
                        <div>
                          <p className="font-medium">{salons.find(s => s.id === selectedSalonId)?.name}</p>
                          <p className="text-sm text-muted-foreground">{salons.find(s => s.id === selectedSalonId)?.address}</p>
                        </div>
                      </div>
                    )}
                    
                    {services.find(s => s.id === selectedServiceId) && (
                      <div className="p-3 bg-muted/30 rounded-lg flex items-center gap-3">
                        <Scissors className="h-4 w-4 text-primary" />
                        <div>
                          <p className="font-medium">{services.find(s => s.id === selectedServiceId)?.name}</p>
                          <div className="flex items-center gap-2 text-sm mt-1">
                            <span className="flex items-center gap-1 text-muted-foreground">
                              <Clock4 className="h-3.5 w-3.5" />
                              {services.find(s => s.id === selectedServiceId)?.duration} мин
                            </span>
                            <span className="text-primary font-medium">
                              {new Intl.NumberFormat('ru-RU', {
                                style: 'currency', 
                                currency: 'RUB',
                                maximumFractionDigits: 0
                              }).format(services.find(s => s.id === selectedServiceId)?.price || 0)}
                            </span>
                          </div>
                        </div>
                      </div>
                    )}
                    
                    {employees.find(e => e.id === selectedEmployeeId) && (
                      <div className="p-3 bg-muted/30 rounded-lg flex items-center gap-3">
                        <Users className="h-4 w-4 text-primary" />
                        <div className="flex items-center gap-3 flex-1">
                          <div className="relative h-12 w-12 rounded-full overflow-hidden bg-muted">
                            {employees.find(e => e.id === selectedEmployeeId)?.image ? (
                              <Image 
                                src={employees.find(e => e.id === selectedEmployeeId)?.image || ''} 
                                alt={employees.find(e => e.id === selectedEmployeeId)?.name || 'Мастер'} 
                                fill 
                                className="object-cover"
                              />
                            ) : (
                              <div className="w-full h-full flex items-center justify-center bg-primary/10 text-primary">
                                <Users className="h-6 w-6" />
                              </div>
                            )}
                          </div>
                          <div>
                            <p className="font-medium">{employees.find(e => e.id === selectedEmployeeId)?.name}</p>
                            <p className="text-sm text-muted-foreground">{employees.find(e => e.id === selectedEmployeeId)?.position || 'Специалист'}</p>
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                  
                  {/* Компонент выбора времени */}
                  <div className="-mx-4 sm:mx-0">
                    <CoachSchedulingCard
                      coach={getCoachFromSelectedEmployee()}
                      weekSchedule={weekSchedule}
                      onTimeSlotSelect={handleCoachTimeSlotSelect}
                      onWeekChange={handleWeekChange}
                      enableAnimations={true}
                      className="rounded-xl overflow-hidden"
                    />
                  </div>
                  
                  {/* Ранее тут был BookingCalendar, теперь он заменен на CoachSchedulingCard */}
                  {/* 
                  <BookingCalendar
                    onDateTimeSelect={handleDateTimeSelect}
                    disabledDates={[]}
                  />
                  */}
                                </div>
                              )}
                        </div>
                      </div>
                      
            {/* Боковая панель для десктопа */}
            <div className="hidden lg:block lg:w-1/3 space-y-6">
              <HowItWorks className="sticky top-6" />
              {/* Здесь может быть дополнительный контент */}
                        </div>
                        </div>
                      </div>
                      
        {/* Мобильная версия How It Works */}
        <div className="lg:hidden mt-8 px-4">
          <HowItWorks />
                      </div>
                      
        {/* Остальная часть разметки */}
        {/* ... */}
      </main>
    </div>
  );
} 