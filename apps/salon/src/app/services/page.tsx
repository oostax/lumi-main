"use client";

import { useEffect, useState } from "react";
import { Header } from "@/components/header";
import { ModernFooter } from "@/components/landing/modern-footer";
import { Button } from "@/components/ui/button";
import { motion } from "framer-motion";
import { Search, CalendarIcon, ClockIcon, TagIcon, SparklesIcon } from "lucide-react";
import { Input } from "@/components/ui/input";
import { useSiteSettings } from "@/components/site-settings-provider";
import { getTenantConfig } from "@/lib/tenant-config";
import { getIndustryConfig } from "@/lib/industry-config";
import { LinkWithLoading } from "@/components/link-with-loading";
import { OptimizedImage } from "@/components/ui/optimized-image";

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
  const [activeCategory, setActiveCategory] = useState<string>("all");
  const [isLoading, setIsLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");
  const { settings } = useSiteSettings();
  const tenantConfig = getTenantConfig(settings);
  const industryConfig = getIndustryConfig(tenantConfig.industry);

  // Загрузка данных
  useEffect(() => {
    const fetchData = async () => {
      setIsLoading(true);
      try {
        const [servicesResponse, categoriesResponse] = await Promise.all([
          fetch('/api/services/public'),
          fetch('/api/service-categories')
        ]);
        
        if (servicesResponse.ok) {
          const servicesData = await servicesResponse.json();
          setServices(Array.isArray(servicesData) ? servicesData : servicesData.services || []);
        }
        
        if (categoriesResponse.ok) {
          const categoriesData = await categoriesResponse.json();
          setCategories(Array.isArray(categoriesData) ? categoriesData : categoriesData.categories || []);
        }
      } catch (error) {
        console.error("Error fetching data:", error);
      } finally {
        setIsLoading(false);
      }
    };
    
    fetchData();
  }, []);

  // Фильтрация услуг
  const filteredServices = services.filter(service => {
    const matchesCategory = activeCategory === "all" || service.category?.id === activeCategory;
    const matchesSearch = searchQuery === "" || 
      service.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (service.description && service.description.toLowerCase().includes(searchQuery.toLowerCase()));
    
    return matchesCategory && matchesSearch;
  });

  return (
    <div className="flex flex-col min-h-screen bg-background">
      <Header />
      
      <main className="flex-1 relative">
        {/* Hero Section */}
        <section className="relative pt-24 pb-16 md:pt-32 md:pb-20 overflow-hidden">
          {/* Background */}
          <div className="absolute inset-0 bg-gradient-to-b from-background via-background to-muted/20" />
          <div 
            className="absolute inset-0 opacity-[0.03] dark:opacity-[0.05]"
            style={{
              backgroundImage: 'linear-gradient(to right, currentcolor 1px, transparent 1px), linear-gradient(currentcolor 1px, transparent 1px)',
              backgroundSize: '40px 40px',
            }}
          />

          <div className="container relative z-10 px-4 md:px-6">
            <div className="max-w-4xl mx-auto text-center space-y-6">
              {/* Badge */}
              <motion.div
                initial={{ opacity: 0, y: -20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.6 }}
              >
                <span className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-primary/10 border border-primary/20 text-primary text-sm font-medium">
                  <SparklesIcon className="w-4 h-4" />
                  {settings.servicesBadgeText || `Каталог ${industryConfig.terminology.services}`}
                </span>
              </motion.div>

              {/* Title */}
              <motion.h1
                className="text-4xl sm:text-5xl md:text-6xl font-bold tracking-tight"
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.8, delay: 0.2 }}
              >
                <span className="bg-gradient-to-r from-foreground via-foreground/90 to-foreground/70 bg-clip-text text-transparent">
                  {settings.servicesTitle || `Наши ${industryConfig.terminology.services}`}
                </span>
              </motion.h1>

              {/* Subtitle */}
              <motion.p
                className="text-lg md:text-xl text-muted-foreground max-w-2xl mx-auto"
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.8, delay: 0.3 }}
              >
                {settings.servicesSubtitle || `Выберите ${industryConfig.terminology.service} и запишитесь в удобное время`}
              </motion.p>
            </div>
          </div>
        </section>

        {/* Filters and Services */}
        <section className="py-12 md:py-16">
          <div className="container px-4 md:px-6">
            <div className="max-w-7xl mx-auto space-y-8">
              {/* Search and Filter */}
              <motion.div
                className="flex flex-col md:flex-row gap-4"
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.4 }}
              >
                {/* Search */}
                <div className="relative flex-1">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-5 w-5 text-muted-foreground" />
                  <Input
                    type="search"
                    placeholder={`Поиск ${industryConfig.terminology.services}...`}
                    className="pl-10 h-12 rounded-xl"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                  />
                </div>

                {/* Category Filter */}
                <div className="flex gap-2 overflow-x-auto pb-2 md:pb-0">
                  <Button
                    variant={activeCategory === "all" ? "default" : "outline"}
                    className="rounded-full whitespace-nowrap"
                    onClick={() => setActiveCategory("all")}
                  >
                    Все
                  </Button>
                  {categories.map((category) => (
                    <Button
                      key={category.id}
                      variant={activeCategory === category.id ? "default" : "outline"}
                      className="rounded-full whitespace-nowrap"
                      onClick={() => setActiveCategory(category.id)}
                    >
                      {category.name}
                    </Button>
                  ))}
                </div>
              </motion.div>

              {/* Services Grid */}
              {isLoading ? (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                  {Array(6).fill(0).map((_, i) => (
                    <div key={i} className="h-[400px] rounded-3xl bg-card/50 animate-pulse" />
                  ))}
                </div>
              ) : filteredServices.length > 0 ? (
                <motion.div
                  className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6"
                  initial="hidden"
                  animate="visible"
                  variants={{
                    hidden: { opacity: 0 },
                    visible: {
                      opacity: 1,
                      transition: { staggerChildren: 0.1 }
                    }
                  }}
                >
                  {filteredServices.map((service, index) => (
                    <ServiceCard key={service.id} service={service} index={index} />
                  ))}
                </motion.div>
              ) : (
                <motion.div
                  className="text-center py-20"
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                >
                  <div className="max-w-md mx-auto space-y-4">
                    <div className="text-6xl">🔍</div>
                    <h3 className="text-2xl font-bold text-foreground">Ничего не найдено</h3>
                    <p className="text-muted-foreground">
                      Попробуйте изменить параметры поиска или фильтры
                    </p>
                    <Button
                      variant="outline"
                      onClick={() => {
                        setSearchQuery("");
                        setActiveCategory("all");
                      }}
                    >
                      Сбросить фильтры
                    </Button>
                  </div>
                </motion.div>
              )}
            </div>
          </div>
        </section>
      </main>

      <ModernFooter />
    </div>
  );
}

