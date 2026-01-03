"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Separator } from "@/components/ui/separator";
import { Badge } from "@/components/ui/badge";
import {
  CheckCircle2,
  Circle,
  Loader2,
  ArrowRight,
  ArrowLeft,
  AlertCircle,
} from "lucide-react";

export interface Step {
  id: string;
  title: string;
  description: string;
  fields: StepField[];
  validate?: (data: Record<string, any>) => string | null;
}

export interface StepField {
  name: string;
  label: string;
  type: "text" | "password" | "textarea" | "select";
  placeholder?: string;
  required?: boolean;
  description?: string;
  options?: { value: string; label: string }[];
}

interface DeploymentWizardProps {
  steps: Step[];
  onComplete: (data: Record<string, any>) => Promise<void>;
  onCancel?: () => void;
  title: string;
  description: string;
}

export function DeploymentWizard({
  steps,
  onComplete,
  onCancel,
  title,
  description,
}: DeploymentWizardProps) {
  const [currentStep, setCurrentStep] = useState(0);
  const [formData, setFormData] = useState<Record<string, any>>({});
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [completedSteps, setCompletedSteps] = useState<Set<number>>(new Set());

  const updateField = (name: string, value: any) => {
    setFormData((prev) => ({ ...prev, [name]: value }));
    // Очищаем ошибку для этого поля
    if (errors[name]) {
      setErrors((prev) => {
        const newErrors = { ...prev };
        delete newErrors[name];
        return newErrors;
      });
    }
  };

  const validateStep = (stepIndex: number): boolean => {
    const step = steps[stepIndex];
    const stepErrors: Record<string, string> = {};

    // Проверяем обязательные поля
    step.fields.forEach((field) => {
      if (field.required && !formData[field.name]) {
        stepErrors[field.name] = `${field.label} обязателен для заполнения`;
      }
    });

    // Выполняем кастомную валидацию
    if (step.validate) {
      const validationError = step.validate(formData);
      if (validationError) {
        // Если ошибка не привязана к конкретному полю, показываем общую
        stepErrors._general = validationError;
      }
    }

    setErrors(stepErrors);
    return Object.keys(stepErrors).length === 0;
  };

  const handleNext = () => {
    if (validateStep(currentStep)) {
      setCompletedSteps((prev) => new Set([...prev, currentStep]));
      if (currentStep < steps.length - 1) {
        setCurrentStep(currentStep + 1);
      } else {
        handleSubmit();
      }
    }
  };

  const handlePrevious = () => {
    if (currentStep > 0) {
      setCurrentStep(currentStep - 1);
    }
  };

  const handleSubmit = async () => {
    setIsSubmitting(true);
    try {
      await onComplete(formData);
    } catch (error) {
      console.error("Submission error:", error);
      setErrors({
        _general: error instanceof Error ? error.message : "Произошла ошибка",
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  const currentStepData = steps[currentStep];
  const progress = ((currentStep + 1) / steps.length) * 100;

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold tracking-tight">{title}</h2>
        <p className="text-sm text-muted-foreground mt-1">{description}</p>
      </div>

      {/* Прогресс-бар */}
      <div className="space-y-2">
        <div className="flex items-center justify-between text-sm">
          <span className="text-muted-foreground">
            Шаг {currentStep + 1} из {steps.length}
          </span>
          <span className="text-muted-foreground">{Math.round(progress)}%</span>
        </div>
        <div className="w-full bg-muted rounded-full h-2">
          <div
            className="bg-primary h-2 rounded-full transition-all duration-300"
            style={{ width: `${progress}%` }}
          />
        </div>
      </div>

      {/* Индикаторы шагов */}
      <div className="flex items-center justify-between gap-2 overflow-x-auto pb-2">
        {steps.map((step, index) => (
          <div
            key={step.id}
            className={`flex items-center gap-2 flex-1 min-w-0 ${
              index < steps.length - 1 ? "flex-1" : ""
            }`}
          >
            <div className="flex flex-col items-center gap-1 flex-shrink-0">
              {completedSteps.has(index) ? (
                <CheckCircle2 className="h-6 w-6 text-primary" />
              ) : index === currentStep ? (
                <div className="h-6 w-6 rounded-full border-2 border-primary bg-primary flex items-center justify-center">
                  <span className="text-xs font-bold text-primary-foreground">
                    {index + 1}
                  </span>
                </div>
              ) : (
                <Circle className="h-6 w-6 text-muted-foreground" />
              )}
              <span
                className={`text-xs text-center ${
                  index === currentStep
                    ? "font-semibold text-foreground"
                    : "text-muted-foreground"
                }`}
              >
                {step.title}
              </span>
            </div>
            {index < steps.length - 1 && (
              <ArrowRight className="h-4 w-4 text-muted-foreground flex-shrink-0 mx-1" />
            )}
          </div>
        ))}
      </div>

      <Separator />

      {/* Форма текущего шага */}
      <Card>
        <CardHeader>
          <CardTitle>{currentStepData.title}</CardTitle>
          <CardDescription>{currentStepData.description}</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4 pt-0">
          {errors._general && (
            <div className="p-3 bg-destructive/10 border border-destructive/20 rounded flex items-start gap-2">
              <AlertCircle className="h-4 w-4 text-destructive mt-0.5 flex-shrink-0" />
              <p className="text-sm text-destructive">{errors._general}</p>
            </div>
          )}

          {currentStepData.fields.map((field) => (
            <div key={field.name} className="space-y-2">
              <Label htmlFor={field.name}>
                {field.label}
                {field.required && <span className="text-destructive ml-1">*</span>}
              </Label>
              {field.description && (
                <p className="text-xs text-muted-foreground">{field.description}</p>
              )}
              {field.type === "textarea" ? (
                <textarea
                  id={field.name}
                  className={`w-full min-h-[100px] px-3 py-2 text-sm border rounded-md ${
                    errors[field.name] ? "border-destructive" : ""
                  }`}
                  placeholder={field.placeholder}
                  value={formData[field.name] || ""}
                  onChange={(e) => updateField(field.name, e.target.value)}
                />
              ) : field.type === "select" ? (
                <select
                  id={field.name}
                  className={`w-full px-3 py-2 text-sm border rounded-md ${
                    errors[field.name] ? "border-destructive" : ""
                  }`}
                  value={formData[field.name] || ""}
                  onChange={(e) => updateField(field.name, e.target.value)}
                >
                  <option value="">Выберите...</option>
                  {field.options?.map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </select>
              ) : (
                <Input
                  id={field.name}
                  type={field.type}
                  placeholder={field.placeholder}
                  value={formData[field.name] || ""}
                  onChange={(e) => updateField(field.name, e.target.value)}
                  className={errors[field.name] ? "border-destructive" : ""}
                />
              )}
              {errors[field.name] && (
                <p className="text-xs text-destructive">{errors[field.name]}</p>
              )}
            </div>
          ))}
        </CardContent>
      </Card>

      {/* Кнопки навигации */}
      <div className="flex items-center justify-between">
        <div>
          {onCancel && (
            <Button variant="ghost" onClick={onCancel} disabled={isSubmitting}>
              Отмена
            </Button>
          )}
        </div>
        <div className="flex gap-2">
          {currentStep > 0 && (
            <Button
              variant="outline"
              onClick={handlePrevious}
              disabled={isSubmitting}
            >
              <ArrowLeft className="mr-2 h-4 w-4" />
              Назад
            </Button>
          )}
          <Button onClick={handleNext} disabled={isSubmitting}>
            {isSubmitting ? (
              <>
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                Обработка...
              </>
            ) : currentStep === steps.length - 1 ? (
              <>
                Завершить
                <CheckCircle2 className="ml-2 h-4 w-4" />
              </>
            ) : (
              <>
                Далее
                <ArrowRight className="ml-2 h-4 w-4" />
              </>
            )}
          </Button>
        </div>
      </div>
    </div>
  );
}



