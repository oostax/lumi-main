// @ts-nocheck - отключаем проверку типов для этого файла
import { createApiRoute, ApiHandler } from "@/lib/api-route";
import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { auth } from "@/lib/auth";
import { NotificationService } from "@/lib/notification-service";

export async function PATCH(
  request: Request,
  { params }: { params: { appointmentId: string } }
) {
  try {
    const session = await auth();

    if (!session || !session.user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    // Администраторы и сами пользователи могут отменять записи
    if (session.user.role !== "ADMIN" && session.user.role !== "USER" && session.user.role !== "CLIENT") {
      return NextResponse.json(
        { error: "Unauthorized to cancel appointments" },
        { status: 403 }
      );
    }

    // Получаем идентификатор записи напрямую
    const parameters = params;
    const appointmentId = parameters.appointmentId;

    if (!appointmentId) {
      return NextResponse.json(
        { error: "Appointment ID is required" },
        { status: 400 }
      );
    }

    // Проверяем существование записи
    const appointment = await prisma.appointment.findUnique({
      where: { id: appointmentId },
    });

    if (!appointment) {
      return NextResponse.json(
        { error: "Appointment not found" },
        { status: 404 }
      );
    }

    // Проверяем, что пользователь может отменить запись
    if ((session.user.role === "USER" || session.user.role === "CLIENT") && appointment.userId !== session.user.id) {
      return NextResponse.json(
        { error: "You can only cancel your own appointments" },
        { status: 403 }
      );
    }

    // Проверяем, что запись не в статусе CANCELLED
    if (appointment.status === "CANCELLED") {
      return NextResponse.json(
        { error: "Appointment is already cancelled" },
        { status: 400 }
      );
    }

    // Обновляем статус записи на CANCELLED
    const updatedAppointment = await prisma.appointment.update({
      where: { id: appointmentId },
      data: { status: "CANCELLED" },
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

    // Отправляем уведомления об отмене записи
    try {
      // Создаем экземпляр сервиса уведомлений для салона
      const notificationService = new NotificationService({ salonId: updatedAppointment.salonId });
      await notificationService.init();

      console.log("Sending cancellation notifications for appointment:", appointmentId);
      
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
      
      // Сообщение для сотрудника
      const employeeMessage = `❌ Запись отменена клиентом

📅 Дата: ${formattedDate}
🕒 Время: ${formattedTime}

👤 Клиент: ${updatedAppointment.user.name || 'Имя не указано'}
☎️ Телефон: ${updatedAppointment.user.phone || 'Не указан'}
💇 Услуга: ${updatedAppointment.service.name}`;
      
      // Загружаем полную информацию о сотруднике
      const employee = await prisma.employee.findUnique({
        where: { id: updatedAppointment.employeeId },
        include: { user: true }
      });
      
      if (employee?.user?.telegramId) {
        try {
          // Отправляем прямое уведомление сотруднику через его telegramId
          const botToken = notificationService.getTelegramBotToken();
          if (botToken) {
            // Отправляем сообщение без кнопок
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
              if (response.ok) {
                console.log("Employee notification about cancellation sent directly from cancel route");
              } else {
                console.error("Failed to send notification to employee:", result.description);
              }
            } catch (error) {
              console.error("Failed to send notification to employee:", error);
            }
          }
        } catch (error) {
          console.error("Failed to send notification to employee:", error);
        }
      }
      
      // Отправляем уведомление администраторам через публичный метод
      await notificationService.sendMessageToAdmins(adminMessage);
      console.log("Admin notifications about cancellation sent from cancel route");
    } catch (notificationError) {
      // Логируем ошибку, но продолжаем выполнение
      console.error("Failed to send cancellation notifications:", notificationError);
    }

    return NextResponse.json(updatedAppointment);
  } catch (error) {
    console.error("Error canceling appointment:", error);
    return NextResponse.json(
      { error: "Failed to cancel appointment" },
      { status: 500 }
    );
  }
}

// Добавляем метод POST для отмены записей сотрудниками
export async function POST(
  request: Request,
  { params }: { params: { appointmentId: string } }
) {
  try {
    // Get appointmentId from params
    const parameters = params;
    const appointmentId = parameters.appointmentId;

    // Получаем форму с данными
    const formData = await request.formData();
    const cancellationReason = formData.get("reason")?.toString() || "";
    
    // Проверяем авторизацию
    const session = await auth();
    if (!session || !session.user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    
    // Получаем запись
    const appointment = await prisma.appointment.findUnique({
      where: { id: appointmentId },
      include: { user: true, service: true, employee: true }
    });
    
    if (!appointment) {
      return NextResponse.json({ error: "Appointment not found" }, { status: 404 });
    }
    
    // Проверяем, не отменена ли уже запись
    if (appointment.status === "CANCELLED") {
      console.log(`Appointment ${appointmentId} is already cancelled, skipping.`);
      
      // Перенаправляем пользователя на страницу записей
      const redirectUrl = formData.get("redirectUrl")?.toString() || "/employee-dashboard/appointments";
      return NextResponse.redirect(new URL(redirectUrl, request.url), 303);
    }
    
    // Проверяем, что сотрудник принадлежит текущему пользователю или пользователь админ
    const employee = await prisma.employee.findFirst({
      where: { userId: session.user.id },
    });
    
    if (!employee && session.user.role !== "ADMIN") {
      return NextResponse.json({ error: "Not authorized" }, { status: 403 });
    }
    
    // Отменяем запись с указанием причины
    await prisma.appointment.update({
      where: { id: appointmentId },
      data: { 
        status: "CANCELLED",
        notes: cancellationReason // Сохраняем причину отмены в поле notes
      }
    });
    
    // Получаем детальные данные о записи для уведомления
    const updatedAppointment = await prisma.appointment.findUnique({
      where: { id: appointmentId },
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
    
    // Отправляем уведомления об отмене записи сотрудником
    try {
      if (updatedAppointment) {
        // Создаем экземпляр сервиса уведомлений для салона
        const notificationService = new NotificationService({ salonId: updatedAppointment.salonId });
        await notificationService.init();
  
        console.log("Sending cancellation (by employee) notifications for appointment:", appointmentId);
        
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
        
        // Создаем текст сообщения об отмене с причиной для администраторов
        const adminMessage = `❌ Запись отменена сотрудником

📅 Дата: ${formattedDate}
🕒 Время: ${formattedTime}

👤 Клиент: ${updatedAppointment.user.name || 'Имя не указано'}
☎️ Телефон: ${updatedAppointment.user.phone || 'Не указан'}
💇 Услуга: ${updatedAppointment.service.name}
👩‍💼 Мастер: ${updatedAppointment.employee.name}
📝 Причина отмены: ${cancellationReason}`;
        
        // Создаем текст сообщения об отмене для клиента
        const clientMessage = `❌ Ваша запись отменена

📅 Дата: ${formattedDate}
🕒 Время: ${formattedTime}
💇 Услуга: ${updatedAppointment.service.name}
👩‍💼 Мастер: ${updatedAppointment.employee.name}
📝 Причина отмены: ${cancellationReason}

Приносим извинения за неудобства. При необходимости вы можете создать новую запись.`;
        
        // Отправляем уведомление администраторам через публичный метод
        await notificationService.sendMessageToAdmins(adminMessage);
        console.log("Admin notifications about cancellation by employee sent");
        
        // Отправляем уведомление клиенту, если у него есть telegramId
        const user = await prisma.user.findUnique({
          where: { id: updatedAppointment.userId },
          select: { telegramId: true, name: true }
        });
        
        if (user?.telegramId) {
          try {
            const botToken = notificationService.getTelegramBotToken();
            if (botToken) {
              const response = await fetch(`https://api.telegram.org/bot${botToken}/sendMessage`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                  chat_id: user.telegramId,
                  text: clientMessage,
                  parse_mode: 'HTML'
                }),
              });
              
              const result = await response.json();
              if (result.ok) {
                console.log(`Client notification about cancellation by employee sent to ${user.name}`);
              } else {
                console.error(`Failed to send cancellation message to client:`, result.description);
              }
            }
          } catch (error) {
            console.error(`Failed to send cancellation message to client:`, error);
          }
        }
      }
    } catch (notificationError) {
      // Логируем ошибку, но продолжаем выполнение
      console.error("Failed to send cancellation notifications:", notificationError);
    }
    
    const redirectUrl = formData.get("redirectUrl")?.toString() || "/employee-dashboard/appointments";
    
    // Возвращаем ответ с редиректом
    return NextResponse.redirect(new URL(redirectUrl, request.url), 303);
    
  } catch (error) {
    console.error("Error cancelling appointment:", error);
    return NextResponse.json(
      { error: "Failed to cancel appointment" },
      { status: 500 }
    );
  }
}

// Исправление DELETE запроса
export async function DELETE(
  request: Request,
  { params }: { params: { appointmentId: string } }
) {
  try {
    // Get appointmentId from params
    const parameters = params;
    const appointmentId = parameters.appointmentId;

    // Получаем запись
    const appointment = await prisma.appointment.findUnique({
      where: { id: appointmentId },
    });

    if (!appointment) {
      return NextResponse.json(
        { error: "Appointment not found" },
        { status: 404 }
      );
    }

    // Проверяем, что пользователь может отменить запись
    const session = await auth();
    
    if (!session || !session.user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    
    if ((session.user.role === "USER" || session.user.role === "CLIENT") && appointment.userId !== session.user.id) {
      return NextResponse.json(
        { error: "You can only cancel your own appointments" },
        { status: 403 }
      );
    }

    // Проверяем, что запись не в статусе CANCELLED
    if (appointment.status === "CANCELLED") {
      return NextResponse.json(
        { error: "Appointment is already cancelled" },
        { status: 400 }
      );
    }

    // Обновляем статус записи на CANCELLED
    const updatedAppointment = await prisma.appointment.update({
      where: { id: appointmentId },
      data: { status: "CANCELLED" },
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

    // Отправляем уведомления об отмене записи
    try {
      // Создаем экземпляр сервиса уведомлений для салона
      const notificationService = new NotificationService({ salonId: updatedAppointment.salonId });
      await notificationService.init();

      console.log("Sending cancellation notifications for appointment:", appointmentId);
      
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
      
      // Сообщение для сотрудника
      const employeeMessage = `❌ Запись отменена клиентом

📅 Дата: ${formattedDate}
🕒 Время: ${formattedTime}

👤 Клиент: ${updatedAppointment.user.name || 'Имя не указано'}
☎️ Телефон: ${updatedAppointment.user.phone || 'Не указан'}
💇 Услуга: ${updatedAppointment.service.name}`;
      
      // Загружаем полную информацию о сотруднике
      const employee = await prisma.employee.findUnique({
        where: { id: updatedAppointment.employeeId },
        include: { user: true }
      });
      
      if (employee?.user?.telegramId) {
        try {
          // Отправляем прямое уведомление сотруднику через его telegramId
          const botToken = notificationService.getTelegramBotToken();
          if (botToken) {
            // Отправляем сообщение без кнопок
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
              if (response.ok) {
                console.log("Employee notification about cancellation sent directly from cancel route");
              } else {
                console.error("Failed to send notification to employee:", result.description);
              }
            } catch (error) {
              console.error("Failed to send notification to employee:", error);
            }
          }
        } catch (error) {
          console.error("Failed to send notification to employee:", error);
        }
      }
      
      // Отправляем уведомление администраторам через публичный метод
      await notificationService.sendMessageToAdmins(adminMessage);
      console.log("Admin notifications about cancellation sent from cancel route");
    } catch (notificationError) {
      // Логируем ошибку, но продолжаем выполнение
      console.error("Failed to send cancellation notifications:", notificationError);
    }

    return NextResponse.json(updatedAppointment);
  } catch (error) {
    console.error("Error canceling appointment:", error);
    return NextResponse.json(
      { error: "Failed to cancel appointment" },
      { status: 500 }
    );
  }
} 