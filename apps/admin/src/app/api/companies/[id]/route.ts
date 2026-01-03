import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { Plan, Status, BillingPeriod, CompanyIndustry, CompanyType } from "@/generated/client";

/**
 * GET /api/companies/[id]
 * Получить компанию по ID
 */
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await auth();
    if (!session?.user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { id } = await params;
    const company = await prisma.company.findUnique({
      where: { id },
      include: {
        promoCode: true,
        invoices: {
          orderBy: { createdAt: 'desc' },
          take: 5,
        },
        payments: {
          orderBy: { createdAt: 'desc' },
          take: 5,
        },
      },
    });

    if (!company) {
      return NextResponse.json(
        { error: "Company not found" },
        { status: 404 }
      );
    }

    return NextResponse.json(company);
  } catch (error) {
    console.error("Error fetching company:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}

/**
 * PATCH /api/companies/[id]
 * Обновить компанию
 */
export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await auth();
    if (!session?.user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { id } = await params;
    const body = await request.json();

    const {
      name,
      slug,
      plan,
      status,
      billingPeriod,
      subscriptionStartDate,
      subscriptionEndDate,
      trialEndsAt,
      subscriptionPrice,
      subscriptionDiscount,
      subscriptionDiscountType,
      subscriptionCurrency,
      adminName,
      adminEmail,
      adminPhone,
      industry,
      companyType,
      enabledModules,
    } = body;

    // Проверяем, что компания существует
    const existingCompany = await prisma.company.findUnique({
      where: { id },
    });

    if (!existingCompany) {
      return NextResponse.json(
        { error: "Company not found" },
        { status: 404 }
      );
    }

    // Проверяем уникальность slug, если он изменился
    if (slug && slug !== existingCompany.slug) {
      const slugExists = await prisma.company.findUnique({
        where: { slug },
      });

      if (slugExists) {
        return NextResponse.json(
          { error: "Slug already exists" },
          { status: 400 }
        );
      }
    }

    // Обновляем компанию
    const updatedCompany = await prisma.company.update({
      where: { id },
      data: {
        name: name !== undefined ? name : undefined,
        slug: slug !== undefined ? slug : undefined,
        plan: plan !== undefined ? (plan as Plan) : undefined,
        status: status !== undefined ? (status as Status) : undefined,
        billingPeriod:
          billingPeriod !== undefined
            ? billingPeriod !== null
              ? (billingPeriod as BillingPeriod)
              : null
            : undefined,
        subscriptionStartDate:
          subscriptionStartDate !== undefined
            ? subscriptionStartDate
              ? new Date(subscriptionStartDate)
              : null
            : undefined,
        subscriptionEndDate:
          subscriptionEndDate !== undefined
            ? subscriptionEndDate
              ? new Date(subscriptionEndDate)
              : null
            : undefined,
        trialEndsAt:
          trialEndsAt !== undefined
            ? trialEndsAt
              ? new Date(trialEndsAt)
              : null
            : undefined,
        subscriptionPrice:
          subscriptionPrice !== undefined
            ? subscriptionPrice !== null
              ? subscriptionPrice
              : null
            : undefined,
        subscriptionDiscount:
          subscriptionDiscount !== undefined
            ? subscriptionDiscount !== null
              ? subscriptionDiscount
              : null
            : undefined,
        subscriptionDiscountType:
          subscriptionDiscountType !== undefined
            ? subscriptionDiscountType
            : undefined,
        subscriptionCurrency:
          subscriptionCurrency !== undefined
            ? subscriptionCurrency
            : undefined,
        adminName: adminName !== undefined ? adminName : undefined,
        adminEmail: adminEmail !== undefined ? adminEmail : undefined,
        adminPhone: adminPhone !== undefined ? adminPhone : undefined,
        industry:
          industry !== undefined
            ? (industry as CompanyIndustry)
            : undefined,
        companyType:
          companyType !== undefined
            ? (companyType as CompanyType)
            : undefined,
        enabledModules:
          enabledModules !== undefined
            ? (enabledModules as any)
            : undefined,
        updatedAt: new Date(),
      },
      include: {
        promoCode: true,
      },
    });

    return NextResponse.json(updatedCompany);
  } catch (error) {
    console.error("Error updating company:", error);
    return NextResponse.json(
      {
        error: "Failed to update company",
        details: error instanceof Error ? error.message : String(error),
      },
      { status: 500 }
    );
  }
}

/**
 * DELETE /api/companies/[id]
 * Удалить компанию
 */
export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await auth();
    if (!session?.user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { id } = await params;

    // Проверяем, что компания существует
    const company = await prisma.company.findUnique({
      where: { id },
    });

    if (!company) {
      return NextResponse.json(
        { error: "Company not found" },
        { status: 404 }
      );
    }

    // Удаляем компанию (каскадное удаление связано с invoices, payments, usage)
    await prisma.company.delete({
      where: { id },
    });

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Error deleting company:", error);
    return NextResponse.json(
      {
        error: "Failed to delete company",
        details: error instanceof Error ? error.message : String(error),
      },
      { status: 500 }
    );
  }
}
