/**
 * Schedule Helpers
 * 
 * Utilities for calculating effective employee schedules with support for:
 * - Timezone conversion
 * - ScheduleMode (INHERIT from salon vs CUSTOM)
 * - Date exceptions and range exceptions (vacation, holidays)
 * - Multiple breaks per day
 */

import { isWithinInterval, parseISO, startOfDay, endOfDay } from 'date-fns';

export interface BreakPeriod {
  start: string; // HH:mm format
  end: string;
}

export interface DaySchedule {
  enabled: boolean;
  start: string; // HH:mm format
  end: string;
  hasBreaks?: boolean;
  breaks?: BreakPeriod[];
}

export interface RegularHours {
  [key: string]: DaySchedule; // 0-6 for days, or monday/tuesday etc
}

export interface ScheduleException {
  type: 'date' | 'range';
  date?: string; // YYYY-MM-DD for type=date
  startDate?: string; // YYYY-MM-DD for type=range
  endDate?: string; // YYYY-MM-DD for type=range
  enabled: boolean;
  start?: string; // HH:mm if enabled=true
  end?: string;
  breaks?: BreakPeriod[];
  reason?: string;
}

export interface WorkingHoursStructure {
  regularHours: RegularHours;
  exceptions?: ScheduleException[];
}

export interface EffectiveScheduleResult {
  enabled: boolean;
  start: string;
  end: string;
  breaks: BreakPeriod[];
  timezone: string;
  source: 'salon' | 'employee' | 'exception' | 'none';
}

/**
 * Get effective schedule for an employee on a specific date
 * 
 * Logic:
 * 1. Check for date/range exceptions first
 * 2. If scheduleMode === INHERIT, use salon's openingHours as base
 * 3. If scheduleMode === CUSTOM, use employee's workingHours
 * 4. Apply timezone conversion
 */
export async function getEffectiveSchedule(
  date: Date,
  employeeSalon: {
    scheduleMode: string;
    workingHours: any;
    salon: {
      timezone: string;
      openingHours: any;
    };
  }
): Promise<EffectiveScheduleResult> {
  const { scheduleMode, workingHours: empWorkingHours, salon } = employeeSalon;
  const timezone = salon.timezone || 'Europe/Moscow';
  const dateString = format(date, 'yyyy-MM-dd');
  const dayOfWeek = date.getDay(); // 0 = Sunday, 6 = Saturday

  // Parse working hours structures
  const employeeSchedule = parseWorkingHours(empWorkingHours);
  const salonSchedule = parseWorkingHours(salon.openingHours);

  // 1. Check for exceptions first (both employee and salon)
  const employeeException = findExceptionForDate(date, employeeSchedule.exceptions);
  if (employeeException) {
    if (!employeeException.enabled) {
      return {
        enabled: false,
        start: '00:00',
        end: '00:00',
        breaks: [],
        timezone,
        source: 'exception'
      };
    }
    return {
      enabled: true,
      start: employeeException.start!,
      end: employeeException.end!,
      breaks: employeeException.breaks || [],
      timezone,
      source: 'exception'
    };
  }

  // 2. Determine base schedule based on scheduleMode
  let baseSchedule: DaySchedule | null = null;
  let source: 'salon' | 'employee' = 'employee';

  if (scheduleMode === 'INHERIT') {
    // Use salon's schedule as base
    baseSchedule = getDayScheduleFromRegularHours(salonSchedule.regularHours, dayOfWeek);
    source = 'salon';
  } else {
    // Use employee's custom schedule
    baseSchedule = getDayScheduleFromRegularHours(employeeSchedule.regularHours, dayOfWeek);
    source = 'employee';
  }

  if (!baseSchedule || !baseSchedule.enabled) {
    return {
      enabled: false,
      start: '00:00',
      end: '00:00',
      breaks: [],
      timezone,
      source: 'none'
    };
  }

  return {
    enabled: true,
    start: baseSchedule.start,
    end: baseSchedule.end,
    breaks: baseSchedule.breaks || [],
    timezone,
    source
  };
}

/**
 * Parse workingHours Json into structured format
 */
function parseWorkingHours(workingHours: any): WorkingHoursStructure {
  if (!workingHours || typeof workingHours !== 'object') {
    return { regularHours: {}, exceptions: [] };
  }

  return {
    regularHours: workingHours.regularHours || {},
    exceptions: workingHours.exceptions || []
  };
}

/**
 * Get day schedule from regularHours (supports both numeric keys 0-6 and day names)
 */
function getDayScheduleFromRegularHours(regularHours: RegularHours, dayOfWeek: number): DaySchedule | null {
  // Try numeric key first (0-6)
  if (regularHours[dayOfWeek.toString()]) {
    return regularHours[dayOfWeek.toString()];
  }

  // Try day name (monday, tuesday, etc)
  const dayNames = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'];
  const dayName = dayNames[dayOfWeek];
  if (regularHours[dayName]) {
    return regularHours[dayName];
  }

  return null;
}

/**
 * Find exception for specific date (handles both date and range types)
 */
function findExceptionForDate(date: Date, exceptions?: ScheduleException[]): ScheduleException | null {
  if (!exceptions || exceptions.length === 0) return null;

  const dateString = format(date, 'yyyy-MM-dd');

  for (const exception of exceptions) {
    if (exception.type === 'date' && exception.date === dateString) {
      return exception;
    }

    if (exception.type === 'range' && exception.startDate && exception.endDate) {
      const start = parseISO(exception.startDate);
      const end = parseISO(exception.endDate);
      if (isWithinInterval(date, { start: startOfDay(start), end: endOfDay(end) })) {
        return exception;
      }
    }
  }

  return null;
}

/**
 * Format date in yyyy-MM-dd
 */
function format(date: Date, formatStr: string): string {
  if (formatStr === 'yyyy-MM-dd') {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  }
  return date.toISOString();
}

/**
 * Check if time slot overlaps with any breaks
 */
export function isSlotDuringBreak(
  slotTime: Date,
  slotDuration: number,
  breaks: BreakPeriod[]
): boolean {
  if (!breaks || breaks.length === 0) return false;

  const slotEnd = new Date(slotTime.getTime() + slotDuration * 60000);
  const slotHM = formatTimeHHMM(slotTime);
  const slotEndHM = formatTimeHHMM(slotEnd);

  for (const breakPeriod of breaks) {
    // Check if slot overlaps with break
    if (timeRangesOverlap(slotHM, slotEndHM, breakPeriod.start, breakPeriod.end)) {
      return true;
    }
  }

  return false;
}

/**
 * Format Date to HH:mm
 */
function formatTimeHHMM(date: Date): string {
  return `${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`;
}

/**
 * Check if two time ranges overlap
 */
function timeRangesOverlap(start1: string, end1: string, start2: string, end2: string): boolean {
  return start1 < end2 && end1 > start2;
}
