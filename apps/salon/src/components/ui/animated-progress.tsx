"use client"

import { useEffect, useRef } from "react"
import { cn } from "@/lib/utils"
import { motion } from "framer-motion"

interface AnimatedProgressProps {
  currentStep: number
  totalSteps: number
  className?: string
}

export function AnimatedProgress({
  currentStep,
  totalSteps,
  className,
}: AnimatedProgressProps) {
  const progressRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (progressRef.current) {
      const width = `${(currentStep / (totalSteps - 1)) * 100}%`
      progressRef.current.style.width = width
    }
  }, [currentStep, totalSteps])

  return (
    <div className={cn("relative", className)}>
      <div className="relative">
        <div className="overflow-hidden">
          <div className="flex justify-between mb-2">
            {Array.from({ length: totalSteps }).map((_, index) => (
              <div key={index} className="text-sm font-medium">
                {index + 1}
              </div>
            ))}
          </div>

          <div className="h-2 bg-gray-200 rounded-full">
            <motion.div
              ref={progressRef}
              initial={{ width: 0 }}
              animate={{ width: `${(currentStep / (totalSteps - 1)) * 100}%` }}
              transition={{ duration: 0.5, ease: "easeInOut" }}
              className="h-full bg-primary rounded-full"
            />
          </div>

          <div className="flex justify-between mt-2">
            {Array.from({ length: totalSteps }).map((_, index) => (
              <div
                key={index}
                className={cn(
                  "flex items-center justify-center w-6 h-6 rounded-full -ml-3 -mr-3",
                  index === 0 && "ml-0",
                  index === totalSteps - 1 && "mr-0",
                  index <= currentStep
                    ? "bg-primary text-primary-foreground"
                    : "bg-gray-200 text-gray-500"
                )}
              >
                {index <= currentStep ? (
                  <svg
                    xmlns="http://www.w3.org/2000/svg"
                    className="w-4 h-4"
                    viewBox="0 0 20 20"
                    fill="currentColor"
                  >
                    <path
                      fillRule="evenodd"
                      d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z"
                      clipRule="evenodd"
                    />
                  </svg>
                ) : (
                  <span className="text-xs">{index + 1}</span>
                )}
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  )
} 