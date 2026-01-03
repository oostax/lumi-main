// @ts-nocheck - отключаем проверку типов для этого файла
import { createApiRoute, ApiHandler } from "@/lib/api-route";
import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { db as prisma } from "@/lib/db";
import * as z from "zod";
import { Prisma, Employee, EmployeeSalon } from "@/generated/client";

// Define types for our schedule structure
interface BreakPeriod {
  start: string;
  end: string;
}

interface WorkingHours {
  enabled: boolean;
  start: string;
  end: string;
  breakStart?: string;
  breakEnd?: string;
  breaks?: BreakPeriod[];
  hasBreaks: boolean;
}

interface ScheduleData {
  workingDays: Record<string, WorkingHours>;
  regularHours: {
    monday: WorkingHours;
    tuesday: WorkingHours;
    wednesday: WorkingHours;
    thursday: WorkingHours;
    friday: WorkingHours;
    saturday: WorkingHours;
    sunday: WorkingHours;
  };
  exceptions?: any[];
}

// Schema for validating the workingHours data
const workingHoursSchema = z.object({
  salonId: z.string().optional(),
  workingHours: z.any(),
});

// Default schedule template
const defaultSchedule: ScheduleData = {
  regularHours: {
    monday: { enabled: true, start: "09:00", end: "18:00", hasBreaks: true, breaks: [] },
    tuesday: { enabled: true, start: "09:00", end: "18:00", hasBreaks: true, breaks: [] },
    wednesday: { enabled: true, start: "09:00", end: "18:00", hasBreaks: true, breaks: [] },
    thursday: { enabled: true, start: "09:00", end: "18:00", hasBreaks: true, breaks: [] },
    friday: { enabled: true, start: "09:00", end: "18:00", hasBreaks: true, breaks: [] },
    saturday: { enabled: false, start: "10:00", end: "16:00", hasBreaks: true, breaks: [] },
    sunday: { enabled: false, start: "10:00", end: "16:00", hasBreaks: true, breaks: [] },
  },
  workingDays: {},
};

// Maps between numeric day keys and named day keys
const DAY_INDEX_TO_NAME = {
  "0": "monday",
  "1": "tuesday",
  "2": "wednesday",
  "3": "thursday",
  "4": "friday",
  "5": "saturday",
  "6": "sunday"
};

const DAY_NAME_TO_INDEX = {
  "monday": "0",
  "tuesday": "1",
  "wednesday": "2",
  "thursday": "3",
  "friday": "4",
  "saturday": "5",
  "sunday": "6"
};

// Converts from UI format (named days) to DB format (numeric days)
function convertToDbFormat(schedule: ScheduleData): any {
  const result: any = {
    regularHours: {},
    workingDays: schedule.workingDays || {},
    exceptions: schedule.exceptions || []
  };

  // Convert named days to numeric days
  Object.entries(schedule.regularHours).forEach(([dayName, hours]) => {
    const dayIndex = DAY_NAME_TO_INDEX[dayName as keyof typeof DAY_NAME_TO_INDEX];
    if (dayIndex) {
      result.regularHours[dayIndex] = hours;
    }
  });

  return result;
}

// Define the structure expected in the database
interface DbScheduleData {
  regularHours?: Record<string, WorkingHours>;
  workingDays?: Record<string, WorkingHours>;
  exceptions?: any[];
}

// Converts from DB format (numeric days) to UI format (named days)
function convertToUiFormat(dbData: unknown): ScheduleData {
  // Start with default structure to ensure all fields exist
  const result: ScheduleData = {
    regularHours: {
      ...defaultSchedule.regularHours
    },
    workingDays: {}
  };

  // If there's data, try to parse it
  if (!dbData || typeof dbData !== 'object') {
    return result;
  }

  // Type assertion after we've verified it's an object
  const typedDbData = dbData as DbScheduleData;

  // Map exceptions if they exist
  if (Array.isArray(typedDbData.exceptions)) {
    result.exceptions = typedDbData.exceptions;
  }

  // Map working days (specific date exceptions)
  if (typedDbData.workingDays && typeof typedDbData.workingDays === 'object') {
    result.workingDays = typedDbData.workingDays;
  }

  // Map regular hours from numeric keys to day names
  if (typedDbData.regularHours && typeof typedDbData.regularHours === 'object') {
    Object.entries(typedDbData.regularHours).forEach(([dayIndex, hours]) => {
      const dayName = DAY_INDEX_TO_NAME[dayIndex as keyof typeof DAY_INDEX_TO_NAME];
      if (dayName && typeof hours === 'object') {
        result.regularHours[dayName as keyof typeof result.regularHours] = hours as WorkingHours;
      }
    });
  }

  console.log("Converted to UI format:", JSON.stringify(result).substring(0, 200) + "...");
  return result;
}

