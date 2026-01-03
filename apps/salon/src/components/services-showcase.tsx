"use client";

import { useState, useEffect } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Search, Scissors, Sparkles, Star, Heart, Palette, Crown, X, Loader2, Frown } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { LinkWithLoading } from "@/components/link-with-loading";
import { GlowCard } from "@/components/ui/glow-card";
import { IconDisplay } from "@/components/admin/icon-selector";
import { SpotlightCard } from "@/components/ui/spotlight-card";
import { EditableContent } from "./inline-editor";
import { OptimizedImage } from "@/components/ui/optimized-image";

// Интерфейсы для данных из API
interface ServiceItem {
  id: string;
  name: string;
  description: string | null;
  price: number;
  duration: number;
  category: CategoryItem | null;
  categoryId: string | null;
  image?: string | null;
  popular?: boolean;
  rating?: number;
}

interface CategoryItem {
  id: string;
  name: string;
  iconName?: string | null;
  description?: string | null;
  _count__services?: number;
}

// Дефолтные категории используем только если API не вернул данные
const defaultCategories: CategoryItem[] = [
  { id: 'all', name: 'Все услуги' },
  { id: 'hair', name: 'Волосы' },
  { id: 'nails', name: 'Маникюр' },
  { id: 'face', name: 'Лицо' },
  { id: 'premium', name: 'Премиум' }
];

// Иконки для стандартных категорий
const getCategoryIcon = (category: CategoryItem) => {
  if (category.iconName) {
    return <IconDisplay name={category.iconName} className="h-4 w-4" />;
  }

  // Определяем иконку на основе имени категории или id
  const name = category.name.toLowerCase();

  if (name.includes('всё') || name.includes('все') || category.id === 'all') {
    return <Sparkles className="w-4 h-4" />;
  } else if (name.includes('волос') || name.includes('стриж')) {
    return <Scissors className="w-4 h-4" />;
  } else if (name.includes('маникюр') || name.includes('ногт')) {
    return <Palette className="w-4 h-4" />;
  } else if (name.includes('лиц') || name.includes('макияж')) {
    return <Heart className="w-4 h-4" />;
  } else if (name.includes('преми') || name.includes('vip')) {
    return <Crown className="w-4 h-4" />;
  }

  // Дефолтная иконка
  return <Sparkles className="w-4 h-4" />;
};

// Временные изображения для услуг без фото
const getServiceImage = (service: ServiceItem): string => {
  const categoryName = service.category?.name?.toLowerCase() || '';

  if (service.image) return service.image;

  if (categoryName.includes('волос') || categoryName.includes('стриж')) {
    return 'https://images.unsplash.com/photo-1560066984-138dadb4c035?w=400&h=300&fit=crop&crop=face';
  } else if (categoryName.includes('маникюр') || categoryName.includes('ногт')) {
    return 'https://images.unsplash.com/photo-1604654894610-df63bc536371?w=400&h=300&fit=crop&crop=hands';
  } else if (categoryName.includes('лиц') || categoryName.includes('макияж')) {
    return 'https://images.unsplash.com/photo-1616394584738-fc6e612e71b9?w=400&h=300&fit=crop&crop=face';
  } else if (categoryName.includes('преми') || categoryName.includes('vip')) {
    return 'https://images.unsplash.com/photo-1487412947147-5cebf100ffc2?w=400&h=300&fit=crop&crop=face';
  }

  // Дефолтное изображение
  return 'https://images.unsplash.com/photo-1522337360788-8b13dee7a37e?w=400&h=300&fit=crop&crop=face';
};

// Функция для определения популярности услуги
const isServicePopular = (service: ServiceItem): boolean => {
  // Если передано явное значение - используем его
  if (service.popular !== undefined) return service.popular;

  // Иначе считаем популярным если:
  // - Цена ниже 3000 И длительность менее 90 минут 
  // - ИЛИ это маникюр (высокая популярность по статистике)
  const isManiсure = service.category?.name.toLowerCase().includes('маникюр') ||
    service.name.toLowerCase().includes('маникюр');

  return (service.price < 3000 && service.duration < 90) || isManiсure;
};

