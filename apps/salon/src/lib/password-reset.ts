import { v4 as uuidv4 } from 'uuid';

// Хранилище токенов для сброса пароля (в реальном приложении должно быть в базе данных)
type ResetToken = {
  userId: string;
  token: string;
  email: string;
  expiresAt: Date;
};

// Используем Map для хранения токенов
export const resetTokens = new Map<string, ResetToken>();

/**
 * Создает токен для сброса пароля
 */
export function createPasswordResetToken(userId: string, email: string): string {
  // Генерируем уникальный токен
  const token = uuidv4();
  
  // Устанавливаем срок действия токена (1 час)
  const expiresAt = new Date();
  expiresAt.setHours(expiresAt.getHours() + 1);
  
  // Удаляем предыдущие токены для этого пользователя
  for (const [key, value] of resetTokens.entries()) {
    if (value.userId === userId) {
      resetTokens.delete(key);
    }
  }
  
  // Сохраняем новый токен
  resetTokens.set(token, {
    userId,
    token,
    email,
    expiresAt,
  });
  
  return token;
}

/**
 * Проверяет токен сброса пароля
 */
export function validatePasswordResetToken(token: string): ResetToken | null {
  // Получаем токен из хранилища
  const resetToken = resetTokens.get(token);
  
  if (!resetToken) {
    return null;
  }
  
  // Проверяем, не истек ли срок действия токена
  if (new Date() > resetToken.expiresAt) {
    // Удаляем истекший токен
    resetTokens.delete(token);
    return null;
  }
  
  return resetToken;
}

/**
 * Удаляет токен из хранилища
 */
export function removePasswordResetToken(token: string): boolean {
  return resetTokens.delete(token);
}

/**
 * Удаляет все истекшие токены
 */
export function cleanupExpiredTokens(): void {
  const now = new Date();
  
  for (const [key, value] of resetTokens.entries()) {
    if (now > value.expiresAt) {
      resetTokens.delete(key);
    }
  }
} 