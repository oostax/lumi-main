"use client";

// @ts-nocheck - отключаем проверку типов для этого файла
import React from "react";
import { Header } from "@/components/header";
import { Button } from "@/components/ui/button";
import Link from "next/link";
import { useTelegram } from "@/components/telegram-provider";
import { useEffect, useState, useRef, useCallback } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Card, CardContent, CardFooter, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { CalendarIcon, HeartIcon, CrownIcon, Scissors as ScissorsIcon, Paintbrush2, Star as StarIcon, CreditCardIcon, Search, Sparkles } from "lucide-react";
import Image from "next/image";
import AnimatedHeading, { CyclicAnimatedHeading } from "@/components/animated-text";
import { AnimatedBadge } from "@/components/ui/animated-badge";
import { useTelegramAutoAuth } from "@/components/telegram-auto-auth";
import { Spinner } from "@/components/ui/spinner";
import { useSession } from "next-auth/react";
import { LinkWithLoading } from "@/components/link-with-loading";
import { IconDisplay } from "@/components/admin/icon-selector";
import { useSiteSettings } from "@/components/site-settings-provider";
import { BentoGrid } from "@/components/ui/bento-grid";
import { SparklesCore } from "@/components/ui/sparkles";
import { BeautyCarousel } from "@/components/ui/beauty-carousel";
import { GlowCard } from "@/components/ui/glow-card";
import { Input } from "@/components/ui/input";
import { ServicesShowcase } from "@/components/services-showcase";
import { WhyChooseUs } from "@/components/why-choose-us";
import TestimonialsCarousel, { TestimonialData } from "@/components/ui/testimonials-carousel";
import { EditableContent } from "@/components/inline-editor";
import { useTheme } from "next-themes";
import { HowItWorks } from "@/components/how-it-works";
import { AuroraBackground } from "@/components/ui/aurora-background";
import { getTenantConfig } from "@/lib/tenant-config";
import { getIndustryConfig } from "@/lib/industry-config";

// Интерфейс для категорий услуг
interface ServiceCategory {
  id: string;
  name: string;
  description?: string;
  iconName?: string;
  _count__services: number;
}

interface Service {
  id: string;
  name: string;
  description?: string | null;
  duration: number;
  price: number;
  image?: string | null;
  categoryId?: string;
  category?: {
    id: string;
    name: string;
    iconName?: string | null;
  } | null;
}

interface Category {
  id: string;
  name: string;
  icon: React.ReactNode;
}

const categories: Category[] = [
  { id: 'all', name: 'Все услуги', icon: <Search className="w-4 h-4" /> },
  { id: 'hair', name: 'Волосы', icon: <ScissorsIcon className="w-4 h-4" /> },
  { id: 'nails', name: 'Маникюр', icon: <Paintbrush2 className="w-4 h-4" /> },
  { id: 'face', name: 'Лицо', icon: <HeartIcon className="w-4 h-4" /> },
  { id: 'premium', name: 'Премиум', icon: <CrownIcon className="w-4 h-4" /> },
];

function GenericLanding({
  industry,
  landingTemplate,
}: {
  industry: string;
  landingTemplate: string;
}) {
  const { settings } = useSiteSettings();

  const upperIndustry = industry.toUpperCase();
  const templateKey = landingTemplate || "default";

  // Специализированные шаблоны для медицины и фитнеса
  if (upperIndustry === "MEDICINE") {
    return (
      <MedicineLanding
        title={
          settings.headerTitle ||
          "Гибкая запись и CRM для клиник и медцентров"
        }
        subtitle={
          settings.subTitle ||
          "Запись пациентов, расписание врачей и контроль загрузки кабинетов в одном месте"
        }
        templateKey={templateKey}
      />
    );
  }

  if (upperIndustry === "FITNESS") {
    return (
      <FitnessLanding
        title={
          settings.headerTitle ||
          "Онлайн-запись и управление клубом для фитнеса и студий"
        }
        subtitle={
          settings.subTitle ||
          "Расписания тренировок, абонементы, тренеры и выручка — в одной системе"
        }
        templateKey={templateKey}
      />
    );
  }

  // Дефолтный универсальный шаблон для остальных отраслей
  const titleByIndustry: Record<string, string> = {
    BEAUTY: settings.headerTitle || "Онлайн-запись и CRM для бьюти-бизнеса",
    MEDICINE: "Гибкая запись и CRM для клиник и медцентров",
    FITNESS: "Расписания, абонементы и CRM для фитнеса и студий",
    EDUCATION: "Онлайн-запись и управление курсами для школ и студий",
    SERVICES: "CRM и онлайн-запись для сервисного бизнеса",
    GENERAL: "Универсальная платформа записи и CRM для услуг",
  };

  const subtitleByIndustry: Record<string, string> = {
    BEAUTY: settings.subTitle || "Управляйте салоном, мастерами и клиентами в одном месте",
    MEDICINE: "Удобная запись пациентов, расписание врачей и управление приёмами",
    FITNESS: "Онлайн-запись на тренировки, управление залами и тренерским составом",
    EDUCATION: "Расписания занятий, набор групп и управление студентами",
    SERVICES: "Запись на любые услуги, управление мастерами и выручкой",
    GENERAL: "Единая платформа для записи, клиентов и аналитики",
  };

  const title = titleByIndustry[upperIndustry] || titleByIndustry.GENERAL;
  const subtitle = subtitleByIndustry[upperIndustry] || subtitleByIndustry.GENERAL;

  return (
    <main className="flex-1 relative bg-background/80 scrollbar-hide">
      <section className="h-full w-full min-h-[calc(100vh-80px)] flex flex-col justify-center relative">
        <AuroraBackground
          className="absolute inset-0 h-full w-full"
          showRadialGradient={true}
          intensity="medium"
        >
          <div className="w-full max-w-6xl mx-auto px-4 md:px-8 relative z-10">
            <motion.div
              className="flex flex-col items-start space-y-8 text-left"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.6 }}
            >
              <div className="space-y-4 max-w-2xl">
                <AnimatedBadge
                  variant="outline"
                  animation="glow"
                  badgeClassName="px-4 py-2 text-sm border-primary/50 bg-primary/10 text-primary rounded-full shadow-sm backdrop-blur-sm"
                >
                  {settings.badgeText || "Платформа Lumi для услуг"}
                </AnimatedBadge>
                <h1 className="text-4xl md:text-5xl lg:text-6xl font-bold tracking-tight text-foreground">
                  {title}
                </h1>
                <p className="text-base md:text-lg text-muted-foreground max-w-xl">
                  {subtitle}
                </p>
              </div>

              <div className="flex flex-col sm:flex-row gap-4 mt-4">
                <Button size="lg" className="rounded-full px-8 py-6" asChild>
                  <LinkWithLoading href="/booking">
                    <CalendarIcon className="mr-2 h-5 w-5" /> Онлайн-запись
                  </LinkWithLoading>
                </Button>
                <Button
                  size="lg"
                  variant="outline"
                  className="rounded-full px-8 py-6 border-primary/20"
                  asChild
                >
                  <LinkWithLoading href="/dashboard">
                    <CreditCardIcon className="mr-2 h-5 w-5" /> Открыть панель управления
                  </LinkWithLoading>
                </Button>
              </div>
            </motion.div>
          </div>
        </AuroraBackground>
      </section>

      {/* Общие блоки, которые подходят разным отраслям */}
      <section className="relative w-full py-16 overflow-hidden">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 relative z-10 space-y-10">
          <ServicesShowcase />
          <WhyChooseUs />
          <HowItWorks />
        </div>
      </section>
    </main>
  );
}

