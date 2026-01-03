// @ts-nocheck - отключаем проверку типов для этого файла
import { createApiRoute, ApiHandler } from "@/lib/api-route";
import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { auth } from "@/lib/auth";

// Schema for service-employee assignment
const serviceEmployeeSchema = z.object({
  serviceId: z.string().min(1, "Service ID is required"),
  employeeIds: z.array(z.string()).min(1, "At least one employee ID is required"),
});

// GET endpoint to retrieve assignments
export async function GET(
  request: Request,
) {
  try {
    const { searchParams } = new URL(request.url);
    const serviceId = searchParams.get('serviceId');
    const employeeId = searchParams.get('employeeId');
    
    // Validate that at least one parameter is provided
    if (!serviceId && !employeeId) {
      return NextResponse.json(
        { error: "Either serviceId or employeeId must be provided" },
        { status: 400 }
      );
    }
    
    // Build the query
    const where: any = {};
    if (serviceId) {
      where.serviceId = serviceId;
    }
    if (employeeId) {
      where.employeeId = employeeId;
    }
    
    // Get assignments
    const assignments = await prisma.employeeService.findMany({
      where,
      include: {
        service: {
          select: {
            id: true,
            name: true,
            price: true,
            duration: true,
            image: true,
          }
        },
        employee: {
          select: {
            id: true,
            name: true,
            position: true,
            image: true,
            rating: true,
          }
        }
      }
    });
    
    return NextResponse.json(assignments);
  } catch (error) {
    console.error("Error fetching service-employee assignments:", error);
    return NextResponse.json(
      { error: "Failed to fetch assignments" },
      { status: 500 }
    );
  }
}

// POST endpoint to create assignments
export async function POST(
  req: Request,
) {
  try {
    const session = await auth();

    if (!session?.user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    if (session.user.role !== "ADMIN") {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const body = await req.json();
    const validationResult = serviceEmployeeSchema.safeParse(body);

    if (!validationResult.success) {
      return NextResponse.json(
        { error: "Validation error", details: validationResult.error.format() },
        { status: 400 }
      );
    }

    const { serviceId, employeeIds } = validationResult.data;

    // Check if service exists
    const service = await prisma.service.findUnique({
      where: { id: serviceId },
    });

    if (!service) {
      return NextResponse.json({ error: "Service not found" }, { status: 404 });
    }

    // Check if employees exist
    const employees = await prisma.employee.findMany({
      where: {
        id: {
          in: employeeIds
        }
      }
    });

    if (employees.length !== employeeIds.length) {
      return NextResponse.json({ error: "One or more employees not found" }, { status: 404 });
    }

    // First delete existing assignments to avoid duplicates
    await prisma.employeeService.deleteMany({
      where: {
        serviceId
      }
    });

    // Create new assignments in a transaction
    const result = await prisma.$transaction(
      employeeIds.map((employeeId) => 
        prisma.employeeService.create({
          data: {
            serviceId,
            employeeId,
          }
        })
      )
    );

    return NextResponse.json({
      success: true,
      serviceId,
      assignedEmployees: result.length
    });
  } catch (error) {
    console.error("Error creating service-employee assignments:", error);
    return NextResponse.json(
      { error: "Failed to create assignments" },
      { status: 500 }
    );
  }
}

// DELETE endpoint to remove assignments
export async function DELETE(
  req: Request,
) {
  try {
    const session = await auth();

    if (!session?.user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    if (session.user.role !== "ADMIN") {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const { searchParams } = new URL(req.url);
    const serviceId = searchParams.get('serviceId');
    const employeeId = searchParams.get('employeeId');
    
    // Validate that at least one parameter is provided
    if (!serviceId && !employeeId) {
      return NextResponse.json(
        { error: "Either serviceId or employeeId must be provided" },
        { status: 400 }
      );
    }

    // Build the query
    const where: any = {};
    if (serviceId) {
      where.serviceId = serviceId;
    }
    if (employeeId) {
      where.employeeId = employeeId;
    }
    
    // Delete the assignments
    const result = await prisma.employeeService.deleteMany({ where });

    return NextResponse.json({
      success: true,
      deletedCount: result.count
    });
  } catch (error) {
    console.error("Error deleting service-employee assignments:", error);
    return NextResponse.json(
      { error: "Failed to delete assignments" },
      { status: 500 }
    );
  }
} 