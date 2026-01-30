"use client";

import React from "react";
import { motion } from "framer-motion";
import { TrendingUp, TrendingDown } from "lucide-react";

interface MetricCardProps {
  title: string;
  value: string | number;
  subtitle?: string;
  icon: React.ReactNode;
  details?: { label: string; value: string | number }[];
  trend?: number;
  miniChart?: boolean;
}

export function MetricCard({
  title,
  value,
  subtitle,
  icon,
  details = [],
  trend,
  miniChart = false,
}: MetricCardProps) {
  const isPositive = trend !== undefined ? trend >= 0 : true;

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4 }}
      className="bg-white dark:bg-slate-900 rounded-2xl p-6 border border-gray-100 dark:border-slate-800 hover:shadow-lg transition-shadow relative overflow-hidden group"
    >
      {/* Градиентный фон при hover */}
      <div className="absolute inset-0 bg-gradient-to-br from-emerald-50/50 to-transparent opacity-0 group-hover:opacity-100 transition-opacity" />

      <div className="relative z-10">
        {/* Header */}
        <div className="flex items-center justify-between mb-6">
          <div className="flex items-center gap-2">
            <div className="text-gray-900 dark:text-white">{icon}</div>
            <span className="text-sm font-medium text-gray-600 dark:text-gray-400">{title}</span>
          </div>
          {trend !== undefined && (
            <motion.div
              animate={{ scale: [1, 1.05, 1] }}
              transition={{ duration: 2, repeat: Infinity }}
              className={`flex items-center gap-1 text-xs font-semibold ${
                isPositive ? "text-emerald-600" : "text-red-600"
              }`}
            >
              {isPositive ? <TrendingUp className="w-3 h-3" /> : <TrendingDown className="w-3 h-3" />}
              {Math.abs(trend)}%
            </motion.div>
          )}
        </div>

        {/* Главное значение */}
        <div className="mb-4">
          <motion.div
            initial={{ scale: 0.9 }}
            animate={{ scale: 1 }}
            className="text-5xl font-bold text-gray-900 dark:text-white tabular-nums leading-none mb-2"
          >
            {value}
            <span className="text-2xl align-super text-gray-400">°</span>
          </motion.div>
          {subtitle && (
            <p className="text-sm text-gray-500 dark:text-gray-400 mt-2">{subtitle}</p>
          )}
        </div>

        {/* Детали внизу */}
        {details.length > 0 && (
          <div className="grid grid-cols-2 gap-4 pt-4 border-t border-gray-100 dark:border-slate-800">
            {details.map((detail, idx) => (
              <div key={idx}>
                <p className="text-xs text-gray-500 dark:text-gray-400">{detail.label}</p>
                <p className="text-lg font-bold text-gray-900 dark:text-white tabular-nums">{detail.value}</p>
              </div>
            ))}
          </div>
        )}

        {/* Мини-график (визуальная фишка) */}
        {miniChart && (
          <div className="mt-4 pt-4 border-t border-gray-100 dark:border-slate-800">
            <div className="flex items-end gap-0.5 h-16">
              {[...Array(40)].map((_, i) => {
                const height = 30 + Math.sin(i * 0.3) * 30 + Math.random() * 20;
                const isGreen = height > 45;
                return (
                  <motion.div
                    key={i}
                    initial={{ height: 0, opacity: 0 }}
                    animate={{ height: `${height}%`, opacity: 1 }}
                    transition={{ delay: i * 0.015, duration: 0.4, type: "spring" }}
                    className={`flex-1 rounded-t-sm transition-all hover:scale-110 ${
                      isGreen
                        ? "bg-gradient-to-t from-emerald-600 to-emerald-400"
                        : "bg-gradient-to-t from-gray-300 to-gray-200 dark:from-slate-600 dark:to-slate-700"
                    }`}
                  />
                );
              })}
            </div>
          </div>
        )}

        {/* Прогресс-бар (если нужен) */}
        {trend !== undefined && !miniChart && (
          <div className="mt-4">
            <div className="h-1 bg-gray-100 dark:bg-slate-800 rounded-full overflow-hidden">
              <motion.div
                initial={{ width: 0 }}
                animate={{ width: `${Math.min(Math.abs(trend) * 10, 100)}%` }}
                transition={{ duration: 1, delay: 0.3 }}
                className={`h-full ${isPositive ? "bg-emerald-500" : "bg-red-500"}`}
              />
            </div>
          </div>
        )}
      </div>
    </motion.div>
  );
}
