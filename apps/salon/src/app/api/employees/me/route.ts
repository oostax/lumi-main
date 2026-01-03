// @ts-nocheck - отключаем проверку типов для этого файла
import { createApiRoute, ApiHandler } from "@/lib/api-route";
import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { auth } from "@/lib/auth";

// Schema for employee self-update validation
const employeeSelfUpdateSchema = z.object({
  name: z.string().min(1, {
    message: "Имя обязательно",
  }).optional(),
  bio: z.string().nullable().optional(),
  phone: z.string().min(5, {
    message: "Телефон должен содержать минимум 5 символов",
  }).nullable().optional(),
  email: z.string().email({
    message: "Введите корректный email",
  }).nullable().optional(),
  image: z.string().nullable().optional(),
});

export async function GET() {
  try {
    const session = await auth();

    if (!session?.user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const employee = await prisma.employee.findFirst({
      where: {
        userId: session.user.id,
      },
      include: {
        // @ts-ignore - The relation exists in the database schema but might be missing in the type definitions
        salon: true,
        employeeServices: {
          include: {
            service: true
          }
        }
      }
    });

    if (!employee) {
      return NextResponse.json({ error: "Employee not found" }, { status: 404 });
    }

    return NextResponse.json(employee);
  } catch (error) {
    console.error("Error fetching employee:", error);
    return NextResponse.json({ error: "Failed to fetch employee" }, { status: 500 });
  }
}

export async function PATCH(req: Request) {
  try {
    const session = await auth();

    if (!session?.user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const employee = await prisma.employee.findFirst({
      where: {
        userId: session.user.id,
      },
    });

    if (!employee) {
      return NextResponse.json({ error: "Employee not found" }, { status: 404 });
    }

    const body = await req.json();
    
    // Предварительная обработка данных перед валидацией
    const processedData = {
      ...body,
      email: body.email === '' ? null : body.email,
      phone: body.phone === '' ? null : body.phone,
      bio: body.bio === '' ? null : body.bio,
      image: body.image === '' ? null : body.image,
    };
    
    const validationResult = employeeSelfUpdateSchema.safeParse(processedData);

    if (!validationResult.success) {
      return NextResponse.json(
        { error: "Validation error", details: validationResult.error.format() }, 
        { status: 400 }
      );
    }

    // If email is being updated, check if it's already in use
    if (body.email && body.email !== employee.email) {
      const employeeWithSameEmail = await prisma.employee.findFirst({
        where: {
          email: body.email,
          id: {
            not: employee.id
          }
        }
      });

      if (employeeWithSameEmail) {
        return NextResponse.json({ error: "Email уже используется" }, { status: 400 });
      }
    }

    const updatedEmployee = await prisma.employee.update({
      where: {
        id: employee.id,
      },
      data: {
        name: body.name,
        bio: body.bio,
        phone: body.phone,
        email: body.email,
        image: body.image,
      }
    });

    return NextResponse.json(updatedEmployee);
  } catch (error) {
    console.error("Error updating employee:", error);
    return NextResponse.json({ error: "Failed to update employee" }, { status: 500 });
  }
} 