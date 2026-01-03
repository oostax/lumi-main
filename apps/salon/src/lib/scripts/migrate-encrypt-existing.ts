/**
 * Скрипт для шифрования существующих данных в БД
 * Запуск: npx ts-node -r dotenv/config src/lib/scripts/migrate-encrypt-existing.ts
 */

import { PrismaClient } from '@/generated/client';
import { encrypt, isEncrypted } from '../encryption';

// Получение данных из env
const { ENCRYPTION_SECRET_KEY } = process.env;

if (!ENCRYPTION_SECRET_KEY) {
  console.error('ERROR: Необходимо установить ENCRYPTION_SECRET_KEY в .env.local');
  process.exit(1);
}

const prisma = new PrismaClient({
  log: ['info', 'warn', 'error'],
});

// Поля для шифрования
const sensitiveModels = {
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

async function migrateEncryptModel(modelName: string, fields: string[]) {
  console.log(`Начало шифрования данных для модели ${modelName}...`);
  
  // Получаем все записи модели
  const items = await (prisma as any)[modelName].findMany();
  console.log(`Найдено ${items.length} записей в модели ${modelName}`);
  
  let encryptedCount = 0;
  let skippedCount = 0;
  
  // Обрабатываем каждую запись
  for (const item of items) {
    const updateData: Record<string, unknown> = {};
    let hasChanges = false;
    
    // Проверяем каждое поле для шифрования
    for (const field of fields) {
      if (item[field] && typeof item[field] === 'string' && !isEncrypted(item[field])) {
        updateData[field] = encrypt(item[field]);
        hasChanges = true;
      }
    }
    
    // Если есть изменения, обновляем запись
    if (hasChanges) {
      await (prisma as any)[modelName].update({
        where: { id: item.id },
        data: updateData,
      });
      encryptedCount++;
    } else {
      skippedCount++;
    }
  }
  
  console.log(`Шифрование завершено для модели ${modelName}.`);
  console.log(`Зашифровано записей: ${encryptedCount}`);
  console.log(`Пропущено записей: ${skippedCount}`);
  console.log('-----------------------------------');
}

async function migrateAllData() {
  console.log('Начало миграции данных для шифрования...');
  
  for (const [modelName, fields] of Object.entries(sensitiveModels)) {
    await migrateEncryptModel(modelName, fields);
  }
  
  console.log('Миграция завершена успешно!');
}

// Запуск миграции
migrateAllData()
  .catch((error) => {
    console.error('Ошибка при шифровании данных:', error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  }); 