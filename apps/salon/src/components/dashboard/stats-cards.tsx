"use client";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { formatCurrency } from "@/lib/format-utils";
import { 
  IconArrowUpRight, 
  IconArrowDownRight,
  IconTrendingUp,
  IconCalendar,
  IconUsers,
  IconCash
} from "@tabler/icons-react";
import { cn } from "@/lib/utils";

export interface StatCardData {
  title: string;
  value: string | number;
  change?: number;
  changeLabel?: string;
  icon: React.ComponentType<{ className?: string }>;
  format?: "currency" | "number" | "percent";
}

interface StatsCardsProps {
  stats: StatCardData[];
  className?: string;
}

export function StatsCards({ stats, className }: StatsCardsProps) {
  return (
    <div className={cn("grid gap-4 md:grid-cols-2 lg:grid-cols-4", className)}>
      {stats.map((stat, index) => {
        const Icon = stat.icon;
        const isPositive = stat.change !== undefined && stat.change > 0;
        const isNegative = stat.change !== undefined && stat.change < 0;

        let formattedValue = stat.value;
        if (stat.format === "currency" && typeof stat.value === "number") {
          formattedValue = formatCurrency(stat.value);
        } else if (stat.format === "percent" && typeof stat.value === "number") {
          formattedValue = `${stat.value.toFixed(1)}%`;
        }

        return (
          <Card key={index}>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">
                {stat.title}
              </CardTitle>
              <Icon className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{formattedValue}</div>
              {stat.change !== undefined && (
                <div className="flex items-center gap-1 text-xs text-muted-foreground mt-1">
                  {isPositive && (
                    <IconArrowUpRight className="h-4 w-4 text-green-500" />
                  )}
                  {isNegative && (
                    <IconArrowDownRight className="h-4 w-4 text-red-500" />
                  )}
                  <span
                    className={cn(
                      "font-medium",
                      isPositive && "text-green-500",
                      isNegative && "text-red-500"
                    )}
                  >
                    {Math.abs(stat.change)}%
                  </span>
                  {stat.changeLabel && (
                    <span className="text-muted-foreground">{stat.changeLabel}</span>
                  )}
                </div>
              )}
            </CardContent>
          </Card>
        );
      })}
    </div>
  );
}

// Предустановленные наборы статистики
export const defaultRevenueStats = (data: {
  totalRevenue: number;
  revenueChange: number;
  totalAppointments: number;
  appointmentsChange: number;
  avgCheck: number;
  avgCheckChange: number;
  conversionRate: number;
  conversionChange: number;
}): StatCardData[] => [
  {
    title: "Общий доход",
    value: data.totalRevenue,
    change: data.revenueChange,
    changeLabel: "vs прошлый период",
    icon: IconCash,
    format: "currency",
  },
  {
    title: "Записи",
    value: data.totalAppointments,
    change: data.appointmentsChange,
    changeLabel: "vs прошлый период",
    icon: IconCalendar,
    format: "number",
  },
  {
    title: "Средний чек",
    value: data.avgCheck,
    change: data.avgCheckChange,
    changeLabel: "vs прошлый период",
    icon: IconTrendingUp,
    format: "currency",
  },
  {
    title: "Конверсия",
    value: data.conversionRate,
    change: data.conversionChange,
    changeLabel: "vs прошлый период",
    icon: IconUsers,
    format: "percent",
  },
];
