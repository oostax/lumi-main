"use client";

import React, { useEffect, useState, useRef, useCallback } from "react";
import dynamic from "next/dynamic";
import { Header } from "@/components/header";
import { useSiteSettings } from "@/components/site-settings-provider";
import { getTenantConfig } from "@/lib/tenant-config";
import { getIndustryConfig } from "@/lib/industry-config";
import { useTelegramAutoAuth } from "@/components/telegram-auto-auth";
import { Spinner } from "@/components/ui/spinner";
import { useSession } from "next-auth/react";
import { motion, AnimatePresence } from "framer-motion";
import Image from "next/image";
import { CalendarIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { LinkWithLoading } from "@/components/link-with-loading";

// ✅ ОПТИМИЗАЦИЯ: Lazy load тяжелых компонентов
const ModernHeroSection = dynamic(() => import("@/components/landing/modern-hero-section").then(mod => ({ default: mod.ModernHeroSection })), {
  loading: () => <div className="h-screen flex items-center justify-center"><Spinner /></div>
});
const ModernStatisticsSection = dynamic(() => import("@/components/landing/modern-statistics-section").then(mod => ({ default: mod.ModernStatisticsSection })));
const ModernServicesSection = dynamic(() => import("@/components/landing/modern-services-section").then(mod => ({ default: mod.ModernServicesSection })));
const ModernTestimonialsSection = dynamic(() => import("@/components/landing/modern-testimonials-section").then(mod => ({ default: mod.ModernTestimonialsSection })));
const ModernFooter = dynamic(() => import("@/components/landing/modern-footer").then(mod => ({ default: mod.ModernFooter })));

// CTA Section Component with Countdown Timer - ВАУ ФИШКА!
function CTASection() {
  const { settings } = useSiteSettings();
  const tenantConfig = getTenantConfig(settings);
  const industryConfig = getIndustryConfig(tenantConfig.industry);

  // Таймер обратного отсчета
  const [timeLeft, setTimeLeft] = useState({
    hours: 0,
    minutes: 0,
    seconds: 0
  });

  useEffect(() => {
    // Устанавливаем дедлайн - конец текущего дня
    const updateTimer = () => {
      const now = new Date();
      const tomorrow = new Date(now);
      tomorrow.setDate(tomorrow.getDate() + 1);
      tomorrow.setHours(0, 0, 0, 0);
      
      const diff = tomorrow.getTime() - now.getTime();
      
      const hours = Math.floor(diff / (1000 * 60 * 60));
      const minutes = Math.floor((diff % (1000 * 60 * 60)) / (1000 * 60));
      const seconds = Math.floor((diff % (1000 * 60)) / 1000);
      
      setTimeLeft({ hours, minutes, seconds });
    };

    updateTimer();
    const interval = setInterval(updateTimer, 1000);

    return () => clearInterval(interval);
  }, []);

  return (
    <section className="py-20 md:py-28 relative overflow-hidden">
      {/* Animated background */}
      <div className="absolute inset-0 bg-gradient-to-br from-primary/5 via-background to-secondary/5" />
      <motion.div
        className="absolute top-1/4 left-1/4 w-96 h-96 rounded-full bg-primary/10 blur-3xl"
        animate={{
          scale: [1, 1.3, 1],
          x: [0, 50, 0],
          y: [0, 30, 0],
        }}
        transition={{
          duration: 8,
          repeat: Infinity,
          ease: "easeInOut",
        }}
      />
      <motion.div
        className="absolute bottom-1/4 right-1/4 w-96 h-96 rounded-full bg-secondary/10 blur-3xl"
        animate={{
          scale: [1, 1.2, 1],
          x: [0, -50, 0],
          y: [0, -30, 0],
        }}
        transition={{
          duration: 10,
          repeat: Infinity,
          ease: "easeInOut",
          delay: 1,
        }}
      />
      
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
        <motion.div
          className="relative bg-gradient-to-br from-card via-card to-card/80 border border-border/50 rounded-3xl p-12 md:p-20 text-center overflow-hidden shadow-2xl group"
          initial={{ opacity: 0, y: 30 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.6 }}
          whileHover={{ scale: 1.01 }}
        >
          {/* Grid pattern background */}
          <div className="absolute inset-0 bg-grid-pattern opacity-[0.03] dark:opacity-[0.05]" />
          
          {/* Animated gradient overlay */}
          <motion.div
            className="absolute inset-0 bg-gradient-to-r from-primary/5 via-transparent to-secondary/5 opacity-0 group-hover:opacity-100"
            transition={{ duration: 0.5 }}
          />

          <div className="relative z-10 max-w-4xl mx-auto space-y-8">
            {/* Countdown Timer - ВАУ ФИШКА */}
            <motion.div
              className="mb-8"
              initial={{ opacity: 0, scale: 0.9 }}
              whileInView={{ opacity: 1, scale: 1 }}
              viewport={{ once: true }}
              transition={{ delay: 0.1 }}
            >
              <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-red-500/10 border border-red-500/20 text-red-600 dark:text-red-400 text-sm font-medium mb-4">
                <motion.span
                  animate={{ scale: [1, 1.2, 1] }}
                  transition={{ duration: 1, repeat: Infinity }}
                >
                  🔥
                </motion.span>
                Акция заканчивается сегодня!
              </div>
              
              <div className="grid grid-cols-3 gap-4 max-w-md mx-auto">
                {[
                  { value: timeLeft.hours, label: 'Часов' },
                  { value: timeLeft.minutes, label: 'Минут' },
                  { value: timeLeft.seconds, label: 'Секунд' }
                ].map((item, index) => (
                  <motion.div
                    key={index}
                    className="relative"
                    initial={{ opacity: 0, y: 20 }}
                    whileInView={{ opacity: 1, y: 0 }}
                    viewport={{ once: true }}
                    transition={{ delay: 0.2 + index * 0.1 }}
                  >
                    <div className="bg-gradient-to-br from-card/95 to-card/80 backdrop-blur-xl border-2 border-primary/20 rounded-2xl p-4 md:p-6">
                      <motion.div
                        key={item.value}
                        initial={{ scale: 1.2, opacity: 0 }}
                        animate={{ scale: 1, opacity: 1 }}
                        className="text-4xl md:text-5xl font-bold text-primary tabular-nums"
                      >
                        {String(item.value).padStart(2, '0')}
                      </motion.div>
                      <div className="text-xs md:text-sm text-muted-foreground mt-2">
                        {item.label}
                      </div>
                    </div>
                    {/* Pulse effect */}
                    <motion.div
                      className="absolute inset-0 bg-primary/20 rounded-2xl -z-10"
                      animate={{
                        scale: [1, 1.05, 1],
                        opacity: [0.5, 0.2, 0.5],
                      }}
                      transition={{
                        duration: 2,
                        repeat: Infinity,
                        delay: index * 0.2,
                      }}
                    />
                  </motion.div>
                ))}
              </div>
            </motion.div>
            
            <motion.h2
              className="text-4xl md:text-5xl lg:text-6xl font-bold bg-gradient-to-r from-foreground via-foreground to-foreground/70 bg-clip-text text-transparent"
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ delay: 0.3 }}
            >
              {settings.ctaTitle || "Запишитесь прямо сейчас!"}
            </motion.h2>
            
            <motion.p
              className="text-lg md:text-xl text-muted-foreground max-w-2xl mx-auto"
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ delay: 0.4 }}
            >
              {settings.ctaDescription || `Получите консультацию специалиста и запишитесь на удобное время. Мы работаем для вашего комфорта!`}
            </motion.p>
            
            <motion.div
              className="flex flex-col sm:flex-row gap-4 justify-center pt-6"
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ delay: 0.5 }}
            >
              <motion.div whileHover={{ scale: 1.05 }} whileTap={{ scale: 0.95 }}>
                <Button 
                  size="lg" 
                  className="group relative bg-gradient-to-r from-primary to-primary/80 hover:from-primary/90 hover:to-primary text-primary-foreground px-10 py-6 text-lg rounded-2xl shadow-xl shadow-primary/30 overflow-hidden" 
                  asChild
                >
                  <LinkWithLoading href="/booking">
                    <motion.div
                      className="absolute inset-0 bg-white/20"
                      initial={{ x: "-100%" }}
                      whileHover={{ x: "100%" }}
                      transition={{ duration: 0.5 }}
                    />
                    <CalendarIcon className="mr-2 h-6 w-6 relative z-10" />
                    <span className="relative z-10 font-semibold">Записаться онлайн</span>
                  </LinkWithLoading>
                </Button>
              </motion.div>
              <motion.div whileHover={{ scale: 1.05 }} whileTap={{ scale: 0.95 }}>
                <Button 
                  size="lg" 
                  variant="outline" 
                  className="group px-10 py-6 text-lg rounded-2xl border-2 border-border/50 hover:border-primary/50 hover:bg-primary/5 transition-all duration-300" 
                  asChild
                >
                  <LinkWithLoading href={`tel:${settings.footerPhone || ''}`}>
                    <motion.svg
                      className="mr-2 h-6 w-6"
                      whileHover={{ rotate: 20 }}
                      transition={{ duration: 0.3 }}
                      fill="none"
                      viewBox="0 0 24 24"
                      stroke="currentColor"
                    >
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 5a2 2 0 012-2h3.28a1 1 0 01.948.684l1.498 4.493a1 1 0 01-.502 1.21l-2.257 1.13a11.042 11.042 0 005.516 5.516l1.13-2.257a1 1 0 011.21-.502l4.493 1.498a1 1 0 01.684.949V19a2 2 0 01-2 2h-1C9.716 21 3 14.284 3 6V5z" />
                    </motion.svg>
                    <span className="font-semibold">Позвонить нам</span>
                  </LinkWithLoading>
                </Button>
              </motion.div>
            </motion.div>

            {/* Trust indicators */}
            <motion.div
              className="flex flex-wrap items-center justify-center gap-8 pt-8 text-sm text-muted-foreground"
              initial={{ opacity: 0 }}
              whileInView={{ opacity: 1 }}
              viewport={{ once: true }}
              transition={{ delay: 0.6 }}
            >
              <div className="flex items-center gap-2">
                <svg className="w-5 h-5 text-primary" fill="currentColor" viewBox="0 0 20 20">
                  <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clipRule="evenodd" />
                </svg>
                <span>Быстрая запись</span>
              </div>
              <div className="flex items-center gap-2">
                <svg className="w-5 h-5 text-primary" fill="currentColor" viewBox="0 0 20 20">
                  <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clipRule="evenodd" />
                </svg>
                <span>Гибкий график</span>
              </div>
              <div className="flex items-center gap-2">
                <svg className="w-5 h-5 text-primary" fill="currentColor" viewBox="0 0 20 20">
                  <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clipRule="evenodd" />
                </svg>
                <span>Без предоплаты</span>
              </div>
            </motion.div>
          </div>

          {/* Decorative floating elements */}
          <motion.div
            className="absolute top-10 right-10 w-20 h-20 rounded-full bg-primary/10 blur-2xl"
            animate={{
              scale: [1, 1.5, 1],
              opacity: [0.3, 0.6, 0.3],
            }}
            transition={{
              duration: 3,
              repeat: Infinity,
              ease: "easeInOut",
            }}
          />
          <motion.div
            className="absolute bottom-10 left-10 w-20 h-20 rounded-full bg-secondary/10 blur-2xl"
            animate={{
              scale: [1, 1.5, 1],
              opacity: [0.3, 0.6, 0.3],
            }}
            transition={{
              duration: 4,
              repeat: Infinity,
              ease: "easeInOut",
              delay: 1,
            }}
          />
        </motion.div>
      </div>
    </section>
  );
}

