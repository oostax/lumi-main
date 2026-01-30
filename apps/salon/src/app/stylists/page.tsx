"use client";

import { useEffect, useState } from "react";
import { Header } from "@/components/header";
import { ModernFooter } from "@/components/landing/modern-footer";
import { Button } from "@/components/ui/button";
import { motion } from "framer-motion";
import { Search, StarIcon, SparklesIcon, UserIcon, AwardIcon } from "lucide-react";
import { Input } from "@/components/ui/input";
import { useSiteSettings } from "@/components/site-settings-provider";
import { getTenantConfig } from "@/lib/tenant-config";
import { getIndustryConfig } from "@/lib/industry-config";
import { LinkWithLoading } from "@/components/link-with-loading";
import { OptimizedImage } from "@/components/ui/optimized-image";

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

// Fallback images
const FALLBACK_IMAGES = [
  "/bg/Background.gif",
  "/bg/Background2.webp",
  "/bg/Background3.webp"
];

export default function StylistsPage() {
  const [stylists, setStylists] = useState<Stylist[]>([]);
  const [categories, setCategories] = useState<ServiceCategory[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const { settings } = useSiteSettings();
  const tenantConfig = getTenantConfig(settings);
  const industryConfig = getIndustryConfig(tenantConfig.industry);

  // Загрузка данных
  useEffect(() => {
    const fetchData = async () => {
      setLoading(true);
      try {
        const [stylistsResponse, categoriesResponse] = await Promise.all([
          fetch('/api/employees/public'),
          fetch('/api/service-categories')
        ]);
        
        if (stylistsResponse.ok) {
          const stylistsData = await stylistsResponse.json();
          setStylists(stylistsData);
        }
        
        if (categoriesResponse.ok) {
          const categoriesData = await categoriesResponse.json();
          setCategories(Array.isArray(categoriesData) ? categoriesData : []);
        }
      } catch (error) {
        console.error("Error fetching data:", error);
      } finally {
        setLoading(false);
      }
    };
    
    fetchData();
  }, []);

  // Фильтрация специалистов
  const filteredStylists = stylists.filter(stylist => {
    const matchesCategory = filter === null || 
      (stylist.categoryIds && stylist.categoryIds.includes(filter)) ||
      stylist.specializations.some(spec => {
        const category = categories.find(c => c.id === filter);
        return category && (
          spec.toLowerCase().includes(category.name.toLowerCase()) ||
          category.name.toLowerCase().includes(spec.toLowerCase())
        );
      });
    
    const matchesSearch = searchQuery === "" || 
      stylist.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      stylist.position.toLowerCase().includes(searchQuery.toLowerCase()) ||
      stylist.specializations.some(spec => spec.toLowerCase().includes(searchQuery.toLowerCase()));
    
    return matchesCategory && matchesSearch;
  });

  const getFallbackImage = (index: number) => {
    return FALLBACK_IMAGES[index % FALLBACK_IMAGES.length];
  };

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
                  {settings.stylistsBadgeText || `Профессиональные ${industryConfig.terminology.specialists}`}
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
                  {settings.stylistsTitle || `Наши ${industryConfig.terminology.specialists}`}
                </span>
              </motion.h1>

              {/* Subtitle */}
              <motion.p
                className="text-lg md:text-xl text-muted-foreground max-w-2xl mx-auto"
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.8, delay: 0.3 }}
              >
                {settings.stylistsSubtitle || `Команда опытных ${industryConfig.terminology.specialists} для вашего комфорта`}
              </motion.p>
            </div>
          </div>
        </section>

        {/* Filters and Specialists */}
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
                    placeholder={`Поиск ${industryConfig.terminology.specialists}...`}
                    className="pl-10 h-12 rounded-xl"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                  />
                </div>

                {/* Category Filter */}
                <div className="flex gap-2 overflow-x-auto pb-2 md:pb-0">
                  <Button
                    variant={filter === null ? "default" : "outline"}
                    className="rounded-full whitespace-nowrap"
                    onClick={() => setFilter(null)}
                  >
                    Все
                  </Button>
                  {categories.map((category) => (
                    <Button
                      key={category.id}
                      variant={filter === category.id ? "default" : "outline"}
                      className="rounded-full whitespace-nowrap"
                      onClick={() => setFilter(category.id)}
                    >
                      {category.name}
                    </Button>
                  ))}
                </div>
              </motion.div>

              {/* Specialists Grid */}
              {loading ? (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
                  {Array(8).fill(0).map((_, i) => (
                    <div key={i} className="h-[420px] rounded-3xl bg-card/50 animate-pulse" />
                  ))}
                </div>
              ) : filteredStylists.length > 0 ? (
                <motion.div
                  className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6"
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
                  {filteredStylists.map((stylist, index) => (
                    <StylistCard key={stylist.id} stylist={stylist} index={index} getFallbackImage={getFallbackImage} />
                  ))}
                </motion.div>
              ) : (
                <motion.div
                  className="text-center py-20"
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                >
                  <div className="max-w-md mx-auto space-y-4">
                    <div className="text-6xl">👥</div>
                    <h3 className="text-2xl font-bold text-foreground">Никого не найдено</h3>
                    <p className="text-muted-foreground">
                      Попробуйте изменить параметры поиска или фильтры
                    </p>
                    <Button
                      variant="outline"
                      onClick={() => {
                        setSearchQuery("");
                        setFilter(null);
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

// Stylist Card Component
function StylistCard({ stylist, index, getFallbackImage }: { 
  stylist: Stylist; 
  index: number;
  getFallbackImage: (index: number) => string;
}) {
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
        <div className="relative h-64 overflow-hidden bg-muted">
          <OptimizedImage
            src={stylist.image || getFallbackImage(index)}
            alt={stylist.name}
            width={400}
            height={400}
            className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-110"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-card via-card/50 to-transparent" />
          
          {/* Floating Badge */}
          {stylist.available && (
            <motion.div
              className="absolute top-4 right-4 px-3 py-1 rounded-full bg-green-500/90 text-white text-xs font-medium backdrop-blur-sm"
              initial={{ opacity: 0, scale: 0.8 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ delay: 0.2 }}
            >
              Доступен
            </motion.div>
          )}
        </div>

        <div className="relative p-6 space-y-4">
          {/* Name & Position */}
          <div>
            <h3 className="text-xl font-bold text-foreground line-clamp-1">
              {stylist.name}
            </h3>
            <p className="text-sm text-muted-foreground mt-1">
              {stylist.position}
            </p>
          </div>

          {/* Stats */}
          <div className="flex items-center gap-4 text-sm">
            <div className="flex items-center gap-1 text-yellow-500">
              <StarIcon className="h-4 w-4 fill-yellow-500" />
              <span className="font-semibold text-foreground">{stylist.rating}</span>
            </div>
            <div className="flex items-center gap-1 text-muted-foreground">
              <AwardIcon className="h-4 w-4" />
              <span>{stylist.experience} лет</span>
            </div>
          </div>

          {/* Specializations */}
          {stylist.specializations && stylist.specializations.length > 0 && (
            <div className="flex flex-wrap gap-2">
              {stylist.specializations.slice(0, 2).map((spec, idx) => (
                <span
                  key={idx}
                  className="px-2 py-1 rounded-full bg-primary/10 text-primary text-xs font-medium"
                >
                  {spec}
                </span>
              ))}
              {stylist.specializations.length > 2 && (
                <span className="px-2 py-1 rounded-full bg-muted text-muted-foreground text-xs font-medium">
                  +{stylist.specializations.length - 2}
                </span>
              )}
            </div>
          )}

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
              <LinkWithLoading href={`/stylists/${stylist.id}`}>
                <UserIcon className="mr-2 h-5 w-5" /> Профиль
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