// Шаблон для клиник / медицины: титульная страница самой клиники
// НЕ про CRM и платформу, а про конкретную медицинскую организацию
function MedicineLanding({
  title,
  subtitle,
  templateKey,
}: {
  title: string;
  subtitle: string;
  templateKey: string;
}) {
  const medicineConfig = getIndustryConfig("MEDICINE");
  const terminology = medicineConfig.terminology;
  const { settings } = useSiteSettings();
  const clinicName = settings.projectName || title || "Ваша клиника";
  
  return (
    <main className="flex-1 relative bg-slate-950 text-slate-50">
      <section className="relative overflow-hidden py-20 md:py-28">
        <SparklesCore
          className="absolute inset-0 z-0"
          id="medicine-sparkles"
          background="transparent"
          particleColor="rgba(56, 189, 248, 0.5)" // cyan-400
          particleDensity={80}
          speed={0.5}
          minSize={0.5}
          maxSize={1.5}
        />
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_top,rgba(56,189,248,0.15),transparent_60%)]"></div>

        <div className="relative z-10 max-w-6xl mx-auto px-4 md:px-8 grid md:grid-cols-[3fr,2fr] gap-12 items-center">
          <div className="space-y-8">
            <span className="inline-flex items-center rounded-full border border-cyan-500/40 bg-cyan-500/10 px-4 py-1 text-xs font-medium uppercase tracking-wide text-cyan-200">
              <EditableContent component="site-settings" field="medicineBadgeText" fieldType="text">
                {settings.medicineBadgeText || settings.badgeText || `${clinicName}: современная клиника`}
              </EditableContent>
            </span>
            <h1 className="text-4xl md:text-5xl lg:text-6xl font-semibold tracking-tight text-slate-50">
              <EditableContent component="site-settings" field="medicineHeaderTitle" fieldType="text">
                {settings.medicineHeaderTitle || title || clinicName}
              </EditableContent>
            </h1>
            <p className="text-base md:text-lg text-slate-300 max-w-xl">
              <EditableContent component="site-settings" field="medicineSubTitle" fieldType="description">
                {settings.medicineSubTitle ||
                  subtitle ||
                  `Приём ${terminology.specialists}, диагностика и забота о ${terminology.clients} в одном месте.`}
              </EditableContent>
            </p>

            <div className="grid sm:grid-cols-3 gap-4">
              <GlowCard className="bg-slate-900/60 border-cyan-500/30">
                <p className="text-xs text-slate-400">
                  <EditableContent component="site-settings" field="medicineMetric1Label" fieldType="text">
                    Команда врачей
                  </EditableContent>
                </p>
                <p className="mt-2 text-2xl font-semibold text-cyan-300">
                  <EditableContent component="site-settings" field="medicineMetric1Value" fieldType="text">
                    20+
                  </EditableContent>
                </p>
                <p className="mt-1 text-xs text-slate-500">
                  <EditableContent component="site-settings" field="medicineMetric1Description" fieldType="description">
                    опытных {terminology.specialists} основных направлений
                  </EditableContent>
                </p>
              </GlowCard>
              <GlowCard className="bg-slate-900/60 border-emerald-500/30">
                <p className="text-xs text-slate-400">
                  <EditableContent component="site-settings" field="medicineMetric2Label" fieldType="text">
                    Направления и услуги
                  </EditableContent>
                </p>
                <p className="mt-2 text-2xl font-semibold text-emerald-300">
                  <EditableContent component="site-settings" field="medicineMetric2Value" fieldType="text">
                    50+
                  </EditableContent>
                </p>
                <p className="mt-1 text-xs text-slate-500">
                  <EditableContent component="site-settings" field="medicineMetric2Description" fieldType="description">
                    диагностика, терапия, косметология и профилактика
                  </EditableContent>
                </p>
              </GlowCard>
              <GlowCard className="bg-slate-900/60 border-indigo-500/30">
                <p className="text-xs text-slate-400">
                  <EditableContent component="site-settings" field="medicineMetric3Label" fieldType="text">
                    Забота о пациентах
                  </EditableContent>
                </p>
                <p className="mt-2 text-2xl font-semibold text-indigo-300">
                  <EditableContent component="site-settings" field="medicineMetric3Value" fieldType="text">
                    24/7
                  </EditableContent>
                </p>
                <p className="mt-1 text-xs text-slate-500">
                  <EditableContent component="site-settings" field="medicineMetric3Description" fieldType="description">
                    онлайн-запись, напоминания и индивидуальное сопровождение
                  </EditableContent>
                </p>
              </GlowCard>
            </div>

            <div className="flex flex-col sm:flex-row gap-4 pt-2">
              <Button
                size="lg"
                className="rounded-full px-8 py-6 bg-cyan-500 hover:bg-cyan-400 text-slate-900 font-semibold"
                asChild
              >
                <LinkWithLoading href="/booking">
                  <CalendarIcon className="mr-2 h-5 w-5" /> Записать {terminology.client}а
                </LinkWithLoading>
              </Button>
              <Button
                size="lg"
                variant="outline"
                className="rounded-full px-8 py-6 border-cyan-500/40 text-cyan-200 hover:bg-cyan-500/10"
                asChild
              >
                <LinkWithLoading href="/dashboard">
                  <CreditCardIcon className="mr-2 h-5 w-5" /> Смотреть расписание {terminology.specialists}
                </LinkWithLoading>
              </Button>
            </div>
          </div>

          <div className="space-y-4">
            <BentoGrid className="grid-cols-1 md:grid-cols-2 gap-4">
              <GlowCard className="col-span-1 bg-slate-900/70 border-slate-800">
                <p className="text-xs text-slate-400 mb-2">
                  <EditableContent component="site-settings" field="medicineInfo1Title" fieldType="text">
                    Маршрут {terminology.client}а
                  </EditableContent>
                </p>
                <p className="text-sm text-slate-300">
                  <EditableContent component="site-settings" field="medicineInfo1Description" fieldType="description">
                    От первого звонка до повторного приёма: напоминания, результаты анализов и рекомендации
                    хранятся в единой карте {terminology.client}а.
                  </EditableContent>
                </p>
              </GlowCard>
              <GlowCard className="col-span-1 bg-slate-900/70 border-slate-800">
                <p className="text-xs text-slate-400 mb-2">
                  <EditableContent component="site-settings" field="medicineInfo2Title" fieldType="text">
                    {terminology.locations.charAt(0).toUpperCase() + terminology.locations.slice(1)} и направления
                  </EditableContent>
                </p>
                <p className="text-sm text-slate-300">
                  <EditableContent component="site-settings" field="medicineInfo2Description" fieldType="description">
                    Стационар, дневной стационар, амбулаторный приём и онлайн-консультации — всё, что нужно
                    вашей клинике.
                  </EditableContent>
                </p>
              </GlowCard>
              <GlowCard className="col-span-2 bg-slate-900/80 border-slate-800">
                <p className="text-xs text-slate-400 mb-2">
                  <EditableContent component="site-settings" field="medicineInfo3Title" fieldType="text">
                    О клинике {clinicName}
                  </EditableContent>
                </p>
                <p className="text-sm text-slate-300">
                  <EditableContent component="site-settings" field="medicineInfo3Description" fieldType="description">
                    Уютные кабинеты, современное оборудование и внимательное отношение к каждому {terminology.client}у.
                    Мы соблюдаем все стандарты безопасности и конфиденциальности медицинских данных.
                  </EditableContent>
                </p>
              </GlowCard>
            </BentoGrid>
          </div>
        </div>
      </section>
    </main>
  );
}

