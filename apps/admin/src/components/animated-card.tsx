import * as React from "react";
import { cn } from "@/lib/utils";

interface AnimatedCardProps extends React.HTMLAttributes<HTMLDivElement> {
  variant?: "default" | "gradient" | "glow" | "glass";
  border?: boolean;
}

const AnimatedCard = React.forwardRef<HTMLDivElement, AnimatedCardProps>(
  ({ className, variant = "default", border = true, ...props }, ref) => {
    const baseClasses = cn(
      "rounded-2xl p-6 transition-all duration-300 animate-fade-in",
      border && "border border-border/50",
      "hover:shadow-xl hover:shadow-black/10 dark:hover:shadow-black/30"
    );

    const variantClasses = {
      default: "bg-card text-card-foreground",
      gradient:
        "bg-gradient-to-br from-primary/10 via-transparent to-accent/10 backdrop-blur-sm",
      glow: "bg-card text-card-foreground shadow-lg shadow-primary/20 dark:shadow-primary/10 hover:shadow-primary/30 dark:hover:shadow-primary/20",
      glass:
        "glass-effect bg-white/40 dark:bg-white/5 backdrop-blur-xl text-card-foreground",
    };

    return (
      <div
        ref={ref}
        className={cn(baseClasses, variantClasses[variant], className)}
        {...props}
      />
    );
  }
);

AnimatedCard.displayName = "AnimatedCard";

export { AnimatedCard };
