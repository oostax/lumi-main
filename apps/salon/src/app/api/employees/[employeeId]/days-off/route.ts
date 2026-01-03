// @ts-nocheck - отключаем проверку типов для этого файла
import { createApiRoute, ApiHandler } from "@/lib/api-route";
import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { auth } from "@/lib/auth";
import { endOfMonth, format, getDaysInMonth, startOfMonth } from "date-fns";
import { NextRequest } from "next/server";

export async function GET(
  request: NextRequest,
  { params }: { params: { employeeId: string } }
) {
  try {
    const parameters = params;
    const employeeId = String(parameters.employeeId);
    
    const { searchParams } = new URL(request.url);
    const salonId = searchParams.get("salonId");
    const yearParam = searchParams.get("year");
    const monthParam = searchParams.get("month");
    
    if (!yearParam || !monthParam) {
      return NextResponse.json(
        { error: "Year and month parameters are required" },
        { status: 400 }
      );
    }
    
    const year = parseInt(yearParam);
    const month = parseInt(monthParam) - 1; // Convert to 0-indexed month
    
    // Create date objects for start and end of month
    const monthStart = new Date(year, month, 1);
    const monthEnd = endOfMonth(monthStart);
    
    // Get employee's schedule - include any field explicitly
    const employee = await prisma.employee.findUnique({
      where: { id: employeeId },
      select: { 
        id: true,
        name: true
      }
    });
    
    if (!employee) {
      return NextResponse.json({ error: "Employee not found" }, { status: 404 });
    }
    
    // If salonId is provided, check if the employee works in this salon
    let workingSchedule: any = null;
    
    if (salonId) {
      const employeeSalon = await prisma.employeeSalon.findUnique({
        where: {
          employeeId_salonId: {
            employeeId,
            salonId
          }
        },
        select: {
          workingHours: true
        }
      });
      
      if (employeeSalon) {
        workingSchedule = employeeSalon.workingHours;
      }
    } else {
      // Directly query for employee working hours
      const employeeData = await prisma.$queryRaw<Array<{workingHours: unknown}>>`
        SELECT "workingHours" FROM "Employee" WHERE id = ${employeeId}
      `;
      
      if (employeeData && employeeData.length > 0) {
        workingSchedule = employeeData[0].workingHours;
      }
    }
    
    if (!workingSchedule) {
      return NextResponse.json({ daysOff: [] });
    }
    
    // Parse the working schedule
    const parsedSchedule = typeof workingSchedule === 'string'
      ? JSON.parse(workingSchedule)
      : workingSchedule;
    
    // Days off array
    const daysOff: string[] = [];
    
    // Process all days in the month
    const daysInMonth = getDaysInMonth(monthStart);
    
    // Maps between numeric day keys and named day keys
    const DAY_NAME_TO_INDEX: Record<string, number> = {
      "monday": 0,
      "tuesday": 1,
      "wednesday": 2,
      "thursday": 3,
      "friday": 4,
      "saturday": 5,
      "sunday": 6
    };
    
    const DAY_INDEX_TO_NAME: Record<number, string> = {
      0: "monday",
      1: "tuesday",
      2: "wednesday",
      3: "thursday",
      4: "friday",
      5: "saturday",
      6: "sunday"
    };
    
    for (let day = 1; day <= daysInMonth; day++) {
      const date = new Date(year, month, day);
      const formattedDate = format(date, 'yyyy-MM-dd');
      
      // First check if there's a specific exception for this date
      const isDayOff = false;
      
      // Check for exceptions in the workingDays field (older format)
      if (parsedSchedule.workingDays && parsedSchedule.workingDays[formattedDate]) {
        const exceptionDay = parsedSchedule.workingDays[formattedDate];
        if (!exceptionDay.enabled) {
          daysOff.push(formattedDate);
          continue;
        }
      } 
      // Check for exceptions in the exceptions array (newer format)
      else if (parsedSchedule.exceptions && Array.isArray(parsedSchedule.exceptions)) {
        const exception = parsedSchedule.exceptions.find((ex: any) => ex.date === formattedDate);
        if (exception && exception.enabled === false) {
          daysOff.push(formattedDate);
          continue;
        }
      }
      
      // If no exception found, check regular schedule
      if (!isDayOff) {
        // Get JavaScript day of week (0 = Sunday, 1 = Monday, ...)
        const jsWeekDay = date.getDay();
        
        // Convert to our format (0 = Monday, ..., 6 = Sunday)
        // Since JS returns Sunday as 0, we need to handle this case specially
        const dayOfWeek = jsWeekDay === 0 ? 6 : jsWeekDay - 1;
        
        // First try the numeric format
        if (parsedSchedule.regularHours && parsedSchedule.regularHours[dayOfWeek.toString()]) {
          const regularDay = parsedSchedule.regularHours[dayOfWeek.toString()];
          if (!regularDay.enabled) {
            daysOff.push(formattedDate);
            continue;
          }
        }
        // Then try the string day name format
        else if (parsedSchedule.regularHours && parsedSchedule.regularHours[DAY_INDEX_TO_NAME[dayOfWeek]]) {
          const regularDay = parsedSchedule.regularHours[DAY_INDEX_TO_NAME[dayOfWeek]];
          if (!regularDay.enabled) {
            daysOff.push(formattedDate);
            continue;
          }
        }
        // Default behavior: weekends are days off if not explicitly enabled
        else if (dayOfWeek === 5 || dayOfWeek === 6) { // Saturday or Sunday
          daysOff.push(formattedDate);
        }
      }
    }
    
    return NextResponse.json({ daysOff });
  } catch (error) {
    console.error("Error fetching employee days off:", error);
    return NextResponse.json(
      { error: "Failed to fetch employee days off" },
      { status: 500 }
    );
  }
} 