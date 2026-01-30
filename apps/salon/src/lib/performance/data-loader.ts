/**
 * DataLoader для пакетной загрузки данных и предотвращения N+1 проблем
 * Реализация паттерна DataLoader от Facebook
 */

type BatchLoadFn<K, V> = (keys: readonly K[]) => Promise<Array<V | Error>>;

interface LoaderOptions<K> {
  /**
   * Функция для генерации ключа кэша
   */
  cacheKeyFn?: (key: K) => string;
  
  /**
   * Максимальный размер батча
   */
  maxBatchSize?: number;
  
  /**
   * Включить кэширование
   */
  cache?: boolean;
}

export class DataLoader<K, V> {
  private batchLoadFn: BatchLoadFn<K, V>;
  private options: LoaderOptions<K>;
  private cache: Map<string, Promise<V>> = new Map();
  private queue: Array<{
    key: K;
    resolve: (value: V) => void;
    reject: (error: Error) => void;
  }> = [];
  private batchScheduled = false;

  constructor(batchLoadFn: BatchLoadFn<K, V>, options: LoaderOptions<K> = {}) {
    this.batchLoadFn = batchLoadFn;
    this.options = {
      maxBatchSize: 100,
      cache: true,
      ...options,
    };
  }

  /**
   * Загрузить значение по ключу
   */
  async load(key: K): Promise<V> {
    const cacheKey = this.getCacheKey(key);

    // Проверяем кэш
    if (this.options.cache && this.cache.has(cacheKey)) {
      return this.cache.get(cacheKey)!;
    }

    // Создаем промис для этого ключа
    const promise = new Promise<V>((resolve, reject) => {
      this.queue.push({ key, resolve, reject });

      // Планируем выполнение батча
      if (!this.batchScheduled) {
        this.batchScheduled = true;
        process.nextTick(() => this.dispatchBatch());
      }
    });

    // Кэшируем промис
    if (this.options.cache) {
      this.cache.set(cacheKey, promise);
    }

    return promise;
  }

  /**
   * Загрузить несколько значений
   */
  async loadMany(keys: readonly K[]): Promise<Array<V | Error>> {
    return Promise.all(
      keys.map(key =>
        this.load(key).catch(error => error as Error)
      )
    );
  }

  /**
   * Очистить кэш
   */
  clear(key: K): this {
    const cacheKey = this.getCacheKey(key);
    this.cache.delete(cacheKey);
    return this;
  }

  /**
   * Очистить весь кэш
   */
  clearAll(): this {
    this.cache.clear();
    return this;
  }

  /**
   * Получить ключ кэша
   */
  private getCacheKey(key: K): string {
    if (this.options.cacheKeyFn) {
      return this.options.cacheKeyFn(key);
    }
    return String(key);
  }

  /**
   * Выполнить батч-загрузку
   */
  private async dispatchBatch() {
    this.batchScheduled = false;

    const queue = this.queue;
    this.queue = [];

    if (queue.length === 0) {
      return;
    }

    // Разбиваем на батчи по maxBatchSize
    const batches: typeof queue[] = [];
    const maxBatchSize = this.options.maxBatchSize || 100;

    for (let i = 0; i < queue.length; i += maxBatchSize) {
      batches.push(queue.slice(i, i + maxBatchSize));
    }

    // Обрабатываем каждый батч
    for (const batch of batches) {
      try {
        const keys = batch.map(item => item.key);
        const values = await this.batchLoadFn(keys);

        // Распределяем результаты
        for (let i = 0; i < batch.length; i++) {
          const value = values[i];
          if (value instanceof Error) {
            batch[i].reject(value);
          } else {
            batch[i].resolve(value);
          }
        }
      } catch (error) {
        // Если весь батч упал, отклоняем все промисы
        batch.forEach(item => item.reject(error as Error));
      }
    }
  }

  /**
   * Предварительная загрузка значения в кэш
   */
  prime(key: K, value: V): this {
    const cacheKey = this.getCacheKey(key);
    
    if (!this.cache.has(cacheKey)) {
      this.cache.set(cacheKey, Promise.resolve(value));
    }
    
    return this;
  }
}

/**
 * Создать DataLoader для загрузки пользователей по ID
 */
export function createUserLoader(prisma: unknown): DataLoader<string, unknown> {
  return new DataLoader(async (userIds) => {
    const users = await prisma.user.findMany({
      where: { id: { in: [...userIds] } },
      select: {
        id: true,
        name: true,
        email: true,
        image: true,
        role: true,
      }
    });

    const userMap = new Map(users.map((u: unknown) => [u.id, u]));
    return userIds.map(id => userMap.get(id) || new Error(`User not found: ${id}`));
  });
}

/**
 * Создать DataLoader для загрузки сотрудников по ID
 */
export function createEmployeeLoader(prisma: unknown): DataLoader<string, unknown> {
  return new DataLoader(async (employeeIds) => {
    const employees = await prisma.employee.findMany({
      where: { id: { in: [...employeeIds] } },
      include: {
        employeeSalons: {
          include: { salon: true }
        }
      }
    });

    const employeeMap = new Map(employees.map((e: unknown) => [e.id, e]));
    return employeeIds.map(id => 
      employeeMap.get(id) || new Error(`Employee not found: ${id}`)
    );
  });
}

/**
 * Создать DataLoader для загрузки услуг по ID
 */
export function createServiceLoader(prisma: unknown): DataLoader<string, unknown> {
  return new DataLoader(async (serviceIds) => {
    const services = await prisma.service.findMany({
      where: { id: { in: [...serviceIds] } }
    });

    const serviceMap = new Map(services.map((s: unknown) => [s.id, s]));
    return serviceIds.map(id => 
      serviceMap.get(id) || new Error(`Service not found: ${id}`)
    );
  });
}

/**
 * Создать DataLoader для загрузки салонов по ID
 */
export function createSalonLoader(prisma: unknown): DataLoader<string, unknown> {
  return new DataLoader(async (salonIds) => {
    const salons = await prisma.salon.findMany({
      where: { id: { in: [...salonIds] } }
    });

    const salonMap = new Map(salons.map((s: unknown) => [s.id, s]));
    return salonIds.map(id => 
      salonMap.get(id) || new Error(`Salon not found: ${id}`)
    );
  });
}

/**
 * Контейнер для всех DataLoaders
 */
export interface DataLoaders {
  userLoader: DataLoader<string, unknown>;
  employeeLoader: DataLoader<string, unknown>;
  serviceLoader: DataLoader<string, unknown>;
  salonLoader: DataLoader<string, unknown>;
}

/**
 * Создать все DataLoaders
 */
export function createDataLoaders(prisma: unknown): DataLoaders {
  return {
    userLoader: createUserLoader(prisma),
    employeeLoader: createEmployeeLoader(prisma),
    serviceLoader: createServiceLoader(prisma),
    salonLoader: createSalonLoader(prisma),
  };
}

