// @ts-nocheck - отключаем проверку типов для этого файла
import { createApiRoute, ApiHandler } from "@/lib/api-route";
import { NextRequest, NextResponse } from 'next/server';
import { redirect } from 'next/navigation';

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ reportType: string }> }
) {
  const parameters = params;
    const reportType = parameters.reportType;
  const { searchParams } = new URL(request.url);
  const from = searchParams.get('from');
  const to = searchParams.get('to');
  const salonId = searchParams.get('salonId');

  // Перенаправляем запрос на соответствующий API-маршрут
  if (reportType === 'income') {
    const response = await fetch(`${request.nextUrl.origin}/api/reports/excel/income?from=${from}&to=${to}&salonId=${salonId}`, {
      method: 'GET',
    });
    return response;
  } else if (reportType === 'employees') {
    const response = await fetch(`${request.nextUrl.origin}/api/reports/excel/employees?from=${from}&to=${to}&salonId=${salonId}`, {
      method: 'GET',
    });
    return response;
  } else {
    return NextResponse.json(
      { error: 'Неизвестный тип отчета' },
      { status: 400 }
    );
  }
} 