// @ts-nocheck - отключаем проверку типов для этого файла
import { createApiRoute, ApiHandler } from "@/lib/api-route";
import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { NotificationService } from "@/lib/notification-service";
import { z } from "zod";
import { format } from "date-fns";
import { serverCache } from "@/lib/server-cache";

// Интерфейс для детализированной записи с включенными связями
interface AppointmentWithDetails {
  id: string;
  date: Date;
  status: string;
  userId: string;
  serviceId: string;
  employeeId: string;
  salonId: string;
  price: number;
  user: {
    id: string;
    name: string;
    phone?: string;
    telegramId?: string;
  };
  service: {
    id: string;
    name: string;
    duration: number;
  };
  employee: {
    id: string;
    name: string;
  };
}

// Valid appointment statuses
const VALID_STATUSES = ["PENDING", "CONFIRMED", "COMPLETED", "CANCELLED", "NO_SHOW"] as const;
type AppointmentStatus = typeof VALID_STATUSES[number];

// Schema for appointment update
const appointmentUpdateSchema = z.object({
  status: z.enum(VALID_STATUSES).optional(),
  notes: z.string().optional(),
  date: z.string().optional(), // Принимаем только строки
});

// Ключи кэша
const CACHE_KEYS = {
  ALL_APPOINTMENTS: "all_appointments",
  USER_APPOINTMENTS: (userId: string) => `appointments:user:${userId}`,
  EMPLOYEE_APPOINTMENTS: (employeeId: string) => `appointments:employee:${employeeId}`,
  DATE_APPOINTMENTS: (date: string) => `appointments:date:${date}`
};

// Добавляем функцию для проверки доступности времени
async function checkEmployeeAvailability(
  employeeId: string,
  date: string,
  timeSlot: string,
  serviceId: string,
  excludeAppointmentId?: string
): Promise<boolean> {
  try {
    // Получаем информацию о сервисе для определения длительности
    const service = await prisma.service.findUnique({
      where: { id: serviceId }
    });
    
    if (!service) {
      throw new Error("Service not found");
    }
    
    // Вычисляем начало и конец запрашиваемой записи
    const appointmentStart = new Date(`${date}T${timeSlot}`);
    const appointmentEnd = new Date(appointmentStart.getTime() + service.duration * 60000);
    
    // Находим все записи сотрудника на эту дату
    const existingAppointments = await prisma.appointment.findMany({
      where: {
        employeeId,
        date: {
          gte: new Date(date + 'T00:00:00'),
          lt: new Date(new Date(date + 'T00:00:00').getTime() + 24 * 60 * 60 * 1000)
        },
        status: {
          in: ["PENDING", "CONFIRMED"]
        },
        // Исключаем текущую запись, если она передана
        ...(excludeAppointmentId && {
          NOT: {
            id: excludeAppointmentId
          }
        })
      },
      include: {
        service: true
      }
    });
    
    // Проверяем, есть ли пересечения с существующими записями
    for (const appointment of existingAppointments) {
      const existingStart = new Date(appointment.date);
      const existingEnd = new Date(existingStart.getTime() + appointment.service.duration * 60000);
      
      // Проверяем пересечение времени
      if (
        (appointmentStart < existingEnd && appointmentEnd > existingStart) || 
        (existingStart < appointmentEnd && existingEnd > appointmentStart)
      ) {
        return false; // Найдено пересечение, слот недоступен
      }
    }
    
    return true; // Слот доступен
  } catch (error) {
    console.error("Error checking employee availability:", error);
    throw error;
  }
}

