// @ts-nocheck - отключаем проверку типов для этого файла
import { createApiRoute, ApiHandler } from "@/lib/api-route";
import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { auth } from "@/lib/auth";
import * as z from "zod";

// Define a schema for validating the workingHours structure
const breakSchema = z.object({
  start: z.string().regex(/^([01]\d|2[0-3]):([0-5]\d)$/),
  end: z.string().regex(/^([01]\d|2[0-3]):([0-5]\d)$/),
});

const dayScheduleSchema = z.object({
  enabled: z.boolean(),
  start: z.string().regex(/^([01]\d|2[0-3]):([0-5]\d)$/),
  end: z.string().regex(/^([01]\d|2[0-3]):([0-5]\d)$/),
  hasBreaks: z.boolean().optional().default(false),
  breaks: z.array(breakSchema).optional().default([]),
});

const workingHoursSchema = z.object({
  workingHours: z.object({
    regularHours: z.record(z.string(), dayScheduleSchema),
  }),
});

export async function GET(
  req: Request,
  context: { params: { employeeId: string; salonId: string } }
) {
  try {
    const { employeeId, salonId } = context.params;

    if (!employeeId || !salonId) {
      return NextResponse.json(
        { error: "Employee ID and Salon ID are required" },
        { status: 400 }
      );
    }

    // Check if the employee-salon relationship exists
    const employeeSalon = await prisma.employeeSalon.findUnique({
      where: {
        employeeId_salonId: {
          employeeId,
          salonId,
        },
      },
      include: {
        salon: {
          select: {
            id: true,
            name: true,
            address: true,
          }
        },
        employee: {
          select: {
            id: true,
            firstName: true,
            lastName: true,
          }
        }
      }
    });

    if (!employeeSalon) {
      return NextResponse.json(
        { error: "Employee-salon relationship not found" },
        { status: 404 }
      );
    }

    return NextResponse.json(employeeSalon);
  } catch (error) {
    console.error("Error fetching employee schedule:", error);
    return NextResponse.json(
      { error: "Failed to fetch employee schedule" },
      { status: 500 }
    );
  }
}

export async function PATCH(
  req: Request,
  context: { params: { employeeId: string; salonId: string } }
) {
  try {
    // Check authentication
    const session = await auth();
    if (!session?.user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    // Only admin or manager can update schedules
    if (!["ADMIN", "MANAGER"].includes(session.user.role as string)) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const { employeeId, salonId } = context.params;

    if (!employeeId || !salonId) {
      return NextResponse.json(
        { error: "Employee ID and Salon ID are required" },
        { status: 400 }
      );
    }

    // Parse the request body
    const body = await req.json();
    
    // Validate the workingHours structure
    const validationResult = workingHoursSchema.safeParse(body);
    
    if (!validationResult.success) {
      return NextResponse.json(
        { 
          error: "Invalid schedule format",
          details: validationResult.error.format()
        },
        { status: 400 }
      );
    }

    // Check if the employee-salon relationship exists
    const existingRelation = await prisma.employeeSalon.findUnique({
      where: {
        employeeId_salonId: {
          employeeId,
          salonId,
        },
      },
    });

    if (!existingRelation) {
      return NextResponse.json(
        { error: "Employee-salon relationship not found" },
        { status: 404 }
      );
    }

    // Update the workingHours field
    const updatedEmployeeSalon = await prisma.employeeSalon.update({
      where: {
        employeeId_salonId: {
          employeeId,
          salonId,
        },
      },
      data: {
        workingHours: body.workingHours,
      },
      include: {
        salon: {
          select: {
            id: true,
            name: true,
            address: true,
          }
        }
      }
    });

    return NextResponse.json(updatedEmployeeSalon);
  } catch (error) {
    console.error("Error updating employee schedule:", error);
    return NextResponse.json(
      { error: "Failed to update employee schedule" },
      { status: 500 }
    );
  }
} 