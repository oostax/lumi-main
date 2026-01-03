import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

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
      totalRevenue: 0, // TODO: Подсчет выручки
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

