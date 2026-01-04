import React from 'react';
import { Card } from '@/components/ui/card';

interface StatCardProps {
  label: string;
  value: number | string;
  icon?: React.ReactNode;
  description?: string;
  color?: 'primary' | 'success' | 'info' | 'warning' | 'destructive';
  trend?: {
    value: number;
    isPositive: boolean;
  };
}

const colorStyles = {
  primary: 'bg-gradient-to-br from-blue-500/10 to-blue-600/5 border-blue-200/50 dark:border-blue-900/50',
  success: 'bg-gradient-to-br from-emerald-500/10 to-emerald-600/5 border-emerald-200/50 dark:border-emerald-900/50',
  info: 'bg-gradient-to-br from-cyan-500/10 to-cyan-600/5 border-cyan-200/50 dark:border-cyan-900/50',
  warning: 'bg-gradient-to-br from-amber-500/10 to-amber-600/5 border-amber-200/50 dark:border-amber-900/50',
  destructive: 'bg-gradient-to-br from-red-500/10 to-red-600/5 border-red-200/50 dark:border-red-900/50',
};

const iconColors = {
  primary: 'text-blue-600 dark:text-blue-400',
  success: 'text-emerald-600 dark:text-emerald-400',
  info: 'text-cyan-600 dark:text-cyan-400',
  warning: 'text-amber-600 dark:text-amber-400',
  destructive: 'text-red-600 dark:text-red-400',
};

export function StatCard({
  label,
  value,
  icon,
  description,
  color = 'primary',
  trend,
}: StatCardProps) {
  return (
    <Card className={`${colorStyles[color]} transition-all duration-300 hover:shadow-lg backdrop-blur-sm`}>
      <div className="p-6 space-y-4">
        <div className="flex items-start justify-between">
          <div className="space-y-1 flex-1">
            <p className="text-sm font-medium text-muted-foreground">{label}</p>
            <div className="flex items-baseline gap-2">
              <p className="text-3xl font-bold tracking-tight">{value}</p>
              {trend && (
                <span className={`text-xs font-semibold ${trend.isPositive ? 'text-emerald-600 dark:text-emerald-400' : 'text-red-600 dark:text-red-400'}`}>
                  {trend.isPositive ? '+' : '-'}{Math.abs(trend.value)}%
                </span>
              )}
            </div>
          </div>
          {icon && (
            <div className={`p-3 rounded-lg ${colorStyles[color]} ${iconColors[color]}`}>
              {icon}
            </div>
          )}
        </div>
        {description && (
          <p className="text-xs text-muted-foreground">{description}</p>
        )}
      </div>
    </Card>
  );
}
