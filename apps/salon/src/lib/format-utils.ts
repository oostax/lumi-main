/**
 * Набор утилит для форматирования различных типов данных
 */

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
 * Форматирует номер телефона в российском формате
 * @param phone Номер телефона для форматирования
 * @returns Отформатированная строка с номером телефона
 */
export const formatPhone = (phone: string): string => {
  if (!phone) return "";
  
  try {
    // Очищаем номер от всего, кроме цифр
    const cleaned = phone.replace(/\D/g, "");
    
    // Проверяем, начинается ли номер с 7 или 8
    const hasCountryCode = cleaned.length > 10 && (cleaned.startsWith("7") || cleaned.startsWith("8"));
    
    // Если номер не начинается с кода страны, добавляем его
    const fullNumber = hasCountryCode ? cleaned : `7${cleaned.substring(cleaned.length - 10)}`;
    
    // Форматируем номер в формате +7 (XXX) XXX-XX-XX
    const match = fullNumber.match(/^(\d{1})(\d{3})(\d{3})(\d{2})(\d{2})$/);
    
    if (match) {
      return `+7 (${match[2]}) ${match[3]}-${match[4]}-${match[5]}`;
    }
    
    return phone;
  } catch (error) {
    console.error("Error formatting phone:", error);
    return phone;
  }
}; 