// Service Card Component
function ServiceCard({ service, index }: { service: Service; index: number }) {
  const [isHovered, setIsHovered] = useState(false);

  return (
    <motion.div
      variants={{
        hidden: { opacity: 0, y: 20 },
        visible: { opacity: 1, y: 0 }
      }}
      whileHover={{ y: -8, scale: 1.02 }}
      transition={{ type: "spring", stiffness: 300, damping: 20 }}
      onHoverStart={() => setIsHovered(true)}
      onHoverEnd={() => setIsHovered(false)}
    >
      <div className="group relative h-full bg-gradient-to-br from-card/95 to-card/80 backdrop-blur-xl border border-border/30 rounded-3xl overflow-hidden shadow-lg hover:shadow-2xl transition-all duration-300">
        {/* Background grid pattern */}
        <div className="absolute inset-0 opacity-[0.03] dark:opacity-[0.05]" style={{ backgroundImage: 'linear-gradient(to right, currentcolor 1px, transparent 1px), linear-gradient(currentcolor 1px, transparent 1px)', backgroundSize: '20px 20px' }} />

        {/* Image */}
        {service.image && (
          <div className="relative h-48 overflow-hidden">
            <OptimizedImage
              src={service.image}
              alt={service.name}
              width={400}
              height={300}
              className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-110"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-card/80 to-transparent" />
          </div>
        )}

        <div className="relative p-6 space-y-4">
          {/* Category Badge */}
          {service.category && (
            <motion.span
              className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-primary/10 text-primary text-xs font-medium border border-primary/20"
              initial={{ opacity: 0, scale: 0.8 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ delay: 0.2 }}
            >
              <TagIcon className="h-3 w-3" /> {service.category.name}
            </motion.span>
          )}

          {/* Title */}
          <h3 className="text-xl font-bold text-foreground line-clamp-2">
            {service.name}
          </h3>

          {/* Description */}
          {service.description && (
            <p className="text-sm text-muted-foreground line-clamp-3">
              {service.description}
            </p>
          )}

          {/* Info */}
          <div className="flex items-center gap-4 text-sm text-muted-foreground">
            <span className="flex items-center gap-1">
              <ClockIcon className="h-4 w-4" /> {service.duration} мин
            </span>
            <span className="font-semibold text-foreground text-lg">
              {service.price} ₽
            </span>
          </div>

          {/* CTA Button */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: isHovered ? 1 : 0 }}
            transition={{ duration: 0.2 }}
          >
            <Button
              size="lg"
              className="w-full rounded-xl bg-gradient-to-r from-primary to-primary/80 hover:from-primary/90 hover:to-primary transition-all duration-300"
              asChild
            >
              <LinkWithLoading href={`/booking?serviceId=${service.id}`}>
                <CalendarIcon className="mr-2 h-5 w-5" /> Записаться
              </LinkWithLoading>
            </Button>
          </motion.div>

          {/* Hover effect glow */}
          <div className="absolute bottom-0 left-0 right-0 h-1 bg-gradient-to-r from-primary/0 via-primary to-primary/0 transform scale-x-0 group-hover:scale-x-100 transition-transform duration-500" />
        </div>
      </div>
    </motion.div>
  );
}