// Шаблон для фитнеса / студий: динамичный, с яркими градиентами и акцентом на результат
function FitnessLanding({
  title,
  subtitle,
  templateKey,
}: {
  title: string;
  subtitle: string;
  templateKey: string;
}) {
  return (
    <main className="flex-1 relative bg-gradient-to-b from-zinc-950 via-zinc-900 to-black text-zinc-50">
      <section className="relative py-20 md:py-28 overflow-hidden">
        <SparklesCore
          className="absolute inset-0 z-0"
          id="fitness-sparkles"
          background="transparent"
          particleColor="rgba(244, 63, 94, 0.6)" // rose-500
          particleDensity={90}
          speed={0.7}
          minSize={0.6}
          maxSize={1.8}
        />
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_top_left,rgba(244,63,94,0.25),transparent_55%),radial-gradient(circle_at_bottom_right,rgba(56,189,248,0.25),transparent_55%)]" />

        <div className="relative z-10 max-w-6xl mx-auto px-4 md:px-8 grid lg:grid-cols-[3fr,2fr] gap-10 items-center">
          <div className="space-y-8">
            <AnimatedBadge
              variant="outline"
              animation="glow"
              badgeClassName="px-4 py-2 text-xs border-rose-400/60 bg-rose-500/10 text-rose-100 rounded-full shadow-sm backdrop-blur-sm"
            >
              Платформа для фитнес‑клубов и студий
            </AnimatedBadge>

            <h1 className="text-4xl md:text-5xl lg:text-6xl font-extrabold tracking-tight">
              {title}
            </h1>
            <p className="text-base md:text-lg text-zinc-300 max-w-xl">
              {subtitle}
            </p>

            <div className="grid sm:grid-cols-3 gap-4">
              <GlowCard className="bg-black/40 border-emerald-400/30">
                <p className="text-xs text-zinc-400">Заполненность залов</p>
                <p className="mt-2 text-2xl font-semibold text-emerald-300">+27%</p>
                <p className="mt-1 text-xs text-zinc-500">за счёт онлайн‑расписаний и блиц‑рассылок</p>
              </GlowCard>
              <GlowCard className="bg-black/40 border-amber-400/30">
                <p className="text-xs text-zinc-400">Удержание клиентов</p>
                <p className="mt-2 text-2xl font-semibold text-amber-300">+19%</p>
                <p className="mt-1 text-xs text-zinc-500">автопродление абонементов и напоминания</p>
              </GlowCard>
              <GlowCard className="bg-black/40 border-sky-400/30">
                <p className="text-xs text-zinc-400">Контроль тренеров</p>
                <p className="mt-2 text-2xl font-semibold text-sky-300">в реальном времени</p>
                <p className="mt-1 text-xs text-zinc-500">занятость, KPI и выручка по тренеру</p>
              </GlowCard>
            </div>

            <div className="flex flex-col sm:flex-row gap-4 pt-2">
              <Button
                size="lg"
                className="rounded-full px-8 py-6 bg-rose-500 hover:bg-rose-400 text-zinc-50 font-semibold"
                asChild
              >
                <LinkWithLoading href="/booking">
                  <CalendarIcon className="mr-2 h-5 w-5" /> Записать клиента на тренировку
                </LinkWithLoading>
              </Button>
              <Button
                size="lg"
                variant="outline"
                className="rounded-full px-8 py-6 border-zinc-700 text-zinc-100 hover:bg-zinc-900/60"
                asChild
              >
                <LinkWithLoading href="/dashboard">
                  <CreditCardIcon className="mr-2 h-5 w-5" /> Смотреть загрузку залов
                </LinkWithLoading>
              </Button>
            </div>
          </div>

          <div className="space-y-4">
            <BentoGrid className="grid-cols-1 md:grid-cols-2 gap-4">
              <GlowCard className="col-span-1 bg-black/50 border-zinc-800">
                <p className="text-xs text-zinc-400 mb-2">Форматы</p>
                <p className="text-sm text-zinc-200">
                  Персональные тренировки, группы, онлайн‑занятия — одна CRM под разные модели клуба.
                </p>
              </GlowCard>
              <GlowCard className="col-span-1 bg-black/50 border-zinc-800">
                <p className="text-xs text-zinc-400 mb-2">Динамика</p>
                <p className="text-sm text-zinc-200">
                  Графики посещаемости, выручки и загруженности по дням недели и типам тренировок.
                </p>
              </GlowCard>
              <GlowCard className="col-span-2 bg-black/60 border-zinc-800">
                <p className="text-xs text-zinc-400 mb-2">Мотивация команды</p>
                <p className="text-sm text-zinc-200">
                  KPI тренеров, бонусные схемы и прозрачная статистика по каждому.
                </p>
              </GlowCard>
            </BentoGrid>
          </div>
        </div>
      </section>
    </main>
  );
}

