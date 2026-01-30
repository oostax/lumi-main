"use client";

import { useEffect, useState } from "react";
import { Header } from "@/components/header";
import { ModernFooter } from "@/components/landing/modern-footer";
import { Button } from "@/components/ui/button";
import { motion } from "framer-motion";
import { 
  MapPinIcon, 
  PhoneIcon, 
  ClockIcon,
  StarIcon,
  UsersIcon,
  NavigationIcon
} from "lucide-react";
import { useSalons } from "@/hooks/use-salons";
import { useSiteSettings } from "@/components/site-settings-provider";
import { getTenantConfig } from "@/lib/tenant-config";
import { getIndustryConfig } from "@/lib/industry-config";
import { LinkWithLoading } from "@/components/link-with-loading";
import { OptimizedImage } from "@/components/ui/optimized-image";
import { LocationMap } from "@/components/location-map";
import { PhotoGallery } from "@/components/photo-gallery";
import { FeatureHighlights } from "@/components/feature-highlights";

interface Salon {
  id: string;
  name: string;
  address: string;
  phone: string;
  email?: string;
  description?: string;
  image?: string;
  workingHours: string;
  rating?: number;
  reviewCount?: number;
  employeeCount?: number;
  status?: "active" | "closed";
  images?: string[]; // Для галереи
  features?: Array<{
    id: string;
    title: string;
    description: string;
    icon: string;
  }>;
}

export default function SalonsPage() {
  const { salons: salonsData, isLoading } = useSalons();
  const [salons, setSalons] = useState<Salon[]>([]);
  const { settings } = useSiteSettings();
  const tenantConfig = getTenantConfig(settings);
  const industryConfig = getIndustryConfig(tenantConfig.industry);

  useEffect(() => {
    if (salonsData && salonsData.length > 0) {
      setSalons(salonsData as Salon[]);
    }
  }, [salonsData]);

  const isSingleLocation = tenantConfig.companyType === "SOLO" || salons.length === 1;

  // Fallback gallery images
  const defaultGalleryImages = [
    "/bg/Background.gif",
    "/bg/Background2.webp",
    "/bg/Background3.webp",
    "/bg/salon-default.jpg",
  ];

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
                  <MapPinIcon className="w-4 h-4" />
                  {settings.salonsBadgeText || `Наши ${industryConfig.terminology.locations}`}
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
                  {settings.salonsTitle || `Наши ${industryConfig.terminology.locations}`}
                </span>
              </motion.h1>

              {/* Subtitle */}
              <motion.p
                className="text-lg md:text-xl text-muted-foreground max-w-2xl mx-auto"
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.8, delay: 0.3 }}
              >
                {settings.salonsSubtitle || `${isSingleLocation ? 'Мы находимся по адресу:' : 'Выберите удобную локацию для визита'}`}
              </motion.p>
            </div>
          </div>
        </section>

        {/* Content Section */}
        <section className="py-12 md:py-16">
          <div className="container px-4 md:px-6">
            {isLoading ? (
              <div className="max-w-7xl mx-auto">
                <div className="h-[600px] rounded-3xl bg-card/50 animate-pulse" />
              </div>
            ) : isSingleLocation && salons[0] ? (
              // SOLO LOCATION VIEW
              <div className="max-w-7xl mx-auto space-y-16">
                {/* Main info card */}
                <motion.div
                  className="grid lg:grid-cols-2 gap-8 items-start"
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: 0.4 }}
                >
                  {/* Image */}
                  <div className="relative h-[400px] lg:h-[500px] rounded-3xl overflow-hidden">
                    <OptimizedImage
                      src={salons[0].image || "/bg/salon-default.jpg"}
                      alt={salons[0].name}
                      width={800}
                      height={600}
                      className="w-full h-full object-cover"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-black/50 to-transparent" />
                    
                    {/* Floating badge */}
                    {salons[0].status === "active" && (
                      <div className="absolute top-4 right-4 px-4 py-2 rounded-full bg-green-500/90 text-white text-sm font-medium backdrop-blur-sm">
                        Открыто
                      </div>
                    )}
                  </div>

                  {/* Info */}
                  <div className="space-y-6">
                    <div>
                      <h2 className="text-3xl md:text-4xl font-bold text-foreground mb-4">
                        {salons[0].name}
                      </h2>
                      {salons[0].description && (
                        <p className="text-lg text-muted-foreground">
                          {salons[0].description}
                        </p>
                      )}
                    </div>

                    {/* Stats */}
                    {(salons[0].rating || salons[0].employeeCount) && (
                      <div className="flex flex-wrap gap-6">
                        {salons[0].rating && (
                          <div className="flex items-center gap-2">
                            <div className="flex items-center gap-1 text-yellow-500">
                              <StarIcon className="h-5 w-5 fill-yellow-500" />
                              <span className="font-bold text-foreground">{salons[0].rating}</span>
                            </div>
                            <span className="text-sm text-muted-foreground">
                              ({salons[0].reviewCount || 0} отзывов)
                            </span>
                          </div>
                        )}
                        {salons[0].employeeCount && (
                          <div className="flex items-center gap-2 text-muted-foreground">
                            <UsersIcon className="h-5 w-5" />
                            <span>{salons[0].employeeCount} {industryConfig.terminology.specialists}</span>
                          </div>
                        )}
                      </div>
                    )}

                    {/* Contact info */}
                    <div className="space-y-4 pt-4 border-t border-border">
                      <div className="flex items-start gap-3">
                        <MapPinIcon className="h-5 w-5 text-primary mt-1" />
                        <div>
                          <p className="font-medium text-foreground">Адрес</p>
                          <p className="text-muted-foreground">{salons[0].address}</p>
                        </div>
                      </div>

                      <div className="flex items-start gap-3">
                        <PhoneIcon className="h-5 w-5 text-primary mt-1" />
                        <div>
                          <p className="font-medium text-foreground">Телефон</p>
                          <a href={`tel:${salons[0].phone}`} className="text-muted-foreground hover:text-primary transition-colors">
                            {salons[0].phone}
                          </a>
                        </div>
                      </div>

                      <div className="flex items-start gap-3">
                        <ClockIcon className="h-5 w-5 text-primary mt-1" />
                        <div>
                          <p className="font-medium text-foreground">Режим работы</p>
                          <p className="text-muted-foreground">{salons[0].workingHours}</p>
                        </div>
                      </div>
                    </div>

                    {/* Actions */}
                    <div className="flex flex-col sm:flex-row gap-4 pt-4">
                      <Button
                        size="lg"
                        className="flex-1 rounded-xl bg-gradient-to-r from-primary to-primary/80 hover:from-primary/90 hover:to-primary"
                        asChild
                      >
                        <LinkWithLoading href={`/booking?salonId=${salons[0].id}`}>
                          Записаться онлайн
                        </LinkWithLoading>
                      </Button>
                      <Button
                        size="lg"
                        variant="outline"
                        className="flex-1 rounded-xl"
                        asChild
                      >
                        <a 
                          href={`https://yandex.ru/maps/?text=${encodeURIComponent(salons[0].address)}`}
                          target="_blank"
                          rel="noopener noreferrer"
                        >
                          <NavigationIcon className="mr-2 h-4 w-4" />
                          Маршрут
                        </a>
                      </Button>
                    </div>
                  </div>
                </motion.div>

                {/* Feature Highlights */}
                <motion.div
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: 0.5 }}
                >
                  <FeatureHighlights />
                </motion.div>

                {/* Photo Gallery */}
                <motion.div
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: 0.6 }}
                >
                  <PhotoGallery 
                    images={salons[0].images || defaultGalleryImages}
                    title="Наш интерьер"
                  />
                </motion.div>
              </div>
            ) : (
              // MULTI LOCATION VIEW
              <div className="max-w-7xl mx-auto space-y-12">
                {/* Interactive Map */}
                <motion.div
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: 0.4 }}
                >
                  <LocationMap 
                    locations={salons.map(salon => ({
                      id: salon.id,
                      name: salon.name,
                      address: salon.address,
                      phone: salon.phone,
                      workingHours: salon.workingHours,
                      status: salon.status
                    }))}
                  />
                </motion.div>

                {/* Locations Grid */}
                <div>
                  <h3 className="text-2xl font-bold text-foreground mb-6">
                    Все наши {industryConfig.terminology.locations}
                  </h3>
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
                    {salons.map((salon, index) => (
                      <LocationCard key={salon.id} salon={salon} index={index} />
                    ))}
                  </motion.div>
                </div>
              </div>
            )}
          </div>
        </section>
      </main>

      <ModernFooter />
    </div>
  );
}

