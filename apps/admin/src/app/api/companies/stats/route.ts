import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

/**
 * Calculate total revenue from all active subscriptions
 */
async function calculateTotalRevenue(): Promise<number> {
  try {
    const result = await prisma.company.aggregate({
      where: {
        status: { in: ['ACTIVE', 'TRIAL'] }
      },
      _sum: {
        subscriptionPrice: true
      }
    });
    
    // Convert Decimal to number
    const revenue = result._sum.subscriptionPrice;
    return revenue ? Number(revenue) : 0;
  } catch (error) {
    console.error('Error calculating revenue:', error);
    return 0;
  }
}

// GET /api/companies/stats - Получить статистику по компаниям
export async function GET(request: NextRequest) {
  try {
    const session = await auth();
    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const [
      totalCompanies,
      activeCompanies,
      trialCompanies,
      suspendedCompanies,
    ] = await Promise.all([
      prisma.company.count(),
      prisma.company.count({ where: { status: "ACTIVE" } }),
      prisma.company.count({ where: { status: "TRIAL" } }),
      prisma.company.count({ where: { status: "SUSPENDED" } }),
    ]);

    const stats = {
      totalCompanies,
      activeCompanies,
      trialCompanies,
      suspendedCompanies,
      totalRevenue: await calculateTotalRevenue(),
    };

    return NextResponse.json(stats);
  } catch (error) {
    console.error("Error fetching stats:", error);
    return NextResponse.json(
      { error: "Failed to fetch stats" },
      { status: 500 }
    );
  }
}

