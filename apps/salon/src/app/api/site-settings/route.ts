import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { auth } from '@/lib/auth';
import { CacheProvider } from '@/lib/cache-provider';
import { db, withTenantSchema } from "@/lib/db";
import { serverCache } from "@/lib/server-cache";
import { logger } from '@/lib/production-logger';
import { getTenantSlug } from '@/lib/tenant';


// Тип для настроек сайта
type SiteSettingsData = Record<string, unknown>;

const CACHE_KEY = "site_settings";
const CACHE_TTL = 60 * 5; // 5 минут

// Добавляем заголовок для кэширования на фронтенде
export const revalidate = 300; // 5 минут

// Получение настроек сайта
export async function GET(request: NextRequest) {
  try {
    // Получаем tenant из headers (установлен middleware) или query parameter
    const tenantSlugFromHeader = request.headers.get('x-tenant-slug');
    const tenantSlugFromQuery = request.nextUrl.searchParams.get('tenant');
    const tenantSlug = tenantSlugFromQuery || tenantSlugFromHeader;

    logger.info(`[SITE_SETTINGS_GET] Request for tenant: ${tenantSlug || 'default'}`);

    // Используем tenant-specific cache key
    const cacheKey = tenantSlug ? `${CACHE_KEY}_${tenantSlug}` : CACHE_KEY;

    // Используем withTenantSchema для переключения search_path
    const settings = await serverCache.get(cacheKey, async () => {
      logger.info(`[SITE_SETTINGS_GET] Cache miss for tenant: ${tenantSlug || 'default'}, fetching from database`);
      
      return await withTenantSchema(tenantSlug, async (prisma) => {
        // Функция для получения данных, если их нет в кэше
        let settings = await prisma.siteSettings.findUnique({
          where: {
            id: 'default'
          }
        });

      if (!settings) {
        logger.info(`[SITE_SETTINGS_GET] Settings not found for tenant: ${tenantSlug || 'default'}, creating default settings`);
        // Создаем настройки по умолчанию (без жёсткой привязки к индустрии —
        // индустрию определяем по переменным окружения ниже)
        settings = await prisma.siteSettings.create({
          data: {
            id: 'default',
            data: {
              projectName: "Lumi Salon",
              headerTitle: "Lumi Salon",
              subTitle: "Beauty & Style",
              baseTheme: "light",
            }
          }
        });
        }

        return settings;
      });
    }, { ttl: CACHE_TTL });

    // Привязываем индустрию и шаблон лендинга к COMPANY_INDUSTRY из окружения.
    // Это гарантирует, что витрина будет соответствовать отрасли компании,
    // даже если в БД нет явно записанных полей industry/landingTemplate.
    const rawIndustry = (process.env.COMPANY_INDUSTRY || 'GENERAL').toUpperCase();
    const industry = [
      'GENERAL',
      'BEAUTY',
      'MEDICINE',
      'FITNESS',
      'EDUCATION',
      'SERVICES',
    ].includes(rawIndustry)
      ? rawIndustry
      : 'GENERAL';

    const baseData: any = settings.data || {};

    const defaultTemplateByIndustry: Record<string, string> = {
      BEAUTY: 'beauty_default',
      MEDICINE: 'medicine_default',
      FITNESS: 'fitness_default',
      EDUCATION: 'education_default',
      SERVICES: 'services_default',
      GENERAL: 'default',
    };

    const mergedData = {
      ...baseData,
      // если в БД уже записана индустрия — не трогаем, иначе берём из окружения
      industry: baseData.industry || industry,
      companyType: baseData.companyType || 'SOLO',
      landingTemplate:
        baseData.landingTemplate || defaultTemplateByIndustry[industry] || 'default',
    };

    return new NextResponse(
      JSON.stringify(mergedData),
      {
        status: 200,
        headers: {
          "Content-Type": "application/json; charset=utf-8",
          "Cache-Control": "public, max-age=300, s-maxage=300", // Кэшировать на 5 минут
        }
      }
    );
  } catch (error) {
    logger.error("Error fetching site settings:", error);
    return NextResponse.json(
      { error: "Failed to fetch site settings" },
      { status: 500 }
    );
  }
}

