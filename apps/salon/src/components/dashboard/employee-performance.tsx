"use client";

import { useMemo } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { formatCurrency } from "@/lib/format-utils";
import { IconTrophy, IconStar } from "@tabler/icons-react";

export interface EmployeePerformanceData {
  id: string;
  name: string;
  image?: string;
  revenue: number;
  appointments: number;
  rating: number;
  completionRate: number;
}

interface EmployeePerformanceProps {
  employees: EmployeePerformanceData[];
  title?: string;
  description?: string;
  className?: string;
}

export function EmployeePerformance({
  employees,
  title = "Топ специалистов",
  description = "Лучшие результаты за период",
  className,
}: EmployeePerformanceProps) {
  // Сортируем по доходу
  const sortedEmployees = useMemo(() => {
    return [...employees].sort((a, b) => b.revenue - a.revenue);
  }, [employees]);

  // Находим максимальный доход для масштабирования progress bar
  const maxRevenue = useMemo(() => {
    return Math.max(...employees.map((e) => e.revenue), 1);
  }, [employees]);

  const getInitials = (name: string) => {
    return name
      .split(" ")
      .map((n) => n[0])
      .join("")
      .toUpperCase()
      .slice(0, 2);
  };

  return (
    <Card className={className}>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <IconTrophy className="h-5 w-5 text-primary" />
          {title}
        </CardTitle>
        <CardDescription>{description}</CardDescription>
      </CardHeader>
      <CardContent>
        <div className="space-y-6">
          {sortedEmployees.map((employee, index) => {
            const percentage = (employee.revenue / maxRevenue) * 100;
            const isTop3 = index < 3;

            return (
              <div key={employee.id} className="space-y-2">
                <div className="flex items-center gap-4">
                  {/* Rank */}
                  <div className="flex-shrink-0 w-8 text-center">
                    {isTop3 ? (
                      <Badge
                        variant={index === 0 ? "default" : "secondary"}
                        className="w-8 h-8 rounded-full flex items-center justify-center p-0"
                      >
                        {index + 1}
                      </Badge>
                    ) : (
                      <span className="text-sm text-muted-foreground">{index + 1}</span>
                    )}
                  </div>

                  {/* Avatar */}
                  <Avatar className="h-10 w-10">
                    <AvatarImage src={employee.image} alt={employee.name} />
                    <AvatarFallback>{getInitials(employee.name)}</AvatarFallback>
                  </Avatar>

                  {/* Info */}
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 mb-1">
                      <p className="font-medium truncate">{employee.name}</p>
                      <div className="flex items-center gap-1 text-xs text-muted-foreground">
                        <IconStar className="h-3 w-3 fill-yellow-400 text-yellow-400" />
                        <span>{employee.rating.toFixed(1)}</span>
                      </div>
                    </div>
                    <div className="flex items-center gap-4 text-xs text-muted-foreground">
                      <span>{employee.appointments} записей</span>
                      <span>•</span>
                      <span>{employee.completionRate}% выполнено</span>
                    </div>
                  </div>

                  {/* Revenue */}
                  <div className="text-right">
                    <p className="font-bold">{formatCurrency(employee.revenue)}</p>
                  </div>
                </div>

                {/* Progress bar */}
                <Progress value={percentage} className="h-2" />
              </div>
            );
          })}
        </div>
      </CardContent>
    </Card>
  );
}

// Mock данные для примера
export function generateMockEmployeeData(count: number = 5): EmployeePerformanceData[] {
  const names = [
    "Анна Иванова",
    "Мария Петрова",
    "Елена Сидорова",
    "Ольга Смирнова",
    "Татьяна Козлова",
    "Наталья Федорова",
    "Екатерина Волкова",
  ];

  return Array.from({ length: Math.min(count, names.length) }, (_, i) => ({
    id: `emp-${i}`,
    name: names[i],
    revenue: Math.round(50000 + Math.random() * 150000),
    appointments: Math.round(20 + Math.random() * 60),
    rating: 4 + Math.random() * 1,
    completionRate: Math.round(80 + Math.random() * 20),
  }));
}
