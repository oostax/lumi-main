// @ts-nocheck - отключаем проверку типов для этого файла
import { NextRequest } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { auth } from "@/lib/auth";
import { NotificationService } from "@/lib/notification-service";
import { preserveTimezone } from "@/lib/utils";
import { serverCache } from "@/lib/server-cache";
import { createApiRoute, createGetRoute, createPostRoute, ApiHandler } from "@/lib/api-route";
import { ApiError } from "@/lib/api-error";
import { logger } from "@/lib/logger";
import { sanitizeUserInput, detectXss, detectSqlInjection } from "@/lib/security/input-sanitizer";

// Cache keys and settings
const CACHE_KEYS = {
  ALL_APPOINTMENTS: "all_appointments",
  USER_APPOINTMENTS: (userId: string) => `appointments:user:${userId}`,
  EMPLOYEE_APPOINTMENTS: (employeeId: string) => `appointments:employee:${employeeId}`,
  DATE_APPOINTMENTS: (date: string) => `appointments:date:${date}`
};

// Сокращенное время жизни кэша для снижения потребления памяти
const CACHE_TTL = 180; // 3 минуты (было 300 - 5 минут)

// Valid appointment statuses
const VALID_STATUSES = ["PENDING", "CONFIRMED", "COMPLETED", "CANCELLED", "NO_SHOW"] as const;
type AppointmentStatus = typeof VALID_STATUSES[number];

// Schema for query parameters in GET request
const getAppointmentsQuerySchema = z.object({
  employeeId: z.string().optional(),
  serviceId: z.string().optional(),
  salonId: z.string().optional(),
  date: z.string().optional(),
  status: z.enum(VALID_STATUSES).optional(),
  refresh: z.enum(['true', 'false']).optional(),
  limit: z.string().optional(), // Добавляем параметр лимита для пагинации
  offset: z.string().optional() // Добавляем параметр смещения для пагинации
});

// Schema for appointment creation
const appointmentCreateSchema = z.object({
  date: z.string(), // Accept date as string without conversion
  notes: z.string().optional(),
  duration: z.number().min(5, "Duration must be at least 5 minutes"),
  price: z.number().min(0, "Price cannot be negative"),
  userId: z.string().min(1, "User ID is required"),
  serviceId: z.string().min(1, "Service ID is required"),
  employeeId: z.string().min(1, "Employee ID is required"),
  salonId: z.string().min(1, "Salon ID is required"),
  promoCodeId: z.string().optional(),
});

// Schema for appointment update
const appointmentUpdateSchema = z.object({
  id: z.string().min(1, "Appointment ID is required"),
  date: z.string().optional(),
  notes: z.string().optional(),
  duration: z.number().min(5, "Duration must be at least 5 minutes").optional(),
  price: z.number().min(0, "Price cannot be negative").optional(),
  status: z.enum(VALID_STATUSES).optional(),
  userId: z.string().optional(),
  serviceId: z.string().optional(),
  employeeId: z.string().optional(),
  salonId: z.string().optional(),
  promoCodeId: z.string().optional(),
});

/**
 * GET handler for appointments
 */
