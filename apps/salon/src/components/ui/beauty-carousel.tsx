'use client';

import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Calendar, Users, Sparkles, Heart } from 'lucide-react';
import { cn } from '@/lib/utils';
import { EditableContent } from '../inline-editor';

interface BeautyFeature {
  icon: React.ReactNode;
  title: string | React.ReactNode;
  description: string | React.ReactNode;
  gradient: string;
}

interface BeautyCarouselProps {
  features?: BeautyFeature[];
  className?: string;
  autoPlayInterval?: number;
}

const defaultFeatures: BeautyFeature[] = [
  {
    icon: <Calendar className="w-8 h-8" />,
    title: "Быстрая онлайн-запись",
    description: "Забронируйте удобное время в несколько кликов через наше мобильное приложение или сайт",
    gradient: "from-pink-500 to-rose-400"
  },
  {
    icon: <Users className="w-8 h-8" />,
    title: "Профессиональные мастера",
    description: "Команда сертифицированных специалистов с многолетним опытом и постоянным повышением квалификации",
    gradient: "from-purple-500 to-indigo-400"
  },
  {
    icon: <Sparkles className="w-8 h-8" />,
    title: "Качественные материалы",
    description: "Используем только премиальную косметику и инструменты от ведущих мировых брендов",
    gradient: "from-amber-500 to-orange-400"
  },
  {
    icon: <Heart className="w-8 h-8" />,
    title: "Уютная атмосфера",
    description: "Расслабляющая обстановка с приятной музыкой, ароматерапией и персональным подходом к каждому клиенту",
    gradient: "from-emerald-500 to-teal-400"
  }
];

function TextShimmer({
  children,
  className,
  duration = 2,
}: {
  children: React.ReactNode;
  className?: string;
  duration?: number;
}) {
  return (
    <motion.span
      className={cn(
        'relative inline-block bg-clip-text text-transparent',
        className
      )}
      initial={{ backgroundPosition: '0% center' }}
      animate={{ 
        backgroundPosition: ['0% center', '100% center', '0% center'],
      }}
      transition={{
        repeat: Infinity,
        duration: duration,
        ease: 'linear',
      }}
    >
      {children}
    </motion.span>
  );
}

