"use client";

import React from "react";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import { cva, type VariantProps } from "class-variance-authority";

// Определяем варианты для анимированного badge
const animatedBadgeVariants = cva(
  "relative overflow-hidden animate-pulse",
  {
    variants: {
      variant: {
        default: "before:bg-primary/20 after:bg-primary/10",
        secondary: "before:bg-secondary/20 after:bg-secondary/10",
        destructive: "before:bg-destructive/20 after:bg-destructive/10",
        outline: "before:bg-primary/20 after:bg-primary/10",
      },
      animation: {
        pulse: "animate-pulse",
        glow: "animated-badge-glow",
        shimmer: "animated-badge-shimmer",
      },
    },
    defaultVariants: {
      variant: "default",
      animation: "glow",
    },
  }
);

export interface AnimatedBadgeProps
  extends React.HTMLAttributes<HTMLDivElement>,
    VariantProps<typeof animatedBadgeVariants> {
  badgeClassName?: string;
}

const AnimatedBadge = React.forwardRef<HTMLDivElement, AnimatedBadgeProps>(
  ({ className, variant, animation, badgeClassName, children, ...props }, ref) => {
    return (
      <div
        ref={ref}
        className={cn(animatedBadgeVariants({ variant, animation }), className)}
        {...props}
      >
        <style jsx>{`
          .animated-badge-glow {
            position: relative;
            display: inline-block;
          }
          
          .animated-badge-glow::before {
            content: '';
            position: absolute;
            inset: -10px;
            z-index: -1;
            background: radial-gradient(circle, var(--primary) 0%, transparent 70%);
            opacity: 0;
            animation: glow 3s infinite;
            border-radius: inherit;
          }
          
          @keyframes glow {
            0% { opacity: 0.1; transform: scale(0.95); }
            50% { opacity: 0.3; transform: scale(1.05); }
            100% { opacity: 0.1; transform: scale(0.95); }
          }
          
          .animated-badge-shimmer {
            position: relative;
            overflow: hidden;
          }
          
          .animated-badge-shimmer::after {
            content: '';
            position: absolute;
            top: 0;
            left: -100%;
            width: 50%;
            height: 100%;
            background: linear-gradient(
              90deg,
              transparent,
              var(--primary) 10%,
              var(--primary) 30%,
              transparent 50%
            );
            opacity: 0.2;
            animation: shimmer 3s infinite;
          }
          
          @keyframes shimmer {
            0% { left: -100%; }
            100% { left: 200%; }
          }
        `}</style>
        <Badge 
          variant={variant === "outline" ? "outline" : "default"} 
          className={cn(badgeClassName)}
        >
          {children}
        </Badge>
      </div>
    );
  }
);
AnimatedBadge.displayName = "AnimatedBadge";

export { AnimatedBadge }; 