const getAppointments: ApiHandler = async (req: NextRequest, params: Record<string, any>) => {
  const session = await auth();

  if (!session?.user) {
    throw ApiError.unauthorized("Authentication required to view appointments");
  }
  
  // Get user ID from session
  const userId = session.user.id;
  const isAdmin = session.user.role === "ADMIN";
  
  // Получаем параметры запроса с поддержкой пагинации
  const { employeeId, serviceId, salonId, date, status, refresh, limit, offset } = params;
  const forceRefresh = refresh === "true";
  
  // Преобразуем параметры пагинации в числа
  const pageLimit = limit ? parseInt(limit, 10) : 50; // По умолчанию 50 записей
  const pageOffset = offset ? parseInt(offset, 10) : 0;
  
  // Determine cache key based on request parameters
  let cacheKey = "";
  
  if (date) {
    cacheKey = CACHE_KEYS.DATE_APPOINTMENTS(date);
  } else if (employeeId) {
    cacheKey = CACHE_KEYS.EMPLOYEE_APPOINTMENTS(employeeId || '');
  } else if (!isAdmin) {
    cacheKey = CACHE_KEYS.USER_APPOINTMENTS(userId || '');
  } else {
    cacheKey = CACHE_KEYS.ALL_APPOINTMENTS;
  }
  
  // Add additional params to cache key including pagination
  cacheKey += `:${serviceId || ""}:${salonId || ""}:${status || ""}:${pageLimit}:${pageOffset}`;
  
  // Use cache for data retrieval with shorter TTL
  const appointments = await serverCache.get(
    cacheKey,
    async () => {
      logger.debug(`[APPOINTMENTS_GET] Cache miss for key: ${cacheKey}`);
      
      // Date processing
      let dateFilter: Date | undefined;
      if (date) {
        dateFilter = new Date(date);
        
        // Check date validity
        if (isNaN(dateFilter.getTime())) {
          throw ApiError.badRequest("Invalid date format");
        }
      }
      
      // Execute database query with pagination
      const appointments = await prisma.appointment.findMany({
        where: {
          ...(isAdmin ? {} : { userId }),
          ...(employeeId ? { employeeId } : {}),
          ...(serviceId ? { serviceId } : {}),
          ...(salonId ? { salonId } : {}),
          ...(date ? { 
            date: {
              gte: dateFilter,
              lt: new Date(dateFilter!.getTime() + 24 * 60 * 60 * 1000) // Add 24 hours
            } 
          } : {}),
          ...(status ? { status } : {}),
        },
        include: {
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
          },
          user: {
            select: {
              id: true,
              name: true,
              email: true,
              phone: true,
            }
          }
        },
        orderBy: {
          date: 'asc'
        },
        skip: pageOffset,
        take: pageLimit
      });
      
      // Получаем общее количество записей для пагинации
      const totalCount = await prisma.appointment.count({
        where: {
          ...(isAdmin ? {} : { userId }),
          ...(employeeId ? { employeeId } : {}),
          ...(serviceId ? { serviceId } : {}),
          ...(salonId ? { salonId } : {}),
          ...(date ? { 
            date: {
              gte: dateFilter,
              lt: new Date(dateFilter!.getTime() + 24 * 60 * 60 * 1000)
            } 
          } : {}),
          ...(status ? { status } : {}),
        }
      });
      
      // Convert dates to strings for safe serialization
      return {
        data: appointments.map(appointment => ({
        ...appointment,
        date: appointment.date.toISOString(),
        createdAt: appointment.createdAt.toISOString(),
        updatedAt: appointment.updatedAt.toISOString()
        })),
        pagination: {
          total: totalCount,
          limit: pageLimit,
          offset: pageOffset,
          hasMore: pageOffset + appointments.length < totalCount
        }
      };
    },
    { ttl: CACHE_TTL, forceRefresh, tags: ['appointments'] }
  );

  return {
    success: true,
    ...appointments,
    timestamp: new Date().toISOString()
  };
};

/**
 * POST handler for creating new appointments
 */
const createAppointment: ApiHandler = async (req: NextRequest, params: Record<string, any>) => {
  const session = await auth();
  
  // Check if user is authenticated
  if (!session?.user) {
    throw ApiError.unauthorized("Authentication required to create appointments");
  }
  
  const { body } = params;
  
  // ✨ САНИТИЗАЦИЯ ПОЛЬЗОВАТЕЛЬСКОГО ВВОДА
  let sanitizedNotes = body.notes;
  if (sanitizedNotes) {
    sanitizedNotes = sanitizeUserInput(sanitizedNotes, 'text');
    
    // Проверка на попытки атак
    if (detectXss(sanitizedNotes) || detectSqlInjection(sanitizedNotes)) {
      logger.warn('XSS/SQL injection attempt in appointment notes', { userId: session.user.id });
      throw ApiError.badRequest("Обнаружены недопустимые символы в примечаниях");
    }
  }
  
  // Parse the date string
  try {
    const appointmentDate = new Date(body.date);
    
    // Verify it's a valid date
    if (isNaN(appointmentDate.getTime())) {
      throw ApiError.badRequest("Invalid date format");
    }
    
    // Preserve the timezone
    const preservedDate = preserveTimezone(appointmentDate);
    
    // Create the appointment in the database
    const appointment = await prisma.appointment.create({
      data: {
        date: preservedDate,
        notes: sanitizedNotes,
        duration: body.duration,
        price: body.price,
        userId: body.userId,
        serviceId: body.serviceId,
        employeeId: body.employeeId,
        salonId: body.salonId,
        status: "PENDING", // Default status
        promoCodeId: body.promoCodeId,
      },
      include: {
        service: true,
        employee: true,
        salon: true,
        user: true
      }
    });
    
    // Invalidate relevant caches
    serverCache.invalidateByTag('appointments');
    serverCache.invalidate(CACHE_KEYS.USER_APPOINTMENTS(body.userId));
    serverCache.invalidate(CACHE_KEYS.EMPLOYEE_APPOINTMENTS(body.employeeId));
    serverCache.invalidate(CACHE_KEYS.DATE_APPOINTMENTS(preservedDate.toISOString().split('T')[0]));
    
    // Send notifications
    try {
      const notificationService = new NotificationService();
      await notificationService.notifyNewAppointment(appointment);
    } catch (error) {
      logger.error("Failed to send appointment notification", error);
      // Don't fail the request if notification fails
    }
    
    return {
      success: true,
      data: {
        ...appointment,
        date: appointment.date.toISOString(),
        createdAt: appointment.createdAt.toISOString(),
        updatedAt: appointment.updatedAt.toISOString()
      },
      timestamp: new Date().toISOString()
    };
  } catch (error) {
    if (error instanceof ApiError) {
      throw error;
    }
    logger.error("Error creating appointment:", error);
    throw ApiError.internalServerError("Failed to create appointment");
  }
};

