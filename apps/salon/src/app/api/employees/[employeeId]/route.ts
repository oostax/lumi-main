// @ts-nocheck - отключаем проверку типов для этого файла
import { createApiRoute, ApiHandler } from "@/lib/api-route";
import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { auth } from "@/lib/auth";
import { SecureDataHandler } from "@/app/api/utils/secure-data";
import { maskEmail, maskPhone, maskName } from "@/lib/masking";

// Schema for employee update validation
const employeeUpdateSchema = z.object({
  name: z.string().min(1, {
    message: "Name is required",
  }).optional(),
  email: z.string().email({
    message: "Valid email is required",
  }).nullable().optional(),
  phone: z.string().min(5, {
    message: "Phone must be at least 5 characters long",
  }).nullable().optional(),
  position: z.string().min(1, {
    message: "Position is required",
  }).optional(),
  bio: z.string().nullable().optional(),
  image: z.string().nullable().optional(),
  salonId: z.string().min(1, {
    message: "Salon ID is required",
  }).optional(),
  commission: z.number().min(0).optional(),
});

export async function GET(
  req: Request,
  { params }: { params: { employeeId: string } }
) {
  try {
    const session = await auth();

    // В этой версии API мы не требуем авторизации, но маскируем данные для неавторизованных 
    const isAuthenticated = !!session?.user;
    const isAdmin = session?.user?.role === "ADMIN";

    // In Next.js, params is now a Promise and should be properly awaited
    // This code supports both current and future Next.js versions
    const paramsObj = await Promise.resolve(params);
    const employeeId = paramsObj?.employeeId;
    if (!employeeId) {
      return NextResponse.json({ error: "Employee ID is required" }, { status: 400 });
    }

    const employee = await prisma.employee.findUnique({
      where: {
        id: employeeId,
      },
      include: {
        employeeSalons: {
          include: {
            salon: {
              select: {
                id: true,
                name: true,
                address: true,
              }
            }
          }
        },
        employeeServices: {
          include: {
            service: {
              select: {
                id: true,
                name: true,
                price: true,
                duration: true,
              }
            }
          }
        },
        appointments: {
          select: {
            id: true,
            date: true,
            status: true,
            user: {
              select: {
                name: true,
                email: true,
              }
            },
            service: {
              select: {
                name: true,
                price: true,
              }
            }
          }
        }
      }
    });

    if (!employee) {
      return NextResponse.json({ error: "Employee not found" }, { status: 404 });
    }

    // Если пользователь не авторизован или не админ, маскируем чувствительные данные
    if (!isAdmin) {
      // Маскируем персональные данные сотрудника
      const maskedEmployee = {
        ...employee,
        email: isAuthenticated ? employee.email : maskEmail(employee.email),
        phone: isAuthenticated ? employee.phone : maskPhone(employee.phone)
      };

      // Маскируем данные в записях, если они есть
      if (maskedEmployee.appointments && maskedEmployee.appointments.length > 0) {
        maskedEmployee.appointments = maskedEmployee.appointments.map(appointment => {
          if (appointment.user) {
            return {
              ...appointment,
              user: {
                ...appointment.user,
                name: maskName(appointment.user.name),
                email: maskEmail(appointment.user.email)
              }
            };
          }
          return appointment;
        });
      }

      return NextResponse.json(maskedEmployee);
    }

    return NextResponse.json(employee);
  } catch (error) {
    console.error("Error fetching employee:", error);
    return NextResponse.json({ error: "Failed to fetch employee" }, { status: 500 });
  }
}

