// @ts-nocheck - отключаем проверку типов для этого файла
import { createApiRoute, ApiHandler } from "@/lib/api-route";
import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { auth } from "@/lib/auth";

// Кеширование на 15 минут
export const revalidate = 900;

export async function GET(
  request: Request,
  { params }: { params: { salonId: string } }
) {
  try {
    const session = await auth();
    
    if (!session?.user) {
      return NextResponse.json(
        { error: "Unauthorized" },
        { status: 401 }
      );
    }
    
    // Получаем ID салона из параметров с await
    const { salonId } = params;
    
    if (!salonId) {
      return NextResponse.json(
        { error: "Salon ID is required" },
        { status: 400 }
      );
    }
    
    // Получаем информацию о салоне
    const salon = await prisma.salon.findUnique({
      where: { id: salonId },
      select: {
        id: true,
        name: true,
        openingHours: true,
      }
    });
    
    if (!salon) {
      return NextResponse.json(
        { error: "Salon not found" },
        { status: 404 }
      );
    }
    
    // Преобразуем рабочие часы в нужный формат, проверяя тип данных
    let workingHours = {};
    if (salon.openingHours) {
      // Проверяем, является ли openingHours уже объектом
      if (typeof salon.openingHours === 'object') {
        workingHours = salon.openingHours;
      } else if (typeof salon.openingHours === 'string') {
        try {
          workingHours = JSON.parse(salon.openingHours);
        } catch (e) {
          console.error("Error parsing openingHours JSON:", e);
        }
      }
    }
    
    // Создаем стандартные часы, если они отсутствуют
    const defaultHours = {
      monday: { isOpen: true, opening: "09:00", closing: "20:00" },
      tuesday: { isOpen: true, opening: "09:00", closing: "20:00" },
      wednesday: { isOpen: true, opening: "09:00", closing: "20:00" },
      thursday: { isOpen: true, opening: "09:00", closing: "20:00" },
      friday: { isOpen: true, opening: "09:00", closing: "20:00" },
      saturday: { isOpen: true, opening: "10:00", closing: "18:00" },
      sunday: { isOpen: false, opening: "10:00", closing: "18:00" }
    };
    
    // Используем стандартные часы, если в БД нет данных
    const finalWorkingHours = {
      ...defaultHours,
      ...workingHours
    };
    
    // Возвращаем успешный ответ
    const response = NextResponse.json({
      id: salon.id,
      name: salon.name,
      workingHours: finalWorkingHours
    });
    
    // Устанавливаем заголовки кеширования
    response.headers.set('Cache-Control', 'max-age=900, s-maxage=900, stale-while-revalidate=1800');
    
    return response;
  } catch (error) {
    console.error("Error fetching salon hours:", error);
    return NextResponse.json(
      { error: "Failed to fetch salon hours" },
      { status: 500 }
    );
  }
} 