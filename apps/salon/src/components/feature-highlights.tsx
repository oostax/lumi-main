"use client";

import React, { useState } from "react";
import { motion } from "framer-motion";
import { 
  WifiIcon, 
  CarIcon, 
  CoffeeIcon, 
  AirVentIcon,
  ShieldCheckIcon,
  CreditCardIcon,
  ClockIcon,
  SparklesIcon,
  LucideIcon
} from "lucide-react";

interface Feature {
  id: string;
  title: string;
  description: string;
  icon: LucideIcon;
  color: string;
}

interface FeatureHighlightsProps {
  features?: Feature[];
}

const defaultFeatures: Feature[] = [
  {
    id: "wifi",
    title: "Бесплатный WiFi",
    description: "Высокоскоростной интернет для вашего комфорта",
    icon: WifiIcon,
    color: "from-blue-500/20 to-blue-600/20"
  },
  {
    id: "parking",
    title: "Парковка",
    description: "Удобная бесплатная парковка для клиентов",
    icon: CarIcon,
    color: "from-green-500/20 to-green-600/20"
  },
  {
    id: "coffee",
    title: "Напитки",
    description: "Кофе, чай и прохладительные напитки",
    icon: CoffeeIcon,
    color: "from-orange-500/20 to-orange-600/20"
  },
  {
    id: "climate",
    title: "Климат-контроль",
    description: "Комфортная температура круглый год",
    icon: AirVentIcon,
    color: "from-cyan-500/20 to-cyan-600/20"
  },
  {
    id: "safety",
    title: "Безопасность",
    description: "Все стерилизуется и соответствует стандартам",
    icon: ShieldCheckIcon,
    color: "from-purple-500/20 to-purple-600/20"
  },
  {
    id: "payment",
    title: "Любая оплата",
    description: "Наличные, карты, онлайн-переводы",
    icon: CreditCardIcon,
    color: "from-pink-500/20 to-pink-600/20"
  },
  {
    id: "schedule",
    title: "Гибкий график",
    description: "Работаем без выходных, утром и вечером",
    icon: ClockIcon,
    color: "from-indigo-500/20 to-indigo-600/20"
  },
  {
    id: "premium",
    title: "Премиум материалы",
    description: "Только качественные и проверенные продукты",
    icon: SparklesIcon,
    color: "from-yellow-500/20 to-yellow-600/20"
  }
];

export function FeatureHighlights({ features = defaultFeatures }: FeatureHighlightsProps) {
  const [flippedCards, setFlippedCards] = useState<Set<string>>(new Set());

  const toggleFlip = (id: string) => {
    setFlippedCards(prev => {
      const newSet = new Set(prev);
      if (newSet.has(id)) {
        newSet.delete(id);
      } else {
        newSet.add(id);
      }
      return newSet;
    });
  };

  return (
    <div className="space-y-6">
      <h3 className="text-2xl font-bold text-foreground">Наши преимущества</h3>
      
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
        {features.map((feature, index) => {
          const Icon = feature.icon;
          const isFlipped = flippedCards.has(feature.id);

          return (
            <motion.div
              key={feature.id}
              className="perspective-1000"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: index * 0.05 }}
            >
              <div
                className="relative w-full h-32 cursor-pointer preserve-3d transition-transform duration-500"
                style={{
                  transform: isFlipped ? 'rotateY(180deg)' : 'rotateY(0deg)',
                }}
                onClick={() => toggleFlip(feature.id)}
              >
                {/* Front side */}
                <div className="absolute inset-0 backface-hidden">
                  <div className={`h-full bg-gradient-to-br ${feature.color} backdrop-blur-xl border border-border/30 rounded-2xl p-4 flex flex-col items-center justify-center text-center space-y-2 group hover:scale-105 transition-transform`}>
                    <div className="absolute inset-0 opacity-[0.03] dark:opacity-[0.05]" style={{ backgroundImage: 'linear-gradient(to right, currentcolor 1px, transparent 1px), linear-gradient(currentcolor 1px, transparent 1px)', backgroundSize: '20px 20px' }} />
                    
                    <div className="relative z-10 space-y-2">
                      <div className="inline-flex items-center justify-center w-12 h-12 rounded-xl bg-primary/10 text-primary">
                        <Icon className="w-6 h-6" />
                      </div>
                      <p className="text-sm font-semibold text-foreground line-clamp-2">
                        {feature.title}
                      </p>
                    </div>

                    {/* Hint to flip */}
                    <div className="absolute bottom-2 right-2 text-primary/50 text-xs">
                      ℹ️
                    </div>
                  </div>
                </div>

                {/* Back side */}
                <div className="absolute inset-0 backface-hidden rotate-y-180">
                  <div className={`h-full bg-gradient-to-br ${feature.color} backdrop-blur-xl border border-border/30 rounded-2xl p-4 flex items-center justify-center text-center`}>
                    <div className="absolute inset-0 opacity-[0.05] dark:opacity-[0.08]" style={{ backgroundImage: 'linear-gradient(to right, currentcolor 1px, transparent 1px), linear-gradient(currentcolor 1px, transparent 1px)', backgroundSize: '15px 15px' }} />
                    
                    <p className="text-xs text-foreground/80 line-clamp-4 relative z-10">
                      {feature.description}
                    </p>
                  </div>
                </div>
              </div>
            </motion.div>
          );
        })}
      </div>

      {/* Info text */}
      <p className="text-sm text-muted-foreground text-center">
        💡 Нажмите на карточку, чтобы узнать подробнее
      </p>
    </div>
  );
}

