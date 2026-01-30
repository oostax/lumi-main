"use client";

import React, { useRef, useEffect, useState } from "react";
import { motion, useAnimation } from "framer-motion";
import { EditableContent } from "@/components/inline-editor";
import { useSiteSettings } from "@/components/site-settings-provider";
import { Users, TrendingUp, Award, Clock, Info } from "lucide-react";

interface StatisticItem {
  icon: React.ReactNode;
  value: string;
  label: string;
  description?: string;
  color: string;
  backInfo?: string; // Дополнительная информация на обратной стороне
}

// Хук для анимированного счетчика
function useAnimatedCounter(target: number, isInView: boolean) {
  const [count, setCount] = useState(0);

  useEffect(() => {
    if (!isInView) {
      setCount(0);
      return;
    }

    const duration = 2000; // 2 секунды
    const steps = 60; // 60 шагов анимации
    const increment = target / steps;
    const stepDuration = duration / steps;

    let currentStep = 0;
    const timer = setInterval(() => {
      currentStep++;
      const newValue = Math.min(Math.round(increment * currentStep), target);
      setCount(newValue);

      if (currentStep >= steps || newValue >= target) {
        setCount(target);
        clearInterval(timer);
      }
    }, stepDuration);

    return () => clearInterval(timer);
  }, [target, isInView]);

  return count;
}

// 3D Flip карточка - ВАУ ФИШКА!
function FlipStatCard({ 
  stat, 
  index, 
  isInView,
  numericValue,
  suffix 
}: { 
  stat: StatisticItem; 
  index: number; 
  isInView: boolean;
  numericValue: number;
  suffix: string;
}) {
  const [isFlipped, setIsFlipped] = useState(false);
  const count = useAnimatedCounter(numericValue, isInView);

  return (
    <motion.div
      initial={{ opacity: 0, y: 30 }}
      animate={isInView ? { opacity: 1, y: 0 } : { opacity: 0, y: 30 }}
      transition={{
        duration: 0.6,
        delay: index * 0.1,
        ease: [0.25, 0.46, 0.45, 0.94],
      }}
      className="perspective-1000"
      style={{ perspective: "1000px", minHeight: "320px" }}
    >
      <motion.div
        className="relative w-full h-full cursor-pointer"
        style={{ transformStyle: "preserve-3d", minHeight: "320px" }}
        onClick={() => setIsFlipped(!isFlipped)}
        animate={{ rotateY: isFlipped ? 180 : 0 }}
        transition={{ duration: 0.6, type: "spring", stiffness: 100 }}
        whileHover={{ scale: 1.02 }}
      >
        {/* Передняя сторона */}
        <div 
          className="absolute inset-0 backface-hidden"
          style={{ backfaceVisibility: "hidden" }}
        >
          <div className="group relative h-full bg-gradient-to-br from-card/90 via-card/80 to-card/70 backdrop-blur-xl border border-border/30 rounded-3xl p-6 md:p-8 overflow-hidden shadow-lg">
            {/* Grid pattern */}
            <div 
              className="absolute inset-0 opacity-[0.02] dark:opacity-[0.05]"
              style={{
                backgroundImage: `linear-gradient(to right, currentColor 1px, transparent 1px), linear-gradient(to bottom, currentColor 1px, transparent 1px)`,
                backgroundSize: '20px 20px',
              }}
            />

            {/* Gradient overlay on hover */}
            <motion.div
              className={`absolute inset-0 bg-gradient-to-br ${stat.color} opacity-0 group-hover:opacity-100`}
              transition={{ duration: 0.3 }}
            />
            
            {/* Icon + Info button */}
            <div className="relative z-10 mb-4 flex items-center justify-between">
              <motion.div
                className="inline-flex items-center justify-center w-16 h-16 rounded-2xl bg-gradient-to-br from-primary/20 to-primary/10 text-primary"
                whileHover={{ rotate: [0, -10, 10, -10, 0], scale: 1.1 }}
                transition={{ duration: 0.5 }}
              >
                {stat.icon}
              </motion.div>
              
              <motion.div
                className="w-8 h-8 rounded-full bg-primary/10 flex items-center justify-center text-primary"
                whileHover={{ scale: 1.2, rotate: 180 }}
                transition={{ duration: 0.3 }}
              >
                <Info className="w-4 h-4" />
              </motion.div>
            </div>

            {/* Content */}
            <div className="relative z-10 space-y-2">
              <div className="text-3xl md:text-4xl lg:text-5xl font-bold bg-gradient-to-r from-primary via-primary to-primary/60 bg-clip-text text-transparent leading-tight tabular-nums">
                <span>{count}</span>
                {suffix}
              </div>
              
              <h3 className="text-base md:text-lg font-semibold text-foreground">
                {stat.label}
              </h3>
              
              {stat.description && (
                <p className="text-sm text-muted-foreground">
                  {stat.description}
                </p>
              )}
            </div>

            {/* Hint */}
            <div className="absolute bottom-4 right-4 text-xs text-muted-foreground/50">
              Кликни для деталей
            </div>
          </div>
        </div>

        {/* Задняя сторона */}
        <div 
          className="absolute inset-0 backface-hidden"
          style={{ 
            backfaceVisibility: "hidden",
            transform: "rotateY(180deg)"
          }}
        >
          <div className="relative h-full bg-gradient-to-br from-primary/90 to-primary/70 text-primary-foreground rounded-3xl p-6 md:p-8 overflow-hidden shadow-lg flex flex-col justify-center items-center text-center">
            {/* Decorative pattern */}
            <div 
              className="absolute inset-0 opacity-10"
              style={{
                backgroundImage: `linear-gradient(to right, white 1px, transparent 1px), linear-gradient(to bottom, white 1px, transparent 1px)`,
                backgroundSize: '20px 20px',
              }}
            />

            <div className="relative z-10 space-y-4">
              <motion.div
                initial={{ scale: 0 }}
                animate={{ scale: isFlipped ? 1 : 0 }}
                transition={{ delay: 0.2, type: "spring" }}
                className="w-16 h-16 mx-auto rounded-full bg-white/20 flex items-center justify-center"
              >
                {stat.icon}
              </motion.div>

              <h3 className="text-2xl font-bold">{stat.label}</h3>
              
              <p className="text-base opacity-90">
                {stat.backInfo || "Постоянно растущие показатели нашего профессионализма и качества обслуживания"}
              </p>

              <div className="pt-4 text-sm opacity-75">
                Нажми снова, чтобы вернуться
              </div>
            </div>
          </div>
        </div>
      </motion.div>
    </motion.div>
  );
}

