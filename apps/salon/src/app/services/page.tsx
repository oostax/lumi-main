"use client";

// @ts-nocheck - отключаем проверку типов для этого файла
import { useEffect, useState, useRef, useCallback, useMemo } from "react";
import { Header } from "@/components/header";
import { Button } from "@/components/ui/button";
import Link from "next/link";
import { motion, AnimatePresence } from "framer-motion";
import { Card, CardContent, CardFooter, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { AnimatedBadge } from "@/components/ui/animated-badge";
import { Clock, CreditCard, Filter, Search, Scissors, Star, CalendarIcon } from "lucide-react";
import Image from "next/image";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Input } from "@/components/ui/input";
import { ScrollArea } from "@/components/ui/scroll-area";
import { ServiceCard } from "@/components/service-card";
import { logger } from "@/lib/logger";
import { useSiteSettings } from "@/components/site-settings-provider";
import { IconDisplay } from "@/components/admin/icon-selector";
import { BentoGrid } from "@/components/ui/bento-grid";
import { SparklesCore } from "@/components/ui/sparkles";

interface Service {
  id: string;
  name: string;
  description?: string | null;
  duration: number;
  price: number;
  image?: string | null;
  category?: {
    id: string;
    name: string;
    iconName?: string | null;
  } | null;
}

interface ServiceCategory {
  id: string;
  name: string;
  description?: string | null;
  _count__services: number;
  iconName?: string | null;
}

