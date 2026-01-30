"use client";

import React, { useState } from "react";
import { motion } from "framer-motion";
import { MapPinIcon, PhoneIcon, ClockIcon, NavigationIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { LinkWithLoading } from "@/components/link-with-loading";

interface Location {
  id: string;
  name: string;
  address: string;
  phone: string;
  workingHours: string;
  lat?: number;
  lng?: number;
  status?: "active" | "closed";
}

interface LocationMapProps {
  locations: Location[];
}

export function LocationMap({ locations }: LocationMapProps) {
  const [selectedLocation, setSelectedLocation] = useState<Location | null>(null);
  const [hoveredLocation, setHoveredLocation] = useState<string | null>(null);

  // Заглушка для карты (можно заменить на реальную Yandex Maps)
  return (
    <div className="relative w-full h-[600px] rounded-3xl overflow-hidden bg-gradient-to-br from-muted/30 to-muted/10 border border-border/30">
      {/* Background grid pattern */}
      <div 
        className="absolute inset-0 opacity-[0.03] dark:opacity-[0.05]"
        style={{
          backgroundImage: 'linear-gradient(to right, currentcolor 1px, transparent 1px), linear-gradient(currentcolor 1px, transparent 1px)',
          backgroundSize: '40px 40px',
        }}
      />

      {/* Map placeholder with pins */}
      <div className="relative w-full h-full flex items-center justify-center">
        <div className="absolute inset-0 bg-gradient-to-br from-primary/5 to-secondary/5" />
        
        {/* Locations as pins */}
        <div className="relative w-full h-full max-w-4xl mx-auto p-8">
          {locations.map((location, index) => {
            // Распределяем точки по карте (заглушка)
            const positions = [
              { top: '20%', left: '30%' },
              { top: '40%', left: '60%' },
              { top: '60%', left: '25%' },
              { top: '30%', left: '70%' },
              { top: '70%', left: '50%' },
            ];
            const position = positions[index % positions.length];

            return (
              <motion.div
                key={location.id}
                className="absolute"
                style={{ top: position.top, left: position.left }}
                initial={{ scale: 0, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                transition={{ delay: index * 0.1, type: "spring", stiffness: 200 }}
                onHoverStart={() => setHoveredLocation(location.id)}
                onHoverEnd={() => setHoveredLocation(null)}
                onClick={() => setSelectedLocation(location)}
              >
                {/* Pin */}
                <motion.div
                  className="relative cursor-pointer"
                  whileHover={{ scale: 1.2, y: -5 }}
                  animate={{
                    y: hoveredLocation === location.id ? -5 : 0,
                  }}
                >
                  <div className="relative">
                    <MapPinIcon 
                      className={`h-10 w-10 ${
                        selectedLocation?.id === location.id 
                          ? 'text-primary fill-primary' 
                          : hoveredLocation === location.id
                          ? 'text-primary fill-primary/50'
                          : 'text-primary/70 fill-primary/30'
                      } transition-colors duration-300`}
                    />
                    {/* Pulse effect */}
                    {(hoveredLocation === location.id || selectedLocation?.id === location.id) && (
                      <motion.div
                        className="absolute inset-0 rounded-full bg-primary/30"
                        initial={{ scale: 1, opacity: 0.5 }}
                        animate={{ scale: 2, opacity: 0 }}
                        transition={{ duration: 1, repeat: Infinity }}
                      />
                    )}
                  </div>

                  {/* Mini preview on hover */}
                  {hoveredLocation === location.id && (
                    <motion.div
                      className="absolute bottom-full left-1/2 -translate-x-1/2 mb-2 w-64 p-4 rounded-xl bg-card/95 backdrop-blur-xl border border-border/50 shadow-2xl z-50"
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: 10 }}
                    >
                      <h4 className="font-bold text-foreground mb-2 line-clamp-1">{location.name}</h4>
                      <p className="text-sm text-muted-foreground mb-2 line-clamp-2">{location.address}</p>
                      <div className="flex items-center gap-2 text-xs text-muted-foreground">
                        <ClockIcon className="h-3 w-3" />
                        <span>{location.workingHours}</span>
                      </div>
                    </motion.div>
                  )}
                </motion.div>
              </motion.div>
            );
          })}
        </div>
      </div>

      {/* Selected location details (sidebar) */}
      {selectedLocation && (
        <motion.div
          className="absolute top-0 right-0 h-full w-full md:w-96 bg-card/95 backdrop-blur-xl border-l border-border/50 shadow-2xl p-6 overflow-y-auto"
          initial={{ x: '100%' }}
          animate={{ x: 0 }}
          exit={{ x: '100%' }}
          transition={{ type: "spring", stiffness: 300, damping: 30 }}
        >
          <div className="space-y-6">
            {/* Close button */}
            <button
              onClick={() => setSelectedLocation(null)}
              className="absolute top-4 right-4 p-2 rounded-full hover:bg-muted transition-colors"
            >
              <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>

            {/* Location info */}
            <div>
              <h3 className="text-2xl font-bold text-foreground mb-4">{selectedLocation.name}</h3>
              
              <div className="space-y-4">
                <div className="flex items-start gap-3">
                  <MapPinIcon className="h-5 w-5 text-primary mt-0.5" />
                  <div>
                    <p className="text-sm font-medium text-foreground">Адрес</p>
                    <p className="text-sm text-muted-foreground">{selectedLocation.address}</p>
                  </div>
                </div>

                <div className="flex items-start gap-3">
                  <PhoneIcon className="h-5 w-5 text-primary mt-0.5" />
                  <div>
                    <p className="text-sm font-medium text-foreground">Телефон</p>
                    <p className="text-sm text-muted-foreground">{selectedLocation.phone}</p>
                  </div>
                </div>

                <div className="flex items-start gap-3">
                  <ClockIcon className="h-5 w-5 text-primary mt-0.5" />
                  <div>
                    <p className="text-sm font-medium text-foreground">Режим работы</p>
                    <p className="text-sm text-muted-foreground">{selectedLocation.workingHours}</p>
                  </div>
                </div>
              </div>
            </div>

            {/* Actions */}
            <div className="space-y-3 pt-4">
              <Button
                size="lg"
                className="w-full rounded-xl"
                asChild
              >
                <LinkWithLoading href={`/booking?salonId=${selectedLocation.id}`}>
                  Записаться
                </LinkWithLoading>
              </Button>
              <Button
                size="lg"
                variant="outline"
                className="w-full rounded-xl"
                asChild
              >
                <a 
                  href={`https://yandex.ru/maps/?text=${encodeURIComponent(selectedLocation.address)}`}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  <NavigationIcon className="mr-2 h-4 w-4" />
                  Построить маршрут
                </a>
              </Button>
            </div>
          </div>
        </motion.div>
      )}

      {/* Info badge */}
      <div className="absolute bottom-4 left-4 px-4 py-2 rounded-full bg-card/90 backdrop-blur-sm border border-border/50 text-sm text-muted-foreground">
        📍 {locations.length} {locations.length === 1 ? 'локация' : 'локаций'}
      </div>
    </div>
  );
}

