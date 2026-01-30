"use client";

import React, { useEffect, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { useSiteSettings } from "@/components/site-settings-provider";
import { getTenantConfig } from "@/lib/tenant-config";
import { getIndustryConfig } from "@/lib/industry-config";
import { CalendarIcon, Clock, Star, TrendingUp, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { LinkWithLoading } from "@/components/link-with-loading";

interface PopularService {
  id: string;
  name: string;
  price: number;
  duration: number;
  bookings?: number;
}

export function ModernHeroCard() {
  const { settings } = useSiteSettings();
  const tenantConfig = getTenantConfig(settings);
  const industryConfig = getIndustryConfig(tenantConfig.industry);
  const [services, setServices] = useState<PopularService[]>([]);
  const [selectedService, setSelectedService] = useState<number>(0);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    const loadPopularServices = async () => {
      try {
        const response = await fetch('/api/services/public');
        if (response.ok) {
          const data = await response.json();
          const servicesData = Array.isArray(data) ? data : data.services || [];
          setServices(servicesData.slice(0, 3)); // Топ-3 услуги
        }
      } catch (error) {
        console.error("Error loading services:", error);
      } finally {
        setIsLoading(false);
      }
    };

    loadPopularServices();

    // Автосмена услуги
    const interval = setInterval(() => {
      setSelectedService((prev) => (prev + 1) % 3);
    }, 4000);

    return () => clearInterval(interval);
  }, []);

  const fallbackServices: PopularService[] = [
    { id: '1', name: 'Стрижка модельная', price: 1500, duration: 60, bookings: 234 },
    { id: '2', name: 'Маникюр + покрытие', price: 2000, duration: 90, bookings: 189 },
    { id: '3', name: 'Окрашивание волос', price: 3500, duration: 120, bookings: 156 },
  ];

  const displayServices = services.length > 0 ? services : fallbackServices;
  const currentService = displayServices[selectedService];

  return (
    <motion.div
      className="relative"
      initial={{ opacity: 0, x: 50 }}
      animate={{ opacity: 1, x: 0 }}
      transition={{ duration: 0.8, ease: "easeOut", delay: 0.2 }}
    >
      <div className="relative">
        {/* Главная карточка - Популярные услуги */}
        <motion.div
          className="relative bg-gradient-to-br from-card/95 via-card/90 to-card/85 backdrop-blur-xl border border-border/30 rounded-3xl p-8 overflow-hidden shadow-2xl"
          whileHover={{ scale: 1.01 }}
          transition={{ duration: 0.3 }}
        >
          {/* Grid pattern */}
          <div 
            className="absolute inset-0 opacity-[0.02] dark:opacity-[0.05]"
            style={{
              backgroundImage: `linear-gradient(to right, currentColor 1px, transparent 1px), linear-gradient(to bottom, currentColor 1px, transparent 1px)`,
              backgroundSize: '25px 25px',
            }}
          />
          
          {/* Анимированный orb */}
          <motion.div
            className="absolute -top-20 -right-20 w-64 h-64 rounded-full bg-primary/10 blur-3xl"
            animate={{
              scale: [1, 1.2, 1],
              x: [0, 20, 0],
              y: [0, -20, 0],
            }}
            transition={{
              duration: 8,
              repeat: Infinity,
              ease: "easeInOut",
            }}
          />

          <div className="relative z-10 space-y-6">
            {/* Заголовок с badge */}
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-semibold text-foreground flex items-center gap-2">
                <TrendingUp className="w-5 h-5 text-primary" />
                Популярные услуги
              </h3>
              <motion.div
                className="flex items-center gap-2 px-3 py-1.5 rounded-full bg-primary/10 border border-primary/20"
                animate={{ scale: [1, 1.05, 1] }}
                transition={{ duration: 2, repeat: Infinity }}
              >
                <Sparkles className="w-3 h-3 text-primary" />
                <span className="text-xs font-medium text-primary">Хит</span>
              </motion.div>
            </div>

            {/* Карточка услуги */}
            <AnimatePresence mode="wait">
              <motion.div
                key={selectedService}
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -20 }}
                transition={{ duration: 0.3 }}
                className="bg-gradient-to-br from-primary/10 to-primary/5 border border-primary/20 rounded-2xl p-6 space-y-4"
              >
                {/* Название и цена */}
                <div className="flex items-start justify-between gap-4">
                  <div className="flex-1">
                    <h4 className="text-xl font-bold text-foreground mb-2">
                      {currentService?.name}
                    </h4>
                    <div className="flex items-center gap-2 text-sm text-muted-foreground">
                      <Clock className="w-4 h-4" />
                      <span>{currentService?.duration} мин</span>
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="text-2xl font-bold text-primary">
                      ₽{currentService?.price}
                    </div>
                    {currentService?.bookings && (
                      <div className="text-xs text-muted-foreground mt-1">
                        {currentService.bookings}+ записей
                      </div>
                    )}
                  </div>
                </div>

                {/* Быстрая запись */}
                <Button 
                  size="lg" 
                  className="w-full bg-primary hover:bg-primary/90 text-primary-foreground font-semibold shadow-lg group relative overflow-hidden"
                  asChild
                >
                  <LinkWithLoading href={`/booking?serviceId=${currentService?.id}`}>
                    <motion.div
                      className="absolute inset-0 bg-white/10"
                      initial={{ x: "-100%" }}
                      whileHover={{ x: "100%" }}
                      transition={{ duration: 0.5 }}
                    />
                    <CalendarIcon className="mr-2 h-5 w-5 relative z-10" />
                    <span className="relative z-10">Записаться быстро</span>
                  </LinkWithLoading>
                </Button>
              </motion.div>
            </AnimatePresence>

            {/* Индикаторы */}
            <div className="flex items-center justify-center gap-2">
              {displayServices.map((_, index) => (
                <motion.button
                  key={index}
                  onClick={() => setSelectedService(index)}
                  className={`h-1.5 rounded-full transition-all duration-300 ${
                    index === selectedService 
                      ? 'w-8 bg-primary' 
                      : 'w-1.5 bg-muted-foreground/30 hover:bg-muted-foreground/50'
                  }`}
                  whileHover={{ scale: 1.2 }}
                />
              ))}
            </div>

            {/* Footer info */}
            <div className="pt-4 border-t border-border/30">
              <div className="flex items-center justify-between text-sm">
                <div className="flex items-center gap-2 text-muted-foreground">
                  <Star className="w-4 h-4 text-yellow-500 fill-yellow-500" />
                  <span>Топ выбор клиентов</span>
                </div>
                <Button 
                  variant="ghost" 
                  size="sm" 
                  className="text-primary hover:text-primary hover:bg-primary/10"
                  asChild
                >
                  <LinkWithLoading href="/services">
                    Все услуги →
                  </LinkWithLoading>
                </Button>
              </div>
            </div>
          </div>

          {/* Bottom shine */}
          <div className="absolute bottom-0 left-0 right-0 h-px bg-gradient-to-r from-transparent via-primary/30 to-transparent" />
        </motion.div>
      </div>
    </motion.div>
  );
}
