// @ts-nocheck - отключаем проверку типов для этого файла
import { createApiRoute, ApiHandler } from "@/lib/api-route";
import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

// GET: Получение настроек финансовой отчетности
export async function GET(request: Request) {
  try {
    const session = await auth();

    if (!session || !session.user || session.user.role !== "ADMIN") {
      return new NextResponse("Unauthorized", { status: 401 });
    }

    // Получаем ID салона из запроса
    const { searchParams } = new URL(request.url);
    const salonId = searchParams.get("salonId") || "default";

    // Получаем настройки из базы данных
    let settings = await prisma.financialSettings.findFirst({
      where: {
        salonId: salonId,
      },
    });

    // Если настройки не найдены, создаем запись с дефолтными значениями
    if (!settings) {
      settings = await prisma.financialSettings.create({
        data: {
          salonId: salonId,
          taxSystemType: "usn_income",
        },
      });
    }

    return NextResponse.json(settings);
  } catch (error) {
    console.error("[FINANCIAL_SETTINGS_GET]", error);
    return new NextResponse("Internal error", { status: 500 });
  }
}

// POST: Обновление настроек финансовой отчетности
export async function POST(request: Request) {
  try {
    const session = await auth();

    if (!session || !session.user || session.user.role !== "ADMIN") {
      return new NextResponse("Unauthorized", { status: 401 });
    }

    // Получаем данные из запроса
    const body = await request.json();
    const { 
      salonId = "default", 
      companyName,
      inn,
      kpp,
      ogrn,
      okpo,
      oktmo,
      okved,
      legalAddress,
      actualAddress,
      directorName,
      accountantName,
      taxSystemType,
      bankName,
      bankAccount,
      bankCorrespondentAccount,
      bankBik
    } = body;

    // Проверяем обязательные поля
    if (!salonId) {
      return new NextResponse("SalonId is required", { status: 400 });
    }

    // Ищем существующие настройки
    const existingSettings = await prisma.financialSettings.findFirst({
      where: {
        salonId: salonId,
      },
    });

    // Обновляем или создаем настройки
    let settings;
    if (existingSettings) {
      settings = await prisma.financialSettings.update({
        where: {
          id: existingSettings.id,
        },
        data: {
          companyName,
          inn,
          kpp,
          ogrn,
          okpo,
          oktmo: oktmo as any,
          okved,
          legalAddress,
          actualAddress,
          directorName,
          accountantName,
          taxSystemType: taxSystemType || "usn_income",
          bankName,
          bankAccount,
          bankCorrespondentAccount,
          bankBik,
        },
      });
    } else {
      settings = await prisma.financialSettings.create({
        data: {
          salonId,
          companyName,
          inn,
          kpp,
          ogrn,
          okpo,
          oktmo: oktmo as any,
          okved,
          legalAddress,
          actualAddress,
          directorName,
          accountantName,
          taxSystemType: taxSystemType || "usn_income",
          bankName,
          bankAccount,
          bankCorrespondentAccount,
          bankBik,
        },
      });
    }

    return NextResponse.json(settings);
  } catch (error) {
    console.error("[FINANCIAL_SETTINGS_POST]", error);
    return new NextResponse("Internal error", { status: 500 });
  }
} 