// Extend Prisma types to include workingHours
type EmployeeWithWorkingHours = Employee & {
  workingHours?: Prisma.JsonValue;
  employeeSalons: (EmployeeSalon & {
    workingHours?: Prisma.JsonValue;
    salon?: {
      id: string;
      name: string;
    }
  })[];
};

export async function PATCH(req: Request) {
  try {
    // Check authentication
    const session = await auth();
    
    if (!session?.user || session.user.role !== "EMPLOYEE") {
      return NextResponse.json(
        { error: "Требуется авторизация как сотрудник" },
        { status: 401 }
      );
    }
    
    const userId = session.user.id;
    
    // Find the employee associated with the user
    const employee = await prisma.employee.findUnique({
      where: { userId },
      include: {
        employeeSalons: true,
      },
    }) as EmployeeWithWorkingHours;
    
    if (!employee) {
      return NextResponse.json(
        { error: "Сотрудник не найден" },
        { status: 404 }
      );
    }
    
    // Parse the request body
    const body = await req.json();
    const { salonId, workingHours } = workingHoursSchema.parse(body);
    
    console.log(`Updating schedule for employee ${employee.id} ${employee.name}, salon: ${salonId || 'default'}`);
    
    // Convert to DB format before saving
    const dbFormatData = convertToDbFormat(workingHours);
    console.log('Working hours data to save:', JSON.stringify(dbFormatData).substring(0, 200) + '...');
    
    // If salonId is provided, update the specific salon schedule
    if (salonId) {
      // Check if employee works in the specified salon
      const employeeSalon = await prisma.employeeSalon.findUnique({
        where: {
          employeeId_salonId: {
            employeeId: employee.id,
            salonId: salonId,
          },
        },
      });
      
      if (!employeeSalon) {
        return NextResponse.json(
          { error: "Сотрудник не работает в указанном салоне" },
          { status: 400 }
        );
      }
      
      // Update the working hours for this salon - use direct Prisma update instead of raw query
      try {
        await prisma.employeeSalon.update({
          where: {
            employeeId_salonId: {
              employeeId: employee.id,
              salonId: salonId,
            },
          },
          data: {
            workingHours: dbFormatData as Prisma.InputJsonValue,
          },
        });
        
        console.log(`Successfully updated schedule for employeeId=${employee.id}, salonId=${salonId}`);
      } catch (error) {
        console.error('Error with Prisma update:', error);
        // Fallback to raw SQL if needed
        await prisma.$executeRaw`
          UPDATE "EmployeeSalon"
          SET "workingHours" = ${JSON.stringify(dbFormatData)}::jsonb
          WHERE "employeeId" = ${employee.id} AND "salonId" = ${salonId}
        `;
        console.log(`Successfully updated schedule using raw SQL for employeeId=${employee.id}, salonId=${salonId}`);
      }
      
      return NextResponse.json({ 
        message: "Расписание обновлено",
        salonId,
      });
    } else {
      // Legacy support - update the employee's general schedule
      try {
        await prisma.employee.update({
          where: { id: employee.id },
          data: {
            workingHours: dbFormatData as Prisma.InputJsonValue,
          } as any, // Type assertion to bypass type checking
        });
        console.log(`Successfully updated general schedule for employeeId=${employee.id}`);
      } catch (error) {
        console.error('Error with Prisma update:', error);
        // Fallback to raw SQL
        await prisma.$executeRaw`
          UPDATE "Employee"
          SET "workingHours" = ${JSON.stringify(dbFormatData)}::jsonb
          WHERE "id" = ${employee.id}
        `;
        console.log(`Successfully updated general schedule using raw SQL for employeeId=${employee.id}`);
      }
      
      return NextResponse.json({ 
        message: "Общее расписание обновлено" 
      });
    }
  } catch (error) {
    console.error("Error updating schedule:", error);
    return NextResponse.json(
      { error: "Ошибка при обновлении расписания" },
      { status: 500 }
    );
  }
}