function HomePage() {
  const { data: session, status } = useSession();
  const { settings } = useSiteSettings();
  const tenantConfig = getTenantConfig(settings);
  const industry = tenantConfig.industry;
  const landingTemplate = (settings.landingTemplate as string) || "default";
  const { theme } = useTheme();
  const isDarkTheme = theme === "dark";

  // Используем состояние вместо прямого доступа к хуку
  const [isTelegramApp, setIsTelegramApp] = useState(false);
  const [isMounted, setIsMounted] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const { isAutoAuthInProgress } = useTelegramAutoAuth();

  // Состояние для категорий услуг
  const [serviceCategories, setServiceCategories] = useState<ServiceCategory[]>([]);
  const [services, setServices] = useState<Service[]>([]);

  // Состояние для отзывов
  const [reviews, setReviews] = useState<unknown[]>([]);
  const [reviewStats, setReviewStats] = useState({ totalReviews: 0, averageRating: 5.0 });
  const [reviewsLoading, setReviewsLoading] = useState(true);

  // Easter egg state
  const [showEasterEgg, setShowEasterEgg] = useState(false);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [position, setPosition] = useState({ x: 50, y: 50 });
  const animationRef = useRef<number | null>(null);
  const directionRef = useRef({ x: 3, y: 2 });

  // Определяем, находимся ли мы в состоянии загрузки аутентификации
  // Исправлено: session === null означает, что пользователь не авторизован, а не то, что идет загрузка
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

  // Загружаем настройки главной страницы из API
  useEffect(() => {
    try {
      // Определяем, находимся ли мы в Telegram WebApp
      if (typeof window !== 'undefined' && window.Telegram && window.Telegram.WebApp) {
        setIsTelegramApp(true);
      }

      setIsMounted(true);
    } catch (error) {
      console.error("Error checking Telegram WebApp:", error);
    }
  }, []);

  // Загружаем категории услуг
  const loadServiceCategories = async () => {
    try {
      console.log("Загрузка категорий услуг...");
      const response = await fetch('/api/service-categories');

      if (response.ok) {
        const data = await response.json();
        console.log("Полученные данные категорий:", data);

        // Check if data is directly an array or has a categories property
        if (Array.isArray(data)) {
          console.log("Данные в формате массива, категорий:", data.length);
          setServiceCategories(data);
        } else if (data && Array.isArray(data.categories)) {
          console.log("Данные в формате объекта с categories, категорий:", data.categories.length);
          setServiceCategories(data.categories);
        } else if (data && Array.isArray(data.data)) {
          // Some APIs nest data in a data property
          console.log("Данные в формате объекта с data, категорий:", data.data.length);
          setServiceCategories(data.data);
        } else {
          console.warn("Unexpected service categories format", data);
          setServiceCategories([]);
        }
      } else {
        console.error("Failed to load service categories:", response.statusText);
        setServiceCategories([]);
      }
    } catch (error) {
      console.error("Error loading service categories:", error);
      setServiceCategories([]);
    }
  };

  // Загружаем услуги
  const loadServices = async () => {
    try {
      console.log("Загрузка услуг...");
      const response = await fetch('/api/services/public', {
        cache: 'no-cache' // Отключаем кэширование для принудительной загрузки
      });

      console.log("Статус ответа API услуг:", response.status, response.statusText);

      if (response.ok) {
        const data = await response.json();
        console.log("Получены данные услуг, структура:",
          Array.isArray(data) ? "массив" :
            (data && Array.isArray(data.services)) ? "объект с services" :
              (data && Array.isArray(data.data)) ? "объект с data" : "неизвестная структура");

        console.log("Полученные данные услуг (первые 2 элемента):",
          Array.isArray(data) ? data.slice(0, 2) :
            (data && Array.isArray(data.services)) ? data.services.slice(0, 2) :
              (data && Array.isArray(data.data)) ? data.data.slice(0, 2) : data);

        if (Array.isArray(data)) {
          console.log("Услуги в формате массива, количество:", data.length);
          setServices(data);
        } else if (data && Array.isArray(data.services)) {
          console.log("Услуги в формате объекта с services, количество:", data.services.length);
          setServices(data.services);
        } else if (data && Array.isArray(data.data)) {
          console.log("Услуги в формате объекта с data, количество:", data.data.length);
          setServices(data.data);
        } else {
          console.warn("Unexpected services format", data);
          setServices([]);
        }
      } else {
        console.error("Failed to load services:", response.statusText);
        setServices([]);
      }
    } catch (error) {
      console.error("Error loading services:", error);
      setServices([]);
    }
  };

  // Загружаем отзывы
  const loadReviews = async () => {
    try {
      setReviewsLoading(true);
      const response = await fetch('/api/reviews');
      if (response.ok) {
        const data = await response.json();
        setReviews(data.reviews || []);
        setReviewStats({
          totalReviews: data.stats?.totalReviews || 0,
          averageRating: data.stats?.averageRating || 5.0
        });
      }
    } catch (error) {
      console.error("Error loading reviews:", error);
      setReviews([]);
    } finally {
      setReviewsLoading(false);
    }
  };

  // Загружаем все данные
  const loadAllData = async () => {
    setIsLoading(true);

    try {
      console.log("Начинаем загрузку всех данных...");
      await Promise.all([
        loadServiceCategories(),
        loadServices(),
        loadReviews()
      ]);

      console.log("Результаты загрузки данных:");
      console.log("- Категорий загружено:", serviceCategories.length);
      console.log("- Услуг загружено:", services.length);

      // Проверяем, содержат ли услуги необходимые поля
      if (services.length > 0) {
        const firstService = services[0];
        console.log("Структура первой услуги:", {
          id: firstService.id,
          name: firstService.name,
          categoryId: firstService.categoryId,
          hasCategory: !!firstService.category,
          categoryIdFromObject: firstService.category?.id
        });
      }

      // Проверяем, содержат ли категории услуг необходимые поля
      if (serviceCategories.length > 0) {
        const firstCategory = serviceCategories[0];
        console.log("Структура первой категории:", {
          id: firstCategory.id,
          name: firstCategory.name,
          count: firstCategory._count__services
        });
      }
    } catch (error) {
      console.error("Error loading data:", error);
    } finally {
      setIsLoading(false);
    }
  };

  // Загружаем все данные при монтировании компонента
  useEffect(() => {
    if (isMounted) {
      loadAllData();
    }
  }, [isMounted]);

  // Получаем иконку для категории
  const getCategoryIcon = (category: ServiceCategory) => {
    if (category.iconName) {
      return <IconDisplay name={category.iconName} className="h-6 w-6 text-primary" />;
    }

    // Fallback icons based on category name
    if (!category.name) {
      return <CalendarIcon className="h-6 w-6 text-primary" />;
    }

    const lowerName = category.name.toLowerCase();
    if (lowerName.includes('стрижк') || lowerName.includes('волос')) {
      return <ScissorsIcon className="h-6 w-6 text-primary" />;
    } else if (lowerName.includes('маникюр') || lowerName.includes('ногт')) {
      return <Paintbrush2 className="h-6 w-6 text-primary" />;
    } else {
      return <CalendarIcon className="h-6 w-6 text-primary" />;
    }
  };

  // Получаем услуги для категории
  const getServicesForCategory = (categoryId: string) => {
    if (!services || services.length === 0) return [];

    console.log(`Поиск услуг для категории ID: ${categoryId}, всего услуг: ${services.length}`);

    const result = services.filter(service => {
      // Проверяем все возможные варианты связи услуги с категорией
      const matchesCategoryId = service.categoryId === categoryId;
      const matchesCategoryObject = service.category && service.category.id === categoryId;

      // Логируем для отладки, если есть совпадение
      if (matchesCategoryId || matchesCategoryObject) {
        console.log(`Найдена услуга для категории ${categoryId}:`,
          { name: service.name, id: service.id, categoryId: service.categoryId, category: service.category });
      }

      return matchesCategoryId || matchesCategoryObject;
    });

    console.log(`Всего найдено услуг для категории ${categoryId}: ${result.length}`);
    return result;
  };

  // Обновляем функцию isCategoryPopular
  const isCategoryPopular = (categoryId: string) => {
    if (!services || services.length === 0) return false;
    const categoryServices = getServicesForCategory(categoryId);
    return categoryServices.length > 2;
  };

  // Функция для правильного склонения слов
  function wordEnding(number: number, words: [string, string, string]): string {
    const cases = [2, 0, 1, 1, 1, 2];
    return words[(number % 100 > 4 && number % 100 < 20) ? 2 : cases[Math.min(number % 10, 5)]];
  }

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

  // Состояния для фильтрации услуг
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('all');
  const [filteredServices, setFilteredServices] = useState(services);

  useEffect(() => {
    let filtered = services;

    if (selectedCategory !== 'all') {
      filtered = filtered.filter(service =>
        service.categoryId === selectedCategory ||
        (service.category && service.category.id === selectedCategory)
      );
    }

    if (searchTerm) {
      filtered = filtered.filter(service =>
        service.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
        (service.description && service.description.toLowerCase().includes(searchTerm.toLowerCase()))
      );
    }

    setFilteredServices(filtered);
  }, [searchTerm, selectedCategory]);

  const clearFilters = () => {
    setSearchTerm('');
    setSelectedCategory('all');
  };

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

  // Определяем анимационные вариации
  const containerVariants = {
    hidden: { opacity: 0 },
    visible: {
      opacity: 1,
      transition: {
        staggerChildren: 0.2,
        delayChildren: 0.3
      }
    }
  };

  const itemVariants = {
    hidden: { opacity: 0, y: 20 },
    visible: {
      opacity: 1,
      y: 0,
      transition: {
        type: "spring",
        stiffness: 100,
        damping: 10
      }
    }
  };

  const fadeInUp = {
    hidden: { opacity: 0, y: 20 },
    visible: {
      opacity: 1,
      y: 0,
      transition: {
        duration: 0.5
      }
    }
  };

  if (!isMounted) {
    return null; // Или можете показать скелетон загрузки
  }

  // Для индустрии красоты используем текущий "beauty"-лендинг,
  // для остальных категорий — универсальный шаблон GenericLanding
  if (industry !== "BEAUTY") {
    return (
      <div className="flex flex-col min-h-screen bg-background">
        <Header />
        <GenericLanding industry={industry} landingTemplate={landingTemplate} />
      </div>
    );
  }

  return (
    <div className="flex flex-col min-h-screen bg-background">
      <Header />

      <main className="flex-1 relative bg-background/80 scrollbar-hide">
        {/* Hero Section с Aurora Background */}
        <section className="h-full w-full min-h-[calc(100vh-80px)] flex flex-col justify-center relative">
          <AuroraBackground
            className="absolute inset-0 h-full w-full"
            showRadialGradient={true}
            intensity="medium"
          >
            <div className="w-full max-w-7xl mx-auto px-4 md:px-8 relative z-10">
              <motion.div
                className="flex flex-col items-center space-y-8 text-center"
                variants={containerVariants}
                initial="hidden"
                animate="visible"
              >
                <motion.div
                  className="space-y-4"
                  variants={itemVariants}
                >
                  <AnimatedBadge
                    variant="outline"
                    animation="glow"
                    badgeClassName="px-4 py-2 text-sm border-primary/50 bg-primary/10 text-primary rounded-full shadow-sm backdrop-blur-sm"
                  >
                    <EditableContent component="site-settings" field="badgeText" fieldType="text">
                      {settings.badgeText || "Премиум салон красоты"}
                    </EditableContent>
                  </AnimatedBadge>
                  <div className="text-5xl font-bold tracking-tighter sm:text-6xl md:text-7xl lg:text-8xl text-foreground">
                    <EditableContent component="site-settings" field="headerTitle" fieldType="text">
                      <CyclicAnimatedHeading
                        text={settings.headerTitle || "Такая красота только в Lumi"}
                        className=""
                      />
                    </EditableContent>
                  </div>
                  <p className="mx-auto max-w-[700px] text-muted-foreground md:text-xl lg:text-2xl mt-4 font-light">
                    <EditableContent component="site-settings" field="subTitle" fieldType="description">
                      {settings.subTitle || "Откройте для себя мир профессиональной красоты и ухода"}
                    </EditableContent>
                  </p>
                </motion.div>

                <motion.div
                  className="flex flex-col sm:flex-row gap-5 sm:space-x-5 mt-6"
                  variants={itemVariants}
                >
                  <Button size="lg" className="rounded-full px-8 py-6 bg-primary hover:bg-primary/90 text-lg shadow-lg shadow-primary/25 transition-all duration-300" asChild>
                    <LinkWithLoading href="/booking">
                      <CalendarIcon className="mr-2 h-5 w-5" /> Записаться онлайн
                    </LinkWithLoading>
                  </Button>
                  <Button size="lg" variant="outline" className="rounded-full px-8 py-6 border-primary/20 dark:border-white/20 text-foreground dark:text-white hover:bg-primary/10 dark:hover:bg-white/10 text-lg backdrop-blur-sm" asChild>
                    <LinkWithLoading href="/salons">
                      Наши салоны
                    </LinkWithLoading>
                  </Button>
                </motion.div>

                {/* Добавляем индикатор скролла */}
                <motion.div
                  className="absolute top-96 sm:top-108 left-1/2 transform -translate-x-1/2 flex flex-col items-center z-10"
                  initial={{ opacity: 0, y: -20 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: 1, duration: 0.8 }}
                >
                  <span className="text-sm text-muted-foreground mb-2">Прокрутите вниз</span>
                  <motion.div
                    className="w-5 h-8 sm:w-6 sm:h-10 rounded-full border-2 border-muted-foreground/30 flex justify-center p-1"
                    initial={{ opacity: 0.5 }}
                    animate={{ opacity: 1 }}
                  >
                    <motion.div
                      className="w-1 sm:w-1.5 h-1.5 sm:h-2 bg-primary rounded-full"
                      animate={{ y: [0, 10, 0] }}
                      transition={{ repeat: Infinity, duration: 1.5, ease: "easeInOut" }}
                    />
                  </motion.div>
                </motion.div>
              </motion.div>
            </div>
          </AuroraBackground>
        </section>

        {/* Services Section - обновленная секция услуг */}
        <section className="relative w-full py-16 overflow-hidden">
          <SparklesCore
            className="absolute inset-0 z-0"
            id="services-sparkles"
            background="transparent"
            particleColor="rgba(139, 92, 246, 0.4)"
            particleDensity={60}
            speed={0.6}
            minSize={0.6}
            maxSize={1.8}
          />
          <div className="max-w-7xl mx-auto px-4 sm:px-6 relative z-10">
            <ServicesShowcase />
            <WhyChooseUs />
          </div>

          {/* Плавный переход к следующему блоку */}
          <div className="absolute bottom-0 left-0 right-0 h-8 bg-gradient-to-b from-transparent to-background dark:to-background"></div>
        </section>

        {/* Features Carousel - добавляем новую карусель */}
        <section className="relative py-20 overflow-hidden bg-gradient-to-br from-background to-muted/20">
          <SparklesCore
            className="absolute inset-0 z-0"
            id="features-sparkles"
            background="transparent"
            particleColor="rgba(139, 92, 246, 0.4)"
            particleDensity={60}
            speed={0.6}
            minSize={0.6}
            maxSize={1.8}
          />
          <div className="absolute inset-0 bg-[radial-gradient(circle_at_bottom_right,rgba(0,0,0,0.03),transparent_70%)]"></div>
          <div className="relative z-10">
            <BeautyCarousel />
          </div>

          {/* Добавляем плавный переход к следующему блоку */}
          <div className="absolute bottom-0 left-0 right-0 h-8 bg-gradient-to-b from-transparent to-background dark:to-background"></div>
        </section>

        {/* Testimonials Section */}
        <section className="w-full py-8 md:py-12 relative overflow-hidden">
          <SparklesCore
            className="absolute inset-0 z-0"
            id="testimonials-sparkles"
            background="transparent"
            particleColor="rgba(139, 92, 246, 0.4)"
            particleDensity={40}
            speed={0.6}
            minSize={0.6}
            maxSize={1.8}
          />
          <div className="absolute inset-0 overflow-hidden z-0">
            <div className="absolute top-1/3 left-1/3 w-96 h-96 rounded-full bg-primary/5 blur-3xl"></div>
            <div className="absolute bottom-1/3 right-1/3 w-96 h-96 rounded-full bg-secondary/5 blur-3xl"></div>
          </div>

          <div className="container px-4 md:px-6 relative z-10">
            <TestimonialsCarousel
              testimonials={reviews && reviews.length > 0 ? reviews.map((review: any) => ({
                id: review?.id || Math.random().toString(),
                name: review?.authorName || 'Аноним',
                role: review?.employee?.role || '',
                company: review?.employee?.company || '',
                testimonial: review?.content || 'Отличный сервис!',
                rating: review?.rating || 5,
                image: review?.authorImage || null,
                createdAt: review?.createdAt
              })) : undefined}
              stats={{
                totalClients: reviewStats?.totalReviews ? `${reviewStats.totalReviews}+` : '500+',
                satisfactionRate: reviewStats?.averageRating ? `${Math.floor((reviewStats.averageRating / 5) * 100)}%` : '98%',
                support: "24/7",
                uptime: "99.9%"
              }}
            />
          </div>

          {/* Плавный переход к следующему блоку */}
          <div className="absolute bottom-0 left-0 right-0 h-8 bg-gradient-to-b from-transparent to-background dark:to-background"></div>
        </section>

        {/* CTA Section */}
        <section className="w-full py-20 md:py-28 relative overflow-hidden">
          <div className="absolute inset-0 bg-gradient-to-r from-primary/20 via-background to-secondary/20"></div>
          <div className="absolute inset-0 overflow-hidden">
            <div className="absolute top-1/4 left-1/4 w-96 h-96 rounded-full bg-primary/10 blur-3xl"></div>
            <div className="absolute bottom-1/4 right-1/4 w-96 h-96 rounded-full bg-secondary/10 blur-3xl"></div>
          </div>

          <div className="container px-4 md:px-6 relative z-10">
            <motion.div
              className="flex flex-col md:flex-row md:items-center md:justify-between gap-8 p-10 md:p-16 rounded-3xl bg-gradient-to-br from-white/80 to-white/30 dark:from-background/80 dark:to-background/30 backdrop-blur-xl border border-white/20 dark:border-white/10 shadow-2xl"
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ duration: 0.5 }}
            >
              <div className="space-y-4 md:w-2/3">
                <h2 className="text-3xl md:text-4xl font-bold text-foreground">Готовы преобразиться?</h2>
                <p className="text-muted-foreground text-lg">
                  Запишитесь на консультацию или процедуру прямо сейчас
                </p>
              </div>
              <div className="md:w-1/3 flex justify-start md:justify-end">
                <Button size="lg" className="w-full md:w-auto px-8 py-6 text-lg rounded-full bg-gradient-to-r from-primary to-primary/80 hover:from-primary/90 hover:to-primary transition-all duration-300 shadow-lg shadow-primary/25" asChild>
                  <LinkWithLoading href="/booking">
                    <CalendarIcon className="mr-2 h-5 w-5" /> Записаться
                  </LinkWithLoading>
                </Button>
              </div>
            </motion.div>
          </div>
        </section>
      </main>

      <footer className="w-full py-12 md:py-20 border-t border-primary/10 relative overflow-hidden">
        <div className="absolute inset-0 bg-gradient-to-b from-transparent to-primary/5"></div>
        <div className="absolute inset-0 overflow-hidden">
          <div className="absolute top-1/3 left-1/4 w-96 h-96 rounded-full bg-primary/5 blur-3xl"></div>
          <div className="absolute bottom-1/3 right-1/4 w-96 h-96 rounded-full bg-secondary/5 blur-3xl"></div>
        </div>

        <div className="container px-4 md:px-6 relative z-10">
          <div className="grid grid-cols-1 md:grid-cols-3 lg:grid-cols-4 gap-10">
            <div className="space-y-4">
              <h3 className="text-xl font-medium text-foreground">{settings.projectName}</h3>
              <p className="text-base text-muted-foreground">
                {settings.footerDescription}
              </p>
            </div>
            <div className="space-y-4">
              <h3 className="text-xl font-medium text-foreground">Навигация</h3>
              <ul className="space-y-3 text-base">
                <li><LinkWithLoading href="/" className="text-muted-foreground hover:text-primary transition-colors">Главная</LinkWithLoading></li>
                <li><LinkWithLoading href="/services" className="text-muted-foreground hover:text-primary transition-colors">Услуги</LinkWithLoading></li>
                <li><LinkWithLoading href="/masters" className="text-muted-foreground hover:text-primary transition-colors">Мастера</LinkWithLoading></li>
                <li><LinkWithLoading href="/booking" className="text-muted-foreground hover:text-primary transition-colors">Запись</LinkWithLoading></li>
                <li><LinkWithLoading href="/contacts" className="text-muted-foreground hover:text-primary transition-colors">Контакты</LinkWithLoading></li>
              </ul>
            </div>
            <div className="space-y-4">
              <h3 className="text-xl font-medium text-foreground">Контакты</h3>
              <ul className="space-y-3 text-base">
                <li className="flex items-center text-muted-foreground">
                  <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="h-5 w-5 mr-3 text-primary"><path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z"></path></svg>
                  <span>{settings.footerPhone}</span>
                </li>
                <li className="flex items-center text-muted-foreground">
                  <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="h-5 w-5 mr-3 text-primary"><path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z"></path><polyline points="22,6 12,13 2,6"></polyline></svg>
                  <span>{settings.footerEmail}</span>
                </li>
                <li className="flex items-center text-muted-foreground">
                  <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="h-5 w-5 mr-3 text-primary"><path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"></path><circle cx="12" cy="10" r="3"></circle></svg>
                  <span>{settings.footerAddress}</span>
                </li>
              </ul>
            </div>
            <div className="space-y-4">
              <h3 className="text-xl font-medium text-foreground">Режим работы</h3>
              <ul className="space-y-3 text-base">
                <li className="text-muted-foreground">{settings.footerWorkHours}</li>
                <li className="text-muted-foreground">{settings.footerWeekendHours}</li>
              </ul>

              <div className="flex space-x-4 mt-6">
                <a href={settings.footerVkLink} target="_blank" rel="noopener noreferrer" className="text-muted-foreground hover:text-primary transition-colors">
                  <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="currentColor" className="h-6 w-6">
                    <path d="M15.07 2H8.93C3.33 2 2 3.33 2 8.93V15.07C2 20.67 3.33 22 8.93 22H15.07C20.67 22 22 20.67 22 15.07V8.93C22 3.33 20.67 2 15.07 2ZM18.15 16.27H16.69C16.14 16.27 15.97 15.82 14.92 14.72C14.03 13.82 13.74 13.69 13.53 13.69C13.24 13.69 13.15 13.77 13.15 14.18V15.77C13.15 16.1 13.04 16.27 12.11 16.27C10.57 16.27 8.86 15.32 7.66 13.59C5.85 11.05 5.36 9.13 5.36 8.76C5.36 8.55 5.45 8.36 5.84 8.36H7.31C7.65 8.36 7.77 8.52 7.89 8.9C8.56 11.14 9.89 13.03 10.38 13.03C10.57 13.03 10.65 12.94 10.65 12.48V10.3C10.6 9.28 10.19 9.22 10.19 8.89C10.19 8.71 10.33 8.53 10.56 8.53H12.43C12.73 8.53 12.83 8.71 12.83 9.07V11.96C12.83 12.27 12.96 12.38 13.03 12.38C13.22 12.38 13.38 12.27 13.73 11.92C14.8 10.7 15.52 8.86 15.52 8.86C15.61 8.64 15.76 8.44 16.12 8.44H17.59C18.05 8.44 18.13 8.69 18.05 8.9C17.86 9.54 16.32 11.77 16.32 11.77C16.16 12.04 16.11 12.16 16.32 12.44C16.46 12.65 16.97 13.09 17.31 13.5C18.05 14.44 18.53 15.16 18.66 15.58C18.77 16 18.59 16.27 18.15 16.27Z" />
                  </svg>
                </a>
                <a href={settings.footerInstagramLink} target="_blank" rel="noopener noreferrer" className="text-muted-foreground hover:text-primary transition-colors">
                  <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="currentColor" className="h-6 w-6">
                    <path d="M12 2C14.717 2 15.056 2.01 16.122 2.06C17.187 2.11 17.912 2.277 18.55 2.525C19.21 2.779 19.766 3.123 20.322 3.678C20.8305 4.1779 21.224 4.78259 21.475 5.45C21.722 6.087 21.89 6.813 21.94 7.878C21.987 8.944 22 9.283 22 12C22 14.717 21.99 15.056 21.94 16.122C21.89 17.187 21.722 17.912 21.475 18.55C21.2247 19.2178 20.8311 19.8226 20.322 20.322C19.822 20.8303 19.2173 21.2238 18.55 21.475C17.913 21.722 17.187 21.89 16.122 21.94C15.056 21.987 14.717 22 12 22C9.283 22 8.944 21.99 7.878 21.94C6.813 21.89 6.088 21.722 5.45 21.475C4.78233 21.2245 4.17753 20.8309 3.678 20.322C3.16941 19.8222 2.77593 19.2175 2.525 18.55C2.277 17.913 2.11 17.187 2.06 16.122C2.013 15.056 2 14.717 2 12C2 9.283 2.01 8.944 2.06 7.878C2.11 6.812 2.277 6.088 2.525 5.45C2.77524 4.78218 3.1688 4.17732 3.678 3.678C4.17767 3.16923 4.78243 2.77573 5.45 2.525C6.088 2.277 6.812 2.11 7.878 2.06C8.944 2.013 9.283 2 12 2ZM12 7C10.6739 7 9.40215 7.52678 8.46447 8.46447C7.52678 9.40215 7 10.6739 7 12C7 13.3261 7.52678 14.5979 8.46447 15.5355C9.40215 16.4732 10.6739 17 12 17C13.3261 17 14.5979 16.4732 15.5355 15.5355C16.4732 14.5979 17 13.3261 17 12C17 10.6739 16.4732 9.40215 15.5355 8.46447C14.5979 7.52678 13.3261 7 12 7ZM18.5 6.75C18.5 6.41848 18.3683 6.10054 18.1339 5.86612C17.8995 5.6317 17.5815 5.5 17.25 5.5C16.9185 5.5 16.6005 5.6317 16.3661 5.86612C16.1317 6.10054 16 6.41848 16 6.75C16 7.08152 16.1317 7.39946 16.3661 7.63388C16.6005 7.8683 16.9185 8 17.25 8C17.5815 8 17.8995 7.8683 18.1339 7.63388C18.3683 7.39946 18.5 7.08152 18.5 6.75ZM12 9C12.7956 9 13.5587 9.31607 14.1213 9.87868C14.6839 10.4413 15 11.2044 15 12C15 12.7956 14.6839 13.5587 14.1213 14.1213C13.5587 14.6839 12.7956 15 12 15C11.2044 15 10.4413 14.6839 9.87868 14.1213C9.31607 13.5587 9 12.7956 9 12C9 11.2044 9.31607 10.4413 9.87868 9.87868C10.4413 9.31607 11.2044 9 12 9Z" />
                  </svg>
                </a>
                <a href={settings.footerTelegramLink} target="_blank" rel="noopener noreferrer" className="text-muted-foreground hover:text-primary transition-colors">
                  <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="currentColor" className="h-6 w-6">
                    <path d="M12 2C6.48 2 2 6.48 2 12C2 17.52 6.48 22 12 22C17.52 22 22 17.52 22 12C22 6.48 17.52 2 12 2ZM16.64 8.8C16.49 10.38 15.84 14.22 15.51 15.99C15.37 16.74 15.09 16.99 14.83 17.02C14.25 17.07 13.81 16.64 13.25 16.27C12.37 15.69 11.87 15.33 11.02 14.77C10.03 14.12 10.67 13.76 11.24 13.18C11.39 13.03 13.95 10.7 14 10.49C14.0069 10.4582 14.0069 10.4252 14 10.3933C13.9828 10.3614 13.9585 10.3339 13.93 10.31C13.8 10.29 13.71 10.31 13.63 10.32C13.53 10.34 12.12 11.24 9.41 13.03C8.93 13.35 8.5 13.5 8.12 13.5C7.7 13.5 6.9 13.26 6.3 13.05C5.55 12.79 4.97 12.65 5.02 12.23C5.04 12.01 5.33 11.79 5.87 11.57C8.83 10.2 10.81 9.29 11.81 8.84C14.65 7.56 15.33 7.31 15.77 7.31C15.87 7.31 16.09 7.34 16.24 7.47C16.36 7.57 16.4 7.71 16.41 7.81C16.41 7.91 16.42 8.15 16.38 8.8H16.64Z" />
                  </svg>
                </a>
              </div>
            </div>
          </div>

          <div className="mt-12 pt-8 border-t border-primary/10">
            <div className="flex flex-col md:flex-row justify-between items-center gap-6">
              <p className="text-base text-muted-foreground">
                &copy; {new Date().getFullYear()} {settings.organizationName || settings.projectName}. ИНН: {settings.inn}. Все <span onClick={toggleEasterEgg} style={{ cursor: 'default' }}>права</span> защищены.
              </p>
              <div className="flex items-center gap-6">
                <LinkWithLoading href="/terms" className="text-base text-muted-foreground hover:text-primary transition-colors">
                  Условия использования
                </LinkWithLoading>
                <LinkWithLoading href="/privacy" className="text-base text-muted-foreground hover:text-primary transition-colors">
                  Политика конфиденциальности
                </LinkWithLoading>
              </div>
            </div>
          </div>
        </div>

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
      </footer>
    </div>
  );
}

export default HomePage;
