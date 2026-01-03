/**
 * Функции для маскирования персональных данных
 */

/**
 * Маскирует электронную почту, оставляя видимыми только первые несколько символов
 * Пример: john.doe@example.com -> jo**@e******.com
 * @param email Адрес электронной почты
 * @returns Маскированный адрес электронной почты
 */
export function maskEmail(email: string | null | undefined): string {
  if (!email) return '';
  
  const [username, domain] = email.split('@');
  
  // Если неверный формат email, возвращаем маскированную версию
  if (!domain) {
    return email.substring(0, 2) + ''.padStart(email.length - 2, '*');
  }
  
  // Маскируем имя пользователя (оставляем первые 2 символа)
  const maskedUsername = username.substring(0, 2) + ''.padStart(username.length - 2, '*');
  
  // Маскируем домен (оставляем первый символ и последовательность после последней точки)
  const domainParts = domain.split('.');
  const tld = domainParts.pop() || ''; // Получаем домен верхнего уровня (com, org и т.д.)
  const domainName = domainParts.join('.');
  
  const maskedDomain = 
    domainName.substring(0, 1) + 
    ''.padStart(domainName.length - 1, '*') + 
    '.' + tld;
  
  return `${maskedUsername}@${maskedDomain}`;
}

/**
 * Маскирует номер телефона, оставляя видимыми только последние цифры
 * Пример: +7 (999) 123-45-67 -> +7 (***) ***-45-67
 * @param phone Номер телефона
 * @returns Маскированный номер телефона
 */
export function maskPhone(phone: string | null | undefined): string {
  if (!phone) return '';
  
  // Удаляем все нецифровые символы
  const digitsOnly = phone.replace(/\D/g, '');
  
  if (digitsOnly.length <= 4) {
    // Для коротких номеров маскируем все, кроме последних 2 цифр
    return ''.padStart(digitsOnly.length - 2, '*') + digitsOnly.slice(-2);
  }
  
  // Оставляем видимыми последние 4 цифры номера
  const visiblePart = digitsOnly.slice(-4);
  const hiddenPart = ''.padStart(digitsOnly.length - 4, '*');
  
  // Форматируем номер телефона обратно
  if (phone.includes('+')) {
    // Если был международный формат, сохраняем '+'
    return '+' + hiddenPart + visiblePart;
  } else {
    // Иначе просто маскируем
    return hiddenPart + visiblePart;
  }
}

/**
 * Маскирует имя, оставляя только первую букву и фамилию
 * Пример: Иван Иванович Петров -> И*** И*** Петров
 * @param fullName Полное имя
 * @returns Маскированное имя
 */
export function maskName(fullName: string | null | undefined): string {
  if (!fullName) return '';
  
  const parts = fullName.trim().split(' ');
  
  // Если только одно слово
  if (parts.length === 1) {
    const name = parts[0];
    return name.charAt(0) + ''.padStart(name.length - 1, '*');
  }
  
  // Если два слова (имя и фамилия)
  if (parts.length === 2) {
    const firstName = parts[0];
    const lastName = parts[1];
    
    return firstName.charAt(0) + ''.padStart(firstName.length - 1, '*') + ' ' + lastName;
  }
  
  // Если более двух слов (имя, отчество, фамилия и т.д.)
  const lastName = parts.pop() || '';
  
  return parts.map(part => part.charAt(0) + ''.padStart(part.length - 1, '*')).join(' ') + ' ' + lastName;
}

/**
 * Маскирует номер банковского счета или карты, оставляя видимыми только последние 4 цифры
 * Пример: 1234 5678 9012 3456 -> **** **** **** 3456
 * @param accountNumber Номер счета или карты
 * @returns Маскированный номер
 */
export function maskAccountNumber(accountNumber: string | null | undefined): string {
  if (!accountNumber) return '';
  
  // Удаляем все нецифровые символы
  const digitsOnly = accountNumber.replace(/\D/g, '');
  
  // Оставляем видимыми последние 4 цифры
  const visiblePart = digitsOnly.slice(-4);
  const hiddenPart = ''.padStart(digitsOnly.length - 4, '*');
  
  return hiddenPart + visiblePart;
}

/**
 * Маскирует ИНН/КПП, оставляя видимыми только первые и последние 2 цифры
 * Пример: 1234567890 -> 12******90
 * @param number ИНН/КПП
 * @returns Маскированный номер
 */
export function maskTaxNumber(number: string | null | undefined): string {
  if (!number) return '';
  
  // Удаляем все нецифровые символы
  const digitsOnly = number.replace(/\D/g, '');
  
  if (digitsOnly.length <= 4) {
    // Для коротких номеров маскируем середину
    return digitsOnly.charAt(0) + ''.padStart(digitsOnly.length - 2, '*') + digitsOnly.slice(-1);
  }
  
  // Оставляем видимыми первые 2 и последние 2 цифры
  const prefix = digitsOnly.substring(0, 2);
  const suffix = digitsOnly.slice(-2);
  const hiddenPart = ''.padStart(digitsOnly.length - 4, '*');
  
  return prefix + hiddenPart + suffix;
} 