"use client";

import { useMemo } from "react";
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { formatCurrency } from "@/lib/format-utils";

export interface RevenueDataPoint {
  date: string;
  revenue: number;
  appointments: number;
}

interface RevenueChartProps {
  data: RevenueDataPoint[];
  title?: string;
  description?: string;
  className?: string;
}

export function RevenueChart({
  data,
  title = "Доходы",
  description = "Динамика доходов за период",
  className,
}: RevenueChartProps) {
  // Вычисляем общую статистику
  const stats = useMemo(() => {
    const totalRevenue = data.reduce((sum, item) => sum + item.revenue, 0);
    const totalAppointments = data.reduce((sum, item) => sum + item.appointments, 0);
    const avgRevenue = data.length > 0 ? totalRevenue / data.length : 0;

    return {
      totalRevenue,
      totalAppointments,
      avgRevenue,
    };
  }, [data]);

  // Форматируем данные для отображения
  const chartData = useMemo(() => {
    return data.map((item) => ({
      ...item,
      formattedDate: new Date(item.date).toLocaleDateString("ru-RU", {
        day: "numeric",
        month: "short",
      }),
    }));
  }, [data]);

  return (
    <Card className={className}>
      <CardHeader>
        <div className="flex items-center justify-between">
          <div>
            <CardTitle>{title}</CardTitle>
            <CardDescription>{description}</CardDescription>
          </div>
          <div className="text-right">
            <div className="text-2xl font-bold">{formatCurrency(stats.totalRevenue)}</div>
            <div className="text-sm text-muted-foreground">
              {stats.totalAppointments} записей
            </div>
          </div>
        </div>
      </CardHeader>
      <CardContent>
        <div className="h-[300px] w-full">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart
              data={chartData}
              margin={{
                top: 10,
                right: 10,
                left: 0,
                bottom: 0,
              }}
            >
              <defs>
                <linearGradient id="revenueGradient" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="hsl(var(--primary))" stopOpacity={0.3} />
                  <stop offset="95%" stopColor="hsl(var(--primary))" stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" className="stroke-muted" />
              <XAxis
                dataKey="formattedDate"
                stroke="hsl(var(--muted-foreground))"
                fontSize={12}
                tickLine={false}
                axisLine={false}
              />
              <YAxis
                stroke="hsl(var(--muted-foreground))"
                fontSize={12}
                tickLine={false}
                axisLine={false}
                tickFormatter={(value) => `${(value / 1000).toFixed(0)}k`}
              />
              <Tooltip
                content={({ active, payload }) => {
                  if (active && payload && payload.length) {
                    const data = payload[0].payload as RevenueDataPoint & {
                      formattedDate: string;
                    };
                    return (
                      <div className="rounded-lg border bg-background p-3 shadow-md">
                        <div className="grid gap-2">
                          <div className="flex flex-col">
                            <span className="text-xs text-muted-foreground">
                              {data.formattedDate}
                            </span>
                            <span className="font-bold">
                              {formatCurrency(data.revenue)}
                            </span>
                          </div>
                          <div className="flex items-center gap-2">
                            <span className="text-xs text-muted-foreground">
                              Записей:
                            </span>
                            <span className="text-sm font-medium">
                              {data.appointments}
                            </span>
                          </div>
                        </div>
                      </div>
                    );
                  }
                  return null;
                }}
              />
              <Area
                type="monotone"
                dataKey="revenue"
                stroke="hsl(var(--primary))"
                strokeWidth={2}
                fillOpacity={1}
                fill="url(#revenueGradient)"
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>

        {/* Дополнительная статистика */}
        <div className="mt-4 grid grid-cols-3 gap-4 border-t pt-4">
          <div>
            <div className="text-xs text-muted-foreground">Всего</div>
            <div className="text-lg font-bold">{formatCurrency(stats.totalRevenue)}</div>
          </div>
          <div>
            <div className="text-xs text-muted-foreground">Средний чек</div>
            <div className="text-lg font-bold">{formatCurrency(stats.avgRevenue)}</div>
          </div>
          <div>
            <div className="text-xs text-muted-foreground">Записей</div>
            <div className="text-lg font-bold">{stats.totalAppointments}</div>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
