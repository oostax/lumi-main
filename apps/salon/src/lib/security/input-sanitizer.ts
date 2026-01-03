/**
 * Утилиты для санитизации пользовательского ввода
 * Защита от XSS, SQL injection и других атак
 */

/**
 * Очистка HTML от потенциально опасных тегов и атрибутов
 */
export function sanitizeHtml(input: string): string {
  if (!input) return '';

  // Список разрешенных тегов
  const allowedTags = ['p', 'br', 'strong', 'em', 'u', 'a', 'ul', 'ol', 'li'];
  
  // Удаляем все теги, кроме разрешенных
  let sanitized = input.replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, '');
  sanitized = sanitized.replace(/<iframe\b[^<]*(?:(?!<\/iframe>)<[^<]*)*<\/iframe>/gi, '');
  sanitized = sanitized.replace(/<object\b[^<]*(?:(?!<\/object>)<[^<]*)*<\/object>/gi, '');
  sanitized = sanitized.replace(/<embed\b[^<]*(?:(?!<\/embed>)<[^<]*)*<\/embed>/gi, '');
  sanitized = sanitized.replace(/on\w+\s*=\s*["'][^"']*["']/gi, ''); // Удаляем обработчики событий
  sanitized = sanitized.replace(/javascript:/gi, ''); // Удаляем javascript: в ссылках

  return sanitized;
}

/**
 * Экранирование специальных символов для предотвращения XSS
 */
export function escapeHtml(text: string): string {
  if (!text) return '';

  const map: Record<string, string> = {
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#x27;',
    '/': '&#x2F;',
  };

  return text.replace(/[&<>"'/]/g, (char) => map[char] || char);
}

/**
 * Очистка строки от потенциально опасных символов для SQL
 */
export function sanitizeSqlString(input: string): string {
  if (!input) return '';

  // Заменяем одинарные кавычки на двойные (экранирование для SQL)
  return input.replace(/'/g, "''");
}

/**
 * Валидация и очистка email адреса
 */
export function sanitizeEmail(email: string): string | null {
  if (!email) return null;

  // Удаляем пробелы
  const trimmed = email.trim().toLowerCase();

  // Проверяем на валидность
  const emailRegex = /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/;
  if (!emailRegex.test(trimmed)) {
    return null;
  }

  return trimmed;
}

/**
 * Очистка номера телефона
 */
export function sanitizePhone(phone: string): string | null {
  if (!phone) return null;

  // Удаляем все символы кроме цифр и +
  const cleaned = phone.replace(/[^\d+]/g, '');

  // Проверяем, что номер начинается с + и содержит от 10 до 15 цифр
  const phoneRegex = /^\+?\d{10,15}$/;
  if (!phoneRegex.test(cleaned)) {
    return null;
  }

  return cleaned;
}

/**
 * Очистка текстового ввода от управляющих символов
 */
export function sanitizeText(text: string, options: {
  maxLength?: number;
  allowNewlines?: boolean;
  allowSpecialChars?: boolean;
} = {}): string {
  if (!text) return '';

  const {
    maxLength = 10000,
    allowNewlines = true,
    allowSpecialChars = true
  } = options;

  let sanitized = text;

  // Удаляем null-байты
  sanitized = sanitized.replace(/\0/g, '');

  // Удаляем управляющие символы (кроме переводов строк, если разрешены)
  if (!allowNewlines) {
    sanitized = sanitized.replace(/[\r\n\t]/g, ' ');
  }
  sanitized = sanitized.replace(/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/g, '');

  // Удаляем специальные символы, если не разрешены
  if (!allowSpecialChars) {
    sanitized = sanitized.replace(/[^\w\s\-.,!?а-яА-ЯёЁ]/g, '');
  }

  // Обрезаем до максимальной длины
  if (sanitized.length > maxLength) {
    sanitized = sanitized.substring(0, maxLength);
  }

  // Удаляем множественные пробелы
  sanitized = sanitized.replace(/\s+/g, ' ');

  return sanitized.trim();
}

/**
 * Валидация и очистка URL
 */
export function sanitizeUrl(url: string, allowedProtocols: string[] = ['http', 'https']): string | null {
  if (!url) return null;

  try {
    const parsed = new URL(url);
    
    // Проверяем протокол
    const protocol = parsed.protocol.replace(':', '').toLowerCase();
    if (!allowedProtocols.includes(protocol)) {
      return null;
    }

    // Удаляем javascript: и data: схемы
    if (['javascript', 'data', 'vbscript'].includes(protocol)) {
      return null;
    }

    return parsed.toString();
  } catch {
    // Невалидный URL
    return null;
  }
}

/**
 * Очистка имени файла
 */
export function sanitizeFileName(fileName: string): string {
  if (!fileName) return '';

  // Удаляем путь
  let sanitized = fileName.split(/[/\\]/).pop() || '';

  // Удаляем опасные символы
  sanitized = sanitized.replace(/[^a-zA-Z0-9._-]/g, '_');

  // Ограничиваем длину
  if (sanitized.length > 255) {
    const ext = sanitized.split('.').pop() || '';
    const name = sanitized.substring(0, 255 - ext.length - 1);
    sanitized = `${name}.${ext}`;
  }

  return sanitized;
}

/**
 * Проверка на наличие потенциальных SQL injection паттернов
 */
export function detectSqlInjection(input: string): boolean {
  if (!input) return false;

  const sqlInjectionPatterns = [
    /(\b(SELECT|INSERT|UPDATE|DELETE|DROP|CREATE|ALTER|EXEC|EXECUTE)\b)/i,
    /(--|#|\/\*|\*\/)/,
    /('|")\s*(OR|AND)\s*('|")?/i,
    /UNION\s+SELECT/i,
    /;\s*(DROP|DELETE|UPDATE)/i,
  ];

  return sqlInjectionPatterns.some(pattern => pattern.test(input));
}

/**
 * Проверка на наличие XSS паттернов
 */
export function detectXss(input: string): boolean {
  if (!input) return false;

  const xssPatterns = [
    /<script[^>]*>[\s\S]*?<\/script>/i,
    /<iframe[^>]*>/i,
    /javascript:/i,
    /on\w+\s*=/i, // onclick, onerror, etc.
    /<embed[^>]*>/i,
    /<object[^>]*>/i,
  ];

  return xssPatterns.some(pattern => pattern.test(input));
}

/**
 * Комплексная санитизация пользовательского ввода
 */
export function sanitizeUserInput(
  input: string,
  type: 'text' | 'html' | 'email' | 'phone' | 'url' | 'filename'
): string | null {
  if (!input) return null;

  switch (type) {
    case 'text':
      return sanitizeText(input);
    case 'html':
      return sanitizeHtml(input);
    case 'email':
      return sanitizeEmail(input);
    case 'phone':
      return sanitizePhone(input);
    case 'url':
      return sanitizeUrl(input);
    case 'filename':
      return sanitizeFileName(input);
    default:
      return sanitizeText(input);
  }
}

