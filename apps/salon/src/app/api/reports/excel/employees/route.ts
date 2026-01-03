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

    // Получаем данные о сотрудниках из API финансов
    const financeApiUrl = `/api/finances?from=${from}&to=${to}${salonId !== 'all' ? `&salonId=${salonId}` : ''}`;
    
    // В реальном API мы бы сделали запрос к базе данных,
    // но для демонстрации создадим примерные данные
    const employeeFinances = [
      { id: '1', name: 'Иванов Иван', appointments: 45, revenue: 135000, commission: '30%', salary: 94500 },
      { id: '2', name: 'Петрова Анна', appointments: 38, revenue: 114000, commission: '30%', salary: 79800 },
      { id: '3', name: 'Сидорова Елена', appointments: 32, revenue: 96000, commission: '35%', salary: 62400 },
      { id: '4', name: 'Козлов Дмитрий', appointments: 25, revenue: 75000, commission: '35%', salary: 48750 }
    ];

    // Создаем рабочую книгу Excel
    const wb = XLSX.utils.book_new();

    // Создаем лист с общей информацией
    const overviewData = [
      ['ОТЧЕТ ПО СОТРУДНИКАМ'],
      [`Период: ${formattedFrom} - ${formattedTo}`],
      [],
      ['Финансовые показатели сотрудников:']
    ];

    const overviewWs = XLSX.utils.aoa_to_sheet(overviewData);
    XLSX.utils.book_append_sheet(wb, overviewWs, 'Общая информация');

    // Создаем лист с детализацией по сотрудникам
    const employeesData = [
      ['ФИНАНСОВЫЕ ПОКАЗАТЕЛИ СОТРУДНИКОВ'],
      [],
      ['Сотрудник', 'Кол-во записей', 'Выручка', 'Комиссия', 'К выплате']
    ];

    employeeFinances.forEach(employee => {
      employeesData.push([
        employee.name,
        employee.appointments.toString(),
        formatCurrency(employee.revenue),
        employee.commission,
        formatCurrency(employee.salary)
      ]);
    });

    // Добавляем итоговую строку
    const totalAppointments = employeeFinances.reduce((sum, emp) => sum + emp.appointments, 0);
    const totalRevenue = employeeFinances.reduce((sum, emp) => sum + emp.revenue, 0);
    const totalSalary = employeeFinances.reduce((sum, emp) => sum + emp.salary, 0);
    const avgCommission = ((totalRevenue - totalSalary) / totalRevenue * 100).toFixed(2) + '%';

    employeesData.push([
      'ИТОГО',
      totalAppointments.toString(),
      formatCurrency(totalRevenue),
      avgCommission,
      formatCurrency(totalSalary)
    ]);

    // Добавляем сводную информацию
    employeesData.push(
      [],
      ['Сводная информация:'],
      ['Всего записей:', totalAppointments.toString()],
      ['Общая выручка:', formatCurrency(totalRevenue)],
      ['Сумма к выплате:', formatCurrency(totalSalary)],
      ['Средняя комиссия:', avgCommission]
    );

    const employeesWs = XLSX.utils.aoa_to_sheet(employeesData);
    XLSX.utils.book_append_sheet(wb, employeesWs, 'Сотрудники');

    // Устанавливаем ширину столбцов для всех листов
    const sheets = ['Общая информация', 'Сотрудники'];
    sheets.forEach(sheetName => {
      const ws = wb.Sheets[sheetName];
      if (ws) {
        ws['!cols'] = [{ wch: 25 }, { wch: 15 }, { wch: 15 }, { wch: 15 }, { wch: 15 }];
      }
    });

    // Преобразуем книгу в буфер
    const buf = XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' });

    // Возвращаем файл Excel
    return new NextResponse(buf, {
      headers: {
        'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        'Content-Disposition': `attachment; filename="Отчет_по_сотрудникам_${formattedFrom}-${formattedTo}.xlsx"`
      }
    });
  } catch (error) {
    console.error('Ошибка при создании отчета по сотрудникам:', error);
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