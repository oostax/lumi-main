import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { encrypt } from "@/lib/encryption";
import { VPSDeploymentService } from "@/lib/vps-deployment-service";
import { canStartDeployment, statusForDeploymentInProgress, nextStatusForDeploymentFailure } from "@/lib/company-state-machine";

/**
 * POST /api/deploy/vps
 * Деплой компании на VPS
 */
export async function POST(request: NextRequest) {
  try {
    const session = await auth();
    if (!session?.user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await request.json();
    const { companyId, vpsConfig } = body;

    if (!companyId) {
      return NextResponse.json(
        { error: "Company ID is required" },
        { status: 400 }
      );
    }

    if (!vpsConfig) {
      return NextResponse.json(
        { error: "VPS configuration is required" },
        { status: 400 }
      );
    }

    const { host, user, sshKey, sshPassword, sshPort, baseUrl } = vpsConfig;

    if (!host || !user || (!sshKey && !sshPassword) || !baseUrl) {
      return NextResponse.json(
        { error: "Missing required VPS configuration fields (need host, user, baseUrl и либо SSH key, либо пароль)" },
        { status: 400 }
      );
    }

    // Получаем компанию
    const company = await prisma.company.findUnique({
      where: { id: companyId },
    });

    if (!company) {
      return NextResponse.json(
        { error: "Company not found" },
        { status: 404 }
      );
    }

    if (!canStartDeployment(company)) {
      return NextResponse.json(
        { error: "Deployment cannot be started in current state", deploymentStatus: company.deploymentStatus },
        { status: 400 }
      );
    }

    // Шифруем SSH ключ перед сохранением (если он задан)
    const encryptedSshKey = sshKey ? encrypt(sshKey) : null;

    // Обновляем статус на DEPLOYING
    await prisma.company.update({
      where: { id: companyId },
      data: {
        deploymentStatus: statusForDeploymentInProgress(),
        deploymentTarget: "VPS",
        vpsServerUrl: baseUrl,
        vpsSshHost: host,
        vpsSshUser: user,
        ...(encryptedSshKey && { vpsSshKey: encryptedSshKey }),
      },
    });

    try {
      // Получаем databaseUrl компании
      if (!company.databaseUrl) {
        throw new Error("Company database URL is not set");
      }

      // Запускаем деплой на VPS
      // Передаем оригинальный ключ, сервис сам зашифрует его если нужно
      const vpsService = new VPSDeploymentService();
      const deploymentResult = await vpsService.deploy({
        host,
        user,
        sshKey,
        password: sshPassword,
        port: sshPort,
        baseUrl,
        databaseUrl: company.databaseUrl,
        companySlug: company.slug,
      });

      if (!deploymentResult.success) {
        throw new Error(deploymentResult.error || "Deployment failed");
      }

      // Обновляем компанию
      await prisma.company.update({
        where: { id: companyId },
        data: {
          deploymentStatus: "DEPLOYED",
          instanceUrl: baseUrl,
          lastDeployedAt: new Date(),
        },
      });

      return NextResponse.json({
        success: true,
        deploymentUrl: baseUrl,
        message: "Deployment to VPS completed successfully",
        logs: deploymentResult.logs,
      });
    } catch (error) {
      // Обновляем статус на FAILED при ошибке
      await prisma.company.update({
        where: { id: companyId },
        data: { deploymentStatus: nextStatusForDeploymentFailure() },
      });

      console.error("VPS deployment error:", error);
      return NextResponse.json(
        {
          error: "VPS deployment failed",
          details: error instanceof Error ? error.message : String(error),
        },
        { status: 500 }
      );
    }
  } catch (error) {
    console.error("Error in deploy/vps:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}

/**
 * GET /api/deploy/vps?companyId=xxx
 * Получить статус деплоя на VPS
 */
export async function GET(request: NextRequest) {
  try {
    const session = await auth();
    if (!session?.user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const searchParams = request.nextUrl.searchParams;
    const companyId = searchParams.get("companyId");

    if (!companyId) {
      return NextResponse.json(
        { error: "Company ID is required" },
        { status: 400 }
      );
    }

    const company = await prisma.company.findUnique({
      where: { id: companyId },
    });

    if (!company) {
      return NextResponse.json(
        { error: "Company not found" },
        { status: 404 }
      );
    }

    if (!company.vpsServerUrl) {
      return NextResponse.json({
        deployed: false,
        message: "Company not deployed to VPS",
      });
    }

    // Проверяем доступность сервера
    try {
      const response = await fetch(`${company.vpsServerUrl}/api/health`, {
        method: "GET",
        signal: AbortSignal.timeout(5000), // 5 секунд таймаут
      });

      return NextResponse.json({
        deployed: response.ok,
        url: company.vpsServerUrl,
        status: response.status,
        statusText: response.statusText,
      });
    } catch (error) {
      return NextResponse.json({
        deployed: false,
        url: company.vpsServerUrl,
        error: error instanceof Error ? error.message : String(error),
      });
    }
  } catch (error) {
    console.error("Error in GET deploy/vps:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}

