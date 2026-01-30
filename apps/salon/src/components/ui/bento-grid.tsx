"use client";

import { cn } from "@/lib/utils";
import {
    CheckCircle,
    TrendingUp,
    Video,
    Globe,
} from "lucide-react";
import Link from "next/link";
import Image from "next/image";
import { useTheme } from "next-themes";
import { useEffect, useState } from "react";
import { motion } from "framer-motion";

export interface BentoItem {
    title: string;
    description: string;
    icon: React.ReactNode;
    status?: string;
    tags?: string[];
    meta?: string;
    cta?: string;
    colSpan?: number;
    hasPersistentHover?: boolean;
    href?: string;
    image?: string;
    price?: string;
    extraContent?: React.ReactNode;
    onClick?: () => void;
    id?: string; // Добавляем опциональное поле id для совместимости с SortableBentoGrid
}

interface BentoGridProps {
    items: BentoItem[];
}

const itemsSample: BentoItem[] = [
    {
        title: "Analytics Dashboard",
        meta: "v2.4.1",
        description:
            "Real-time metrics with AI-powered insights and predictive analytics",
        icon: <TrendingUp className="w-4 h-4 text-blue-500" />,
        status: "Live",
        tags: ["Statistics", "Reports", "AI"],
        colSpan: 2,
        hasPersistentHover: true,
    },
    {
        title: "Task Manager",
        meta: "84 completed",
        description: "Automated workflow management with priority scheduling",
        icon: <CheckCircle className="w-4 h-4 text-emerald-500" />,
        status: "Updated",
        tags: ["Productivity", "Automation"],
    },
    {
        title: "Media Library",
        meta: "12GB used",
        description: "Cloud storage with intelligent content processing",
        icon: <Video className="w-4 h-4 text-purple-500" />,
        tags: ["Storage", "CDN"],
        colSpan: 2,
    },
    {
        title: "Global Network",
        meta: "6 regions",
        description: "Multi-region deployment with edge computing",
        icon: <Globe className="w-4 h-4 text-sky-500" />,
        status: "Beta",
        tags: ["Infrastructure", "Edge"],
    },
];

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