export function BeautyCarousel({
  features = defaultFeatures,
  className,
  autoPlayInterval = 4000,
}: BeautyCarouselProps) {
  const [currentIndex, setCurrentIndex] = useState(0);
  const [isHovered, setIsHovered] = useState(false);

  useEffect(() => {
    if (isHovered) return;

    const timer = setInterval(() => {
      setCurrentIndex((prev) => (prev + 1) % features.length);
    }, autoPlayInterval);

    return () => clearInterval(timer);
  }, [features.length, autoPlayInterval, isHovered]);

  const nextSlide = () => {
    setCurrentIndex((prev) => (prev + 1) % features.length);
  };

  const prevSlide = () => {
    setCurrentIndex((prev) => (prev - 1 + features.length) % features.length);
  };

  return (
    <div 
      className={cn("relative w-full max-w-6xl mx-auto p-8", className)}
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
    >
      {/* Header */}
      <div className="text-center mb-12 relative z-10">
        <motion.h2 
          className="text-4xl md:text-6xl font-bold mb-4 text-foreground"
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6 }}
          style={{ lineHeight: 1.3 }}
        >
          <EditableContent component="beauty-carousel" field="title" fieldType="text">
            Преимущества нашего салона
          </EditableContent>
        </motion.h2>
        <motion.p 
          className="text-lg text-muted-foreground max-w-2xl mx-auto"
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, delay: 0.2 }}
        >
          <EditableContent component="beauty-carousel" field="subtitle" fieldType="description">
            Откройте для себя мир красоты и релаксации в нашем современном салоне
          </EditableContent>
        </motion.p>
      </div>

      {/* Main Carousel */}
      <div className="relative">
        {/* Feature Cards Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
          {features.map((feature, index) => (
            <motion.div
              key={index}
              className={cn(
                "relative p-6 rounded-2xl border border-border/50 backdrop-blur-sm cursor-pointer transition-all duration-300",
                "hover:scale-105 hover:shadow-xl",
                index === currentIndex 
                  ? "bg-gradient-to-br from-background/80 to-background/60 shadow-lg ring-2 ring-primary/20" 
                  : "bg-background/40 hover:bg-background/60"
              )}
              onClick={() => setCurrentIndex(index)}
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.6, delay: index * 0.1 }}
              whileHover={{ y: -5 }}
            >
              {/* Icon Container */}
              <motion.div
                className={cn(
                  "w-16 h-16 rounded-xl mb-4 flex items-center justify-center text-white",
                  `bg-gradient-to-br ${feature.gradient}`
                )}
                animate={{
                  scale: index === currentIndex ? 1.1 : 1,
                  rotate: index === currentIndex ? 5 : 0,
                }}
                transition={{ duration: 0.3 }}
              >
                {feature.icon}
              </motion.div>

              {/* Content */}
              <h3 className="text-xl font-semibold mb-2 text-foreground">
                {typeof feature.title === 'string' ? (
                  <EditableContent component="beauty-carousel" field={`feature-${index}-title`} fieldType="text">
                    {feature.title}
                  </EditableContent>
                ) : (
                  feature.title
                )}
              </h3>
              <p className="text-sm text-muted-foreground line-clamp-3">
                {typeof feature.description === 'string' ? (
                  <EditableContent component="beauty-carousel" field={`feature-${index}-description`} fieldType="description">
                    {feature.description}
                  </EditableContent>
                ) : (
                  feature.description
                )}
              </p>

              {/* Active Indicator */}
              <motion.div
                className="absolute bottom-0 left-0 h-1 bg-gradient-to-r from-pink-500 to-purple-500 rounded-b-2xl"
                initial={{ width: 0 }}
                animate={{ width: index === currentIndex ? "100%" : "0%" }}
                transition={{ duration: 0.3 }}
              />
            </motion.div>
          ))}
        </div>

        {/* Featured Detail Card */}
        <AnimatePresence mode="wait">
          <motion.div
            key={currentIndex}
            className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-background/90 to-background/70 border border-border/50 backdrop-blur-lg"
            initial={{ opacity: 0, scale: 0.95, y: 20 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: -20 }}
            transition={{ duration: 0.5 }}
          >
            {/* Background Gradient */}
            <div className={cn(
              "absolute inset-0 opacity-10 bg-gradient-to-br",
              features[currentIndex].gradient
            )} />

            <div className="relative p-8 md:p-12">
              <div className="flex flex-col md:flex-row items-center gap-8">
                {/* Large Icon */}
                <motion.div
                  className={cn(
                    "w-24 h-24 rounded-2xl flex items-center justify-center text-white shadow-2xl",
                    `bg-gradient-to-br ${features[currentIndex].gradient}`
                  )}
                  initial={{ scale: 0, rotate: -180 }}
                  animate={{ scale: 1, rotate: 0 }}
                  transition={{ duration: 0.6, type: "spring", bounce: 0.4 }}
                >
                  <div className="scale-150">
                    {features[currentIndex].icon}
                  </div>
                </motion.div>

                {/* Content */}
                <div className="flex-1 text-center md:text-left">
                  <motion.h3
                    className="text-3xl md:text-4xl font-bold mb-4 text-foreground"
                    initial={{ opacity: 0, x: -20 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ duration: 0.5, delay: 0.2 }}
                  >
                    {typeof features[currentIndex].title === 'string' ? (
                      <EditableContent 
                        component="beauty-carousel" 
                        field={`feature-${currentIndex}-title-detail`} 
                        fieldType="text"
                      >
                        {features[currentIndex].title}
                      </EditableContent>
                    ) : (
                      features[currentIndex].title
                    )}
                  </motion.h3>
                  <motion.p
                    className="text-lg text-muted-foreground leading-relaxed"
                    initial={{ opacity: 0, x: -20 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ duration: 0.5, delay: 0.3 }}
                  >
                    {typeof features[currentIndex].description === 'string' ? (
                      <EditableContent 
                        component="beauty-carousel" 
                        field={`feature-${currentIndex}-description-detail`} 
                        fieldType="description"
                      >
                        {features[currentIndex].description}
                      </EditableContent>
                    ) : (
                      features[currentIndex].description
                    )}
                  </motion.p>
                </div>
              </div>
            </div>
          </motion.div>
        </AnimatePresence>

        {/* Navigation Dots */}
        <div className="flex justify-center gap-3 mt-8">
          {features.map((_, index) => (
            <button
              key={index}
              onClick={() => setCurrentIndex(index)}
              className={cn(
                "w-3 h-3 rounded-full transition-all duration-300",
                index === currentIndex
                  ? "bg-primary scale-125"
                  : "bg-muted-foreground/30 hover:bg-muted-foreground/50"
              )}
            />
          ))}
        </div>

        {/* Navigation Arrows */}
        <button
          onClick={prevSlide}
          className="absolute left-4 top-1/2 -translate-y-1/2 w-12 h-12 rounded-full bg-background/80 border border-border/50 backdrop-blur-sm flex items-center justify-center hover:bg-background transition-all duration-300 hover:scale-110"
        >
          <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
          </svg>
        </button>
        <button
          onClick={nextSlide}
          className="absolute right-4 top-1/2 -translate-y-1/2 w-12 h-12 rounded-full bg-background/80 border border-border/50 backdrop-blur-sm flex items-center justify-center hover:bg-background transition-all duration-300 hover:scale-110"
        >
          <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
          </svg>
        </button>
      </div>
    </div>
  );
} 