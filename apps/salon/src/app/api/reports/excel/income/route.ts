// @ts-nocheck - отключаем проверку типов для этого файла
import { createApiRoute, ApiHandler } from "@/lib/api-route";
import { NextRequest, NextResponse } from 'next/server';
import * as XLSX from 'xlsx';
import { format as dateFormat } from 'date-fns';
import { ru } from 'date-fns/locale';

export async function GET(request: NextRequest) {
  try {
    // Получаем параметры запроса
    const { searchParams } = new URL(request.url);
    const from = searchParams.get('from');
    const to = searchParams.get('to');
    const salonId = searchParams.get('salonId');

    if (!from || !to) {
      return NextResponse.json(
        { error: 'Не указаны обязательные параметры даты' },
        { status: 400 }
      );
    }

    // Форматируем даты для отображения в отчете
    const fromDate = new Date(from);
    const toDate = new Date(to);
    const formattedFrom = dateFormat(fromDate, 'dd.MM.yyyy', { locale: ru });
    const formattedTo = dateFormat(toDate, 'dd.MM.yyyy', { locale: ru });

    // Получаем данные о доходах из API финансов
    const financeApiUrl = `/api/finances?from=${from}&to=${to}${salonId !== 'all' ? `&salonId=${salonId}` : ''}`;
    
    // В реальном API мы бы сделали запрос к базе данных,
    // но для демонстрации создадим примерные данные
    const financeData = {
      revenueData: {
        total: 350000,
        appointments: 120,
        averageCheck: 2916.67,
        growth: 15.2
      },
      serviceFinances: [
        { id: '1', name: 'Стрижка мужская', count: 45, revenue: 90000, averagePrice: 2000 },
        { id: '2', name: 'Стрижка женская', count: 30, revenue: 105000, averagePrice: 3500 },
        { id: '3', name: 'Окрашивание', count: 25, revenue: 125000, averagePrice: 5000 },
        { id: '4', name: 'Укладка', count: 20, revenue: 30000, averagePrice: 1500 }
      ],
      fromDate: formattedFrom,
      toDate: formattedTo
    };

    // Получаем данные о месячных доходах
    const monthlyRevenueData = [
      { month: 'Янв', revenue: 280000 },
      { month: 'Фев', revenue: 295000 },
      { month: 'Мар', revenue: 310000 },
      { month: 'Апр', revenue: 325000 },
      { month: 'Май', revenue: 350000 },
      { month: 'Июн', revenue: 0 }
    ];

    // Создаем рабочую книгу Excel
    const wb = XLSX.utils.book_new();

    // Создаем лист с общей информацией
    const overviewData = [
      ['ОТЧЕТ ПО ДОХОДАМ'],
      [`Период: ${formattedFrom} - ${formattedTo}`],
      [],
      ['Основные показатели:'],
      ['Показатель', 'Значение'],
      ['Общая выручка', formatCurrency(financeData.revenueData.total)],
      ['Количество записей', financeData.revenueData.appointments.toString()],
      ['Средний чек', formatCurrency(financeData.revenueData.averageCheck)],
      ['Рост выручки', `${financeData.revenueData.growth > 0 ? '+' : ''}${financeData.revenueData.growth.toFixed(1)}%`]
    ];

    const overviewWs = XLSX.utils.aoa_to_sheet(overviewData);
    XLSX.utils.book_append_sheet(wb, overviewWs, 'Общая информация');

    // Создаем лист с детализацией по услугам
    const servicesData = [
      ['ДЕТАЛИЗАЦИЯ ПО УСЛУГАМ'],
      [],
      ['Услуга', 'Количество', 'Выручка', 'Средняя цена']
    ];

    financeData.serviceFinances.forEach(service => {
      servicesData.push([
        service.name,
        service.count.toString(),
        formatCurrency(service.revenue),
        formatCurrency(service.averagePrice)
      ]);
    });

    // Добавляем итоговую строку
    const totalRevenue = financeData.serviceFinances.reduce((sum, service) => sum + service.revenue, 0);
    const totalCount = financeData.serviceFinances.reduce((sum, service) => sum + service.count, 0);
    servicesData.push([
      'ИТОГО',
      totalCount.toString(),
      formatCurrency(totalRevenue),
      ''
    ]);

    const servicesWs = XLSX.utils.aoa_to_sheet(servicesData);
    XLSX.utils.book_append_sheet(wb, servicesWs, 'Услуги');

    // Создаем лист с динамикой доходов по месяцам
    if (monthlyRevenueData && monthlyRevenueData.length > 0) {
      const monthlyData = [
        ['ДИНАМИКА ДОХОДОВ ПО МЕСЯЦАМ'],
        [],
        ['Месяц', 'Доход']
      ];

      monthlyRevenueData.forEach(item => {
        monthlyData.push([
          item.month,
          formatCurrency(item.revenue)
        ]);
      });

      const monthlyWs = XLSX.utils.aoa_to_sheet(monthlyData);
      XLSX.utils.book_append_sheet(wb, monthlyWs, 'Динамика по месяцам');
    }

    // Устанавливаем ширину столбцов для всех листов
    const sheets = ['Общая информация', 'Услуги', 'Динамика по месяцам'];
    sheets.forEach(sheetName => {
      const ws = wb.Sheets[sheetName];
      if (ws) {
        ws['!cols'] = [{ wch: 25 }, { wch: 20 }, { wch: 20 }, { wch: 20 }];
      }
    });

    // Преобразуем книгу в буфер
    const buf = XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' });

    // Возвращаем файл Excel
    return new NextResponse(buf, {
      headers: {
        'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        'Content-Disposition': `attachment; filename="Отчет_по_доходам_${formattedFrom}-${formattedTo}.xlsx"`
      }
    });
  } catch (error) {
    console.error('Ошибка при создании отчета по доходам:', error);
    return NextResponse.json(
      { error: 'Ошибка при создании отчета' },
      { status: 500 }
    );
  }
}

// Функция для форматирования валюты
function formatCurrency(value: number): string {
  return new Intl.NumberFormat('ru-RU', {
    style: 'currency',
    currency: 'RUB',
    maximumFractionDigits: 0,
  }).format(value);
} 