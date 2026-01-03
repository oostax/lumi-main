// @ts-nocheck - отключаем проверку типов для этого файла
import { createApiRoute, ApiHandler } from "@/lib/api-route";
import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { auth } from "@/lib/auth";
import { NotificationService } from "@/lib/notification-service";

export async function POST(
  request: Request,
  { params }: { params: { appointmentId: string  } }
) {
  try {
    const session = await auth();
    
    if (!session || !session.user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    
    const parameters = params;
    const appointmentId = resolvedParams.appointmentId;
    
    // Check authorization
    if (!session?.user) {
      return NextResponse.json(
        { error: "Unauthorized" },
        { status: 401 }
      );
    }
    
    // Check if user is admin or employee
    const isAdmin = session.user.role === "ADMIN";
    const employee = await prisma.employee.findFirst({
      where: {
        userId: session.user.id
      }
    });
    
    if (!isAdmin && !employee) {
      return NextResponse.json(
        { error: "Not authorized to complete appointments" },
        { status: 403 }
      );
    }
    
    // Get appointment by ID
    const appointment = await prisma.appointment.findUnique({
      where: { id: appointmentId },
      include: { 
        employee: true,
        user: true
      }
    });
    
    // Check if appointment exists
    if (!appointment) {
      return NextResponse.json(
        { error: "Appointment not found" },
        { status: 404 }
      );
    }
    
    // If employee (not admin), check if appointment belongs to this employee
    if (!isAdmin && appointment.employeeId !== employee?.id) {
      return NextResponse.json(
        { error: "Not authorized to manage this appointment" },
        { status: 403 }
      );
    }
    
    // Check if appointment can be completed (not already completed or cancelled)
    if (appointment.status === "COMPLETED") {
      return NextResponse.json(
        { error: "Appointment is already completed" },
        { status: 400 }
      );
    }
    
    if (appointment.status === "CANCELLED") {
      return NextResponse.json(
        { error: "Cannot complete a cancelled appointment" },
        { status: 400 }
      );
    }
    
    // Complete the appointment
    const updatedAppointment = await prisma.appointment.update({
      where: { id: appointmentId },
      data: { status: "COMPLETED" },
      include: {
        user: {
          select: {
            id: true,
            name: true,
            email: true,
            phone: true,
            telegramId: true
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
    
    // Send notifications about completion
    try {
      // Create notification service instance for the salon
      const notificationService = new NotificationService({ salonId: updatedAppointment.salonId });
      await notificationService.init();

      console.log("Sending completion notifications for appointment:", appointmentId);
      
      // Format date and time for messages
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
      
      // Admin notification message
      const adminMessage = `✅ Визит завершён раньше срока

📅 Дата: ${formattedDate}
🕒 Время: ${formattedTime}

👤 Клиент: ${updatedAppointment.user.name || 'Имя не указано'}
☎️ Телефон: ${updatedAppointment.user.phone || 'Не указан'}
💇 Услуга: ${updatedAppointment.service.name}
👩‍💼 Мастер: ${updatedAppointment.employee.name}
💰 Стоимость: ${updatedAppointment.service.price} ₽`;
      
      // Client notification message
      const clientMessage = `✅ Ваш визит завершён

Спасибо, что посетили наш салон!

📅 Дата: ${formattedDate}
🕒 Время: ${formattedTime}
💇 Услуга: ${updatedAppointment.service.name}
👩‍💼 Мастер: ${updatedAppointment.employee.name}
💰 Стоимость: ${updatedAppointment.service.price} ₽

Будем рады видеть вас снова!`;
      
      // Send notifications
      await notificationService.sendMessageToAdmins(adminMessage);
      console.log("Admin notifications about completion sent");
      
      // Notify client if they have telegramId
      if (updatedAppointment.user.telegramId) {
        try {
          const botToken = notificationService.getTelegramBotToken();
          if (botToken) {
            const response = await fetch(`https://api.telegram.org/bot${botToken}/sendMessage`, {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                chat_id: updatedAppointment.user.telegramId,
                text: clientMessage,
                parse_mode: 'HTML'
              }),
            });
            
            const result = await response.json();
            if (response.ok) {
              console.log("Client notification about completion sent");
            } else {
              console.error("Failed to send notification to client:", result.description);
            }
          }
        } catch (error) {
          console.error("Failed to send notification to client:", error);
        }
      }
    } catch (error) {
      console.error("Failed to send completion notifications:", error);
      // Continue execution even if notifications failed
    }
    
    // Return updated appointment for API response
    return NextResponse.json(updatedAppointment);
    
  } catch (error) {
    console.error("Error completing appointment:", error);
    return NextResponse.json(
      { error: "Failed to complete appointment" },
      { status: 500 }
    );
  }
} 