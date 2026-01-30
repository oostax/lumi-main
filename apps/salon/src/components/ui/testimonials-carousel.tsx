"use client";

import React, { useState, useEffect, useCallback, useRef } from "react";
import { Star, ChevronLeft, ChevronRight } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { cn } from "@/lib/utils";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";

export interface TestimonialData {
  id: number | string;
  name: string;
  role?: string;
  company?: string;
  testimonial: string;
  rating: number;
  image?: string | null;
  createdAt?: string | Date;
}

interface TestimonialsCarouselProps {
  testimonials?: TestimonialData[];
  autoplay?: boolean;
  autoplayInterval?: number;
  className?: string;
  stats?: {
    totalClients?: string;
    satisfactionRate?: string;
    support?: string;
    uptime?: string;
  };
}

// Демо-данные для отзывов (будут использоваться, если не передать реальные данные)
const defaultTestimonials: TestimonialData[] = [
  {
    id: 1,
    name: "Анна Петрова",
    role: "Продакт-менеджер",
    company: "TechCorp",
    testimonial: "Невероятный продукт! Команда превзошла все наши ожидания. Качество работы и внимание к деталям просто поражают. Рекомендую всем!",
    rating: 5,
    image: "https://images.unsplash.com/photo-1494790108755-2616b612b786?w=150&h=150&fit=crop&crop=face"
  },
  {
    id: 2,
    name: "Михаил Сидоров",
    role: "CTO",
    company: "InnovateLab",
    testimonial: "Профессиональный подход и отличные результаты. Проект был выполнен в срок и превысил наши ожидания по качеству.",
    rating: 5,
    image: "https://images.unsplash.com/photo-1472099645785-5658abf4ff4e?w=150&h=150&fit=crop&crop=face"
  },
  {
    id: 3,
    name: "Елена Козлова",
    role: "Дизайнер",
    company: "CreativeStudio",
    testimonial: "Замечательная работа! Команда понимает потребности клиентов и создает действительно качественные решения.",
    rating: 4,
    image: "https://images.unsplash.com/photo-1438761681033-6461ffad8d80?w=150&h=150&fit=crop&crop=face"
  },
  {
    id: 4,
    name: "Дмитрий Волков",
    role: "Основатель",
    company: "StartupHub",
    testimonial: "Отличный сервис и поддержка. Все вопросы решались быстро и эффективно. Очень доволен сотрудничеством!",
    rating: 5,
    image: "https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=150&h=150&fit=crop&crop=face"
  },
  {
    id: 5,
    name: "София Морозова",
    role: "Маркетолог",
    company: "BrandForce",
    testimonial: "Креативный подход и высокое качество исполнения. Результат превзошел все ожидания. Обязательно будем сотрудничать еще!",
    rating: 5,
    image: "https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150&h=150&fit=crop&crop=face"
  }
];

const defaultStats = {
  totalClients: "500+",
  satisfactionRate: "98%",
  support: "24/7",
  uptime: "99.9%"
};

