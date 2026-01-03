import { prisma } from './prisma';
import { serverCache } from './server-cache';

// Префиксы для ключей кэша различных сущностей
const CACHE_KEYS = {
  SALONS: 'salons',
  SALON: (id: string) => `salon:${id}`,
  SERVICES: 'services',
  SERVICE: (id: string) => `service:${id}`,
  SERVICE_CATEGORIES: 'categories',
  EMPLOYEES: 'employees',
  EMPLOYEE: (id: string) => `employee:${id}`,
  SITE_SETTINGS: 'settings'
};

// Время жизни кэша для различных типов данных (в секундах)
const CACHE_TTL = {
  STATIC_DATA: 24 * 3600, // 24 часа для относительно статичных данных
  DYNAMIC_DATA: 3600, // 1 час для часто изменяемых данных
  SHORT_LIVED: 5 * 60 // 5 минут для очень динамичных данных
};

/**
 * Провайдер кэша данных для приложения
 */
export const CacheProvider = {
  /**
   * Получение всех салонов с кэшированием
   */
  async getAllSalons(forceRefresh: boolean = false) {
    return serverCache.get(
      CACHE_KEYS.SALONS,
      async () => {
        const salons = await prisma.salon.findMany({
          orderBy: { name: 'asc' },
          include: {
            employeeSalons: {
              include: {
                employee: { select: { id: true } }
              }
            }
          }
        });
        
        // Также получаем отзывы сотрудников для расчета рейтинга
        const reviews = await prisma.employeeReview.findMany({
          where: { status: 'APPROVED' },
          include: {
            employee: {
              include: { employeeSalons: true }
            }
          }
        });
        
        // Преобразование и обогащение данных
        const processedSalons = salons.map((salon) => {
          // Рассчитываем рейтинг салона на основе отзывов сотрудников
          const salonEmployees = salon.employeeSalons.map(es => es.employee.id);
          const relevantReviews = reviews.filter(review => 
            review.employee.employeeSalons?.some(es => 
              es.salonId === salon.id || salonEmployees.includes(review.employee.id)
            )
          );
          
          let rating = 5.0;
          let reviewCount = 0;
          
          if (relevantReviews.length > 0) {
            reviewCount = relevantReviews.length;
            const total = relevantReviews.reduce((sum, review) => sum + review.rating, 0);
            rating = parseFloat((total / reviewCount).toFixed(1));
          }
          
          // Форматируем часы работы, если они есть
          let openHours = '';
          if (salon.openingHours && typeof salon.openingHours === 'object') {
            try {
              // Преобразование объекта часов работы в читаемый формат
              // Логика форматирования расписания
              openHours = 'Пн-Вс: 9:00 - 21:00'; // Упрощенное значение по умолчанию
            } catch (e) {
              console.error('Error formatting opening hours:', e);
            }
          }
          
          return {
            ...salon,
            rating,
            reviewCount,
            openHours,
            employeeCount: salon.employeeSalons?.length || 0,
          };
        });
        
        return processedSalons;
      },
      { ttl: CACHE_TTL.DYNAMIC_DATA, forceRefresh }
    );
  },
  
  /**
   * Получение салона по ID с кэшированием
   */
  async getSalonById(id: string, forceRefresh: boolean = false) {
    return serverCache.get(
      CACHE_KEYS.SALON(id),
      async () => {
        return prisma.salon.findUnique({
          where: { id },
          include: {
            employeeSalons: {
              include: { employee: true }
            },
            salonServices: {
              include: { service: true }
            }
          }
        });
      },
      { ttl: CACHE_TTL.DYNAMIC_DATA, forceRefresh }
    );
  },
  
  /**
   * Получение всех услуг с кэшированием
   */
  async getAllServices(forceRefresh: boolean = false) {
    return serverCache.get(
      CACHE_KEYS.SERVICES,
      async () => {
        return prisma.service.findMany({
          orderBy: { name: 'asc' },
        });
      },
      { ttl: CACHE_TTL.DYNAMIC_DATA, forceRefresh }
    );
  },
  
  /**
   * Получение всех категорий услуг с кэшированием
   */
  async getAllServiceCategories(forceRefresh: boolean = false) {
    return serverCache.get(
      CACHE_KEYS.SERVICE_CATEGORIES,
      async () => {
        return prisma.serviceCategory.findMany({
          orderBy: { name: 'asc' },
        });
      },
      { ttl: CACHE_TTL.STATIC_DATA, forceRefresh }
    );
  },
  
  /**
   * Получение настроек сайта с кэшированием
   */
  async getSiteSettings(forceRefresh: boolean = false) {
    return serverCache.get(
      CACHE_KEYS.SITE_SETTINGS,
      async () => {
        const settings = await prisma.siteSettings.findUnique({
          where: { id: 'default' },
        });
        
        return settings?.data || {};
      },
      { ttl: CACHE_TTL.STATIC_DATA, forceRefresh }
    );
  },
  
  /**
   * Получение всех сотрудников с кэшированием
   */
  async getAllEmployees(forceRefresh: boolean = false) {
    return serverCache.get(
      CACHE_KEYS.EMPLOYEES,
      async () => {
        const employees = await prisma.employee.findMany({
          include: {
            employeeSalons: {
              include: { salon: true }
            },
            employeeServices: {
              include: { service: true }
            },
            reviews: {
              where: { status: 'APPROVED' }
            }
          },
          orderBy: { name: 'asc' },
        });
        
        // Обработка данных сотрудников
        return employees.map(employee => {
          // Расчет рейтинга
          let rating = 5.0;
          if (employee.reviews.length > 0) {
            const total = employee.reviews.reduce((sum, review) => sum + review.rating, 0);
            rating = parseFloat((total / employee.reviews.length).toFixed(1));
          }
          
          // Определение основного салона
          const primarySalon = employee.employeeSalons.find(es => es.isPrimary);
          const mainSalon = primarySalon?.salon || 
                           (employee.employeeSalons[0]?.salon || null);
          
          return {
            ...employee,
            rating,
            reviewCount: employee.reviews.length,
            primarySalon: mainSalon,
          };
        });
      },
      { ttl: CACHE_TTL.DYNAMIC_DATA, forceRefresh }
    );
  },
  
  /**
   * Инвалидация кэша
   */
  invalidate: {
    salons: () => serverCache.invalidate(CACHE_KEYS.SALONS),
    salon: (id: string) => serverCache.invalidate(CACHE_KEYS.SALON(id)),
    allSalons: () => serverCache.invalidate(/^salon:/),
    services: () => serverCache.invalidate(CACHE_KEYS.SERVICES),
    service: (id: string) => serverCache.invalidate(CACHE_KEYS.SERVICE(id)),
    allServices: () => serverCache.invalidate(/^service:/),
    employees: () => serverCache.invalidate(CACHE_KEYS.EMPLOYEES),
    employee: (id: string) => serverCache.invalidate(CACHE_KEYS.EMPLOYEE(id)),
    allEmployees: () => serverCache.invalidate(/^employee:/),
    categories: () => serverCache.invalidate(CACHE_KEYS.SERVICE_CATEGORIES),
    settings: () => serverCache.invalidate(CACHE_KEYS.SITE_SETTINGS),
    all: () => serverCache.clear()
  }
}; 