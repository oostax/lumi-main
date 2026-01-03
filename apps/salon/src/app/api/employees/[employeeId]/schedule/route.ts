// @ts-nocheck - отключаем проверку типов для этого файла
import { createApiRoute, ApiHandler } from "@/lib/api-route";
// "use server";

import { NextResponse } from 'next/server';
import { z } from 'zod';
import { prisma } from '@/lib/prisma';
import { auth } from '@/lib/auth';

// Define the interface for how workingHours should be structured
export type DaySchedule = {
  enabled: boolean;
  start: string;
  end: string;
  hasBreaks: boolean;
  breaks: { start: string; end: string }[];
};

export type WorkingHours = {
  regularHours: {
    [key: string]: DaySchedule;
  };
  exceptions?: Exception[];
};

export type Exception = {
  date: string; // ISO date string format (YYYY-MM-DD)
  dayOfWeek: number; // 0-6 for Monday-Sunday
  enabled: boolean;
  start?: string;
  end?: string;
  hasBreaks?: boolean;
  breaks?: { start: string; end: string }[];
};

const scheduleSchema = z.object({
  salonId: z.string().min(1, "ID салона обязателен"),
  workingHours: z.any().optional(),
});

// GET /api/employees/[employeeId]/schedule
export async function GET(
  req: Request,
  { params }: { params: { employeeId: string } }
) {
  const parameters = params;
  return handleRegularScheduleGet(req, parameters);
}

// Initialize default schedule for all days of the week
function initializeDefaultSchedule(): WorkingHours {
  const regularHours: Record<string, DaySchedule> = {};
  
  // Create default schedule for all 7 days (0=Monday to 6=Sunday)
  for (let i = 0; i <= 6; i++) {
    regularHours[i.toString()] = {
      enabled: false,
      start: "09:00",
      end: "18:00",
      hasBreaks: false,
      breaks: []
    };
  }
  
  return { 
    regularHours,
    exceptions: [] // Всегда добавляем пустой массив exceptions
  };
}

// POST /api/employees/[employeeId]/schedule
export async function POST(
  request: Request,
  { params }: { params: { employeeId: string } }
) {
  try {
    // Getting params properties
    const paramsResolved = await Promise.resolve(params);
    const employeeId = paramsResolved?.employeeId;
    
    // Check if employeeId is available
    if (!employeeId) {
      return NextResponse.json({ error: 'Employee ID is required' }, { status: 400 });
    }

    // Authentication check
    const session = await auth();
    if (!session?.user) {
      return NextResponse.json({ error: 'Authentication required' }, { status: 401 });
    }

    // Validate input data
    const body = await request.json();
    const validationResult = scheduleSchema.safeParse(body);

    if (!validationResult.success) {
      return NextResponse.json(
        { error: 'Invalid data', details: validationResult.error.format() },
        { status: 400 }
      );
    }

    const { salonId, workingHours } = validationResult.data;

    // Check if employee exists
    const employee = await prisma.employee.findUnique({
      where: { id: employeeId },
    });

    if (!employee) {
      return NextResponse.json({ error: 'Employee not found' }, { status: 404 });
    }

    // Check employee-salon relationship
    const employeeSalon = await prisma.employeeSalon.findUnique({
      where: {
        employeeId_salonId: {
          employeeId,
          salonId,
        },
      },
    });

    if (!employeeSalon) {
      return NextResponse.json({ error: 'Employee-salon relationship not found' }, { status: 404 });
    }

    // Normalize and validate the incoming working hours data
    const normalizedWorkingHours = validateAndNormalizeWorkingHours(workingHours);
    
    // Update working hours for the specified salon
    const updatedEmployeeSalon = await prisma.employeeSalon.update({
      where: {
        employeeId_salonId: {
          employeeId,
          salonId,
        },
      },
      data: {
        workingHours: normalizedWorkingHours,
      },
    });

    return NextResponse.json({
      message: 'Schedule updated successfully',
      employeeId,
      salonId,
      workingHours: updatedEmployeeSalon.workingHours,
    });
  } catch (error) {
    console.error('Error updating employee schedule:', error);
    return NextResponse.json({ error: 'Error updating employee schedule' }, { status: 500 });
  }
}

// PATCH /api/employees/[employeeId]/schedule
export async function PATCH(
  request: Request,
  { params }: { params: { employeeId: string } }
) {
  try {
    // Getting params properties
    const paramsResolved = await Promise.resolve(params);
    const employeeId = paramsResolved?.employeeId;
    
    // Check if employeeId is available
    if (!employeeId) {
      return NextResponse.json({ error: 'Employee ID is required' }, { status: 400 });
    }

    // Authentication check
    const session = await auth();
    if (!session?.user) {
      return NextResponse.json({ error: 'Authentication required' }, { status: 401 });
    }

    // Validate input data
    const body = await request.json();
    const validationResult = scheduleSchema.safeParse(body);

    if (!validationResult.success) {
      return NextResponse.json(
        { error: 'Invalid data', details: validationResult.error.format() },
        { status: 400 }
      );
    }

    const { salonId, workingHours } = validationResult.data;

    // Check if employee exists
    const employee = await prisma.employee.findUnique({
      where: { id: employeeId },
    });

    if (!employee) {
      return NextResponse.json({ error: 'Employee not found' }, { status: 404 });
    }

    // Check employee-salon relationship
    const employeeSalon = await prisma.employeeSalon.findUnique({
      where: {
        employeeId_salonId: {
          employeeId,
          salonId,
        },
      },
    });

    if (!employeeSalon) {
      return NextResponse.json({ error: 'Employee-salon relationship not found' }, { status: 404 });
    }

    // Normalize and validate the incoming working hours data
    const normalizedWorkingHours = validateAndNormalizeWorkingHours(workingHours);
    
    // Update working hours for the specified salon
    const updatedEmployeeSalon = await prisma.employeeSalon.update({
      where: {
        employeeId_salonId: {
          employeeId,
          salonId,
        },
      },
      data: {
        workingHours: normalizedWorkingHours,
      },
    });

    return NextResponse.json({
      message: 'Schedule updated successfully',
      employeeId,
      salonId,
      workingHours: updatedEmployeeSalon.workingHours,
    });
  } catch (error) {
    console.error('Error updating employee schedule:', error);
    return NextResponse.json({ error: 'Error updating employee schedule' }, { status: 500 });
  }
}

