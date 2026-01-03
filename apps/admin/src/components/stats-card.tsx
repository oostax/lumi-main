import * as React from "react";
import { cn } from "@/lib/utils";

interface StatsCardProps extends React.HTMLAttributes<HTMLDivElement> {
  label: string;
  value: string | number;
  icon?: React.ReactNode;
  trend?: number;
  color?: "primary" | "success" | "warning" | "destructive" | "info";
}

const colorClasses = {
  primary: "border-l-primary bg-gradient-to-br from-primary/5 to-transparent",
  success: "border-l-green-500 bg-gradient-to-br from-green-500/5 to-transparent",
  warning: "border-l-yellow-500 bg-gradient-to-br from-yellow-500/5 to-transparent",
  destructive: "border-l-red-500 bg-gradient-to-br from-red-500/5 to-transparent",
  info: "border-l-blue-500 bg-gradient-to-br from-blue-500/5 to-transparent",
};

const StatsCard = React.forwardRef<HTMLDivElement, StatsCardProps>(
  (
    { label, value, icon, trend, color = "primary", className, ...props },
    ref
  ) => {
    return (
      <div
        ref={ref}
        className={cn(
          "rounded-2xl border-l-4 bg-card text-card-foreground p-6 shadow-lg shadow-black/5 dark:shadow-black/20 hover:shadow-xl transition-shadow duration-300 animate-fade-in",
          colorClasses[color],
          className
        )}
        {...props}
      >
        <div className="flex items-start justify-between">
          <div className="space-y-2 flex-1">
            <p className="text-sm font-medium text-muted-foreground uppercase tracking-wider">
              {label}
            </p>
            <p className="text-3xl font-bold tracking-tight">{value}</p>
          </div>
          {icon && <div className="text-2xl opacity-60">{icon}</div>}
        </div>
        {trend !== undefined && (
          <div className="mt-4 flex items-center gap-2">
            <span
              className={cn(
                "text-xs font-semibold",
                trend >= 0 ? "text-green-600" : "text-red-600"
              )}
            >
              {trend >= 0 ? "+" : ""}{trend}%
            </span>
            <span className="text-xs text-muted-foreground">vs last month</span>
          </div>
        )}
      </div>
    );
  }
);

StatsCard.displayName = "StatsCard";

export { StatsCard };
