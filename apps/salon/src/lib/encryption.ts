import * as CryptoJS from 'crypto-js';

// Сырой ключ из переменных окружения
// В production ключ ОБЯЗАТЕЛЕН, но проверку выполняем в момент использования, а не на этапе билда
const RAW_SECRET_KEY = process.env.ENCRYPTION_SECRET_KEY;

function getEncryptionKey(): string {
  if (!RAW_SECRET_KEY) {
    if (process.env.NODE_ENV === 'production') {
      throw new Error('[Encryption] ENCRYPTION_SECRET_KEY is not set in production environment. This is a critical security issue.');
    }
    // В dev окружении используем дефолтный ключ БЕЗ ЛОГИРОВАНИЯ
    return 'dev-only-weak-encryption-key';
  }

  return RAW_SECRET_KEY;
}

/**
 * Шифрует строку с использованием AES
 * @param plainText Текст для шифрования
 * @returns Зашифрованная строка
 */
export function encrypt(plainText: string | null | undefined): string | null {
  if (!plainText) return null;
  
  try {
    const key = getEncryptionKey();
    return CryptoJS.AES.encrypt(plainText, key).toString();
  } catch (error) {
    console.error('Ошибка при шифровании данных:', error);
    return plainText; // В случае ошибки возвращаем исходный текст
  }
}

/**
 * Дешифрует зашифрованную строку
 * @param encryptedText Зашифрованная строка
 * @returns Дешифрованная строка
 */
export function decrypt(encryptedText: string | null | undefined): string | null {
  if (!encryptedText) return null;
  
  try {
    const key = getEncryptionKey();
    const bytes = CryptoJS.AES.decrypt(encryptedText, key);
    return bytes.toString(CryptoJS.enc.Utf8);
  } catch (error) {
    console.error('Ошибка при дешифровании данных:', error);
    return encryptedText; // В случае ошибки возвращаем зашифрованный текст
  }
}

/**
 * Проверяет, является ли строка зашифрованной
 * @param text Строка для проверки
 * @returns true если строка зашифрована
 */
export function isEncrypted(text: string | null | undefined): boolean {
  if (!text) return false;
  
  try {
    const key = getEncryptionKey();
    const bytes = CryptoJS.AES.decrypt(text, key);
    // Если дешифрование успешно и результат не пустой, значит строка была зашифрована
    return bytes.toString(CryptoJS.enc.Utf8).length > 0;
  } catch (error) {
    // Если возникла ошибка при дешифровании, строка не зашифрована или использовался другой ключ
    return false;
  }
} 