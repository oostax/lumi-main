import { SiteSettings } from "@/components/site-settings-provider";

// Возможные модули платформы
export type TenantModule =
  | "onlineBooking"
  | "inventory"
  | "loyalty"
  | "payroll"
  | "networkAnalytics";

export type TenantIndustry =
  | "GENERAL"
  | "BEAUTY"
  | "MEDICINE"
  | "FITNESS"
  | "EDUCATION"
  | "SERVICES";

export type TenantCompanyType =
  | "SOLO"
  | "MULTI_LOCATION"
  | "NETWORK"
  | "FRANCHISE";

export interface TenantModulesConfig {
  onlineBooking: boolean;
  inventory: boolean;
  loyalty: boolean;
  payroll: boolean;
  networkAnalytics: boolean;
}

export interface TenantConfig {
  industry: TenantIndustry;
  companyType: TenantCompanyType;
  modules: TenantModulesConfig;
}

// Базовая конфигурация по умолчанию (совпадает с lumi-admin)
export const DEFAULT_TENANT_CONFIG: TenantConfig = {
  industry: "GENERAL",
  companyType: "SOLO",
  modules: {
    onlineBooking: true,
    inventory: false,
    loyalty: true,
    payroll: false,
    networkAnalytics: false,
  },
};

/**
 * Извлекает конфигурацию тенанта из SiteSettings.data, если она там есть.
 * Пока lumi-admin не прокидывает реальные значения, используем только дефолты.
 */
export function deriveTenantConfigFromSiteSettings(
  settings: SiteSettings | null
): TenantConfig {
  // Берём дефолт и поверх накатываем то, что пришло из SiteSettings
  const cfg: TenantConfig = { ...DEFAULT_TENANT_CONFIG };

  if (!settings) return cfg;

  const rawIndustry = (settings.industry || "").toUpperCase();
  if (["GENERAL", "BEAUTY", "MEDICINE", "FITNESS", "EDUCATION", "SERVICES"].includes(rawIndustry)) {
    cfg.industry = rawIndustry as TenantIndustry;
  }

  const rawCompanyType = (settings.companyType || "").toUpperCase();
  if (["SOLO", "MULTI_LOCATION", "NETWORK", "FRANCHISE"].includes(rawCompanyType)) {
    cfg.companyType = rawCompanyType as TenantCompanyType;
  }

  const modules = settings.modules;
  if (modules && typeof modules === "object") {
    const keys: TenantModule[] = [
      "onlineBooking",
      "inventory",
      "loyalty",
      "payroll",
      "networkAnalytics",
    ];
    for (const key of keys) {
      if (Object.prototype.hasOwnProperty.call(modules, key)) {
        cfg.modules[key] = Boolean((modules as Record<string, unknown>)[key]);
      }
    }
  }

  return cfg;
}

/**
 * Возвращает конфигурацию тенанта, объединяя дефолты и данные настроек сайта.
 * От полагается, что COMPANY_INDUSTRY env (если установлен) имеет приоритет над API данными.
 */
export function getTenantConfig(settings: SiteSettings | null): TenantConfig {
  const cfg = deriveTenantConfigFromSiteSettings(settings);
  
  // Поверяем если COMPANY_INDUSTRY был инъецирован ис окружения (layout.tsx)
  if (typeof window !== 'undefined') {
    type WindowWithCompanyIndustry = Window & { __COMPANY_INDUSTRY__?: string };
    const envIndustry = (window as WindowWithCompanyIndustry).__COMPANY_INDUSTRY__;
    if (envIndustry) {
      const rawIndustry = envIndustry.toUpperCase();
      if (["GENERAL", "BEAUTY", "MEDICINE", "FITNESS", "EDUCATION", "SERVICES"].includes(rawIndustry)) {
        cfg.industry = rawIndustry as TenantIndustry;
      }
    }
  }
  
  return cfg;
}

/**
 * Проверяет, включен ли модуль в конфигурации тенанта
 */
export function isModuleEnabled(
  config: TenantConfig | null | undefined,
  module: TenantModule
): boolean {
  const cfg = config ?? DEFAULT_TENANT_CONFIG;
  return !!cfg.modules[module];
}
