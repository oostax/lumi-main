"use client";

// @ts-nocheck - отключаем проверку типов для этого файла
import React, { useEffect, useState, useRef, useCallback } from "react";
import { Header } from "@/components/header";
import { Button } from "@/components/ui/button";
import Link from "next/link";
import { motion, AnimatePresence } from "framer-motion";
import { Card, CardContent, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { AnimatedBadge } from "@/components/ui/animated-badge";
import { MapPinIcon, PhoneIcon, ClockIcon, CalendarIcon, ExternalLinkIcon } from "lucide-react";
import Image from "next/image";
import { useSalons } from "@/hooks/use-salons";
import { useSiteSettings } from "@/components/site-settings-provider";
import { BentoGrid } from "@/components/ui/bento-grid";
import { SparklesCore } from "@/components/ui/sparkles";

interface Salon {
  id: string;
  name: string;
  address: string;
  phone: string;
  email?: string;
  description?: string;
  image?: string;
  openHours?: string;
  features?: string[];
  workingHours: string;
  rating?: number;
  reviewCount?: number;
  employeeCount?: number;
  status?: "active" | "closed";
}

export default function SalonsPage() {
  const { salons: salonsData, isLoading, error: fetchError } = useSalons();
  const [salons, setSalons] = useState<Salon[]>([]);
  const [error, setError] = useState<string | null>(null);
  
  // Получаем настройки из провайдера
  const { settings } = useSiteSettings();
  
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
  
  // Синхронизируем данные из хука с локальным состоянием
  useEffect(() => {
    if (salonsData && salonsData.length > 0) {
      setSalons(salonsData as Salon[]);
    }
    if (fetchError) {
      setError(fetchError instanceof Error ? fetchError.message : "Ошибка загрузки данных");
    }
  }, [salonsData, fetchError]);
  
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

  // Animation variants
  const containerVariants = {
    hidden: { opacity: 0 },
    visible: {
      opacity: 1,
      transition: {
        staggerChildren: 0.1,
        delayChildren: 0.2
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
        damping: 12,
        stiffness: 100
      }
    }
  };

  // Преобразование данных салонов в формат BentoGrid
  const salonBentoItems = salons.map((salon, index) => ({
    title: salon.name,
    description: salon.description || "Уютный салон красоты с профессиональными мастерами",
    icon: <MapPinIcon className="h-6 w-6 text-primary" />,
    status: salon.status === "closed" ? "Закрыто" : "Открыто",
    tags: [
      salon.workingHours || salon.openHours || "Пн-Вс: 10:00 - 20:00",
      `${salon.employeeCount || 0} мастеров`
    ],
    meta: salon.rating ? `${salon.rating} рейтинг • ${salon.reviewCount} отзывов` : undefined,
    cta: "Подробнее →",
    colSpan: index % 3 === 0 ? 2 : 1,
    hasPersistentHover: index % 3 === 0,
    href: `/salons/${salon.id}`,
    image: salon.image || "/bg/salon-default.jpg",
    features: salon.features?.slice(0, 3) || [] // Limit to first 3 features
  }));

  return (
    <div className="flex flex-col min-h-screen bg-background">
      <Header />
      
      <main className="flex-1 relative">
        <SparklesCore
            className="absolute inset-0 z-0 dark:border dark:border-white/5 dark:shadow-inner dark:shadow-white/5"
            id="services-sparkles"
            background="transparent"
            particleColor="rgba(150, 150, 150, 0.4)"
            particleDensity={50}
            speed={0.8}
            minSize={0.4}
            maxSize={1.5}
        />
        {/* Hero Section */}
        <section className="relative w-full pt-15 pb-5 md:pt-20 md:pb-10 overflow-hidden">
          <div className="absolute inset-0 z-10"></div>
          <div className="absolute inset-0 "></div>
          
          <div className="container relative z-20 px-4 md:px-6">
            <motion.div 
              className="flex flex-col items-center space-y-6 text-center"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.8 }}
            >
              <AnimatedBadge 
                variant="outline" 
                animation="glow"
                badgeClassName="px-4 py-1 text-sm border-primary/50 bg-primary/10 text-primary"
              >
                {settings.salonsBadgeText}
              </AnimatedBadge>
              <motion.h1 
                className="text-4xl md:text-5xl lg:text-6xl font-bold tracking-tighter text-foreground dark:text-white relative overflow-hidden"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ duration: 0.8 }}
              >
                <motion.span 
                  className="inline-block"
                  initial={{ y: 100, opacity: 0 }}
                  animate={{ y: 0, opacity: 1 }}
                  transition={{ 
                    type: "spring", 
                    damping: 12, 
                    stiffness: 100, 
                    delay: 0.2, 
                    duration: 0.8 
                  }}
                >
                  {settings.salonsTitle}
                </motion.span>{" "}
                <motion.span 
                  className="inline-block text-primary"
                  initial={{ y: 100, opacity: 0 }}
                  animate={{ y: 0, opacity: 1 }}
                  transition={{ 
                    type: "spring", 
                    damping: 12, 
                    stiffness: 100, 
                    delay: 0.3, 
                    duration: 0.8 
                  }}
                >
                  {settings.projectName}
                </motion.span>
                <motion.div
                  className="absolute -bottom-1 left-0 right-0 h-1 bg-primary/30"
                  initial={{ scaleX: 0, transformOrigin: "left" }}
                  animate={{ scaleX: 1 }}
                  transition={{ 
                    delay: 0.8, 
                    duration: 0.8, 
                    ease: "easeOut" 
                  }}
                />
              </motion.h1>
              <motion.p 
                className="mx-auto max-w-[700px] text-muted-foreground dark:text-gray-300 text-lg md:text-xl"
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.5, delay: 0.3 }}
              >
                {settings.salonsSubtitle}
              </motion.p>
            </motion.div>
          </div>
        </section>

        
        {/* Salons Section */}
        <section className="w-full pb-12 md:pb-24  relative">
          <div className=""></div>
          <div className="container px-4 md:px-6 relative z-10">
            <div className="max-w-[1200px] mx-auto">
              <div className="relative min-h-[400px]">
                {isLoading ? (
                  <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                    {Array(4).fill(0).map((_, i) => (
                      <Card key={i} className="h-[300px] animate-pulse">
                        <CardContent className="p-0 h-full">
                          <div className="h-48 bg-gray-200 dark:bg-gray-800 rounded-t-lg"></div>
                          <div className="p-4 space-y-2">
                            <div className="h-4 w-3/4 bg-gray-200 dark:bg-gray-800 rounded"></div>
                            <div className="h-4 w-1/2 bg-gray-200 dark:bg-gray-800 rounded"></div>
                          </div>
                        </CardContent>
                      </Card>
                    ))}
                  </div>
                ) : error ? (
                  <div className="text-center py-12">
                    <p className="text-lg text-gray-500 dark:text-gray-400">
                      {error}
                    </p>
                  </div>
                ) : salons.length > 0 ? (
                  <motion.div
                    variants={containerVariants}
                    initial="hidden"
                    animate="visible"
                    className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6"
                  >
                    {salonBentoItems.map((item, index) => (
                      <motion.div
                        key={index}
                        variants={itemVariants}
                        className={`relative group ${item.colSpan === 2 ? 'md:col-span-2' : ''}`}
                      >
                        <Link href={item.href} className="block">
                          <div className="relative aspect-[4/3] rounded-lg overflow-hidden">
                            {/* Image */}
                            <Image
                              src={item.image}
                              alt={item.title}
                              fill
                              className="object-cover transition-transform duration-300 group-hover:scale-105"
                            />
                            
                            {/* Overlay */}
                            <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-black/30 to-transparent" />
                            
                            {/* Features badges */}
                            {item.features && item.features.length > 0 && (
                              <div className="absolute top-3 right-3 flex flex-wrap gap-2 justify-end max-w-[70%]">
                                {item.features.map((feature, idx) => (
                                  <Badge
                                    key={idx}
                                    variant="secondary"
                                    className="bg-black/50 text-white border-white/20 backdrop-blur-sm"
                                  >
                                    {feature}
                                  </Badge>
                                ))}
                              </div>
                            )}

                            {/* Content */}
                            <div className="absolute inset-x-0 bottom-0 p-4">
                              <h3 className="text-lg font-semibold text-white mb-1">{item.title}</h3>
                              <p className="text-sm text-white/90 line-clamp-2 mb-2">{item.description}</p>
                              
                              <div className="flex flex-col gap-2 text-sm text-white/80">
                                <div className="flex items-center gap-1.5">
                                  <ClockIcon className="h-4 w-4 flex-shrink-0" />
                                  <span className="text-[13px] leading-tight">{item.tags[0]}</span>
                                </div>
                                <div className="flex items-center gap-1.5">
                                  <MapPinIcon className="h-4 w-4 flex-shrink-0" />
                                  <span>{item.tags[1]}</span>
                                </div>
                              </div>
                            </div>
                          </div>
                        </Link>
                      </motion.div>
                    ))}
                  </motion.div>
                ) : (
                  <div className="text-center py-12">
                    <p className="text-lg text-gray-500 dark:text-gray-400">
                      Салоны не найдены
                    </p>
                  </div>
                )}
              </div>
            </div>
          </div>
        </section>
      </main>
      
      <footer className="w-full py-12 md:py-20 border-t border-border dark:border-white/10">
        <div className="container px-4 md:px-6">
          <div className="grid grid-cols-1 md:grid-cols-3 lg:grid-cols-4 gap-10">
            <div className="space-y-4">
              <h3 className="text-xl font-medium text-foreground dark:text-white">{settings.projectName || "Lumi"}</h3>
              <p className="text-base text-muted-foreground dark:text-gray-400">
                {settings.footerDescription || "Салон красоты, где каждый клиент чувствует себя особенным."}
              </p>
            </div>
            
            <div className="space-y-4">
              <h3 className="text-xl font-medium text-foreground dark:text-white">Навигация</h3>
              <ul className="space-y-3 text-base">
                <li><Link href="/" className="text-muted-foreground dark:text-gray-400 hover:text-primary transition-colors">Главная</Link></li>
                <li><Link href="/services" className="text-muted-foreground dark:text-gray-400 hover:text-primary transition-colors">Услуги</Link></li>
                <li><Link href="/masters" className="text-muted-foreground dark:text-gray-400 hover:text-primary transition-colors">Мастера</Link></li>
                <li><Link href="/booking" className="text-muted-foreground dark:text-gray-400 hover:text-primary transition-colors">Запись</Link></li>
                <li><Link href="/contacts" className="text-muted-foreground dark:text-gray-400 hover:text-primary transition-colors">Контакты</Link></li>
              </ul>
            </div>
            
            <div className="space-y-4">
              <h3 className="text-xl font-medium text-foreground dark:text-white">Контакты</h3>
              <ul className="space-y-3 text-base">
                <li className="flex items-center text-muted-foreground dark:text-gray-400">
                  <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="h-5 w-5 mr-3 text-primary"><path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z"></path></svg>
                  <span>{settings.footerPhone || "+7 (999) 123-45-67"}</span>
                </li>
                <li className="flex items-center text-muted-foreground dark:text-gray-400">
                  <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="h-5 w-5 mr-3 text-primary"><path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z"></path><polyline points="22,6 12,13 2,6"></polyline></svg>
                  <span>{settings.footerEmail || "info@beautysalon.ru"}</span>
                </li>
                <li className="flex items-center text-muted-foreground dark:text-gray-400">
                  <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="h-5 w-5 mr-3 text-primary"><path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"></path><circle cx="12" cy="10" r="3"></circle></svg>
                  <span>{settings.footerAddress || "г. Москва, ул. Примерная, д. 123"}</span>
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
                <Link href={settings.footerVkLink || "https://vk.com"} className="text-muted-foreground dark:text-gray-400 hover:text-primary transition-colors" aria-label="VK">
                  <svg className="h-6 w-6" fill="currentColor" viewBox="0 0 24 24" aria-hidden="true"><path d="M15.684 0H8.316C1.592 0 0 1.592 0 8.316v7.368C0 22.408 1.592 24 8.316 24h7.368C22.408 24 24 22.408 24 15.684V8.316C24 1.592 22.408 0 15.684 0zm3.692 16.615h-1.616c-.607 0-.794-.583-1.901-1.742-1.058-1.008-1.497-.917-1.718-.917-.36 0-.463.102-.463.61v1.591c0 .422-.126.591-1.171.591-1.729 0-3.622-1.082-4.943-3.032-2.009-2.863-2.531-5.036-2.531-5.513 0-.309.102-.591.61-.591h1.615c.455 0 .627.205.805.69.9 2.607 2.4 4.872 3.06 4.872.232 0 .335-.103.335-.669v-2.607c-.052-.98-.584-1.075-.584-1.422 0-.23.183-.46.487-.46h2.531c.36 0 .463.256.463.69v3.514c0 .36.154.488.257.488.232 0 .411-.128.822-.54 1.293-1.498 2.168-3.798 2.168-3.798.103-.256.308-.487.771-.487h1.616c.514 0 .617.257.514.69-.206.977-2.225 3.928-2.225 3.928-.171.283-.232.412 0 .72.18.231.772.72 1.159 1.159.77.77 1.39 1.412 1.543 1.853.206.462 0 .719-.488.719l.003-.003z" /></svg>
                </Link>
                <Link href={settings.footerInstagramLink || "https://instagram.com"} className="text-muted-foreground dark:text-gray-400 hover:text-primary transition-colors" aria-label="Instagram">
                  <svg className="h-6 w-6" fill="currentColor" viewBox="0 0 24 24" aria-hidden="true"><path fillRule="evenodd" d="M12.315 2c2.43 0 2.784.013 3.808.06 1.064.049 1.791.218 2.427.465a4.902 4.902 0 011.772 1.153 4.902 4.902 0 011.153 1.772c.247.636.416 1.363.465 2.427.048 1.067.06 1.407.06 4.123v.08c0 2.643-.012 2.987-.06 4.043-.049 1.064-.218 1.791-.465 2.427a4.902 4.902 0 01-1.153 1.772 4.902 4.902 0 01-1.772 1.153c-.636.247-1.363.416-2.427.465-1.067.048-1.407.06-4.123.06h-.08c-2.643 0-2.987-.012-4.043-.06-1.064-.049-1.791-.218-2.427-.465a4.902 4.902 0 01-1.772-1.153 4.902 4.902 0 01-1.153-1.772c-.247-.636-.416-1.363-.465-2.427-.047-1.024-.06-1.379-.06-3.808v-.63c0-2.43.013-2.784.06-3.808.049-1.064.218-1.791.465-2.427a4.902 4.902 0 011.153-1.772A4.902 4.902 0 015.45 2.525c.636-.247 1.363-.416 2.427-.465C8.901 2.013 9.256 2 11.685 2h.63zm-.081 1.802h-.468c-2.456 0-2.784.011-3.807.058-.975.045-1.504.207-1.857.344-.467.182-.8.398-1.15.748-.35.35-.566.683-.748 1.15-.137.353-.3.882-.344 1.857-.047 1.023-.058 1.351-.058 3.807v.468c0 2.456.011 2.784.058 3.807.045.975.207 1.504.344 1.857.182.466.399.8.748 1.15.35.35.683.566 1.15.748.353.137.882.3 1.857.344 1.054.048 1.37.058 4.041.058h.08c2.597 0 2.917-.01 3.96-.058.976-.045 1.505-.207 1.858-.344.466-.182.8-.398 1.15-.748.35-.35.566-.683.748-1.15.137-.353.3-.882.344-1.857.048-1.055.058-1.37.058-4.041v-.08c0-2.597-.01-2.917-.058-3.96-.045-.976-.207-1.505-.344-1.858a3.097 3.097 0 00-.748-1.15 3.098 3.098 0 00-1.15-.748c-.353-.137-.882-.3-1.857-.344-1.023-.047-1.351-.058-3.807-.058zM12 6.865a5.135 5.135 0 110 10.27 5.135 5.135 0 010-10.27zm0 1.802a3.333 3.333 0 100 6.666 3.333 3.333 0 000-6.666zm5.338-3.205a1.2 1.2 0 110 2.4 1.2 1.2 0 010-2.4z" clipRule="evenodd" /></svg>
                </Link>
                <Link href={settings.footerTelegramLink || "https://t.me/beauty_salon"} className="text-muted-foreground dark:text-gray-400 hover:text-primary transition-colors" aria-label="Telegram">
                  <svg className="h-6 w-6" fill="currentColor" viewBox="0 0 24 24" aria-hidden="true"><path d="M11.944 0A12 12 0 0 0 0 12a12 12 0 0 0 12 12 12 12 0 0 0 12-12A12 12 0 0 0 12 0a12 12 0 0 0-.056 0zm4.962 7.224c.1-.002.321.023.325.14a.506.506 0 0 1 .171.325c.016.093.036.306.02.472-.18 1.898-.962 6.502-1.36 8.627-.168.9-.499 1.201-.82 1.23-.696.065-1.225-.46-1.9-.902-1.056-.693-1.653-1.124-2.678-1.8-1.185-.78-.417-1.21.258-1.91.177-.184 3.247-2.977 3.307-3.23.007-.032.014-.15-.056-.212s-.174-.041-.249-.024c-.106.024-1.793 1.14-5.061 3.345-.48.33-.913.49-1.302.48-.428-.008-1.252-.245-1.865-.447-.752-.245-1.349-.374-1.297-.789.027-.216.325-.437.893-.663 3.498-1.524 5.83-2.529 6.998-3.014 3.332-1.386 4.025-1.627 4.476-1.635z"/></svg>
                </Link>
              </div>
            </div>
          </div>
          
          <div className="mt-16 pt-8 border-t border-border dark:border-white/10">
            <div className="flex flex-col md:flex-row justify-between items-center gap-6">
              <p className="text-base text-muted-foreground dark:text-gray-500">
                &copy; {new Date().getFullYear()} {settings.organizationName || settings.projectName || "Lumi"}. ИНН: {settings.inn}. Все <span onClick={toggleEasterEgg} style={{ cursor: 'default' }}>права</span> защищены.
              </p>
              <div className="flex items-center gap-6">
                <Link href="/privacy" className="text-sm text-muted-foreground dark:text-gray-400 hover:text-primary transition-colors">Политика конфиденциальности</Link>
                <Link href="/terms" className="text-sm text-muted-foreground dark:text-gray-400 hover:text-primary transition-colors">Условия использования</Link>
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