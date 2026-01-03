import { PrismaClient } from '@/generated/client';
import { logger } from '@/lib/logger';

const prisma = new PrismaClient();

async function main() {
  try {
    logger.info('🌱 Начало заполнения таблицы EmployeeService...');

    // Получаем всех сотрудников
    const employees = await prisma.employee.findMany();
    if (employees.length === 0) {
      logger.warn('❌ Сотрудники не найдены. Пожалуйста, сначала создайте сотрудников.');
      return;
    }

    // Получаем все услуги
    const services = await prisma.service.findMany();
    if (services.length === 0) {
      logger.warn('❌ Услуги не найдены. Пожалуйста, сначала создайте услуги.');
      return;
    }

    logger.info(`📊 Найдено ${employees.length} сотрудников и ${services.length} услуг.`);

    // Назначаем каждой услуге минимум одного случайного мастера
    for (const service of services) {
      // Случайно выбираем сотрудников для каждой услуги (от 1 до 3)
      const numberOfEmployees = Math.floor(Math.random() * 3) + 1;
      const shuffledEmployees = employees.sort(() => 0.5 - Math.random());
      const selectedEmployees = shuffledEmployees.slice(0, numberOfEmployees);

      logger.info(`🔗 Назначение ${selectedEmployees.length} сотрудников для услуги "${service.name}"`);

      // Создаем связи между услугами и сотрудниками
      for (const employee of selectedEmployees) {
        // Проверяем, не существует ли уже такая связь
        const existingLink = await prisma.employeeService.findUnique({
          where: {
            employeeId_serviceId: {
              employeeId: employee.id,
              serviceId: service.id
            }
          }
        });

        if (!existingLink) {
          await prisma.employeeService.create({
            data: {
              employee: { connect: { id: employee.id } },
              service: { connect: { id: service.id } }
            }
          });
          logger.info(`✅ Сотрудник "${employee.name}" назначен на услугу "${service.name}"`);
        } else {
          logger.debug(`⏭️ Сотрудник "${employee.name}" уже назначен на услугу "${service.name}"`);
        }
      }
    }

    logger.info('🎉 Успешно заполнена таблица EmployeeService!');
  } catch (error) {
    logger.error('❌ Ошибка при заполнении данных:', error);
  } finally {
    await prisma.$disconnect();
  }
}

main()
  .catch((e) => {
    logger.error('Критическая ошибка при запуске скрипта:', e);
    process.exit(1);
  }); 