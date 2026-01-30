import { prisma } from '@/lib/prisma';
import { logger } from '@/lib/logger';

/**
 * Менеджер сессий для улучшенной безопасности
 */

export interface SessionInfo {
  id: string;
  userId: string;
  createdAt: Date;
  expiresAt: Date;
  ipAddress?: string;
  userAgent?: string;
  lastActivity: Date;
}

/**
 * Максимальное количество активных сессий на пользователя
 */
const MAX_SESSIONS_PER_USER = 5;

/**
 * Время неактивности до автоматического завершения сессии (30 минут)
 */
const SESSION_INACTIVITY_TIMEOUT = 30 * 60 * 1000;

/**
 * Получить все активные сессии пользователя
 */
export async function getUserActiveSessions(userId: string): Promise<SessionInfo[]> {
  try {
    const sessions = await prisma.session.findMany({
      where: {
        userId,
        expires: {
          gt: new Date()
        }
      },
      orderBy: {
        expires: 'desc'
      }
    });

    return sessions.map(session => ({
      id: session.id,
      userId: session.userId,
      createdAt: new Date(), // Prisma Session не имеет createdAt по умолчанию
      expiresAt: session.expires,
      lastActivity: session.expires, // Используем expires как proxy
    }));
  } catch (error) {
    logger.error('Error fetching user sessions:', error);
    return [];
  }
}

/**
 * Завершить все сессии пользователя кроме текущей
 */
export async function terminateOtherUserSessions(
  userId: string,
  currentSessionToken?: string
): Promise<number> {
  try {
    const result = await prisma.session.deleteMany({
      where: {
        userId,
        ...(currentSessionToken && {
          NOT: {
            sessionToken: currentSessionToken
          }
        })
      }
    });

    logger.info(`Terminated ${result.count} sessions for user ${userId}`);
    return result.count;
  } catch (error) {
    logger.error('Error terminating user sessions:', error);
    return 0;
  }
}

/**
 * Завершить конкретную сессию
 */
export async function terminateSession(sessionId: string): Promise<boolean> {
  try {
    await prisma.session.delete({
      where: { id: sessionId }
    });

    logger.info(`Terminated session ${sessionId}`);
    return true;
  } catch (error) {
    logger.error('Error terminating session:', error);
    return false;
  }
}

/**
 * Проверить и очистить неактивные сессии
 */
export async function cleanupInactiveSessions(): Promise<number> {
  try {
    // Удаляем истекшие сессии
    const result = await prisma.session.deleteMany({
      where: {
        expires: {
          lt: new Date()
        }
      }
    });

    logger.info(`Cleaned up ${result.count} expired sessions`);
    return result.count;
  } catch (error) {
    logger.error('Error cleaning up sessions:', error);
    return 0;
  }
}

/**
 * Ограничить количество одновременных сессий пользователя
 */
export async function enforceSessionLimit(userId: string): Promise<void> {
  try {
    const sessions = await prisma.session.findMany({
      where: {
        userId,
        expires: {
          gt: new Date()
        }
      },
      orderBy: {
        expires: 'asc' // Сортируем по возрастанию, чтобы удалить старые
      }
    });

    if (sessions.length > MAX_SESSIONS_PER_USER) {
      // Удаляем самые старые сессии, оставляя только MAX_SESSIONS_PER_USER
      const sessionsToDelete = sessions.slice(0, sessions.length - MAX_SESSIONS_PER_USER);
      
      await prisma.session.deleteMany({
        where: {
          id: {
            in: sessionsToDelete.map(s => s.id)
          }
        }
      });

      logger.info(`Enforced session limit for user ${userId}, deleted ${sessionsToDelete.length} old sessions`);
    }
  } catch (error) {
    logger.error('Error enforcing session limit:', error);
  }
}

/**
 * Обновить время последней активности сессии
 */
export async function updateSessionActivity(sessionToken: string): Promise<void> {
  try {
    // Обновляем время истечения сессии (продлеваем на 30 дней)
    await prisma.session.update({
      where: { sessionToken },
      data: {
        expires: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000)
      }
    });
  } catch (error) {
    // Сессия может не существовать - это нормально
    logger.debug('Could not update session activity:', error);
  }
}

/**
 * Получить информацию о безопасности аккаунта
 */
export async function getAccountSecurityInfo(userId: string) {
  try {
    const user = await prisma.user.findUnique({
      where: { id: userId },
      include: {
        sessions: {
          where: {
            expires: {
              gt: new Date()
            }
          }
        },
        passwordResetTokens: {
          where: {
            expiresAt: {
              gt: new Date()
            }
          }
        }
      }
    });

    if (!user) {
      return null;
    }

    return {
      activeSessions: user.sessions.length,
      hasTelegramLinked: !!user.telegramId,
      hasEmail: !!user.email,
      hasPhone: !!user.phone,
      hasPassword: !!user.password,
      pendingPasswordResets: user.passwordResetTokens.length,
      accountCreated: user.createdAt,
      lastUpdated: user.updatedAt,
    };
  } catch (error) {
    logger.error('Error getting account security info:', error);
    return null;
  }
}

/**
 * Логирование подозрительной активности
 */
export async function logSuspiciousActivity(
  userId: string,
  activityType: 'FAILED_LOGIN' | 'MULTIPLE_SESSIONS' | 'PASSWORD_RESET' | 'UNUSUAL_LOCATION',
  details: Record<string, unknown>
): Promise<void> {
  logger.warn('Suspicious activity detected', {
    userId,
    activityType,
    details,
    timestamp: new Date().toISOString()
  });

  // Здесь можно добавить запись в отдельную таблицу для аудита безопасности
  // или отправить уведомление администраторам
}