async function handleAppointmentReschedule(
  appointmentId: string,
  newDateTime: string, // Используем только строки
  serviceId: string,
  employeeId: string,
  currentAppointment: AppointmentWithDetails
) {
  // Преобразуем строки в объекты Date для сравнения
  const currentDateTime = new Date(currentAppointment.date);
  const newDateObj = new Date(newDateTime);
  
  // Если дата и время не изменились, просто возвращаем текущую запись
  if (newDateObj.getTime() === currentDateTime.getTime() && 
      serviceId === currentAppointment.serviceId && 
      employeeId === currentAppointment.employeeId) {
    return {
      appointment: currentAppointment,
      changes: false,
      message: "No changes were made to the appointment"
    };
  }
  
  // Проверяем, доступно ли выбранное время
  const isSlotAvailable = await checkEmployeeAvailability(
    employeeId,
    format(newDateObj, 'yyyy-MM-dd'),
    format(newDateObj, 'HH:mm'),
    serviceId,
    appointmentId
  );
  
  if (!isSlotAvailable) {
    throw new Error("Selected time slot is not available");
  }
  
  // Сохраняем старую дату для уведомления
  const oldDate = new Date(currentAppointment.date);
  
  // Используем строку напрямую для обновления записи
  const dateString = newDateTime;
  
  // Обновляем запись
  const updatedAppointment = await prisma.appointment.update({
    where: { id: appointmentId },
    data: {
      date: dateString,
      serviceId,
      employeeId,
      // Если изменилась дата или время, меняем статус на PENDING
      ...(newDateObj.getTime() !== currentDateTime.getTime() && {
        status: "PENDING"
      })
    },
    include: {
      user: true,
      service: true,
      employee: true
    }
  });

  // Отправляем уведомления о переносе записи
  try {
    // Создаем экземпляр сервиса уведомлений для салона
    const notificationService = new NotificationService({ salonId: updatedAppointment.salonId });
    await notificationService.init();

    // Если дата или время изменились, отправляем уведомление о переносе
    if (newDateObj.getTime() !== currentDateTime.getTime()) {
      // Отправляем уведомления о переносе записи администраторам и сотруднику
      await notificationService.notifyAppointmentDateChange(updatedAppointment as any, oldDate);
    }
  } catch (error) {
    // Silent error handling
  }

  return {
    appointment: updatedAppointment,
    changes: true,
    message: "Appointment rescheduled successfully"
  };
}

