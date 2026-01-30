import { NextResponse } from "next/server";
import { CacheProvider } from "@/lib/cache-provider";
import { logger } from '@/lib/production-logger';


export async function GET() {
  try {
    logger.info("API: Запрос на получение публичной информации о сотрудниках");
    
    // Используем кэшированные данные для сотрудников
    const employees = await CacheProvider.getAllEmployees();
    
    logger.info(`API: Найдено сотрудников: ${employees?.length || 0}`);

    // Проверяем, есть ли результаты
    if (!employees || employees.length === 0) {
      logger.info("API: Сотрудники не найдены");
      // Возвращаем пустой массив, если нет сотрудников
      return NextResponse.json([], { status: 200 });
    }

    // Преобразуем данные в нужный формат для публичного API
    const formattedEmployees = employees.map(emp => {
      try {
        // Получаем услуги сотрудника
        const services = emp.employeeServices?.map(es => es.service?.name) || [];
        // Фильтруем null и undefined значения
        const specializations = services.filter(Boolean);
        
        return {
          id: emp.id,
          name: emp.name,
          position: emp.position || 'Специалист',
          experience: 1, // Значение по умолчанию, если поле отсутствует
          rating: typeof emp.rating === 'number' ? emp.rating.toFixed(1) : "5.0",
          reviewCount: emp.reviewCount || 0,
          specializations: specializations.length > 0 ? specializations : ['Общие услуги'],
          image: emp.image,
          available: true, // Значение по умолчанию, если поле отсутствует
          bio: emp.bio || '',
          salon: emp.primarySalon ? {
            id: emp.primarySalon.id,
            name: emp.primarySalon.name,
            address: emp.primarySalon.address
          } : null
        };
      } catch (empError) {
        logger.error(`API: Ошибка при обработке сотрудника ${emp.id}:`, empError);
        // Возвращаем минимальные данные в случае ошибки обработки
        return {
          id: emp.id,
          name: emp.name || 'Неизвестный специалист',
          position: emp.position || 'Специалист',
          experience: 1,
          rating: "5.0",
          reviewCount: 0,
          specializations: ['Общие услуги'],
          image: null,
          available: true,
          bio: '',
          salon: null
        };
      }
    });

    logger.info(`API: Успешно форматированы данные о ${formattedEmployees.length} сотрудниках`);
    return NextResponse.json(formattedEmployees, { status: 200 });
  } catch (error) {
    logger.error('API: Критическая ошибка при получении списка сотрудников:', error);
    
    // Детальная диагностическая информация
    if (error instanceof Error) {
      logger.error('API: Стек ошибки:', error.stack);
      logger.error('API: Сообщение ошибки:', error.message);
    }
    
    // В случае ошибки возвращаем пустой массив и статус 500
    return NextResponse.json({ error: "Ошибка загрузки данных о сотрудниках" }, { status: 500 });
  }
} 