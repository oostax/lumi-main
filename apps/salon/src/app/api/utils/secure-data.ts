import { encrypt, decrypt, isEncrypted } from '@/lib/encryption';
import { logger } from '@/lib/production-logger';


/**
 * Класс для работы с шифрованными данными в API
 */
export class SecureDataHandler {
  /**
   * Шифрует чувствительные данные в объекте
   * @param data Объект с данными для шифрования
   * @param fields Массив полей для шифрования
   * @returns Объект с зашифрованными данными
   */
  static encryptSensitiveData<T extends Record<string, unknown>>(data: T, fields: string[]): Record<string, unknown> {
    if (!data) return data;
    
    const result = { ...data } as Record<string, unknown>;
    
    for (const field of fields) {
      if (result[field] && typeof result[field] === 'string' && !isEncrypted(result[field])) {
        result[field] = encrypt(result[field]);
      }
    }
    
    return result as T;
  }

  /**
   * Дешифрует чувствительные данные в объекте
   * @param data Объект с зашифрованными данными
   * @param fields Массив полей для дешифрования
   * @returns Объект с дешифрованными данными
   */
  static decryptSensitiveData<T extends Record<string, unknown>>(data: T, fields: string[]): Record<string, unknown> {
    if (!data) return data;
    
    const result = { ...data } as Record<string, unknown>;
    
    for (const field of fields) {
      if (result[field] && typeof result[field] === 'string') {
        try {
          if (isEncrypted(result[field])) {
            const decrypted = decrypt(result[field]);
            if (decrypted !== null) {
              result[field] = decrypted;
            }
          }
        } catch (error) {
          logger.error(`Ошибка дешифрования поля ${field}:`, error);
        }
      }
    }
    
    return result as T;
  }

  /**
   * Удаляет чувствительные данные из объекта для безопасного возврата с API
   * @param data Объект с данными
   * @param fields Массив полей для удаления
   * @returns Объект без чувствительных данных
   */
  static sanitizeData<T extends Record<string, unknown>>(data: T, fields: string[]): Partial<T> {
    if (!data) return data;
    
    const result = { ...data } as Record<string, unknown>;
    
    for (const field of fields) {
      delete result[field];
    }
    
    return result as Partial<T>;
  }
  
  /**
   * Заменяет чувствительные данные на маскированные версии
   * @param data Объект с данными
   * @param fieldMasks Объект с указанием полей и их масок
   * @returns Объект с маскированными данными
   */
  static maskSensitiveData<T extends Record<string, unknown>>(
    data: T, 
    fieldMasks: Record<string, (value: string) => string>
  ): Record<string, unknown> {
    if (!data) return data;
    
    const result = { ...data } as Record<string, unknown>;
    
    for (const [field, maskFn] of Object.entries(fieldMasks)) {
      if (result[field] && typeof result[field] === 'string') {
        // Если поле зашифровано, сначала дешифруем
        let value = result[field];
        if (isEncrypted(value)) {
          const decrypted = decrypt(value);
          if (decrypted !== null) {
            value = decrypted;
          }
        }
        
        // Применяем маскирование
        result[field] = maskFn(value);
      }
    }
    
    return result as T;
  }
} 