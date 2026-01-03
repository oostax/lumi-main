"use client";

// @ts-nocheck - отключаем проверку типов для этого файла
import { useEffect, useState } from "react";
import { Header } from "@/components/header";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { CalendarIcon, MapPinIcon, PhoneIcon, ClockIcon } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { useParams } from "next/navigation";

interface Salon {
  id: string;
  name: string;
  address: string;
  phone: string;
  workingHours: string;
  image: string | null;
  description?: string;
  rating?: number;
  reviewCount?: number;
  employeeCount?: number;
  status?: "active" | "closed";
  features?: string[];
  openingHours?: Record<string, { isOpen: boolean; opening: string; closing: string }>;
}

export default function SalonPage() {
  const params = useParams();
  const [salon, setSalon] = useState<Salon | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Helper function to format working hours
  const formatWorkingHours = (openingHours: Record<string, { isOpen: boolean; opening: string; closing: string }> | null) => {
    if (!openingHours) return "Пн-Вс: 10:00 - 20:00";

    // Map for translating day names to Russian
    const dayTranslations: Record<string, string> = {
      monday: 'Пн',
      tuesday: 'Вт',
      wednesday: 'Ср',
      thursday: 'Чт',
      friday: 'Пт',
      saturday: 'Сб',
      sunday: 'Вс'
    };

    // Convert openingHours to array of day schedules
    const daysArray = Object.entries(openingHours).map(([day, timeObj]) => {
      const translatedDay = dayTranslations[day.toLowerCase()];
      if (!timeObj.isOpen) return { day: translatedDay, time: 'Закрыто' };
      return { day: translatedDay, time: `${timeObj.opening} - ${timeObj.closing}` };
    });

    // Sort days in correct order
    const dayOrder = ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс'];
    daysArray.sort((a, b) => dayOrder.indexOf(a.day) - dayOrder.indexOf(b.day));

    // Group by time
    const grouped: Record<string, string[]> = daysArray.reduce((acc: Record<string, string[]>, { day, time }) => {
      if (!acc[time]) acc[time] = [];
      acc[time].push(day);
      return acc;
    }, {});

    // Format the schedule
    return Object.entries(grouped).map(([time, days]) => {
      const daysList = days as string[];
      const groupedDays = [];
      let currentGroup = [daysList[0]];

      for (let i = 1; i < daysList.length; i++) {
        const prevDayIndex = dayOrder.indexOf(daysList[i-1]);
        const currDayIndex = dayOrder.indexOf(daysList[i]);
        
        if (currDayIndex - prevDayIndex === 1) {
          currentGroup.push(daysList[i]);
        } else {
          groupedDays.push(currentGroup);
          currentGroup = [daysList[i]];
        }
      }
      groupedDays.push(currentGroup);

      const formattedDays = groupedDays.map(group => {
        if (group.length === 1) return group[0];
        return `${group[0]}-${group[group.length - 1]}`;
      }).join(', ');

      return `${formattedDays}: ${time}`;
    }).join('; ');
  };

  useEffect(() => {
    const fetchSalon = async () => {
      setLoading(true);
      setError(null);
      try {
        const response = await fetch(`/api/salons/${params?.id}`);
        
        if (!response.ok) {
          throw new Error(`Ошибка загрузки: ${response.status}`);
        }
        
        const data = await response.json();
        const salonData = {
          ...data,
          workingHours: formatWorkingHours(data.openingHours)
        };
        setSalon(salonData);
      } catch (error) {
        console.error("Ошибка при загрузке данных о салоне:", error);
        setError("Не удалось загрузить данные о салоне");
      } finally {
        setLoading(false);
      }
    };

    if (params?.id) {
      fetchSalon();
    }
  }, [params?.id]);

  if (loading) {
    return (
      <div className="flex flex-col min-h-screen bg-background">
        <Header />
        <main className="flex-1 container px-4 md:px-6 py-8">
          <div className="animate-pulse space-y-8 max-w-4xl mx-auto">
            <div className="h-8 w-2/3 bg-gray-200 dark:bg-gray-800 rounded"></div>
            <div className="aspect-[2/1] w-full bg-gray-200 dark:bg-gray-800 rounded-lg"></div>
            <div className="space-y-4">
              <div className="h-4 w-full bg-gray-200 dark:bg-gray-800 rounded"></div>
              <div className="h-4 w-5/6 bg-gray-200 dark:bg-gray-800 rounded"></div>
              <div className="h-4 w-4/6 bg-gray-200 dark:bg-gray-800 rounded"></div>
            </div>
          </div>
        </main>
      </div>
    );
  }

  if (error || !salon) {
    return (
      <div className="flex flex-col min-h-screen bg-background">
        <Header />
        <main className="flex-1 container px-4 md:px-6 py-8">
          <div className="text-center py-12">
            <h2 className="text-2xl font-bold mb-4">Ошибка</h2>
            <p className="text-lg text-gray-500 dark:text-gray-400 mb-8">
              {error || "Салон не найден"}
            </p>
            <Button asChild>
              <Link href="/salons">Вернуться к списку салонов</Link>
            </Button>
          </div>
        </main>
      </div>
    );
  }

  return (
    <div className="flex flex-col min-h-screen bg-background">
      <Header />
      
      <main className="flex-1">
        {/* Hero Image Section */}
        <div className="relative w-full h-[40vh] md:h-[50vh] overflow-hidden">
          <Image
            src={salon.image || "/bg/salon-default.jpg"}
            alt={salon.name}
            fill
            className="object-cover"
            priority
          />
          <div className="absolute inset-0 bg-gradient-to-t from-background via-background/50 to-transparent" />
        </div>

        <div className="container px-4 md:px-6 py-8 md:py-12">
          <div className="max-w-4xl mx-auto">
            {/* Основная информация */}
            <div className="space-y-8">
              <div>
                <h1 className="text-3xl font-bold mb-4">{salon.name}</h1>
                {salon.description && (
                  <p className="text-muted-foreground leading-relaxed">
                    {salon.description}
                  </p>
                )}
              </div>

              {/* Контактная информация */}
              <div className="grid gap-4">
                <a 
                  href={`tel:${salon.phone.replace(/[^\d+]/g, '')}`}
                  className="flex items-center gap-2 bg-muted/50 rounded-lg p-4 hover:bg-muted transition-colors"
                >
                  <PhoneIcon className="h-5 w-5 text-primary flex-shrink-0" />
                  <span>{salon.phone}</span>
                </a>
                
                <div className="flex items-center gap-2 bg-muted/50 rounded-lg p-4">
                  <ClockIcon className="h-5 w-5 text-primary flex-shrink-0" />
                  <span className="text-sm leading-tight">{salon.workingHours}</span>
                </div>
                
                <a 
                  href={`https://yandex.ru/maps/?text=${encodeURIComponent(salon.address)}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center gap-2 bg-muted/50 rounded-lg p-4 hover:bg-muted transition-colors"
                >
                  <MapPinIcon className="h-5 w-5 text-primary flex-shrink-0" />
                  <span>{salon.address}</span>
                </a>
              </div>

              {/* Особенности салона */}
              {salon.features && salon.features.length > 0 && (
                <div className="space-y-3">
                  <h2 className="text-lg font-semibold">Особенности салона</h2>
                  <div className="flex flex-wrap gap-2">
                    {salon.features.map((feature) => (
                      <Badge 
                        key={feature} 
                        variant="secondary" 
                        className="bg-primary/10 text-primary border-primary/20"
                      >
                        {feature}
                      </Badge>
                    ))}
                  </div>
                </div>
              )}

              {/* Кнопка записи */}
              <Button size="lg" className="w-full sm:w-auto" asChild>
                <Link href={`/booking?salon=${salon.id}`}>
                  <CalendarIcon className="mr-2 h-5 w-5" />
                  Записаться онлайн
                </Link>
              </Button>
            </div>

           
          </div>
        </div>
      </main>
    </div>
  );
} 