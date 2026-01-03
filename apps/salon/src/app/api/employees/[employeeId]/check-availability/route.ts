// @ts-nocheck - отключаем проверку типов для этого файла
import { createApiRoute, ApiHandler } from "@/lib/api-route";
import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { auth } from "@/lib/auth";
import { startOfDay, endOfDay, addMinutes, parse, format } from "date-fns";

// GET /api/employees/[employeeId]/check-availability
// This endpoint specifically checks a single time slot's availability
export async function GET(
  request: Request,
  { params }: { params: { employeeId: string  } }
) {
  try {
    const parameters = params;
    const employeeId = resolvedParams.employeeId;
    const { searchParams } = new URL(request.url);
    const dateParam = searchParams.get("date");
    const timeParam = searchParams.get("time");
    const serviceId = searchParams.get("serviceId");
    const salonId = searchParams.get("salonId");
    const isTelegramWebApp = request.headers.get('X-Telegram-App') === 'true';
    
    // Prepare response headers with strong no-cache directives
    const headers = new Headers({
      'Cache-Control': 'no-store, no-cache, must-revalidate, proxy-revalidate, max-age=0',
      'Pragma': 'no-cache',
      'Expires': '0',
      'X-Timestamp': Date.now().toString(), // Add timestamp to prevent caching
      'X-Random': Math.random().toString(), // Add random value to prevent caching
    });
    
    if (isTelegramWebApp) {
      headers.set('X-Is-Telegram', 'true');
    }
    
    if (!dateParam) {
      return NextResponse.json({ error: "Date is required" }, { status: 400, headers });
    }
    
    if (!timeParam) {
      return NextResponse.json({ error: "Time is required" }, { status: 400, headers });
    }
    
    if (!serviceId) {
      return NextResponse.json({ error: "Service ID is required" }, { status: 400, headers });
    }
    
    // Parse date and time
    const date = new Date(dateParam);
    const timeParts = timeParam.split(':').map(Number);
    
    if (timeParts.length !== 2 || isNaN(timeParts[0]) || isNaN(timeParts[1])) {
      return NextResponse.json({ error: "Invalid time format" }, { status: 400, headers });
    }
    
    // Create datetime object using local time components
    const year = date.getFullYear();
    const month = date.getMonth();
    const day = date.getDate();
    const [hours, minutes] = timeParts;
    
    // Create the date using local time components
    const dateTime = new Date(year, month, day, hours, minutes, 0, 0);
    
    // Don't allow booking in the past (with a 30-minute buffer)
    const now = new Date();
    const bufferMs = 30 * 60 * 1000; // 30 minutes in milliseconds
    
    if (dateTime.getTime() < now.getTime() + bufferMs) {
      return NextResponse.json({ 
        available: false,
        reason: "past_time",
        timestamp: Date.now()
      }, { headers });
    }
    
    // Optimize the availability check by using a more efficient query strategy
    try {
      // Get service duration first (this will likely be cached by DB)
      const service = await prisma.service.findUnique({
        where: { id: serviceId },
        select: { duration: true }
      });
      
      if (!service) {
        return NextResponse.json({ 
          available: false,
          reason: "service_not_found",
          timestamp: Date.now()
        }, { headers });
      }
      
      const duration = service.duration;
      
      // Calculate end time of the appointment
      const endDateTime = new Date(dateTime.getTime() + duration * 60 * 1000);
      
      // Obtain the salon ID from request or from existing service-employee relationship
      let finalSalonId = salonId;
      
      if (!finalSalonId) {
        // If no salonId specified, try to find the relationship between service and employee
        try {
          // @ts-ignore - модель ServiceEmployee есть в нашей схеме
          const serviceEmployee = await prisma.serviceEmployee.findFirst({
            where: {
              employeeId: employeeId,
              serviceId: serviceId,
            },
            select: { salonId: true }
          });
          
          if (serviceEmployee) {
            finalSalonId = serviceEmployee.salonId;
          }
        } catch (error) {
          console.error("Error finding service employee relationship:", error);
        }
      }

      // Check if employee exists and works at the specified salon
      const employeeExists = await prisma.employee.findUnique({
        where: { id: employeeId },
        include: {
          employeeSalons: finalSalonId ? {
            where: { salonId: finalSalonId }
          } : undefined
        }
      });
      
      if (!employeeExists) {
        return NextResponse.json({ 
          available: false,
          reason: "employee_not_found",
          timestamp: Date.now()
        }, { headers });
      }

      // Check if employee works at this salon if salonId is provided
      if (finalSalonId && employeeExists.employeeSalons.length === 0) {
        return NextResponse.json({ 
          available: false,
          reason: "employee_not_in_salon",
          timestamp: Date.now()
        }, { headers });
      }
      
      // Compute day range for database query
      const dayStart = startOfDay(date);
      const dayEnd = endOfDay(date);
      
      // Check for overlapping appointments in a single query
      const overlappingAppointments = await prisma.appointment.count({
        where: {
          employeeId,
          status: { notIn: ["CANCELLED"] },
          date: {
            gte: dayStart,
            lte: dayEnd
          },
          OR: [
            // Exact match
            { date: dateTime },
            // Appointment starts during this slot
            {
              date: {
                gte: dateTime,
                lt: endDateTime
              }
            },
            // Appointment ends during this slot
            {
              AND: [
                { date: { lt: dateTime } },
                {
                  // Add appointment duration to start time to get end time
                  date: {
                    gt: new Date(dateTime.getTime() - (duration * 60 * 1000))
                  }
                }
              ]
            }
          ]
        }
      });
      
      // Для дополнительной проверки получаем все записи на этот день и проверяем перекрытия вручную
      const appointments = await prisma.appointment.findMany({
        where: {
          employeeId,
          status: { notIn: ["CANCELLED"] }, // Только отмененные записи не блокируют слоты
          date: {
            gte: dayStart,
            lte: dayEnd
          }
        },
        select: {
          id: true,
          date: true,
          status: true,
          duration: true,
          service: { select: { duration: true } }
        }
      });
      
      // Проверяем вручную наличие перекрытий со всеми записями
      let hasOverlap = false;
      for (const appointment of appointments) {
        const apptStart = new Date(appointment.date);
        
        // Для правильного сравнения используем UTC даты  
        // JS Date объекты хранятся внутренне как UTC
        const isoDate = apptStart.toISOString(); // Формат 2025-05-12T09:00:00.000Z
        const apptUtcTime = isoDate.substr(11, 5); // Извлекаем "09:00" из ISO строки
        
        // Получаем время запроса в UTC
        const requestTimeUTC = dateTime.toISOString().substr(11, 5);
        
        // Вычисляем время окончания записи в UTC
        const apptDuration = appointment.duration || appointment.service.duration;
        const apptEndUTC = new Date(apptStart.getTime() + apptDuration * 60 * 1000);
        const endDateTimeUTC = new Date(dateTime.getTime() + duration * 60 * 1000);
        
        // Точное совпадение времени
        if (requestTimeUTC === apptUtcTime) {
          hasOverlap = true;
          break;
        }
        
        // Проверка полного перекрытия интервалов в UTC
        if (
          (dateTime >= apptStart && dateTime < apptEndUTC) ||       // Начало нового слота во время существующей записи
          (endDateTimeUTC > apptStart && endDateTimeUTC <= apptEndUTC) ||  // Конец нового слота во время существующей записи
          (dateTime <= apptStart && endDateTimeUTC >= apptEndUTC) ||    // Новый слот полностью перекрывает существующую запись
          (apptStart <= dateTime && apptEndUTC >= endDateTimeUTC)       // Существующая запись полностью перекрывает новый слот
        ) {
          hasOverlap = true;
          break;
        }
        
        // Дополнительная проверка для случаев, когда одна услуга заканчивается в то же время, когда начинается другая
        // Убеждаемся, что между услугами есть хотя бы минимальное время для подготовки (например, 5 минут)
        const minBufferTimeMs = 5 * 60 * 1000; // 5 минут в миллисекундах
        
        // Если новая запись начинается менее чем через 5 минут после окончания существующей
        if (dateTime.getTime() - apptEndUTC.getTime() > 0 && 
            dateTime.getTime() - apptEndUTC.getTime() < minBufferTimeMs) {
          hasOverlap = true;
          break;
        }
        
        // Если существующая запись начинается менее чем через 5 минут после окончания новой
        if (apptStart.getTime() - endDateTimeUTC.getTime() > 0 && 
            apptStart.getTime() - endDateTimeUTC.getTime() < minBufferTimeMs) {
          hasOverlap = true;
          break;
        }
      }
      
      // Если запись не перекрывает существующие записи, проверяем перекрытие с перерывами
      if (!overlappingAppointments && !hasOverlap) {
        // Получаем рабочее расписание из EmployeeSalon
        let workingSchedule: any = null;
        
        try {
          // Запрашиваем данные о расписании из связи EmployeeSalon
          const employeeSalon = finalSalonId 
            ? await prisma.employeeSalon.findUnique({
                where: {
                  employeeId_salonId: {
                    employeeId,
                    salonId: finalSalonId
                  }
                },
                select: { workingHours: true }
              })
            : null;
          
          if (employeeSalon?.workingHours) {
            workingSchedule = typeof employeeSalon.workingHours === 'string' 
              ? JSON.parse(employeeSalon.workingHours) 
              : employeeSalon.workingHours;
          }
        } catch (error) {
          console.error("Error fetching employee salon working hours:", error);
        }
        
        // If we found working hours for this employee
        if (workingSchedule) {
          // Get the day of week and formatted date
          const dayOfWeek = format(date, 'EEEE').toLowerCase();
          const formattedDate = format(date, 'yyyy-MM-dd');
          
          // Map English day names to schedule fields
          const dayMapping: Record<string, string> = {
            'monday': 'monday',
            'tuesday': 'tuesday',
            'wednesday': 'wednesday',
            'thursday': 'thursday',
            'friday': 'friday',
            'saturday': 'saturday',
            'sunday': 'sunday'
          };
          
          // Check first for exceptions (specific dates)
          let daySchedule = null;
          let isException = false;
          
          // Check for exceptions - specific dates override regular schedule
          if (workingSchedule.exceptions && Array.isArray(workingSchedule.exceptions)) {
            const exception = workingSchedule.exceptions.find((ex: unknown) => {
              // Type guard to check if ex is an object with a date property
              return typeof ex === 'object' && ex !== null && 'date' in ex && ex.date === formattedDate;
            });
            if (exception) {
              daySchedule = exception;
              isException = true;
            }
          }
          
          // If no exception found, check regular schedule
          if (!daySchedule && workingSchedule.regularHours && dayMapping[dayOfWeek]) {
            const regularDay = dayMapping[dayOfWeek];
            daySchedule = workingSchedule.regularHours[regularDay];
          }
          
          // Also check the numeric day of week (0-6, where 0 is Monday in this schema)
          if (!daySchedule) {
            const numericDayOfWeek = (date.getDay() + 6) % 7; // Convert Sunday(0) to 6, Monday(1) to 0, etc.
            if (workingSchedule.regularHours && workingSchedule.regularHours[numericDayOfWeek.toString()]) {
              daySchedule = workingSchedule.regularHours[numericDayOfWeek.toString()];
            }
          }
          
          // If we found a schedule for this day
          if (daySchedule) {
            // Check if the day is enabled for work
            if (!daySchedule.enabled) {
              return NextResponse.json({ 
                available: false,
                reason: "outside_working_hours",
                message: "Employee does not work on this day",
                timestamp: Date.now()
              }, { headers });
            }
            
            // Parse the requested time
            const [hours, minutes] = timeParam.split(':').map(Number);
            const requestedTimeMinutes = hours * 60 + minutes;
            
            // Parse working hours
            const [startHours, startMinutes] = daySchedule.start.split(':').map(Number);
            const [endHours, endMinutes] = daySchedule.end.split(':').map(Number);
            const workStartMinutes = startHours * 60 + startMinutes;
            const workEndMinutes = endHours * 60 + endMinutes;
            
            // Check if requested time is within working hours
            if (requestedTimeMinutes < workStartMinutes || requestedTimeMinutes + duration > workEndMinutes) {
              return NextResponse.json({ 
                available: false,
                reason: "outside_working_hours",
                message: `Time slot is outside employee's working hours (${daySchedule.start} - ${daySchedule.end})`,
                timestamp: Date.now()
              }, { headers });
            }
            
            // Check for breaks
            if (daySchedule.hasBreaks && daySchedule.breaks && Array.isArray(daySchedule.breaks)) {
              // Check if the requested time or the duration of the service overlaps with any break
              for (const breakPeriod of daySchedule.breaks) {
                const [breakStartHour, breakStartMin] = breakPeriod.start.split(':').map(Number);
                const [breakEndHour, breakEndMin] = breakPeriod.end.split(':').map(Number);
                
                const breakStartMins = breakStartHour * 60 + breakStartMin;
                const breakEndMins = breakEndHour * 60 + breakEndMin;
                
                // Check if service time overlaps with break
                if (
                  // Service starts during a break
                  (requestedTimeMinutes >= breakStartMins && requestedTimeMinutes < breakEndMins) ||
                  // Service ends during a break
                  (requestedTimeMinutes + duration > breakStartMins && requestedTimeMinutes + duration <= breakEndMins) ||
                  // Service completely spans a break
                  (requestedTimeMinutes <= breakStartMins && requestedTimeMinutes + duration >= breakEndMins)
                ) {
                  return NextResponse.json({ 
                    available: false,
                    reason: "during_break",
                    message: "Time slot overlaps with employee's break time",
                    timestamp: Date.now()
                  }, { headers });
                }
              }
            }
          } else {
            // No schedule found for this day
            return NextResponse.json({ 
              available: false,
              reason: "outside_working_hours",
              message: "No working schedule found for this day",
              timestamp: Date.now()
            }, { headers });
          }
        }
      }
      
      // Если обнаружено перекрытие, слот недоступен
      if (overlappingAppointments > 0 || hasOverlap) {
        return NextResponse.json({ 
          available: false,
          reason: "overlap_existing_appointment",
          timestamp: Date.now()
        }, { headers });
      }
      
      // If we've passed all checks, the slot is available
      return NextResponse.json({ 
        available: true,
        dateTime: dateTime.toISOString(),
        formattedTime: timeParam,
        timestamp: Date.now()
      }, { headers });
    } catch (ex) {
      // Handle and log any runtime errors
      console.error("Error checking employee availability:", ex);
      
      return NextResponse.json({ 
        available: false,
        reason: "error",
        message: ex instanceof Error ? ex.message : "Unknown error occurred",
        timestamp: Date.now()
      }, { headers });
    }
  } catch (error) {
    return NextResponse.json(
      { 
        error: "Failed to check slot availability",
        timestamp: Date.now()
      },
      { status: 500 }
    );
  }
} 