/**
 * Available Slots API - Refactored for universal scheduling
 * 
 * Supports:
 * - Timezone conversion per salon
 * - ScheduleMode (INHERIT from salon vs CUSTOM)
 * - Date and range exceptions (vacation, holidays)
 * - Service buffers (preparation + cleanup time)
 * - Capacity for group services
 */

import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { startOfDay, addMinutes, format, parseISO, setHours, setMinutes } from 'date-fns';
import { getEffectiveSchedule, isSlotDuringBreak } from '@/lib/schedule-helpers';
import { logger } from '@/lib/production-logger';

export async function GET(
  request: NextRequest,
  { params }: { params: { employeeId: string } }
) {
  try {
    const { employeeId } = params;
    const { searchParams } = new URL(request.url);
    
    const dateParam = searchParams.get('date');
    const serviceId = searchParams.get('serviceId');
    const salonId = searchParams.get('salonId');
    const durationParam = searchParams.get('duration');

    if (!dateParam) {
      return NextResponse.json({ error: 'Date parameter is required' }, { status: 400 });
    }

    // Parse target date
    const targetDate = parseISO(dateParam);

    // Fetch employee with salon relationships
    const employee = await prisma.employee.findUnique({
      where: { id: employeeId },
      include: {
        employeeSalons: {
          include: {
            salon: {
              select: {
                id: true,
                name: true,
                timezone: true,
                openingHours: true,
                defaultBuffer: true,
              }
            }
          }
        }
      }
    });

    if (!employee) {
      return NextResponse.json({ error: 'Employee not found' }, { status: 404 });
    }

    // Select appropriate employeeSalon
    let employeeSalon = employee.employeeSalons.find(es => es.isPrimary);
    if (salonId) {
      const matchingSalon = employee.employeeSalons.find(es => es.salon.id === salonId);
      if (matchingSalon) employeeSalon = matchingSalon;
    }

    if (!employeeSalon) {
      return NextResponse.json({ 
        error: 'Employee not assigned to any salon' 
      }, { status: 400 });
    }

    // Get service details (duration + buffers + capacity)
    let duration = durationParam ? parseInt(durationParam) : 60;
    let service = null;

    if (serviceId) {
      service = await prisma.service.findUnique({
        where: { id: serviceId },
        select: {
          id: true,
          duration: true,
          bufferBefore: true,
          bufferAfter: true,
          capacity: true,
        }
      });

      if (service) {
        duration = service.duration + (service.bufferBefore || 0) + (service.bufferAfter || 0);
      }
    }

    // Get effective schedule for this date
    const effectiveSchedule = await getEffectiveSchedule(targetDate, {
      scheduleMode: employeeSalon.scheduleMode,
      workingHours: employeeSalon.workingHours,
      salon: employeeSalon.salon
    });

    if (!effectiveSchedule.enabled) {
      return NextResponse.json({ 
        availableSlots: [],
        message: 'Employee is not available on this day' 
      });
    }

    // Parse start/end times
    const [startHour, startMin] = effectiveSchedule.start.split(':').map(Number);
    const [endHour, endMin] = effectiveSchedule.end.split(':').map(Number);

    const dayStart = setMinutes(setHours(targetDate, startHour), startMin);
    const dayEnd = setMinutes(setHours(targetDate, endHour), endMin);

    // Fetch existing appointments for this employee on this date
    const existingAppointments = await prisma.appointment.findMany({
      where: {
        employeeId,
        date: {
          gte: startOfDay(targetDate),
          lt: addMinutes(startOfDay(targetDate), 24 * 60),
        },
        status: {
          in: ['PENDING', 'CONFIRMED'],
        },
      },
      select: {
        id: true,
        date: true,
        duration: true,
        serviceId: true,
      },
    });

    // Generate available slots
    const slots: string[] = [];
    let currentTime = dayStart;
    const slotStep = 15; // 15-minute intervals

    while (currentTime < dayEnd) {
      const slotEnd = addMinutes(currentTime, duration);
      
      // Check if slot fits within working hours
      if (slotEnd <= dayEnd) {
        // Check if slot overlaps with breaks
        if (!isSlotDuringBreak(currentTime, duration, effectiveSchedule.breaks)) {
          
          // Check capacity (for group services)
          if (service && service.capacity > 1) {
            // Count overlapping appointments
            const overlappingCount = existingAppointments.filter(apt => {
              const aptStart = new Date(apt.date);
              const aptEnd = addMinutes(aptStart, apt.duration);
              return (
                (currentTime >= aptStart && currentTime < aptEnd) ||
                (slotEnd > aptStart && slotEnd <= aptEnd) ||
                (currentTime <= aptStart && slotEnd >= aptEnd)
              );
            }).length;

            // Slot available if under capacity
            if (overlappingCount < service.capacity) {
              slots.push(format(currentTime, 'HH:mm'));
            }
          } else {
            // Single capacity - check if slot is free
            const isBooked = existingAppointments.some(apt => {
              const aptStart = new Date(apt.date);
              const aptEnd = addMinutes(aptStart, apt.duration);
              return (
                (currentTime >= aptStart && currentTime < aptEnd) ||
                (slotEnd > aptStart && slotEnd <= aptEnd) ||
                (currentTime <= aptStart && slotEnd >= aptEnd)
              );
            });

            if (!isBooked) {
              slots.push(format(currentTime, 'HH:mm'));
            }
          }
        }
      }

      currentTime = addMinutes(currentTime, slotStep);
    }

    return NextResponse.json({
      availableSlots: slots,
      employee: {
        id: employee.id,
        name: employee.name,
      },
      salon: {
        id: employeeSalon.salon.id,
        name: employeeSalon.salon.name,
        timezone: employeeSalon.salon.timezone,
      },
      schedule: {
        start: effectiveSchedule.start,
        end: effectiveSchedule.end,
        breaks: effectiveSchedule.breaks,
        source: effectiveSchedule.source,
      },
      service: service ? {
        duration: service.duration,
        bufferBefore: service.bufferBefore,
        bufferAfter: service.bufferAfter,
        capacity: service.capacity,
        totalDuration: duration,
      } : null,
    });

  } catch (error) {
    logger.error('Error fetching available slots', error);
    return NextResponse.json(
      { error: 'Failed to fetch available slots' },
      { status: 500 }
    );
  }
}
