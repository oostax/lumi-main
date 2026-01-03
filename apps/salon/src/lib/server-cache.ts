import { PrismaClient } from '@/generated/client';
import NodeCache from 'node-cache';
import { logger } from './logger';

// Интерфейс для кэшированных данных
interface CachedData<T> {
  data: T;
  timestamp: number;
  tags?: string[];
  size?: number;
}

// Опции для кэширования
interface CacheOptions {
  ttl?: number;
  tags?: string[];
  forceRefresh?: boolean;
  staleWhileRevalidate?: boolean;
}

// Создаем глобальный кэш
const globalForCache = global as unknown as { 
  serverCache: ServerCache;
};

// Настройки времени жизни кэша по умолчанию
const DEFAULT_TTL = 120; // 2 минуты в секундах (уменьшено с 3 минут)
const MEMORY_THRESHOLD = 0.5; // 50% memory threshold for auto-cleanup (снижено с 60%)
const MAX_CACHE_KEYS = 300; // Максимальное количество ключей в кэше (снижено с 500)
const MEMORY_CHECK_INTERVAL = 20 * 1000; // Проверка памяти каждые 20 секунд (было 30 секунд)
const MAX_KEY_LENGTH = 80; // Максимальная длина ключа (было 100)
const MAX_OBJECT_SIZE = 512 * 1024; // 512KB (было 1MB)

/**
 * Класс ServerCache для управления кэшем на стороне сервера
 */
export class ServerCache {
  private cache: NodeCache;
  private db: PrismaClient;
  private syncActive: boolean = false;
  private syncQueue: Map<string, boolean> = new Map();
  private refreshPromises: Map<string, Promise<unknown>> = new Map();
  private lastCleanupTime: number = Date.now();
  private memoryWarningCount: number = 0;
  
  constructor(db: PrismaClient) {
    this.cache = new NodeCache({ 
      stdTTL: DEFAULT_TTL, 
      checkperiod: 30, // Проверка каждые 30 секунд (было 60)
      useClones: false, // Не клонировать объекты для экономии памяти
      maxKeys: MAX_CACHE_KEYS // Ограничение максимального количества ключей
    });
    this.db = db;
    
    // Setup memory monitoring
    this.setupMemoryMonitoring();
    
    // Периодическая очистка старых элементов
    this.setupPeriodicCleanup();
  }
  
  /**
   * Monitor memory usage and clear cache if needed
   */
  private setupMemoryMonitoring(): void {
    const checkMemoryUsage = () => {
      if (typeof process !== 'undefined' && process.memoryUsage) {
        const { heapUsed, heapTotal } = process.memoryUsage();
        const memoryUsageRatio = heapUsed / heapTotal;
        
        // Логируем использование памяти каждые 10 проверок
        if (this.memoryWarningCount % 10 === 0) {
          logger.debug(`Memory usage: ${(memoryUsageRatio * 100).toFixed(2)}%, Cache keys: ${this.cache.keys().length}`);
        }
        
        if (memoryUsageRatio > MEMORY_THRESHOLD) {
          this.memoryWarningCount++;
          const clearCount = Math.ceil(this.cache.keys().length * 0.3); // Очистить 30% кэша
          logger.warn(`High memory usage (${(memoryUsageRatio * 100).toFixed(2)}%), clearing ${clearCount} cache items`);
          this.clearLeastRecentlyUsed(clearCount);
          
          // Если память все еще критическая, очистить еще больше
          if (memoryUsageRatio > 0.7) { // Снижено с 0.8
            const criticalClearCount = Math.ceil(this.cache.keys().length * 0.5); // Очистить 50% кэша
            logger.warn(`Critical memory usage (${(memoryUsageRatio * 100).toFixed(2)}%), clearing ${criticalClearCount} more cache items`);
            this.clearLeastRecentlyUsed(criticalClearCount);
            
            // Если память все еще очень высокая, очистить весь кэш
            if (memoryUsageRatio > 0.85) { // Снижено с 0.9
              logger.warn(`Extreme memory usage (${(memoryUsageRatio * 100).toFixed(2)}%), clearing all cache`);
              this.clear();
            }
          }
        } else {
          this.memoryWarningCount = 0;
        }
      }
    };
    
    // Check memory usage more frequently
    setInterval(checkMemoryUsage, MEMORY_CHECK_INTERVAL);
  }
  