// Helper function to normalize working hours and ensure proper format
function validateAndNormalizeWorkingHours(workingHours: unknown): WorkingHours {
  const typedWorkingHours = workingHours as Record<string, any>;
  
  if (!workingHours || !typedWorkingHours.regularHours) {
    // Всегда возвращаем объект с полем exceptions
    return {
      regularHours: {
        "0": { enabled: false, start: "09:00", end: "18:00", hasBreaks: false, breaks: [] },
        "1": { enabled: false, start: "09:00", end: "18:00", hasBreaks: false, breaks: [] },
        "2": { enabled: false, start: "09:00", end: "18:00", hasBreaks: false, breaks: [] },
        "3": { enabled: false, start: "09:00", end: "18:00", hasBreaks: false, breaks: [] },
        "4": { enabled: false, start: "09:00", end: "18:00", hasBreaks: false, breaks: [] },
        "5": { enabled: false, start: "09:00", end: "18:00", hasBreaks: false, breaks: [] },
        "6": { enabled: false, start: "09:00", end: "18:00", hasBreaks: false, breaks: [] }
      },
      exceptions: []
    };
  }
  
  const normalized: WorkingHours = {
    regularHours: {},
    exceptions: [] // Всегда инициализируем exceptions как пустой массив
  };
  
  // Ensure all days are present
  for (let i = 0; i <= 6; i++) {
    const dayKey = i.toString();
    const dayData = typedWorkingHours.regularHours[dayKey];
    
    if (!dayData) {
      // If day is missing, add default
      normalized.regularHours[dayKey] = {
        enabled: false,
        start: "09:00",
        end: "18:00",
        hasBreaks: false,
        breaks: []
      };
    } else {
      // Normalize existing data
      normalized.regularHours[dayKey] = {
        enabled: !!dayData.enabled,
        start: dayData.start || "09:00",
        end: dayData.end || "18:00",
        hasBreaks: !!dayData.hasBreaks,
        breaks: Array.isArray(dayData.breaks) ? dayData.breaks.map((b: unknown) => {
          const typedBreak = b as Record<string, any>;
          return {
            start: typedBreak.start || "13:00",
            end: typedBreak.end || "14:00"
          };
        }) : []
      };
    }
  }
  
  // Handle exceptions
  if (typedWorkingHours.exceptions && Array.isArray(typedWorkingHours.exceptions)) {
    normalized.exceptions = typedWorkingHours.exceptions.map((exception: unknown) => {
      const typedException = exception as Record<string, any>;
      return {
        date: typedException.date,
        dayOfWeek: typedException.dayOfWeek || getDayOfWeekFromDate(typedException.date),
        enabled: !!typedException.enabled,
        start: typedException.start || "09:00",
        end: typedException.end || "18:00",
        hasBreaks: !!typedException.hasBreaks,
        breaks: Array.isArray(typedException.breaks) ? typedException.breaks.map((b: unknown) => {
          const typedBreak = b as Record<string, any>;
          return {
            start: typedBreak.start || "13:00",
            end: typedBreak.end || "14:00"
          };
        }) : []
      };
    });
  }
  
  return normalized;
}

// Helper function to get day of week from date string
function getDayOfWeekFromDate(dateStr: string): number {
  const date = new Date(dateStr);
  // Convert Sunday (0) to 6, and others to 0-5 (Monday=0 to Saturday=5)
  return date.getDay() === 0 ? 6 : date.getDay() - 1;
}

// Rename the original GET function to handle regular schedule
async function handleRegularScheduleGet(
  req: Request,
  params: { employeeId: string }
) {
  try {
    const employeeId = params.employeeId;
    
    const { searchParams } = new URL(req.url);
    const salonId = searchParams.get("salonId");

    if (!employeeId || !salonId) {
      return NextResponse.json(
        { error: "Employee ID and Salon ID are required" },
        { status: 400 }
      );
    }

    // Fetch employee-salon relationship with schedule
    const employeeSalon = await prisma.employeeSalon.findUnique({
      where: {
        employeeId_salonId: {
          employeeId,
          salonId
        }
      }
    });

    // Return empty schedule with exceptions if not found or no working hours
    if (!employeeSalon || !employeeSalon.workingHours) {
      const defaultSchedule = initializeDefaultSchedule();
      return NextResponse.json({ workingHours: defaultSchedule });
    }

    // Normalize data
    
    // Ensure we return workingHours as an object with the expected structure
    // The UI expects regularHours with string keys "0"-"6" and an exceptions array
    const normalizedWorkingHours = validateAndNormalizeWorkingHours(employeeSalon.workingHours);
    
    // Return workingHours in a compatible format
    return NextResponse.json({ workingHours: normalizedWorkingHours });
  } catch (error) {
    console.error("Error fetching employee schedule:", error);
    return NextResponse.json(
      { error: "Failed to fetch employee schedule" },
      { status: 500 }
    );
  }
}

// Helper to log schedule summary for debugging
function logScheduleSummary(workingHours: WorkingHours): void {
  // This function is removed as per the instructions
} 