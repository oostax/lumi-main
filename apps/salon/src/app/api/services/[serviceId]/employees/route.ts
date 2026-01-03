// @ts-nocheck - отключаем проверку типов для этого файла
import { createApiRoute, ApiHandler } from "@/lib/api-route";
import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { auth } from "@/lib/auth";

// Schema for employee assignment
const employeeAssignmentSchema = z.object({
  employeeIds: z.array(z.string()).min(1, {
    message: "At least one employee ID is required"
  }),
});

interface RouteParams {
  params: Promise<{
    serviceId: string;
  }>;
}

export async function GET(
  request: Request,
  { params }: RouteParams
) {
  try {
    // Get the session
    const session = await auth();

    // Check if the user is authenticated
    if (!session?.user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    // Get serviceId from params
    const parameters = await params;
    const serviceId = parameters.serviceId;
    
    if (!serviceId) {
      return NextResponse.json({ error: "Service ID is required" }, { status: 400 });
    }

    // Get salonId from query parameters
    const { searchParams } = new URL(request.url);
    const salonId = searchParams.get('salonId');

    // Check if service exists
    const service = await prisma.service.findUnique({
      where: { id: serviceId },
    });

    if (!service) {
      return NextResponse.json({ error: "Service not found" }, { status: 404 });
    }

    // Get all employees that provide this service
    // If salonId is provided, also filter by salon
    const employeeServices = await prisma.employeeService.findMany({
      where: { serviceId },
      include: {
        employee: {
          select: {
            id: true,
            name: true,
            position: true,
            image: true,
            rating: true,
            employeeSalons: true
          }
        }
      }
    });

    // Filter employees by salon if salonId is provided
    let filteredEmployees = employeeServices;
    if (salonId) {
      filteredEmployees = employeeServices.filter(es => 
        es.employee.employeeSalons.some(salon => salon.salonId === salonId)
      );
    }

    // Map to get just the employee data
    const employees = filteredEmployees.map((es: unknown) => {
      const typedEs = es as Record<string, any>;
      const employee = typedEs.employee as Record<string, any>;
      
      return {
        id: employee.id,
        name: employee.name,
        position: employee.position, 
        image: employee.image,
        rating: employee.rating
      };
    });

    return NextResponse.json(employees);
  } catch (error) {
    console.error("Error fetching employees for service:", error);
    return NextResponse.json(
      { error: "Failed to fetch employees" },
      { status: 500 }
    );
  }
}

export async function POST(
  req: Request,
  { params }: RouteParams
) {
  try {
    const session = await auth();

    if (!session?.user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    if (session.user.role !== "ADMIN") {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const parameters = await params;
    const serviceId = parameters.serviceId;

    if (!serviceId) {
      return NextResponse.json({ error: "Service ID is required" }, { status: 400 });
    }

    const body = await req.json();
    const validationResult = employeeAssignmentSchema.safeParse(body);

    if (!validationResult.success) {
      return NextResponse.json(
        { error: "Validation error", details: validationResult.error.format() },
        { status: 400 }
      );
    }

    // Check if service exists
    const service = await prisma.service.findUnique({
      where: {
        id: serviceId,
      }
    });

    if (!service) {
      return NextResponse.json({ error: "Service not found" }, { status: 404 });
    }

    // Check if all employees exist
    const employees = await prisma.employee.findMany({
      where: {
        id: {
          in: body.employeeIds
        }
      }
    });

    if (employees.length !== body.employeeIds.length) {
      return NextResponse.json({ error: "One or more employees not found" }, { status: 404 });
    }

    // Create employee-service connections
    const result = await Promise.all(
      body.employeeIds.map(async (employeeId: string) => {
        return prisma.employeeService.create({
          data: {
            employee: { connect: { id: employeeId } },
            service: { connect: { id: serviceId } }
          }
        });
      })
    );

    return NextResponse.json({ 
      serviceId: serviceId,
      employeeCount: result.length
    });
  } catch (error) {
    console.error("Error assigning employees to service:", error);
    return NextResponse.json(
      { error: "Failed to assign employees to service" },
      { status: 500 }
    );
  }
}

export async function DELETE(
  req: Request,
  { params }: RouteParams
) {
  try {
    const session = await auth();

    if (!session?.user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    if (session.user.role !== "ADMIN") {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const parameters = await params;
    const serviceId = parameters.serviceId;

    if (!serviceId) {
      return NextResponse.json({ error: "Service ID is required" }, { status: 400 });
    }

    const { searchParams } = new URL(req.url);
    const employeeId = searchParams.get("employeeId");

    if (!employeeId) {
      return NextResponse.json({ error: "Employee ID is required" }, { status: 400 });
    }

    // Check if service exists
    const service = await prisma.service.findUnique({
      where: {
        id: serviceId,
      }
    });

    if (!service) {
      return NextResponse.json({ error: "Service not found" }, { status: 404 });
    }

    // Check if employee exists
    const employee = await prisma.employee.findUnique({
      where: {
        id: employeeId
      }
    });

    if (!employee) {
      return NextResponse.json({ error: "Employee not found" }, { status: 404 });
    }

    // Check if employee-service relationship exists
    const employeeService = await prisma.employeeService.findUnique({
      where: {
        employeeId_serviceId: {
          employeeId,
          serviceId: serviceId
        }
      }
    });

    if (!employeeService) {
      return NextResponse.json({ error: "Employee is not assigned to this service" }, { status: 404 });
    }

    // Remove employee from service
    await prisma.employeeService.delete({
      where: {
        employeeId_serviceId: {
          employeeId,
          serviceId: serviceId
        }
      }
    });

    return NextResponse.json({ 
      success: true,
      message: "Employee removed from service"
    });
  } catch (error) {
    console.error("Error removing employee from service:", error);
    return NextResponse.json(
      { error: "Failed to remove employee from service" },
      { status: 500 }
    );
  }
} 