  /**
   * Настройка периодической очистки кэша
   */
  private setupPeriodicCleanup(): void {
    setInterval(() => {
      const now = Date.now();
      // Каждые 3 минуты очищаем 15% старых элементов
      if (now - this.lastCleanupTime > 3 * 60 * 1000) {
        const clearCount = Math.ceil(this.cache.keys().length * 0.15);
        if (clearCount > 0) {
          this.clearLeastRecentlyUsed(clearCount);
          logger.debug(`Periodic cleanup: removed ${clearCount} old cache items`);
        }
        this.lastCleanupTime = now;
      }
    }, 60 * 1000); // Проверка каждую минуту
  }

  /**
   * Clear least recently used cache items
   */
  clearLeastRecentlyUsed(count: number): void {
    const keys = this.cache.keys();
    if (keys.length <= count) return;
    
    // Get all cache items with timestamps
    const items = keys.map(key => {
      const item = this.cache.get<CachedData<unknown>>(key);
      return {
        key,
        timestamp: item?.timestamp || 0,
        size: item?.size || 0
      };
    });
    
    // Sort by timestamp (oldest first)
    items.sort((a, b) => a.timestamp - b.timestamp);
    
    // Delete oldest items
    items.slice(0, count).forEach(item => {
      this.cache.del(item.key);
    });
  }

  /**
   * Получение данных из кэша или базы данных с улучшенной обработкой
   */
  async get<T>(
    key: string,
    fetchFn: () => Promise<T>,
    options: CacheOptions = {}
  ): Promise<T> {
    // Ограничиваем длину ключа для экономии памяти
    const safeKey = this.getSafeKey(key);
    
    const { 
      ttl = DEFAULT_TTL, 
      forceRefresh = false,
      staleWhileRevalidate = false 
    } = options;
    
    // Check if we already have a refresh in progress
    if (this.refreshPromises.has(safeKey) && !forceRefresh) {
      try {
        return await this.refreshPromises.get(safeKey) as T;
      } catch (error) {
        logger.error(`Error in ongoing refresh for key ${safeKey}:`, error);
        // Continue to normal fetch if refresh fails
      }
    }
    
    // Проверяем наличие данных в кэше, если не требуется принудительное обновление
    if (!forceRefresh) {
      const cachedData = this.cache.get<CachedData<T>>(safeKey);
      if (cachedData) {
        // Check if we should refresh in background
        const isStale = Date.now() - cachedData.timestamp > (ttl * 1000) / 2; // Half TTL
        if (staleWhileRevalidate && isStale && !this.refreshPromises.has(safeKey)) {
          // Refresh in background
          this.refreshInBackground(safeKey, fetchFn, options);
        }
        return cachedData.data;
      }
    }

    // No cache hit or force refresh, fetch new data
    const fetchPromise = this.fetchAndCache(safeKey, fetchFn, options);
    this.refreshPromises.set(safeKey, fetchPromise);
    
    try {
      return await fetchPromise;
    } finally {
      this.refreshPromises.delete(safeKey);
    }
  }
  