// POST: Добавляем метод POST (аналогичный PUT) для обновления настроек
export async function POST(request: NextRequest) {
  try {
    const session = await auth();

    // Проверяем авторизацию (можно упростить для админов в панели управления)
    if (!session || !session.user) {
      return new NextResponse("Unauthorized", { status: 401 });
    }

    // Получаем tenant из headers или query parameter
    const tenantSlugFromHeader = request.headers.get('x-tenant-slug');
    const tenantSlugFromQuery = request.nextUrl.searchParams.get('tenant');
    const tenantSlug = tenantSlugFromQuery || tenantSlugFromHeader;

    // Получаем Prisma клиент для tenant
    const tenantPrisma = getPrismaForTenant(tenantSlug);

    // Получаем данные из запроса
    const body = await request.json();

    logger.info("[SITE_SETTINGS_POST] Received data:", body);

    // Извлекаем все возможные поля, как в методе PUT
    const {
      // Настройки главной страницы
      badgeText,
      projectName,
      headerTitle,
      subTitle,

      // Настройки страницы услуг
      servicesBadgeText,
      servicesTitle,
      servicesSubtitle,

      // Настройки страницы стилистов
      stylistsBadgeText,
      stylistsTitle,
      stylistsSubtitle,

      // Настройки страницы салонов
      salonsBadgeText,
      salonsTitle,
      salonsSubtitle,

      // Настройки футера
      footerDescription,
      footerPhone,
      footerEmail,
      footerAddress,
      footerWorkHours,
      footerWeekendHours,
      footerVkLink,
      footerInstagramLink,
      footerTelegramLink,

      // Прочие настройки
      baseTheme,
      salonImage,

      // Новые поля для адаптивности
      industry,
      companyType,
      landingTemplate,
      modules,
    } = body;

    // Подготавливаем данные для обновления
    // Внимание: структурные поля (industry/companyType/landingTemplate/modules)
    // считаются платформенными и не должны изменяться из tenant-панели.
    // Поэтому здесь мы ИГНОРИРУЕМ их из body и не перезаписываем существующие значения.
    const settingsData = {
      badgeText,
      projectName,
      headerTitle,
      subTitle,
      servicesBadgeText,
      servicesTitle,
      servicesSubtitle,
      stylistsBadgeText,
      stylistsTitle,
      stylistsSubtitle,
      salonsBadgeText,
      salonsTitle,
      salonsSubtitle,
      footerDescription,
      footerPhone,
      footerEmail,
      footerAddress,
      footerWorkHours,
      footerWeekendHours,
      footerVkLink,
      footerInstagramLink,
      footerTelegramLink,
      baseTheme,
      // industry/companyType/landingTemplate/modules берём только из существующих данных в БД
    };

    // Фильтруем undefined значения
    const filteredData = Object.fromEntries(
      Object.entries(settingsData).filter(([_, v]) => v !== undefined)
    );

    logger.info(`[SITE_SETTINGS_POST] Updating settings for tenant: ${tenantSlug || 'default'} with:`, filteredData);

    // Сначала получаем текущие настройки
    const currentSettings = await tenantPrisma.siteSettings.findUnique({
      where: {
        id: 'default'
      }
    });

    // Объединяем существующие настройки с новыми
    let mergedData = {};

    if (currentSettings && currentSettings.data) {
      // Если есть существующие настройки, объединяем их с новыми
      mergedData = {
        ...currentSettings.data,
        ...filteredData
      };
      logger.info("[SITE_SETTINGS_POST] Merged with existing settings:", mergedData);
    } else {
      // Если настроек нет, используем только новые
      mergedData = filteredData;
    }

    // Обновляем настройки в базе с объединенными данными
    const updatedSettings = await tenantPrisma.siteSettings.upsert({
      where: {
        id: 'default'
      },
      update: {
        data: mergedData,
        updatedAt: new Date()
      },
      create: {
        id: 'default',
        data: mergedData
      }
    });

    // Инвалидируем кэш настроек сайта (tenant-specific)
    const cacheKey = tenantSlug ? `${CACHE_KEY}_${tenantSlug}` : CACHE_KEY;
    await serverCache.invalidate(cacheKey);

    // Явно устанавливаем кодировку UTF-8 для корректного отображения кириллицы
    return new NextResponse(
      JSON.stringify(updatedSettings.data),
      {
        status: 200,
        headers: {
          "Content-Type": "application/json; charset=utf-8",
        }
      }
    );
  } catch (error) {
    logger.error("[SITE_SETTINGS_POST]", error);
    return new NextResponse(
      JSON.stringify({ error: "Failed to update site settings" }),
      {
        status: 500,
        headers: { "Content-Type": "application/json; charset=utf-8" }
      }
    );
  }
}

