/**
 * Утилита логирования с переключением между production и development
 * В production режиме выводятся только важные сообщения (error/warn)
 */

type LogLevel = 'debug' | 'info' | 'warn' | 'error';

interface LoggerOptions {
  namespace?: string;
  disabled?: boolean;
}

class Logger {
  private namespace: string;
  private disabled: boolean;
  private isProduction: boolean;

  constructor(options: LoggerOptions = {}) {
    this.namespace = options.namespace || '';
    this.disabled = options.disabled || false;
    this.isProduction = process.env.NODE_ENV === 'production';
  }

  /**
   * Форматирует сообщение лога с указанием namespace
   */
  private formatMessage(level: LogLevel, message: string): string {
    const prefix = this.namespace ? `[${this.namespace}]` : '';
    return `[${level.toUpperCase()}]${prefix} ${message}`;
  }

  /**
   * Отладочное логирование (только в development)
   */
  debug(message: string, ...data: unknown[]): void {
    if (this.disabled || this.isProduction) return;
    console.log(this.formatMessage('debug', message), ...data);
  }

  /**
   * Информационное логирование (только в development)
   */
  info(message: string, ...data: unknown[]): void {
    if (this.disabled || this.isProduction) return;
    console.info(this.formatMessage('info', message), ...data);
  }

  /**
   * Предупреждения (в любой среде)
   */
  warn(message: string, ...data: unknown[]): void {
    if (this.disabled) return;
    console.warn(this.formatMessage('warn', message), ...data);
  }

  /**
   * Ошибки (в любой среде)
   */
  error(message: string, ...data: unknown[]): void {
    if (this.disabled) return;
    console.error(this.formatMessage('error', message), ...data);
  }

  /**
   * Логирование телеграм-сообщений (только в development)
   */
  telegram(message: string, ...data: unknown[]): void {
    if (this.disabled || this.isProduction) return;
    console.log(`[TELEGRAM] ${message}`, ...data);
  }

  /**
   * Создает новый логгер с указанным namespace
   */
  withNamespace(namespace: string): Logger {
    return new Logger({
      namespace,
      disabled: this.disabled
    });
  }

  /**
   * Отключает логирование для этого экземпляра логгера
   */
  disable(): Logger {
    this.disabled = true;
    return this;
  }

  /**
   * Включает логирование для этого экземпляра логгера
   */
  enable(): Logger {
    this.disabled = false;
    return this;
  }
}

// Экспортируем глобальный экземпляр логгера
export const logger = new Logger();

// Экземпляры для разных модулей приложения
export const apiLogger = logger.withNamespace('API');
export const telegramLogger = logger.withNamespace('TELEGRAM');
export const authLogger = logger.withNamespace('AUTH');
export const uploadLogger = logger.withNamespace('UPLOAD'); 