  /**
   * Fetch data and store in cache
   */
  private async fetchAndCache<T>(
    key: string,
    fetchFn: () => Promise<T>,
    options: CacheOptions = {}
  ): Promise<T> {
    const { ttl = DEFAULT_TTL, tags = [] } = options;
    
    try {
      const startTime = Date.now();
      const data = await fetchFn();
      const fetchTime = Date.now() - startTime;
      
      if (fetchTime > 500) { // Снижено с 1000
        logger.warn(`Slow fetch operation for key ${key}: ${fetchTime}ms`);
      }
      
      // Проверяем размер данных перед кэшированием
      const dataSize = this.estimateSize(data);
      if (dataSize > MAX_OBJECT_SIZE) {
        logger.warn(`Large data (${Math.round(dataSize / 1024)}KB) for key ${key}, not caching`);
        return data;
      }
      
      // Сохраняем в кэш
      this.cache.set<CachedData<T>>(
        key,
        { data, timestamp: Date.now(), tags, size: dataSize },
        ttl
      );
      
      return data;
    } catch (error) {
      logger.error(`Error fetching data for key ${key}:`, error);
      throw error;
    }
  }
  
  /**
   * Оценивает размер объекта в байтах (приблизительно)
   */
  private estimateSize(obj: unknown): number {
    const objectList = new Set();
    const depth = 0;
    const MAX_DEPTH = 10; // Максимальная глубина рекурсии
    
    const sizeOf = (value: unknown, currentDepth: number = 0): number => {
      if (value === null) return 0;
      if (currentDepth > MAX_DEPTH) return 1000; // Ограничение глубины рекурсии
      
      // Базовый размер для примитивов
      if (typeof value === 'boolean') return 4;
      if (typeof value === 'number') return 8;
      if (typeof value === 'string') return value.length * 2;
      
      // Для объектов и массивов
      if (typeof value === 'object') {
        // Проверка на циклические ссылки
        if (objectList.has(value)) return 0;
        objectList.add(value);
        
        // Для массивов
        if (Array.isArray(value)) {
          // Для больших массивов делаем выборочную оценку
          if (value.length > 100) {
            const sampleSize = Math.min(20, value.length);
            const sampleSum = value.slice(0, sampleSize).reduce(
              (acc, item) => acc + sizeOf(item, currentDepth + 1), 
              0
            );
            return Math.ceil(sampleSum * (value.length / sampleSize));
          }
          
          return value.reduce(
            (acc, item) => acc + sizeOf(item, currentDepth + 1), 
            0
          );
        }
        
        // Для объектов
        return Object.entries(value).reduce(
          (acc, [key, val]) => acc + key.length * 2 + sizeOf(val, currentDepth + 1),
          0
        );
      }
      
      return 0;
    };
    
    return sizeOf(obj);
  }
  
  /**
   * Refresh data in background
   */
  private refreshInBackground<T>(
    key: string,
    fetchFn: () => Promise<T>,
    options: CacheOptions
  ): void {
    const refreshPromise = (async () => {
      try {
        const freshData = await fetchFn();
        const { ttl = DEFAULT_TTL, tags = [] } = options;
        
        // Проверяем размер данных перед кэшированием
        const dataSize = this.estimateSize(freshData);
        if (dataSize > MAX_OBJECT_SIZE) {
          logger.warn(`Large data (${Math.round(dataSize / 1024)}KB) for key ${key} in background refresh, not caching`);
          return freshData;
        }
        
        this.cache.set<CachedData<T>>(
          key,
          { data: freshData, timestamp: Date.now(), tags, size: dataSize },
          ttl
        );
        
        logger.debug(`Background refresh completed for key ${key}`);
        return freshData;
      } catch (error) {
        logger.error(`Background refresh failed for key ${key}:`, error);
        throw error;
      }
    })();
    
    this.refreshPromises.set(key, refreshPromise);
    
    // Clean up promise map after completion
    refreshPromise.finally(() => {
      this.refreshPromises.delete(key);
    });
  }
  
  /**
   * Создает безопасный ключ с ограниченной длиной
   */
  private getSafeKey(key: string): string {
    if (key.length <= MAX_KEY_LENGTH) {
      return key;
    }
    
    // Для длинных ключей используем хеш
    const hash = this.simpleHash(key);
    const prefix = key.substring(0, MAX_KEY_LENGTH - hash.length - 1);
    return `${prefix}_${hash}`;
  }
  