export async function GET(
  request: Request,
  { params }: { params: { appointmentId: string } }
) {
  try {
    const parameters = params;
    const appointmentId = parameters.appointmentId;

    const session = await auth();

    if (!session?.user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    if (!appointmentId) {
      return NextResponse.json(
        { error: "Appointment ID is required" },
        { status: 400 }
      );
    }

    // Получаем запись с дополнительными данными о промокоде
    const appointment = await prisma.appointment.findUnique({
      where: { 
        id: appointmentId,
        // Проверяем, что запись принадлежит текущему пользователю или пользователь администратор/работник
        OR: [
          { userId: session.user.id },
          { 
            employee: { 
              user: { id: session.user.id } 
            } 
          }
        ]
      },
      include: {
        service: true,
        employee: true,
        salon: true,
        promoCode: true // Включаем данные о промокоде
      }
    });
    
    // Если запись не найдена
    if (!appointment) {
      return NextResponse.json({ error: "Appointment not found or access denied" }, { status: 404 });
    }
    
    // If user is not admin and not the owner, deny access
    if (session.user.role !== "ADMIN" && session.user.id !== appointment.userId) {
      return NextResponse.json(
        { error: "You don't have permission to view this appointment" },
        { status: 403 }
      );
    }
    
    return NextResponse.json(appointment);
    
  } catch (error) {
    console.error('Error fetching appointment:', error);
    return NextResponse.json({ error: "Failed to fetch appointment" }, { status: 500 });
  }
}

export async function PATCH(
  req: Request,
  { params }: { params: { appointmentId: string } }
) {
  try {
    // Get the current user
    const session = await auth();

    // Check if the user is authenticated
    if (!session?.user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    // Get appointmentId from params
    const parameters = params;
    const appointmentId = parameters.appointmentId;

    if (!appointmentId) {
      return NextResponse.json(
        { error: "Appointment ID is required" },
        { status: 400 }
      );
    }

    const body = await req.json();
    
    // Проверяем, это перенос записи или обновление статуса
    const isReschedule = body.date && (body.timeSlot || body.employeeId || body.serviceId);
    
    if (isReschedule) {
      // Обработка переноса записи
      try {
        // Получаем текущую запись для проверки
        const currentAppointment = await prisma.appointment.findUnique({
          where: { id: appointmentId },
          include: {
            user: true,
            service: true,
            employee: true
          }
        });

        if (!currentAppointment) {
          return NextResponse.json(
            { error: "Appointment not found" },
            { status: 404 }
          );
        }

        // Проверяем права доступа
        if (
          currentAppointment.userId !== session.user.id &&
          session.user.role !== "ADMIN" &&
          session.user.role !== "EMPLOYEE"
        ) {
          return NextResponse.json({ error: "Forbidden" }, { status: 403 });
        }

        // Подготавливаем данные для переноса
        console.log("Получены данные для переноса:", body);
        
        let dateToUse = '';
        if (body.date) {
          // Используем переданную дату напрямую
          dateToUse = body.date;
          console.log("Используем переданную дату:", dateToUse);
        } else {
          // Собираем дату из отдельных частей
          const formattedDate = body.formattedDate || format(new Date(), 'yyyy-MM-dd');
          const timeSlot = body.timeSlot || format(new Date(), 'HH:mm');
          dateToUse = `${formattedDate} ${timeSlot}:00`;
          console.log("Собрали дату из частей:", dateToUse);
        }
        
        const serviceId = body.serviceId || currentAppointment.serviceId;
        const employeeId = body.employeeId || currentAppointment.employeeId;

        console.log("Передаем в handleAppointmentReschedule:", {
          appointmentId,
          dateToUse,
          serviceId,
          employeeId
        });

        // Используем функцию handleAppointmentReschedule для переноса записи
        const result = await handleAppointmentReschedule(
          appointmentId,
          dateToUse,
          serviceId,
          employeeId,
          currentAppointment as any
        );

        // Инвалидируем кэши после обновления
        if (result.appointment) {
          // Инвалидируем общий кэш записей
          serverCache.invalidate(CACHE_KEYS.ALL_APPOINTMENTS);
          
          // Инвалидируем кэш по пользователю
          if (result.appointment.userId) {
            serverCache.invalidate(CACHE_KEYS.USER_APPOINTMENTS(result.appointment.userId));
          }
          
          // Инвалидируем кэш по сотруднику
          if (result.appointment.employeeId) {
            serverCache.invalidate(CACHE_KEYS.EMPLOYEE_APPOINTMENTS(result.appointment.employeeId));
          }
          
          // Инвалидируем кэш по дате
          const appointmentDate = result.appointment.date.toISOString().split('T')[0];
          serverCache.invalidate(CACHE_KEYS.DATE_APPOINTMENTS(appointmentDate));
          
          // Инвалидируем все кэши с шаблонами
          serverCache.invalidate(/^appointments:/);
        }

        return NextResponse.json(result);
      } catch (error) {
        console.error("Error rescheduling appointment:", error);
        return NextResponse.json(
          { error: error instanceof Error ? error.message : "Failed to reschedule appointment" },
          { status: 400 }
        );
      }
    } else {
      // Валидация для обычного обновления статуса или примечаний
      const validationResult = appointmentUpdateSchema.safeParse(body);

      if (!validationResult.success) {
        return NextResponse.json(
          { error: "Validation error", details: validationResult.error.format() },
          { status: 400 }
        );
      }

      const { status, notes, date } = validationResult.data;

      // Fetch the appointment to check permissions
      const appointment = await prisma.appointment.findUnique({
        where: { id: appointmentId },
      });

      if (!appointment) {
        return NextResponse.json(
          { error: "Appointment not found" },
          { status: 404 }
        );
      }

      // Check permissions - users can only update their own appointments,
      // admins can update all
      if (
        appointment.userId !== session.user.id &&
        session.user.role !== "ADMIN" &&
        session.user.role !== "EMPLOYEE"
      ) {
        return NextResponse.json({ error: "Forbidden" }, { status: 403 });
      }

      // Only allow status changes by admin or employee users
      if (status && 
          status !== "CANCELLED" && 
          status !== "COMPLETED" && 
          status !== "NO_SHOW" && 
          session.user.role !== "ADMIN") {
        return NextResponse.json(
          { error: "Only administrators can change this appointment status" },
          { status: 403 }
        );
      }
      
      // Additional check for EMPLOYEE role - can only complete/no-show appointments
      if (status && 
          (status === "COMPLETED" || status === "NO_SHOW") && 
          session.user.role !== "ADMIN" && 
          session.user.role !== "EMPLOYEE") {
        return NextResponse.json(
          { error: "You don't have permission to mark appointments as completed or no-show" },
          { status: 403 }
        );
      }

      // Обновляем запись
      const updatedAppointment = await prisma.appointment.update({
        where: { id: appointmentId },
        data: {
          ...(status && { status }),
          ...(notes !== undefined && { notes }),
          ...(date && { 
            date: date.toString(),
            ...(appointment.status !== "CANCELLED" && { status: "PENDING" })
          }),
        },
        include: {
          user: {
            select: {
              id: true,
              name: true,
              email: true,
              phone: true,
            }
          },
          service: {
            select: {
              id: true,
              name: true,
              price: true,
              duration: true,
            }
          },
          employee: {
            select: {
              id: true,
              name: true,
              position: true,
              image: true,
            }
          },
          salon: {
            select: {
              id: true,
              name: true,
              address: true,
            }
          }
        }
      });

      // Отправляем уведомления в зависимости от типа изменения
      try {
        // Создаем экземпляр сервиса уведомлений для салона
        const notificationService = new NotificationService({ salonId: updatedAppointment.salonId });
        await notificationService.init();

        // Если изменилась дата записи, отправляем уведомление о переносе
        if (date && new Date(appointment.date).toISOString() !== new Date(date).toISOString()) {
          // Отправляем уведомления о переносе записи администраторам и сотруднику
          await notificationService.notifyAppointmentDateChange(updatedAppointment as any, appointment.date);
        }

        // Если изменился статус записи
        if (status) {
          // Если запись подтверждена, отправляем уведомления о подтверждении
          if (status === "CONFIRMED") {
            await notificationService.notifyAppointmentConfirmation(updatedAppointment as any);
          }
          
          // Если запись отменена, отправляем уведомления об отмене
          if (status === "CANCELLED") {
            // Форматируем дату и время для сообщений
            const appointmentDate = new Date(updatedAppointment.date);
            const formattedDate = appointmentDate.toLocaleDateString('ru-RU', { 
              day: '2-digit', 
              month: '2-digit', 
              year: 'numeric' 
            });
            const formattedTime = appointmentDate.toLocaleTimeString('ru-RU', { 
              hour: '2-digit', 
              minute: '2-digit' 
            });
            
            // Сообщение для администраторов
            const adminMessage = `❌ Запись отменена

📅 Дата: ${formattedDate}
🕒 Время: ${formattedTime}

👤 Клиент: ${updatedAppointment.user.name || 'Имя не указано'}
☎️ Телефон: ${updatedAppointment.user.phone || 'Не указан'}
💇 Услуга: ${updatedAppointment.service.name}
👩‍💼 Мастер: ${updatedAppointment.employee.name}`;
            
            // Отправляем уведомление администраторам
            await notificationService.sendMessageToAdmins(adminMessage);
            
            // Отправляем уведомление сотруднику, если отмена инициирована клиентом
            if (session.user.id === updatedAppointment.userId) {
              try {
                // Получаем информацию о сотруднике с Telegram ID
                const employee = await prisma.employee.findUnique({
                  where: { id: updatedAppointment.employeeId },
                  include: { user: true }
                });
                
                if (employee?.user?.telegramId) {
                  const botToken = notificationService.getTelegramBotToken();
                  if (botToken) {
                    // Сообщение для сотрудника
                    const employeeMessage = `❌ Запись отменена клиентом

📅 Дата: ${formattedDate}
🕒 Время: ${formattedTime}

👤 Клиент: ${updatedAppointment.user.name || 'Имя не указано'}
☎️ Телефон: ${updatedAppointment.user.phone || 'Не указан'}
💇 Услуга: ${updatedAppointment.service.name}`;

                    // Отправляем сообщение сотруднику без кнопок
                    try {
                      const response = await fetch(`https://api.telegram.org/bot${botToken}/sendMessage`, {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({
                          chat_id: employee.user.telegramId,
                          text: employeeMessage,
                          parse_mode: 'HTML'
                        }),
                      });
                      
                      const result = await response.json();
                      if (result.ok) {
                        console.log("Уведомление сотруднику об отмене записи клиентом успешно отправлено");
                      } else {
                        console.error("Ошибка при отправке уведомления сотруднику:", result.description);
                      }
                    } catch (error) {
                      console.error("Ошибка при отправке HTTP запроса:", error);
                    }
                  }
                }
              } catch (error) {
                console.error("Ошибка при отправке уведомления сотруднику:", error);
              }
            }
            
            // Отправляем уведомление клиенту, если запись отменяется сотрудником или администратором
            if (session.user.id !== updatedAppointment.userId) {
              // Запись отменяется кем-то другим, не клиентом - уведомляем клиента
              const user = await prisma.user.findUnique({
                where: { id: updatedAppointment.userId },
                select: { telegramId: true, name: true }
              });
              
              if (user?.telegramId) {
                try {
                  const botToken = notificationService.getTelegramBotToken();
                  if (botToken) {
                    // Создаем сообщение для клиента
                    const clientMessage = `❌ <b>Ваша запись отменена</b>

📅 <b>Дата:</b> ${formattedDate}
🕒 <b>Время:</b> ${formattedTime}
💇 <b>Услуга:</b> ${updatedAppointment.service.name}
👩‍💼 <b>Мастер:</b> ${updatedAppointment.employee.name}
${updatedAppointment.notes ? `📝 <b>Причина отмены:</b> ${updatedAppointment.notes}` : ''}

Приносим извинения за отмену записи. При необходимости вы можете создать новую запись.`;
                    
                    const response = await fetch(`https://api.telegram.org/bot${botToken}/sendMessage`, {
                      method: 'POST',
                      headers: { 'Content-Type': 'application/json' },
                      body: JSON.stringify({
                        chat_id: user.telegramId,
                        text: clientMessage,
                        parse_mode: 'HTML'
                      }),
                    });
                  }
                } catch (error) {
                  // Silent error handling
                }
              }
            }
          }
        }
      } catch (notificationError) {
        // Silent error handling for notifications
        console.error("Error sending notifications:", notificationError);
      }

      // Инвалидируем кэши после обновления
      if (updatedAppointment) {
        // Инвалидируем общий кэш записей
        serverCache.invalidate(CACHE_KEYS.ALL_APPOINTMENTS);
        
        // Инвалидируем кэш по пользователю
        if (updatedAppointment.userId) {
          serverCache.invalidate(CACHE_KEYS.USER_APPOINTMENTS(updatedAppointment.userId));
        }
        
        // Инвалидируем кэш по сотруднику
        if (updatedAppointment.employeeId) {
          serverCache.invalidate(CACHE_KEYS.EMPLOYEE_APPOINTMENTS(updatedAppointment.employeeId));
        }
        
        // Инвалидируем кэш по дате
        const appointmentDate = updatedAppointment.date.toISOString().split('T')[0];
        serverCache.invalidate(CACHE_KEYS.DATE_APPOINTMENTS(appointmentDate));
        
        // Инвалидируем все кэши с шаблонами
        serverCache.invalidate(/^appointments:/);
      }

      return NextResponse.json({
        appointment: updatedAppointment,
        message: "Appointment updated successfully",
      });
    }
  } catch (error) {
    console.error("Error updating appointment:", error);
    return NextResponse.json(
      { error: "Failed to update appointment" },
      { status: 500 }
    );
  }
}

export async function DELETE(
  req: Request,
  { params }: { params: { appointmentId: string } }
) {
  try {
    // Get the current user
    const session = await auth();

    // Check if the user is authenticated
    if (!session?.user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    // Get appointmentId from params
    const parameters = params;
    const appointmentId = parameters.appointmentId;

    if (!appointmentId) {
      return NextResponse.json(
        { error: "Appointment ID is required" },
        { status: 400 }
      );
    }

    // Fetch the appointment to check permissions
    const appointment = await prisma.appointment.findUnique({
      where: { id: appointmentId },
    });

    if (!appointment) {
      return NextResponse.json(
        { error: "Appointment not found" },
        { status: 404 }
      );
    }

    // Only admins can delete appointments
    if (session.user.role !== "ADMIN") {
      return NextResponse.json(
        { error: "Only administrators can delete appointments" },
        { status: 403 }
      );
    }

    // Delete the appointment
    await prisma.appointment.delete({
      where: { id: appointmentId },
    });

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Error deleting appointment:", error);
    return NextResponse.json(
      { error: "Failed to delete appointment" },
      { status: 500 }
    );
  }
} 