export async function PATCH(
  req: Request,
  { params }: { params: { employeeId: string } }
) {
  try {
    const session = await auth();

    if (!session?.user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    if (session.user.role !== "ADMIN") {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    // In Next.js, params is now a Promise and should be properly awaited
    // This code supports both current and future Next.js versions
    const paramsObj = await Promise.resolve(params);
    const employeeId = paramsObj?.employeeId;
    if (!employeeId) {
      return NextResponse.json({ error: "Employee ID is required" }, { status: 400 });
    }

    const body = await req.json();
    console.log('Received body:', body);

    // Предварительная обработка данных перед валидацией
    // Это поможет с преобразованием полей, которые могут быть пустыми строками в null
    const processedData = {
      ...body,
      email: body.email === '' ? null : body.email,
      phone: body.phone === '' ? null : body.phone,
      bio: body.bio === '' ? null : body.bio,
      image: body.image === '' ? null : body.image,
    };
    
    console.log('Processed data for validation:', processedData);
    
    const validationResult = employeeUpdateSchema.safeParse(processedData);

    if (!validationResult.success) {
      console.error('Validation error:', validationResult.error.format());
      return NextResponse.json(
        { error: "Validation error", details: validationResult.error.format() }, 
        { status: 400 }
      );
    }

    // Check if employee exists
    const existingEmployee = await prisma.employee.findUnique({
      where: {
        id: employeeId,
      }
    });

    if (!existingEmployee) {
      return NextResponse.json({ error: "Employee not found" }, { status: 404 });
    }

    // If salonId is provided, check if salon exists and update the primary employeeSalons relationship
    if (body.salonId) {
      const salon = await prisma.salon.findUnique({
        where: {
          id: body.salonId,
        }
      });

      if (!salon) {
        return NextResponse.json({ error: "Salon not found" }, { status: 404 });
      }
      
      // Check if this employee already has a connection to this salon
      const existingEmployeeSalon = await prisma.employeeSalon.findUnique({
        where: {
          employeeId_salonId: {
            employeeId,
            salonId: body.salonId
          }
        }
      });
      
      if (!existingEmployeeSalon) {
        // Create a new connection and make it primary
        // First, update any existing primary connection
        await prisma.employeeSalon.updateMany({
          where: {
            employeeId,
            isPrimary: true
          },
          data: {
            isPrimary: false
          }
        });
        
        // Then create the new primary connection
        await prisma.employeeSalon.create({
          data: {
            employeeId,
            salonId: body.salonId,
            isPrimary: true
          }
        });
      } else if (!existingEmployeeSalon.isPrimary) {
        // Connection exists but is not primary, make it primary
        // First, update any existing primary connection
        await prisma.employeeSalon.updateMany({
          where: {
            employeeId,
            isPrimary: true
          },
          data: {
            isPrimary: false
          }
        });
        
        // Then update this connection to be primary
        await prisma.employeeSalon.update({
          where: {
            id: existingEmployeeSalon.id
          },
          data: {
            isPrimary: true
          }
        });
      }
      
      // Remove salonId from the body as we're handling it separately
      delete body.salonId;
    }

    // If email is being updated, check if it's already in use
    if (body.email && body.email !== existingEmployee.email) {
      const employeeWithSameEmail = await prisma.employee.findFirst({
        where: {
          email: body.email,
          id: {
            not: employeeId
          }
        }
      });

      if (employeeWithSameEmail) {
        return NextResponse.json({ error: "Email is already in use" }, { status: 400 });
      }
    }

    // Update employee
    const updatedEmployee = await prisma.employee.update({
      where: {
        id: employeeId,
      },
      data: body,
      include: {
        employeeSalons: {
          include: {
            salon: true,
          },
        },
        employeeServices: {
          include: {
            service: true,
          },
        },
      },
    });

    return NextResponse.json(updatedEmployee);
  } catch (error) {
    console.error("Error updating employee:", error);
    return NextResponse.json({ error: "Failed to update employee" }, { status: 500 });
  }
}

export async function DELETE(
  req: Request,
  { params }: { params: { employeeId: string } }
) {
  try {
    const session = await auth();

    if (!session?.user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    if (session.user.role !== "ADMIN") {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    // In Next.js, params is now a Promise and should be properly awaited
    // This code supports both current and future Next.js versions
    const paramsObj = await Promise.resolve(params);
    const employeeId = paramsObj?.employeeId;
    
    if (!employeeId) {
      return NextResponse.json({ error: "Employee ID is required" }, { status: 400 });
    }

    // Check if employee exists
    const employee = await prisma.employee.findUnique({
      where: {
        id: employeeId,
      },
      include: {
        appointments: {
          where: {
            OR: [
              { status: "PENDING" },
              { status: "CONFIRMED" }
            ]
          }
        }
      }
    });

    if (!employee) {
      return NextResponse.json({ error: "Employee not found" }, { status: 404 });
    }

    // Check if employee has upcoming appointments
    if (employee.appointments.length > 0) {
      return NextResponse.json(
        { error: "Cannot delete employee with upcoming appointments" }, 
        { status: 400 }
      );
    }

    // Remove employee services
    await prisma.employeeService.deleteMany({
      where: {
        employeeId: employeeId
      }
    });

    // Delete the employee
    await prisma.employee.delete({
      where: {
        id: employeeId,
      }
    });

    return NextResponse.json({ success: true }, { status: 200 });
  } catch (error) {
    console.error("Error deleting employee:", error);
    return NextResponse.json({ error: "Failed to delete employee" }, { status: 500 });
  }
} 