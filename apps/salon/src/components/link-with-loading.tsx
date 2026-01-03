"use client";

import React from "react";
import Link, { LinkProps } from "next/link";
import { useLoading } from "./loading-provider";

// Расширяем интерфейс LinkProps, добавляя children
interface LinkWithLoadingProps extends LinkProps {
  children: React.ReactNode;
  className?: string;
}

export function LinkWithLoading({ 
  children, 
  className, 
  ...props 
}: LinkWithLoadingProps) {
  const { isLoading } = useLoading();
  
  return (
    <Link className={`${className} ${isLoading ? 'pointer-events-none' : ''}`} {...props}>
      {children}
    </Link>
  );
} 