export async function GET(req: Request) {
  try {
    // Check authentication
    const session = await auth();
    
    if (!session?.user || session.user.role !== "EMPLOYEE") {
      return NextResponse.json(
        { error: "Требуется авторизация как сотрудник" },
        { status: 401 }
      );
    }
    
    const userId = session.user.id;
    
    // Get query parameters
    const { searchParams } = new URL(req.url);
    const salonId = searchParams.get("salonId");
    
    console.log(`Fetching schedule for userId=${userId}, salonId=${salonId || 'default'}`);
    
    // Find the employee
    const employee = await prisma.employee.findUnique({
      where: { userId },
      include: {
        employeeSalons: {
          where: salonId ? { salonId } : undefined,
          include: {
            salon: {
              select: {
                id: true,
                name: true,
              }
            }
          }
        }
      },
    }) as EmployeeWithWorkingHours;
    
    if (!employee) {
      console.log(`Employee not found for userId=${userId}`);
      return NextResponse.json(
        { error: "Сотрудник не найден" },
        { status: 404 }
      );
    }
    
    console.log(`Found employee ${employee.id} ${employee.name} with ${employee.employeeSalons.length} salons`);
    
    // If salonId is provided, return schedule for that salon
    if (salonId) {
      if (employee.employeeSalons.length === 0) {
        console.log(`Employee ${employee.id} doesn't work in salon ${salonId}`);
        return NextResponse.json(
          { error: "Сотрудник не работает в указанном салоне" },
          { status: 400 }
        );
      }
      
      const employeeSalon = employee.employeeSalons[0];
      
      // Parse working hours or use default
      let workingHoursData: ScheduleData = defaultSchedule;
      if (employeeSalon.workingHours) {
        try {
          console.log('Raw workingHours data type:', typeof employeeSalon.workingHours);
          console.log('Raw workingHours sample:', 
            typeof employeeSalon.workingHours === 'string' 
              ? employeeSalon.workingHours.substring(0, 100) 
              : JSON.stringify(employeeSalon.workingHours).substring(0, 100)
          );
          
          const parsedData = typeof employeeSalon.workingHours === 'string' 
            ? JSON.parse(employeeSalon.workingHours as string) 
            : employeeSalon.workingHours;
            
          // Convert the DB format to UI format
          workingHoursData = convertToUiFormat(parsedData);
          
        } catch (e) {
          console.error("Error parsing working hours:", e);
          workingHoursData = defaultSchedule;
        }
      } else {
        console.log('No working hours found for this salon, using defaults');
      }
      
      // Return the salon-specific working hours
      return NextResponse.json({
        workingHours: workingHoursData
      });
    } else {
      // Legacy support - return the employee's general schedule
      let workingHoursData: ScheduleData = defaultSchedule;
      if (employee.workingHours) {
        try {
          console.log('Raw employee workingHours data type:', typeof employee.workingHours);
          const parsedData = typeof employee.workingHours === 'string' 
            ? JSON.parse(employee.workingHours as string) 
            : employee.workingHours;
            
          // Convert the DB format to UI format
          workingHoursData = convertToUiFormat(parsedData);
          
        } catch (e) {
          console.error("Error parsing employee working hours:", e);
          workingHoursData = defaultSchedule;
        }
      } else {
        console.log('No general working hours found, using defaults');
      }
      
      return NextResponse.json({
        workingHours: workingHoursData
      });
    }
  } catch (error) {
    console.error("Error fetching schedule:", error);
    return NextResponse.json(
      { error: "Ошибка при получении расписания" },
      { status: 500 }
    );
  }
} 