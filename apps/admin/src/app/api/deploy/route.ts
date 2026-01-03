import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { deployCompany } from "@/lib/deployment";
import { canStartDeployment, statusForDeploymentInProgress, nextStatusForDeploymentFailure } from "@/lib/company-state-machine";

// POST /api/deploy - Запустить процесс развертывания
export async function POST(request: NextRequest) {
  try {
    const session = await auth();
    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await request.json();
    const { companyId } = body;

    if (!companyId) {
      return NextResponse.json(
        { error: "Company ID is required" },
        { status: 400 }
      );
    }

    // Получить компанию
    const company = await prisma.company.findUnique({
      where: { id: companyId },
    });

    if (!company) {
      return NextResponse.json(
        { error: "Company not found" },
        { status: 404 }
      );
    }

    // Проверить возможность старта деплоя через state-machine
    if (!canStartDeployment(company)) {
      return NextResponse.json(
        { error: "Deployment cannot be started in current state", deploymentStatus: company.deploymentStatus },
        { status: 400 }
      );
    }

    // Обновить статус на DEPLOYING
    await prisma.company.update({
      where: { id: companyId },
      data: { deploymentStatus: statusForDeploymentInProgress() },
    });

    // Запустить процесс развертывания в фоне
    // В production лучше использовать job queue (Bull, BullMQ)
    deployCompanyAsync(companyId, {
      slug: company.slug,
      name: company.name,
      adminEmail: company.adminEmail,
      adminName: company.adminName,
    }).catch(async (error) => {
      console.error("Deployment failed:", error);
      await prisma.company.update({
        where: { id: companyId },
        data: { deploymentStatus: nextStatusForDeploymentFailure() },
      });
    });

    return NextResponse.json({
      success: true,
      message: "Deployment started",
      companyId,
    });
  } catch (error) {
    console.error("Error starting deployment:", error);
    return NextResponse.json(
      { error: "Failed to start deployment" },
      { status: 500 }
    );
  }
}

async function deployCompanyAsync(
  companyId: string,
  companyData: {
    slug: string;
    name: string;
    adminEmail: string;
    adminName: string;
  }
) {
  try {
    const result = await deployCompany(companyId, companyData);

    // Обновить компанию с результатами развертывания
    await prisma.company.update({
      where: { id: companyId },
      data: {
        deploymentStatus: "DEPLOYED",
        instanceUrl: result.instanceUrl,
        databaseUrl: result.databaseUrl,
        tempAdminPassword: result.tempPassword,
      },
    });

    console.log(`✅ Company ${companyData.name} deployed successfully`);
  } catch (error) {
    console.error(`❌ Failed to deploy company ${companyData.name}:`, error);
    
    await prisma.company.update({
      where: { id: companyId },
      data: { deploymentStatus: "FAILED" },
    });

    throw error;
  }
}