  /**
   * Простая хеш-функция для строк
   */
  private simpleHash(str: string): string {
    let hash = 0;
    for (let i = 0; i < str.length; i++) {
      const char = str.charCodeAt(i);
      hash = ((hash << 5) - hash) + char;
      hash = hash & hash; // Convert to 32bit integer
    }
    return Math.abs(hash).toString(36);
  }
  
  /**
   * Invalidate cache by key or pattern
   */
  invalidate(key: string | RegExp): void {
    if (typeof key === 'string') {
      const safeKey = this.getSafeKey(key);
      this.cache.del(safeKey);
    } else if (key instanceof RegExp) {
      const keys = this.cache.keys().filter(k => key.test(k));
      keys.forEach(k => this.cache.del(k));
      if (keys.length > 0) {
        logger.debug(`Invalidated ${keys.length} cache items matching pattern: ${key}`);
      }
    }
  }
  
  /**
   * Invalidate cache by tag
   */
  invalidateByTag(tag: string): void {
    const keys = this.cache.keys();
    let invalidatedCount = 0;
    
    keys.forEach(key => {
      const item = this.cache.get<CachedData<unknown>>(key);
      if (item && item.tags && item.tags.includes(tag)) {
        this.cache.del(key);
        invalidatedCount++;
      }
    });
    
    if (invalidatedCount > 0) {
      logger.debug(`Invalidated ${invalidatedCount} cache items with tag: ${tag}`);
    }
  }
  
  /**
   * Clear all cache
   */
  clear(): void {
    this.cache.flushAll();
    logger.debug('Cache cleared');
  }
  
  /**
   * Получение статистики кэша
   */
  getStats() {
    const stats = this.cache.getStats();
    const memoryUsage = process.memoryUsage();
    
    // Подсчитываем примерный размер данных в кэше
    let totalSize = 0;
    const keys = this.cache.keys();
    keys.forEach(key => {
      const item = this.cache.get<CachedData<unknown>>(key);
      if (item && item.size) {
        totalSize += item.size;
      }
    });
    
    return {
      ...stats,
      keyCount: keys.length,
      estimatedCacheSize: `${Math.round(totalSize / 1024)} KB`,
      memoryUsage: {
        heapUsed: `${Math.round(memoryUsage.heapUsed / (1024 * 1024))} MB`,
        heapTotal: `${Math.round(memoryUsage.heapTotal / (1024 * 1024))} MB`,
        ratio: (memoryUsage.heapUsed / memoryUsage.heapTotal).toFixed(2)
      }
    };
  }

  /**
   * Установка данных в кэш
   */
  set<T>(
    key: string,
    data: T,
    saveFn?: (data: T) => Promise<void>,
    options: CacheOptions = {}
  ): void {
    const safeKey = this.getSafeKey(key);
    const { ttl = DEFAULT_TTL, tags = [] } = options;
    
    // Проверяем размер данных перед кэшированием
    const dataSize = this.estimateSize(data);
    if (dataSize > MAX_OBJECT_SIZE) {
      logger.warn(`Large data (${Math.round(dataSize / 1024)}KB) for key ${key}, not caching`);
      return;
    }
    
    // Сохраняем в кэш
    this.cache.set<CachedData<T>>(
      safeKey,
      { data, timestamp: Date.now(), tags, size: dataSize },
      ttl
    );
    
    // Вызываем функцию сохранения, если она предоставлена
    if (saveFn) {
      saveFn(data).catch(error => {
        logger.error(`Error saving data for key ${key}:`, error);
      });
    }
  }
}

// Экспортируем синглтон кэша
export const serverCache = globalForCache.serverCache || 
  (globalForCache.serverCache = new ServerCache(
    new PrismaClient({
      log: process.env.NODE_ENV === 'development' ? ['error', 'warn'] : ['error'],
    })
  ));

if (process.env.NODE_ENV !== 'production') {
  globalForCache.serverCache = serverCache;
} 