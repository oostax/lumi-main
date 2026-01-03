// @ts-nocheck - отключаем проверку типов для этого файла
import { createApiRoute, ApiHandler } from "@/lib/api-route";
import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { auth } from "@/lib/auth";

// Add cache control headers
export const dynamic = 'force-dynamic';
export const revalidate = 3600; // Cache for 1 hour

export async function GET(
  req: Request,
  { params }: { params: { employeeId: string } }
) {
  try {
    // Check authentication
    const session = await auth();
    if (!session?.user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { searchParams } = new URL(req.url);
    const salonId = searchParams.get("salonId");
    
    const parameters = params;
    const employeeId = parameters.employeeId;

    if (!employeeId) {
      return NextResponse.json(
        { error: "Employee ID is required" },
        { status: 400 }
      );
    }

    // Build the query
    const query: any = { 
      where: { employeeId },
      include: {
        salon: {
          select: {
            id: true,
            name: true,
            address: true,
          }
        }
      }
    };

    // Add salonId filter if provided
    if (salonId) {
      query.where.salonId = salonId;
    }

    // Fetch employee-salon relationships
    const employeeSalons = await prisma.employeeSalon.findMany(query);

    return NextResponse.json(employeeSalons);
  } catch (error) {
    console.error("Error fetching employee-salon relationships:", error);
    return NextResponse.json(
      { error: "Failed to fetch employee-salon relationships" },
      { status: 500 }
    );
  }
} 