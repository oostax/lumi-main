// @ts-nocheck - отключаем проверку типов для этого файла
import { createApiRoute, ApiHandler } from "@/lib/api-route";
import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { auth } from "@/lib/auth";

// Schema для валидации настроек уведомлений
const employeeNotificationSettingsSchema = z.object({
  telegramChatId: z.string().nullable().optional(),
  newAppointmentAlert: z.boolean().optional(),
  todayAppointmentsAlert: z.boolean().optional(),
  tomorrowAppointmentsAlert: z.boolean().optional(),
  upcomingAppointmentAlert: z.boolean().optional(),
  completeAppointmentReminder: z.boolean().optional(),
  newReviewAlert: z.boolean().optional(),
  morningBriefingTime: z.string().optional(),
  upcomingAlertMinutes: z.number().min(5).max(120).optional(),
});

// GET: получение настроек уведомлений сотрудника
export async function GET() {
  try {
    const session = await auth();

    if (!session?.user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    // Get the employee with salon details
    const employee = await prisma.employee.findFirst({
      where: {
        userId: session.user.id,
      },
      include: {
        user: true,
        employeeSalons: {
          include: {
            salon: true
          }
        }
      }
    });

    if (!employee) {
      return NextResponse.json({ error: "Сотрудник не найден" }, { status: 404 });
    }

    // Get the employee's primary salon
    const primarySalon = employee.employeeSalons.find(es => es.isPrimary);
    const salonId = primarySalon?.salonId || employee.employeeSalons[0]?.salonId;
    
    if (!salonId) {
      return NextResponse.json({ 
        error: "Салон не найден", 
        message: "Сотрудник не привязан ни к одному салону" 
      }, { status: 400 });
    }

    // Ищем существующие настройки уведомлений
    const notificationSettings = await prisma.$queryRaw`
      SELECT * FROM "EmployeeNotificationSettings"
      WHERE "employeeId" = ${employee.id}
      LIMIT 1
    `;

    let settings;
    // Если настроек нет, создаем дефолтные
    if (!Array.isArray(notificationSettings) || notificationSettings.length === 0) {
      // Используем raw запрос для создания настроек
      await prisma.$executeRaw`
        INSERT INTO "EmployeeNotificationSettings" (
          "id", "employeeId", "telegramChatId", "newAppointmentAlert",
          "todayAppointmentsAlert", "tomorrowAppointmentsAlert", "upcomingAppointmentAlert",
          "completeAppointmentReminder", "newReviewAlert", "morningBriefingTime",
          "upcomingAlertMinutes", "createdAt", "updatedAt"
        ) VALUES (
          ${crypto.randomUUID()}, ${employee.id}, ${employee.user?.telegramId || null}, true,
          true, true, true, true, true, '08:00', 30, NOW(), NOW()
        )
      `;

      // Получаем созданные настройки
      const newSettings = await prisma.$queryRaw`
        SELECT * FROM "EmployeeNotificationSettings"
        WHERE "employeeId" = ${employee.id}
        LIMIT 1
      `;

      if (Array.isArray(newSettings) && newSettings.length > 0) {
        settings = newSettings[0];
      } else {
        // Если не удалось получить, используем значения по умолчанию
        settings = {
          id: crypto.randomUUID(),
          employeeId: employee.id,
          telegramChatId: employee.user?.telegramId || null,
          newAppointmentAlert: true,
          todayAppointmentsAlert: true,
          tomorrowAppointmentsAlert: true,
          upcomingAppointmentAlert: true,
          completeAppointmentReminder: true,
          newReviewAlert: true,
          morningBriefingTime: "08:00",
          upcomingAlertMinutes: 30,
          createdAt: new Date(),
          updatedAt: new Date()
        };
      }
    } else {
      settings = notificationSettings[0];
    }

    // Возвращаем настройки с актуальным telegramId из модели User
    return NextResponse.json({
      ...settings,
      telegramChatId: employee.user?.telegramId || settings.telegramChatId
    });
  } catch (error) {
    console.error("Error fetching employee notification settings:", error);
    return NextResponse.json({ error: "Ошибка при получении настроек уведомлений" }, { status: 500 });
  }
}

// PATCH: обновление настроек уведомлений сотрудника
export async function PATCH(req: Request) {
  try {
    const session = await auth();

    if (!session?.user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    // Get the employee with salon details
    const employee = await prisma.employee.findUnique({
      where: {
        id: session.user.id
      },
      include: {
        user: true,
        employeeSalons: {
          include: {
            salon: true
          }
        }
      }
    });

    if (!employee) {
      return NextResponse.json({ error: "Сотрудник не найден" }, { status: 404 });
    }

    const body = await req.json();
    
    // Валидация данных
    const validationResult = employeeNotificationSettingsSchema.safeParse(body);
    if (!validationResult.success) {
      return NextResponse.json(
        { error: "Ошибка валидации", details: validationResult.error.format() }, 
        { status: 400 }
      );
    }

    // Проверяем существование настроек
    const existingSettings = await prisma.$queryRaw`
      SELECT * FROM "EmployeeNotificationSettings"
      WHERE "employeeId" = ${employee.id}
      LIMIT 1
    `;

    let settings;
    if (Array.isArray(existingSettings) && existingSettings.length > 0) {
      // Обновляем существующие настройки
      await prisma.$executeRaw`
        UPDATE "EmployeeNotificationSettings"
        SET 
          "newAppointmentAlert" = ${body.newAppointmentAlert},
          "todayAppointmentsAlert" = ${body.todayAppointmentsAlert},
          "tomorrowAppointmentsAlert" = ${body.tomorrowAppointmentsAlert},
          "upcomingAppointmentAlert" = ${body.upcomingAppointmentAlert},
          "completeAppointmentReminder" = ${body.completeAppointmentReminder},
          "newReviewAlert" = ${body.newReviewAlert},
          "morningBriefingTime" = ${body.morningBriefingTime},
          "upcomingAlertMinutes" = ${body.upcomingAlertMinutes},
          "telegramChatId" = ${employee.user?.telegramId || null},
          "updatedAt" = NOW()
        WHERE "employeeId" = ${employee.id}
      `;

      // Получаем обновленные настройки
      const updatedSettings = await prisma.$queryRaw`
        SELECT * FROM "EmployeeNotificationSettings"
        WHERE "employeeId" = ${employee.id}
        LIMIT 1
      `;

      if (Array.isArray(updatedSettings) && updatedSettings.length > 0) {
        settings = updatedSettings[0];
      }
    } else {
      // Создаем новые настройки
      await prisma.$executeRaw`
        INSERT INTO "EmployeeNotificationSettings" (
          "id", "employeeId", "telegramChatId", "newAppointmentAlert",
          "todayAppointmentsAlert", "tomorrowAppointmentsAlert", "upcomingAppointmentAlert",
          "completeAppointmentReminder", "newReviewAlert", "morningBriefingTime",
          "upcomingAlertMinutes", "createdAt", "updatedAt"
        ) VALUES (
          ${crypto.randomUUID()}, ${employee.id}, ${employee.user?.telegramId || null}, 
          ${body.newAppointmentAlert}, ${body.todayAppointmentsAlert}, 
          ${body.tomorrowAppointmentsAlert}, ${body.upcomingAppointmentAlert},
          ${body.completeAppointmentReminder}, ${body.newReviewAlert}, 
          ${body.morningBriefingTime}, ${body.upcomingAlertMinutes}, 
          NOW(), NOW()
        )
      `;

      // Получаем новые настройки
      const newSettings = await prisma.$queryRaw`
        SELECT * FROM "EmployeeNotificationSettings"
        WHERE "employeeId" = ${employee.id}
        LIMIT 1
      `;

      if (Array.isArray(newSettings) && newSettings.length > 0) {
        settings = newSettings[0];
      }
    }

    // Возвращаем настройки с актуальным telegramId
    return NextResponse.json({
      ...settings,
      telegramChatId: employee.user?.telegramId || null
    });
  } catch (error) {
    console.error("Error updating employee notification settings:", error);
    return NextResponse.json({ error: "Ошибка при обновлении настроек уведомлений" }, { status: 500 });
  }
}

// POST: тестирование настроек уведомлений через Telegram
export async function POST(req: Request) {
  try {
    const session = await auth();

    if (!session?.user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    // Get the employee with salon details
    const employee = await prisma.employee.findUnique({
      where: {
        id: session.user.id
      },
      include: {
        user: true,
        employeeSalons: {
          include: {
            salon: true
          }
        }
      }
    });

    if (!employee) {
      return NextResponse.json({ error: "Сотрудник не найден" }, { status: 404 });
    }

    // Получаем настройки уведомлений
    const notificationSettings = await prisma.$queryRaw`
      SELECT * FROM "EmployeeNotificationSettings"
      WHERE "employeeId" = ${employee.id}
      LIMIT 1
    `;

    // Проверяем наличие Telegram ID в модели User
    const telegramChatId = employee.user?.telegramId || 
      (Array.isArray(notificationSettings) && notificationSettings.length > 0 
        ? notificationSettings[0].telegramChatId 
        : null);
    
    if (!telegramChatId) {
      return NextResponse.json({ 
        error: "Telegram не настроен", 
        message: "Необходимо подключить Telegram бота к вашему аккаунту через команду /start" 
      }, { status: 400 });
    }

    // Get the employee's primary salon
    const primarySalon = employee.employeeSalons.find(es => es.isPrimary);
    const salonId = primarySalon?.salonId || employee.employeeSalons[0]?.salonId;
    
    if (!salonId) {
      return NextResponse.json({ 
        error: "Салон не найден", 
        message: "Сотрудник не привязан ни к одному салону" 
      }, { status: 400 });
    }

    // Получаем настройки Telegram бота из настроек салона
    const salonSettings = await prisma.$queryRaw`
      SELECT * FROM "NotificationSettings"
      WHERE "salonId" = ${salonId}
      LIMIT 1
    `;

    const salonConfig = Array.isArray(salonSettings) && salonSettings.length > 0 ? salonSettings[0] : null;
    
    // Используем токен бота из БД или из переменных окружения
    const botToken = salonConfig?.telegramBotToken || process.env.TELEGRAM_BOT_TOKEN;

    if (!botToken) {
      return NextResponse.json({ 
        error: "Telegram бот не настроен", 
        message: "Администратор салона должен настроить Telegram бота в настройках" 
      }, { status: 400 });
    }

    // Get the primary salon name
    const primarySalonName = employee.employeeSalons.find(es => es.isPrimary);
    const salonName = primarySalonName?.salon?.name || employee.employeeSalons[0]?.salon?.name || "Неизвестный салон";

    // Отправляем тестовое сообщение
    const message = `🔔 Тестовое уведомление для сотрудника\n\nПривет, ${employee.name}!\n\nЭто тестовое сообщение для проверки настроек уведомлений. Если вы видите это сообщение, значит ваши уведомления настроены правильно.\n\nИнформация о салоне: ${salonName}`;
    
    try {
      const response = await fetch(`https://api.telegram.org/bot${botToken}/sendMessage`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          chat_id: telegramChatId,
          text: message,
          parse_mode: "HTML",
        }),
      });
      
      const result = await response.json();
      
      if (result.ok) {
        return NextResponse.json({ 
          success: true, 
          message: "Тестовое сообщение успешно отправлено" 
        });
      } else {
        console.error("Telegram API error:", result);
        return NextResponse.json({ 
          error: "Ошибка Telegram API", 
          message: result.description || "Не удалось отправить тестовое сообщение" 
        }, { status: 400 });
      }
    } catch (error) {
      console.error("Error sending test message:", error);
      return NextResponse.json({ 
        error: "Ошибка при отправке сообщения", 
        message: "Не удалось отправить тестовое сообщение" 
      }, { status: 500 });
    }
  } catch (error) {
    console.error("Error testing employee notification settings:", error);
    return NextResponse.json({ error: "Ошибка при тестировании настроек уведомлений" }, { status: 500 });
  }
} 