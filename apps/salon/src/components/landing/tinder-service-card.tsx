"use client";

import React, { useState } from "react";
import { motion, useMotionValue, useTransform, PanInfo } from "framer-motion";
import { Button } from "@/components/ui/button";
import { LinkWithLoading } from "@/components/link-with-loading";
import { Clock, X, Heart, Sparkles } from "lucide-react";

interface Service {
  id: string;
  name: string;
  description?: string | null;
  duration: number;
  price: number;
}

interface TinderServiceCardProps {
  service: Service;
  index: number;
  totalCards: number;
  onSwipe: (direction: 'left' | 'right') => void;
  onBook: () => void;
}

export function TinderServiceCard({ 
  service, 
  index, 
  totalCards,
  onSwipe,
  onBook 
}: TinderServiceCardProps) {
  const [exitX, setExitX] = useState(0);
  const x = useMotionValue(0);
  const scale = useTransform(x, [-200, 0, 200], [0.5, 1, 0.5]);
  const rotate = useTransform(x, [-200, 0, 200], [-30, 0, 30]);
  const opacity = useTransform(x, [-200, -100, 0, 100, 200], [0, 1, 1, 1, 0]);

  const handleDragEnd = (_: unknown, info: PanInfo) => {
    const threshold = 100;
    
    if (Math.abs(info.offset.x) > threshold) {
      const direction = info.offset.x > 0 ? 'right' : 'left';
      setExitX(info.offset.x > 0 ? 500 : -500);
      onSwipe(direction);
      
      if (direction === 'right') {
        onBook();
      }
    }
  };

  return (
    <motion.div
      className="absolute inset-0 cursor-grab active:cursor-grabbing"
      style={{
        x,
        opacity,
        rotate,
        scale,
        zIndex: totalCards - index,
      }}
      drag="x"
      dragConstraints={{ left: 0, right: 0 }}
      onDragEnd={handleDragEnd}
      initial={{ scale: 1 - index * 0.05, y: index * 10 }}
      animate={exitX !== 0 ? { x: exitX } : {}}
      transition={{ duration: 0.3 }}
    >
      {/* Card */}
      <div className="relative h-full bg-gradient-to-br from-card/95 via-card/90 to-card/85 backdrop-blur-xl border-2 border-border/30 rounded-3xl overflow-hidden shadow-2xl">
        {/* Grid pattern */}
        <div 
          className="absolute inset-0 opacity-[0.02] dark:opacity-[0.05]"
          style={{
            backgroundImage: `linear-gradient(to right, currentColor 1px, transparent 1px), linear-gradient(to bottom, currentColor 1px, transparent 1px)`,
            backgroundSize: '25px 25px',
          }}
        />

        {/* Swipe indicators */}
        <motion.div
          className="absolute top-8 left-8 bg-red-500 text-white px-6 py-3 rounded-xl font-bold text-xl rotate-12 border-4 border-white"
          style={{ opacity: useTransform(x, [-100, 0], [1, 0]) }}
        >
          <X className="w-8 h-8" />
        </motion.div>
        <motion.div
          className="absolute top-8 right-8 bg-green-500 text-white px-6 py-3 rounded-xl font-bold text-xl -rotate-12 border-4 border-white"
          style={{ opacity: useTransform(x, [0, 100], [0, 1]) }}
        >
          <Heart className="w-8 h-8 fill-white" />
        </motion.div>

        {/* Content */}
        <div className="relative z-10 h-full flex flex-col p-8 md:p-12">
          {/* Badge */}
          <div className="flex items-center gap-2 mb-6">
            <div className="flex items-center gap-2 px-4 py-2 rounded-full bg-primary/10 border border-primary/20">
              <Sparkles className="w-4 h-4 text-primary" />
              <span className="text-sm font-medium text-primary">Популярная услуга</span>
            </div>
          </div>

          {/* Service info */}
          <div className="flex-1 space-y-6">
            <div>
              <h3 className="text-4xl md:text-5xl font-bold text-foreground mb-4 leading-tight">
                {service.name}
              </h3>
              <p className="text-lg md:text-xl text-muted-foreground leading-relaxed">
                {service.description || 'Профессиональное обслуживание высокого качества'}
              </p>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="bg-muted/30 rounded-2xl p-4">
                <div className="flex items-center gap-2 text-muted-foreground mb-2">
                  <Clock className="w-5 h-5" />
                  <span className="text-sm">Длительность</span>
                </div>
                <div className="text-2xl font-bold text-foreground">{service.duration} мин</div>
              </div>
              <div className="bg-primary/10 border border-primary/20 rounded-2xl p-4">
                <div className="text-sm text-primary mb-2">Цена</div>
                <div className="text-2xl font-bold text-primary">₽{service.price}</div>
              </div>
            </div>
          </div>

          {/* Actions */}
          <div className="grid grid-cols-2 gap-4 mt-8">
            <Button
              size="lg"
              variant="outline"
              className="h-16 rounded-2xl border-2 border-red-500/50 hover:bg-red-500/10 hover:border-red-500"
              onClick={() => {
                setExitX(-500);
                onSwipe('left');
              }}
            >
              <X className="w-6 h-6 mr-2" />
              Пропустить
            </Button>
            <Button
              size="lg"
              className="h-16 rounded-2xl bg-gradient-to-r from-green-500 to-green-600 hover:from-green-600 hover:to-green-700 text-white shadow-lg"
              asChild
            >
              <LinkWithLoading href={`/booking?serviceId=${service.id}`}>
                <Heart className="w-6 h-6 mr-2 fill-white" />
                Записаться
              </LinkWithLoading>
            </Button>
          </div>

          {/* Hint */}
          <div className="text-center text-sm text-muted-foreground/70 mt-4">
            Свайпните влево или вправо
          </div>
        </div>
      </div>
    </motion.div>
  );
}

