'use client'

import React, { useEffect, useRef, useState } from 'react'
import { motion, useAnimation } from 'framer-motion'
import { Sparkles, Crown, Heart, Shield, Star } from 'lucide-react'
import { EditableContent } from './inline-editor'
import { useTenantConfig } from '@/hooks/use-tenant-config'
import { getIndustryConfig } from '@/lib/industry-config'

interface AdvantageCard {
  id: number
  icon: React.ReactNode
  title: string | React.ReactNode
  description: string | React.ReactNode
  color: string
}

interface WhyChooseUsProps {
  title?: string
  cards?: AdvantageCard[]
  className?: string
}

// Function to generate industry-adaptive default cards
function getDefaultCards(terminology: any): AdvantageCard[] {
  return [
    {
      id: 1,
      icon: <Crown className="w-8 h-8" />,
      title: "Премиум качество",
      description: "Используем только профессиональное оборудование и материалы от ведущих мировых брендов",
      color: "from-purple-500 to-pink-500"
    },
    {
      id: 2,
      icon: <Sparkles className="w-8 h-8" />,
      title: `Опытные ${terminology.specialists}`,
      description: "Команда сертифицированных специалистов с многолетним опытом и постоянным обучением",
      color: "from-blue-500 to-cyan-500"
    },
    {
      id: 3,
      icon: <Heart className="w-8 h-8" />,
      title: "Индивидуальный подход",
      description: `Персональные консультации и подбор ${terminology.services} с учетом ваших особенностей`,
      color: "from-rose-500 to-orange-500"
    },
    {
      id: 4,
      icon: <Shield className="w-8 h-8" />,
      title: "Безопасность",
      description: "Строгое соблюдение санитарных норм и использование стерильных инструментов",
      color: "from-green-500 to-emerald-500"
    },
    {
      id: 5,
      icon: <Star className="w-8 h-8" />,
      title: "Гарантия результата",
      description: `Уверены в качестве наших ${terminology.services} и предоставляем гарантию на все процедуры`,
      color: "from-amber-500 to-yellow-500"
    }
  ];
}

const AdvantageCardComponent: React.FC<{ 
  card: AdvantageCard; 
  index: number; 
  isInView: boolean;
}> = ({ card, index, isInView }) => {
  const [isLoaded, setIsLoaded] = useState(false)
  const [isHovered, setIsHovered] = useState(false)

  useEffect(() => {
    const timer = setTimeout(() => setIsLoaded(true), 100 * index)
    return () => clearTimeout(timer)
  }, [index])

  return (
    <motion.div
      initial={{ opacity: 0, y: 20, scale: 0.95 }}
      animate={isInView ? { 
        opacity: 1, 
        y: 0, 
        scale: 1,
        transition: { 
          duration: 0.5, 
          delay: index * 0.1 + 0.2,
          ease: "easeOut" 
        }
      } : {}}
      whileHover={{ 
        scale: 1.03,
        y: -5
      }}
      whileTap={{ scale: 0.98 }}
      onHoverStart={() => setIsHovered(true)}
      onHoverEnd={() => setIsHovered(false)}
      className="group relative h-full"
    >
      <div 
        className="relative bg-background border border-border rounded-2xl p-5 sm:p-6 h-full transition-all duration-300 hover:shadow-2xl hover:shadow-primary/10 focus-within:ring-2 focus-within:ring-primary focus-within:ring-offset-2 cursor-pointer flex flex-col"
        tabIndex={0}
        role="article"
        aria-labelledby={`card-title-${card.id}`}
        aria-describedby={`card-description-${card.id}`}
      >
        {/* Background gradient overlay */}
        <motion.div
          className={`absolute inset-0 bg-gradient-to-br ${card.color} opacity-0 rounded-2xl transition-opacity duration-300 group-hover:opacity-5`}
          animate={{ opacity: isHovered ? 0.05 : 0 }}
        />
        
        {/* Icon container */}
        <motion.div
          className={`relative w-16 h-16 rounded-xl bg-gradient-to-br ${card.color} flex items-center justify-center text-white mb-4 shadow-lg mx-auto sm:mx-0`}
          animate={{ 
            rotate: isHovered ? 5 : 0,
            scale: isHovered ? 1.1 : 1
          }}
          transition={{ duration: 0.3 }}
        >
          {isLoaded ? (
            <motion.div
              initial={{ scale: 0, rotate: -180 }}
              animate={{ scale: 1, rotate: 0 }}
              transition={{ duration: 0.5, delay: index * 0.1 + 0.2 }}
            >
              {card.icon}
            </motion.div>
          ) : (
            <div className="w-8 h-8 bg-white/20 rounded animate-pulse" />
          )}
        </motion.div>

        {/* Content */}
        <div className="relative z-10 flex-grow flex flex-col sm:text-left text-center">
          <motion.h3
            id={`card-title-${card.id}`}
            className="text-xl font-bold text-foreground mb-3 group-hover:text-primary transition-colors duration-300"
            animate={{ x: isHovered ? 4 : 0 }}
            transition={{ duration: 0.3 }}
          >
            <EditableContent component="why-choose-us" field={`card-${card.id}-title`} fieldType="text">
              {card.title}
            </EditableContent>
          </motion.h3>
          
          <motion.p
            id={`card-description-${card.id}`}
            className="text-muted-foreground leading-relaxed text-sm"
            animate={{ x: isHovered ? 4 : 0 }}
            transition={{ duration: 0.3, delay: 0.05 }}
          >
            <EditableContent component="why-choose-us" field={`card-${card.id}-description`} fieldType="description">
              {card.description}
            </EditableContent>
          </motion.p>
        </div>

        {/* Hover indicator */}
        <motion.div
          className="absolute bottom-4 right-4 w-2 h-2 bg-primary rounded-full opacity-0"
          animate={{ 
            opacity: isHovered ? 1 : 0,
            scale: isHovered ? 1 : 0.5
          }}
          transition={{ duration: 0.3 }}
        />
      </div>
    </motion.div>
  )
}

