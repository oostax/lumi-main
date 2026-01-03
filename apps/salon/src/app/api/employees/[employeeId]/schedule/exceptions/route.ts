// @ts-nocheck - отключаем проверку типов для этого файла
import { createApiRoute, ApiHandler } from "@/lib/api-route";
import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { auth } from '@/lib/auth';
import { WorkingHours, Exception } from '../route';

// GET /api/employees/[employeeId]/schedule/exceptions
export async function GET(
  req: Request,
  { params }: { params: { employeeId: string } }
) {
  try {
    // Getting params properties
    const paramsResolved = await Promise.resolve(params);
    const employeeId = paramsResolved?.employeeId;
    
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

    // Return empty exceptions if not found or no exceptions
    if (!employeeSalon || 
        !employeeSalon.workingHours || 
        !(employeeSalon.workingHours as any).exceptions) {
      return NextResponse.json({ exceptions: [] });
    }

    // Return exceptions
    return NextResponse.json({ 
      exceptions: (employeeSalon.workingHours as any).exceptions 
    });
  } catch (error) {
    console.error("Error fetching employee exceptions:", error);
    return NextResponse.json(
      { error: "Failed to fetch employee exceptions" },
      { status: 500 }
    );
  }
} 