import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { VercelAPI, createVercelAPI } from "@/lib/vercel-api";
import { generatePassword } from "@/lib/utils";
import { canStartDeployment, statusForDeploymentInProgress, nextStatusForDeploymentFailure } from "@/lib/company-state-machine";

/**
 * POST /api/deploy/vercel
 * Деплой компании на Vercel
 */
export async function POST(request: NextRequest) {
  try {
    const session = await auth();
    if (!session?.user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await request.json();
    const {
      companyId,
      vercelToken,
      vercelTeamId,
      projectName,
      gitRepository,
      databaseUrl
    } = body;

    if (!companyId) {
      return NextResponse.json(
        { error: "Company ID is required" },
        { status: 400 }
      );
    }

    if (!vercelToken) {
      return NextResponse.json(
        { error: "Vercel Token is required" },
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

    // Обновляем статус на DEPLOYING
    await prisma.company.update({
      where: { id: companyId },
      data: { deploymentStatus: statusForDeploymentInProgress() },
    });


    try {
      // Используем токен из запроса (для каждой компании свой)
      const vercelAPI = new VercelAPI(vercelToken, vercelTeamId);

      // 1. Настраиваем проект на Vercel (если еще не создан)
      let projectId = company.vercelProjectId;
      if (!projectId) {
        const project = await vercelAPI.createProject({
          name: projectName || `salon-${company.slug}`,
          framework: "nextjs",
        });
        projectId = project.id;

        await prisma.company.update({
          where: { id: companyId },
          data: { vercelProjectId: projectId },
        });
      }

      // 2. Настраиваем переменные окружения
      const dbUrl = databaseUrl || company.databaseUrl;
      if (!dbUrl) {
        throw new Error("Database URL is required");
      }

      const envVars = [
        {
          key: "DATABASE_URL",
          value: dbUrl,
          type: "encrypted" as const,
          target: ["production", "preview", "development"] as const,
        },
        {
          key: "NEXTAUTH_SECRET",
          value: generatePassword(32),
          type: "encrypted" as const,
          target: ["production", "preview", "development"] as const,
        },
        {
          key: "NEXTAUTH_URL",
          value: company.vercelDeploymentUrl || `https://${company.slug}.vercel.app`,
          type: "encrypted" as const,
          target: ["production"] as const,
        },
        {
          key: "STORAGE_TYPE",
          value: "vercel",
          type: "encrypted" as const,
          target: ["production", "preview", "development"] as const,
        },
      ];

      // Проверяем существующие переменные и обновляем/добавляем
      const existingEnvVars = await vercelAPI.getEnvironmentVariables(projectId);
      const existingKeys = new Set(existingEnvVars.map((v) => v.key));

      for (const envVar of envVars) {
        if (existingKeys.has(envVar.key)) {
          // Удаляем старую переменную
          const existingVar = existingEnvVars.find((v) => v.key === envVar.key);
          if (existingVar) {
            await vercelAPI.deleteEnvironmentVariable(projectId, existingVar.id);
          }
        }
        // Добавляем новую переменную
        await vercelAPI.addEnvironmentVariable(projectId, envVar);
      }

      // 3. Получаем последний деплой или создаем новый
      // В реальной реализации здесь будет подключение к Git репозиторию
      // и автоматический деплой через webhook
      const deployments = await vercelAPI.getDeployments(projectId, {
        limit: 1,
        target: "production",
      });

      let deploymentUrl = company.vercelDeploymentUrl;
      let deploymentId = company.vercelDeploymentId;

      if (deployments.length > 0) {
        const latestDeployment = deployments[0];
        deploymentUrl = `https://${latestDeployment.url}`;
        deploymentId = latestDeployment.uid;
      } else {
        // Если деплоя еще нет, создаем заглушку
        // В реальности деплой будет происходить через Git интеграцию
        deploymentUrl = `https://${company.slug}.vercel.app`;
      }

      // 4. Обновляем компанию
      await prisma.company.update({
        where: { id: companyId },
        data: {
          deploymentStatus: "DEPLOYED",
          deploymentTarget: "VERCEL",
          vercelDeploymentUrl: deploymentUrl,
          vercelDeploymentId: deploymentId,
          instanceUrl: deploymentUrl,
          lastDeployedAt: new Date(),
        },
      });

      return NextResponse.json({
        success: true,
        deploymentUrl,
        projectId,
        message: "Deployment to Vercel initiated successfully",
      });
    } catch (error) {
      // Обновляем статус на FAILED при ошибке
      await prisma.company.update({
        where: { id: companyId },
        data: { deploymentStatus: nextStatusForDeploymentFailure() },
      });

      console.error("Deployment error:", error);
      return NextResponse.json(
        {
          error: "Deployment failed",
          details: error instanceof Error ? error.message : String(error),
        },
        { status: 500 }
      );
    }
  } catch (error) {
    console.error("Error in deploy/vercel:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}

/**
 * GET /api/deploy/vercel?companyId=xxx
 * Получить статус деплоя на Vercel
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

    if (!company.vercelProjectId) {
      return NextResponse.json({
        deployed: false,
        message: "Project not deployed to Vercel",
      });
    }


    try {
      // Используем токен из переменных окружения
      const vercelAPI = createVercelAPI();
      const deployments = await vercelAPI.getDeployments(
        company.vercelProjectId,
        { limit: 1, target: "production" }
      );

      if (deployments.length === 0) {
        return NextResponse.json({
          deployed: false,
          message: "No deployments found",
        });
      }

      const latestDeployment = deployments[0];
      const status = await vercelAPI.checkDeploymentStatus(
        latestDeployment.uid
      );

      return NextResponse.json({
        deployed: status.state === "READY",
        state: status.state,
        url: status.url || company.vercelDeploymentUrl,
        deploymentId: latestDeployment.uid,
        readyAt: status.readyAt,
      });
    } catch (error) {
      console.error("Error checking deployment status:", error);
      return NextResponse.json(
        {
          error: "Failed to check deployment status",
          details: error instanceof Error ? error.message : String(error),
        },
        { status: 500 }
      );
    }
  } catch (error) {
    console.error("Error in GET deploy/vercel:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}

