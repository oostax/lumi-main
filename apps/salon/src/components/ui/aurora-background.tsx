"use client";
import { cn } from "@/lib/utils";
import React, { ReactNode } from "react";

interface AuroraBackgroundProps extends React.HTMLProps<HTMLDivElement> {
  children: ReactNode;
  showRadialGradient?: boolean;
  intensity?: "low" | "medium" | "high";
}

export const AuroraBackground = ({
  className,
  children,
  showRadialGradient = true,
  intensity = "medium",
  ...props
}: AuroraBackgroundProps) => {
  // Определяем уровень интенсивности эффекта
  const opacityByIntensity = {
    low: "opacity-30",
    medium: "opacity-50",
    high: "opacity-70"
  };

  const opacityClass = opacityByIntensity[intensity];

  return (
    <div
      className={cn(
        "relative flex flex-col items-center justify-center bg-transparent text-foreground transition-bg w-full scrollbar-hide",
        className
      )}
      {...props}
    >
      <div className="absolute inset-0 overflow-hidden w-full scrollbar-hide">
        <div
          className={cn(
            `
          [--white-gradient:repeating-linear-gradient(100deg,var(--white)_0%,var(--white)_7%,var(--transparent)_10%,var(--transparent)_12%,var(--white)_16%)]
          [--dark-gradient:repeating-linear-gradient(100deg,var(--black)_0%,var(--black)_7%,var(--transparent)_10%,var(--transparent)_12%,var(--black)_16%)]
          [--aurora:repeating-linear-gradient(100deg,var(--blue-500)_10%,var(--indigo-300)_15%,var(--blue-300)_20%,var(--violet-200)_25%,var(--blue-400)_30%)]
          [background-image:var(--white-gradient),var(--aurora)]
          dark:[background-image:var(--dark-gradient),var(--aurora)]
          [background-size:300%,_200%]
          [background-position:50%_50%,50%_50%]
          filter blur-[10px] invert dark:invert-0
          animate-aurora
          after:content-[""] after:absolute after:inset-0 after:[background-image:var(--white-gradient),var(--aurora)] 
          after:dark:[background-image:var(--dark-gradient),var(--aurora)]
          after:[background-size:200%,_100%] 
          after:animate-aurora
          after:[background-attachment:fixed] after:mix-blend-difference
          pointer-events-none
          absolute -inset-[10px] w-[calc(100%+20px)] will-change-transform`,
            opacityClass,
            showRadialGradient &&
              `[mask-image:radial-gradient(ellipse_at_100%_0%,black_10%,var(--transparent)_70%)]`
          )}
        ></div>
      </div>
      {children}
    </div>
  );
};