const TestimonialsCarousel: React.FC<TestimonialsCarouselProps> = ({
  testimonials: propTestimonials,
  autoplay = true,
  autoplayInterval = 6000,
  className,
  stats = defaultStats
}) => {
  // Если отзывы отсутствуют или пустой массив, используем дефолтные
  const testimonials = (!propTestimonials || propTestimonials.length === 0) 
    ? defaultTestimonials 
    : propTestimonials;
    
  const [activeIndex, setActiveIndex] = useState(0);
  const [isPaused, setIsPaused] = useState(false);
  const progressBarRef = useRef<HTMLDivElement>(null);
  
  // Переключение на следующий отзыв
  const nextSlide = useCallback(() => {
    setActiveIndex((prevIndex) => (prevIndex + 1) % testimonials.length);
  }, [testimonials.length]);

  // Переключение на предыдущий отзыв
  const prevSlide = useCallback(() => {
    setActiveIndex((prevIndex) => 
      prevIndex === 0 ? testimonials.length - 1 : prevIndex - 1
    );
  }, [testimonials.length]);

  // Обработка клика по точкам
  const goToSlide = useCallback((index: number) => {
    setActiveIndex(index);
  }, []);
  
  // Автоматическое переключение слайдов
  useEffect(() => {
    if (!autoplay || isPaused) return;
    
    const timer = setTimeout(() => {
      nextSlide();
    }, autoplayInterval);
    
    return () => clearTimeout(timer);
  }, [autoplay, autoplayInterval, activeIndex, nextSlide, isPaused]);

  // Функция для отображения звезд рейтинга
  const renderStars = (rating: number) => {
    return Array.from({ length: 5 }).map((_, index) => (
      <Star
        key={index}
        size={16}
        className={cn(
          "transition-colors duration-200",
          index < rating
            ? "fill-yellow-400 text-yellow-400"
            : "fill-muted-foreground/20 text-muted-foreground/20"
        )}
      />
    ));
  };

  // Обеспечиваем безопасное извлечение инициалов
  const getInitials = (name: string) => {
    if (!name) return "??";
    return name.split(' ')
      .filter(word => word.length > 0)
      .map(word => word[0])
      .join('') || '?';
  };

  // Получаем отзывы для показа (текущий и соседние)
  const getVisibleTestimonials = () => {
    const result = [];
    
    // Предыдущий
    const prevIndex = activeIndex === 0 ? testimonials.length - 1 : activeIndex - 1;
    result.push({ ...testimonials[prevIndex], position: "prev" });
    
    // Текущий
    result.push({ ...testimonials[activeIndex], position: "current" });
    
    // Следующий
    const nextIndex = (activeIndex + 1) % testimonials.length;
    result.push({ ...testimonials[nextIndex], position: "next" });
    
    return result;
  };

  // Получаем позицию для анимации
  const getPositionStyles = (position: string) => {
    switch (position) {
      case "prev":
        return {
          initial: { opacity: 0, x: -50, scale: 0.8 },
          animate: { opacity: 0.6, x: 0, scale: 0.9 },
          exit: { opacity: 0, x: 50, scale: 0.8 }
        };
      case "current":
        return {
          initial: { opacity: 0, scale: 0.9 },
          animate: { opacity: 1, scale: 1 },
          exit: { opacity: 0, scale: 0.9 }
        };
      case "next":
        return {
          initial: { opacity: 0, x: 50, scale: 0.8 },
          animate: { opacity: 0.6, x: 0, scale: 0.9 },
          exit: { opacity: 0, x: -50, scale: 0.8 }
        };
      default:
        return {
          initial: { opacity: 0 },
          animate: { opacity: 0 },
          exit: { opacity: 0 }
        };
    }
  };

  return (
    <div className={cn("w-full max-w-6xl mx-auto px-4 py-4", className)}>
      {/* Header */}
      <div className="text-center mb-8 relative z-10">
        <motion.h2 
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6 }}
          className="text-4xl md:text-6xl font-bold mb-3 text-foreground"
          style={{ lineHeight: 1.3 }}
        >
          Отзывы наших клиентов
        </motion.h2>
        <motion.p 
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, delay: 0.1 }}
          className="text-lg text-muted-foreground max-w-2xl mx-auto mb-6"
        >
          Узнайте, что говорят о нас наши довольные клиенты
        </motion.p>
        
        {/* Statistics */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-8 max-w-4xl mx-auto">
          {[
            { value: stats.totalClients || defaultStats.totalClients, label: "Довольных клиентов" },
            { value: stats.satisfactionRate || defaultStats.satisfactionRate, label: "Уровень удовлетворенности" },
            { value: stats.support || defaultStats.support, label: "Поддержка" },
            { value: stats.uptime || defaultStats.uptime, label: "Время работы" }
          ].map((stat, index) => (
            <div key={index} className="text-center">
              <div className="text-2xl md:text-3xl font-bold text-foreground mb-1">
                {stat.value}
              </div>
              <div className="text-sm text-muted-foreground">
                {stat.label}
              </div>
            </div>
          ))}
        </div>
      </div>
      
      {/* Carousel Container */}
      <div 
        className="relative"
        onMouseEnter={() => setIsPaused(true)}
        onMouseLeave={() => setIsPaused(false)}
      >
        {/* Background Gradient */}
        <div className="absolute inset-0 bg-gradient-to-r from-primary/5 via-transparent to-primary/5 rounded-3xl" />
        
        {/* Main Carousel */}
        <div className="relative overflow-hidden rounded-3xl p-8">
          <div className="md:h-[280px] h-auto relative">
            <AnimatePresence mode="wait">
              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                {getVisibleTestimonials().map((testimonial: unknown, index) => {
                  const positionStyles = getPositionStyles(testimonial.position);
                  
                  return (
                    <motion.div
                      key={`${testimonial.id}-${testimonial.position}-${activeIndex}`}
                      initial={positionStyles.initial}
                      animate={positionStyles.animate}
                      exit={positionStyles.exit}
                      transition={{ 
                        duration: 0.5, 
                        ease: "easeInOut" 
                      }}
                      className={cn(
                        "relative bg-background border border-border rounded-2xl p-6 shadow-lg hover:shadow-xl transition-all duration-300",
                        testimonial.position === "current" && "ring-2 ring-primary/20 shadow-2xl md:z-10",
                        testimonial.position !== "current" && "opacity-60 md:scale-95"
                      )}
                    >
                      {/* Quote Icon */}
                      <div className="absolute top-4 right-4 text-4xl text-muted-foreground/10 font-serif">
                        &quot;
                      </div>
                      
                      {/* Rating */}
                      <div className="flex gap-1 mb-4">
                        {renderStars(testimonial.rating)}
                      </div>
                      
                      {/* Testimonial Text */}
                      <p className="text-muted-foreground mb-6 leading-relaxed line-clamp-4">
                        {testimonial.testimonial}
                      </p>
                      
                      {/* Author Info */}
                      <div className="flex items-center gap-4">
                        <Avatar className="h-12 w-12 ring-2 ring-primary/10">
                          <AvatarImage src={testimonial.image || ''} alt={testimonial.name || 'Пользователь'} />
                          <AvatarFallback className="bg-gradient-to-br from-primary/20 to-primary/10">
                            {getInitials(testimonial.name || '')}
                          </AvatarFallback>
                        </Avatar>
                        <div>
                          <h4 className="font-semibold text-foreground">
                            {testimonial.name || 'Аноним'}
                          </h4>
                          <p className="text-sm text-muted-foreground">
                            {testimonial.role || ''}
                            {testimonial.company && testimonial.role ? ` • ${testimonial.company}` : testimonial.company || ''}
                          </p>
                        </div>
                      </div>
                    </motion.div>
                  );
                })}
              </div>
            </AnimatePresence>
          </div>
        </div>
        
        {/* Navigation Controls */}
        <div className="flex justify-center items-center gap-4 mt-8 relative z-20">
          {/* Кнопка "Предыдущий" */}
          <button
            type="button"
            onClick={prevSlide}
            aria-label="Предыдущий отзыв"
            className="p-3 rounded-full bg-background border border-border shadow-lg hover:shadow-xl transition-all duration-200 hover:bg-primary/5 focus:outline-none focus:ring-2 focus:ring-primary focus:ring-offset-2"
          >
            <ChevronLeft className="h-5 w-5 text-foreground" />
          </button>
          
          {/* Dots Indicator */}
          <div className="flex gap-2">
            {testimonials.map((_, index) => (
              <button
                key={index}
                type="button"
                onClick={() => goToSlide(index)}
                aria-label={`Перейти к отзыву ${index + 1}`}
                aria-current={activeIndex === index ? "true" : "false"}
                className={cn(
                  "w-2.5 h-2.5 rounded-full transition-all duration-200 focus:outline-none focus:ring-2 focus:ring-primary focus:ring-offset-2",
                  index === activeIndex
                    ? "bg-primary shadow-lg scale-125" 
                    : "bg-muted-foreground/30 hover:bg-muted-foreground/50"
                )}
              />
            ))}
          </div>
          
          {/* Кнопка "Следующий" */}
          <button
            type="button"
            onClick={nextSlide}
            aria-label="Следующий отзыв"
            className="p-3 rounded-full bg-background border border-border shadow-lg hover:shadow-xl transition-all duration-200 hover:bg-primary/5 focus:outline-none focus:ring-2 focus:ring-primary focus:ring-offset-2"
          >
            <ChevronRight className="h-5 w-5 text-foreground" />
          </button>
        </div>
        
        {/* Progress Bar */}
        <div className="mt-6 max-w-md mx-auto relative z-10">
          <div className="h-1 bg-muted-foreground/20 rounded-full overflow-hidden" ref={progressBarRef}>
            {autoplay && !isPaused && (
              <motion.div
                className="h-full bg-gradient-to-r from-primary to-primary/80 rounded-full"
                initial={{ width: "0%" }}
                animate={{ width: "100%" }}
                transition={{ 
                  duration: autoplayInterval / 1000, 
                  ease: "linear",
                }}
                onAnimationComplete={nextSlide}
                key={`progress-${activeIndex}`}
              />
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default TestimonialsCarousel; 