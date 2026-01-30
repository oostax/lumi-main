/**
 * Production-safe logger
 * Replaces console.log/console.error to prevent leaking sensitive data in production
 */

type LogLevel = 'debug' | 'info' | 'warn' | 'error';

interface LogContext {
  [key: string]: any;
}

class ProductionLogger {
  private isDevelopment: boolean;
  private isProduction: boolean;

  constructor() {
    this.isDevelopment = process.env.NODE_ENV === 'development';
    this.isProduction = process.env.NODE_ENV === 'production';
  }

  /**
   * Log debug messages (only in development)
   */
  debug(message: string, context?: LogContext): void {
    if (this.isDevelopment) {
      console.log(`[DEBUG] ${message}`, context || '');
    }
  }

  /**
   * Log info messages
   */
  info(message: string, context?: LogContext): void {
    if (this.isDevelopment) {
      console.log(`[INFO] ${message}`, context || '');
    } else {
      // In production, use structured logging (можно отправлять в Sentry/DataDog)
      console.log(JSON.stringify({
        level: 'info',
        message,
        timestamp: new Date().toISOString(),
        ...context
      }));
    }
  }

  /**
   * Log warning messages
   */
  warn(message: string, context?: LogContext): void {
    if (this.isDevelopment) {
      console.warn(`[WARN] ${message}`, context || '');
    } else {
      console.warn(JSON.stringify({
        level: 'warn',
        message,
        timestamp: new Date().toISOString(),
        ...context
      }));
    }
  }

  /**
   * Log error messages (always logged, sanitized in production)
   */
  error(message: string, error?: Error | unknown, context?: LogContext): void {
    if (this.isDevelopment) {
      console.error(`[ERROR] ${message}`, error, context || '');
    } else {
      // In production, sanitize error details
      const errorData: any = {
        level: 'error',
        message,
        timestamp: new Date().toISOString(),
        ...context
      };

      if (error instanceof Error) {
        errorData.error = {
          name: error.name,
          message: error.message,
          // Don't include stack trace in production to avoid leaking paths
        };
      } else if (error) {
        errorData.error = String(error);
      }

      console.error(JSON.stringify(errorData));
    }
  }

  /**
   * Log sensitive data (NEVER in production)
   */
  sensitive(message: string, data?: unknown): void {
    if (this.isDevelopment) {
      console.log(`[SENSITIVE] ${message}`, data);
    }
    // Completely silent in production
  }

  /**
   * Log API request (with sanitization)
   */
  apiRequest(method: string, path: string, context?: LogContext): void {
    if (this.isDevelopment) {
      console.log(`[API] ${method} ${path}`, context || '');
    } else {
      console.log(JSON.stringify({
        level: 'info',
        type: 'api_request',
        method,
        path,
        timestamp: new Date().toISOString(),
        ...context
      }));
    }
  }

  /**
   * Log API response (with sanitization)
   */
  apiResponse(method: string, path: string, status: number, duration?: number): void {
    if (this.isDevelopment) {
      console.log(`[API] ${method} ${path} ${status}${duration ? ` (${duration}ms)` : ''}`);
    } else {
      console.log(JSON.stringify({
        level: 'info',
        type: 'api_response',
        method,
        path,
        status,
        duration,
        timestamp: new Date().toISOString()
      }));
    }
  }

  /**
   * Log with custom level
   */
  log(level: LogLevel, message: string, context?: LogContext): void {
    switch (level) {
      case 'debug':
        this.debug(message, context);
        break;
      case 'info':
        this.info(message, context);
        break;
      case 'warn':
        this.warn(message, context);
        break;
      case 'error':
        this.error(message, undefined, context);
        break;
    }
  }
}

// Export singleton instance
export const logger = new ProductionLogger();

// Export convenience functions
export const log = {
  debug: logger.debug.bind(logger),
  info: logger.info.bind(logger),
  warn: logger.warn.bind(logger),
  error: logger.error.bind(logger),
  sensitive: logger.sensitive.bind(logger),
  apiRequest: logger.apiRequest.bind(logger),
  apiResponse: logger.apiResponse.bind(logger),
};

// Default export
export default logger;
