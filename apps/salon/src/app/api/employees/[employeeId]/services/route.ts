// @ts-nocheck - отключаем проверку типов для этого файла
import { createApiRoute, ApiHandler } from "@/lib/api-route";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/lib/db";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

// Schema for service assignment
const serviceAssignmentSchema = z.object({
  serviceIds: z.array(z.string()).min(1, {
    message: "At least one service ID is required"
  }),
});

interface RouteParams {
  params: Promise<{
    employeeId: string;
  }>;
}

export async function GET(
  request: NextRequest,
  { params }: RouteParams
) {
  try {
    // Ожидаем params перед использованием его свойств
    const parameters = await params;
    const employeeId = parameters.employeeId;
    
    if (!employeeId) {
      return NextResponse.json(
        { error: "Employee ID is required" },
        { status: 400 }
      );
    }

    // Проверяем, существует ли сотрудник
    const employee = await prisma.employee.findUnique({
      where: { id: employeeId },
    });

    if (!employee) {
      return NextResponse.json(
        { error: "Employee not found" },
        { status: 404 }
      );
    }

    // Получаем услуги сотрудника вместе с информацией о категории
    const services = await prisma.employeeService.findMany({
      where: { employeeId },
      include: {
        service: true
      }
    });

    return NextResponse.json(services);
  } catch (error) {
    console.error("Error fetching employee services:", error);
    return NextResponse.json(
      { error: "Failed to fetch employee services" },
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
    // Ожидаем params перед использованием его свойств
    const parameters = await params;
    const employeeId = parameters.employeeId;

    if (!session?.user) {
      return new NextResponse("Unauthorized", { status: 401 });
    }

    if (session.user.role !== "ADMIN") {
      return new NextResponse("Forbidden", { status: 403 });
    }

    if (!employeeId) {
      return new NextResponse("Employee ID is required", { status: 400 });
    }

    const body = await req.json();
    const validationResult = serviceAssignmentSchema.safeParse(body);

    if (!validationResult.success) {
      return NextResponse.json(validationResult.error.format(), { status: 400 });
    }

    // Check if employee exists
    const employee = await db.employee.findUnique({
      where: {
        id: employeeId,
      }
    });

    if (!employee) {
      return new NextResponse("Employee not found", { status: 404 });
    }

    // Check if all services exist
    const services = await db.service.findMany({
      where: {
        id: {
          in: body.serviceIds
        }
      }
    });

    if (services.length !== body.serviceIds.length) {
      return new NextResponse("One or more services not found", { status: 404 });
    }

    // Assign services to employee
    const updatedEmployee = await db.employee.update({
      where: {
        id: employeeId,
      },
      data: {
        employeeServices: {
          create: body.serviceIds.map((serviceId: string) => ({
            serviceId
          }))
        }
      }
    });

    return NextResponse.json(updatedEmployee);
  } catch (error) {
    console.error("[EMPLOYEE_SERVICES_POST]", error);
    return new NextResponse("Internal error", { status: 500 });
  }
}

export async function DELETE(
  req: Request,
  { params }: RouteParams
) {
  try {
    const session = await auth();
    // Ожидаем params перед использованием его свойств
    const parameters = await params;
    const employeeId = parameters.employeeId;

    if (!session?.user) {
      return new NextResponse("Unauthorized", { status: 401 });
    }

    if (session.user.role !== "ADMIN") {
      return new NextResponse("Forbidden", { status: 403 });
    }

    if (!employeeId) {
      return new NextResponse("Employee ID is required", { status: 400 });
    }

    const { searchParams } = new URL(req.url);
    const serviceId = searchParams.get("serviceId");

    if (!serviceId) {
      return new NextResponse("Service ID is required", { status: 400 });
    }

    // Check if employee exists
    const employee = await db.employee.findUnique({
      where: {
        id: employeeId,
      }
    });

    if (!employee) {
      return new NextResponse("Employee not found", { status: 404 });
    }

    // Check if service exists
    const service = await db.service.findUnique({
      where: {
        id: serviceId
      }
    });

    if (!service) {
      return new NextResponse("Service not found", { status: 404 });
    }

    // Remove service from employee
    const updatedEmployee = await db.employee.update({
      where: {
        id: employeeId,
      },
      data: {
        employeeServices: {
          deleteMany: {
            serviceId: serviceId
          }
        }
      }
    });

    return NextResponse.json(updatedEmployee);
  } catch (error) {
    console.error("[EMPLOYEE_SERVICES_DELETE]", error);
    return new NextResponse("Internal error", { status: 500 });
  }
} 