export function ServicesShowcase() {
  // Состояние для хранения данных и их статуса
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('all');
  const [services, setServices] = useState<ServiceItem[]>([]);
  const [categories, setCategories] = useState<CategoryItem[]>([]);
  const [filteredServices, setFilteredServices] = useState<ServiceItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Загружаем данные при монтировании компонента
  useEffect(() => {
    async function fetchData() {
      setLoading(true);
      setError(null);

      try {
        // Загрузка категорий
        const categoriesResponse = await fetch('/api/service-categories');
        if (!categoriesResponse.ok) {
          throw new Error('Не удалось загрузить категории');
        }
        const categoriesData = await categoriesResponse.json();

        // Добавляем категорию "Все услуги"
        const allCategories = [
          { id: 'all', name: 'Все услуги', iconName: null, _count__services: 0 },
          ...categoriesData
        ];

        setCategories(allCategories);

        // Загрузка услуг
        const servicesResponse = await fetch('/api/services/public');
        if (!servicesResponse.ok) {
          throw new Error('Не удалось загрузить услуги');
        }

        const servicesData = await servicesResponse.json();
        console.log("Загружено услуг:", servicesData.length);

        // Берем только первые 6 услуг для главной страницы
        const limitedServices = servicesData.slice(0, 6);
        setServices(limitedServices);
        setFilteredServices(limitedServices);
      } catch (err) {
        console.error("Ошибка при загрузке данных:", err);

        // В случае ошибки используем моковые данные
        setError((err as Error).message);
        setCategories(defaultCategories);

        const mockServices: ServiceItem[] = [
          {
            id: '1',
            name: 'Стрижка женская',
            description: 'Профессиональная стрижка с укладкой',
            price: 2500,
            duration: 60,
            category: { id: 'hair', name: 'Волосы' },
            categoryId: 'hair',
            image: 'https://images.unsplash.com/photo-1560066984-138dadb4c035?w=400&h=300&fit=crop&crop=face',
            rating: 4.8
          },
          {
            id: '2',
            name: 'Окрашивание волос',
            description: 'Полное окрашивание в любой цвет',
            price: 4500,
            duration: 120,
            category: { id: 'hair', name: 'Волосы' },
            categoryId: 'hair',
            image: 'https://images.unsplash.com/photo-1522337360788-8b13dee7a37e?w=400&h=300&fit=crop&crop=face',
            rating: 4.5
          },
          {
            id: '3',
            name: 'Маникюр классический',
            description: 'Обработка ногтей с покрытием гель-лак',
            price: 1800,
            duration: 90,
            category: { id: 'nails', name: 'Маникюр' },
            categoryId: 'nails',
            image: 'https://images.unsplash.com/photo-1604654894610-df63bc536371?w=400&h=300&fit=crop&crop=hands',
            rating: 4.9
          }
        ];

        setServices(mockServices);
        setFilteredServices(mockServices);
      } finally {
        setLoading(false);
      }
    }

    fetchData();
  }, []);

  // Обновляем отфильтрованные услуги при изменении поисковой строки или выбранной категории
  useEffect(() => {
    if (!services.length) return;

    let filtered = [...services];

    if (selectedCategory !== 'all') {
      filtered = filtered.filter(service =>
        service.categoryId === selectedCategory ||
        service.category?.id === selectedCategory
      );
    }

    if (searchTerm) {
      filtered = filtered.filter(service =>
        service.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
        (service.description && service.description.toLowerCase().includes(searchTerm.toLowerCase()))
      );
    }

    setFilteredServices(filtered);
  }, [searchTerm, selectedCategory, services]);

  const clearFilters = () => {
    setSearchTerm('');
    setSelectedCategory('all');
  };

  // Формируем продолжительность
  const formatDuration = (minutes: number): string => {
    return `${minutes} мин`;
  };

  return (
    <>
      {/* Header */}
      <div className="text-center mb-12 relative z-10">
        <motion.h2
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{
            duration: 0.6,
            ease: "easeOut",
            type: "spring",
            stiffness: 100
          }}
          style={{ lineHeight: 1.3 }}
          className="text-4xl md:text-6xl font-bold mb-6 text-foreground"
        >
          <EditableContent component="services-showcase" field="title" fieldType="text">
            Наши Услуги
          </EditableContent>
        </motion.h2>
        <motion.p
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{
            duration: 0.6,
            delay: 0.3,
            ease: "easeOut"
          }}
          className="text-lg text-muted-foreground max-w-2xl mx-auto"
        >
          <EditableContent component="services-showcase" field="subtitle" fieldType="description">
            Профессиональные услуги красоты для вашего совершенства
          </EditableContent>
        </motion.p>
      </div>

      <div className="mb-8 space-y-6">
        <motion.div
          initial={{ opacity: 0, y: 30, scale: 0.95 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          transition={{
            duration: 0.7,
            delay: 0.5,
            ease: "easeOut",
            type: "spring",
            stiffness: 120
          }}
          className="relative max-w-md mx-auto"
        >
          <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-muted-foreground w-4 h-4" />
          <Input
            type="search"
            placeholder="Поиск услуг..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="pl-10 h-12 text-base transition-all duration-300 focus:scale-105"
          />
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{
            duration: 0.6,
            delay: 0.8,
            ease: "easeOut"
          }}
          className="flex flex-wrap justify-center gap-3 z-10 relative"
        >
          {categories.map((category, index) => (
            <motion.div
              key={category.id}
              initial={{ opacity: 0, y: 20, scale: 0.8 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              transition={{
                duration: 0.5,
                delay: 0.9 + (index * 0.1),
                ease: "easeOut",
                type: "spring",
                stiffness: 150
              }}
              whileHover={{
                scale: 1.05,
                y: -2,
                transition: { duration: 0.2 }
              }}
              whileTap={{
                scale: 0.95,
                transition: { duration: 0.1 }
              }}
            >
              <Button
                type="button"
                variant={selectedCategory === category.id ? "default" : "outline"}
                onClick={() => setSelectedCategory(category.id)}
                className="flex items-center gap-2 h-10 transition-all duration-300 hover:shadow-lg z-20 pointer-events-auto"
              >
                <motion.div
                  animate={selectedCategory === category.id ? { rotate: 360 } : { rotate: 0 }}
                  transition={{ duration: 0.3 }}
                >
                  {getCategoryIcon(category)}
                </motion.div>
                {category.name}
              </Button>
            </motion.div>
          ))}
        </motion.div>

        <AnimatePresence>
          {(searchTerm || selectedCategory !== 'all') && (
            <motion.div
              initial={{ opacity: 0, scale: 0.8, y: -10 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.8, y: -10 }}
              transition={{
                duration: 0.4,
                ease: "easeOut",
                type: "spring",
                stiffness: 200
              }}
              className="flex justify-center"
            >
              <Button
                variant="ghost"
                onClick={clearFilters}
                className="flex items-center gap-2 transition-all duration-300 hover:bg-destructive/10 hover:text-destructive z-10"
              >
                <motion.div
                  whileHover={{ rotate: 90 }}
                  transition={{ duration: 0.2 }}
                >
                  <X className="w-4 h-4" />
                </motion.div>
                Очистить фильтры
              </Button>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {loading ? (
        <div className="flex justify-center items-center py-20">
          <Loader2 className="mr-2 h-10 w-10 text-primary animate-spin" />
          <span className="text-xl">Загрузка услуг...</span>
        </div>
      ) : error ? (
        <div className="text-center py-12 bg-destructive/10 rounded-lg">
          <p className="text-lg mb-4">Произошла ошибка при загрузке услуг</p>
          <p className="text-muted-foreground">{error}</p>
          <Button variant="outline" className="mt-4" onClick={() => window.location.reload()}>
            Попробовать снова
          </Button>
        </div>
      ) : (
        <AnimatePresence mode="wait">
          <motion.div
            key={`${selectedCategory}-${searchTerm}`}
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -20 }}
            transition={{ duration: 0.4 }}
            className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6"
          >
            {filteredServices.map((service, index) => {
              const isPopular = isServicePopular(service);

              return (
                <motion.div
                  key={service.id}
                  initial={{ opacity: 0, y: 30 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.5, delay: index * 0.1 }}
                  whileHover={{ y: -5 }}
                  className="group"
                >
                  <SpotlightCard
                    className="h-full overflow-hidden p-0 bg-background/30 backdrop-blur-md border-border/40"
                    color={isPopular ? "rgba(168, 85, 247, 0.2)" : "rgba(59, 130, 246, 0.15)"}
                    radius={250}
                  >
                    <div className="flex flex-col h-full">
                      {/* Изображение без отступов */}
                      <div className="relative w-full">
                        <div className="aspect-[4/3] w-full">
                          <OptimizedImage
                            src={getServiceImage(service)}
                            alt={service.name}
                            className="h-full w-full object-cover group-hover:scale-110 transition-transform duration-500 rounded-t-[1.5rem]"
                            width={400}
                            height={300}
                          />
                          <div className="absolute inset-0 bg-gradient-to-t from-black/20 to-transparent rounded-t-[1.5rem]" />
                        </div>

                        {/* Бейджи */}
                        {isPopular && (
                          <Badge className="absolute top-2 left-3 bg-gradient-to-r from-purple-500 to-pink-500 rounded-full">
                            Популярно
                          </Badge>
                        )}
                        {service.rating && (
                          <div className="absolute top-2 right-3 bg-black/70 backdrop-blur-sm rounded-full px-3 py-1 flex items-center gap-1">
                            <Star className="w-4 h-4 fill-yellow-400 text-yellow-400" />
                            <span className="text-white text-sm font-medium">{service.rating.toFixed(1)}</span>
                          </div>
                        )}
                      </div>

                      {/* Информация о услуге */}
                      <div className="px-6 pt-5 pb-4 flex-grow">
                        <div className="flex items-center gap-3 mb-3">
                          <div className="p-3 rounded-full bg-primary/10 text-primary group-hover:bg-primary group-hover:text-primary-foreground transition-colors duration-300 flex items-center justify-center w-12 h-12">
                            {service.category ? getCategoryIcon(service.category) : <Sparkles className="w-6 h-6" />}
                          </div>
                          <div className="flex-1">
                            <h3 className="text-lg font-semibold group-hover:text-primary transition-colors duration-300">
                              {service.name}
                            </h3>
                            <div className="flex items-center gap-2 text-sm text-muted-foreground">
                              <span>{formatDuration(service.duration)}</span>
                            </div>
                          </div>
                        </div>
                        <p className="text-sm leading-relaxed text-muted-foreground">
                          {service.description || "Подробности уточняйте у администратора"}
                        </p>
                      </div>

                      {/* Цена и кнопка */}
                      <div className="px-6 pb-6 mt-auto">
                        <div className="flex items-center justify-between">
                          <div className="text-2xl font-bold text-primary">
                            {service.price.toLocaleString('ru-RU')} ₽
                          </div>
                          <Button
                            size="lg"
                            className="group-hover:bg-primary group-hover:text-primary-foreground transition-all duration-300 rounded-full px-6 py-3 text-base font-semibold shadow-lg hover:shadow-xl"
                            asChild
                          >
                            <LinkWithLoading href={`/booking?service=${service.id}`}>
                              Записаться
                            </LinkWithLoading>
                          </Button>
                        </div>
                      </div>
                    </div>
                  </SpotlightCard>
                </motion.div>
              );
            })}
          </motion.div>
        </AnimatePresence>
      )}

      {filteredServices.length === 0 ? (
        <div className="col-span-full text-center py-16 bg-muted/30 rounded-2xl">
          <Frown className="w-12 h-12 mx-auto text-muted-foreground mb-4" />
          <h3 className="text-xl font-semibold mb-2">Услуги не найдены</h3>
          <p className="text-muted-foreground mb-6">
            По вашему запросу не найдено ни одной услуги.
          </p>
          <Button
            onClick={clearFilters}
            variant="outline"
            className="mx-auto"
          >
            <span className="font-semibold text-primary">Все услуги</span>
          </Button>
        </div>
      ) : (
        <motion.div
          className="flex justify-center mt-16"
          initial={{ opacity: 0 }}
          whileInView={{ opacity: 1 }}
          viewport={{ once: true }}
          transition={{ duration: 0.5, delay: 0.3 }}
        >
          <Button
            variant="outline"
            size="lg"
            className="px-8 py-6 text-lg rounded-full border-primary/30 text-foreground hover:bg-primary/10 hover:text-primary hover:border-primary/50 transition-all duration-300 shadow-sm hover:shadow-md"
            asChild
          >
            <LinkWithLoading href="/services">
              <span className="bg-clip-text bg-gradient-to-r from-primary to-secondary font-semibold">Все услуги</span>
            </LinkWithLoading>
          </Button>
        </motion.div>
      )}
    </>
  );
} 