"use client";

import { useState, useMemo, useEffect } from "react";
import { RevenueChart, RevenueDataPoint } from "@/components/dashboard/revenue-chart";
import { StatsCards, defaultRevenueStats } from "@/components/dashboard/stats-cards";
import { EmployeePerformance, EmployeePerformanceData } from "@/components/dashboard/employee-performance";
import { groupByWeek, groupByMonth } from "@/lib/dashboard-utils";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { 
  IconCalendar,
  IconCalendarWeek,
  IconCalendarMonth
} from "@tabler/icons-react";
import { cn } from "@/lib/utils";
import { toast } from "sonner";

type TimeRange = "day" | "week" | "month";

export default function DashboardPage() {
  const [timeRange, setTimeRange] = useState<TimeRange>("day");
  const [rawData, setRawData] = useState<RevenueDataPoint[]>([]);
  const [statsData, setStatsData] = useState<any>(null);
  const [employeeData, setEmployeeData] = useState<EmployeePerformanceData[]>([]);
  const [loading, setLoading] = useState(true);

  // Загрузка данных
  useEffect(() => {
    async function loadDashboardData() {
      setLoading(true);
      try {
        const [revenueRes, statsRes, employeesRes] = await Promise.all([
          fetch("/api/dashboard/revenue?days=30"),
          fetch("/api/dashboard/stats"),
          fetch("/api/dashboard/employees"),
        ]);

        if (!revenueRes.ok || !statsRes.ok || !employeesRes.ok) {
          throw new Error("Failed to fetch dashboard data");
        }

        const [revenue, stats, employees] = await Promise.all([
          revenueRes.json(),
          statsRes.json(),
          employeesRes.json(),
        ]);

        setRawData(revenue);
        setStatsData(stats);
        setEmployeeData(employees);
      } catch (error) {
        console.error("Error loading dashboard:", error);
        toast.error("Не удалось загрузить данные Dashboard");
      } finally {
        setLoading(false);
      }
    }

    loadDashboardData();
  }, []);

  // Группируем данные в зависимости от выбранного периода
  const chartData = useMemo(() => {
    switch (timeRange) {
      case "week":
        return groupByWeek(rawData);
      case "month":
        return groupByMonth(rawData);
      default:
        return rawData;
    }
  }, [rawData, timeRange]);

  // Вычисляем статистику
  const stats = useMemo(() => {
    if (!statsData) return [];
    return defaultRevenueStats(statsData);
  }, [statsData]);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Dashboard</h1>
          <p className="text-muted-foreground">
            Обзор статистики и аналитики клиники
          </p>
        </div>

        {/* Time range selector */}
        <div className="flex items-center gap-2">
          <Button
            variant={timeRange === "day" ? "default" : "outline"}
            size="sm"
            onClick={() => setTimeRange("day")}
            className={cn("gap-2")}
          >
            <IconCalendar className="h-4 w-4" />
            День
          </Button>
          <Button
            variant={timeRange === "week" ? "default" : "outline"}
            size="sm"
            onClick={() => setTimeRange("week")}
            className={cn("gap-2")}
          >
            <IconCalendarWeek className="h-4 w-4" />
            Неделя
          </Button>
          <Button
            variant={timeRange === "month" ? "default" : "outline"}
            size="sm"
            onClick={() => setTimeRange("month")}
            className={cn("gap-2")}
          >
            <IconCalendarMonth className="h-4 w-4" />
            Месяц
          </Button>
        </div>
      </div>

      {/* Stats Cards */}
      {loading ? (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
          {[...Array(4)].map((_, i) => (
            <Skeleton key={i} className="h-32" />
          ))}
        </div>
      ) : (
        <StatsCards stats={stats} />
      )}

      {/* Charts Grid */}
      <div className="grid gap-6 lg:grid-cols-2">
        {/* Revenue Chart */}
        {loading ? (
          <Skeleton className="h-[500px]" />
        ) : (
          <RevenueChart
            data={chartData}
            title="Динамика доходов"
            description={`Доходы по ${timeRange === "day" ? "дням" : timeRange === "week" ? "неделям" : "месяцам"}`}
          />
        )}

        {/* Employee Performance */}
        {loading ? (
          <Skeleton className="h-[500px]" />
        ) : (
          <EmployeePerformance
            employees={employeeData}
            title="Топ специалистов"
            description="Лучшие результаты за месяц"
          />
        )}
      </div>
    </div>
  );
} 