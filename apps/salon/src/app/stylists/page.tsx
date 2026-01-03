"use client";

// @ts-nocheck - отключаем проверку типов для этого файла
import React, { useState, useEffect, useRef, useCallback } from "react";
import { Header } from "@/components/header";
import { motion, AnimatePresence } from "framer-motion";
import { Card, CardContent, CardFooter, CardHeader } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { CalendarIcon, MessageSquareIcon, StarIcon, PhoneIcon, MapPinIcon, Scissors, UserIcon, PaintbrushIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { AnimatedBadge } from "@/components/ui/animated-badge";
import { Skeleton } from "@/components/ui/skeleton";
import Link from "next/link";
import Image from "next/image";
import { Metadata } from "next";
import { logger } from "@/lib/logger";
import { useSiteSettings } from "@/components/site-settings-provider";
import { IconDisplay } from "@/components/admin/icon-selector";
import { BentoGrid } from "@/components/ui/bento-grid";
import { SparklesCore } from "@/components/ui/sparkles";
import { IconUserCircle, IconUser } from "@tabler/icons-react";

interface Stylist {
  id: string;
  name: string;
  position: string;
  experience: number;
  rating: number | string;
  reviewCount: number;
  specializations: string[];
  image: string | null;
  available: boolean;
  bio?: string;
  salon?: {
    id: string;
    name: string;
    address: string;
  } | null;
  categoryIds?: string[];
  categoryIconNames?: string[];
}

interface ServiceCategory {
  id: string;
  name: string;
  description?: string;
  _count__services?: number;
  iconName?: string;
}

// Заглушки для изображений, если изображения мастеров не существуют
const FALLBACK_IMAGES = [
  "/bg/Background.gif",
  "/bg/Background2.webp",
  "/bg/Background3.webp"
];

export default function StylistsPage() {
  const [stylists, setStylists] = useState<Stylist[]>([]);
  const [categories, setCategories] = useState<ServiceCategory[]>([]);
  const [loading, setLoading] = useState(true);
  const [categoriesLoading, setCategoriesLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [filter, setFilter] = useState<string | null>(null);
  const [projectName, setProjectName] = useState("Lumi");
  const [badgeText, setBadgeText] = useState("Профессионалы своего дела");
  const [pageTitle, setPageTitle] = useState("Наши талантливые мастера");
  const [pageSubtitle, setPageSubtitle] = useState("Наши мастера обладают высокой квалификацией и многолетним опытом работы");
  
  // Получаем настройки из провайдера
  const { settings } = useSiteSettings();
  
  // UseEffect для применения настроек
  useEffect(() => {
    if (settings) {
      setProjectName(settings.projectName || "Lumi");
      setBadgeText(settings.stylistsBadgeText || "Профессионалы своего дела");
      setPageTitle(settings.stylistsTitle || "Наши талантливые мастера");
      setPageSubtitle(settings.stylistsSubtitle || "Наши мастера обладают высокой квалификацией и многолетним опытом работы");
    }
  }, [settings]);
  
  // Состояние для пасхального яйца
  const [showEasterEgg, setShowEasterEgg] = useState(false);
  const [position, setPosition] = useState({ x: 50, y: 50 });
  const audioRef = useRef<HTMLAudioElement>(null);
  const directionRef = useRef({ x: 1, y: 1 });
  const animationRef = useRef<number | null>(null);
  
  // Функция для пасхального яйца
  const toggleEasterEgg = () => {
    if (showEasterEgg) {
      // Останавливаем анимацию и звук
      if (audioRef.current) {
        audioRef.current.pause();
        audioRef.current.currentTime = 0;
      }
      if (animationRef.current !== null) {
        cancelAnimationFrame(animationRef.current);
        animationRef.current = null;
      }
      setShowEasterEgg(false);
    } else {
      // Запускаем анимацию и звук
      setShowEasterEgg(true);
      if (audioRef.current) {
        audioRef.current.play();
      }
      animateGif();
    }
  };
  
  // Функция анимации пасхального яйца
  const animateGif = useCallback(() => {
    const speed = 2;
    const gifWidth = window.innerWidth > 768 ? 450 : 300;
    const gifHeight = gifWidth;
    
    // Обновляем позицию
    setPosition(prevPos => {
      let newX = prevPos.x + directionRef.current.x * speed;
      let newY = prevPos.y + directionRef.current.y * speed;
      
      // Проверяем границы по горизонтали
      if (newX <= 0 || newX >= window.innerWidth - gifWidth) {
        directionRef.current.x *= -1;
        newX = Math.max(0, Math.min(newX, window.innerWidth - gifWidth));
      }
      
      // Проверяем границы по вертикали
      if (newY <= 0 || newY >= window.innerHeight - gifHeight) {
        directionRef.current.y *= -1;
        newY = Math.max(0, Math.min(newY, window.innerHeight - gifHeight));
      }
      
      return { x: newX, y: newY };
    });
    
    // Продолжаем анимацию
    animationRef.current = requestAnimationFrame(animateGif);
  }, []);
  
  // Обработчик окончания аудио
  const handleAudioEnd = useCallback(() => {
    setShowEasterEgg(false);
    if (animationRef.current !== null) {
      cancelAnimationFrame(animationRef.current);
      animationRef.current = null;
    }
  }, []);

  // Настройка аудио для пасхального яйца и обработчик изменения размера окна
  useEffect(() => {
    // Настройка аудио для пасхального яйца
    if (audioRef.current) {
      audioRef.current.addEventListener('ended', handleAudioEnd);
    }
    
    // Обработчик изменения размера окна
    const handleResize = () => {
      if (showEasterEgg) {
        const gifWidth = window.innerWidth > 768 ? 450 : 300;
        const gifHeight = gifWidth;
        
        setPosition(prevPos => ({
          x: Math.min(prevPos.x, window.innerWidth - gifWidth),
          y: Math.min(prevPos.y, window.innerHeight - gifHeight)
        }));
      }
    };
    
    window.addEventListener('resize', handleResize);
    
    // Очистка слушателей событий
    return () => {
      if (audioRef.current) {
        audioRef.current.removeEventListener('ended', handleAudioEnd);
      }
      window.removeEventListener('resize', handleResize);
      if (animationRef.current !== null) {
        cancelAnimationFrame(animationRef.current);
        animationRef.current = null;
      }
    };
  }, [handleAudioEnd, showEasterEgg]);

  // Анимационные варианты
  const containerVariants = {
    hidden: { opacity: 0 },
    visible: {
      opacity: 1,
      transition: {
        staggerChildren: 0.1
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
        damping: 15
      }
    }
  };

  // Загрузка данных о стилистах из API
  useEffect(() => {
    const fetchStylists = async () => {
      setLoading(true);
      setError(null);
      try {
        // Загружаем данные из API
        const response = await fetch('/api/employees/public');
        
        if (!response.ok) {
          throw new Error(`Ошибка загрузки: ${response.status}`);
        }
        
        const data = await response.json();
        setStylists(data);
        
        if (data.length === 0) {
          setError("В базе данных нет мастеров");
        } else {
          // Загружаем категории и связываем их с мастерами только когда есть данные о мастерах
          await fetchCategories(data);
        }
      } catch (error) {
        console.error("Ошибка при загрузке данных о мастерах:", error);
        setError("Не удалось загрузить данные о мастерах");
        setStylists([]);
      } finally {
        setLoading(false);
      }
    };

    // Загрузка категорий услуг
    const fetchCategories = async (stylistsData: Stylist[]) => {
      setCategoriesLoading(true);
      try {
        const response = await fetch('/api/service-categories');
        
        if (!response.ok) {
          throw new Error(`Ошибка загрузки категорий: ${response.status}`);
        }
        
        const data = await response.json();
        setCategories(data);
        
        // После загрузки категорий получаем информацию о связи мастеров с категориями
        await fetchStylistCategories(stylistsData, data);
      } catch (error) {
        console.error("Ошибка при загрузке категорий услуг:", error);
        setCategories([]); // В случае ошибки устанавливаем пустой массив
      } finally {
        setCategoriesLoading(false);
      }
    };
    
    // Функция для получения связей между мастерами и категориями
    const fetchStylistCategories = async (stylistsData: Stylist[], categoriesData: ServiceCategory[]) => {
      try {
        // Получаем данные о категориях каждого мастера
        const stylistsWithCategories = await Promise.all(
          stylistsData.map(async (stylist) => {
            try {
              // Получаем все услуги, с которыми связан мастер
              const employeeServicesResponse = await fetch(`/api/employees/${stylist.id}/services`);
              
              if (!employeeServicesResponse.ok) {
                console.log(`Не удалось получить услуги для мастера ${stylist.name}:`, await employeeServicesResponse.text());
                return stylist; // В случае ошибки возвращаем оригинальный объект
              }
              
              const employeeServices = await employeeServicesResponse.json();
              
              // Определяем тип для услуги
              interface ServiceData {
                service?: {
                  categoryId?: string;
                  categoryName?: string;
                }
              }
              
              // Получаем все идентификаторы категорий из услуг
              interface ServiceCategory {
                categoryId: string;
                categoryName: string;
              }
              
              const serviceCategories = employeeServices
                .filter((service: unknown): service is ServiceData => {
                  return typeof service === 'object' && 
                         service !== null && 
                         'service' in service && 
                         typeof service.service === 'object' && 
                         service.service !== null && 
                         'categoryId' in service.service;
                })
                .map((service: ServiceData) => {
                  return {
                    categoryId: service.service?.categoryId || '',
                    categoryName: service.service?.categoryName || ''
                  } as ServiceCategory;
                });
              
              // Извлекаем уникальные идентификаторы категорий
              const categoryIds = [...new Set(serviceCategories.map((sc: ServiceCategory) => sc.categoryId))] as string[];
              
              // Находим соответствующие иконки для категорий
              const categoryIconNames = categoryIds.map(categoryId => {
                const category = categoriesData.find(cat => cat.id === categoryId);
                return category?.iconName || null;
              }).filter(Boolean) as string[];
              
              console.log(`Мастер ${stylist.name} - категории:`, categoryIds, "иконки:", categoryIconNames);
              
              // Если у мастера есть иконки, используем их
              if (categoryIconNames.length > 0) {
                return {
                  ...stylist,
                  categoryIds,
                  categoryIconNames
                };
              }
              
              // Если нет иконок категорий, ищем по специализациям
              const matchingCategories = categoriesData.filter(category => 
                stylist.specializations.some(spec => 
                  spec.toLowerCase().includes(category.name.toLowerCase()) || 
                  category.name.toLowerCase().includes(spec.toLowerCase())
                )
              );
              
              if (matchingCategories.length > 0) {
                const iconNames = matchingCategories
                  .map(cat => cat.iconName)
                  .filter(Boolean) as string[];
                  
                console.log(`Мастер ${stylist.name} - совпадения по специализациям:`, 
                  matchingCategories.map(c => c.name), "иконки:", iconNames);
                  
                return {
                  ...stylist,
                  categoryIds: matchingCategories.map(cat => cat.id),
                  categoryIconNames: iconNames
                };
              }
              
              // Если ничего не нашли, возвращаем оригинал
              return stylist;
            } catch (error) {
              console.error(`Ошибка при получении данных для мастера ${stylist.name}:`, error);
              return stylist; // В случае ошибки возвращаем оригинальный объект
            }
          })
        );
        
        setStylists(stylistsWithCategories);
      } catch (error) {
        console.error("Ошибка при получении связей мастеров с категориями:", error);
      }
    };

    fetchStylists();
  }, []);

  // Получение отфильтрованных мастеров
  const filteredStylists = filter 
    ? stylists.filter(stylist => {
        // Если у мастера есть categoryIds и фильтр - это id категории, проверяем по categoryIds
        if (stylist.categoryIds && stylist.categoryIds.length > 0) {
          const matchesCategory = stylist.categoryIds.includes(filter);
          // Для отладки
          if (process.env.NODE_ENV === 'development' && matchesCategory) {
            console.log(`Мастер ${stylist.name} соответствует категории ${filter} (по categoryIds)`);
          }
          return matchesCategory;
        }
        
        // Если нет categoryIds, ищем соответствие по имени категории в специализациях
        const category = categories.find(c => c.id === filter);
        if (category) {
          const categoryNameLower = category.name.toLowerCase();
          // Проверяем специализации
          const matchesSpecialization = stylist.specializations.some(spec => 
            spec.toLowerCase().includes(categoryNameLower) || 
            categoryNameLower.includes(spec.toLowerCase())
          );
          
          // Проверяем должность
          const matchesPosition = stylist.position.toLowerCase().includes(categoryNameLower) ||
                                 categoryNameLower.includes(stylist.position.toLowerCase());
          
          const matches = matchesSpecialization || matchesPosition;
          
          // Для отладки
          if (process.env.NODE_ENV === 'development' && matches) {
            console.log(`Мастер ${stylist.name} соответствует категории ${category.name} (по имени категории)`, 
              { matchesSpecialization, matchesPosition, specializations: stylist.specializations, position: stylist.position });
          }
          
          return matches;
        }
        
        return false;
      })
    : stylists;

  // Функция для получения иконки на основе специализации стилиста
  const getStylistIcon = (stylist: Stylist) => {
    if (stylist.categoryIconNames && stylist.categoryIconNames.length > 0) {
      return <IconDisplay name={stylist.categoryIconNames[0]} className="h-6 w-6" />;
    }
    return <IconUserCircle className="h-6 w-6" />;
  };

  // Функция для получения случайного изображения-заглушки
  const getFallbackImage = (index: number) => {
    return FALLBACK_IMAGES[index % FALLBACK_IMAGES.length];
  };

  // Преобразование данных стилистов в формат BentoGrid
  const stylistBentoItems = filteredStylists.map((stylist, index) => {
    // Сокращаем биографию до 100 символов
    const shortBio = stylist.bio ? 
      (stylist.bio.length > 100 ? `${stylist.bio.substring(0, 100)}...` : stylist.bio) :
      stylist.position;

    return {
      title: stylist.name,
      description: shortBio,
      icon: stylist.categoryIconNames && stylist.categoryIconNames.length > 0 ? (
        <IconDisplay name={stylist.categoryIconNames[0]} className="h-6 w-6 text-primary" />
      ) : (
        <IconUser className="h-6 w-6 text-primary" />
      ),
      status: stylist.position,
      tags: stylist.specializations || [],
      meta: `${stylist.rating} рейтинг • ${stylist.reviewCount} отзывов`,
      cta: "Подробнее →",
      colSpan: index % 3 === 0 ? 2 : 1,
      hasPersistentHover: index % 3 === 0,
      href: `/stylists/${stylist.id}`,
      image: stylist.image || getFallbackImage(index)
    };
  });

  return (
    <div className="flex flex-col min-h-screen bg-background">
      <Header />
      
      <main className="flex-1 relative bg-background pb-4">
        <SparklesCore 
          className="absolute inset-0 z-0"
          id="stylists-sparkles"
          background="transparent"
          particleColor="rgba(150, 150, 150, 0.1)"
          particleDensity={20}
          speed={0.6}
          minSize={0.3}
          maxSize={1.0}
        />
        {/* Hero Section */}
        <section className="w-full pt-24 md:pt-32 lg:pt-32 relative z-10">
          <div className="container px-4 md:px-6">
            <div className="flex flex-col items-center space-y-4 text-center">
              <AnimatedBadge 
                variant="outline" 
                animation="glow"
                badgeClassName="px-4 py-1 text-sm border-primary/50 bg-primary/10 text-primary"
              >
                {badgeText}
              </AnimatedBadge>
              <h1 className="text-3xl font-bold tracking-tighter sm:text-4xl md:text-5xl lg:text-6xl/none">
                {pageTitle}
              </h1>
              <p className="mx-auto max-w-[700px] text-gray-500 md:text-xl dark:text-gray-400">
                {pageSubtitle}
              </p>
            </div>
          </div>
        </section>

        {/* Filters and Stylists Grid */}
        <div className="container px-4 md:px-6 relative z-10">
          <div className="max-w-[1200px] mx-auto">
            {/* Filters Section */}
            <section className="w-full py-6 md:py-12">
              <div className="flex flex-wrap gap-2 justify-center mb-10">
                <Button
                  variant={filter === null ? "default" : "outline"}
                  className="rounded-full"
                  onClick={() => setFilter(null)}
                >
                  Все мастера
                </Button>
                {categoriesLoading ? (
                  // Skeleton для кнопок во время загрузки категорий
                  <>
                    {Array(4).fill(0).map((_, i) => (
                      <div key={i} className="h-10 w-24 bg-muted rounded-full animate-pulse"></div>
                    ))}
                  </>
                ) : categories.map(category => (
                  <Button
                    key={category.id}
                    variant={filter === category.id ? "default" : "outline"}
                    className="rounded-full"
                    onClick={() => setFilter(category.id)}
                  >
                    {category.name}
                    {category._count__services && category._count__services > 0 && (
                      <span className="ml-1 text-xs text-muted-foreground">({category._count__services})</span>
                    )}
                  </Button>
                ))}
              </div>
            </section>

            {/* Stylists Grid */}
            <section className="mb-20">
              {loading ? (
                <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                  {Array(8).fill(0).map((_, i) => (
                    <Card key={i} className="overflow-hidden h-[420px] animate-pulse">
                      <CardHeader className="h-48 bg-muted"></CardHeader>
                      <CardContent className="p-6 space-y-4">
                        <Skeleton className="h-4 w-3/4" />
                        <Skeleton className="h-4 w-1/2" />
                        <div className="space-y-2">
                          <Skeleton className="h-3 w-full" />
                          <Skeleton className="h-3 w-5/6" />
                        </div>
                      </CardContent>
                    </Card>
                  ))}
                </div>
              ) : error ? (
                <div className="text-center py-20">
                  <h3 className="text-2xl font-medium text-red-500 mb-4">{error}</h3>
                  <p className="text-muted-foreground">Пожалуйста, попробуйте позже или свяжитесь с нами</p>
                </div>
              ) : filteredStylists.length > 0 ? (
                <BentoGrid items={stylistBentoItems} />
              ) : (
                <div className="text-center py-20">
                  <h3 className="text-2xl font-medium mb-4">Мастеров не найдено</h3>
                  <p className="text-muted-foreground mb-6">Нет мастеров, соответствующих выбранному фильтру</p>
                  <Button variant="default" onClick={() => setFilter(null)}>
                    Показать всех мастеров
                  </Button>
                </div>
              )}
            </section>
          </div>
        </div>
      </main>
      
      <footer className="w-full py-12 md:py-20 border-t border-border dark:border-white/10 relative z-10">
        <div className="container px-4 md:px-6">
          <div className="grid grid-cols-1 md:grid-cols-3 lg:grid-cols-4 gap-10">
            <div className="space-y-4">
              <h3 className="text-xl font-medium text-foreground dark:text-white">{settings.projectName || projectName}</h3>
              <p className="text-base text-muted-foreground dark:text-gray-400">
                {settings.footerDescription || "Салон красоты, где каждый клиент чувствует себя особенным."}
              </p>
            </div>
            
            <div className="space-y-4">
              <h3 className="text-xl font-medium text-foreground dark:text-white">Навигация</h3>
              <ul className="space-y-3 text-base">
                <li><Link href="/" className="text-muted-foreground dark:text-gray-400 hover:text-primary transition-colors">Главная</Link></li>
                <li><Link href="/services" className="text-muted-foreground dark:text-gray-400 hover:text-primary transition-colors">Услуги</Link></li>
                <li><Link href="/stylists" className="text-muted-foreground dark:text-gray-400 hover:text-primary transition-colors">Мастера</Link></li>
                <li><Link href="/booking" className="text-muted-foreground dark:text-gray-400 hover:text-primary transition-colors">Запись</Link></li>
                <li><Link href="/contacts" className="text-muted-foreground dark:text-gray-400 hover:text-primary transition-colors">Контакты</Link></li>
              </ul>
            </div>
            
            <div className="space-y-4">
              <h3 className="text-xl font-medium text-foreground dark:text-white">Контакты</h3>
              <ul className="space-y-3 text-base">
                <li className="flex items-center text-muted-foreground dark:text-gray-400">
                  <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="h-5 w-5 mr-3 text-primary"><path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z"></path></svg>
                  <span>{settings.footerPhone || "+7 (999) 123-45-64"}</span>
                </li>
                <li className="flex items-center text-muted-foreground dark:text-gray-400">
                  <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="h-5 w-5 mr-3 text-primary"><path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z"></path><polyline points="22,6 12,13 2,6"></polyline></svg>
                  <span>{settings.footerEmail || "info@beautysalon.ru"}</span>
                </li>
                <li className="flex items-center text-muted-foreground dark:text-gray-400">
                  <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="h-5 w-5 mr-3 text-primary"><path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"></path><circle cx="12" cy="10" r="3"></circle></svg>
                  <span>{settings.footerAddress || "г. Москва, ул. Примерная, д. 12"}</span>
                </li>
              </ul>
            </div>
            
            <div className="space-y-4">
              <h3 className="text-xl font-medium text-foreground dark:text-white">Режим работы</h3>
              <ul className="space-y-3 text-base">
                <li className="text-muted-foreground dark:text-gray-400">{settings.footerWorkHours || "Пн-Пт: 9:00 - 21:00"}</li>
                <li className="text-muted-foreground dark:text-gray-400">{settings.footerWeekendHours || "Сб-Вс: 10:00 - 20:00"}</li>
              </ul>
              
              <div className="flex space-x-5 mt-6">
                <Link href={(settings.footerVkLink || "https://vk.com") as string} className="text-muted-foreground dark:text-gray-400 hover:text-primary transition-colors" aria-label="VK">
                  <svg className="h-6 w-6" fill="currentColor" viewBox="0 0 24 24" aria-hidden="true"><path d="M15.684 0H8.316C1.592 0 0 1.592 0 8.316v7.368C0 22.408 1.592 24 8.316 24h7.368C22.408 24 24 22.408 24 15.684V8.316C24 1.592 22.408 0 15.684 0zm3.692 16.615h-1.616c-.607 0-.794-.583-1.901-1.742-1.058-1.008-1.497-.917-1.718-.917-.36 0-.463.102-.463.61v1.591c0 .422-.126.591-1.171.591-1.729 0-3.622-1.082-4.943-3.032-2.009-2.863-2.531-5.036-2.531-5.513 0-.309.102-.591.61-.591h1.615c.455 0 .627.205.805.69.9 2.607 2.4 4.872 3.06 4.872.232 0 .335-.103.335-.669v-2.607c-.052-.98-.584-1.075-.584-1.422 0-.23.183-.46.487-.46h2.531c.36 0 .463.256.463.69v3.514c0 .36.154.488.257.488.232 0 .411-.128.822-.54 1.293-1.498 2.168-3.798 2.168-3.798.103-.256.308-.487.771-.487h1.616c.514 0 .617.257.514.69-.206.977-2.225 3.928-2.225 3.928-.171.283-.232.412 0 .72.18.231.772.72 1.159 1.159.77.77 1.39 1.412 1.543 1.853.206.462 0 .719-.488.719l.003-.003z" /></svg>
                </Link>
                <Link href={(settings.footerInstagramLink || "https://instagram.com") as string} className="text-muted-foreground dark:text-gray-400 hover:text-primary transition-colors" aria-label="Instagram">
                  <svg className="h-6 w-6" fill="currentColor" viewBox="0 0 24 24" aria-hidden="true"><path fillRule="evenodd" d="M12.315 2c2.43 0 2.784.013 3.808.06 1.064.049 1.791.218 2.427.465a4.902 4.902 0 011.772 1.153 4.902 4.902 0 011.153 1.772c.247.636.416 1.363.465 2.427.048 1.067.06 1.407.06 4.123v.08c0 2.643-.012 2.987-.06 4.043-.049 1.064-.218 1.791-.465 2.427a4.902 4.902 0 01-1.153 1.772 4.902 4.902 0 01-1.772 1.153c-.636.247-1.363.416-2.427.465-1.067.048-1.407.06-4.123.06h-.08c-2.643 0-2.987-.012-4.043-.06-1.064-.049-1.791-.218-2.427-.465a4.902 4.902 0 01-1.772-1.153 4.902 4.902 0 01-1.153-1.772c-.247-.636-.416-1.363-.465-2.427-.047-1.024-.06-1.379-.06-3.808v-.63c0-2.43.013-2.784.06-3.808.049-1.064.218-1.791.465-2.427a4.902 4.902 0 011.153-1.772A4.902 4.902 0 015.45 2.525c.636-.247 1.363-.416 2.427-.465C8.901 2.013 9.256 2 11.685 2h.63zm-.081 1.802h-.468c-2.456 0-2.784.011-3.807.058-.975.045-1.504.207-1.857.344-.467.182-.8.398-1.15.748-.35.35-.566.683-.748 1.15-.137.353-.3.882-.344 1.857-.047 1.023-.058 1.351-.058 3.807v.468c0 2.456.011 2.784.058 3.807.045.975.207 1.504.344 1.857.182.466.399.8.748 1.15.35.35.683.566 1.15.748.353.137.882.3 1.857.344 1.054.048 1.37.058 4.041.058h.08c2.597 0 2.917-.01 3.96-.058.976-.045 1.505-.207 1.858-.344.466-.182.8-.398 1.15-.748.35-.35.566-.683.748-1.15.137-.353.3-.882.344-1.857.048-1.055.058-1.37.058-4.041v-.08c0-2.597-.01-2.917-.058-3.96-.045-.976-.207-1.505-.344-1.858a3.097 3.097 0 00-.748-1.15 3.098 3.098 0 00-1.15-.748c-.353-.137-.882-.3-1.857-.344-1.023-.047-1.351-.058-3.807-.058zM12 6.865a5.135 5.135 0 110 10.27 5.135 5.135 0 010-10.27zm0 1.802a3.333 3.333 0 100 6.666 3.333 3.333 0 000-6.666zm5.338-3.205a1.2 1.2 0 110 2.4 1.2 1.2 0 010-2.4z" clipRule="evenodd" /></svg>
                </Link>
                <Link href={(settings.footerTelegramLink || "https://t.me/beauty_salon") as string} className="text-muted-foreground dark:text-gray-400 hover:text-primary transition-colors" aria-label="Telegram">
                  <svg className="h-6 w-6" fill="currentColor" viewBox="0 0 24 24" aria-hidden="true"><path d="M11.944 0A12 12 0 0 0 0 12a12 12 0 0 0 12 12 12 12 0 0 0 12-12A12 12 0 0 0 12 0a12 12 0 0 0-.056 0zm4.962 7.224c.1-.002.321.023.325.14a.506.506 0 0 1 .171.325c.016.093.036.306.02.472-.18 1.898-.962 6.502-1.36 8.627-.168.9-.499 1.201-.82 1.23-.696.065-1.225-.46-1.9-.902-1.056-.693-1.653-1.124-2.678-1.8-1.185-.78-.417-1.21.258-1.91.177-.184 3.247-2.977 3.307-3.23.007-.032.014-.15-.056-.212s-.174-.041-.249-.024c-.106.024-1.793 1.14-5.061 3.345-.48.33-.913.49-1.302.48-.428-.008-1.252-.245-1.865-.447-.752-.245-1.349-.374-1.297-.789.027-.216.325-.437.893-.663 3.498-1.524 5.83-2.529 6.998-3.014 3.332-1.386 4.025-1.627 4.476-1.635z"/></svg>
                </Link>
              </div>
            </div>
          </div>
          
          <div className="mt-12 pt-8 border-t border-border dark:border-white/10">
            <div className="flex flex-col md:flex-row justify-between items-center gap-6">
              <p className="text-base text-muted-foreground dark:text-gray-500">
                &copy; {new Date().getFullYear()} {settings.organizationName || settings.projectName || projectName}. ИНН: {settings.inn}. Все <span onClick={toggleEasterEgg} style={{ cursor: 'default' }}>права</span> защищены.
              </p>
              <div className="flex items-center gap-6">
                <Link href="/terms" className="text-base text-muted-foreground dark:text-gray-500 hover:text-foreground dark:hover:text-gray-300 transition-colors">
                  Условия использования
                </Link>
                <Link href="/privacy" className="text-base text-muted-foreground dark:text-gray-500 hover:text-foreground dark:hover:text-gray-300 transition-colors">
                  Политика конфиденциальности
                </Link>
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