function BentoGrid({ items }: BentoGridProps) {
    const { theme, resolvedTheme } = useTheme();
    const [mounted, setMounted] = useState(false);
    
    // Check theme via data-theme attribute
    const isDarkMode = document.documentElement.getAttribute('data-theme')?.includes('-dark') || false;

    useEffect(() => {
        setMounted(true);
    }, []);

    if (!Array.isArray(items)) {
        console.error('Items is not an array:', items);
        return null;
    }

    return (
        <motion.div 
            className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-3 gap-4 p-0 w-full mx-auto"
            variants={containerVariants}
            initial="hidden"
            animate="visible"
            viewport={{ once: true }}
        >
            {items.map((item, index) => {
                if (!item || typeof item !== 'object') {
                    console.error('Invalid item:', item);
                    return null;
                }

                const content = (
                    <div className="relative flex flex-col h-full min-w-[280px]">
                        {item.image ? (
                            <div className="relative w-full aspect-[3/2] rounded-lg overflow-hidden mb-4">
                                <Image
                                    src={item.image}
                                    alt={item.title || ''}
                                    fill
                                    className="object-cover transition-transform duration-500 group-hover:scale-105"
                                    sizes="(max-width: 640px) 100vw, (max-width: 768px) 50vw, (max-width: 1024px) 33vw, 25vw"
                                    onError={(e) => {
                                        console.error(`Error loading image: ${item.image}`);
                                        // Заменяем на изображение по умолчанию при ошибке
                                        e.currentTarget.src = '/images/salon-placeholder.jpg';
                                    }}
                                />
                                <div className="absolute inset-0 bg-gradient-to-t from-black/30 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-300" />
                            </div>
                        ) : null}
                        
                        <div className="flex items-center justify-between mb-2">
                            <div className="w-10 h-10 rounded-full flex items-center justify-center bg-gradient-to-br from-primary/20 to-primary/10 dark:from-primary/30 dark:to-primary/20 group-hover:from-primary/30 group-hover:to-primary/20 transition-all duration-500 shadow-md border border-primary/10">
                                {item.icon}
                            </div>
                            {item.status && (
                                <span className="text-xs font-semibold px-3 py-1.5 rounded-full backdrop-blur-sm bg-primary/10 text-primary border border-primary/20 shadow-sm">
                                    {item.status}
                                </span>
                            )}
                        </div>

                        <div className="space-y-2">
                            <h3 className="font-medium text-gray-900 dark:text-gray-100 tracking-tight text-base">
                                {item.title}
                                {item.meta && item.meta.trim() !== '' && (
                                    <span className="ml-2 text-xs text-gray-500 dark:text-gray-400 font-normal">
                                        {item.meta}
                                    </span>
                                )}
                            </h3>
                            <p className="text-sm text-gray-600 dark:text-gray-300 leading-snug font-[425]">
                                {item.description}
                            </p>
                            {item.price && (
                                <div className="mt-2 mb-1">
                                    <span className="text-xl font-bold text-primary">
                                        {item.price}
                                    </span>
                                </div>
                            )}
                        </div>

                        <div className="flex items-center justify-between mt-3 mb-2">
                            <div className="flex flex-wrap gap-1 items-center text-xs text-gray-500 dark:text-gray-400">
                                {item.tags?.map((tag, i) => (
                                    <span
                                        key={i}
                                        className="px-2.5 py-1.5 rounded-full bg-primary/10 text-primary font-medium border border-primary/20 backdrop-blur-sm transition-all duration-200 hover:bg-primary/15 hover:border-primary/30"
                                    >
                                        {tag}
                                    </span>
                                ))}
                            </div>
                            {!item.extraContent && item.href && (
                                <span className="text-xs text-primary opacity-0 group-hover:opacity-100 transition-all">
                                    {item.cta || "Explore →"}
                                </span>
                            )}
                        </div>
                        
                        {item.extraContent && (
                            <div className="mt-auto">
                                {item.extraContent}
                            </div>
                        )}
                    </div>
                );

                // Dynamic background gradient styles for dark mode
                const containerStyle = isDarkMode 
                    ? { 
                        background: 'linear-gradient(135deg, rgba(45, 55, 95, 0.95) 0%, rgba(35, 42, 75, 0.98) 100%)',
                        boxShadow: '0 8px 32px rgba(0, 0, 0, 0.3)'
                      } 
                    : {
                        background: 'linear-gradient(135deg, rgba(255, 255, 255, 0.95) 0%, rgba(249, 250, 251, 0.98) 100%)'
                      };

                const containerClasses = cn(
                    "group relative p-5 rounded-xl overflow-hidden transition-all duration-500",
                    "border border-gray-200/60 dark:border-white/10",
                    isDarkMode ? "bg-transparent" : "bg-white/90 dark:bg-transparent backdrop-blur-sm shadow-sm",
                    "hover:shadow-2xl hover:shadow-primary/10 dark:hover:shadow-primary/5",
                    "hover:-translate-y-1 hover:border-primary/30 will-change-transform h-full flex flex-col",
                    item.colSpan === 2 ? "md:col-span-2" : "col-span-1",
                    {
                        "shadow-lg shadow-primary/5 -translate-y-1":
                            item.hasPersistentHover,
                        "dark:shadow-primary/5":
                            item.hasPersistentHover,
                        "cursor-pointer": item.onClick || item.href
                    }
                );

                // Add hover background effect - dot pattern
                const hoverEffectElement = (
                    <div className={`absolute inset-0 ${
                        item.hasPersistentHover
                            ? "opacity-100"
                            : "opacity-0 group-hover:opacity-100"
                    } transition-opacity duration-300`}>
                        <div className="absolute inset-0 bg-[radial-gradient(circle_at_center,rgba(14,165,233,0.015)_1px,transparent_1px)] dark:bg-[radial-gradient(circle_at_center,rgba(56,189,248,0.025)_1px,transparent_1px)] bg-[length:4px_4px]" />
                    </div>
                );

                // Add border gradient effect
                const borderGradientElement = (
                    <div className={`absolute inset-0 -z-10 rounded-xl p-px bg-gradient-to-br from-transparent via-primary/10 to-transparent dark:via-primary/20 ${
                        item.hasPersistentHover
                            ? "opacity-100"
                            : "opacity-0 group-hover:opacity-100"
                    } transition-opacity duration-500`} />
                );

                const wrappedContent = (
                    <motion.div
                        key={index}
                        variants={itemVariants}
                        className={containerClasses}
                        style={containerStyle}
                        onClick={item.onClick}
                        whileHover={{ 
                          scale: 1.02,
                          transition: { duration: 0.3 }
                        }}
                    >
                        {hoverEffectElement}
                        {borderGradientElement}
                        {content}
                    </motion.div>
                );

                // If there's extraContent with links, we shouldn't wrap the whole card in a link
                if (item.href && !item.extraContent) {
                    return (
                        <Link
                            key={index}
                            href={item.href}
                        >
                            {wrappedContent}
                        </Link>
                    );
                }

                // If there's extraContent but also an href, we should still make the card clickable
                if (item.href && item.extraContent) {
                    return (
                        <Link
                            key={index}
                            href={item.href}
                        >
                            {wrappedContent}
                        </Link>
                    );
                }

                return wrappedContent;
            })}
        </motion.div>
    );
}

export { BentoGrid }
