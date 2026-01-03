"use client";

// @ts-nocheck - отключаем проверку типов для этого файла
import { useState, useEffect, useRef, useCallback } from "react";
import { StarIcon, MessageSquareIcon, ThumbsUpIcon, UserIcon, CalendarIcon, ShieldCheckIcon } from "lucide-react";
import Link from "next/link";
import { motion, AnimatePresence } from "framer-motion";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardFooter,
} from "@/components/ui/card";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { useToast } from "@/components/ui/use-toast";
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Header } from "@/components/header";
import Image from "next/image";

// Define interfaces for the Review and related objects
interface Salon {
  id: string;
  name: string;
  address?: string;
}

interface Employee {
  id: string;
  name: string;
  position?: string;
  salon?: Salon;
}

interface Review {
  id: string;
  authorName: string;
  content: string;
  rating: number;
  createdAt: string;
  status: string;
  employee?: Employee;
}

// Define interface for Settings
interface SiteSettings {
  projectName?: string;
  organizationName?: string;
  footerDescription?: string;
  footerPhone?: string;
  footerEmail?: string;
  footerAddress?: string;
  footerWorkHours?: string;
  footerWeekendHours?: string;
  footerVkLink?: string;
  footerInstagramLink?: string;
  footerTelegramLink?: string;
  inn?: string;
}

