"use client";

import React, { useRef } from "react";
import { motion, useScroll, useTransform } from "framer-motion";
import { Button } from "@/components/ui/button";
import { LinkWithLoading } from "@/components/link-with-loading";
import { CalendarIcon, ArrowRightIcon, SparklesIcon } from "lucide-react";
import { useSiteSettings } from "@/components/site-settings-provider";
import { getTenantConfig } from "@/lib/tenant-config";
import { getIndustryConfig } from "@/lib/industry-config";
import { EditableContent } from "@/components/inline-editor";
import { ModernHeroCard } from "./modern-hero-card";

export function ModernHeroSection() {
  const { settings } = useSiteSettings();
  const tenantConfig = getTenantConfig(settings);
  const industryConfig = getIndustryConfig(tenantConfig.industry);

  const sectionRef = useRef<HTMLElement>(null);
  const { scrollYProgress } = useScroll({
    target: sectionRef,
    offset: ["start start", "end start"],
  });

  const opacity = useTransform(scrollYProgress, [0, 0.5], [1, 0]);
  const scale = useTransform(scrollYProgress, [0, 0.5], [1, 0.95]);

  const companyName = settings.projectName || "Наша Компания";
  const companyDescription = settings.description || settings.footerDescription || "";

  const titleByIndustry: Record<string, string> = {
    BEAUTY: settings.headerTitle || `${companyName} - Салон красоты`,
    MEDICINE: settings.headerTitle || `${companyName} - Медицинский центр`,
    FITNESS: settings.headerTitle || `${companyName} - Фитнес-клуб`,
    EDUCATION: settings.headerTitle || `${companyName} - Образовательный центр`,
    SERVICES: settings.headerTitle || `${companyName} - Сервисный центр`,
    GENERAL: settings.headerTitle || companyName,
  };

  const subtitleByIndustry: Record<string, string> = {
    BEAUTY: settings.subTitle || companyDescription || "Профессиональный уход и красота в лучших традициях",
    MEDICINE: settings.subTitle || companyDescription || "Современная медицина и забота о вашем здоровье",
    FITNESS: settings.subTitle || companyDescription || "Здоровый образ жизни и профессиональные тренировки",
    EDUCATION: settings.subTitle || companyDescription || "Качественное образование для вашего развития",
    SERVICES: settings.subTitle || companyDescription || "Профессиональные услуги высокого качества",
    GENERAL: settings.subTitle || companyDescription || "Качество и профессионализм в каждой детали",
  };

  const badgeByIndustry: Record<string, string> = {
    BEAUTY: settings.badgeText || "Премиум салон красоты",
    MEDICINE: settings.badgeText || "Современная клиника",
    FITNESS: settings.badgeText || "Профессиональный фитнес-клуб",
    EDUCATION: settings.badgeText || "Образовательный центр",
    SERVICES: settings.badgeText || "Сервисный центр",
    GENERAL: settings.badgeText || "Профессиональные услуги",
  };

  const title = titleByIndustry[tenantConfig.industry.toUpperCase()] || titleByIndustry.GENERAL;
  const subtitle = subtitleByIndustry[tenantConfig.industry.toUpperCase()] || subtitleByIndustry.GENERAL;
  const badgeText = badgeByIndustry[tenantConfig.industry.toUpperCase()] || badgeByIndustry.GENERAL;

  return (
    <motion.section
      ref={sectionRef}
      className="relative min-h-[calc(100vh-4rem)] flex items-center justify-center overflow-hidden bg-gradient-to-b from-background via-background to-muted/20"
      style={{ opacity, scale }}
    >
      {/* Фоновые декоративные элементы */}
      <div className="absolute inset-0 overflow-hidden pointer-events-none">
        <motion.div
          className="absolute top-1/4 -left-20 w-96 h-96 rounded-full bg-primary/10 blur-3xl"
          animate={{
            scale: [1, 1.1, 1],
            opacity: [0.3, 0.5, 0.3],
          }}
          transition={{
            duration: 8,
            repeat: Infinity,
            ease: "easeInOut",
          }}
        />
        <motion.div
          className="absolute bottom-1/4 -right-20 w-96 h-96 rounded-full bg-primary/10 blur-3xl"
          animate={{
            scale: [1, 1.2, 1],
            opacity: [0.2, 0.4, 0.2],
          }}
          transition={{
            duration: 10,
            repeat: Infinity,
            ease: "easeInOut",
            delay: 1,
          }}
        />
        
        {/* Grid pattern */}
        <div 
          className="absolute inset-0 bg-grid-pattern opacity-[0.02] dark:opacity-[0.05]"
          style={{
            backgroundImage: `linear-gradient(to right, currentColor 1px, transparent 1px), linear-gradient(to bottom, currentColor 1px, transparent 1px)`,
            backgroundSize: '40px 40px',
          }}
        />
      </div>

      <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-20">
        <div className="grid lg:grid-cols-2 gap-12 lg:gap-16 items-center">
          {/* Левая часть - текст */}
          <motion.div
            className="space-y-8 text-center lg:text-left"
            initial={{ opacity: 0, x: -50 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ duration: 0.8, ease: "easeOut" }}
          >
            {/* Badge */}
            <motion.div
              className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-primary/10 border border-primary/20"
              initial={{ opacity: 0, y: -20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.6, delay: 0.2 }}
            >
              <SparklesIcon className="w-4 h-4 text-primary" />
              <EditableContent component="hero" field="badge" fieldType="text">
                <span className="text-sm font-medium text-primary">
                  {badgeText}
                </span>
              </EditableContent>
            </motion.div>

            {/* Заголовок */}
            <motion.h1
              className="text-4xl sm:text-5xl lg:text-6xl xl:text-7xl font-bold tracking-tight"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.8, delay: 0.3 }}
            >
              <EditableContent component="hero" field="title" fieldType="text">
                <span className="bg-gradient-to-r from-foreground via-foreground/90 to-foreground/70 bg-clip-text text-transparent">
                  {title}
                </span>
              </EditableContent>
            </motion.h1>

            {/* Подзаголовок */}
            <motion.p
              className="text-lg sm:text-xl text-muted-foreground max-w-2xl mx-auto lg:mx-0"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.8, delay: 0.4 }}
            >
              <EditableContent component="hero" field="subtitle" fieldType="description">
                {subtitle}
              </EditableContent>
            </motion.p>

            {/* CTA кнопки */}
            <motion.div
              className="flex flex-col sm:flex-row gap-4 justify-center lg:justify-start"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.8, delay: 0.5 }}
            >
              <motion.div whileHover={{ scale: 1.05 }} whileTap={{ scale: 0.95 }}>
                <Button 
                  size="lg" 
                  className="group bg-gradient-to-r from-primary to-primary/80 hover:from-primary/90 hover:to-primary text-primary-foreground px-8 py-6 text-base rounded-xl shadow-lg shadow-primary/25 relative overflow-hidden"
                  asChild
                >
                  <LinkWithLoading href="/booking">
                    <motion.div
                      className="absolute inset-0 bg-white/20"
                      initial={{ x: "-100%" }}
                      whileHover={{ x: "100%" }}
                      transition={{ duration: 0.5 }}
                    />
                    <CalendarIcon className="mr-2 h-5 w-5 relative z-10" />
                    <span className="relative z-10">Записаться онлайн</span>
                    <ArrowRightIcon className="ml-2 h-4 w-4 transition-transform group-hover:translate-x-1 relative z-10" />
                  </LinkWithLoading>
                </Button>
              </motion.div>
              <motion.div whileHover={{ scale: 1.05 }} whileTap={{ scale: 0.95 }}>
                <Button 
                  size="lg" 
                  variant="outline"
                  className="group px-8 py-6 text-base rounded-xl border-2 border-border/50 hover:border-primary/50 hover:bg-primary/5 transition-all duration-300"
                  asChild
                >
                  <LinkWithLoading href="/services">
                    <SparklesIcon className="mr-2 h-5 w-5" />
                    Наши {industryConfig.terminology.services}
                    <ArrowRightIcon className="ml-2 h-4 w-4 transition-transform group-hover:translate-x-1" />
                  </LinkWithLoading>
                </Button>
              </motion.div>
            </motion.div>

            {/* Мини-статистика */}
            <motion.div
              className="flex flex-wrap gap-8 justify-center lg:justify-start pt-8"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.8, delay: 0.6 }}
            >
              <div className="text-center lg:text-left">
                <EditableContent component="hero" field="stat1Value" fieldType="text">
                  <div className="text-3xl font-bold text-foreground">
                    {settings.heroStat1Value || "5000+"}
                  </div>
                </EditableContent>
                <EditableContent component="hero" field="stat1Label" fieldType="text">
                  <div className="text-sm text-muted-foreground">
                    {settings.heroStat1Label || "Довольных клиентов"}
                  </div>
                </EditableContent>
              </div>
              <div className="text-center lg:text-left">
                <EditableContent component="hero" field="stat2Value" fieldType="text">
                  <div className="text-3xl font-bold text-foreground">
                    {settings.heroStat2Value || "10+"}
                  </div>
                </EditableContent>
                <EditableContent component="hero" field="stat2Label" fieldType="text">
                  <div className="text-sm text-muted-foreground">
                    {settings.heroStat2Label || "Лет опыта"}
                  </div>
                </EditableContent>
              </div>
              <div className="text-center lg:text-left">
                <EditableContent component="hero" field="stat3Value" fieldType="text">
                  <div className="text-3xl font-bold text-foreground">
                    {settings.heroStat3Value || "4.9/5"}
                  </div>
                </EditableContent>
                <EditableContent component="hero" field="stat3Label" fieldType="text">
                  <div className="text-sm text-muted-foreground">
                    {settings.heroStat3Label || "Средний рейтинг"}
                  </div>
                </EditableContent>
              </div>
            </motion.div>
          </motion.div>

          {/* Правая часть - визуальный элемент */}
          <div className="relative hidden lg:block">
            <ModernHeroCard />
          </div>
        </div>
      </div>

      {/* Scroll indicator */}
      <motion.div
        className="absolute bottom-8 left-1/2 transform -translate-x-1/2"
        initial={{ opacity: 0, y: -20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 1, duration: 0.8 }}
      >
        <motion.div
          className="w-6 h-10 rounded-full border-2 border-muted-foreground/30 flex justify-center p-1"
          animate={{ opacity: [1, 0.5, 1] }}
          transition={{ duration: 2, repeat: Infinity }}
        >
          <motion.div
            className="w-1.5 h-2 bg-primary rounded-full"
            animate={{ y: [0, 12, 0] }}
            transition={{ duration: 1.5, repeat: Infinity, ease: "easeInOut" }}
          />
        </motion.div>
      </motion.div>
    </motion.section>
  );
}

