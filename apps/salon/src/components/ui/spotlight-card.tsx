"use client";

import { motion } from "framer-motion";
import React, { MouseEvent as ReactMouseEvent, useState } from "react";
import { cn } from "@/lib/utils";

export interface SpotlightCardProps extends React.HTMLAttributes<HTMLDivElement> {
  radius?: number;
  color?: string;
  children: React.ReactNode;
  className?: string;
}

export const SpotlightCard = ({
  children,
  radius = 350,
  color = "#262626",
  className,
  ...props
}: SpotlightCardProps) => {
  const [position, setPosition] = useState({ x: 0, y: 0 });
  const [isHovering, setIsHovering] = useState(false);

  function handleMouseMove({
    currentTarget,
    clientX,
    clientY,
  }: ReactMouseEvent<HTMLDivElement>) {
    const rect = currentTarget.getBoundingClientRect();
    setPosition({
      x: clientX - rect.left,
      y: clientY - rect.top
    });
  }

  const handleMouseEnter = () => setIsHovering(true);
  const handleMouseLeave = () => setIsHovering(false);

  return (
    <div
      className={cn(
        "group/spotlight p-0 rounded-3xl relative border border-neutral-800 bg-background/60 backdrop-blur-sm transition-all duration-300 overflow-hidden",
        className
      )}
      onMouseMove={handleMouseMove}
      onMouseEnter={handleMouseEnter}
      onMouseLeave={handleMouseLeave}
      {...props}
    >
      <div 
        className="pointer-events-none absolute z-0 -inset-px rounded-3xl opacity-0 transition duration-300 group-hover/spotlight:opacity-100"
        style={{
          backgroundColor: color,
          maskImage: isHovering 
            ? `radial-gradient(${radius}px circle at ${position.x}px ${position.y}px, white, transparent 80%)`
            : undefined,
        }}
      />
      {children}
    </div>
  );
}; 