export default function ReviewsPage() {
  const [reviews, setReviews] = useState<Review[]>([]);
  const [reviewStats, setReviewStats] = useState({ totalReviews: 0, averageRating: 5.0 });
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState("all");
  const [sortOption, setSortOption] = useState("date-desc");
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(true);
  const pageSize = 9;
  const { toast } = useToast();
  
  // Состояние для настроек сайта и пасхального яйца
  const [settings, setSettings] = useState<SiteSettings>({});
  const [defaultSettings, setDefaultSettings] = useState({
    projectName: "Lumi",
    footerDescription: "Салон красоты, где каждый клиент чувствует себя особенным.",
    footerPhone: "+7 (999) 123-45-64",
    footerEmail: "info@beautysalon.ru",
    footerAddress: "г. Москва, ул. Примерная, д. 12",
    footerWorkHours: "Пн-Пт: 9:00 - 21:00",
    footerWeekendHours: "Сб-Вс: 10:00 - 20:00",
    footerVkLink: "https://vk.com",
    footerInstagramLink: "https://instagram.com",
    footerTelegramLink: "https://t.me/beauty_salon"
  });
  
  // Состояние для пасхального яйца
  const [showEasterEgg, setShowEasterEgg] = useState(false);
  const [position, setPosition] = useState({ x: 50, y: 50 });
  const audioRef = useRef<HTMLAudioElement>(null);
  const directionRef = useRef({ x: 1, y: 1 });
  const animationRef = useRef<number | null>(null);
  
  // Загрузка настроек сайта
  const loadSettings = () => {
    try {
      // Пытаемся загрузить настройки из localStorage
      const storedSettings = localStorage.getItem('homepageSettings');
      if (storedSettings) {
        const parsedSettings = JSON.parse(storedSettings) as SiteSettings;
        setSettings(parsedSettings);
      }
    } catch (error) {
      console.error("Failed to load settings:", error);
    }
  };
  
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
  
  // Эффект для загрузки настроек и настройки пасхального яйца
  useEffect(() => {
    loadSettings();
    
    // Настройка аудио для пасхального яйца
    if (audioRef.current) {
      audioRef.current.addEventListener('ended', handleAudioEnd);
    }
    
    // Обработчик изменения размера окна
    const handleResize = () => {
      if (position.x > window.innerWidth - 200) {
        setPosition(prev => ({ ...prev, x: window.innerWidth - 200 }));
      }
      if (position.y > window.innerHeight - 200) {
        setPosition(prev => ({ ...prev, y: window.innerHeight - 200 }));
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
      }
    };
  }, [handleAudioEnd]);
  
  // Загрузка отзывов с учетом фильтрации и сортировки
  const loadReviews = async (reset = false) => {
    try {
      if (reset) {
        setLoading(true);
        setPage(1);
        setReviews([]);
      } else {
        setLoading(true);
      }
      
      const currentPage = reset ? 1 : page;
      
      // Формируем параметры запроса
      const params = new URLSearchParams({
        limit: pageSize.toString(),
        page: currentPage.toString(),
        sort: sortOption
      });
      
      // Добавляем фильтр по рейтингу, если он есть
      if (filter !== "all") {
        params.append("rating", filter);
      }
      
      const response = await fetch(`/api/reviews?${params.toString()}`);
      
      if (response.ok) {
        const data = await response.json();
        
        // Дополнительная фильтрация на клиенте - показываем только одобренные отзывы
        const filteredReviews = Array.isArray(data.reviews) 
          ? data.reviews.filter((item: any) => item && typeof item === 'object' && item.status === "APPROVED") as Review[]
          : [];
        
        // Удаляем дубликаты отзывов по ID
        const uniqueReviews = filteredReviews.reduce((acc: Review[], current: Review) => {
          const exists = acc.find((item) => item.id === current.id);
          if (!exists) {
            acc.push(current);
          }
          return acc;
        }, []);
        
        if (reset) {
          setReviews(uniqueReviews);
        } else {
          // При догрузке также убираем дубликаты среди всех отзывов
          setReviews(prev => {
            const combined = [...prev, ...uniqueReviews];
            return combined.filter((review, index, self) => 
              index === self.findIndex((r) => r.id === review.id)
            );
          });
        }
        
        setReviewStats(data.stats || { totalReviews: 0, averageRating: 5.0 });
        setHasMore((uniqueReviews).length === pageSize);
      } else {
        console.error("Failed to load reviews:", response.statusText);
        toast({
          title: "Ошибка",
          description: "Не удалось загрузить отзывы. Пожалуйста, попробуйте позже.",
          variant: "destructive"
        });
      }
    } catch (error) {
      console.error("Error loading reviews:", error);
      toast({
        title: "Ошибка",
        description: "Произошла ошибка при загрузке отзывов.",
        variant: "destructive"
      });
    } finally {
      setLoading(false);
    }
  };
  
  // Обработчики изменения фильтров
  const handleFilterChange = (value: string) => {
    setFilter(value);
  };
  
  const handleSortChange = (value: string) => {
    setSortOption(value);
  };
  
  // Загрузка следующей страницы
  const loadMore = () => {
    setPage(prev => prev + 1);
  };
  
  // Применяем фильтры при их изменении
  useEffect(() => {
    loadReviews(true);
  }, [filter, sortOption]);
  
  // Загружаем новую страницу при изменении номера страницы
  useEffect(() => {
    if (page > 1) {
      loadReviews();
    }
  }, [page]);
  
  // Первоначальная загрузка
  useEffect(() => {
    loadReviews();
  }, []);
  
  // Функция для правильного склонения слова "отзыв"
  function wordEnding(number: number, words: [string, string, string]): string {
    const cases = [2, 0, 1, 1, 1, 2];
    return words[(number % 100 > 4 && number % 100 < 20) ? 2 : cases[Math.min(number % 10, 5)]];
  }

  const getInitials = (name: string) => {
    return name.split(" ").map(part => part[0]).join("").toUpperCase();
  };

  const getRatingColor = (rating: number) => {
    if (rating >= 4.5) return "bg-green-100 dark:bg-green-900/30 text-green-800 dark:text-green-300";
    if (rating >= 3.5) return "bg-emerald-100 dark:bg-emerald-900/30 text-emerald-800 dark:text-emerald-300";
    if (rating >= 2.5) return "bg-amber-100 dark:bg-amber-900/30 text-amber-800 dark:text-amber-300";
    if (rating >= 1.5) return "bg-orange-100 dark:bg-orange-900/30 text-orange-800 dark:text-orange-300";
    return "bg-red-100 dark:bg-red-900/30 text-red-800 dark:text-red-300";
  };
  
  return (
    <div className="min-h-screen flex flex-col">
      <Header />
      <main className="flex-1 flex flex-col">
        {/* Hero section with stats */}
        <section className="relative overflow-hidden bg-gradient-to-br from-background via-background/95 to-background/90 dark:from-background dark:via-background/95 dark:to-background/90 py-16 md:py-24">
          <div className="absolute inset-0 bg-grid-pattern-light/[0.03] dark:bg-grid-pattern-dark/[0.03]"></div>
          <div className="container relative px-4 md:px-6 mx-auto">
            <motion.div 
              className="max-w-3xl mx-auto text-center space-y-6"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.6 }}
            >
              <Badge className="px-3.5 py-1.5 text-sm font-medium mb-2" variant="secondary">
                Впечатления клиентов
              </Badge>
              <h1 className="text-4xl md:text-5xl lg:text-6xl font-bold tracking-tight bg-clip-text text-transparent bg-gradient-to-r from-foreground to-foreground/80 dark:from-white dark:to-white/80">
                Отзывы наших клиентов
              </h1>
              <p className="text-lg md:text-xl text-muted-foreground dark:text-gray-400 max-w-2xl mx-auto">
                Узнайте, что говорят о нас клиенты, которые уже испытали качество наших услуг и остались довольны результатом
              </p>
              
              <motion.div 
                className="flex flex-wrap items-center justify-center gap-4 mt-8"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ delay: 0.3, duration: 0.6 }}
              >
                <div className="flex items-center justify-center px-6 py-4 rounded-xl bg-card/40 dark:bg-card/20 backdrop-blur border border-border/50 dark:border-border/30 shadow-sm">
                  <div className="flex flex-col items-center">
                    <div className="flex items-center gap-1.5 mb-2">
                      {[1, 2, 3, 4, 5].map((star) => (
                        <StarIcon 
                          key={star} 
                          className={`h-6 w-6 ${star <= Math.round(reviewStats.averageRating) ? 'fill-current text-secondary' : 'text-gray-300 dark:text-gray-600'}`} 
                        />
                      ))}
                    </div>
                    <div className="flex items-baseline gap-1">
                      <span className="text-3xl font-bold">{reviewStats.averageRating.toFixed(1)}</span>
                      <span className="text-muted-foreground">из 5</span>
                    </div>
                    <p className="text-sm text-muted-foreground mt-1">Средняя оценка</p>
                  </div>
                </div>
                
                <div className="flex items-center justify-center px-6 py-4 rounded-xl bg-card/40 dark:bg-card/20 backdrop-blur border border-border/50 dark:border-border/30 shadow-sm">
                  <div className="flex flex-col items-center">
                    <MessageSquareIcon className="h-6 w-6 mb-2 text-primary" strokeWidth={1.5} />
                    <div className="flex items-baseline gap-1">
                      <span className="text-3xl font-bold">{reviewStats.totalReviews}</span>
                    </div>
                    <p className="text-sm text-muted-foreground mt-1">
                      {wordEnding(reviewStats.totalReviews, ['отзыв', 'отзыва', 'отзывов'])}
                    </p>
                  </div>
                </div>
              </motion.div>
            </motion.div>
          </div>
        </section>
        
        {/* Filters section */}
        <section className="sticky top-0 z-10 w-full py-3 bg-background/80 dark:bg-black/80 backdrop-blur-md border-b border-border/40 dark:border-border/20">
          <div className="container px-4 md:px-6 mx-auto">
            <div className="flex flex-col sm:flex-row justify-between items-center gap-3">
              <div className="flex items-center gap-2">
                <span className="text-sm font-medium">Фильтр по оценке:</span>
                <Select value={filter} onValueChange={handleFilterChange}>
                  <SelectTrigger className="w-[160px] h-9">
                    <SelectValue placeholder="Все отзывы" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">Все отзывы</SelectItem>
                    <SelectItem value="5">5 звезд</SelectItem>
                    <SelectItem value="4">4 звезды</SelectItem>
                    <SelectItem value="3">3 звезды</SelectItem>
                    <SelectItem value="2">2 звезды</SelectItem>
                    <SelectItem value="1">1 звезда</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              
              <div className="flex items-center gap-2">
                <span className="text-sm font-medium">Сортировка:</span>
                <Select value={sortOption} onValueChange={handleSortChange}>
                  <SelectTrigger className="w-[200px] h-9">
                    <SelectValue placeholder="По дате (новые)" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="date-desc">По дате (новые сверху)</SelectItem>
                    <SelectItem value="date-asc">По дате (старые сверху)</SelectItem>
                    <SelectItem value="rating-desc">По рейтингу (высокий)</SelectItem>
                    <SelectItem value="rating-asc">По рейтингу (низкий)</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
          </div>
        </section>
        
        {/* Reviews list */}
        <section className="w-full py-12 bg-background dark:bg-black">
          <div className="container px-4 md:px-6 mx-auto">
            {reviews.length === 0 && !loading ? (
              <div className="text-center py-12 rounded-xl bg-background dark:bg-black border border-border/50 dark:border-border/20 px-4 py-12 max-w-2xl mx-auto">
                <MessageSquareIcon className="h-16 w-16 mx-auto text-muted-foreground/30 mb-4" strokeWidth={1.5} />
                <h3 className="text-xl font-semibold mb-2">Отзывов пока нет</h3>
                <p className="text-muted-foreground mb-6 max-w-md mx-auto">
                  Будьте первым, кто оставит отзыв о наших услугах. Ваше мнение очень важно для нас!
                </p>
                <Button variant="default" size="lg" asChild>
                  <Link href="/booking">Записаться и оставить отзыв</Link>
                </Button>
              </div>
            ) : (
              <>
                <AnimatePresence mode="popLayout">
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                    {/* Reviews cards */}
                    {reviews.map((review, index) => (
                      <motion.div
                        key={review.id}
                        initial={{ opacity: 0, y: 20 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, scale: 0.95 }}
                        transition={{ duration: 0.4, delay: index % pageSize * 0.05 }}
                        layout
                        whileHover={{ y: -5, transition: { duration: 0.2 } }}
                      >
                        <Card className="flex flex-col h-full overflow-hidden transition-all duration-300 hover:shadow-md dark:hover:shadow-primary/5 border border-border/40 hover:border-primary/30 dark:hover:border-primary/20 bg-card/80 backdrop-blur-sm">
                          <CardContent className="p-0">
                            <div className="p-6 relative z-10">
                              {/* Rating and date */}
                              <div className="flex items-center justify-between mb-4">
                                <Badge variant="outline" className={`px-2.5 py-1 ${getRatingColor(review.rating)}`}>
                                  <div className="flex items-center">
                                    <StarIcon className="h-3.5 w-3.5 mr-1 fill-current" />
                                    <span>{review.rating}.0</span>
                                  </div>
                                </Badge>
                                <div className="flex items-center text-xs text-muted-foreground">
                                  <CalendarIcon className="h-3.5 w-3.5 mr-1.5" />
                                  {new Date(review.createdAt).toLocaleDateString('ru-RU')}
                                </div>
                              </div>
                              
                              {/* Author info */}
                              <div className="flex items-center mb-4">
                                <div className="h-12 w-12 rounded-xl flex items-center justify-center bg-gradient-to-br from-primary/20 to-primary/5 dark:from-primary/30 dark:to-primary/10 text-primary shadow-sm mr-3">
                                  <Avatar className="h-10 w-10 border">
                                    <AvatarFallback className="bg-transparent text-primary font-semibold">
                                      {getInitials(review.authorName)}
                                    </AvatarFallback>
                                  </Avatar>
                                </div>
                                <div>
                                  <div className="font-medium">{review.authorName}</div>
                                  {review.employee && (
                                    <div className="text-xs text-muted-foreground flex items-center">
                                      <span>Мастер:</span>
                                      <Link href={`/stylists#${review.employee.id}`} className="ml-1 text-primary hover:underline">
                                        {review.employee.name}
                                      </Link>
                                    </div>
                                  )}
                                </div>
                              </div>
                              
                              {/* Review content */}
                              <div className="mb-4">
                                <p className="text-foreground/90 text-base leading-relaxed">
                                  "{review.content}"
                                </p>
                              </div>
                            </div>
                            
                            {/* Card footer with salon info */}
                            {review.employee?.salon && (
                              <CardFooter className="flex justify-between items-center border-t border-border/30 p-2 py-2 sm:p-3 sm:py-3 bg-muted/20 dark:bg-card/40">
                                <Link 
                                  href={`/salons/${review.employee.salon.id}`}
                                  className="text-sm flex items-center text-muted-foreground hover:text-primary transition-colors"
                                >
                                  <ShieldCheckIcon className="h-4 w-4 mr-2" strokeWidth={2} />
                                  <span>Салон: <span className="font-medium">{review.employee.salon.name}</span></span>
                                </Link>
                              </CardFooter>
                            )}
                          </CardContent>
                        </Card>
                      </motion.div>
                    ))}
                    
                    {/* Loading skeletons */}
                    {loading && 
                      Array(page === 1 ? pageSize : 3).fill(0).map((_, index) => (
                        <Card key={`skeleton-${index}`} className="h-full overflow-hidden">
                          <CardContent className="p-0">
                            <div className="p-6">
                              <div className="flex items-center justify-between mb-4">
                                <Skeleton className="h-6 w-16 rounded-full" />
                                <Skeleton className="h-4 w-24 rounded-md" />
                              </div>
                              
                              <div className="flex items-center mb-4">
                                <Skeleton className="h-10 w-10 rounded-full mr-3" />
                                <div className="space-y-2">
                                  <Skeleton className="h-4 w-32 rounded-md" />
                                  <Skeleton className="h-3 w-24 rounded-md" />
                                </div>
                              </div>
                              
                              <div className="space-y-2 mb-4">
                                <Skeleton className="h-4 w-full rounded-md" />
                                <Skeleton className="h-4 w-full rounded-md" />
                                <Skeleton className="h-4 w-3/4 rounded-md" />
                              </div>
                            </div>
                            
                            <div className="px-6 py-4 bg-muted/30 dark:bg-muted/10 border-t border-border/40 dark:border-border/20">
                              <Skeleton className="h-4 w-40 rounded-md" />
                            </div>
                          </CardContent>
                        </Card>
                      ))
                    }
                  </div>
                </AnimatePresence>
                
                {/* Load more button */}
                {reviews.length > 0 && (
                  <div className="mt-12 text-center">
                    {hasMore ? (
                      <Button 
                        variant="outline" 
                        size="lg" 
                        onClick={loadMore} 
                        disabled={loading}
                        className="min-w-[240px] relative group"
                      >
                        {loading ? (
                          <div className="flex items-center">
                            <span className="animate-spin mr-2 h-4 w-4 border-2 border-current border-t-transparent rounded-full"></span>
                            Загрузка...
                          </div>
                        ) : (
                          <>
                            <span>Показать еще отзывы</span>
                            <span className="absolute bottom-0 left-1/2 w-0 h-0.5 bg-primary group-hover:w-[calc(100%-16px)] -translate-x-1/2 transition-all duration-300"></span>
                          </>
                        )}
                      </Button>
                    ) : (
                      <div className="flex flex-col items-center space-y-2 text-muted-foreground">
                        <ThumbsUpIcon className="h-5 w-5" />
                        <p>Вы просмотрели все отзывы</p>
                      </div>
                    )}
                  </div>
                )}
              </>
            )}
          </div>
        </section>
        
        {/* Call to action section */}
        <section className="relative w-full py-20 md:py-28 bg-gradient-to-br from-background to-background/90 dark:from-background dark:to-background/95 overflow-hidden">
          <div className="absolute inset-0 bg-grid-pattern-light/[0.03] dark:bg-grid-pattern-dark/[0.03]"></div>
          
          <div className="container relative px-4 md:px-6 mx-auto">
            <motion.div 
              className="max-w-3xl mx-auto text-center space-y-8"
              initial={{ opacity: 0, y: 30 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ duration: 0.6 }}
            >
              <h2 className="text-3xl md:text-4xl font-bold tracking-tight bg-clip-text text-transparent bg-gradient-to-r from-foreground to-foreground/80 dark:from-white dark:to-white/80">
                Стать частью нашего сообщества?
              </h2>
              <p className="text-lg text-muted-foreground dark:text-gray-400 max-w-2xl mx-auto">
                Нам важно ваше мнение! Запишитесь на услугу, и после её завершения вы сможете поделиться своими впечатлениями и помочь другим клиентам сделать правильный выбор.
              </p>
              <div className="flex flex-col sm:flex-row gap-4 justify-center">
                <Button variant="default" size="lg" className="px-6 py-6 text-base h-auto" asChild>
                  <Link href="/booking">
                    <UserIcon className="mr-2 h-5 w-5" />
                    Записаться сейчас
                  </Link>
                </Button>
              </div>
            </motion.div>
          </div>
        </section>
      </main>
      
      <footer className="w-full py-12 md:py-20 border-t border-border dark:border-white/10">
        <div className="container px-4 md:px-6">
          <div className="grid grid-cols-1 md:grid-cols-3 lg:grid-cols-4 gap-10">
            <div className="space-y-4">
              <h3 className="text-xl font-medium text-foreground dark:text-white">{settings.projectName || defaultSettings.projectName}</h3>
              <p className="text-base text-muted-foreground dark:text-gray-400">
                {settings.footerDescription || defaultSettings.footerDescription}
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
                  <span>{settings.footerPhone || defaultSettings.footerPhone}</span>
                </li>
                <li className="flex items-center text-muted-foreground dark:text-gray-400">
                  <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="h-5 w-5 mr-3 text-primary"><path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z"></path><polyline points="22,6 12,13 2,6"></polyline></svg>
                  <span>{settings.footerEmail || defaultSettings.footerEmail}</span>
                </li>
                <li className="flex items-center text-muted-foreground dark:text-gray-400">
                  <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="h-5 w-5 mr-3 text-primary"><path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"></path><circle cx="12" cy="10" r="3"></circle></svg>
                  <span>{settings.footerAddress || defaultSettings.footerAddress}</span>
                </li>
              </ul>
            </div>
            
            <div className="space-y-4">
              <h3 className="text-xl font-medium text-foreground dark:text-white">Режим работы</h3>
              <ul className="space-y-3 text-base">
                <li className="text-muted-foreground dark:text-gray-400">{settings.footerWorkHours || defaultSettings.footerWorkHours}</li>
                <li className="text-muted-foreground dark:text-gray-400">{settings.footerWeekendHours || defaultSettings.footerWeekendHours}</li>
              </ul>
              
              <div className="flex space-x-5 mt-6">
                <Link href={(settings.footerVkLink || defaultSettings.footerVkLink) as string} className="text-muted-foreground dark:text-gray-400 hover:text-primary transition-colors" aria-label="VK">
                  <svg className="h-6 w-6" fill="currentColor" viewBox="0 0 24 24" aria-hidden="true"><path d="M15.684 0H8.316C1.592 0 0 1.592 0 8.316v7.368C0 22.408 1.592 24 8.316 24h7.368C22.408 24 24 22.408 24 15.684V8.316C24 1.592 22.408 0 15.684 0zm3.692 16.615h-1.616c-.607 0-.794-.583-1.901-1.742-1.058-1.008-1.497-.917-1.718-.917-.36 0-.463.102-.463.61v1.591c0 .422-.126.591-1.171.591-1.729 0-3.622-1.082-4.943-3.032-2.009-2.863-2.531-5.036-2.531-5.513 0-.309.102-.591.61-.591h1.615c.455 0 .627.205.805.69.9 2.607 2.4 4.872 3.06 4.872.232 0 .335-.103.335-.669v-2.607c-.052-.98-.584-1.075-.584-1.422 0-.23.183-.46.487-.46h2.531c.36 0 .463.256.463.69v3.514c0 .36.154.488.257.488.232 0 .411-.128.822-.54 1.293-1.498 2.168-3.798 2.168-3.798.103-.256.308-.487.771-.487h1.616c.514 0 .617.257.514.69-.206.977-2.225 3.928-2.225 3.928-.171.283-.232.412 0 .72.18.231.772.72 1.159 1.159.77.77 1.39 1.412 1.543 1.853.206.462 0 .719-.488.719l.003-.003z" /></svg>
                </Link>
                <Link href={(settings.footerInstagramLink || defaultSettings.footerInstagramLink) as string} className="text-muted-foreground dark:text-gray-400 hover:text-primary transition-colors" aria-label="Instagram">
                  <svg className="h-6 w-6" fill="currentColor" viewBox="0 0 24 24" aria-hidden="true"><path fillRule="evenodd" d="M12.315 2c2.43 0 2.784.013 3.808.06 1.064.049 1.791.218 2.427.465a4.902 4.902 0 011.772 1.153 4.902 4.902 0 011.153 1.772c.247.636.416 1.363.465 2.427.048 1.067.06 1.407.06 4.123v.08c0 2.643-.012 2.987-.06 4.043-.049 1.064-.218 1.791-.465 2.427a4.902 4.902 0 01-1.153 1.772 4.902 4.902 0 01-1.772 1.153c-.636.247-1.363.416-2.427.465-1.067.048-1.407.06-4.123.06h-.08c-2.643 0-2.987-.012-4.043-.06-1.064-.049-1.791-.218-2.427-.465a4.902 4.902 0 01-1.772-1.153 4.902 4.902 0 01-1.153-1.772c-.247-.636-.416-1.363-.465-2.427-.047-1.024-.06-1.379-.06-3.808v-.63c0-2.43.013-2.784.06-3.808.049-1.064.218-1.791.465-2.427a4.902 4.902 0 011.153-1.772A4.902 4.902 0 015.45 2.525c.636-.247 1.363-.416 2.427-.465C8.901 2.013 9.256 2 11.685 2h.63zm-.081 1.802h-.468c-2.456 0-2.784.011-3.807.058-.975.045-1.504.207-1.857.344-.467.182-.8.398-1.15.748-.35.35-.566.683-.748 1.15-.137.353-.3.882-.344 1.857-.047 1.023-.058 1.351-.058 3.807v.468c0 2.456.011 2.784.058 3.807.045.975.207 1.504.344 1.857.182.466.399.8.748 1.15.35.35.683.566 1.15.748.353.137.882.3 1.857.344 1.054.048 1.37.058 4.041.058h.08c2.597 0 2.917-.01 3.96-.058.976-.045 1.505-.207 1.858-.344.466-.182.8-.398 1.15-.748.35-.35.566-.683.748-1.15.137-.353.3-.882.344-1.857.048-1.055.058-1.37.058-4.041v-.08c0-2.597-.01-2.917-.058-3.96-.045-.976-.207-1.505-.344-1.858a3.097 3.097 0 00-.748-1.15 3.098 3.098 0 00-1.15-.748c-.353-.137-.882-.3-1.857-.344-1.023-.047-1.351-.058-3.807-.058zM12 6.865a5.135 5.135 0 110 10.27 5.135 5.135 0 010-10.27zm0 1.802a3.333 3.333 0 100 6.666 3.333 3.333 0 000-6.666zm5.338-3.205a1.2 1.2 0 110 2.4 1.2 1.2 0 010-2.4z" clipRule="evenodd" /></svg>
                </Link>
                <Link href={(settings.footerTelegramLink || defaultSettings.footerTelegramLink) as string} className="text-muted-foreground dark:text-gray-400 hover:text-primary transition-colors" aria-label="Telegram">
                  <svg className="h-6 w-6" fill="currentColor" viewBox="0 0 24 24" aria-hidden="true"><path d="M11.944 0A12 12 0 0 0 0 12a12 12 0 0 0 12 12 12 12 0 0 0 12-12A12 12 0 0 0 12 0a12 12 0 0 0-.056 0zm4.962 7.224c.1-.002.321.023.325.14a.506.506 0 0 1 .171.325c.016.093.036.306.02.472-.18 1.898-.962 6.502-1.36 8.627-.168.9-.499 1.201-.82 1.23-.696.065-1.225-.46-1.9-.902-1.056-.693-1.653-1.124-2.678-1.8-1.185-.78-.417-1.21.258-1.91.177-.184 3.247-2.977 3.307-3.23.007-.032.014-.15-.056-.212s-.174-.041-.249-.024c-.106.024-1.793 1.14-5.061 3.345-.48.33-.913.49-1.302.48-.428-.008-1.252-.245-1.865-.447-.752-.245-1.349-.374-1.297-.789.027-.216.325-.437.893-.663 3.498-1.524 5.83-2.529 6.998-3.014 3.332-1.386 4.025-1.627 4.476-1.635z"/></svg>
                </Link>
              </div>
            </div>
          </div>
          
          <div className="mt-12 pt-8 border-t border-border dark:border-white/10">
            <div className="flex flex-col md:flex-row justify-between items-center gap-6">
              <p className="text-base text-muted-foreground dark:text-gray-500">
                &copy; {new Date().getFullYear()} {settings.organizationName || settings.projectName || defaultSettings.projectName}. ИНН: {settings.inn}. Все <span onClick={toggleEasterEgg} style={{ cursor: 'default' }}>права</span> защищены.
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