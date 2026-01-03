import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { MigrationService } from "@/lib/migration-service";
import { FileMigrationService } from "@/lib/file-migration-service";
import { VPSDeploymentService } from "@/lib/vps-deployment-service";
import { encrypt } from "@/lib/encryption";
import { canStartMigration, statusForMigrationInProgress, statusForMigrationFailure, statusForMigrationSuccess } from "@/lib/company-state-machine";

/**
 * POST /api/migrate
 * Запуск миграции с Vercel на VPS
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

    const { host, user, sshKey, baseUrl: vpsBaseUrl, databaseUrl: vpsDatabaseUrl, installPackages } = vpsConfig;

    if (!vpsDatabaseUrl || !vpsBaseUrl || !host || !user || !sshKey) {
      return NextResponse.json(
        { error: "Missing required VPS configuration fields" },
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

    if (!company.databaseUrl) {
      return NextResponse.json(
        { error: "Company database URL is not set" },
        { status: 400 }
      );
    }

    if (!canStartMigration(company)) {
      return NextResponse.json(
        { error: "Migration cannot be started in current state", deploymentStatus: company.deploymentStatus },
        { status: 400 }
      );
    }

    // Обновляем статус миграции
    const migrationStatus: {
      status: string;
      progress: number;
      logs: string[];
      startedAt: string;
      completedAt?: string;
      error?: string;
    } = {
      status: "in_progress",
      progress: 0,
      logs: [],
      startedAt: new Date().toISOString(),
    };

    // Шифруем SSH ключ перед сохранением
    const encryptedSshKey = encrypt(sshKey);

    await prisma.company.update({
      where: { id: companyId },
      data: {
        deploymentStatus: statusForMigrationInProgress(),
        migrationStatus: migrationStatus,
        vpsServerUrl: vpsBaseUrl,
        vpsSshHost: host,
        vpsSshUser: user,
        vpsSshKey: encryptedSshKey,
        deploymentTarget: "VPS",
      },
    });

    try {
      // Шаг 0: Установка пакетов на VPS (если нужно)
      if (installPackages && (installPackages.node || installPackages.postgres || installPackages.pm2 || installPackages.nginx)) {
        migrationStatus.logs.push("🔧 Installing required packages on VPS...");
        migrationStatus.progress = 5;
        await prisma.company.update({
          where: { id: companyId },
          data: { migrationStatus },
        });

        const vpsService = new VPSDeploymentService();
        const deployResult = await vpsService.deploy({
          host,
          user,
          sshKey,
          baseUrl: vpsBaseUrl,
          databaseUrl: vpsDatabaseUrl,
          companySlug: company.slug,
          installPackages,
        });

        if (!deployResult.success) {
          throw new Error(`Package installation failed: ${deployResult.error}`);
        }

        migrationStatus.logs.push(...deployResult.logs);
        migrationStatus.progress = 20;
        await prisma.company.update({
          where: { id: companyId },
          data: { migrationStatus },
        });
      }

      const migrationService = new MigrationService();
      const fileMigrationService = new FileMigrationService(
        process.env.BLOB_READ_WRITE_TOKEN || "",
        process.env.VPS_STORAGE_PATH || "/var/www/salon-app/public/uploads"
      );

      // Шаг 1: Миграция базы данных
      migrationStatus.logs.push("Starting database migration...");
      await prisma.company.update({
        where: { id: companyId },
        data: { migrationStatus },
      });

      const dbMigrationResult = await migrationService.migrateDatabase(
        company.databaseUrl,
        vpsDatabaseUrl,
        (progress, log) => {
          migrationStatus.progress = progress * 0.6; // БД миграция = 60% общего прогресса
          migrationStatus.logs.push(log);
          // Обновляем статус в БД периодически
          if (migrationStatus.logs.length % 10 === 0) {
            prisma.company.update({
              where: { id: companyId },
              data: { migrationStatus },
            }).catch(console.error);
          }
        }
      );

      if (dbMigrationResult.status === "failed") {
        throw new Error(dbMigrationResult.error || "Database migration failed");
      }

      // Шаг 2: Миграция файлов
      migrationStatus.logs.push("Starting file migration...");
      migrationStatus.progress = 60;
      await prisma.company.update({
        where: { id: companyId },
        data: { migrationStatus },
      });

      const fileMigrationResult = await fileMigrationService.migrateAllFiles(
        vpsBaseUrl,
        undefined,
        (progress, log) => {
          migrationStatus.progress = 60 + (progress * 0.3); // Файлы = 30% общего прогресса
          migrationStatus.logs.push(log);
          // Обновляем статус в БД периодически
          if (migrationStatus.logs.length % 10 === 0) {
            prisma.company.update({
              where: { id: companyId },
              data: { migrationStatus },
            }).catch(console.error);
          }
        }
      );

      if (fileMigrationResult.status === "failed") {
        throw new Error(
          fileMigrationResult.error || "File migration failed"
        );
      }

      // Шаг 3: Обновление URL в БД
      migrationStatus.logs.push("Updating URLs in database...");
      migrationStatus.progress = 90;
      await prisma.company.update({
        where: { id: companyId },
        data: { migrationStatus },
      });

      if (company.vercelDeploymentUrl && fileMigrationResult.urlMappings.size > 0) {
        await migrationService.updateUrlsInDatabase(
          vpsDatabaseUrl,
          company.vercelDeploymentUrl,
          vpsBaseUrl
        );

        // Обновляем URL файлов
        await fileMigrationService.updateFileUrlsInDatabase(
          vpsDatabaseUrl,
          fileMigrationResult.urlMappings
        );
      }

      // Шаг 4: Завершение
      migrationStatus.status = "completed";
      migrationStatus.progress = 100;
      migrationStatus.logs.push("Migration completed successfully!");
      migrationStatus.completedAt = new Date().toISOString();

      await prisma.company.update({
        where: { id: companyId },
        data: {
          deploymentStatus: statusForMigrationSuccess(),
          deploymentTarget: "VPS",
          migrationStatus,
          databaseUrl: vpsDatabaseUrl,
          instanceUrl: vpsBaseUrl,
          lastMigratedAt: new Date(),
        },
      });

      return NextResponse.json({
        success: true,
        migrationStatus,
        filesMigrated: fileMigrationResult.filesProcessed,
        totalFiles: fileMigrationResult.totalFiles,
        message: "Migration completed successfully",
      });
    } catch (error) {
      // Обновляем статус на FAILED при ошибке
      migrationStatus.status = "failed";
      migrationStatus.error =
        error instanceof Error ? error.message : String(error);
      migrationStatus.logs.push(`Migration failed: ${migrationStatus.error}`);
      migrationStatus.completedAt = new Date().toISOString();

      await prisma.company.update({
        where: { id: companyId },
        data: {
          deploymentStatus: statusForMigrationFailure(),
          migrationStatus,
        },
      });

      console.error("Migration error:", error);
      return NextResponse.json(
        {
          error: "Migration failed",
          details: error instanceof Error ? error.message : String(error),
          migrationStatus,
        },
        { status: 500 }
      );
    }
  } catch (error) {
    console.error("Error in migrate:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}

/**
 * GET /api/migrate?companyId=xxx
 * Получить статус миграции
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

    const migrationStatus = company.migrationStatus as
      | {
        status: string;
        progress: number;
        logs: string[];
        error?: string;
        startedAt?: string;
        completedAt?: string;
      }
      | null;

    return NextResponse.json({
      migrationStatus: migrationStatus || {
        status: "pending",
        progress: 0,
        logs: [],
      },
      deploymentStatus: company.deploymentStatus,
      deploymentTarget: company.deploymentTarget,
    });
  } catch (error) {
    console.error("Error in GET migrate:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}

