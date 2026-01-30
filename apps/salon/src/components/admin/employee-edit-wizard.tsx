"use client";

import { useState, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { 
  IconCheck, 
  IconChevronRight, 
  IconChevronLeft,
  IconBuildingStore,
  IconCalendar,
  IconSettings,
  IconClockExclamation,
  IconEye,
  IconSparkles,
  IconAlertCircle
} from "@tabler/icons-react";
import { cn } from "@/lib/utils";
import { toast } from "sonner";
import { withRetry, parseApiError } from "@/lib/api-utils";
import { Skeleton } from "@/components/ui/skeleton";
import EmployeeSalonsManager from "./employee-salons-manager";
import EmployeeScheduleManager from "./employee-schedule-manager";

interface Step {
  id: string;
  title: string;
  description: string;
  icon: React.ComponentType<{ className?: string }>;
}

const steps: Step[] = [
  {
    id: "salons",
    title: "Салоны",
    description: "Выберите салоны, в которых работает сотрудник",
    icon: IconBuildingStore,
  },
  {
    id: "schedule-mode",
    title: "Режим расписания",
    description: "Настройте способ управления расписанием",
    icon: IconSettings,
  },
  {
    id: "schedule",
    title: "Расписание",
    description: "Настройте регулярное расписание работы",
    icon: IconCalendar,
  },
  {
    id: "exceptions",
    title: "Исключения",
    description: "Добавьте особые дни и исключения",
    icon: IconClockExclamation,
  },
  {
    id: "review",
    title: "Проверка",
    description: "Проверьте все настройки перед сохранением",
    icon: IconEye,
  },
];

interface EmployeeEditWizardProps {
  employeeId: string;
  onComplete?: () => void;
}

export default function EmployeeEditWizard({ employeeId, onComplete }: EmployeeEditWizardProps) {
  const [currentStep, setCurrentStep] = useState(0);
  const [completedSteps, setCompletedSteps] = useState<Set<number>>(new Set());
  const [scheduleMode, setScheduleMode] = useState<"inherit" | "custom">("inherit");
  const [selectedSalonId, setSelectedSalonId] = useState<string>("");
  const [employeeSalons, setEmployeeSalons] = useState<{ id: string; name: string }[]>([]);
  const [validationErrors, setValidationErrors] = useState<string[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [apiError, setApiError] = useState<string | null>(null);

  const isStepCompleted = (stepIndex: number) => completedSteps.has(stepIndex);
  const isStepAccessible = (stepIndex: number) => {
    if (stepIndex === 0) return true;
    return completedSteps.has(stepIndex - 1);
  };

  // Валидация текущего шага
  const validateCurrentStep = (): boolean => {
    const errors: string[] = [];
    
    switch (steps[currentStep].id) {
      case "salons":
        if (employeeSalons.length === 0) {
          errors.push("Необходимо добавить хотя бы один салон");
        }
        break;
        
      case "schedule-mode":
        // Всегда валидно, т.к. есть значение по умолчанию
        break;
        
      case "schedule":
        if (scheduleMode === "custom" && !selectedSalonId) {
          errors.push("Выберите салон для настройки расписания");
        }
        break;
        
      case "exceptions":
        // Исключения опциональны
        break;
        
      case "review":
        // Финальная проверка всех данных
        if (employeeSalons.length === 0) {
          errors.push("Добавьте хотя бы один салон");
        }
        break;
    }
    
    setValidationErrors(errors);
    
    if (errors.length > 0) {
      errors.forEach(error => toast.error(error));
      return false;
    }
    
    return true;
  };

  const handleNext = async () => {
    // Валидация перед переходом
    if (!validateCurrentStep()) {
      return;
    }
    
    setIsLoading(true);
    setApiError(null);
    
    try {
      // Если это финальный шаг, сохраняем данные
      if (currentStep === steps.length - 1) {
        await withRetry(
          async () => {
            // Здесь можно добавить финальное сохранение, если нужно
            return Promise.resolve();
          },
          {
            maxRetries: 3,
            onRetry: (attempt) => {
              toast.info(`Повторная попытка ${attempt}/3...`);
            },
          }
        );
        
        onComplete?.();
      } else {
        // Обычный переход к следующему шагу
        setCompletedSteps((prev) => new Set([...prev, currentStep]));
        setCurrentStep((prev) => prev + 1);
        setValidationErrors([]);
      }
    } catch (error) {
      const apiError = parseApiError(error);
      setApiError(apiError.message);
      toast.error(apiError.message);
    } finally {
      setIsLoading(false);
    }
  };

  const handleBack = () => {
    if (currentStep > 0) {
      setCurrentStep((prev) => prev - 1);
    }
  };

  const handleStepClick = (stepIndex: number) => {
    if (isStepAccessible(stepIndex)) {
      setCurrentStep(stepIndex);
    }
  };

  // Animation variants
  const containerVariants = {
    hidden: { opacity: 0 },
    visible: {
      opacity: 1,
      transition: {
        staggerChildren: 0.1,
      },
    },
  };

  const itemVariants = {
    hidden: { opacity: 0, y: 20 },
    visible: {
      opacity: 1,
      y: 0,
      transition: { duration: 0.5 },
    },
  };

  const stepContentVariants = {
    enter: (direction: number) => ({
      x: direction > 0 ? 1000 : -1000,
      opacity: 0,
    }),
    center: {
      zIndex: 1,
      x: 0,
      opacity: 1,
    },
    exit: (direction: number) => ({
      zIndex: 0,
      x: direction < 0 ? 1000 : -1000,
      opacity: 0,
    }),
  };

  const [direction, setDirection] = useState(0);

  useEffect(() => {
    setDirection(0);
  }, [currentStep]);

  const renderStepContent = () => {
    // Показываем skeleton во время загрузки
    if (isLoading && currentStep === steps.length - 1) {
      return (
        <div className="space-y-6">
          <Skeleton className="h-12 w-full" />
          <Skeleton className="h-32 w-full" />
          <Skeleton className="h-12 w-3/4" />
        </div>
      );
    }

    switch (steps[currentStep].id) {
      case "salons":
        return (
          <div className="space-y-6">
            <EmployeeSalonsManager 
              employeeId={employeeId}
              onSalonsChange={(salons) => {
                setEmployeeSalons(salons);
                if (salons.length > 0) {
                  setSelectedSalonId(salons[0].id);
                }
                // Очищаем ошибки валидации при изменении
                if (salons.length > 0) {
                  setValidationErrors([]);
                }
              }}
            />
            
            {/* Показываем ошибки валидации */}
            {validationErrors.length > 0 && (
              <motion.div
                initial={{ opacity: 0, y: -10 }}
                animate={{ opacity: 1, y: 0 }}
                className="p-4 bg-destructive/10 border border-destructive/20 rounded-lg flex items-start gap-3"
              >
                <IconAlertCircle className="h-5 w-5 text-destructive flex-shrink-0 mt-0.5" />
                <div className="flex-1">
                  <p className="font-medium text-destructive">Необходимо исправить:</p>
                  <ul className="mt-2 space-y-1 text-sm text-destructive/90">
                    {validationErrors.map((error, index) => (
                      <li key={index}>• {error}</li>
                    ))}
                  </ul>
                </div>
              </motion.div>
            )}
          </div>
        );

      case "schedule-mode":
        return (
          <div className="space-y-8">
            <div className="text-center mb-8">
              <h3 className="text-2xl font-bold mb-2">Выберите режим расписания</h3>
              <p className="text-muted-foreground">
                Определите, как будет управляться расписание сотрудника
              </p>
            </div>

            <div className="grid md:grid-cols-2 gap-6 max-w-4xl mx-auto">
              <motion.div
                whileHover={{ scale: 1.02 }}
                whileTap={{ scale: 0.98 }}
              >
                <Card
                  className={cn(
                    "cursor-pointer transition-all duration-300 border-2",
                    scheduleMode === "inherit"
                      ? "border-primary shadow-lg shadow-primary/20"
                      : "border-border hover:border-primary/50"
                  )}
                  onClick={() => setScheduleMode("inherit")}
                >
                  <CardContent className="p-6 space-y-4">
                    <div className="flex items-center justify-between">
                      <div className="p-3 rounded-full bg-primary/10">
                        <IconBuildingStore className="h-6 w-6 text-primary" />
                      </div>
                      {scheduleMode === "inherit" && (
                        <motion.div
                          initial={{ scale: 0 }}
                          animate={{ scale: 1 }}
                          className="p-1 rounded-full bg-primary"
                        >
                          <IconCheck className="h-4 w-4 text-primary-foreground" />
                        </motion.div>
                      )}
                    </div>
                    <div>
                      <h4 className="font-semibold text-lg mb-2">Наследовать от салона</h4>
                      <p className="text-sm text-muted-foreground">
                        Расписание сотрудника будет автоматически совпадать с расписанием салона.
                        Идеально для стандартных рабочих графиков.
                      </p>
                    </div>
                    <div className="flex items-center gap-2 text-sm text-primary">
                      <IconSparkles className="h-4 w-4" />
                      <span>Рекомендуется</span>
                    </div>
                  </CardContent>
                </Card>
              </motion.div>

              <motion.div
                whileHover={{ scale: 1.02 }}
                whileTap={{ scale: 0.98 }}
              >
                <Card
                  className={cn(
                    "cursor-pointer transition-all duration-300 border-2",
                    scheduleMode === "custom"
                      ? "border-primary shadow-lg shadow-primary/20"
                      : "border-border hover:border-primary/50"
                  )}
                  onClick={() => setScheduleMode("custom")}
                >
                  <CardContent className="p-6 space-y-4">
                    <div className="flex items-center justify-between">
                      <div className="p-3 rounded-full bg-primary/10">
                        <IconSettings className="h-6 w-6 text-primary" />
                      </div>
                      {scheduleMode === "custom" && (
                        <motion.div
                          initial={{ scale: 0 }}
                          animate={{ scale: 1 }}
                          className="p-1 rounded-full bg-primary"
                        >
                          <IconCheck className="h-4 w-4 text-primary-foreground" />
                        </motion.div>
                      )}
                    </div>
                    <div>
                      <h4 className="font-semibold text-lg mb-2">Индивидуальное расписание</h4>
                      <p className="text-sm text-muted-foreground">
                        Настройте уникальное расписание для сотрудника независимо от салона.
                        Подходит для гибких графиков.
                      </p>
                    </div>
                    <div className="flex items-center gap-2 text-sm text-muted-foreground">
                      <IconCalendar className="h-4 w-4" />
                      <span>Полный контроль</span>
                    </div>
                  </CardContent>
                </Card>
              </motion.div>
            </div>
          </div>
        );

      case "schedule":
        return (
          <div className="space-y-6">
            {scheduleMode === "inherit" ? (
              <div className="text-center py-12">
                <motion.div
                  initial={{ scale: 0 }}
                  animate={{ scale: 1 }}
                  transition={{ type: "spring", stiffness: 200, damping: 15 }}
                  className="inline-flex p-6 rounded-full bg-primary/10 mb-6"
                >
                  <IconBuildingStore className="h-12 w-12 text-primary" />
                </motion.div>
                <h3 className="text-2xl font-bold mb-2">Расписание наследуется от салона</h3>
                <p className="text-muted-foreground max-w-md mx-auto">
                  Сотрудник будет работать по расписанию салона. Вы можете перейти к настройке исключений.
                </p>
              </div>
            ) : (
              <EmployeeScheduleManager 
                employeeId={employeeId}
                salonId={selectedSalonId}
              />
            )}
          </div>
        );

      case "exceptions":
        return (
          <div className="space-y-6">
            <div className="text-center mb-6">
              <h3 className="text-2xl font-bold mb-2">Исключения в расписании</h3>
              <p className="text-muted-foreground">
                Добавьте особые дни, отпуска и изменения в обычном расписании
              </p>
            </div>
            <EmployeeScheduleManager 
              employeeId={employeeId}
              salonId={selectedSalonId}
            />
          </div>
        );

      case "review":
        return (
          <div className="space-y-8">
            <div className="text-center">
              <motion.div
                initial={{ scale: 0 }}
                animate={{ scale: 1 }}
                transition={{ type: "spring", stiffness: 200, damping: 15 }}
                className="inline-flex p-6 rounded-full bg-primary/10 mb-6"
              >
                <IconCheck className="h-12 w-12 text-primary" />
              </motion.div>
              <h3 className="text-2xl font-bold mb-2">Настройка завершена!</h3>
              <p className="text-muted-foreground max-w-md mx-auto">
                Проверьте все настройки перед сохранением. Вы можете вернуться к любому шагу для изменений.
              </p>
            </div>

            <div className="max-w-2xl mx-auto space-y-4">
              {steps.slice(0, -1).map((step, index) => (
                <motion.div
                  key={step.id}
                  initial={{ opacity: 0, x: -20 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: index * 0.1 }}
                >
                  <Card
                    className={cn(
                      "cursor-pointer hover:shadow-md transition-all",
                      isStepCompleted(index) && "border-primary/50"
                    )}
                    onClick={() => handleStepClick(index)}
                  >
                    <CardContent className="p-4 flex items-center gap-4">
                      <div className={cn(
                        "p-2 rounded-full",
                        isStepCompleted(index) ? "bg-primary/10" : "bg-muted"
                      )}>
                        <step.icon className={cn(
                          "h-5 w-5",
                          isStepCompleted(index) ? "text-primary" : "text-muted-foreground"
                        )} />
                      </div>
                      <div className="flex-1">
                        <h4 className="font-medium">{step.title}</h4>
                        <p className="text-sm text-muted-foreground">{step.description}</p>
                      </div>
                      {isStepCompleted(index) && (
                        <IconCheck className="h-5 w-5 text-primary" />
                      )}
                    </CardContent>
                  </Card>
                </motion.div>
              ))}
            </div>
          </div>
        );

      default:
        return null;
    }
  };

  return (
    <div className="space-y-8">
      {/* Hero Section with Progress */}
      <motion.div
        variants={containerVariants}
        initial="hidden"
        animate="visible"
        className="relative"
      >
        {/* Background Gradient */}
        <div className="absolute inset-0 -z-10 h-full w-full bg-gradient-to-br from-primary/5 via-transparent to-purple-500/5 rounded-3xl" />
        
        <Card className="border-none shadow-2xl bg-gradient-to-br from-background via-background to-primary/5">
          <CardContent className="p-8 md:p-12">
            {/* Steps Navigation */}
            <div className="mb-8">
              <div className="flex items-center justify-between mb-4">
                {steps.map((step, index) => {
                  const Icon = step.icon;
                  const isActive = currentStep === index;
                  const isCompleted = isStepCompleted(index);
                  const isAccessible = isStepAccessible(index);

                  return (
                    <div key={step.id} className="flex items-center flex-1">
                      <motion.button
                        whileHover={isAccessible ? { scale: 1.05 } : {}}
                        whileTap={isAccessible ? { scale: 0.95 } : {}}
                        onClick={() => handleStepClick(index)}
                        disabled={!isAccessible}
                        className={cn(
                          "relative flex flex-col items-center gap-2 group",
                          !isAccessible && "opacity-50 cursor-not-allowed"
                        )}
                      >
                        {/* Step Circle */}
                        <div
                          className={cn(
                            "flex items-center justify-center w-12 h-12 rounded-full border-2 transition-all duration-300",
                            isActive && "border-primary bg-primary shadow-lg shadow-primary/50",
                            isCompleted && !isActive && "border-primary bg-primary/10",
                            !isActive && !isCompleted && "border-muted bg-background"
                          )}
                        >
                          {isCompleted && !isActive ? (
                            <IconCheck className="h-5 w-5 text-primary" />
                          ) : (
                            <Icon
                              className={cn(
                                "h-5 w-5 transition-colors",
                                isActive && "text-primary-foreground",
                                isCompleted && !isActive && "text-primary",
                                !isActive && !isCompleted && "text-muted-foreground"
                              )}
                            />
                          )}
                        </div>

                        {/* Step Label */}
                        <div className="text-center">
                          <p
                            className={cn(
                              "text-xs font-medium hidden sm:block transition-colors",
                              isActive && "text-primary",
                              !isActive && "text-muted-foreground"
                            )}
                          >
                            {step.title}
                          </p>
                        </div>
                      </motion.button>

                      {/* Connector Line */}
                      {index < steps.length - 1 && (
                        <div className="flex-1 h-0.5 mx-2 bg-border relative overflow-hidden">
                          <motion.div
                            initial={{ width: "0%" }}
                            animate={{
                              width: isStepCompleted(index) ? "100%" : "0%",
                            }}
                            transition={{ duration: 0.5 }}
                            className="absolute inset-y-0 left-0 bg-primary"
                          />
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>

              {/* Current Step Info */}
              <motion.div
                key={currentStep}
                initial={{ opacity: 0, y: -10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.3 }}
                className="text-center"
              >
                <h2 className="text-3xl font-bold mb-2">{steps[currentStep].title}</h2>
                <p className="text-muted-foreground">{steps[currentStep].description}</p>
              </motion.div>
            </div>
          </CardContent>
        </Card>
      </motion.div>

      {/* Step Content */}
      <AnimatePresence mode="wait" custom={direction}>
        <motion.div
          key={currentStep}
          custom={direction}
          variants={stepContentVariants}
          initial="enter"
          animate="center"
          exit="exit"
          transition={{
            x: { type: "spring", stiffness: 300, damping: 30 },
            opacity: { duration: 0.2 },
          }}
        >
          <Card className="shadow-xl border-2">
            <CardContent className="p-8">
              {renderStepContent()}
            </CardContent>
          </Card>
        </motion.div>
      </AnimatePresence>

      {/* Navigation Buttons */}
      <motion.div
        variants={itemVariants}
        className="flex items-center justify-between gap-4"
      >
        <Button
          variant="outline"
          onClick={handleBack}
          disabled={currentStep === 0}
          className="gap-2"
          size="lg"
        >
          <IconChevronLeft className="h-4 w-4" />
          Назад
        </Button>

        <div className="text-sm text-muted-foreground">
          Шаг {currentStep + 1} из {steps.length}
        </div>

        <Button
          onClick={handleNext}
          disabled={isLoading || validationErrors.length > 0}
          className={cn(
            "gap-2",
            validationErrors.length > 0 && "opacity-50"
          )}
          size="lg"
        >
          {isLoading ? (
            <>
              <div className="h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent"></div>
              Загрузка...
            </>
          ) : currentStep === steps.length - 1 ? (
            <>
              <IconCheck className="h-4 w-4" />
              Завершить
            </>
          ) : (
            <>
              Далее
              <IconChevronRight className="h-4 w-4" />
            </>
          )}
        </Button>
      </motion.div>
      
      {/* Validation hint */}
      {validationErrors.length > 0 && (
        <motion.p
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          className="text-center text-sm text-destructive"
        >
          Исправьте ошибки выше перед продолжением
        </motion.p>
      )}
      
      {/* API Error */}
      {apiError && (
        <motion.div
          initial={{ opacity: 0, y: -10 }}
          animate={{ opacity: 1, y: 0 }}
          className="p-4 bg-destructive/10 border border-destructive/20 rounded-lg flex items-start gap-3"
        >
          <IconAlertCircle className="h-5 w-5 text-destructive flex-shrink-0 mt-0.5" />
          <div className="flex-1">
            <p className="font-medium text-destructive">Ошибка при выполнении запроса</p>
            <p className="mt-1 text-sm text-destructive/90">{apiError}</p>
          </div>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => setApiError(null)}
            className="ml-auto"
          >
            Закрыть
          </Button>
        </motion.div>
      )}
    </div>
  );
}