export function WhyChooseUs({
  title = "Почему мы?",
  cards,
  className = ""
}: WhyChooseUsProps) {
  const tenantConfig = useTenantConfig();
  const industryConfig = getIndustryConfig(tenantConfig.industry);
  const { terminology } = industryConfig;
  
  // Use provided cards or generate default ones based on industry
  const displayCards = cards || getDefaultCards(terminology);
  
  const ref = useRef<HTMLElement>(null)
  const [isInView, setIsInView] = useState(false)
  const controls = useAnimation()

  useEffect(() => {
    const observer = new IntersectionObserver(
      ([entry]) => {
        // Обновляем состояние видимости при пересечении
        setIsInView(entry.isIntersecting)
        if (entry.isIntersecting) {
          controls.start("visible")
          // Если нужно отслеживать только один раз
          observer.disconnect()
        }
      },
      { threshold: 0.1, rootMargin: "-100px" }
    );

    if (ref.current) {
      observer.observe(ref.current);
    }

    return () => {
      if (ref.current) {
        observer.unobserve(ref.current);
      }
    };
  }, [controls]);

  const titleVariants = {
    hidden: { opacity: 0, y: 30 },
    visible: {
      opacity: 1,
      y: 0,
      transition: {
        duration: 0.8,
        ease: [0.25, 0.46, 0.45, 0.94]
      }
    }
  }

  return (
    <section 
      ref={ref}
      className={`py-16 px-4 sm:px-6 lg:px-8 bg-background ${className}`}
      aria-labelledby="why-choose-us-title"
    >
      <div className="max-w-7xl mx-auto">
        {/* Header */}
        <motion.div
          variants={titleVariants}
          initial="hidden"
          animate={controls}
          className="text-center mb-16 relative z-10"
        >
          <motion.h2
            id="why-choose-us-title"
            className="text-4xl md:text-6xl font-bold mb-6 leading-tight text-foreground"
            style={{ lineHeight: 1.3 }}
          >
            <EditableContent component="why-choose-us" field="title" fieldType="text">
              {title}
            </EditableContent>
          </motion.h2>
          
          <motion.div
            className="w-24 h-1 bg-gradient-to-r from-primary to-purple-500 mx-auto rounded-full"
            initial={{ width: 0 }}
            animate={isInView ? { width: 96 } : { width: 0 }}
            transition={{ duration: 0.8, delay: 0.5 }}
          />
        </motion.div>

        {/* Cards Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-4 md:gap-6 lg:gap-4 xl:gap-6 max-w-7xl mx-auto">
          {displayCards.map((card, index) => (
            <AdvantageCardComponent
              key={card.id}
              card={{
                ...card,
                title: <EditableContent component="why-choose-us" field={`card-${card.id}-title`} fieldType="text">{card.title}</EditableContent>,
                description: <EditableContent component="why-choose-us" field={`card-${card.id}-description`} fieldType="description">{card.description}</EditableContent>
              }}
              index={index}
              isInView={isInView}
            />
          ))}
        </div>

        {/* Bottom decoration */}
        <motion.div
          className="flex justify-center mt-16"
          initial={{ opacity: 0 }}
          animate={isInView ? { opacity: 1 } : { opacity: 0 }}
          transition={{ duration: 1, delay: 1 }}
        >
          <div className="flex space-x-2">
            {[...Array(3)].map((_, i) => (
              <motion.div
                key={i}
                className="w-2 h-2 bg-primary rounded-full"
                animate={{
                  scale: [1, 1.5, 1],
                  opacity: [0.5, 1, 0.5]
                }}
                transition={{
                  duration: 2,
                  repeat: Infinity,
                  delay: i * 0.3
                }}
              />
            ))}
          </div>
        </motion.div>
      </div>
    </section>
  )
} 