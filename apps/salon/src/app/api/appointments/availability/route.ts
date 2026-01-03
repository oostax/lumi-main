import { createApiRoute, ApiHandler } from "@/lib/api-route";
import { NextResponse } from "next/server";
import { startOfDay, endOfDay, format } from "date-fns";
import { prisma } from "@/lib/prisma";
import { auth } from "@/lib/auth";

// Define interface for working hours
interface WorkingHoursSchedule {
  enabled: boolean;
  start: string;
  end: string;
  breakStart?: string;
  breakEnd?: string;
  breaks?: Array<{
    start: string;
    end: string;
  }>;
}

export async function GET(request: Request) {
  try {
    const session = await auth();

    if (!session?.user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    // Get search params early to use in Telegram detection
    const { searchParams } = new URL(request.url);

    // Check if this is a Telegram WebApp request
    const userAgent = request.headers.get('user-agent') || '';
    const isTelegramWebApp = userAgent.includes('Telegram') || 
                            request.headers.get('sec-ch-ua')?.includes('Telegram') ||
                            request.headers.get('X-Telegram-App') === 'true' ||
                            searchParams.get("telegram") === 'true';
    
    const cacheControl = isTelegramWebApp 
      ? 'no-store, no-cache, must-revalidate, proxy-revalidate, max-age=0' 
      : 'no-cache';

    // Prepare response headers with stronger no-cache directives for Telegram
    const headers = new Headers();
    headers.set('Cache-Control', cacheControl);
    headers.set('Pragma', 'no-cache');
    headers.set('Expires', '0');
    headers.set('Surrogate-Control', 'no-store');
    headers.set('Vary', '*');
    
    if (isTelegramWebApp) {
      headers.set('X-Is-Telegram', 'true');
      // Add random values to prevent caching
      headers.set('X-Timestamp', Date.now().toString());
      headers.set('X-Random', Math.random().toString());
    }

    // Add timestamp to prevent caching (especially in Telegram WebApp)
    const timestamp = Date.now();

    const dateParam = searchParams.get("date");
    const employeeId = searchParams.get("employeeId");
    const serviceId = searchParams.get("serviceId");
    const durationParam = searchParams.get("duration");
    const salonId = searchParams.get("salonId");
    const isTelegramRequest = searchParams.get("telegram") === 'true';

    if (!dateParam) {
      return NextResponse.json({ 
        error: "Date parameter is required", 
        timestamp, 
        missingParam: "date",
        telegram: isTelegramRequest
      }, { status: 400, headers });
    }

    if (!employeeId) {
      return NextResponse.json({ 
        error: "Employee ID is required", 
        timestamp, 
        missingParam: "employeeId",
        telegram: isTelegramRequest
      }, { status: 400, headers });
    }

    if (!serviceId) {
      return NextResponse.json({ 
        error: "Service ID is required", 
        timestamp, 
        missingParam: "serviceId",
        telegram: isTelegramRequest,
        availableSlots: [] // Return empty slots for Telegram to avoid crashing
      }, { status: 400, headers });
    }

    // Получаем дату и устанавливаем начало и конец дня
    const date = new Date(dateParam);
    const start = startOfDay(date);
    const end = endOfDay(date);

    // Сначала проверяем, работает ли сотрудник в указанном салоне
    const employeeSalon = salonId ? await prisma.employeeSalon.findUnique({
      where: {
        employeeId_salonId: {
          employeeId,
          salonId
        }
      },
      select: {
        workingHours: true,
        employee: {
          select: {
            id: true,
            name: true
          }
        }
      }
    }) : null;
    
    // Если указан салон, но сотрудник в нем не работает
    if (salonId && !employeeSalon) {
      return NextResponse.json({ 
        date: dateParam,
        employeeId,
        availableSlots: [],
        message: "Employee does not work at this salon",
        error: "employee_not_in_salon"
      }, { headers });
    }
    
    // Get employee's general info if needed
    const employee = await prisma.employee.findUnique({
      where: { id: employeeId },
      select: { id: true, name: true }
    });

    if (!employee) {
      return NextResponse.json({ error: "Employee not found" }, { status: 404, headers });
    }

    // Получаем доступные слоты прямо из базы данных, не делая лишних fetch запросов
    try {
      const dayOfWeek = format(date, 'EEEE').toLowerCase();
      const formattedDate = format(date, 'yyyy-MM-dd');
      
      // Add extra logging for Sunday schedules
      const isSunday = date.getDay() === 0;
      
      // Initialize with default working hours
      let workingHours: WorkingHoursSchedule = {
        enabled: true,
        start: "09:00",
        end: "20:00",
      };
      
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
      
      // Parse employee's working hours
      let scheduleFound = false;
      
      // Получаем рабочее расписание из EmployeeSalon или используем общее расписание сотрудника
      const scheduleSource = employeeSalon?.workingHours || null;
      
      if (scheduleSource) {
        try {
          const workingSchedule = typeof scheduleSource === 'string' 
            ? JSON.parse(scheduleSource) 
            : scheduleSource;
          
          // Check if there's a specific exception for this date
          if (workingSchedule.workingDays && workingSchedule.workingDays[formattedDate]) {
            workingHours = workingSchedule.workingDays[formattedDate] as WorkingHoursSchedule;
            scheduleFound = true;
          } 
          // Otherwise use regular schedule for this day of week
          else if (workingSchedule.regularHours && dayMapping[dayOfWeek]) {
            const regularDayKey = dayMapping[dayOfWeek];
            
            if (workingSchedule.regularHours[regularDayKey]) {
              const daySchedule = workingSchedule.regularHours[regularDayKey];
              if (daySchedule) {
                workingHours = daySchedule as WorkingHoursSchedule;
                scheduleFound = true;
              }
            }

            // Also check the numeric day of week (0-6, where 0 is Monday in this schema)
            const numericDayOfWeek = (date.getDay() + 6) % 7; // Convert Sunday(0) to 6, Monday(1) to 0, etc.
            if (workingSchedule.regularHours[numericDayOfWeek.toString()]) {
              const daySchedule = workingSchedule.regularHours[numericDayOfWeek.toString()];
              if (daySchedule) {
                workingHours = daySchedule as WorkingHoursSchedule;
                scheduleFound = true;
              }
            }
          }
          
          // Explicitly check for direct Sunday key - some systems might use capitalized names
          if (!scheduleFound && isSunday) {
            const possibleKeys = ['Sunday', 'SUNDAY'];
            for (const key of possibleKeys) {
              if (workingSchedule.regularHours && workingSchedule.regularHours[key]) {
                workingHours = workingSchedule.regularHours[key] as WorkingHoursSchedule;
                scheduleFound = true;
                break;
              }
            }
          }
        } catch (e) {
          // Error parsing working hours
        }
      }
      
      // If Sunday but no schedule found, use default schedule with Sunday hours
      if (isSunday && !scheduleFound) {
        // Ensure Sunday is enabled by default - the employee might be missing Sunday configuration
        workingHours = {
          enabled: true,
          start: "09:00",
          end: "20:00",
        };
      }
      
      // Get the service duration
      let duration = 60; // Default to 60 minutes
      
      // If duration is explicitly specified, use it first
      if (durationParam && !isNaN(parseInt(durationParam))) {
        duration = parseInt(durationParam);
      } 
      // Otherwise look up service duration from database
      else if (serviceId) {
        const service = await prisma.service.findUnique({
          where: { id: serviceId },
        });
        
        if (service) {
          duration = service.duration;
        }
      }
      
      // Найти все АКТИВНЫЕ записи сотрудника на указанную дату
      // Важно: исключаем CANCELLED записи, так как на их место можно назначить новые
      let appointments = await prisma.appointment.findMany({
        where: {
          employeeId,
          date: {
            gte: start,
            lte: end,
          },
          status: {
            notIn: ["CANCELLED"] // Отмененные записи не блокируют слоты
          }
        },
        include: {
          service: true,
        },
        orderBy: {
          date: "asc",
        },
      });

      // Создаем Set для хранения всех занятых времен в формате "HH:MM"
      // Важно: используем UTC-часы и минуты, так как в базе время хранится в UTC
      const bookedTimes = new Set(appointments.map(
        appointment => {
          const date = new Date(appointment.date);
          return `${date.getUTCHours().toString().padStart(2, '0')}:${date.getUTCMinutes().toString().padStart(2, '0')}`;
        }
      ));
      
      // Get completed appointments separately to double-check
      let completedAppointments = await prisma.appointment.findMany({
        where: {
          employeeId,
          date: {
            gte: start,
            lte: end,
          },
          status: "COMPLETED"
        },
        select: {
          id: true,
          date: true,
          service: {
            select: {
              duration: true,
              name: true
            }
          }
        },
        orderBy: {
          date: "asc",
        },
      });
      
      // Special handling for Telegram to ensure data consistency
      if (isTelegramWebApp) {
        // CRITICAL FIX: Force a complete refresh of the appointments data for Telegram
        // This ensures the mini app gets the EXACT same data as the local version
        
        // First, explicitly clear any lingering connections/caches
        await prisma.$disconnect();
        await prisma.$connect();
        
        // Then completely re-run the appointment query with all necessary filters
        const forcedRefreshAppointments = await prisma.appointment.findMany({
          where: {
            employeeId,
            date: {
              gte: start,
              lte: end,
            },
            status: {
              notIn: ["CANCELLED"]
            }
          },
          include: {
            service: true,
          },
          orderBy: {
            date: "asc",
          },
        });
        
        // Replace the appointments array with the freshly fetched data
        appointments = forcedRefreshAppointments;
        
        // Get completed appointments in a single query
        const telegramCompletedAppointments = await prisma.appointment.findMany({
          where: {
            employeeId,
            date: {
              gte: start,
              lte: end,
            },
            status: "COMPLETED"
          },
          include: {
            service: true,
          }
        });
        
        // Update completedAppointments
        completedAppointments = telegramCompletedAppointments;
      }

      // Create map for completed appointment time ranges with start and end times
      const completedAppointmentRanges = completedAppointments.map(appointment => {
        const startTime = new Date(appointment.date);
        const endTime = new Date(startTime.getTime() + appointment.service.duration * 60000);
        return {
          start: startTime,
          end: endTime,
          startFormatted: format(startTime, 'HH:mm'),
          endFormatted: format(endTime, 'HH:mm')
        };
      });

      // Create a set of all 30-min slots from completed appointments that should be blocked
      const completedAppointmentTimes = new Set();
      completedAppointments.forEach(appointment => {
        const startTime = new Date(appointment.date);
        const endTime = new Date(startTime.getTime() + appointment.service.duration * 60000);
        
        // Block all 30-minute slots within the appointment duration
        for (
          let currentTime = new Date(startTime);
          currentTime < endTime;
          currentTime = new Date(currentTime.getTime() + 30 * 60000)
        ) {
          // Add both local and UTC time formats
          completedAppointmentTimes.add(format(currentTime, 'HH:mm'));
          const utcHours = currentTime.getUTCHours().toString().padStart(2, '0');
          const utcMinutes = currentTime.getUTCMinutes().toString().padStart(2, '0');
          completedAppointmentTimes.add(`${utcHours}:${utcMinutes}`);
        }
      });
      
      // Double-check: Also create an array of all blocked times for direct comparison
      const directCompletedTimes = Array.from(completedAppointmentTimes);
      
      // Generate blocked times for all appointments, not just completed ones
      const appointmentBlockedTimes = new Set();
      appointments.forEach(appointment => {
        const startTime = new Date(appointment.date);
        const endTime = new Date(startTime.getTime() + appointment.service.duration * 60000);
        
        // Block all 30-minute slots within the appointment duration
        for (
          let currentTime = new Date(startTime);
          currentTime < endTime;
          currentTime = new Date(currentTime.getTime() + 30 * 60000)
        ) {
          // Add both local and UTC time formats
          appointmentBlockedTimes.add(format(currentTime, 'HH:mm'));
          const utcHours = currentTime.getUTCHours().toString().padStart(2, '0');
          const utcMinutes = currentTime.getUTCMinutes().toString().padStart(2, '0');
          appointmentBlockedTimes.add(`${utcHours}:${utcMinutes}`);
        }
      });
      
      // Создаем объединенный Set всех занятых времен (и завершенные, и активные)
      const allBookedTimes = new Set([
        ...Array.from(bookedTimes),
        ...Array.from(completedAppointmentTimes),
        ...Array.from(appointmentBlockedTimes)
      ]);
      
      // Преобразуем записи в занятые временные слоты
      const bookedSlots = appointments.map((appointment) => ({
        id: appointment.id,
        start: appointment.date,
        end: new Date(new Date(appointment.date).getTime() + appointment.service.duration * 60000),
        serviceId: appointment.serviceId,
      }));

      // Generate time slots directly based on employee's working hours
      // This allows for any schedule, including 24/7 operation
      // The system dynamically creates slots based on start and end times in working schedule
      let allTimeSlots = [];
      
      // Parse start and end times from employee's working schedule
      const startTimeParts = workingHours.start.split(':');
      const endTimeParts = workingHours.end.split(':');
      
      // If employee doesn't work on this day, return empty slots
      if (!workingHours.enabled) {
        return NextResponse.json({ 
          date: dateParam,
          employeeId,
          workingHours,
          bookedSlots,
          availableSlots: [],
          schedule: {
            isException: scheduleFound
          },
          message: "Employee is not available on this day"
        });
      }
      
      // Check if this is an exception day for this employee
      // Extra handling for exceptions from updated schema format
      let isExceptionDay = false;
      if (scheduleSource) {
        const parsedSchedule = typeof scheduleSource === 'string'
          ? JSON.parse(scheduleSource)
          : scheduleSource;

        // Modern format with exceptions array
        if (parsedSchedule.exceptions && Array.isArray(parsedSchedule.exceptions)) {
          const exception = parsedSchedule.exceptions.find((ex: any) => ex.date === formattedDate);
          if (exception && exception.enabled === false) {
            // If this is an exception marked as day off, return empty slots
            return NextResponse.json({ 
              date: dateParam,
              employeeId,
              workingHours: { ...workingHours, enabled: false },
              bookedSlots,
              availableSlots: [],
              schedule: {
                isException: true
              },
              message: "Employee has a day off exception for this date"
            });
          }
          isExceptionDay = !!exception;
        }
      }
      
      const startTime = new Date(date);
      startTime.setHours(
        parseInt(startTimeParts[0], 10), 
        parseInt(startTimeParts[1], 10), 
        0, 0
      );
      
      const endTime = new Date(date);
      endTime.setHours(
        parseInt(endTimeParts[0], 10), 
        parseInt(endTimeParts[1], 10), 
        0, 0
      );
      
      // Parse break times if available
      const breaks: Array<{start: Date, end: Date}> = [];
      
      // Handle single break case (backwards compatibility)
      if (workingHours.breakStart && workingHours.breakEnd) {
        const breakStartParts = workingHours.breakStart.split(':');
        const breakEndParts = workingHours.breakEnd.split(':');
        
        const breakStart = new Date(date);
        breakStart.setHours(
          parseInt(breakStartParts[0], 10), 
          parseInt(breakStartParts[1], 10), 
          0, 0
        );
        
        const breakEnd = new Date(date);
        breakEnd.setHours(
          parseInt(breakEndParts[0], 10), 
          parseInt(breakEndParts[1], 10), 
          0, 0
        );
        
        breaks.push({ start: breakStart, end: breakEnd });
      }
      
      // Handle multiple breaks if defined
      if (workingHours.breaks && Array.isArray(workingHours.breaks)) {
        workingHours.breaks.forEach((breakPeriod: { start: string; end: string }) => {
          if (breakPeriod.start && breakPeriod.end) {
            const breakStartParts = breakPeriod.start.split(':');
            const breakEndParts = breakPeriod.end.split(':');
            
            const breakStart = new Date(date);
            breakStart.setHours(
              parseInt(breakStartParts[0], 10), 
              parseInt(breakStartParts[1], 10), 
              0, 0
            );
            
            const breakEnd = new Date(date);
            breakEnd.setHours(
              parseInt(breakEndParts[0], 10), 
              parseInt(breakEndParts[1], 10), 
              0, 0
            );
            
            breaks.push({ start: breakStart, end: breakEnd });
          }
        });
      }
      
      // Generate slots at 30-minute intervals
      for (
        let slotTime = new Date(startTime);
        slotTime < endTime;
        slotTime = new Date(slotTime.getTime() + 30 * 60000) // Adding 30 minutes
      ) {
        // Skip slots during unknown break time
        let duringBreak = false;
        for (const breakPeriod of breaks) {
          if (slotTime >= breakPeriod.start && slotTime < breakPeriod.end) {
            duringBreak = true;
            break;
          }
        }
        
        if (duringBreak) {
          continue;
        }
        
        // Format the time as HH:MM
        const timeString = format(slotTime, "HH:mm");
        
        // EARLY CHECK: немедленно пропускаем время, если оно есть в списке занятых
        if (allBookedTimes.has(timeString)) {
          continue;
        }
        
        // For additional safety, check if this time matches unknown UTC time in booked appointments
        // This is crucial because the time in database is stored in UTC
        const slotUTCString = `${slotTime.getUTCHours().toString().padStart(2, '0')}:${slotTime.getUTCMinutes().toString().padStart(2, '0')}`;
        if (allBookedTimes.has(slotUTCString)) {
          continue;
        }
        
        // Service must end before closing time
        const serviceEndTime = new Date(slotTime.getTime() + duration * 60000);
        
        // Skip if service would end after working hours
        if (serviceEndTime > endTime) {
          continue;
        }
        
        // Check if any 30-min slot within the duration of this service is already booked
        let overlapWithExisting = false;
        for (
          let checkTime = new Date(slotTime.getTime() + 30 * 60000); // Start from next 30-min slot
          checkTime < serviceEndTime;
          checkTime = new Date(checkTime.getTime() + 30 * 60000)
        ) {
          const checkTimeString = format(checkTime, "HH:mm");
          const checkTimeUTCString = `${checkTime.getUTCHours().toString().padStart(2, '0')}:${checkTime.getUTCMinutes().toString().padStart(2, '0')}`;
          
          if (allBookedTimes.has(checkTimeString) || allBookedTimes.has(checkTimeUTCString)) {
            overlapWithExisting = true;
            break;
          }
        }
        
        if (overlapWithExisting) {
          continue;
        }
        
        // Skip if service would overlap with unknown break time
        let overlapsBreak = false;
        for (const breakPeriod of breaks) {
          // Полная проверка перекрытия со всеми вариантами:
          // 1. Если начало слота попадает в перерыв
          // 2. Если конец услуги попадает в перерыв
          // 3. Если слот полностью перекрывает перерыв
          // 4. Если перерыв полностью перекрывает слот
          if (
            (slotTime >= breakPeriod.start && slotTime < breakPeriod.end) || // Начало слота в перерыве
            (serviceEndTime > breakPeriod.start && serviceEndTime <= breakPeriod.end) || // Конец услуги в перерыве
            (slotTime < breakPeriod.start && serviceEndTime > breakPeriod.end) || // Слот полностью перекрывает перерыв
            (breakPeriod.start <= slotTime && breakPeriod.end >= serviceEndTime) // Перерыв полностью перекрывает слот
          ) {
            overlapsBreak = true;
            break;
          }
          
          // Дополнительная проверка: соблюдение минимального буфера перед и после перерыва
          // Это обеспечит, что перерыв будет точно той продолжительности, которая указана
          const bufferBeforeBreak = 0; // Можно увеличить, если нужен дополнительный буфер
          const bufferAfterBreak = 0; // Можно увеличить, если нужен дополнительный буфер
          
          if (
            // Услуга заканчивается слишком близко к началу перерыва
            (serviceEndTime > new Date(breakPeriod.start.getTime() - bufferBeforeBreak * 60000) && 
             serviceEndTime <= breakPeriod.start) ||
            // Услуга начинается слишком рано после окончания перерыва
            (slotTime >= breakPeriod.end && 
             slotTime < new Date(breakPeriod.end.getTime() + bufferAfterBreak * 60000))
          ) {
            overlapsBreak = true;
            break;
          }
        }
        
        if (overlapsBreak) {
          continue;
        }
        
        // Check if the time slot overlaps with unknown existing appointment
        let isAvailable = true;

        // First explicitly check if this is a completed appointment time or critical time
        if (completedAppointmentTimes.has(timeString)) {
          isAvailable = false;
          continue; // Skip this slot entirely
        }
        
        // Check regular appointments
        for (const appointment of appointments) {
          const apptStart = new Date(appointment.date);
          
          // Получаем часы и минуты из локальной даты
          const apptHours = apptStart.getHours();
          const apptMinutes = apptStart.getMinutes();
          
          // Формируем время в формате HH:MM для сравнения
          const apptTimeString = `${apptHours.toString().padStart(2, '0')}:${apptMinutes.toString().padStart(2, '0')}`;
          
          // Время начала и конца
          const apptDuration = appointment.service.duration;
          const apptEnd = new Date(apptStart.getTime() + apptDuration * 60000);
          
          // Создаем дату для текущего слота с тем же днем, что и выбранная дата
          const [slotHours, slotMinutes] = timeString.split(':').map(Number);
          
          const slotDate = new Date(date);
          slotDate.setHours(slotHours, slotMinutes, 0, 0);
          
          const slotEnd = new Date(slotDate.getTime() + duration * 60000);
          
          // Проверка на точное совпадение по времени
          if (apptTimeString === timeString) {
            isAvailable = false;
            break;
          }
          
          // Дополнительно проверяем UTC-время слота с UTC-временем записи
          const apptUTCTime = `${apptStart.getUTCHours().toString().padStart(2, '0')}:${apptStart.getUTCMinutes().toString().padStart(2, '0')}`;
          const slotUTCTime = `${slotDate.getUTCHours().toString().padStart(2, '0')}:${slotDate.getUTCMinutes().toString().padStart(2, '0')}`;
          
          if (apptUTCTime === slotUTCTime) {
            isAvailable = false;
            break;
          }
          
          // Проверка на перекрытие интервалов
          if (
            (slotDate >= apptStart && slotDate < apptEnd) ||  // Начало слота в интервале записи
            (slotEnd > apptStart && slotEnd <= apptEnd) ||    // Конец слота в интервале записи
            (slotDate <= apptStart && slotEnd >= apptEnd) ||  // Слот полностью перекрывает запись
            (apptStart <= slotDate && apptEnd >= slotEnd)     // Запись полностью перекрывает слот
          ) {
            isAvailable = false;
            break;
          }
        }
        
        // For additional safety, double check against all appointments in a different format
        // Explicitly track all appointments by time as strings for easier matching
        const apptTimes = new Set(appointments.map(apt => format(new Date(apt.date), "HH:mm")));
        // Also check UTC times
        const apptUTCTimes = new Set(appointments.map(apt => {
          const date = new Date(apt.date);
          return `${date.getUTCHours().toString().padStart(2, '0')}:${date.getUTCMinutes().toString().padStart(2, '0')}`;
        }));
        
        if (apptTimes.has(timeString) || apptUTCTimes.has(slotUTCString)) {
          isAvailable = false;
        }
        
        // Don't allow booking in the past
        const now = new Date();
        if (slotTime < now) {
          isAvailable = false;
        }
        
        // Add an additional buffer time for slots too close to the current time (30 min buffer)
        const bufferMs = 30 * 60 * 1000; // 30 minutes in milliseconds
        if (slotTime.getTime() < now.getTime() + bufferMs) {
          isAvailable = false;
        }
        
        // Explicitly check against completed appointment times
        if (completedAppointmentTimes.has(timeString)) {
          isAvailable = false;
        }
        
        // Check for overlaps with completed appointments based on duration
        const slotEnd = new Date(slotTime.getTime() + duration * 60000);
        for (const completedRange of completedAppointmentRanges) {
          // Check if this slot would overlap with a completed appointment
          if (
            (slotTime >= completedRange.start && slotTime < completedRange.end) ||  // New slot starts during completed appointment
            (slotEnd > completedRange.start && slotEnd <= completedRange.end) ||     // New slot ends during completed appointment
            (slotTime <= completedRange.start && slotEnd >= completedRange.end)      // New slot completely covers completed appointment
          ) {
            isAvailable = false;
            break;
          }
        }
        
        // If we found working hours for this day and employee
        // Check for salon-specific schedule if salonId is provided
        if (salonId) {
          try {
            // Additional check for employee availability in this specific salon
            const employeeSalon = await prisma.employeeSalon.findUnique({
              where: {
                employeeId_salonId: {
                  employeeId,
                  salonId
                }
              }
            });
            
            // If employee doesn't work at this salon, return empty slots
            if (!employeeSalon) {
              return NextResponse.json({ 
                date: dateParam,
                employeeId,
                availableSlots: [],
                message: "Employee does not work at this salon",
                error: "employee_not_in_salon"
              }, { headers });
            }
          } catch (error) {
            console.error("Error checking employee-salon relationship:", error);
          }
        }
        
        // Only add truly available slots
        if (isAvailable) {
          allTimeSlots.push({
            time: timeString,
            available: true,
          });
        }
      }

      // Pre-filter all completed appointment times for ALL requests, not just Telegram
      // This will ensure consistency between local and Telegram environments
      const preFilteredTimeSlots = allTimeSlots.filter(slot => {
        // Преобразуем время слота в UTC-формат для сравнения с занятыми слотами
        const [slotHours, slotMinutes] = slot.time.split(':').map(Number);
        
        // Создаем дату с часами и минутами слота, чтобы получить UTC-время
        const slotDate = new Date(date);
        slotDate.setHours(slotHours, slotMinutes, 0, 0);
        
        // Получаем UTC-время в формате HH:MM
        const slotUTCString = `${slotDate.getUTCHours().toString().padStart(2, '0')}:${slotDate.getUTCMinutes().toString().padStart(2, '0')}`;
        
        // Проверяем как локальное, так и UTC-время
        return !allBookedTimes.has(slot.time) && 
               !allBookedTimes.has(slotUTCString) &&
               !directCompletedTimes.includes(slot.time) &&
               !directCompletedTimes.includes(slotUTCString);
      });
      
      // Replace allTimeSlots with the filtered version
      allTimeSlots = preFilteredTimeSlots;

      // Return response with proper cache headers
      return NextResponse.json({
        date: dateParam,
        employeeId,
        bookedSlots,
        availableSlots: allTimeSlots,
        rawAppointments: appointments.map(apt => ({
          id: apt.id,
          date: apt.date,
          status: apt.status,
          time: format(new Date(apt.date), "HH:mm")
        })),
        completedAppointmentTimes: Array.from(completedAppointmentTimes)
      }, { headers });
    } catch (error: unknown) {
      const errorHeaders = new Headers();
      errorHeaders.set('Cache-Control', 'no-store, no-cache');
      errorHeaders.set('Pragma', 'no-cache');
      
      return NextResponse.json(
        { error: `Failed to generate appointment availability: ${error instanceof Error ? error.message : 'Unknown error'}`, timestamp: Date.now() },
        { status: 500, headers: errorHeaders }
      );
    }
  } catch (error: unknown) {
    const errorHeaders = new Headers();
    errorHeaders.set('Cache-Control', 'no-store, no-cache');
    errorHeaders.set('Pragma', 'no-cache');
    
    return NextResponse.json(
      { error: `Appointment availability error: ${error instanceof Error ? error.message : 'Unknown error'}`, timestamp: Date.now() },
      { status: 500, headers: errorHeaders }
    );
  }
}