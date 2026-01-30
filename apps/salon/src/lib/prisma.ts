import { PrismaClient } from '@/generated/client';
import { encrypt, decrypt, isEncrypted } from './encryption';

// Поля, которые нужно шифровать
const sensitiveFields = {
  User: ['email', 'phone', 'password'],
  Employee: ['email', 'phone'],
  Salon: ['email', 'phone'],
  FinancialSettings: [
    'companyName', 'inn', 'kpp', 'ogrn', 'okpo', 'okved',
    'legalAddress', 'actualAddress', 'directorName', 'accountantName',
    'bankAccount', 'bankCorrespondentAccount', 'bankBik'
  ],
  EmployeeReview: ['authorEmail']
};

// Вспомогательный метод для дешифрования полей в объекте
function decryptObject(obj: Record<string, unknown>, fields: string[]) {
  if (!obj) return;
  
  fields.forEach(field => {
    if (obj[field] && typeof obj[field] === 'string') {
      try {
        // Пытаемся дешифровать только если строка выглядит как зашифрованная
        if (isEncrypted(obj[field])) {
          const decrypted = decrypt(obj[field]);
          if (decrypted) obj[field] = decrypted;
        }
      } catch (error) {
        // Если не получилось дешифровать, оставляем как есть
      }
    }
  });
}

// Создаем базовый клиент
const prismaClientSingleton = () => {
  const client = new PrismaClient({
    log: process.env.NODE_ENV === 'development' ? ['error', 'warn'] : ['error'],
  });

  // ✨ Используем $extends для автоматического шифрования/дешифрования (Prisma v5+)
  return client.$extends({
    query: {
      $allModels: {
        async $allOperations({ operation, model, args, query }) {
          // Шифруем данные перед записью
          if (operation === 'create' || operation === 'update' || operation === 'upsert') {
            const fieldsToEncrypt = sensitiveFields[model as keyof typeof sensitiveFields];

            if (fieldsToEncrypt && args.data) {
              // Создаем копию данных
              const data = JSON.parse(JSON.stringify(args.data));

              // Шифруем чувствительные поля
              fieldsToEncrypt.forEach(field => {
                if (data[field] && typeof data[field] === 'string' && !isEncrypted(data[field])) {
                  data[field] = encrypt(data[field]);
                }
              });

              args.data = data;
            }
          }

          // Выполняем запрос
          const result = await query(args);

          // Дешифруем данные после чтения
          const fieldsToEncrypt = sensitiveFields[model as keyof typeof sensitiveFields];
          if (fieldsToEncrypt && result) {
            if (Array.isArray(result)) {
              for (const item of result) {
                decryptObject(item, fieldsToEncrypt);
              }
            } else if (typeof result === 'object') {
              decryptObject(result as Record<string, unknown>, fieldsToEncrypt);
            }
          }

          return result;
        },
      },
    },
  });
};

type PrismaClientSingleton = ReturnType<typeof prismaClientSingleton>;

const globalForPrisma = globalThis as unknown as {
  prisma: PrismaClientSingleton | undefined;
};

export const prisma = globalForPrisma.prisma ?? prismaClientSingleton();

if (process.env.NODE_ENV !== 'production') globalForPrisma.prisma = prisma; 