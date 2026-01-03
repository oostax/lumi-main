import { z } from "zod";

// Типы согласий, которые можно получить от пользователя
export enum ConsentType {
  COOKIE_CONSENT = 'cookie_consent',
  DATA_PROCESSING = 'data_processing',
}

// Схема для валидации настроек согласия на использование cookie
export const cookieConsentSchema = z.object({
  performance: z.boolean().default(false),
  analytics: z.boolean().default(false),
  marketing: z.boolean().default(false),
  necessary: z.boolean().default(true).readonly(), // Необходимые cookie всегда включены
});

// Типы для экспорта
export type CookieConsentSettings = z.infer<typeof cookieConsentSchema>;

// Класс для управления согласиями пользователей
export class ConsentManager {
  private static COOKIE_CONSENT_KEY = 'salon_cookie_consent'; // Ключ для сохранения в localStorage
  private static COOKIE_CONSENT_VERSION = 'v1'; // Версия для обновления согласий при изменении политики

  // Проверка, дал ли пользователь согласие на использование cookie
  public static hasCookieConsent(): boolean {
    if (typeof window === 'undefined') return false;
    
    const storedConsent = localStorage.getItem(this.COOKIE_CONSENT_KEY);
    if (!storedConsent) return false;
    
    try {
      const consent = JSON.parse(storedConsent);
      return consent.version === this.COOKIE_CONSENT_VERSION && consent.accepted;
    } catch (e) {
      return false;
    }
  }

  // Сохранение согласия на использование cookie
  public static saveCookieConsent(settings: Partial<CookieConsentSettings>): void {
    if (typeof window === 'undefined') return;
    
    const finalSettings: CookieConsentSettings = {
      necessary: true, // Всегда включено
      performance: settings.performance ?? false,
      analytics: settings.analytics ?? false,
      marketing: settings.marketing ?? false,
    };
    
    localStorage.setItem(this.COOKIE_CONSENT_KEY, JSON.stringify({
      version: this.COOKIE_CONSENT_VERSION,
      accepted: true,
      timestamp: new Date().toISOString(),
      settings: finalSettings
    }));
    
    // Вызываем событие, чтобы другие компоненты могли обновить свое состояние
    const consentEvent = new CustomEvent('cookieConsentChanged', { 
      detail: { settings: finalSettings } 
    });
    window.dispatchEvent(consentEvent);
  }

  // Получение текущих настроек cookie
  public static getCookieSettings(): CookieConsentSettings {
    if (typeof window === 'undefined') {
      return {
        necessary: true,
        performance: false,
        analytics: false,
        marketing: false
      };
    }
    
    const storedConsent = localStorage.getItem(this.COOKIE_CONSENT_KEY);
    if (!storedConsent) {
      return {
        necessary: true,
        performance: false,
        analytics: false,
        marketing: false
      };
    }
    
    try {
      const consent = JSON.parse(storedConsent);
      return {
        necessary: true,
        performance: consent.settings?.performance || false,
        analytics: consent.settings?.analytics || false,
        marketing: consent.settings?.marketing || false
      };
    } catch (e) {
      return {
        necessary: true,
        performance: false,
        analytics: false,
        marketing: false
      };
    }
  }

  // Сброс согласия (удаление)
  public static resetCookieConsent(): void {
    if (typeof window === 'undefined') return;
    localStorage.removeItem(this.COOKIE_CONSENT_KEY);
    
    // Вызываем событие сброса согласия
    const resetEvent = new CustomEvent('cookieConsentReset');
    window.dispatchEvent(resetEvent);
  }
} 