import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { CreateCompanyInput, CompanyIndustry, CompanyType, CompanyModulesConfig } from "@/types";

// GET /api/companies - Получить список всех компаний
export async function GET(request: NextRequest) {
  try {
    const session = await auth();
    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const status = searchParams.get("status");
    const plan = searchParams.get("plan");

    const where: any = {};
    if (status) where.status = status;
    if (plan) where.plan = plan;

    const companies = await prisma.company.findMany({
      where,
      orderBy: { createdAt: "desc" },
    });

    return NextResponse.json(companies);
  } catch (error) {
    console.error("Error fetching companies:", error);
    return NextResponse.json(
      { error: "Failed to fetch companies" },
      { status: 500 }
    );
  }
}

// POST /api/companies - Создать новую компанию
export async function POST(request: NextRequest) {
  try {
    const session = await auth();
    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body: CreateCompanyInput = await request.json();

    const {
      name,
      slug,
      adminName,
      adminEmail,
      adminPhone,
      plan,
      industry,
      companyType,
      enabledModules,
    } = body;

    // Проверка уникальности slug
    const existingCompany = await prisma.company.findUnique({
      where: { slug },
    });

    if (existingCompany) {
      return NextResponse.json(
        { error: "Компания с таким slug уже существует" },
        { status: 400 }
      );
    }

    // Базовая конфигурация модулей по умолчанию
    const defaultModules: CompanyModulesConfig = {
      onlineBooking: true,
      inventory: false,
      loyalty: true,
      payroll: false,
      networkAnalytics: false,
    };

    // Создание компании
    const company = await prisma.company.create({
      data: {
        name,
        slug,
        adminName,
        adminEmail,
        adminPhone,
        plan: plan || "FREE",
        status: "TRIAL",
        deploymentStatus: "PENDING",
        industry: industry || "GENERAL",
        companyType: companyType || "SOLO",
        // enabledModules хранится в JSON-поле, приводим к допустимому типу Prisma
        enabledModules: (enabledModules ?? defaultModules) as any,
      },
    });

    return NextResponse.json(company, { status: 201 });
  } catch (error) {
    console.error("Error creating company:", error);
    return NextResponse.json(
      { error: "Failed to create company" },
      { status: 500 }
    );
  }
}

