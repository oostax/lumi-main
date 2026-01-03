// @ts-nocheck - отключаем проверку типов для этого файла
import { createApiRoute, ApiHandler } from "@/lib/api-route";
import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { NotificationService } from "@/lib/notification-service";

export const dynamic = "force-dynamic";
export const revalidate = 0;

/**
 * Маршрут для отправки напоминаний о необходимости завершить запись
 * Запускается через CRON каждые 30 минут
 */
export async function GET(request: Request) {
  try {
    // Проверяем секретный ключ для защиты API
    const { searchParams } = new URL(request.url);
    const apiKey = searchParams.get("apiKey");
    
    if (apiKey !== process.env.CRON_API_KEY) {
      console.log("Invalid API key for cron job");
      return NextResponse.json(
        { error: "Unauthorized" }, 
        { status: 401 }
      );
    }
    
    // Находим все подтвержденные записи, время которых уже прошло
    const now = new Date();
    const thirtyMinutesAgo = new Date(now.getTime() - 30 * 60 * 1000);
    const twoHoursAgo = new Date(now.getTime() - 2 * 60 * 60 * 1000);
    
    // Ищем записи, которые:
    // 1. Имеют статус CONFIRMED
    // 2. Время записи уже прошло (от 30 минут до 2 часов назад)
    // 3. Не отправляли напоминание о завершении ранее
    const appointments = await prisma.appointment.findMany({
      where: {
        status: "CONFIRMED",
        date: {
          lt: thirtyMinutesAgo,
          gt: twoHoursAgo,
        },
        completionReminderSent: false,
      },
      include: {
        user: true,
        employee: true,
        service: true,
        salon: true,
      },
    });
    
    console.log(`Found ${appointments.length} appointments that need to be completed`);
    
    // Отправляем уведомления для каждой записи
    let successCount = 0;
    
    for (const appointment of appointments) {
      try {
        // Создаем экземпляр сервиса уведомлений
        const notificationService = new NotificationService({ 
          salonId: appointment.salonId 
        });
        await notificationService.init();
        
        // Отправляем уведомление сотруднику о необходимости завершить запись
        const success = await notificationService.notifyEmployeeToCompleteAppointment(appointment);
        
        if (success) {
          // Если уведомление успешно отправлено, отмечаем запись
          await prisma.appointment.update({
            where: { id: appointment.id },
            data: { completionReminderSent: true },
          });
          
          successCount++;
        }
      } catch (error) {
        console.error(`Error sending completion reminder for appointment ${appointment.id}:`, error);
      }
    }
    
    return NextResponse.json({
      success: true,
      message: `Successfully sent completion reminders for ${successCount} out of ${appointments.length} appointments`,
    });
  } catch (error) {
    console.error("Error in appointment completion reminder cron job:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
} 