// Location Card Component for MULTI view
function LocationCard({ salon, index }: { salon: Salon; index: number }) {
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
        {salon.image && (
          <div className="relative h-48 overflow-hidden">
            <OptimizedImage
              src={salon.image}
              alt={salon.name}
              width={400}
              height={300}
              className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-110"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-card/80 to-transparent" />
            
            {/* Status badge */}
            {salon.status === "active" && (
              <div className="absolute top-4 right-4 px-3 py-1 rounded-full bg-green-500/90 text-white text-xs font-medium backdrop-blur-sm">
                Открыто
              </div>
            )}
          </div>
        )}

        <div className="relative p-6 space-y-4">
          {/* Name */}
          <h3 className="text-xl font-bold text-foreground line-clamp-1">
            {salon.name}
          </h3>

          {/* Info */}
          <div className="space-y-2 text-sm text-muted-foreground">
            <div className="flex items-start gap-2">
              <MapPinIcon className="h-4 w-4 mt-0.5 flex-shrink-0" />
              <span className="line-clamp-2">{salon.address}</span>
            </div>
            <div className="flex items-center gap-2">
              <ClockIcon className="h-4 w-4 flex-shrink-0" />
              <span>{salon.workingHours}</span>
            </div>
          </div>

          {/* Stats */}
          {(salon.rating || salon.employeeCount) && (
            <div className="flex items-center gap-4 text-sm pt-2">
              {salon.rating && (
                <div className="flex items-center gap-1 text-yellow-500">
                  <StarIcon className="h-4 w-4 fill-yellow-500" />
                  <span className="font-semibold text-foreground">{salon.rating}</span>
                </div>
              )}
              {salon.employeeCount && (
                <div className="flex items-center gap-1 text-muted-foreground">
                  <UsersIcon className="h-4 w-4" />
                  <span>{salon.employeeCount}</span>
                </div>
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
              <LinkWithLoading href={`/booking?salonId=${salon.id}`}>
                Записаться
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
