"use client";

import React from "react";
import { cn } from "@/lib/utils";
import { 
  Stepper, 
  StepperDescription, 
  StepperIndicator, 
  StepperItem, 
  StepperSeparator, 
  StepperTitle, 
  StepperTrigger 
} from "@/components/ui/stepper";
import { CalendarDays, Clock, CheckCircle, CreditCard } from "lucide-react";
import { EditableContent } from "./inline-editor";

interface HowItWorksProps extends React.HTMLAttributes<HTMLDivElement> {
  className?: string;
}

const bookingSteps = [
  {
    id: 1,
    title: "Выберите услугу",
    description: "Выберите нужную услугу из списка",
    icon: CalendarDays,
  },
  {
    id: 2,
    title: "Выберите время",
    description: "Укажите удобное для вас время",
    icon: Clock,
  },
  {
    id: 3,
    title: "Подтвердите данные",
    description: "Проверьте и подтвердите информацию",
    icon: CheckCircle,
  },
  {
    id: 4,
    title: "Готово!",
    description: "Ваша запись подтверждена",
    icon: CreditCard,
  },
];

export function HowItWorks({ className, ...props }: HowItWorksProps) {
  return (
    <>
      {/* Desktop version - positioned to the right */}
      <div 
        className={cn(
          "hidden lg:block max-w-sm rounded-xl border border-border/50 bg-card p-6 shadow-sm",
          className
        )} 
        {...props}
      >
        <div className="mb-4">
          <h3 className="text-xl font-semibold text-foreground">
            <EditableContent component="how-it-works" field="title" fieldType="text">
              Как это работает
            </EditableContent>
          </h3>
          <p className="text-sm text-muted-foreground">
            <EditableContent component="how-it-works" field="subtitle" fieldType="description">
              Процесс бронирования прост и занимает менее минуты
            </EditableContent>
          </p>
        </div>
        
        <Stepper 
          defaultValue={1} 
          orientation="vertical" 
          className="space-y-1"
        >
          {bookingSteps.map((step, index) => {
            const Icon = step.icon;
            return (
              <StepperItem 
                key={step.id} 
                step={step.id} 
                completed={step.id === 1}
              >
                <StepperTrigger className="w-full py-2">
                  <StepperIndicator className="mr-2">
                    <Icon className="h-4 w-4" />
                  </StepperIndicator>
                  <div className="text-left">
                    <StepperTitle>
                      <EditableContent component="how-it-works" field={`step-${step.id}-title`} fieldType="text">
                        {step.title}
                      </EditableContent>
                    </StepperTitle>
                    <StepperDescription className="text-xs">
                      <EditableContent component="how-it-works" field={`step-${step.id}-description`} fieldType="description">
                        {step.description}
                      </EditableContent>
                    </StepperDescription>
                  </div>
                </StepperTrigger>
                {index < bookingSteps.length - 1 && (
                  <StepperSeparator className="ml-3 h-6" />
                )}
              </StepperItem>
            );
          })}
        </Stepper>
      </div>

      {/* Mobile version - compact */}
      <div 
        className={cn(
          "lg:hidden w-full rounded-xl border border-border/50 bg-card p-5 shadow-sm",
          className
        )} 
        {...props}
      >
        <div className="mb-4 text-center">
          <h3 className="text-xl font-semibold text-foreground">
            <EditableContent component="how-it-works" field="title-mobile" fieldType="text">
              Как это работает
            </EditableContent>
          </h3>
          <p className="text-sm text-muted-foreground">
            <EditableContent component="how-it-works" field="subtitle-mobile" fieldType="description">
              Процесс бронирования прост и занимает менее минуты
            </EditableContent>
          </p>
        </div>
        
        <Stepper defaultValue={1} className="w-full">
          {bookingSteps.map((step, index) => {
            const Icon = step.icon;
            return (
              <StepperItem 
                key={step.id} 
                step={step.id} 
                completed={step.id === 1}
                className={index < bookingSteps.length - 1 ? "flex-1" : ""}
              >
                <StepperTrigger className="flex-col gap-2">
                  <StepperIndicator className="size-10">
                    <Icon className="h-5 w-5" />
                  </StepperIndicator>
                  <div className="text-center">
                    <StepperTitle className="text-xs">
                      <EditableContent component="how-it-works" field={`step-${step.id}-title-mobile`} fieldType="text">
                        {step.title}
                      </EditableContent>
                    </StepperTitle>
                  </div>
                </StepperTrigger>
                {index < bookingSteps.length - 1 && <StepperSeparator />}
              </StepperItem>
            );
          })}
        </Stepper>
      </div>
    </>
  );
} 