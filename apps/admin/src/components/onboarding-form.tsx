"use client";

import * as React from "react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { AnimatedCard } from "@/components/animated-card";
import { ArrowRight, ArrowLeft, Loader2, Check } from "lucide-react";
import { toast } from "sonner";

const steps = [
  { id: 1, title: "Основная информация", description: "Назначение компании" },
  { id: 2, title: "Контакты администратора", description: "Данные админа" },
  { id: 3, title: "Отрасль и тип", description: "Категоризация" },
  { id: 4, title: "План подписки", description: "Выбор плана" },
];

export function OnboardingForm() {
  const [currentStep, setCurrentStep] = useState(0);
  const [loading, setLoading] = useState(false);
  const [formData, setFormData] = useState({
    name: "",
    slug: "",
    adminName: "",
    adminEmail: "",
    adminPhone: "",
    industry: "",
    companyType: "",
    plan: "PROFESSIONAL",
  });

  const handleInputChange = (field: string, value: string) => {
    setFormData((prev) => ({ ...prev, [field]: value }));
  };

  const handleNext = () => {
    if (currentStep < steps.length - 1) {
      setCurrentStep(currentStep + 1);
    }
  };

  const handlePrev = () => {
    if (currentStep > 0) {
      setCurrentStep(currentStep - 1);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);

    try {
      const response = await fetch("/api/companies", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(formData),
      });

      if (!response.ok) throw new Error("Ошибка при создании компании");

      toast.success("Компания успешно создана!");
      setFormData({
        name: "",
        slug: "",
        adminName: "",
        adminEmail: "",
        adminPhone: "",
        industry: "",
        companyType: "",
        plan: "PROFESSIONAL",
      });
      setCurrentStep(0);
    } catch (error) {
      toast.error("Ошибка при создании компании");
    } finally {
      setLoading(false);
    }
  };

  const progress = ((currentStep + 1) / steps.length) * 100;

  return (
    <div className="max-w-2xl mx-auto">
      {/* Progress Bar */}
      <div className="mb-8">
        <div className="flex justify-between items-center mb-4">
          <h2 className="text-lg font-semibold">Шаг {currentStep + 1} из {steps.length}</h2>
          <span className="text-sm text-muted-foreground">{Math.round(progress)}%</span>
        </div>
        <div className="w-full h-3 bg-muted rounded-full overflow-hidden">
          <div
            className="h-full bg-gradient-to-r from-blue-500 via-purple-500 to-blue-600 transition-all duration-500 ease-out rounded-full"
            style={{ width: `${progress}%` }}
          />
        </div>

        {/* Step Indicators */}
        <div className="flex gap-2 mt-6">
          {steps.map((step, index) => (
            <button
              key={step.id}
              onClick={() => index <= currentStep && setCurrentStep(index)}
              className={`flex-1 py-3 px-4 rounded-lg text-sm font-medium transition-all ${
                index < currentStep
                  ? "bg-green-500/20 text-green-700 dark:text-green-400"
                  : index === currentStep
                  ? "bg-blue-500/20 text-blue-700 dark:text-blue-400 ring-1 ring-blue-500/50"
                  : "bg-muted text-muted-foreground"
              }`}
            >
              <div className="flex items-center justify-center gap-2">
                {index < currentStep && <Check className="w-4 h-4" />}
                <span className="hidden sm:inline">{step.title}</span>
              </div>
            </button>
          ))}
        </div>
      </div>

      {/* Form Content */}
      <form onSubmit={handleSubmit}>
        <AnimatedCard variant="gradient" className="p-8">
          <div className="animate-fade-in">
            {currentStep === 0 && (
              <div className="space-y-6">
                <div>
                  <Label htmlFor="name">Название компании *</Label>
                  <Input
                    id="name"
                    placeholder="например: Красота и Стиль"
                    value={formData.name}
                    onChange={(e) => handleInputChange("name", e.target.value)}
                    required
                    className="mt-2"
                  />
                </div>
                <div>
                  <Label htmlFor="slug">Slug (для URL) *</Label>
                  <Input
                    id="slug"
                    placeholder="красота-стиль (латиница, дефисы)"
                    value={formData.slug}
                    onChange={(e) => handleInputChange("slug", e.target.value)}
                    required
                    className="mt-2"
                  />
                  <p className="text-xs text-muted-foreground mt-2">Будет использоваться в URL: {formData.slug || "slug"}.salonapp.ru</p>
                </div>
              </div>
            )}

            {currentStep === 1 && (
              <div className="space-y-6">
                <div>
                  <Label htmlFor="adminName">ФИО администратора *</Label>
                  <Input
                    id="adminName"
                    placeholder="Иван Иванов"
                    value={formData.adminName}
                    onChange={(e) => handleInputChange("adminName", e.target.value)}
                    required
                    className="mt-2"
                  />
                </div>
                <div>
                  <Label htmlFor="adminEmail">Email администратора *</Label>
                  <Input
                    id="adminEmail"
                    type="email"
                    placeholder="admin@example.com"
                    value={formData.adminEmail}
                    onChange={(e) => handleInputChange("adminEmail", e.target.value)}
                    required
                    className="mt-2"
                  />
                </div>
                <div>
                  <Label htmlFor="adminPhone">Телефон администратора</Label>
                  <Input
                    id="adminPhone"
                    placeholder="+7 (999) 000-00-00"
                    value={formData.adminPhone}
                    onChange={(e) => handleInputChange("adminPhone", e.target.value)}
                    className="mt-2"
                  />
                </div>
              </div>
            )}

            {currentStep === 2 && (
              <div className="space-y-6">
                <div>
                  <Label htmlFor="industry">Отрасль *</Label>
                  <Select value={formData.industry} onValueChange={(value) => handleInputChange("industry", value)}>
                    <SelectTrigger className="mt-2">
                      <SelectValue placeholder="Выберите отрасль" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="BEAUTY">Бьюти & Красота</SelectItem>
                      <SelectItem value="FITNESS">Фитнес</SelectItem>
                      <SelectItem value="MEDICINE">Медицина</SelectItem>
                      <SelectItem value="EDUCATION">Образование</SelectItem>
                      <SelectItem value="SERVICES">Услуги</SelectItem>
                      <SelectItem value="GENERAL">Общее</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <Label htmlFor="companyType">Тип компании *</Label>
                  <Select value={formData.companyType} onValueChange={(value) => handleInputChange("companyType", value)}>
                    <SelectTrigger className="mt-2">
                      <SelectValue placeholder="Выберите тип" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="SOLO">Одна точка</SelectItem>
                      <SelectItem value="MULTI_LOCATION">Несколько точек</SelectItem>
                      <SelectItem value="NETWORK">Сеть</SelectItem>
                      <SelectItem value="FRANCHISE">Франшиза</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>
            )}

            {currentStep === 3 && (
              <div className="space-y-6">
                <div>
                  <Label htmlFor="plan">План подписки *</Label>
                  <Select value={formData.plan} onValueChange={(value) => handleInputChange("plan", value)}>
                    <SelectTrigger className="mt-2">
                      <SelectValue placeholder="Выберите план" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="PROFESSIONAL">Professional - $99/месяц</SelectItem>
                      <SelectItem value="BUSINESS">Business - $299/месяц</SelectItem>
                      <SelectItem value="ENTERPRISE">Enterprise - По запросу</SelectItem>
                    </SelectContent>
                  </Select>
                  <p className="text-sm text-muted-foreground mt-4 p-4 bg-blue-50 dark:bg-blue-900/20 rounded-lg">
                    Компания получит 14 дней пробного периода после активации.
                  </p>
                </div>
              </div>
            )}
          </div>
        </AnimatedCard>

        {/* Navigation */}
        <div className="flex gap-3 mt-8">
          <Button
            type="button"
            variant="outline"
            onClick={handlePrev}
            disabled={currentStep === 0 || loading}
            className="flex-1 gap-2"
          >
            <ArrowLeft className="w-4 h-4" />
            Назад
          </Button>
          {currentStep === steps.length - 1 ? (
            <Button
              type="submit"
              disabled={loading}
              className="flex-1 gap-2 bg-gradient-to-r from-blue-500 to-purple-500 hover:from-blue-600 hover:to-purple-600"
            >
              {loading ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  Создание...
                </>
              ) : (
                <>
                  <Check className="w-4 h-4" />
                  Создать компанию
                </>
              )}
            </Button>
          ) : (
            <Button
              type="button"
              onClick={handleNext}
              className="flex-1 gap-2 bg-gradient-to-r from-blue-500 to-purple-500 hover:from-blue-600 hover:to-purple-600"
            >
              Далее
              <ArrowRight className="w-4 h-4" />
            </Button>
          )}
        </div>
      </form>
    </div>
  );
}
