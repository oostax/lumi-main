// Функция для генерации случайного кода подтверждения
export function generateVerificationCode(): string {
  return Math.floor(1000 + Math.random() * 9000).toString();
}

// Хранилище кодов (в реальном приложении должно быть в базе данных)
export const verificationCodes: Record<string, { code: string, expiresAt: Date }> = {};

// Функция для нормализации номера телефона
export function normalizePhone(phone: string): string {
  return phone.replace(/\s+/g, "").replace(/[^\d+]/g, "");
}

// Сохранение кода подтверждения
export function saveVerificationCode(phone: string, code: string): void {
  const normalizedPhone = normalizePhone(phone);
  
  // Создаем время истечения (5 минут)
  const expiresAt = new Date();
  expiresAt.setMinutes(expiresAt.getMinutes() + 5);
  
  // Сохраняем код и время истечения
  verificationCodes[normalizedPhone] = {
    code,
    expiresAt
  };
}

// Проверка кода подтверждения
export function verifyCode(phone: string, code: string): { 
  valid: boolean; 
  error?: string;
} {
  const normalizedPhone = normalizePhone(phone);
  
  // Получаем сохраненный код
  const savedVerification = verificationCodes[normalizedPhone];
  
  if (!savedVerification) {
    return {
      valid: false,
      error: "Код подтверждения не найден или истек"
    };
  }
  
  // Проверяем, не истек ли срок действия кода
  if (new Date() > savedVerification.expiresAt) {
    // Удаляем истекший код
    delete verificationCodes[normalizedPhone];
    return {
      valid: false,
      error: "Срок действия кода истек"
    };
  }
  
  // Проверяем код
  if (savedVerification.code === code) {
    // Код верный, удаляем его из хранилища после успешной проверки
    delete verificationCodes[normalizedPhone];
    return {
      valid: true
    };
  } else {
    return {
      valid: false,
      error: "Неверный код подтверждения"
    };
  }
} 