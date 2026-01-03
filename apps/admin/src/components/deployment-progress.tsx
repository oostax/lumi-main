"use client";

import * as React from "react";
import { cn } from "@/lib/utils";
import { CheckCircle2, Circle, AlertCircle, Loader2 } from "lucide-react";

export interface DeploymentStep {
  id: string;
  label: string;
  status: "pending" | "loading" | "completed" | "error";
  description?: string;
}

interface DeploymentProgressProps extends React.HTMLAttributes<HTMLDivElement> {
  steps: DeploymentStep[];
  currentStep?: number;
}

const getStepIcon = (status: DeploymentStep["status"]) => {
  switch (status) {
    case "completed":
      return <CheckCircle2 className="w-6 h-6 text-green-500" />;
    case "loading":
      return <Loader2 className="w-6 h-6 text-blue-500 animate-spin" />;
    case "error":
      return <AlertCircle className="w-6 h-6 text-red-500" />;
    default:
      return <Circle className="w-6 h-6 text-muted-foreground" />;
  }
};

const DeploymentProgress = React.forwardRef<
  HTMLDivElement,
  DeploymentProgressProps
>(({ steps, currentStep = 0, className, ...props }, ref) => {
  const progress = ((currentStep + 1) / steps.length) * 100;

  return (
    <div ref={ref} className={cn("space-y-6", className)} {...props}>
      {/* Progress bar */}
      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <h3 className="font-semibold text-sm">
            Шаг {currentStep + 1} из {steps.length}
          </h3>
          <span className="text-xs text-muted-foreground">{Math.round(progress)}%</span>
        </div>
        <div className="w-full h-2 bg-muted rounded-full overflow-hidden">
          <div
            className="h-full bg-gradient-to-r from-blue-500 to-purple-500 transition-all duration-500 ease-out"
            style={{ width: `${progress}%` }}
          />
        </div>
      </div>

      {/* Steps */}
      <div className="space-y-4">
        {steps.map((step, index) => (
          <div key={step.id} className="flex gap-4">
            <div className="relative flex flex-col items-center">
              <div className="animate-fade-in">{getStepIcon(step.status)}</div>
              {index < steps.length - 1 && (
                <div
                  className={cn(
                    "w-1 h-8 my-2 transition-colors",
                    index < currentStep
                      ? "bg-green-500"
                      : index === currentStep
                      ? "bg-blue-500"
                      : "bg-muted"
                  )}
                />
              )}
            </div>
            <div className="flex-1 pt-1">
              <p className="font-medium text-sm">{step.label}</p>
              {step.description && (
                <p className="text-xs text-muted-foreground mt-1">
                  {step.description}
                </p>
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
});

DeploymentProgress.displayName = "DeploymentProgress";

export { DeploymentProgress };