// PUT: Обновление настроек сайта
export async function PUT(request: NextRequest) {
  try {
    const session = await auth();

    if (!session || !session.user || session.user.role !== "ADMIN") {
      return new NextResponse("Unauthorized", { status: 401 });
    }

    // Получаем tenant из headers или query parameter
    const tenantSlugFromHeader = request.headers.get('x-tenant-slug');
    const tenantSlugFromQuery = request.nextUrl.searchParams.get('tenant');
    const tenantSlug = tenantSlugFromQuery || tenantSlugFromHeader;

    // Получаем Prisma клиент для tenant
    const tenantPrisma = getPrismaForTenant(tenantSlug);

    // Получаем данные из запроса
    const body = await request.json();

    // Извлекаем все возможные поля
    const {
      // Настройки главной страницы
      badgeText,
      projectName,
      headerTitle,
      subTitle,

      // Настройки страницы услуг
      servicesBadgeText,
      servicesTitle,
      servicesSubtitle,

      // Настройки страницы стилистов
      stylistsBadgeText,
      stylistsTitle,
      stylistsSubtitle,

      // Настройки страницы салонов
      salonsBadgeText,
      salonsTitle,
      salonsSubtitle,

      // Настройки футера
      footerDescription,
      footerPhone,
      footerEmail,
      footerAddress,
      footerWorkHours,
      footerWeekendHours,
      footerVkLink,
      footerInstagramLink,
      footerTelegramLink,

      // Прочие настройки
      baseTheme,
      salonImage,

      // Новые поля для адаптивности
      industry,
      companyType,
      landingTemplate,
      modules,
    } = body;

    // Подготавливаем данные для обновления
    // Внимание: структурные поля (industry/companyType/landingTemplate/modules)
    // считаются платформенными и не должны изменяться из tenant-панели.
    // Поэтому здесь мы ИГНОРИРУЕМ их из body и не перезаписываем существующие значения.
    const settingsData = {
      badgeText,
      projectName,
      headerTitle,
      subTitle,
      servicesBadgeText,
      servicesTitle,
      servicesSubtitle,
      stylistsBadgeText,
      stylistsTitle,
      stylistsSubtitle,
      salonsBadgeText,
      salonsTitle,
      salonsSubtitle,
      footerDescription,
      footerPhone,
      footerEmail,
      footerAddress,
      footerWorkHours,
      footerWeekendHours,
      footerVkLink,
      footerInstagramLink,
      footerTelegramLink,
      baseTheme,
      // industry/companyType/landingTemplate/modules берём только из существующих данных в БД
    };

    // Фильтруем undefined значения
    const filteredData = Object.fromEntries(
      Object.entries(settingsData).filter(([_, v]) => v !== undefined)
    );

    logger.info(`[SITE_SETTINGS_PUT] Updating settings for tenant: ${tenantSlug || 'default'} with:`, filteredData);

    // Обновляем настройки в базе
    const updatedSettings = await tenantPrisma.siteSettings.upsert({
      where: {
        id: 'default'
      },
      update: {
        data: filteredData,
        updatedAt: new Date()
      },
      create: {
        id: 'default',
        data: filteredData
      }
    });

    // Если передано новое изображение салона, обновляем его в таблице salon
    if (salonImage !== undefined) {
      await tenantPrisma.salon.updateMany({
        data: {
          image: salonImage
        }
      });
    }

    // Инвалидируем кэш настроек сайта (tenant-specific)
    const cacheKey = tenantSlug ? `${CACHE_KEY}_${tenantSlug}` : CACHE_KEY;
    await serverCache.invalidate(cacheKey);

    // Получаем обновленные настройки
    const settings = updatedSettings.data || {};

    // Получаем изображение салона для ответа
    const salon = await tenantPrisma.salon.findFirst({
      select: {
        image: true
      }
    });

    // Формируем ответ, используя Object.assign вместо оператора распространения
    const responseData = Object.assign(
      {},
      settings as Record<string, unknown>,
      { salonImage: salon?.image || null }
    );

    return NextResponse.json({ data: responseData });
  } catch (error) {
    logger.error("[SITE_SETTINGS_PUT]", error);
    return new NextResponse("Internal error", { status: 500 });
  }
}

export async function PATCH(request: NextRequest) {
  try {
    // Получаем tenant из headers или query parameter
    const tenantSlugFromHeader = request.headers.get('x-tenant-slug');
    const tenantSlugFromQuery = request.nextUrl.searchParams.get('tenant');
    const tenantSlug = tenantSlugFromQuery || tenantSlugFromHeader;

    // Получаем Prisma клиент для tenant
    const tenantPrisma = getPrismaForTenant(tenantSlug);

    const body = await request.json();

    // Обновляем настройки сайта
    const updatedSettings = await tenantPrisma.siteSettings.update({
      where: {
        id: body.id || 'default'
      },
      data: {
        ...body
      }
    });

    // Инвалидируем кэш (tenant-specific)
    const cacheKey = tenantSlug ? `${CACHE_KEY}_${tenantSlug}` : CACHE_KEY;
    await serverCache.invalidate(cacheKey);

    // Явно устанавливаем кодировку UTF-8 для корректного отображения кириллицы
    return new NextResponse(
      JSON.stringify({ data: updatedSettings }),
      {
        status: 200,
        headers: {
          "Content-Type": "application/json; charset=utf-8",
        }
      }
    );
  } catch (error) {
    logger.error("Error updating site settings:", error);
    return NextResponse.json(
      { error: "Failed to update site settings" },
      { status: 500 }
    );
  }
} 