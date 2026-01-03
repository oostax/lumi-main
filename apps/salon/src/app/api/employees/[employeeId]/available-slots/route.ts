// @ts-nocheck - отключаем проверку типов для этого файла
import { createApiRoute, ApiHandler } from "@/lib/api-route";
import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { auth } from "@/lib/auth";
import { startOfDay, endOfDay, addMinutes, format, parseISO, isAfter, isBefore } from "date-fns";

// GET /api/employees/[employeeId]/available-slots
export async function GET(
  request: Request,
  { params }: { params: { employeeId: string } }
) {
  try {
    // Get the session
    const session = await auth();

    // Check if the user is authenticated
    if (!session?.user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const parameters = params;
    const employeeId = parameters.employeeId;
    const { searchParams } = new URL(request.url);
    const dateParam = searchParams.get("date");
    const serviceId = searchParams.get("serviceId");
    const appointmentId = searchParams.get("appointmentId");
    const durationParam = searchParams.get("duration");
    
    if (!employeeId) {
      return NextResponse.json({ error: "Employee ID is required" }, { status: 400 });
    }
    
    if (!dateParam) {
      return NextResponse.json({ error: "Date is required" }, { status: 400 });
    }
    
    const date = new Date(dateParam);
    const formattedDate = format(date, 'yyyy-MM-dd');
    const dayOfWeek = format(date, 'EEEE').toLowerCase();
    
    // Check for Sunday
    const isSunday = date.getDay() === 0;
    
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
    
    // Define a custom interface to extend the Employee type with workingHours
    interface EmployeeWithSchedule {
      id: string;
      name: string;
      position: string;
      workingHours?: string | any;
      [key: string]: any;
    }
    
    // Check if employee exists
    const employee = await prisma.employee.findUnique({
      where: { id: employeeId },
    }) as EmployeeWithSchedule;

    if (!employee) {
      return NextResponse.json({ error: "Employee not found" }, { status: 404 });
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
    } else if (appointmentId) {
      const appointment = await prisma.appointment.findUnique({
        where: { id: appointmentId },
        include: { service: true }
      });
      
      if (appointment?.service) {
        duration = appointment.service.duration;
      }
    }

    // Получаем текущую запись, если это перенос
    let currentAppointment = null;
    let currentAppointmentTime = null;
    
    if (appointmentId) {
      currentAppointment = await prisma.appointment.findUnique({
        where: { id: appointmentId },
        include: { service: true }
      });
      
      if (currentAppointment) {
        // Сохраняем время текущей записи в формате HH:MM используя UTC
        const currentDate = new Date(currentAppointment.date);
        currentAppointmentTime = `${currentDate.getUTCHours().toString().padStart(2, '0')}:${currentDate.getUTCMinutes().toString().padStart(2, '0')}`;
        console.log("Текущее время записи (UTC):", currentAppointmentTime);
      }
    }

    // Get employee's existing appointments for the day
    const existingAppointments = await prisma.appointment.findMany({
      where: {
        employeeId,
        date: {
          gte: startOfDay(date),
          lte: endOfDay(date),
        },
        status: {
          notIn: ["CANCELLED", "COMPLETED"]
        },
        ...(appointmentId ? { id: { not: appointmentId } } : {}), // Exclude current appointment when rescheduling
      },
      orderBy: {
        date: "asc",
      },
    });
    
    // Get completed appointments separately to double-check
    const completedAppointments = await prisma.appointment.findMany({
      where: {
        employeeId,
        date: {
          gte: startOfDay(date),
          lte: endOfDay(date),
        },
        status: "COMPLETED"
      },
      select: {
        id: true,
        date: true,
        duration: true
      },
      orderBy: {
        date: "asc",
      },
    });
    
    // Create map for completed appointment time ranges with start and end times
    const completedAppointmentRanges = completedAppointments.map(appointment => {
      const startTime = new Date(appointment.date);
      const endTime = new Date(startTime.getTime() + appointment.duration * 60000);
      return {
        start: startTime,
        end: endTime,
        startFormatted: format(startTime, 'HH:mm'),
        endFormatted: format(endTime, 'HH:mm')
      };
    });

    // Create a map of all times from completed appointments (just the start times)
    const completedAppointmentTimes = new Set(completedAppointments.map(
      appointment => format(new Date(appointment.date), 'HH:mm')
    ));

    // Define a comprehensive interface for working hours structure
    interface BreakPeriod {
      start: string;
      end: string;
    }

    interface WorkingHoursSchedule {
      enabled: boolean;
      start: string;
      end: string;
      breakStart?: string;
      breakEnd?: string;
      breaks?: BreakPeriod[];
    }

    // Default working hours
    let workingHours: WorkingHoursSchedule = {
      enabled: true,
      start: "09:00",
      end: "18:00",
      breakStart: "13:00",
      breakEnd: "14:00",
    };
    
    // Parse employee's working hours
    let scheduleFound = false;
    if (employee.workingHours) {
      try {
        const workingSchedule = typeof employee.workingHours === 'string' 
          ? JSON.parse(employee.workingHours) 
          : employee.workingHours;
        
        // Check if there's a specific exception for this date
        if (workingSchedule.workingDays && workingSchedule.workingDays[formattedDate]) {
          workingHours = workingSchedule.workingDays[formattedDate];
          scheduleFound = true;
        } 
        // Otherwise use regular schedule for this day of week
        else if (workingSchedule.regularHours && dayMapping[dayOfWeek]) {
          const regularDayKey = dayMapping[dayOfWeek];
          
          if (workingSchedule.regularHours[regularDayKey]) {
            const daySchedule = workingSchedule.regularHours[regularDayKey];
            if (daySchedule) {
              workingHours = daySchedule;
              scheduleFound = true;
            }
          }
        }
        
        // Explicitly check for direct Sunday key - some systems might use capitalized names
        if (!scheduleFound && isSunday) {
          const possibleKeys = ['Sunday', 'SUNDAY'];
          for (const key of possibleKeys) {
            if (workingSchedule.regularHours && workingSchedule.regularHours[key]) {
              workingHours = workingSchedule.regularHours[key];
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
        end: "18:00",
        breakStart: "13:00",
        breakEnd: "14:00",
      };
    }
    
    // If the employee doesn't work on this day, return empty slots
    if (!workingHours.enabled) {
      return NextResponse.json({ 
        availableSlots: [],
        message: "Employee is not available on this day" 
      });
    }

    // Generate time slots dynamically based on employee's schedule
    // This supports any working hours configuration, even 24/7 operations
    const allTimeSlots = [];
    
    // Parse start and end times from the employee's schedule
    const startTimeParts = workingHours.start.split(':');
    const endTimeParts = workingHours.end.split(':');
    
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
      workingHours.breaks.forEach(breakPeriod => {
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
      slotTime = addMinutes(slotTime, 30)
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
      
      // Service must end before closing time
      const serviceEndTime = addMinutes(slotTime, duration);
      
      // Skip if service would end after working hours
      if (serviceEndTime > endTime) {
        continue;
      }
      
      // Skip if service would overlap with any break time
      let overlapsBreak = false;
      for (const breakPeriod of breaks) {
        if (
          (slotTime < breakPeriod.start && serviceEndTime > breakPeriod.start) || 
          (slotTime >= breakPeriod.start && slotTime < breakPeriod.end)
        ) {
          overlapsBreak = true;
          break;
        }
      }
      
      if (overlapsBreak) {
        continue;
      }
      
      // Format the time as HH:MM
      const timeString = format(slotTime, "HH:mm");
      
      // Если это перенос записи и слот совпадает с текущим временем записи,
      // он НЕ должен быть доступен для выбора (нельзя перенести на то же время)
      if (currentAppointmentTime && timeString === currentAppointmentTime) {
        continue;
      }
      
      // Check if the time slot overlaps with unknown existing appointment
      let isAvailable = true;
      for (const appointment of existingAppointments) {
        const apptStart = new Date(appointment.date);
        const apptEnd = addMinutes(apptStart, appointment.duration);
        
        const slotEnd = addMinutes(slotTime, duration);
        
        // Check for overlap
        if (
          (slotTime >= apptStart && slotTime < apptEnd) ||
          (slotEnd > apptStart && slotEnd <= apptEnd) ||
          (slotTime <= apptStart && slotEnd >= apptEnd)
        ) {
          isAvailable = false;
          break;
        }
      }
      
      // Don't allow booking in the past
      if (slotTime < new Date()) {
        isAvailable = false;
      }
      
      // Add an additional buffer time for slots too close to the current time (30 min buffer)
      const now = new Date();
      const bufferMs = 30 * 60 * 1000; // 30 minutes in milliseconds
      
      if (slotTime.getTime() < now.getTime() + bufferMs) {
        isAvailable = false;
      }
      
      // Explicitly check against completed appointment times
      if (completedAppointmentTimes.has(timeString)) {
        isAvailable = false;
      }
      
      // Check for overlaps with completed appointments based on duration
      const slotEnd = addMinutes(slotTime, duration);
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
      
      // Only add truly available slots
      if (isAvailable) {
        allTimeSlots.push({
          time: timeString,
          available: true,
        });
      }
    }

    return NextResponse.json({ 
      availableSlots: allTimeSlots,
      schedule: scheduleFound ? {
        workingHours,
        dayOfWeek,
        formattedDate
      } : null,
      currentAppointmentTime,
      completedAppointmentTimes: Array.from(completedAppointmentTimes)
    });
  } catch (error) {
    return NextResponse.json(
      { error: "Failed to fetch available slots" },
      { status: 500 }
    );
  }
} 