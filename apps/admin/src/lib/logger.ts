/**
 * Centralized Logger for Admin Application
 * 
 * Provides consistent logging across the application with:
 * - Environment-aware logging (dev vs production)
 * - Structured log format
 * - Different log levels (info, warn, error, debug)
 * - Context support for better debugging
 */

type LogLevel = 'info' | 'warn' | 'error' | 'debug';

interface LogContext {
  [key: string]: any;
}

class Logger {
  private isDevelopment: boolean;

  constructor() {
    this.isDevelopment = process.env.NODE_ENV === 'development';
  }

  private formatMessage(level: LogLevel, message: string, context?: LogContext): string {
    const timestamp = new Date().toISOString();
    const contextStr = context ? ` | ${JSON.stringify(context)}` : '';
    return `[${timestamp}] [${level.toUpperCase()}] ${message}${contextStr}`;
  }

  /**
   * Log informational messages
   */
  info(message: string, context?: LogContext): void {
    if (this.isDevelopment) {
      console.log(this.formatMessage('info', message, context));
    }
    // In production, you might want to send to external logging service
    // e.g., Sentry, LogRocket, Datadog, etc.
  }

  /**
   * Log warning messages
   */
  warn(message: string, context?: LogContext): void {
    console.warn(this.formatMessage('warn', message, context));
    // In production, consider alerting on warnings
  }

  /**
   * Log error messages
   */
  error(message: string, error?: Error | unknown, context?: LogContext): void {
    const errorContext = error instanceof Error 
      ? { ...context, error: error.message, stack: error.stack }
      : { ...context, error };
    
    console.error(this.formatMessage('error', message, errorContext));
    
    // In production, send to error tracking service
    // if (typeof window !== 'undefined' && window.Sentry) {
    //   window.Sentry.captureException(error);
    // }
  }

  /**
   * Log debug messages (only in development)
   */
  debug(message: string, context?: LogContext): void {
    if (this.isDevelopment) {
      console.log(this.formatMessage('debug', message, context));
    }
  }

  /**
   * Log API requests
   */
  apiRequest(method: string, url: string, context?: LogContext): void {
    this.debug(`API Request: ${method} ${url}`, context);
  }

  /**
   * Log API responses
   */
  apiResponse(method: string, url: string, status: number, context?: LogContext): void {
    const level = status >= 400 ? 'error' : status >= 300 ? 'warn' : 'debug';
    this[level](`API Response: ${method} ${url} - ${status}`, context);
  }

  /**
   * Log database queries (useful for debugging)
   */
  dbQuery(query: string, context?: LogContext): void {
    this.debug(`DB Query: ${query}`, context);
  }

  /**
   * Log deployment events
   */
  deployment(event: string, context?: LogContext): void {
    this.info(`Deployment: ${event}`, context);
  }

  /**
   * Log authentication events
   */
  auth(event: string, context?: LogContext): void {
    this.info(`Auth: ${event}`, context);
  }

  /**
   * Log security events (always logged, even in production)
   */
  security(event: string, context?: LogContext): void {
    const message = this.formatMessage('warn', `SECURITY: ${event}`, context);
    console.warn(message);
    
    // In production, immediately alert on security events
    // e.g., send to security monitoring service
  }
}

// Export singleton instance
export const logger = new Logger();

// Export type for use in other files
export type { LogLevel, LogContext };
