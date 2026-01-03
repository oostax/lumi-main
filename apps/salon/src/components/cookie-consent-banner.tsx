"use client";

import { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { ConsentManager, ConsentType } from "@/lib/consent-manager";
import { X } from "lucide-react";
import Link from "next/link";

export function CookieConsentBanner() {
  const [isOpen, setIsOpen] = useState(false);
  const [showDetailedSettings, setShowDetailedSettings] = useState(false);
  const [consentSettings, setConsentSettings] = useState({
    performance: false,
    analytics: false,
    marketing: false,
    necessary: true,
  });

  useEffect(() => {
    // Проверяем, есть ли уже согласие пользователя
    const hasConsent = ConsentManager.hasCookieConsent();
    
    // Если согласия нет, показываем баннер
    if (!hasConsent) {
      // Небольшая задержка для лучшего UX
      const timer = setTimeout(() => {
        setIsOpen(true);
      }, 1000);
      
      return () => clearTimeout(timer);
    }
  }, []);

  // Обработчик принятия всех cookie
  const handleAcceptAll = () => {
    const settings = {
      performance: true,
      analytics: true,
      marketing: true,
      necessary: true,
    };
    
    ConsentManager.saveCookieConsent(settings);
    setIsOpen(false);
  };

  // Обработчик принятия только необходимых cookie
  const handleAcceptNecessary = () => {
    const settings = {
      performance: false,
      analytics: false,
      marketing: false,
      necessary: true,
    };
    
    ConsentManager.saveCookieConsent(settings);
    setIsOpen(false);
  };

  // Обработчик сохранения пользовательских настроек
  const handleSaveSettings = () => {
    ConsentManager.saveCookieConsent(consentSettings);
    setIsOpen(false);
  };

  // Обработчик изменения настроек
  const handleToggleSetting = (setting: string) => {
    setConsentSettings(prev => ({
      ...prev,
      [setting]: !prev[setting as keyof typeof prev],
    }));
  };

  // Если баннер скрыт, не рендерим ничего
  if (!isOpen) return null;

  return (
    <div className="fixed inset-x-0 bottom-0 z-[100] p-4 md:p-6">
      <div className="max-w-7xl mx-auto bg-background/95 backdrop-blur-sm border border-border/40 rounded-lg shadow-lg overflow-hidden">
        {showDetailedSettings ? (
          <div className="p-6">
            <div className="flex justify-between items-center mb-4">
              <h2 className="text-lg font-semibold">Настройки файлов cookie</h2>
              <Button 
                variant="ghost" 
                size="icon" 
                className="h-8 w-8" 
                onClick={() => setShowDetailedSettings(false)}
              >
                <X className="h-4 w-4" />
              </Button>
            </div>
            
            <div className="space-y-4 my-6">
              <div className="flex items-center justify-between pb-3 border-b">
                <div>
                  <Label className="font-medium text-base">Необходимые</Label>
                  <p className="text-sm text-muted-foreground mt-1">
                    Эти файлы cookie необходимы для работы сайта и не могут быть отключены.
                  </p>
                </div>
                <Switch checked disabled />
              </div>
              
              <div className="flex items-center justify-between pb-3 border-b">
                <div>
                  <Label className="font-medium text-base">Производительность</Label>
                  <p className="text-sm text-muted-foreground mt-1">
                    Помогают улучшить работу сайта за счёт сбора информации о ваших действиях.
                  </p>
                </div>
                <Switch 
                  checked={consentSettings.performance}
                  onCheckedChange={() => handleToggleSetting('performance')}
                />
              </div>
              
              <div className="flex items-center justify-between pb-3 border-b">
                <div>
                  <Label className="font-medium text-base">Аналитика</Label>
                  <p className="text-sm text-muted-foreground mt-1">
                    Помогают понять, как посетители взаимодействуют с сайтом, для его улучшения.
                  </p>
                </div>
                <Switch 
                  checked={consentSettings.analytics}
                  onCheckedChange={() => handleToggleSetting('analytics')}
                />
              </div>
              
              <div className="flex items-center justify-between pb-3">
                <div>
                  <Label className="font-medium text-base">Маркетинг</Label>
                  <p className="text-sm text-muted-foreground mt-1">
                    Используются для персонализации рекламы и отслеживания её эффективности.
                  </p>
                </div>
                <Switch 
                  checked={consentSettings.marketing}
                  onCheckedChange={() => handleToggleSetting('marketing')}
                />
              </div>
            </div>
            
            <div className="flex flex-wrap gap-3 justify-end mt-4">
              <Button variant="outline" onClick={handleAcceptNecessary}>
                Только необходимые
              </Button>
              <Button onClick={handleSaveSettings}>
                Сохранить настройки
              </Button>
            </div>
          </div>
        ) : (
          <div className="p-4 md:p-6">
            <h2 className="text-lg font-semibold mb-2">Мы используем файлы cookie</h2>
            <p className="text-sm text-muted-foreground mb-4">
              Этот веб-сайт использует файлы cookie для улучшения вашего опыта и 
              персонализации. Нажимая «Принять все», вы соглашаетесь с использованием всех 
              типов cookie. Вы можете настроить свои предпочтения или принять только необходимые.
            </p>
            
            <div className="text-sm mb-4">
              <Link 
                href="/privacy" 
                className="text-primary hover:underline"
                onClick={(e) => e.stopPropagation()}
              >
                Подробнее о нашей политике конфиденциальности
              </Link>
            </div>
            
            <div className="flex flex-wrap gap-3">
              <Button variant="outline" onClick={() => setShowDetailedSettings(true)}>
                Настройки cookie
              </Button>
              <Button variant="outline" onClick={handleAcceptNecessary}>
                Только необходимые
              </Button>
              <Button onClick={handleAcceptAll}>
                Принять все
              </Button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
} 