export function ModernStatisticsSection() {
  const { settings } = useSiteSettings();
  const ref = useRef<HTMLElement>(null);
  const [isInView, setIsInView] = useState(false);
  const controls = useAnimation();

  useEffect(() => {
    const observer = new IntersectionObserver(
      ([entry]) => {
        setIsInView(entry.isIntersecting);
        if (entry.isIntersecting) {
          controls.start("visible");
          observer.disconnect();
        }
      },
      { threshold: 0.1, rootMargin: "-100px" }
    );

    if (ref.current) {
      observer.observe(ref.current);
    }

    return () => {
      if (ref.current) {
        observer.unobserve(ref.current);
      }
    };
  }, [controls]);

  const defaultStatistics: StatisticItem[] = [
    {
      icon: <Users className="w-8 h-8" />,
      value: "10000+",
      label: "Довольных клиентов",
      description: "За все время работы",
      color: "from-blue-500/20 to-blue-600/20",
      backInfo: "Каждый клиент получает индивидуальный подход и премиум обслуживание. Более 95% клиентов возвращаются к нам снова!",
    },
    {
      icon: <TrendingUp className="w-8 h-8" />,
      value: "4.9",
      label: "Средний рейтинг",
      description: "По отзывам клиентов",
      color: "from-green-500/20 to-green-600/20",
      backInfo: "Рейтинг основан на более чем 5000 реальных отзывов. Мы постоянно работаем над улучшением качества!",
    },
    {
      icon: <Award className="w-8 h-8" />,
      value: "15+",
      label: "Лет на рынке",
      description: "Опыт и качество",
      color: "from-purple-500/20 to-purple-600/20",
      backInfo: "За годы работы мы собрали команду лучших специалистов и внедрили передовые технологии обслуживания.",
    },
    {
      icon: <Clock className="w-8 h-8" />,
      value: "24",
      label: "Онлайн-запись",
      description: "Доступна всегда",
      color: "from-orange-500/20 to-orange-600/20",
      backInfo: "Записывайтесь в любое время суток! Система автоматически подберет удобное время и напомнит о визите.",
    },
  ];

  const statistics = settings.statisticsData && settings.statisticsData.length > 0
    ? settings.statisticsData.map((stat: unknown, index: number) => ({
        ...stat,
        icon: defaultStatistics[index % defaultStatistics.length].icon,
        color: defaultStatistics[index % defaultStatistics.length].color,
        backInfo: defaultStatistics[index % defaultStatistics.length].backInfo,
      }))
    : defaultStatistics;

  return (
    <section
      ref={ref}
      className="py-20 md:py-28 relative overflow-hidden"
      aria-labelledby="statistics-title"
    >
      {/* Background decorations */}
      <div className="absolute inset-0 bg-gradient-to-b from-muted/20 via-background to-background" />
      
      {/* Grid pattern background */}
      <div 
        className="absolute inset-0 opacity-[0.03] dark:opacity-[0.08]"
        style={{
          backgroundImage: `linear-gradient(to right, currentColor 1px, transparent 1px), linear-gradient(to bottom, currentColor 1px, transparent 1px)`,
          backgroundSize: '40px 40px',
        }}
      />
      
      {/* Animated orbs */}
      <motion.div
        className="absolute top-1/4 left-1/4 w-96 h-96 rounded-full bg-primary/10 blur-3xl"
        animate={{
          scale: [1, 1.2, 1],
          x: [0, 50, 0],
          y: [0, 30, 0],
        }}
        transition={{
          duration: 10,
          repeat: Infinity,
          ease: "easeInOut",
        }}
      />
      <motion.div
        className="absolute bottom-1/4 right-1/4 w-96 h-96 rounded-full bg-secondary/10 blur-3xl"
        animate={{
          scale: [1, 1.3, 1],
          x: [0, -50, 0],
          y: [0, -30, 0],
        }}
        transition={{
          duration: 12,
          repeat: Infinity,
          ease: "easeInOut",
          delay: 1,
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
          <motion.div
            className="inline-block"
            initial={{ opacity: 0, scale: 0.9 }}
            animate={isInView ? { opacity: 1, scale: 1 } : { opacity: 0, scale: 0.9 }}
            transition={{ duration: 0.5 }}
          >
            <span className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-primary/10 border border-primary/20 text-primary text-sm font-medium">
              Наши достижения
            </span>
          </motion.div>
          
          <h2
            id="statistics-title"
            className="text-4xl md:text-5xl lg:text-6xl font-bold text-foreground"
          >
            <EditableContent component="statistics" field="title" fieldType="text">
              {settings.statisticsTitle || "Цифры, которые впечатляют"}
            </EditableContent>
          </h2>
          
          <p className="text-lg md:text-xl text-muted-foreground max-w-2xl mx-auto">
            <EditableContent component="statistics" field="subtitle" fieldType="description">
              {settings.statisticsSubtitle || "Кликните на карточку, чтобы узнать больше"}
            </EditableContent>
          </p>
        </motion.div>

        {/* Statistics grid with 3D flip cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6 md:gap-8">
          {statistics.map((stat: StatisticItem, index: number) => {
            const numericValue = parseInt(stat.value.replace(/[^0-9]/g, '')) || 0;
            const suffix = stat.value.replace(/[0-9]/g, '');
            
            return (
              <FlipStatCard 
                key={index}
                stat={stat}
                index={index}
                isInView={isInView}
                numericValue={numericValue}
                suffix={suffix}
              />
            );
          })}
        </div>

        {/* Additional info */}
        <motion.div
          className="mt-16 text-center"
          initial={{ opacity: 0, y: 20 }}
          animate={isInView ? { opacity: 1, y: 0 } : { opacity: 0, y: 20 }}
          transition={{ duration: 0.6, delay: 0.8 }}
        >
          <p className="text-lg text-muted-foreground max-w-2xl mx-auto">
            {settings.statisticsFooterText || "Присоединяйтесь к нашим довольным клиентам и убедитесь в качестве наших услуг"}
          </p>
        </motion.div>
      </div>
    </section>
  );
}