export default function ServicesPage() {
  const [services, setServices] = useState<Service[]>([]);
  const [categories, setCategories] = useState<ServiceCategory[]>([]);
  const [activeCategory, setActiveCategory] = useState<string | null>('all');
  const [isLoading, setIsLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");
  const [projectName, setProjectName] = useState("");
  const [badgeText, setBadgeText] = useState("Наши услуги");
  const [pageTitle, setPageTitle] = useState("Услуги");
  const [pageSubtitle, setPageSubtitle] = useState("Выберите услугу и запишитесь на процедуру в удобное для вас время");
  
  // Получаем настройки из провайдера
  const { settings } = useSiteSettings();
  
  // UseEffect для применения настроек
  useEffect(() => {
    if (settings) {
      setBadgeText(settings.servicesBadgeText || "Наши услуги");
      setPageTitle(settings.servicesTitle || "Услуги");
      setPageSubtitle(settings.servicesSubtitle || "Выберите услугу и запишитесь на процедуру в удобное для вас время");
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

  // Настройка аудио для пасхального яйца
  useEffect(() => {
    if (audioRef.current) {
      audioRef.current.addEventListener('ended', handleAudioEnd);
    }
    
    // Очистка при размонтировании
    return () => {
      if (audioRef.current) {
        audioRef.current.removeEventListener('ended', handleAudioEnd);
      }
      
      if (animationRef.current !== null) {
        cancelAnimationFrame(animationRef.current);
        animationRef.current = null;
      }
      
      window.removeEventListener('resize', handleResize);
    };
  }, [handleAudioEnd]);

  // Обработчик изменения размера окна
  const handleResize = () => {
    // Если пасхальное яйцо активно, корректируем позицию
    if (showEasterEgg) {
      const gifWidth = window.innerWidth > 768 ? 450 : 300;
      const gifHeight = gifWidth;
      
      setPosition(prevPos => ({
        x: Math.min(prevPos.x, window.innerWidth - gifWidth),
        y: Math.min(prevPos.y, window.innerHeight - gifHeight)
      }));
    }
  };

  // Добавляем обработчик изменения размера окна
  useEffect(() => {
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, [showEasterEgg]);

  // Загрузка данных услуг и категорий
  useEffect(() => {
    const fetchData = async () => {
      setIsLoading(true);
      try {
        // Загружаем услуги из публичного API
        const servicesResponse = await fetch('/api/services/public');
        // Загружаем категории услуг
        const categoriesResponse = await fetch('/api/service-categories');
        
        if (servicesResponse.ok && categoriesResponse.ok) {
          const servicesData = await servicesResponse.json();
          const categoriesData = await categoriesResponse.json();
          
          // Проверяем структуру данных и извлекаем массив услуг
          if (Array.isArray(servicesData)) {
          setServices(servicesData);
          } else if (servicesData && Array.isArray(servicesData.services)) {
            setServices(servicesData.services);
          } else if (servicesData && Array.isArray(servicesData.data)) {
            setServices(servicesData.data);
          } else {
            console.error("Unexpected services data structure:", servicesData);
            setServices([]);
          }
          
          // Обработка данных категорий
          if (Array.isArray(categoriesData)) {
            setCategories(categoriesData);
          } else if (categoriesData && Array.isArray(categoriesData.categories)) {
            setCategories(categoriesData.categories);
          } else if (categoriesData && Array.isArray(categoriesData.data)) {
            setCategories(categoriesData.data);
          } else {
            console.error("Unexpected categories data structure:", categoriesData);
            setCategories([]);
          }
        }
      } catch (error) {
        console.error("Error fetching data:", error);
        setServices([]);
        setCategories([]);
      } finally {
        setIsLoading(false);
      }
    };
    
    fetchData();
  }, []);

  // Обработка хеша URL для выбора категории услуг
  useEffect(() => {
    if (typeof window !== 'undefined' && !isLoading && categories.length > 0) {
      const hash = window.location.hash.toLowerCase().replace('#', '');
      if (hash) {
        // Поиск категории по имени в URL
        const category = categories.find(
          cat => cat.name.toLowerCase() === hash || 
                 cat.name.toLowerCase().replace(/\s+/g, '-') === hash
        );
        
        if (category) {
          if (process.env.NODE_ENV === 'development') {
            logger.debug(`Активирована категория из URL: ${category.name} (${category.id})`);
          }
          
          setActiveCategory(category.id);
        }
      }
    }
  }, [categories, isLoading]);

  // Функция для получения категорий услуг
  const getCategoryNames = () => {
    const categoryNames: string[] = [];
    
    // Проверяем, что services является массивом перед вызовом forEach
    if (Array.isArray(services)) {
      services.forEach(service => {
        if (service.category && service.category.name) {
          categoryNames.push(service.category.name);
        }
      });
    }
    
    return categoryNames;
  };

  // Filter services based on active category and search query
  const filteredServices = Array.isArray(services) ? services.filter(service => {
    const matchesCategory = activeCategory === 'all' || service.category?.id === activeCategory;
    const matchesSearch = searchQuery === "" || 
      service.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (service.description && service.description.toLowerCase().includes(searchQuery.toLowerCase()));
    
    return matchesCategory && matchesSearch;
  }) : [];

  // Transform services into BentoGrid items format
  const serviceBentoItems = filteredServices.map((service, index) => ({
    title: service.name,
    description: service.description || `${service.duration} минут`,
    icon: service.category && service.category.iconName ? 
      <IconDisplay name={service.category.iconName} className="h-6 w-6 text-primary" /> :
      <Scissors className="h-6 w-6 text-primary" />,
    status: service.category?.name || "Услуга",
    price: `${service.price} ₽`,
    tags: [
      `${service.duration} минут`,
    ],
    meta: `${service.category?.name || 'Без категории'}`,
    cta: "Записаться →",
    colSpan: index % 3 === 0 ? 2 : 1, // Every third item spans 2 columns
    hasPersistentHover: index % 3 === 0,
    href: `/booking?service=${service.id}`,
    image: service.image || undefined
  }));

  // Логирование для отладки
  if (process.env.NODE_ENV === 'development') {
    logger.debug("ActiveCategory:", activeCategory);
    logger.debug("Services count:", Array.isArray(services) ? services.length : 0);
    logger.debug("Filtered services count:", filteredServices.length);
  }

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

  return (
    <div className="flex flex-col min-h-screen bg-background">
      <Header />
      
      <main className="flex-1 relative bg-background pb-4">
        <SparklesCore 
          className="absolute inset-0 z-0"
          id="services-sparkles"
          background="transparent"
          particleColor="rgba(150, 150, 150, 0.1)"
          particleDensity={20}
          speed={0.6}
          minSize={0.3}
          maxSize={1.0}
        />
        {/* Hero Section */}
        <section className="w-full pt-24 md:pt-32 lg:pt-32 relative">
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

        {/* Filters and Services Grid Container */}
        <div className="container px-4 md:px-6 relative z-10">
          <div className="max-w-[1200px] mx-auto">
            {/* Filters Section */}
            <section className="w-full py-6 md:py-12">
              <div className="flex flex-col md:flex-row gap-4 items-center justify-between mb-8">
                <div className="flex-none w-full md:w-64">
                <div className="relative">
                    <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-gray-500 dark:text-gray-400" />
                  <Input
                      type="search"
                    placeholder="Поиск услуг..."
                      className="pl-8"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                  />
                </div>
          </div>
                
                <ScrollArea className="w-full">
                  <Tabs defaultValue="all" className="w-full">
                    <TabsList className="flex flex-wrap justify-start h-auto items-center rounded-lg bg-muted p-1 text-muted-foreground">
                      <TabsTrigger
                        value="all"
                        className={`inline-flex items-center justify-center whitespace-nowrap rounded-md px-3 py-1.5 text-sm font-medium ring-offset-background transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50 ${
                          activeCategory === 'all'
                            ? 'bg-background text-foreground shadow'
                            : 'hover:bg-background/50'
                        }`}
                    onClick={() => setActiveCategory('all')}
                  >
                    Все услуги
                      </TabsTrigger>
                  {Array.isArray(categories) ? categories.map((category) => (
                        <TabsTrigger
                      key={category.id}
                          value={category.id}
                          className={`inline-flex items-center justify-center whitespace-nowrap rounded-md px-3 py-1.5 text-sm font-medium ring-offset-background transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50 ${
                            activeCategory === category.id
                              ? 'bg-background text-foreground shadow'
                              : 'hover:bg-background/50'
                          }`}
                      onClick={() => setActiveCategory(category.id)}
                    >
                      {category.name}
                        </TabsTrigger>
                  )) : null}
                    </TabsList>
                  </Tabs>
              </ScrollArea>
          </div>
        </section>
        
            {/* Services Grid */}
            <div className="relative">
            {isLoading ? (
                <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                  {Array(8).fill(0).map((_, i) => (
                    <Card key={i} className="h-[300px] animate-pulse">
                      <CardHeader className="h-48 bg-gray-200 dark:bg-gray-800"></CardHeader>
                      <CardContent className="space-y-2">
                        <div className="h-4 w-3/4 bg-gray-200 dark:bg-gray-800 rounded"></div>
                        <div className="h-4 w-1/2 bg-gray-200 dark:bg-gray-800 rounded"></div>
                      </CardContent>
                    </Card>
                      ))}
                    </div>
              ) : filteredServices.length > 0 ? (
                <div className="relative min-h-[400px]">
                  <BentoGrid items={serviceBentoItems} />
                </div>
              ) : (
                <div className="text-center py-12">
                  <p className="text-lg text-gray-500 dark:text-gray-400">
                    По вашему запросу ничего не найдено
                  </p>
                  <Button 
                    variant="outline" 
                    className="mt-4"
                    onClick={() => {
                      setSearchQuery('');
                      setActiveCategory('all');
                    }}
                  >
                    Сбросить фильтры
                                </Button>
                              </div>
            )}
          </div>
          </div>
        </div>
      </main>
      
      <footer className="w-full py-12 md:py-20 border-t border-border dark:border-white/10 relative z-10">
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
                <li><Link href="/stylists" className="text-muted-foreground dark:text-gray-400 hover:text-primary transition-colors">Мастера</Link></li>
                <li><Link href="/booking" className="text-muted-foreground dark:text-gray-400 hover:text-primary transition-colors">Запись</Link></li>
                <li><Link href="/contacts" className="text-muted-foreground dark:text-gray-400 hover:text-primary transition-colors">Контакты</Link></li>
              </ul>
            </div>
            <div className="space-y-4">
              <h3 className="text-xl font-medium text-foreground dark:text-white">Контакты</h3>
              <ul className="space-y-3 text-base">
                <li className="flex items-center text-muted-foreground dark:text-gray-400">
                  <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="h-5 w-5 mr-3 text-primary">
                    <path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z"></path>
                  </svg>
                  <span>{settings.footerPhone || "+7 (999) 123-45-64"}</span>
                </li>
                <li className="flex items-center text-muted-foreground dark:text-gray-400">
                  <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="h-5 w-5 mr-3 text-primary">
                    <path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z"></path>
                    <polyline points="22,6 12,13 2,6"></polyline>
                  </svg>
                  <span>{settings.footerEmail || "info@beautysalon.ru"}</span>
                </li>
                <li className="flex items-center text-muted-foreground dark:text-gray-400">
                  <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="h-5 w-5 mr-3 text-primary">
                    <path d="M20 10c0 4.993-5.539 10.193-7.399 11.799a1 1 0 0 1-1.202 0C9.539 20.193 4 14.993 4 10a8 8 0 0 1 16 0"></path>
                    <circle cx="12" cy="10" r="3"></circle>
                  </svg>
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
                  <svg className="h-6 w-6" fill="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                    <path d="M15.684 0H8.316C1.592 0 0 1.592 0 8.316v7.368C0 22.408 1.592 24 8.316 24h7.368C22.408 24 24 22.408 24 15.684V8.316C24 1.592 22.408 0 15.684 0zm3.692 16.615h-1.616c-.607 0-.794-.583-1.901-1.742-1.058-1.008-1.497-.917-1.718-.917-.36 0-.463.102-.463.61v1.591c0 .422-.126.591-1.171.591-1.729 0-3.622-1.082-4.943-3.032-2.009-2.863-2.531-5.036-2.531-5.513 0-.309.102-.591.61-.591h1.615c.455 0 .627.205.805.69.9 2.607 2.4 4.872 3.06 4.872.232 0 .335-.103.335-.669v-2.607c-.052-.98-.584-1.075-.584-1.422 0-.23.183-.46.487-.46h2.531c.36 0 .463.256.463.69v3.514c0 .36.154.488.257.488.232 0 .411-.128.822-.54 1.293-1.498 2.168-3.798 2.168-3.798.103-.256.308-.487.771-.487h1.616c.514 0 .617.257.514.69-.206.977-2.225 3.928-2.225 3.928-.171.283-.232.412 0 .72.18.231.772.72 1.159 1.159.77.77 1.39 1.412 1.543 1.853.206.462 0 .719-.488.719l.003-.003z" />
                  </svg>
                </Link>
                <Link href={(settings.footerInstagramLink || "https://instagram.com") as string} className="text-muted-foreground dark:text-gray-400 hover:text-primary transition-colors" aria-label="Instagram">
                  <svg className="h-6 w-6" fill="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                    <path fillRule="evenodd" d="M12.315 2c2.43 0 2.784.013 3.808.06 1.064.049 1.791.218 2.427.465a4.902 4.902 0 011.772 1.153 4.902 4.902 0 011.153 1.772c.247.636.416 1.363.465 2.427.048 1.067.06 1.407.06 4.123v.08c0 2.643-.012 2.987-.06 4.043-.049 1.064-.218 1.791-.465 2.427a4.902 4.902 0 01-1.153 1.772 4.902 4.902 0 01-1.772 1.153c-.636.247-1.363.416-2.427.465-1.067.048-1.407.06-4.123.06h-.08c-2.643 0-2.987-.012-4.043-.06-1.064-.049-1.791-.218-2.427-.465a4.902 4.902 0 01-1.772-1.153 4.902 4.902 0 01-1.153-1.772c-.247-.636-.416-1.363-.465-2.427-.047-1.024-.06-1.379-.06-3.808v-.63c0-2.43.013-2.784.06-3.808.049-1.064.218-1.791.465-2.427a4.902 4.902 0 011.153-1.772A4.902 4.902 0 015.45 2.525c.636-.247 1.363-.416 2.427-.465C8.901 2.013 9.256 2 11.685 2h.63zm-.081 1.802h-.468c-2.456 0-2.784.011-3.807.058-.975.045-1.504.207-1.857.344-.467.182-.8.398-1.15.748-.35.35-.566.683-.748 1.15-.137.353-.3.882-.344 1.857-.047 1.023-.058 1.351-.058 3.807v.468c0 2.456.011 2.784.058 3.807.045.975.207 1.504.344 1.857.182.466.399.8.748 1.15.35.35.683.566 1.15.748.353.137.882.3 1.857.344 1.054.048 1.37.058 4.041.058h.08c2.597 0 2.917-.01 3.96-.058.976-.045 1.505-.207 1.858-.344.466-.182.8-.398 1.15-.748.35-.35.566-.683.748-1.15.137-.353.3-.882.344-1.857.048-1.055.058-1.37.058-4.041v-.08c0-2.597-.01-2.917-.058-3.96-.045-.976-.207-1.505-.344-1.858a3.097 3.097 0 00-.748-1.15 3.098 3.098 0 00-1.15-.748c-.353-.137-.882-.3-1.857-.344-1.023-.047-1.351-.058-3.807-.058zM12 6.865a5.135 5.135 0 110 10.27 5.135 5.135 0 010-10.27zm0 1.802a3.333 3.333 0 100 6.666 3.333 3.333 0 000-6.666zm5.338-3.205a1.2 1.2 0 110 2.4 1.2 1.2 0 010-2.4z" clipRule="evenodd" />
                  </svg>
                </Link>
                <Link href={(settings.footerTelegramLink || "https://t.me/beauty_salon") as string} className="text-muted-foreground dark:text-gray-400 hover:text-primary transition-colors" aria-label="Telegram">
                  <svg className="h-6 w-6" fill="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                    <path d="M11.944 0A12 12 0 0 0 0 12a12 12 0 0 0 12 12 12 12 0 0 0 12-12A12 12 0 0 0 12 0a12 12 0 0 0-.056 0zm4.962 7.224c.1-.002.321.023.325.14a.506.506 0 0 1 .171.325c.016.093.036.306.02.472-.18 1.898-.962 6.502-1.36 8.627-.168.9-.499 1.201-.82 1.23-.696.065-1.225-.46-1.9-.902-1.056-.693-1.653-1.124-2.678-1.8-1.185-.78-.417-1.21.258-1.91.177-.184 3.247-2.977 3.307-3.23.007-.032.014-.15-.056-.212s-.174-.041-.249-.024c-.106.024-1.793 1.14-5.061 3.345-.48.33-.913.49-1.302.48-.428-.008-1.252-.245-1.865-.447-.752-.245-1.349-.374-1.297-.789.027-.216.325-.437.893-.663 3.498-1.524 5.83-2.529 6.998-3.014 3.332-1.386 4.025-1.627 4.476-1.635z" />
                  </svg>
                </Link>
              </div>
            </div>
          </div>
          
          <div className="mt-12 pt-8 border-t border-border dark:border-white/10">
            <div className="flex flex-col md:flex-row justify-between items-center gap-6">
              <p className="text-base text-muted-foreground dark:text-gray-500">
                &copy; {new Date().getFullYear()} {settings.organizationName || settings.projectName || "Lumi"}. ИНН: {settings.inn}. Все <span onClick={toggleEasterEgg} style={{ cursor: 'default' }}>права</span> защищены.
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