function HomePage() {
  const { data: session, status } = useSession();
  const { settings } = useSiteSettings();
  const tenantConfig = getTenantConfig(settings);
  const [isMounted, setIsMounted] = useState(false);
  const { isAutoAuthInProgress } = useTelegramAutoAuth();
  
  // Easter egg state
  const [showEasterEgg, setShowEasterEgg] = useState(false);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [position, setPosition] = useState({ x: 50, y: 50 });
  const animationRef = useRef<number | null>(null);
  const directionRef = useRef({ x: 3, y: 2 });

  const isAuthLoading = isAutoAuthInProgress || status === "loading";

  // Handle audio end (defined with useCallback to avoid dependency issues)
  const handleAudioEnd = useCallback(() => {
    console.log("Audio playback ended, hiding Easter egg");
    setShowEasterEgg(false);

    // Stop animation
    if (animationRef.current) {
      cancelAnimationFrame(animationRef.current);
      animationRef.current = null;
    }
  }, []);

  // Animation function
  const animateGif = useCallback(() => {
    if (!showEasterEgg) return;

    setPosition(prev => {
      // Current screen dimensions
      const windowWidth = window.innerWidth;
      const windowHeight = window.innerHeight;

      // GIF dimensions (responsive)
      const gifWidth = windowWidth > 768 ? 450 : 300;
      const gifHeight = gifWidth;

      // Calculate new position
      let newX = prev.x + directionRef.current.x;
      let newY = prev.y + directionRef.current.y;

      // Check horizontal boundaries
      if (newX <= 0) {
        newX = 0;
        directionRef.current.x = Math.abs(directionRef.current.x);
      } else if (newX + gifWidth >= windowWidth) {
        newX = windowWidth - gifWidth;
        directionRef.current.x = -Math.abs(directionRef.current.x);
      }

      // Check vertical boundaries
      if (newY <= 0) {
        newY = 0;
        directionRef.current.y = Math.abs(directionRef.current.y);
      } else if (newY + gifHeight >= windowHeight) {
        newY = windowHeight - gifHeight;
        directionRef.current.y = -Math.abs(directionRef.current.y);
      }

      return { x: newX, y: newY };
    });

    // Continue animation
    animationRef.current = requestAnimationFrame(animateGif);
  }, [showEasterEgg]);

  // Setup Easter egg
  useEffect(() => {
    // Setup audio end listener
    const audioElement = audioRef.current;
    if (audioElement) {
      audioElement.addEventListener('ended', handleAudioEnd);
    }

    // Start or stop animation based on Easter egg state
    if (showEasterEgg) {
      // Set initial position
      setPosition({
        x: window.innerWidth / 2 - (window.innerWidth > 768 ? 225 : 150),
        y: window.innerHeight / 2 - (window.innerWidth > 768 ? 225 : 150)
      });

      // Start animation
      if (!animationRef.current) {
        animationRef.current = requestAnimationFrame(animateGif);
      }
    } else {
      // Stop animation
      if (animationRef.current) {
        cancelAnimationFrame(animationRef.current);
        animationRef.current = null;
      }
    }

    // Handle window resize
    const handleResize = () => {
      if (showEasterEgg) {
        // Keep GIF within bounds after resize
        setPosition(prev => {
          const windowWidth = window.innerWidth;
          const windowHeight = window.innerHeight;
          const gifWidth = windowWidth > 768 ? 450 : 300;
          const gifHeight = gifWidth;

          return {
            x: Math.min(prev.x, windowWidth - gifWidth),
            y: Math.min(prev.y, windowHeight - gifHeight)
          };
        });
      }
    };

    window.addEventListener('resize', handleResize);

    // Cleanup
    return () => {
      if (audioElement) {
        audioElement.removeEventListener('ended', handleAudioEnd);
      }

      if (animationRef.current) {
        cancelAnimationFrame(animationRef.current);
        animationRef.current = null;
      }

      window.removeEventListener('resize', handleResize);
    };
  }, [showEasterEgg, handleAudioEnd, animateGif]);

  useEffect(() => {
    setIsMounted(true);
  }, []);

  // Toggle Easter egg function
  const toggleEasterEgg = useCallback(() => {
    if (!showEasterEgg) {
      setShowEasterEgg(true);

      if (audioRef.current) {
        audioRef.current.currentTime = 0;
        audioRef.current.loop = false;
        audioRef.current.play().catch(err => console.error("Audio play error:", err));
      }
    }
  }, [showEasterEgg]);


  // Если происходит автоаутентификация или не завершена загрузка сессии, показываем индикатор загрузки
  if (!isMounted || isAuthLoading) {
    return (
      <div className="flex flex-col min-h-screen bg-background">
        <Header />
        <div className="flex flex-1 items-center justify-center">
          <div className="flex flex-col items-center">
            <Spinner size="lg" />
            <p className="mt-4 text-muted-foreground">Загрузка...</p>
          </div>
        </div>
      </div>
    );
  }

  if (!isMounted) {
    return null;
  }

  // Получаем настройки секций (по умолчанию все включены)
  const landingSections = settings.landingSections || {
    hero: true,
    statistics: true,
    services: true,
    testimonials: true,
    cta: true,
  };

  return (
    <div className="flex flex-col min-h-screen bg-background">
      <Header />

      <main className="flex-1">
        {/* Hero Section */}
        {landingSections.hero && <ModernHeroSection />}

        {/* Statistics Section */}
        {landingSections.statistics && <ModernStatisticsSection />}

        {/* Services Section */}
        {landingSections.services && <ModernServicesSection />}

        {/* Testimonials Section */}
        {landingSections.testimonials && <ModernTestimonialsSection />}

        {/* CTA Section */}
        {landingSections.cta && <CTASection />}
      </main>

      {/* Footer */}
      <ModernFooter />

      {/* Easter egg hidden audio */}
      <audio ref={audioRef} src="/pashlka/saxobeat.mp3" />

      {/* Easter egg modal */}
      <AnimatePresence>
        {showEasterEgg && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed z-50 pointer-events-none"
            style={{
              top: `${position.y}px`,
              left: `${position.x}px`
            }}
          >
            <motion.div
              initial={{ scale: 0.5, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.5, opacity: 0 }}
              transition={{ type: "spring", damping: 15 }}
              className="relative"
            >
              <Image
                src="/pashlka/img.gif"
                alt="Easter Egg"
                width={450}
                height={450}
                className="rounded-lg shadow-2xl hidden md:block"
                priority
              />
              <Image
                src="/pashlka/img.gif"
                alt="Easter Egg"
                width={300}
                height={300}
                className="rounded-lg shadow-2xl md:hidden"
                priority
              />
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

export default HomePage;
