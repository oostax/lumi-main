"use client";

import React, { useRef, useState, useEffect } from "react";
import { motion, useInView, AnimatePresence } from "framer-motion";
import { Button } from "@/components/ui/button";
import { LinkWithLoading } from "@/components/link-with-loading";
import { ArrowRightIcon, RotateCcw } from "lucide-react";
import { useSiteSettings } from "@/components/site-settings-provider";
import { getTenantConfig } from "@/lib/tenant-config";
import { getIndustryConfig } from "@/lib/industry-config";
import { TinderServiceCard } from "./tinder-service-card";

interface Service {
  id: string;
  name: string;
  description?: string | null;
  duration: number;
  price: number;
}

export function ModernServicesSection() {
  const ref = useRef<HTMLElement>(null);
  const isInView = useInView(ref, { once: true, margin: "-100px" });
  const { settings } = useSiteSettings();
  const tenantConfig = getTenantConfig(settings);
  const industryConfig = getIndustryConfig(tenantConfig.industry);
  const [services, setServices] = useState<Service[]>([]);
  const [currentIndex, setCurrentIndex] = useState(0);

  useEffect(() => {
    const loadServices = async () => {
      try {
        const response = await fetch('/api/services/public');
        if (response.ok) {
          const data = await response.json();
          const servicesData = Array.isArray(data) ? data : data.services || [];
          setServices(servicesData.slice(0, 6)); // Топ-6 услуг
        }
      } catch (error) {
        console.error("Error loading services:", error);
      }
    };

    loadServices();
  }, []);

  const fallbackServices: Service[] = [
    { id: '1', name: 'Базовая услуга', description: 'Профессиональное обслуживание высокого качества', duration: 60, price: 2000 },
    { id: '2', name: 'Стандартная услуга', description: 'Комплексный подход и внимание к деталям', duration: 90, price: 3500 },
    { id: '3', name: 'Премиум услуга', description: 'Эксклюзивное обслуживание премиум класса', duration: 120, price: 5000 },
    { id: '4', name: 'VIP услуга', description: 'Индивидуальный подход и максимальный комфорт', duration: 150, price: 8000 },
  ];

  const displayServices = services.length > 0 ? services : fallbackServices;
  const visibleCards = displayServices.slice(currentIndex, currentIndex + 3);

  const handleSwipe = (direction: 'left' | 'right') => {
    setTimeout(() => {
      setCurrentIndex((prev) => Math.min(prev + 1, displayServices.length - 1));
    }, 300);
  };

  const handleBook = () => {
    console.log('Booking service');
  };

  const resetStack = () => {
    setCurrentIndex(0);
  };

  const hasMoreCards = currentIndex < displayServices.length - 1;

  return (
    <section
      ref={ref}
      className="py-20 md:py-28 relative overflow-hidden"
    >
      {/* Background */}
      <div className="absolute inset-0 bg-gradient-to-b from-background via-muted/10 to-background" />
      <div 
        className="absolute inset-0 opacity-[0.03] dark:opacity-[0.08]"
        style={{
          backgroundImage: `linear-gradient(to right, currentColor 1px, transparent 1px), linear-gradient(to bottom, currentColor 1px, transparent 1px)`,
          backgroundSize: '40px 40px',
        }}
      />

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
        {/* Section header */}
        <motion.div
          className="text-center mb-16 space-y-4"
          initial={{ opacity: 0, y: 20 }}
          animate={isInView ? { opacity: 1, y: 0 } : { opacity: 0, y: 20 }}
          transition={{ duration: 0.6 }}
        >
          <motion.span
            className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-primary/10 border border-primary/20 text-primary text-sm font-medium"
            initial={{ opacity: 0, scale: 0.9 }}
            animate={isInView ? { opacity: 1, scale: 1 } : { opacity: 0, scale: 0.9 }}
          >
            Наши возможности
          </motion.span>
          
          <h2 className="text-4xl md:text-5xl lg:text-6xl font-bold text-foreground">
            {settings.servicesTitle || `Наши ${industryConfig.terminology.services}`}
          </h2>
          
          <p className="text-lg md:text-xl text-muted-foreground max-w-2xl mx-auto">
            Свайпните вправо чтобы записаться, или влево чтобы пропустить
          </p>
        </motion.div>

        {/* Tinder-style card stack */}
        <div className="max-w-2xl mx-auto">
          <div className="relative" style={{ height: '600px' }}>
            {hasMoreCards ? (
              <AnimatePresence>
                {visibleCards.map((service, idx) => (
                  <TinderServiceCard
                    key={service.id}
                    service={service}
                    index={idx}
                    totalCards={visibleCards.length}
                    onSwipe={handleSwipe}
                    onBook={handleBook}
                  />
                ))}
              </AnimatePresence>
            ) : (
              <motion.div
                initial={{ opacity: 0, scale: 0.9 }}
                animate={{ opacity: 1, scale: 1 }}
                className="absolute inset-0 bg-gradient-to-br from-card/95 to-card/80 backdrop-blur-xl border-2 border-border/30 rounded-3xl flex flex-col items-center justify-center p-8 text-center"
              >
                <div className="text-6xl mb-4">🎉</div>
                <h3 className="text-2xl font-bold text-foreground mb-2">
                  Вы просмотрели все услуги!
                </h3>
                <p className="text-muted-foreground mb-6">
                  Начните заново или перейдите к полному каталогу
                </p>
                <div className="flex gap-4">
                  <Button
                    size="lg"
                    onClick={resetStack}
                    className="rounded-xl"
                  >
                    <RotateCcw className="w-5 h-5 mr-2" />
                    Начать заново
                  </Button>
                  <Button
                    size="lg"
                    variant="outline"
                    className="rounded-xl"
                    asChild
                  >
                    <LinkWithLoading href="/services">
                      Все услуги
                      <ArrowRightIcon className="ml-2 h-5 w-5" />
                    </LinkWithLoading>
                  </Button>
                </div>
              </motion.div>
            )}
          </div>

          {/* Progress indicator */}
          <div className="mt-8 flex items-center justify-center gap-2">
            {displayServices.map((_, idx) => (
              <div
                key={idx}
                className={`h-2 rounded-full transition-all duration-300 ${
                  idx < currentIndex 
                    ? 'w-2 bg-muted-foreground/30' 
                    : idx === currentIndex 
                    ? 'w-8 bg-primary' 
                    : 'w-2 bg-muted-foreground/20'
                }`}
              />
            ))}
          </div>
        </div>

        {/* CTA */}
        <motion.div
          className="mt-16 text-center"
          initial={{ opacity: 0, y: 20 }}
          animate={isInView ? { opacity: 1, y: 0 } : { opacity: 0, y: 20 }}
          transition={{ duration: 0.6, delay: 0.8 }}
        >
          <Button size="lg" className="rounded-xl shadow-lg" asChild>
            <LinkWithLoading href="/services">
              Посмотреть все {industryConfig.terminology.services}
              <ArrowRightIcon className="ml-2 h-5 w-5" />
            </LinkWithLoading>
          </Button>
        </motion.div>
      </div>
    </section>
  );
}
