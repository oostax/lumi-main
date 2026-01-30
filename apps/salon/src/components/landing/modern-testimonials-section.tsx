"use client";

import React, { useRef } from "react";
import { motion, useInView } from "framer-motion";
import { Star, Quote } from "lucide-react";
import { useSiteSettings } from "@/components/site-settings-provider";
import { getTenantConfig } from "@/lib/tenant-config";
import { getIndustryConfig } from "@/lib/industry-config";

interface Testimonial {
  name: string;
  role: string;
  content: string;
  rating: number;
  image?: string;
}

export function ModernTestimonialsSection() {
  const { settings } = useSiteSettings();
  const tenantConfig = getTenantConfig(settings);
  const industryConfig = getIndustryConfig(tenantConfig.industry);
  
  const ref = useRef<HTMLElement>(null);
  const isInView = useInView(ref, { once: true, margin: "-100px" });

  const testimonials: Testimonial[] = [
    {
      name: "Мария Петрова",
      role: "Постоянный клиент",
      content: "Превосходный сервис! Мастера настоящие профессионалы своего дела. Всегда ухожу довольной и с отличным настроением. Рекомендую всем!",
      rating: 5,
    },
    {
      name: "Александр Иванов",
      role: "Клиент",
      content: "Записался онлайн за пару кликов, все очень удобно. Качество услуг на высшем уровне, персонал приветливый. Обязательно вернусь снова!",
      rating: 5,
    },
    {
      name: "Елена Сидорова",
      role: "Постоянный клиент",
      content: "Хожу сюда уже больше года и очень довольна! Внимательное отношение к каждому клиенту, современное оборудование. Всем советую!",
      rating: 5,
    },
  ];

  const containerVariants = {
    hidden: { opacity: 0 },
    visible: {
      opacity: 1,
      transition: {
        staggerChildren: 0.2,
        delayChildren: 0.2,
      },
    },
  };

  const itemVariants = {
    hidden: { opacity: 0, y: 30 },
    visible: {
      opacity: 1,
      y: 0,
      transition: {
        duration: 0.6,
        ease: [0.25, 0.46, 0.45, 0.94],
      },
    },
  };

  return (
    <section
      ref={ref}
      className="py-20 md:py-28 relative overflow-hidden bg-gradient-to-b from-background via-muted/20 to-background"
      aria-labelledby="testimonials-title"
    >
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
              Отзывы {industryConfig.terminology.clients}
            </span>
          </motion.div>
          
          <h2
            id="testimonials-title"
            className="text-4xl md:text-5xl lg:text-6xl font-bold text-foreground"
          >
            Что говорят о нас
          </h2>
          
          <p className="text-lg md:text-xl text-muted-foreground max-w-2xl mx-auto">
            Истории успеха наших {industryConfig.terminology.clients}
          </p>
        </motion.div>

        {/* Testimonials grid */}
        <motion.div
          className="grid grid-cols-1 md:grid-cols-3 gap-6 md:gap-8"
          variants={containerVariants}
          initial="hidden"
          animate={isInView ? "visible" : "hidden"}
        >
          {testimonials.map((testimonial, index) => (
            <motion.div
              key={index}
              variants={itemVariants}
              whileHover={{ y: -8 }}
              transition={{ duration: 0.3 }}
            >
              <div className="group relative h-full">
                <div className="relative h-full bg-card border border-border/50 rounded-2xl p-8 overflow-hidden transition-all duration-300 group-hover:border-primary/50 group-hover:shadow-xl group-hover:shadow-primary/10">
                  {/* Quote icon */}
                  <div className="absolute top-6 right-6 text-primary/10 group-hover:text-primary/20 transition-colors duration-300">
                    <Quote className="w-16 h-16" />
                  </div>

                  {/* Content */}
                  <div className="relative z-10 space-y-6">
                    {/* Rating */}
                    <div className="flex gap-1">
                      {[...Array(testimonial.rating)].map((_, i) => (
                        <Star key={i} className="w-5 h-5 fill-yellow-400 text-yellow-400" />
                      ))}
                    </div>

                    {/* Testimonial text */}
                    <p className="text-muted-foreground leading-relaxed">
                      &quot;{testimonial.content}&quot;
                    </p>

                    {/* Author info */}
                    <div className="pt-4 border-t border-border/50">
                      <div className="flex items-center gap-4">
                        <div className="flex items-center justify-center w-12 h-12 rounded-full bg-primary/10 text-primary font-bold text-lg">
                          {testimonial.name.charAt(0)}
                        </div>
                        <div>
                          <div className="font-semibold text-foreground">
                            {testimonial.name}
                          </div>
                          <div className="text-sm text-muted-foreground">
                            {testimonial.role}
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </motion.div>
          ))}
        </motion.div>

        {/* Stats */}
        <motion.div
          className="mt-16 grid grid-cols-2 md:grid-cols-4 gap-8"
          initial={{ opacity: 0, y: 20 }}
          animate={isInView ? { opacity: 1, y: 0 } : { opacity: 0, y: 20 }}
          transition={{ duration: 0.6, delay: 0.8 }}
        >
          <div className="text-center">
            <div className="text-4xl font-bold text-primary mb-2">500+</div>
            <div className="text-sm text-muted-foreground">Довольных клиентов</div>
          </div>
          <div className="text-center">
            <div className="text-4xl font-bold text-primary mb-2">98%</div>
            <div className="text-sm text-muted-foreground">Уровень удовлетворенности</div>
          </div>
          <div className="text-center">
            <div className="text-4xl font-bold text-primary mb-2">24/7</div>
            <div className="text-sm text-muted-foreground">Поддержка</div>
          </div>
          <div className="text-center">
            <div className="text-4xl font-bold text-primary mb-2">99.9%</div>
            <div className="text-sm text-muted-foreground">Время работы</div>
          </div>
        </motion.div>
      </div>
    </section>
  );
}

