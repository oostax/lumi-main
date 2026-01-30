"use client";

import React, { useState, useEffect } from "react";
import { motion } from "framer-motion";
import { BarChart3, TrendingUp, Sparkles } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";

interface AccountInsightsData {
  totalUsers: number;
  usersTrend: string;
  activityRate: string;
  activityTrend: string;
  mrr: number;
  mrrTrend: string;
  sessions: number;
  sessionsTrend: string;
}

export function AccountInsightsCard() {
  const [data, setData] = useState<AccountInsightsData | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function fetchData() {
      try {
        const response = await fetch("/api/dashboard/account-insights");
        if (!response.ok) throw new Error("Failed to fetch");
        const result = await response.json();
        setData(result);
      } catch (error) {
        console.error("Error fetching account insights:", error);
      } finally {
        setLoading(false);
      }
    }
    fetchData();
  }, []);

  if (loading) {
    return <Skeleton className="h-64 w-full rounded-3xl" />;
  }

  if (!data) {
    return null;
  }

  // Форматирование чисел
  const formatNumber = (num: number) => {
    if (num >= 1000) {
      return `${(num / 1000).toFixed(1)}к`;
    }
    return num.toLocaleString('ru-RU');
  };

  const formatCurrency = (num: number) => {
    if (num >= 1000) {
      return `₽${(num / 1000).toFixed(1)}к`;
    }
    return `₽${num.toLocaleString('ru-RU')}`;
  };
  return (
    <div className="relative">
      {/* Базовая карточка */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="bg-white dark:bg-slate-900 rounded-3xl p-8 border border-gray-200 dark:border-slate-800 relative overflow-hidden"
      >
        <div className="flex flex-col lg:flex-row items-start lg:items-center justify-between gap-6">
          {/* Левая часть */}
          <div className="flex-1">
              <div className="flex items-center gap-3 mb-4">
              <motion.div
                animate={{ rotate: [0, 5, -5, 0] }}
                transition={{ duration: 3, repeat: Infinity, ease: "easeInOut" }}
                className="w-12 h-12 bg-gradient-to-br from-emerald-100 to-teal-100 dark:from-emerald-900/30 dark:to-teal-900/30 rounded-xl flex items-center justify-center shadow-lg"
              >
                <BarChart3 className="w-6 h-6 text-emerald-600 dark:text-emerald-400" />
              </motion.div>
              <div>
                <div className="flex items-center gap-2">
                  <h2 className="text-2xl font-bold text-gray-900 dark:text-white">
                    Обзор Аккаунта
                  </h2>
                  <motion.div
                    animate={{ rotate: 360, scale: [1, 1.2, 1] }}
                    transition={{ rotate: { duration: 4, repeat: Infinity, ease: "linear" }, scale: { duration: 2, repeat: Infinity } }}
                  >
                    <Sparkles className="w-5 h-5 text-emerald-500" />
                  </motion.div>
                </div>
                <p className="text-sm text-gray-500 dark:text-gray-400">
                  Ключевые показатели вашего бизнеса
                </p>
              </div>
            </div>
            
            <div className="grid grid-cols-2 md:grid-cols-4 gap-6 mt-6">
              {[
                { label: "Всего пользователей", value: formatNumber(data.totalUsers), trend: data.usersTrend },
                { label: "Активность", value: data.activityRate, trend: data.activityTrend },
                { label: "Доход (месяц)", value: formatCurrency(data.mrr), trend: data.mrrTrend },
                { label: "Записи (30д)", value: formatNumber(data.sessions), trend: data.sessionsTrend },
              ].map((item, idx) => (
                <motion.div
                  key={idx}
                  initial={{ opacity: 0, x: -20 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: idx * 0.1 }}
                >
                  <p className="text-xs text-gray-500 dark:text-gray-400 mb-1">
                    {item.label}
                  </p>
                  <p className="text-2xl font-bold text-gray-900 dark:text-white tabular-nums">
                    {item.value}
                  </p>
                  <div className="flex items-center gap-1 mt-1">
                    <TrendingUp className="w-3 h-3 text-emerald-600" />
                    <span className="text-xs font-semibold text-emerald-600">
                      {item.trend}
                    </span>
                  </div>
                </motion.div>
              ))}
            </div>
          </div>

          {/* Правая часть - слоистые карточки */}
          <div className="relative w-full lg:w-64 h-48">
            {/* Задняя карточка */}
            <motion.div
              initial={{ opacity: 0, rotate: -5, scale: 0.95 }}
              animate={{ opacity: 1, rotate: -3, scale: 0.95 }}
              transition={{ delay: 0.2 }}
              className="absolute inset-0 bg-gradient-to-br from-emerald-400 to-teal-500 rounded-2xl transform translate-x-4 translate-y-4"
              style={{ zIndex: 1 }}
            />
            
            {/* Средняя карточка */}
            <motion.div
              initial={{ opacity: 0, rotate: -3, scale: 0.97 }}
              animate={{ opacity: 1, rotate: -1.5, scale: 0.97 }}
              transition={{ delay: 0.3 }}
              className="absolute inset-0 bg-gradient-to-br from-emerald-500 to-teal-600 rounded-2xl transform translate-x-2 translate-y-2"
              style={{ zIndex: 2 }}
            />
            
            {/* Передняя карточка */}
            <motion.div
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              whileHover={{ scale: 1.02 }}
              transition={{ delay: 0.4 }}
              className="absolute inset-0 bg-gradient-to-br from-emerald-600 via-teal-600 to-teal-700 rounded-2xl p-6 text-white shadow-2xl cursor-pointer"
              style={{ zIndex: 3 }}
            >
              {/* Блики */}
              <div className="absolute top-4 left-4 w-20 h-20 bg-white/20 rounded-full blur-2xl" />
              <div className="absolute bottom-4 right-4 w-16 h-16 bg-teal-300/30 rounded-full blur-xl" />
              <div className="flex flex-col justify-between h-full">
                <div>
                  <p className="text-emerald-100 text-xs font-medium mb-2">
                    ПРЕМИУМ ПЛАН
                  </p>
                  <p className="text-3xl font-bold tabular-nums">99.8%</p>
                  <p className="text-emerald-100 text-sm mt-1">Uptime</p>
                </div>
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-xs text-emerald-100">Следующий платёж</p>
                    <p className="text-sm font-bold">01.02.2025</p>
                  </div>
                  <motion.div
                    animate={{ rotate: 360 }}
                    transition={{ duration: 20, repeat: Infinity, ease: "linear" }}
                    className="w-10 h-10 bg-white/20 rounded-full flex items-center justify-center"
                  >
                    <BarChart3 className="w-5 h-5" />
                  </motion.div>
                </div>
              </div>
            </motion.div>
          </div>
        </div>

        {/* Декоративные элементы */}
        <div className="absolute top-0 right-0 w-96 h-96 bg-emerald-50 dark:bg-emerald-900/10 rounded-full blur-3xl -mr-48 -mt-48 opacity-50" />
      </motion.div>
    </div>
  );
}
