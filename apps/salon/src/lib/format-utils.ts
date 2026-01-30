/**
 * Набор утилит для форматирования различных типов данных
 */

/** Формат российского номера телефона */
export const PHONE_FORMAT = "+7 (###) ###-##-##";
export const PHONE_PLACEHOLDER = "+7 (999) 999-99-99";

/**
 * Форматирует валюту в российском формате
 * @param amount Сумма для форматирования
 * @param currency Валюта (по умолчанию RUB)
 * @returns Отформатированная строка с валютой
 */
export const formatCurrency = (amount: number, currency: string = "RUB"): string => {
  if (isNaN(amount)) return "0 ₽";
  
  try {
    return new Intl.NumberFormat("ru-RU", {
      style: "currency",
      currency,
      minimumFractionDigits: 0,
      maximumFractionDigits: 0,
    }).format(amount);
  } catch (error) {
    console.error("Error formatting currency:", error);
    return `${amount} ₽`;
  }
};

/**
 * Форматирует дату в локализованном формате
 * @param date Дата для форматирования
 * @param options Опции форматирования
 * @returns Отформатированная строка с датой
 */
export const formatDate = (
  date: Date | string | number,
  options: Intl.DateTimeFormatOptions = {
    day: "numeric",
    month: "long",
    year: "numeric",
  }
): string => {
  if (!date) return "";
  
  try {
    const dateObj = date instanceof Date ? date : new Date(date);
    return new Intl.DateTimeFormat("ru-RU", options).format(dateObj);
  } catch (error) {
    console.error("Error formatting date:", error);
    return String(date);
  }
};

/**
 * Форматирует время в локализованном формате
 * @param time Время для форматирования
 * @returns Отформатированная строка со временем
 */
export const formatTime = (time: Date | string | number): string => {
  if (!time) return "";
  
  try {
    const dateObj = time instanceof Date ? time : new Date(time);
    return new Intl.DateTimeFormat("ru-RU", {
      hour: "2-digit",
      minute: "2-digit",
    }).format(dateObj);
  } catch (error) {
    console.error("Error formatting time:", error);
    return String(time);
  }
};

/**
 * Форматирует дату и время в локализованном формате
 * @param dateTime Дата и время для форматирования
 * @returns Отформатированная строка с датой и временем
 */
export const formatDateTime = (dateTime: Date | string | number): string => {
  if (!dateTime) return "";
  
  try {
    const dateObj = dateTime instanceof Date ? dateTime : new Date(dateTime);
    return new Intl.DateTimeFormat("ru-RU", {
      day: "numeric",
      month: "long",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    }).format(dateObj);
  } catch (error) {
    console.error("Error formatting date time:", error);
    return String(dateTime);
  }
};

/**
 * Нормализует номер телефона, удаляя все символы кроме цифр и +
 * @param phone Номер телефона
 * @returns Нормализованный номер
 */
export const normalizePhone = (phone: string): string => {
  if (!phone) return "";
  return phone.replace(/[^\d+]/g, "");
};

/**
 * Преобразует российский номер из формата 8xxx в 7xxx
 * @param phone Номер телефона
 * @returns Номер в формате 7xxx
 */
export const convertPhoneTo7Format = (phone: string): string => {
  const cleaned = normalizePhone(phone).replace(/^\+/, "");
  
  if (cleaned.startsWith("8") && cleaned.length === 11) {
    return "7" + cleaned.substring(1);
  }
  
  return cleaned;
};

/**
 * Форматирует номер телефона в российском формате
 * @param phone Номер телефона для форматирования
 * @returns Отформатированная строка с номером телефона в формате +7 (XXX) XXX-XX-XX
 * 
 * @example
 * formatPhone("79991234567") // "+7 (999) 123-45-67"
 * formatPhone("89991234567") // "+7 (999) 123-45-67"
 * formatPhone("+7 999 123 45 67") // "+7 (999) 123-45-67"
 */
export const formatPhone = (phone: string): string => {
  if (!phone) return "";
  
  try {
    // Преобразуем в формат с кодом 7
    const cleaned = convertPhoneTo7Format(phone);
    
    // Проверяем длину номера
    if (cleaned.length < 10) {
      return phone; // Слишком короткий номер
    }
    
    // Извлекаем последние 10 цифр (номер без кода страны)
    const phoneNumber = cleaned.substring(cleaned.length - 10);
    
    // Форматируем номер в формате PHONE_FORMAT: +7 (XXX) XXX-XX-XX
    const match = phoneNumber.match(/^(\d{3})(\d{3})(\d{2})(\d{2})$/);
    
    if (match) {
      return `+7 (${match[1]}) ${match[2]}-${match[3]}-${match[4]}`;
    }
    
    return phone;
  } catch (error) {
    console.error("Error formatting phone:", error);
    return phone;
  }
};

/**
 * Валидирует российский номер телефона
 * @param phone Номер телефона
 * @returns true если номер валиден
 */
export const isValidPhone = (phone: string): boolean => {
  if (!phone) return false;
  
  const cleaned = convertPhoneTo7Format(phone);
  return /^7\d{10}$/.test(cleaned);
}; 