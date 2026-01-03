// @ts-nocheck - отключаем проверку типов для этого файла
import { createApiRoute, ApiHandler } from "@/lib/api-route";
import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { auth } from "@/lib/auth";
import { NotificationService } from "@/lib/notification-service";

export async function PATCH(
  request: Request,
  { params }: { params: { appointmentId: string } }
) {
  try {
    const parameters = params;
    const appointmentId = parameters.appointmentId;
    
    const session = await auth();
    // Получаем идентификатор записи напрямую
    const appointment = await prisma.appointment.findUnique({
      where: { id: appointmentId },
      include: {
        user: true,
        service: true,
        employee: true,
        salon: true,
      },
    });

    if (!appointment) {
      return NextResponse.json(
        { error: "Appointment not found" },
        { status: 404 }
      );
    }

    // Проверяем, что запись в статусе PENDING
    if (appointment.status !== "PENDING") {
      return NextResponse.json(
        { error: "Can only confirm pending appointments" },
        { status: 400 }
      );
    }

    // Обновляем статус записи на CONFIRMED
    const updatedAppointment = await prisma.appointment.update({
      where: { id: appointmentId },
      data: { status: "CONFIRMED" },
      include: {
        user: true,
        service: true,
        employee: true,
        salon: true,
      },
    });

    // Отправляем уведомления о подтверждении записи
    try {
      // Создаем экземпляр сервиса уведомлений для салона
      const notificationService = new NotificationService({ salonId: appointment.salonId });
      await notificationService.init();

      // Отправляем уведомления клиенту и администраторам
      await notificationService.notifyAppointmentConfirmation(updatedAppointment);
      console.log("Confirmation notifications sent successfully");
    } catch (error) {
      console.error("Failed to send confirmation notifications:", error);
      // Продолжаем выполнение, даже если отправка уведомлений не удалась
    }

    // Получаем данные формы для обработки редиректа
    const formData = await request.formData();
    const redirectUrl = formData.get("redirectUrl")?.toString() || "/employee-dashboard/appointments";

    // Возвращаем ответ с редиректом
    return NextResponse.redirect(new URL(redirectUrl, request.url), 303);
  } catch (error) {
    console.error("Error confirming appointment:", error);
    return NextResponse.json(
      { error: "Failed to confirm appointment" },
      { status: 500 }
    );
  }
}

// Добавляем метод POST для подтверждения записей сотрудниками
export async function POST(
  request: Request,
  { params }: { params: { appointmentId: string } }
) {
  try {
    // Get appointmentId from params
    const parameters = params;
    const appointmentId = parameters.appointmentId;

    const session = await auth();
    
    // Проверяем авторизацию
    if (!session?.user) {
      return NextResponse.json(
        { error: "Unauthorized" },
        { status: 401 }
      );
    }
    
    // Проверяем, является ли пользователь сотрудником
    const employee = await prisma.employee.findFirst({
      where: {
        userId: session.user.id
      }
    });
    
    if (!employee) {
      return NextResponse.json(
        { error: "Not an employee" },
        { status: 403 }
      );
    }
    
    // Получаем запись по ID
    const appointment = await prisma.appointment.findUnique({
      where: { id: appointmentId },
      include: { employee: true }
    });
    
    // Проверяем, существует ли запись
    if (!appointment) {
      return NextResponse.json(
        { error: "Appointment not found" },
        { status: 404 }
      );
    }
    
    // Проверяем, принадлежит ли запись данному сотруднику
    if (appointment.employeeId !== employee.id) {
      return NextResponse.json(
        { error: "Not authorized to manage this appointment" },
        { status: 403 }
      );
    }
    
    // Подтверждаем запись
    const updatedAppointment = await prisma.appointment.update({
      where: { id: appointmentId },
      data: { status: "CONFIRMED" },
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
    
    // Отправляем уведомления о подтверждении записи
    try {
      // Создаем экземпляр сервиса уведомлений для салона
      const notificationService = new NotificationService({ salonId: updatedAppointment.salonId });
      await notificationService.init();

      console.log("Sending confirmation notifications for appointment:", appointmentId);
      
      // Отправляем уведомление через сервис
      await notificationService.notifyAppointmentConfirmation(updatedAppointment as any);
    } catch (error) {
      console.error("Failed to send confirmation notifications:", error);
    }
    
    // Получаем данные формы для обработки редиректа
    const formData = await request.formData();
    const redirectUrl = formData.get("redirectUrl")?.toString() || "/employee-dashboard/appointments";
    
    // Возвращаем ответ с редиректом
    return NextResponse.redirect(new URL(redirectUrl, request.url), 303);
    
  } catch (error) {
    console.error("Error confirming appointment:", error);
    return NextResponse.json(
      { error: "Failed to confirm appointment" },
      { status: 500 }
    );
  }
} 