/**
 * PUT handler for updating appointments
 */
const updateAppointment: ApiHandler = async (req: NextRequest, params: Record<string, any>) => {
  const session = await auth();
  
  // Check if user is authenticated
  if (!session?.user) {
    throw ApiError.unauthorized("Authentication required to update appointments");
  }
  
  const { body } = params;
  const { id, ...updateData } = body;
  
  // Check user permissions
  const isAdmin = session.user.role === "ADMIN";
  const userId = session.user.id;
  
  // Get the existing appointment
  const existingAppointment = await prisma.appointment.findUnique({
    where: { id }
  });
  
  if (!existingAppointment) {
    throw ApiError.notFound("Appointment not found");
  }
  
  // Check authorization
  if (!isAdmin && existingAppointment.userId !== userId) {
    throw ApiError.forbidden("You don't have permission to update this appointment");
  }
  
  // Process date if provided
  if (updateData.date) {
    const appointmentDate = new Date(updateData.date);
    
    // Verify it's a valid date
    if (isNaN(appointmentDate.getTime())) {
      throw ApiError.badRequest("Invalid date format");
    }
    
    updateData.date = preserveTimezone(appointmentDate);
  }
  
  // Update the appointment
  const updatedAppointment = await prisma.appointment.update({
    where: { id },
    data: updateData,
    include: {
      service: true,
      employee: true,
      salon: true,
      user: true
    }
  });
  
  // Invalidate relevant caches
  serverCache.invalidateByTag('appointments');
  serverCache.invalidate(CACHE_KEYS.USER_APPOINTMENTS(updatedAppointment.userId));
  serverCache.invalidate(CACHE_KEYS.EMPLOYEE_APPOINTMENTS(updatedAppointment.employeeId));
  serverCache.invalidate(CACHE_KEYS.DATE_APPOINTMENTS(updatedAppointment.date.toISOString().split('T')[0]));
  
  // Send notification if status changed
  if (updateData.status && existingAppointment.status !== updateData.status) {
    try {
      const notificationService = new NotificationService();
      await notificationService.notifyAppointmentChange(
        updatedAppointment, 
        existingAppointment.status
      );
    } catch (error) {
      logger.error("Failed to send status change notification", error);
      // Don't fail the request if notification fails
    }
  }
  
  return {
    success: true,
    data: {
      ...updatedAppointment,
      date: updatedAppointment.date.toISOString(),
      createdAt: updatedAppointment.createdAt.toISOString(),
      updatedAt: updatedAppointment.updatedAt.toISOString()
    },
    timestamp: new Date().toISOString()
  };
};

// Export the handlers with the new API route pattern
export const GET = createGetRoute(getAppointments, {
  validation: {
    query: getAppointmentsQuerySchema
  },
  rateLimit: {
    lenient: true // Higher rate limit for appointments listing
  },
  cache: {
    enabled: true,
    ttl: 300, // 5 minutes
    staleWhileRevalidate: true,
    tags: ['appointments']
  }
});

export const POST = createPostRoute(createAppointment, {
  validation: {
    body: appointmentCreateSchema
  },
  rateLimit: {
    default: true // Standard rate limit for creating appointments
  }
});

export const PUT = createApiRoute({
  PUT: updateAppointment,
  validation: {
    body: appointmentUpdateSchema
  },
  rateLimit: {
    default: true
  }
}); 