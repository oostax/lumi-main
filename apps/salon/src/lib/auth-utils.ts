import bcryptjs from "bcryptjs";
import { decrypt, isEncrypted } from "./encryption";

const SALT_ROUNDS = 10;

/**
 * Хеширование пароля
 */
export async function hashPassword(password: string): Promise<string> {
  return bcryptjs.hash(password, SALT_ROUNDS);
}

/**
 * Проверка пароля
 */
export async function verifyPassword(
  plainPassword: string,
  hashedPassword: string
): Promise<boolean> {
  try {
    // Проверка на null или пустую строку
    if (!plainPassword || !hashedPassword) {
      return false;
    }

    // Проверяем, зашифрован ли пароль с AES
    if (isEncrypted(hashedPassword)) {
      // Дешифруем пароль
      const decryptedPassword = decrypt(hashedPassword);
      if (!decryptedPassword) {
        return false;
      }
      hashedPassword = decryptedPassword;
    }

    // Пробуем сравнить с bcryptjs
    return await bcryptjs.compare(plainPassword, hashedPassword);
  } catch (error) {
    return false;
  }
}