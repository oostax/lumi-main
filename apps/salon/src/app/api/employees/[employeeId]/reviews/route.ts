import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { auth } from "@/lib/auth";
import { NotificationService } from "@/lib/notification-service";
import { sanitizeUserInput, detectXss, detectSqlInjection } from "@/lib/security/input-sanitizer";
import { logger } from '@/lib/production-logger';


interface RouteParams {
  employeeId: string;
}

export async function GET(
  _req: NextRequest,
  { params }: { params: RouteParams }
) {
  try {
    const { employeeId } = params;
    
    if (!employeeId) {
      return NextResponse.json(
        { error: "Employee ID is required" },
        { status: 400 }
      );
    }

    // Проверяем, существует ли сотрудник
    const employee = await prisma.employee.findUnique({
      where: { id: employeeId },
      include: {
        employeeSalons: {
          include: {
            salon: true
          }
        }
      }
    });

    if (!employee) {
      return NextResponse.json(
        { error: "Employee not found" },
        { status: 404 }
      );
    }

    // Получаем сессию, чтобы проверить роль пользователя
    const session = await auth();
    const isAdmin = session?.user?.role === "ADMIN" || session?.user?.role === "MANAGER";

    // Для админов и менеджеров показываем все отзывы, для всех остальных - только одобренные
    const reviews = await prisma.employeeReview.findMany({
      where: { 
        employeeId,
        // Всегда фильтруем отзывы по статусу APPROVED для неаутентифицированных пользователей 
        // или если это не админ/менеджер - это гарантирует, что отклоненные отзывы не будут видны
        status: !isAdmin ? "APPROVED" : undefined
      },
      orderBy: { createdAt: "desc" },
    });

    // Форматируем отзывы для ответа
    const formattedReviews = reviews.map((review) => ({
      id: review.id,
      authorName: review.authorName,
      authorEmail: review.authorEmail,
      content: review.content,
      rating: review.rating,
      status: review.status,
      createdAt: review.createdAt.toISOString(),
      updatedAt: review.updatedAt.toISOString(),
    }));

    return NextResponse.json(formattedReviews);
  } catch (error) {
    logger.error("Error fetching employee reviews:", error);
    return NextResponse.json(
      { error: "Failed to fetch employee reviews" },
      { status: 500 }
    );
  }
}

export async function POST(
  req: NextRequest,
  { params }: { params: RouteParams }
) {
  try {
    const session = await auth();

    if (!session?.user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { employeeId } = params;
    
    if (!employeeId) {
      return NextResponse.json(
        { error: "Employee ID is required" },
        { status: 400 }
      );
    }

    // Проверяем, существует ли сотрудник
    const employee = await prisma.employee.findUnique({
      where: { id: employeeId },
      include: {
        employeeSalons: {
          include: {
            salon: true
          }
        }
      }
    });

    if (!employee) {
      return NextResponse.json(
        { error: "Employee not found" },
        { status: 404 }
      );
    }

    const data = await req.json();
    
    // Валидация данных отзыва    
    if (!data.content) {
      return NextResponse.json(
        { error: "Review content is required" },
        { status: 400 }
      );
    }
    
    if (typeof data.rating !== "number" || data.rating < 1 || data.rating > 5) {
      return NextResponse.json(
        { error: "Rating must be a number between 1 and 5" },
        { status: 400 }
      );
    }

    // Получаем данные пользователя
    const user = await prisma.user.findUnique({
      where: { id: session.user.id }
    });

    if (!user) {
      return NextResponse.json(
        { error: "User not found" },
        { status: 404 }
      );
    }

    // ✨ САНИТИЗАЦИЯ КОНТЕНТА ОТЗЫВА (критично для публичного контента!)
    const sanitizedContent = sanitizeUserInput(data.content, 'text');
    
    // Проверка на попытки атак
    if (detectXss(sanitizedContent) || detectSqlInjection(sanitizedContent)) {
      logger.warn('XSS/SQL injection attempt in review', { 
        userId: session.user.id,
        employeeId 
      });
      return NextResponse.json(
        { error: "Обнаружены недопустимые символы в отзыве" },
        { status: 400 }
      );
    }

    // Создаем новый отзыв с именем и email из профиля пользователя
    // Все отзывы требуют модерации, независимо от роли пользователя
    const newReview = await prisma.employeeReview.create({
      data: {
        employeeId,
        authorName: user.name || "Гость",
        authorEmail: user.email,
        content: sanitizedContent,
        rating: data.rating,
        status: "PENDING" // Все отзывы отправляются на модерацию
      },
      include: {
        employee: true // Include employee information for notification
      }
    });

    // Отправляем уведомление администраторам о новом отзыве
    try {
      // Get the primary salon for this employee
      const primarySalon = employee.employeeSalons?.find(es => es.isPrimary);
      const salonId = primarySalon?.salonId || employee.employeeSalons?.[0]?.salonId;
      
      if (salonId) {
        const notificationService = new NotificationService({ 
          salonId: salonId 
        });
        await notificationService.init();
        
        // Отправляем уведомление с кнопками для действий
        await notificationService.notifyAdminNewReview({
          ...newReview,
          employee: {
            id: employee.id,
            name: employee.name
          }
        });
      }
    } catch (error) {
      // Silent error handling for notifications
    }

    return NextResponse.json({
      id: newReview.id,
      authorName: newReview.authorName,
      authorEmail: newReview.authorEmail,
      content: newReview.content,
      rating: newReview.rating,
      status: newReview.status,
      createdAt: newReview.createdAt.toISOString(),
      updatedAt: newReview.updatedAt.toISOString(),
    }, { status: 201 });
  } catch (error) {
    logger.error("Error creating employee review:", error);
    return NextResponse.json(
      { error: "Failed to create employee review" },
      { status: 500 }
    );
  }
} 